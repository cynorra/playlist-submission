from urllib.parse import urlsplit
import re
from django.contrib.auth import authenticate, login, logout
from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidation
from django.db import IntegrityError, transaction
from django.db.models import Q, Count
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_protect
from rest_framework import serializers, viewsets, permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes, action, authentication_classes
from rest_framework.authentication import SessionAuthentication
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, PermissionDenied
from .models import *
from .tasks import email_notice
def notify(user, body):
    n=Notification.objects.create(user=user,body=body)
    def enqueue():
        try: email_notice.delay(n.pk)
        except Exception:
            import logging
            logging.getLogger(__name__).exception("Email enqueue failed")
    if getattr(user,"profile",None) and user.profile.email_notifications: transaction.on_commit(enqueue)
def profile(user):
    p,_=Profile.objects.get_or_create(user=user,defaults={"display_name":user.username})
    return p
def me(user):
    from .accounts import verified
    return {"id":user.pk,"username":user.username,"email":user.email,"email_verified":verified(user),"verification_required":settings.REQUIRE_VERIFIED_EMAIL,**ProfileSerializer(profile(user)).data}
def require_verified(user):
    from .accounts import verified
    if settings.REQUIRE_VERIFIED_EMAIL and not verified(user): raise PermissionDenied("Verify your email in Profile before publishing or submitting.")

def canonical(value,kind):
    u=urlsplit(value.strip())
    m=re.fullmatch(r"/"+kind+r"/([A-Za-z0-9]{22})/?",u.path)
    if u.scheme!="https" or u.netloc!="open.spotify.com" or not m: raise ValidationError("Enter a valid Spotify "+kind+" link.")
    return "https://open.spotify.com/"+kind+"/"+m[1]
class StrictSessionAuthentication(SessionAuthentication):
    def authenticate(self,request):
        self.enforce_csrf(request)
        return super().authenticate(request)
class AuthThrottle(ScopedRateThrottle):
    def allow_request(self, request, view):
        view.throttle_scope="auth"
        return super().allow_request(request,view)
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def session(request):
    return Response({"csrf":get_token(request),"user":me(request.user) if request.user.is_authenticated else None,"google_oauth_enabled":settings.GOOGLE_OAUTH_ENABLED})
@api_view(["POST"])
@authentication_classes([StrictSessionAuthentication])
@permission_classes([permissions.AllowAny])
@throttle_classes([AuthThrottle])
def register(request):
    s=serializers.Serializer(data=request.data)
    username=str(request.data.get("username","")).strip()
    password=str(request.data.get("password",""))
    email=str(request.data.get("email","")).strip().lower()
    if not re.fullmatch(r"[A-Za-z0-9_.-]{3,40}",username): raise ValidationError("Use 3–40 letters, numbers, dots, hyphens or underscores.")
    e=serializers.EmailField(); e.run_validation(email)
    if len(password)>128: raise ValidationError("Password too long.")
    user=User(username=username,email=email)
    try: validate_password(password,user)
    except DjangoValidation as exc: raise ValidationError(exc.messages)
    try:
        with transaction.atomic():
            user.set_password(password); user.save()
            Profile.objects.create(user=user,display_name=username,artist=True,curator=request.data.get("curator",False) is True)
    except IntegrityError: raise ValidationError("Username unavailable.")
    login(request,user)
    return Response({"user":me(user),"csrf":get_token(request)},status=201)
@api_view(["POST"])
@authentication_classes([StrictSessionAuthentication])
@permission_classes([permissions.AllowAny])
@throttle_classes([AuthThrottle])
def signin(request):
    user=authenticate(request,username=request.data.get("username"),password=request.data.get("password"))
    if not user: return Response({"detail":"Incorrect credentials."},status=400)
    login(request,user); return Response({"user":me(user),"csrf":get_token(request)})
@api_view(["POST"])
def signout(request):
    logout(request); return Response({"csrf":get_token(request)})
class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model=Profile
        fields=["display_name","bio","artist","curator","genres","country","email_notifications"]
@api_view(["PATCH"])
def edit_profile(request):
    s=ProfileSerializer(profile(request.user),data=request.data,partial=True); s.is_valid(raise_exception=True); s.save()
    return Response(me(request.user))
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_profile(request,pk):
    u=get_object_or_404(User,pk=pk,is_active=True)
    p=profile(u)
    return Response({"id":u.pk,"username":u.username,"display_name":p.display_name,"bio":p.bio,"genres":p.genres,"country":p.country,"artist":p.artist,"curator":p.curator,
    "playlists":PlaylistSerializer(Playlist.objects.filter(owner=u,hidden=False)[:24],many=True).data,"tracks":TrackSerializer(Track.objects.filter(owner=u,hidden=False,discoverable=True)[:24],many=True).data})
class PlaylistSerializer(serializers.ModelSerializer):
    owner_name=serializers.CharField(source="owner.username",read_only=True)
    spotify_url=serializers.CharField(max_length=500)
    class Meta:
        model=Playlist
        fields=["id","owner","owner_name","title","description","genre","mood","language","country","spotify_url","accepting","verified","created"]
        read_only_fields=["owner","verified","created"]
    def validate_spotify_url(self,v): return canonical(v,"playlist")
class TrackSerializer(serializers.ModelSerializer):
    owner_name=serializers.CharField(source="owner.username",read_only=True)
    spotify_url=serializers.CharField(max_length=500)
    class Meta:
        model=Track
        fields=["id","owner","owner_name","title","description","genre","mood","language","spotify_url","discoverable","created"]
        read_only_fields=["owner","created"]
    def validate_spotify_url(self,v): return canonical(v,"track")
class OwnerContent(viewsets.ModelViewSet):
    permission_classes=[permissions.IsAuthenticatedOrReadOnly]
    def get_queryset(self):
        qs=self.queryset.select_related("owner")
        if self.request.query_params.get("mine")=="1":
            qs=qs.filter(owner=self.request.user) if self.request.user.is_authenticated else qs.none()
            q=self.request.query_params.get("q","").strip()[:120]
            return qs.filter(title__icontains=q) if q else qs
        qs=qs.filter(hidden=False,owner__is_active=True)
        if self.queryset.model==Track:
            mine=Q(owner=self.request.user) if self.request.user.is_authenticated else Q(pk__in=[])
            qs=qs.filter(Q(discoverable=True)|mine)
        for f in ["genre","mood","language"]:
            if self.request.query_params.get(f): qs=qs.filter(**{f+"__iexact":self.request.query_params[f]})
        if self.queryset.model==Playlist:
            if self.request.query_params.get("country"): qs=qs.filter(country__iexact=self.request.query_params["country"])
            if self.request.query_params.get("open")=="1": qs=qs.filter(accepting=True)
            if self.request.query_params.get("verified")=="1": qs=qs.filter(verified=True)
            if self.request.query_params.get("match")=="1" and self.request.user.is_authenticated:
                genres=[x.strip() for x in profile(self.request.user).genres.split(",") if x.strip()]
                if genres:
                    query=Q(pk__in=[])
                    for g in genres: query |= Q(genre__iexact=g)
                    qs=qs.filter(query)
        q=self.request.query_params.get("q","").strip()[:120]
        if q: qs=qs.filter(Q(title__icontains=q)|Q(description__icontains=q)|Q(genre__icontains=q)|Q(owner__username__icontains=q))
        return qs
    def get_object(self):
        if self.action in ["update","partial_update","destroy"]:
            return get_object_or_404(self.queryset,pk=self.kwargs["pk"],owner=self.request.user)
        return super().get_object()
    def perform_create(self,s):
        require_verified(self.request.user)
        p=profile(self.request.user)
        if (self.queryset.model==Playlist and not p.curator) or (self.queryset.model==Track and not p.artist): raise PermissionDenied("Enable the relevant role in your profile.")
        try:
            with transaction.atomic(): s.save(owner=self.request.user)
        except IntegrityError: raise ValidationError("This Spotify link is already registered.")
    def perform_update(self,s):
        if s.instance.spotify_url!=s.validated_data.get("spotify_url",s.instance.spotify_url): raise ValidationError("Create a new listing to change its Spotify link.")
        s.save()
    def perform_destroy(self,obj):
        if Submission.objects.filter(**{"playlist" if isinstance(obj,Playlist) else "track":obj}).exists(): raise ValidationError("Listings with submissions cannot be deleted.")
        obj.delete()
class Playlists(OwnerContent):
    queryset=Playlist.objects.all()
    serializer_class=PlaylistSerializer
    @action(detail=True,methods=["post"],permission_classes=[permissions.IsAuthenticated])
    def favorite(self,request,pk=None):
        obj=self.get_object()
        if request.data.get("saved",True) is False: Favorite.objects.filter(user=request.user,playlist=obj).delete(); return Response({"saved":False})
        Favorite.objects.get_or_create(user=request.user,playlist=obj); return Response({"saved":True})
    @action(detail=True,methods=["post"],permission_classes=[permissions.IsAuthenticated])
    def verify(self,request,pk=None):
        obj=get_object_or_404(Playlist,pk=pk,owner=request.user)
        evidence=serializers.CharField(max_length=1500,min_length=10).run_validation(request.data.get("evidence"))
        if obj.verified: raise ValidationError("Already verified.")
        try:
            with transaction.atomic(): Verification.objects.create(playlist=obj,evidence=evidence)
        except IntegrityError: raise ValidationError("Verification already pending.")
        return Response({"status":"pending"},status=201)
class Tracks(OwnerContent):
    queryset=Track.objects.all()
    serializer_class=TrackSerializer
class SubmissionSerializer(serializers.ModelSerializer):
    track_title=serializers.CharField(source="track.title",read_only=True)
    playlist_title=serializers.CharField(source="playlist.title",read_only=True)
    spotify_url=serializers.CharField(source="track.spotify_url",read_only=True)
    artist=serializers.IntegerField(source="track.owner_id",read_only=True)
    curator=serializers.IntegerField(source="playlist.owner_id",read_only=True)
    class Meta:
        model=Submission
        fields=["id","track","playlist","pitch","status","feedback","created","reviewed","track_title","playlist_title","spotify_url","artist","curator"]
        read_only_fields=["status","feedback","created","reviewed"]
class Submissions(viewsets.ReadOnlyModelViewSet):
    throttle_scope="submit"
    serializer_class=SubmissionSerializer
    def get_queryset(self):
        u=self.request.user
        qs=Submission.objects.filter(Q(track__owner=u)|Q(playlist__owner=u)).select_related("track","playlist")
        role=self.request.query_params.get("role")
        if role=="artist": qs=qs.filter(track__owner=u)
        elif role=="curator": qs=qs.filter(playlist__owner=u)
        status=self.request.query_params.get("status")
        if status in ("pending","accepted","declined","withdrawn"): qs=qs.filter(status=status)
        return qs
    @action(detail=False,methods=["post"],throttle_classes=[ScopedRateThrottle])
    def send(self,request):
        require_verified(request.user)
        s=SubmissionSerializer(data=request.data); s.is_valid(raise_exception=True)
        t,p=s.validated_data["track"],s.validated_data["playlist"]
        if t.owner_id!=request.user.pk or p.owner_id==request.user.pk: raise PermissionDenied()
        if t.hidden or p.hidden or not p.accepting or not p.owner.is_active: raise ValidationError("Playlist is unavailable.")
        try:
            with transaction.atomic():
                sub=s.save(); notify(p.owner,"New submission: "+t.title)
        except IntegrityError: raise ValidationError("This track has already been submitted.")
        return Response(SubmissionSerializer(sub).data,status=201)
    @action(detail=True,methods=["post"])
    def review(self,request,pk=None):
        with transaction.atomic():
            sub=get_object_or_404(self.get_queryset().select_for_update(),pk=pk)
            decision=request.data.get("status")
            if sub.status!="pending": raise ValidationError("Submission already closed.")
            if decision=="withdrawn":
                if sub.track.owner_id!=request.user.pk: raise PermissionDenied()
            elif decision in ("accepted","declined"):
                if sub.playlist.owner_id!=request.user.pk: raise PermissionDenied()
            else: raise ValidationError("Invalid decision.")
            feedback=serializers.CharField(max_length=1500,allow_blank=True).run_validation(request.data.get("feedback",""))
            sub.status=decision; sub.feedback=feedback; sub.reviewed=timezone.now(); sub.save()
            notify(sub.playlist.owner if decision=="withdrawn" else sub.track.owner,"Submission "+decision+": "+sub.track.title)
        return Response(SubmissionSerializer(sub).data)
@api_view(["GET"])
def favorites(request):
    return Response(PlaylistSerializer(Playlist.objects.filter(favorite__user=request.user,hidden=False,owner__is_active=True)[:100],many=True).data)
@api_view(["POST"])
def follow(request,pk):
    target=get_object_or_404(User,pk=pk,is_active=True)
    if target==request.user: raise ValidationError("Cannot follow yourself.")
    if request.data.get("following",True) is False: Follow.objects.filter(user=request.user,target=target).delete(); return Response({"following":False})
    Follow.objects.get_or_create(user=request.user,target=target); return Response({"following":True})
@api_view(["GET"])
def following(request):
    return Response(list(Follow.objects.filter(user=request.user,target__is_active=True).values("target_id","target__username")[:100]))
class MessageSerializer(serializers.ModelSerializer):
    sender_name=serializers.CharField(source="sender.username",read_only=True)
    recipient_name=serializers.CharField(source="recipient.username",read_only=True)
    class Meta:
        model=Message
        fields=["id","sender","recipient","body","created","sender_name","recipient_name"]
        read_only_fields=["sender","created"]
class Messages(viewsets.ModelViewSet):
    serializer_class=MessageSerializer
    http_method_names=["get","post","head","options"]
    throttle_scope="message"
    throttle_classes=[ScopedRateThrottle]
    def get_queryset(self): return Message.objects.filter(Q(sender=self.request.user)|Q(recipient=self.request.user)).select_related("sender","recipient")
    def perform_create(self,s):
        require_verified(self.request.user)
        r=s.validated_data["recipient"]; u=self.request.user
        if r==u or not r.is_active: raise ValidationError("Invalid recipient.")
        if not Submission.objects.filter(Q(track__owner=u,playlist__owner=r)|Q(track__owner=r,playlist__owner=u)).exists(): raise PermissionDenied("Messaging is available after a submission.")
        s.save(sender=u); notify(r,"New message from "+u.username)
@api_view(["GET","POST"])
def notifications(request):
    qs=Notification.objects.filter(user=request.user)
    if request.method=="POST": qs.filter(read=False).update(read=True)
    return Response(list(qs.values("id","body","read","created")[:100]))
@api_view(["POST"])
def report(request):
    reason=serializers.CharField(min_length=5,max_length=1000).run_validation(request.data.get("reason"))
    kind=request.data.get("kind"); pk=request.data.get("id")
    if kind not in ("playlist","track"): raise ValidationError("Invalid target.")
    obj=get_object_or_404(Playlist if kind=="playlist" else Track,pk=pk,hidden=False)
    if kind=="track" and not obj.discoverable and obj.owner!=request.user: raise PermissionDenied()
    Report.objects.create(reporter=request.user,reason=reason,**{kind:obj})
    return Response({"status":"reported"},status=201)
@api_view(["GET"])
def stats(request):
    u=request.user
    from django.db.models import Count
    sent = dict(Submission.objects.filter(track__owner=u).values_list("status").annotate(total=Count("id")))
    received = dict(Submission.objects.filter(playlist__owner=u).values_list("status").annotate(total=Count("id")))
    statuses = ("pending", "accepted", "declined", "withdrawn")
    return Response({"tracks":Track.objects.filter(owner=u).count(),"playlists":Playlist.objects.filter(owner=u).count(),"sent":sum(sent.values()),"received":sum(received.values()),"accepted":sent.get("accepted",0),"followers":Follow.objects.filter(target=u).count(), **{"sent_"+status:sent.get(status,0) for status in statuses}, **{"received_"+status:received.get(status,0) for status in statuses}})

@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def indexable_content(request):
    """Only public, substantive records. Never include private tracks or profiles."""
    from django.db.models.functions import Length
    paths=[]
    for kind,qs in [("playlist",Playlist.objects.filter(hidden=False,owner__is_active=True)),("track",Track.objects.filter(hidden=False,discoverable=True,owner__is_active=True))]:
        paths.extend("/listing/"+kind+"/"+str(pk) for pk in qs.annotate(size=Length("description")).filter(size__gte=160).order_by("-pk").values_list("pk",flat=True)[:5000])
    p=Profile.objects.filter(user__is_active=True).annotate(size=Length("bio")).filter(size__gte=160).filter(Q(user__playlist__hidden=False)|Q(user__track__hidden=False,user__track__discoverable=True)).order_by("-user_id").values_list("user_id",flat=True).distinct()[:5000]
    paths.extend("/creator/"+str(pk) for pk in p)
    if Playlist.objects.filter(hidden=False,owner__is_active=True).exists(): paths.append("/playlists")
    if Track.objects.filter(hidden=False,discoverable=True,owner__is_active=True).exists(): paths.append("/discovery")
    return Response({"paths":paths})
