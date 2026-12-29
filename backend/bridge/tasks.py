from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
from .models import Notification, VerifiedEmail
@shared_task
def email_notice(pk):
    n=Notification.objects.select_related("user__profile").filter(pk=pk).first()
    if n and n.user.email and n.user.profile.email_notifications and VerifiedEmail.objects.filter(user=n.user,email=n.user.email.lower().strip()).exists():
        send_mail("PlaylistBridge update",n.body,settings.DEFAULT_FROM_EMAIL,[n.user.email])
