"""Email ownership, password recovery, and authenticated privacy tools."""
from urllib.parse import urlencode
import logging
from django.conf import settings
from django.contrib.auth import logout
from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidation
from django.db import IntegrityError, transaction
from django.core.mail import send_mail
from django.utils.crypto import salted_hmac, constant_time_compare
from django.middleware.csrf import get_token
from django.db.models import Q
from rest_framework.decorators import api_view, permission_classes, authentication_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, PermissionDenied
from rest_framework import serializers
from .api import StrictSessionAuthentication, AuthThrottle, me
from .models import *
log=logging.getLogger(__name__)
SALT="bridge.verify.email.v1"

def verified(user):
    return bool(user.is_authenticated and VerifiedEmail.objects.filter(user=user,email=user.email.lower().strip()).exists())

def fingerprint(user):
    return salted_hmac(SALT,str(user.pk)+":"+user.email.lower().strip()+":"+user.password).hexdigest()

def verification_token(user):
    return signing.dumps({"id":user.pk,"key":fingerprint(user)},salt=SALT)

def send_link(email,subject,route,params):
    # Fragment is not submitted in HTTP requests, access logs, or referrer headers.
    link=settings.PUBLIC_URL.rstrip("/")+"/"+route+"/#"+urlencode(params)
    send_mail(subject,subject+":\n"+link+"\nIf you did not request this, ignore this email.",settings.DEFAULT_FROM_EMAIL,[email],fail_silently=False)

def require_password(request):
    if not request.user.check_password(str(request.data.get("password",""))[:129]):
        raise PermissionDenied("Current password is incorrect.")

@api_view(["POST"])
@throttle_classes([AuthThrottle])
def request_verification(request):
    u=request.user
    if not u.email: raise ValidationError("No email address is set.")
    if verified(u): return Response({"detail":"Email already verified."})
    try: send_link(u.email,"Verify your PlaylistBridge email","verify-email",{"token":verification_token(u)})
    except Exception:
        log.error("Verification email delivery failed")
        return Response({"detail":"Could not send verification email. Please retry later."},status=503)
    return Response({"detail":"Verification email sent."})

@api_view(["POST"])
@authentication_classes([StrictSessionAuthentication])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def confirm_verification(request):
    token=serializers.CharField(max_length=2048).run_validation(request.data.get("token",""))
    try:
        payload=signing.loads(token,salt=SALT,max_age=86400)
        with transaction.atomic():
            u=User.objects.select_for_update().get(pk=payload["id"],is_active=True)
            if not constant_time_compare(payload["key"],fingerprint(u)) or not u.email: raise ValueError()
            VerifiedEmail.objects.update_or_create(user=u,defaults={"email":u.email.lower().strip()})
    except (signing.BadSignature,ValueError,KeyError,User.DoesNotExist,IntegrityError):
        raise ValidationError("This verification link is invalid, expired, or the address is already verified by another account.")
    return Response({"detail":"Email verified. You can now use all marketplace features."})

@api_view(["POST"])
@authentication_classes([StrictSessionAuthentication])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def forgot_password(request):
    email=serializers.EmailField(max_length=254).run_validation(request.data.get("email","")).lower()
    identity=VerifiedEmail.objects.select_related("user").filter(email=email,user__is_active=True).first()
    if identity and identity.user.email.lower().strip()==email:
        try: send_link(email,"Reset your PlaylistBridge password","reset-password",{"uid":identity.user_id,"token":default_token_generator.make_token(identity.user)})
        except Exception: log.error("Password reset email delivery failed")
    return Response({"detail":"If a verified account matches that address, a recovery link will be sent."})

@api_view(["POST"])
@authentication_classes([StrictSessionAuthentication])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def reset_password(request):
    uid=serializers.IntegerField(min_value=1).run_validation(request.data.get("uid"))
    token=serializers.CharField(max_length=256).run_validation(request.data.get("token",""))
    password=serializers.CharField(max_length=128,min_length=8,trim_whitespace=False).run_validation(request.data.get("password",""))
    with transaction.atomic():
        u=User.objects.select_for_update().filter(pk=uid,is_active=True).first()
        if not u or not verified(u) or not default_token_generator.check_token(u,token):
            raise ValidationError("Invalid or expired password reset link.")
        try: validate_password(password,u)
        except DjangoValidation as exc: raise ValidationError(exc.messages)
        u.set_password(password);u.save(update_fields=["password"])
    # Do not automatically log in as the recovered user.
    return Response({"detail":"Password changed. Sign in with your new password."})

@api_view(["POST"])
@throttle_classes([AuthThrottle])
def export_account(request):
    require_password(request)
    u=request.user
    from .api import ProfileSerializer,PlaylistSerializer,TrackSerializer,SubmissionSerializer,MessageSerializer
    result={"account":{"id":u.pk,"username":u.username,"email":u.email,"joined":u.date_joined,"email_verified":verified(u)},
        "profile":me(u),"playlists":PlaylistSerializer(Playlist.objects.filter(owner=u),many=True).data,
        "tracks":TrackSerializer(Track.objects.filter(owner=u),many=True).data,
        "submissions":SubmissionSerializer(Submission.objects.filter(Q(track__owner=u)|Q(playlist__owner=u)),many=True).data,
        "messages":MessageSerializer(Message.objects.filter(Q(sender=u)|Q(recipient=u)),many=True).data,
        "favorites":list(Favorite.objects.filter(user=u).values("playlist_id")),
        "following":list(Follow.objects.filter(user=u).values("target_id")),
        "collections":list(Collection.objects.filter(owner=u).values("title","description","playlists")),
        "smart_links":list(SmartLink.objects.filter(owner=u).values("slug","title","description","links","published")),
        "notifications":list(Notification.objects.filter(user=u).values("body","read","created")),
        "reports":list(Report.objects.filter(reporter=u).values("playlist_id","track_id","reason","resolved","created"))}
    response=Response(result)
    response["Cache-Control"]="private, no-store"
    return response

@api_view(["POST"])
@throttle_classes([AuthThrottle])
def delete_account(request):
    require_password(request)
    if request.data.get("confirmation")!="DELETE": raise ValidationError("Type DELETE to confirm.")
    if request.user.is_staff or request.user.is_superuser: raise PermissionDenied("Staff account deletion requires an administrator.")
    with transaction.atomic():
        request.user.delete()
        logout(request)
    return Response({"detail":"Account deleted.","csrf":get_token(request)})
