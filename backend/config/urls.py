from django.contrib import admin
from django.urls import path,include
from rest_framework.routers import DefaultRouter
from bridge import api, accounts, tools_api, google_oidc
r=DefaultRouter()
r.register("collections",tools_api.Collections,basename="collections")
r.register("smart-links",tools_api.SmartLinks,basename="smart-links")
for name,cls in [("playlists",api.Playlists),("tracks",api.Tracks),("submissions",api.Submissions),("messages",api.Messages)]: r.register(name,cls,basename=name)
urlpatterns=[path("admin/",admin.site.urls),path("api/",include(r.urls)),path("api/session/",api.session),path("api/register/",api.register),path("api/login/",api.signin),path("api/logout/",api.signout),path("api/profile/",api.edit_profile),path("api/profiles/<int:pk>/",api.public_profile),path("api/favorites/",api.favorites),path("api/follow/<int:pk>/",api.follow),path("api/following/",api.following),path("api/notifications/",api.notifications),path("api/report/",api.report),path("api/stats/",api.stats)]

urlpatterns += [path("api/account/verify/request/",accounts.request_verification),path("api/account/verify/confirm/",accounts.confirm_verification),path("api/account/forgot/",accounts.forgot_password),path("api/account/reset/",accounts.reset_password),path("api/account/export/",accounts.export_account),path("api/account/delete/",accounts.delete_account)]

urlpatterns += [path("api/public-links/<slug:slug>/",tools_api.public_link)]

urlpatterns += [path("api/auth/google/start/",google_oidc.start),path("api/auth/google/callback/",google_oidc.callback)]
urlpatterns += [path("api/indexable-content/",api.indexable_content)]
