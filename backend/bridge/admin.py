from django.contrib import admin
from django.db import transaction
from .models import *
@admin.register(Verification)
class VerificationAdmin(admin.ModelAdmin):
    list_display=("playlist","status","created")
    readonly_fields=("playlist","evidence","created","status")
    actions=["approve","reject"]
    @admin.action(description="Approve selected ownership requests")
    def approve(self,request,queryset):
        with transaction.atomic():
            for item in queryset.select_for_update().filter(status="pending"):
                item.status="approved"; item.save(update_fields=["status"])
                Playlist.objects.filter(pk=item.playlist_id).update(verified=True)
    @admin.action(description="Reject selected ownership requests")
    def reject(self,request,queryset):
        queryset.filter(status="pending").update(status="rejected")
for model in [Profile,Playlist,Track,Submission,Favorite,Follow,Message,Notification,Report,Collection,SmartLink,VerifiedEmail]:
    admin.site.register(model)
