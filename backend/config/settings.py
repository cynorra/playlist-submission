import os
from pathlib import Path
BASE_DIR=Path(__file__).resolve().parent.parent
DEBUG=os.getenv("DEBUG","0")=="1"
SECRET_KEY=os.getenv("SECRET_KEY","dev-only-not-for-production" if DEBUG else "")
if not SECRET_KEY or (not DEBUG and len(SECRET_KEY)<50): raise RuntimeError("Set a strong SECRET_KEY")
ALLOWED_HOSTS=os.getenv("ALLOWED_HOSTS","localhost,127.0.0.1").split(",")
CSRF_TRUSTED_ORIGINS=[v for v in os.getenv("CSRF_TRUSTED_ORIGINS","").split(",") if v]
INSTALLED_APPS=["django.contrib.admin","django.contrib.auth","django.contrib.contenttypes","django.contrib.sessions","django.contrib.messages","django.contrib.staticfiles","rest_framework","bridge"]
MIDDLEWARE=["django.middleware.security.SecurityMiddleware","bridge.middleware.ApiNoStoreMiddleware","django.contrib.sessions.middleware.SessionMiddleware","django.middleware.common.CommonMiddleware","django.middleware.csrf.CsrfViewMiddleware","django.contrib.auth.middleware.AuthenticationMiddleware","django.contrib.messages.middleware.MessageMiddleware","django.middleware.clickjacking.XFrameOptionsMiddleware"]
ROOT_URLCONF="config.urls"
TEMPLATES=[{"BACKEND":"django.template.backends.django.DjangoTemplates","APP_DIRS":True,"OPTIONS":{"context_processors":["django.template.context_processors.request","django.contrib.auth.context_processors.auth","django.contrib.messages.context_processors.messages"]}}]
WSGI_APPLICATION="config.wsgi.application"
DATABASES={"default":{"ENGINE":"django.db.backends.postgresql","NAME":os.getenv("POSTGRES_DB","playlistbridge"),"USER":os.getenv("POSTGRES_USER","playlistbridge"),"PASSWORD":os.getenv("POSTGRES_PASSWORD",""),"HOST":os.getenv("POSTGRES_HOST","db"),"PORT":5432}} if os.getenv("POSTGRES_HOST") else {"default":{"ENGINE":"django.db.backends.sqlite3","NAME":BASE_DIR/"db.sqlite3"}}
if not DEBUG and DATABASES["default"]["ENGINE"].endswith("sqlite3"): raise RuntimeError("Production requires PostgreSQL")
AUTH_PASSWORD_VALIDATORS=[{"NAME":"django.contrib.auth.password_validation."+v} for v in ["UserAttributeSimilarityValidator","MinimumLengthValidator","CommonPasswordValidator","NumericPasswordValidator"]]
LANGUAGE_CODE="en-us"
TIME_ZONE="UTC"
USE_TZ=True
STATIC_URL="/static/"
STATIC_ROOT=BASE_DIR/"staticfiles"
DEFAULT_AUTO_FIELD="django.db.models.BigAutoField"
SESSION_COOKIE_HTTPONLY=True
SESSION_COOKIE_SECURE=not DEBUG
CSRF_COOKIE_SECURE=not DEBUG
SESSION_COOKIE_SAMESITE="Lax"
CSRF_COOKIE_SAMESITE="Lax"
SECURE_SSL_REDIRECT=not DEBUG
SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO","https")
SECURE_HSTS_SECONDS=31536000 if not DEBUG else 0
SECURE_CONTENT_TYPE_NOSNIFF=True
X_FRAME_OPTIONS="DENY"
REST_FRAMEWORK={"DEFAULT_AUTHENTICATION_CLASSES":["rest_framework.authentication.SessionAuthentication"],"DEFAULT_PERMISSION_CLASSES":["rest_framework.permissions.IsAuthenticated"],"DEFAULT_THROTTLE_CLASSES":["rest_framework.throttling.AnonRateThrottle","rest_framework.throttling.UserRateThrottle"],"DEFAULT_THROTTLE_RATES":{"anon":"60/min","user":"120/min","auth":"8/min","submit":"20/hour","message":"30/hour"},"DEFAULT_PAGINATION_CLASS":"rest_framework.pagination.PageNumberPagination","PAGE_SIZE":24}
REDIS_URL=os.getenv("REDIS_URL","")
CACHES={"default":{"BACKEND":"django.core.cache.backends.redis.RedisCache","LOCATION":REDIS_URL}} if REDIS_URL else {"default":{"BACKEND":"django.core.cache.backends.locmem.LocMemCache"}}
CELERY_BROKER_URL=REDIS_URL or "memory://"
CELERY_TASK_ALWAYS_EAGER=not bool(REDIS_URL)
CELERY_TASK_IGNORE_RESULT=True
EMAIL_BACKEND=os.getenv("EMAIL_BACKEND","django.core.mail.backends.console.EmailBackend")
EMAIL_HOST=os.getenv("EMAIL_HOST","localhost")
EMAIL_PORT=int(os.getenv("EMAIL_PORT","587"))
EMAIL_HOST_USER=os.getenv("EMAIL_HOST_USER","")
EMAIL_HOST_PASSWORD=os.getenv("EMAIL_HOST_PASSWORD","")
EMAIL_USE_TLS=True
DEFAULT_FROM_EMAIL=os.getenv("DEFAULT_FROM_EMAIL","hello@example.com")
PUBLIC_URL=os.getenv("PUBLIC_URL","http://localhost:3000")

REQUIRE_VERIFIED_EMAIL=os.getenv("REQUIRE_VERIFIED_EMAIL","0" if DEBUG else "1")=="1"
PASSWORD_RESET_TIMEOUT=3600
EMAIL_TIMEOUT=10
DATA_UPLOAD_MAX_MEMORY_SIZE=512*1024
GOOGLE_CLIENT_ID=os.getenv("GOOGLE_CLIENT_ID","")
GOOGLE_CLIENT_SECRET=os.getenv("GOOGLE_CLIENT_SECRET","")
GOOGLE_OAUTH_ENABLED=bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)
if not DEBUG:
    from urllib.parse import urlsplit
    _public=urlsplit(PUBLIC_URL)
    if _public.scheme!="https" or not _public.netloc or _public.path not in ("","/") or _public.query or _public.fragment:
        raise RuntimeError("PUBLIC_URL must be the actual HTTPS origin")
    if EMAIL_BACKEND!="django.core.mail.backends.smtp.EmailBackend" or not EMAIL_HOST_USER or not EMAIL_HOST_PASSWORD:
        raise RuntimeError("Configure SMTP email delivery for production")
    if not REDIS_URL or not os.getenv("POSTGRES_PASSWORD") or SECRET_KEY.startswith("REPLACE_") or os.getenv("POSTGRES_PASSWORD","").startswith("REPLACE_") or EMAIL_HOST_PASSWORD.startswith("REPLACE_"):
        raise RuntimeError("Configure production Redis and private database/application secrets")

REST_FRAMEWORK["NUM_PROXIES"]=int(os.getenv("TRUSTED_PROXY_COUNT","0" if DEBUG else "1"))
