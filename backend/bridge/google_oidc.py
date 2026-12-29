"""Optional Google OpenID Connect; Authlib validates signed ID tokens, nonce and state."""
import logging
import secrets
import re
from django.conf import settings
from django.contrib.auth import login
from django.contrib.auth.models import User
from django.db import transaction,IntegrityError
from django.http import HttpResponseNotFound
from django.shortcuts import redirect
from django.views.decorators.http import require_GET
from authlib.integrations.django_client import OAuth
from .models import GoogleIdentity,Profile,VerifiedEmail
from rest_framework import serializers
oauth=OAuth()
if settings.GOOGLE_OAUTH_ENABLED:
    oauth.register(name="google",client_id=settings.GOOGLE_CLIENT_ID,client_secret=settings.GOOGLE_CLIENT_SECRET,server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",client_kwargs={"scope":"openid email profile","code_challenge_method":"S256"})
log=logging.getLogger(__name__)

def resolve_identity(claims):
    subject=claims.get("sub")
    if not isinstance(subject,str) or not 1<=len(subject)<=255 or claims.get("email_verified") is not True: raise ValueError("Unverified Google identity")
    email=serializers.EmailField(max_length=254).run_validation(claims.get("email")).lower()
    with transaction.atomic():
        identity=GoogleIdentity.objects.select_related("user").filter(subject=subject).first()
        if identity:
            if not identity.user.is_active or identity.user.email.lower()!=email or not VerifiedEmail.objects.filter(user=identity.user,email=email).exists(): raise ValueError("Account needs support.")
            return identity.user
        # Never silently link a password account by email, including an unverified account.
        if User.objects.filter(email__iexact=email).exists() or VerifiedEmail.objects.filter(email=email).exists():
            raise ValueError("Existing account. Use password sign-in.")
        prefix=re.sub(r"[^a-zA-Z0-9_.-]","",email.split("@")[0])[:24] or "creator"
        user=User(username=prefix+"_"+secrets.token_hex(6),email=email)
        user.set_unusable_password();user.save()
        Profile.objects.create(user=user,display_name=str(claims.get("name") or prefix)[:80])
        VerifiedEmail.objects.create(user=user,email=email)
        GoogleIdentity.objects.create(user=user,subject=subject)
        return user

@require_GET
def start(request):
    if not settings.GOOGLE_OAUTH_ENABLED: return HttpResponseNotFound()
    if request.user.is_authenticated: return redirect(settings.PUBLIC_URL.rstrip("/")+"/profile")
    return oauth.google.authorize_redirect(request,settings.PUBLIC_URL.rstrip("/")+"/api/auth/google/callback/")

@require_GET
def callback(request):
    if not settings.GOOGLE_OAUTH_ENABLED: return HttpResponseNotFound()
    if request.user.is_authenticated: return redirect(settings.PUBLIC_URL.rstrip("/")+"/profile")
    try:
        token=oauth.google.authorize_access_token(request)
        info=token.get("userinfo")
        if not token.get("id_token") or not info: raise ValueError("Missing validated ID token")
        user=resolve_identity(info)
        login(request,user,backend="django.contrib.auth.backends.ModelBackend")
    except Exception:
        # Never log raw provider tokens, authorization codes, or user claims.
        log.warning("Google OIDC callback failed")
        return redirect(settings.PUBLIC_URL.rstrip("/")+"/login?auth_error=google")
    return redirect(settings.PUBLIC_URL.rstrip("/")+"/profile")
