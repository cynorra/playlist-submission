from urllib.parse import urlsplit
from django.db import IntegrityError,transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers,viewsets,permissions
from rest_framework.decorators import action,api_view,permission_classes
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from .models import Collection,Playlist,SmartLink
from .api import PlaylistSerializer,require_verified

PLATFORMS={"Spotify":{"open.spotify.com"},"Apple Music":{"music.apple.com"},"YouTube Music":{"music.youtube.com"},"SoundCloud":{"soundcloud.com"},"Bandcamp":set(),"Deezer":{"www.deezer.com","deezer.com"},"Tidal":{"tidal.com","listen.tidal.com"}}

class CollectionSerializer(serializers.ModelSerializer):
    playlists=serializers.SerializerMethodField()
    class Meta:
        model=Collection
        fields=["id","title","description","playlists","created"]
        read_only_fields=["created"]
    def get_playlists(self,obj):
        return PlaylistSerializer(obj.playlists.filter(hidden=False,owner__is_active=True),many=True).data

class Collections(viewsets.ModelViewSet):
    serializer_class=CollectionSerializer
    def get_queryset(self): return Collection.objects.filter(owner=self.request.user)
    def perform_create(self,s):
        if self.get_queryset().count()>=50: raise ValidationError("Collection limit reached.")
        try:
            with transaction.atomic(): s.save(owner=self.request.user)
        except IntegrityError: raise ValidationError("Use a unique collection name.")
    def perform_update(self,s):
        try:
            with transaction.atomic(): s.save()
        except IntegrityError: raise ValidationError("Use a unique collection name.")
    @action(detail=True,methods=["post"])
    def membership(self,request,pk=None):
        id=serializers.IntegerField(min_value=1).run_validation(request.data.get("playlist"))
        add=serializers.BooleanField().run_validation(request.data.get("add",True))
        with transaction.atomic():
            c=get_object_or_404(self.get_queryset().select_for_update(),pk=pk)
            if not add: c.playlists.remove(id)
            else:
                p=get_object_or_404(Playlist,pk=id,hidden=False,owner__is_active=True)
                if c.playlists.count()>=200 and not c.playlists.filter(pk=id).exists(): raise ValidationError("Playlist limit reached.")
                c.playlists.add(p)
        return Response(CollectionSerializer(c).data)

class SmartLinkSerializer(serializers.ModelSerializer):
    owner_name=serializers.CharField(source="owner.username",read_only=True)
    class Meta:
        model=SmartLink
        fields=["id","slug","title","description","links","published","owner_name","created"]
        read_only_fields=["created"]
    def validate_slug(self,v):
        if v!=v.lower() or not v.replace("-","").isalnum() or len(v)<3: raise serializers.ValidationError("Use at least 3 lowercase letters, numbers, or hyphens.")
        return v
    def validate_links(self,value):
        if not isinstance(value,dict) or not 1<=len(value)<=len(PLATFORMS): raise serializers.ValidationError("Add at least one supported platform link.")
        for name,url in value.items():
            if name not in PLATFORMS or not isinstance(url,str) or len(url)>500 or any(c.isspace() for c in url): raise serializers.ValidationError("Invalid platform or URL.")
            try:
                parsed=urlsplit(url)
                hostname=parsed.hostname or ""
                is_bandcamp=name=="Bandcamp" and (hostname=="bandcamp.com" or hostname.endswith(".bandcamp.com"))
                if parsed.scheme!="https" or (hostname not in PLATFORMS[name] and not is_bandcamp) or parsed.username or parsed.password or parsed.port is not None or not parsed.path.strip("/"):
                    raise ValueError()
            except ValueError: raise serializers.ValidationError("Use a direct HTTPS link to "+name+".")
        return value
class SmartLinks(viewsets.ModelViewSet):
    serializer_class=SmartLinkSerializer
    def get_queryset(self): return SmartLink.objects.filter(owner=self.request.user)
    def perform_create(self,s):
        require_verified(self.request.user)
        if self.get_queryset().count()>=100: raise ValidationError("Smart link limit reached.")
        try:
            with transaction.atomic(): s.save(owner=self.request.user)
        except IntegrityError: raise ValidationError("This URL is already in use.")
    def perform_update(self,s):
        require_verified(self.request.user)
        if s.instance.hidden: raise ValidationError("This link is restricted. Contact support.")
        try:
            with transaction.atomic(): s.save()
        except IntegrityError: raise ValidationError("This URL is already in use.")
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_link(request,slug):
    obj=get_object_or_404(SmartLink,slug=slug,published=True,hidden=False,owner__is_active=True)
    return Response(SmartLinkSerializer(obj).data)
