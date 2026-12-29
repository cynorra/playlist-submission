from django.db import models
from django.contrib.auth.models import User
from django.core.validators import RegexValidator
from django.db.models import Q
spotify_track=RegexValidator(r"^https://open\.spotify\.com/track/[A-Za-z0-9]{22}$","Use a canonical Spotify track URL.")
spotify_playlist=RegexValidator(r"^https://open\.spotify\.com/playlist/[A-Za-z0-9]{22}$","Use a canonical Spotify playlist URL.")
class Profile(models.Model):
    user=models.OneToOneField(User,on_delete=models.CASCADE,related_name="profile")
    display_name=models.CharField(max_length=80)
    bio=models.TextField(max_length=1200,blank=True)
    artist=models.BooleanField(default=True)
    curator=models.BooleanField(default=False)
    genres=models.CharField(max_length=250,blank=True)
    country=models.CharField(max_length=80,blank=True)
    email_notifications=models.BooleanField(default=False)
class Content(models.Model):
    owner=models.ForeignKey(User,on_delete=models.CASCADE)
    title=models.CharField(max_length=120)
    description=models.TextField(max_length=1500,blank=True)
    genre=models.CharField(max_length=60,db_index=True)
    mood=models.CharField(max_length=60,blank=True)
    language=models.CharField(max_length=60,blank=True)
    created=models.DateTimeField(auto_now_add=True)
    hidden=models.BooleanField(default=False)
    class Meta:
        abstract=True
        ordering=["-created"]
class Playlist(Content):
    spotify_url=models.URLField(unique=True,validators=[spotify_playlist])
    country=models.CharField(max_length=80,blank=True)
    accepting=models.BooleanField(default=True)
    verified=models.BooleanField(default=False)
class Track(Content):
    spotify_url=models.URLField(validators=[spotify_track])
    discoverable=models.BooleanField(default=False)
    class Meta(Content.Meta):
        constraints=[models.UniqueConstraint(fields=["owner","spotify_url"],name="unique_owner_track")]
class Submission(models.Model):
    track=models.ForeignKey(Track,on_delete=models.CASCADE)
    playlist=models.ForeignKey(Playlist,on_delete=models.CASCADE)
    pitch=models.TextField(max_length=1000,blank=True)
    status=models.CharField(max_length=16,choices=[(x,x.title()) for x in ["pending","accepted","declined","withdrawn"]],default="pending")
    feedback=models.TextField(max_length=1500,blank=True)
    created=models.DateTimeField(auto_now_add=True)
    reviewed=models.DateTimeField(null=True,blank=True)
    class Meta:
        ordering=["-created"]
        constraints=[models.UniqueConstraint(fields=["track","playlist"],name="unique_submission")]
class Favorite(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE)
    playlist=models.ForeignKey(Playlist,on_delete=models.CASCADE)
    class Meta:
        constraints=[models.UniqueConstraint(fields=["user","playlist"],name="unique_favorite")]
class Follow(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE,related_name="following")
    target=models.ForeignKey(User,on_delete=models.CASCADE,related_name="followers")
    class Meta:
        constraints=[models.UniqueConstraint(fields=["user","target"],name="unique_follow"),models.CheckConstraint(condition=~Q(user=models.F("target")),name="no_self_follow")]
class Message(models.Model):
    sender=models.ForeignKey(User,on_delete=models.CASCADE,related_name="sent_messages")
    recipient=models.ForeignKey(User,on_delete=models.CASCADE,related_name="received_messages")
    body=models.TextField(max_length=2000)
    created=models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering=["-created"]
class Notification(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE)
    body=models.CharField(max_length=250)
    read=models.BooleanField(default=False)
    created=models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering=["-created"]
class Verification(models.Model):
    playlist=models.ForeignKey(Playlist,on_delete=models.CASCADE)
    evidence=models.TextField(max_length=1500)
    status=models.CharField(max_length=12,choices=[("pending","Pending"),("approved","Approved"),("rejected","Rejected")],default="pending")
    created=models.DateTimeField(auto_now_add=True)
    class Meta:
        constraints=[models.UniqueConstraint(fields=["playlist"],condition=Q(status="pending"),name="one_pending_verification")]
class Report(models.Model):
    reporter=models.ForeignKey(User,on_delete=models.CASCADE)
    playlist=models.ForeignKey(Playlist,on_delete=models.CASCADE,null=True,blank=True)
    track=models.ForeignKey(Track,on_delete=models.CASCADE,null=True,blank=True)
    reason=models.TextField(max_length=1000)
    resolved=models.BooleanField(default=False)
    created=models.DateTimeField(auto_now_add=True)
    class Meta:
        constraints=[models.CheckConstraint(condition=(Q(playlist__isnull=False,track__isnull=True)|Q(playlist__isnull=True,track__isnull=False)),name="one_report_target")]

class VerifiedEmail(models.Model):
    user=models.OneToOneField(User,on_delete=models.CASCADE,related_name="verified_identity")
    email=models.EmailField(unique=True)
    verified_at=models.DateTimeField(auto_now_add=True)

class Collection(models.Model):
    owner=models.ForeignKey(User,on_delete=models.CASCADE)
    title=models.CharField(max_length=80)
    description=models.CharField(max_length=300,blank=True)
    playlists=models.ManyToManyField(Playlist,blank=True)
    created=models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering=["-created"]
        constraints=[models.UniqueConstraint(fields=["owner","title"],name="unique_collection_title")]

class SmartLink(models.Model):
    owner=models.ForeignKey(User,on_delete=models.CASCADE)
    slug=models.SlugField(max_length=64,unique=True)
    title=models.CharField(max_length=100)
    description=models.CharField(max_length=400,blank=True)
    links=models.JSONField(default=dict)
    published=models.BooleanField(default=False)
    hidden=models.BooleanField(default=False)
    created=models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering=["-created"]

class GoogleIdentity(models.Model):
    user=models.OneToOneField(User,on_delete=models.CASCADE,related_name="google_identity")
    subject=models.CharField(max_length=255,unique=True)
    created=models.DateTimeField(auto_now_add=True)
