from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from .models import *
from .api import canonical
from rest_framework.exceptions import ValidationError
class MarketplaceTests(TestCase):
    def setUp(self):
        self.a=User.objects.create_user("artist",password="Test-strong-2915!")
        self.c=User.objects.create_user("curator",password="Test-strong-2915!")
        self.x=User.objects.create_user("outsider",password="Test-strong-2915!")
        Profile.objects.create(user=self.a,display_name="Artist")
        Profile.objects.create(user=self.c,display_name="Curator",curator=True)
        Profile.objects.create(user=self.x,display_name="Outsider")
        self.t=Track.objects.create(owner=self.a,title="Test track",genre="Indie",spotify_url="https://open.spotify.com/track/"+"a"*22)
        self.p=Playlist.objects.create(owner=self.c,title="Test playlist",genre="Indie",spotify_url="https://open.spotify.com/playlist/"+"b"*22)
        self.client=APIClient()
    def as_user(self,u): self.client.force_authenticate(u)
    def send(self):
        self.as_user(self.a); return self.client.post("/api/submissions/send/",{"track":self.t.pk,"playlist":self.p.pk,"pitch":"Relevant sound"},format="json")
    def test_canonical(self):
        self.assertEqual(canonical(self.t.spotify_url+"?si=abc","track"),self.t.spotify_url)
        for u in ["https://evil.org/track/"+"a"*22,"http://open.spotify.com/track/"+"a"*22,"https://open.spotify.com@evil.org/track/"+"a"*22]:
            with self.assertRaises(ValidationError): canonical(u,"track")
    def test_private_track(self):
        self.assertEqual(self.client.get("/api/tracks/").json()["count"],0)
        self.assertEqual(self.client.get("/api/tracks/"+str(self.t.pk)+"/").status_code,404)
    def test_flow(self):
        r=self.send(); self.assertEqual(r.status_code,201,r.data); pk=r.data["id"]
        self.assertEqual(self.send().status_code,400)
        self.as_user(self.x); self.assertEqual(self.client.get("/api/submissions/").json()["count"],0)
        self.assertEqual(self.client.post(f"/api/submissions/{pk}/review/",{"status":"accepted"}).status_code,404)
        self.as_user(self.a); self.assertEqual(self.client.post(f"/api/submissions/{pk}/review/",{"status":"accepted"}).status_code,403)
        self.as_user(self.c); self.assertEqual(self.client.post(f"/api/submissions/{pk}/review/",{"status":"accepted","feedback":"Fits"}).status_code,200)
        self.assertEqual(self.client.post(f"/api/submissions/{pk}/review/",{"status":"declined"}).status_code,400)
        self.assertTrue(Notification.objects.filter(user=self.a,body__contains="accepted").exists())
        self.as_user(self.a); self.assertEqual(self.client.get("/api/stats/").data["accepted"],1)
    def test_submission_status_totals_are_scoped(self):
        r = self.send()
        self.assertEqual(r.status_code,201)
        self.as_user(self.a)
        stats = self.client.get("/api/stats/").data
        self.assertEqual((stats["sent"],stats["sent_pending"],stats["received_pending"]),(1,1,0))
        self.as_user(self.c)
        self.assertEqual(self.client.get("/api/stats/").data["received_pending"],1)
        self.client.post(f"/api/submissions/{r.data['id']}/review/",{"status":"declined"})
        stats = self.client.get("/api/stats/").data
        self.assertEqual((stats["received_pending"],stats["received_declined"]),(0,1))
        self.as_user(self.x)
        stats = self.client.get("/api/stats/").data
        self.assertEqual(sum(v for k,v in stats.items() if k.startswith(("sent_","received_"))),0)
    def test_closed_and_impersonation(self):
        self.p.accepting=False;self.p.save(); self.assertEqual(self.send().status_code,400)
        self.p.accepting=True;self.p.save(); self.as_user(self.x)
        self.assertEqual(self.client.post("/api/submissions/send/",{"track":self.t.pk,"playlist":self.p.pk}).status_code,403)
    def test_owner_and_verification(self):
        self.as_user(self.x);self.assertEqual(self.client.patch(f"/api/playlists/{self.p.pk}/",{"title":"Hijack"}).status_code,404)
        self.as_user(self.c);r=self.client.patch(f"/api/playlists/{self.p.pk}/",{"verified":True}); self.assertEqual(r.status_code,200);self.p.refresh_from_db();self.assertFalse(self.p.verified)
        self.assertEqual(self.client.post(f"/api/playlists/{self.p.pk}/verify/",{"evidence":"Proof of ownership"}).status_code,201)
        self.assertEqual(self.client.post(f"/api/playlists/{self.p.pk}/verify/",{"evidence":"Proof of ownership"}).status_code,400)
    def test_messages(self):
        self.as_user(self.x); self.assertEqual(self.client.post("/api/messages/",{"recipient":self.c.pk,"body":"spam"}).status_code,403)
        self.send(); self.assertEqual(self.client.post("/api/messages/",{"recipient":self.c.pk,"body":"Hello"}).status_code,201)
        self.as_user(self.x); self.assertEqual(self.client.get("/api/messages/").data["count"],0)
    def test_favorite_and_follow(self):
        self.as_user(self.a); u=f"/api/playlists/{self.p.pk}/favorite/"
        self.assertEqual(self.client.post(u,{"saved":True},format="json").status_code,200)
        self.assertEqual(len(self.client.get("/api/favorites/").data),1)
        self.client.post(u,{"saved":False},format="json");self.assertEqual(len(self.client.get("/api/favorites/").data),0)
        self.assertEqual(self.client.post(f"/api/follow/{self.a.pk}/",{}).status_code,400)
        self.assertEqual(self.client.post(f"/api/follow/{self.c.pk}/",{}).status_code,200)
    def test_search_and_match(self):
        self.as_user(self.a); self.a.profile.genres="Indie";self.a.profile.save()
        self.assertEqual(self.client.get("/api/playlists/?genre=Indie&match=1").data["count"],1)
        self.assertEqual(self.client.get("/api/playlists/?genre=Pop").data["count"],0)
    def test_csrf(self):
        c=APIClient(enforce_csrf_checks=True)
        payload={"username":"newartist","email":"new@example.com","password":"Bizarre-Strong-1904!"}
        self.assertEqual(c.post("/api/register/",payload,format="json").status_code,403)
        token=c.get("/api/session/").data["csrf"]
        r=c.post("/api/register/",payload,format="json",HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code,201,r.content)
        self.assertEqual(c.get("/api/session/").data["user"]["username"],"newartist")
