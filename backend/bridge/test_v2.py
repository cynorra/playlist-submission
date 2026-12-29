from django.test import TestCase,override_settings
from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from rest_framework.test import APIClient
from .accounts import verification_token
from .models import *
from urllib.parse import urlsplit,parse_qs

@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AccountToolTests(TestCase):
    def setUp(self):
        self.u=User.objects.create_user("artist","artist@example.org","Good-long-test-19040!")
        self.v=User.objects.create_user("curator","curator@example.org","Good-long-test-19040!")
        Profile.objects.create(user=self.u,display_name="Artist")
        Profile.objects.create(user=self.v,display_name="Curator",curator=True)
        self.p=Playlist.objects.create(owner=self.v,title="Real QA playlist",genre="Indie",spotify_url="https://open.spotify.com/playlist/"+"x"*22)
        self.c=APIClient();self.c.force_authenticate(self.u)
    def test_verify_and_reset(self):
        r=self.c.post("/api/account/verify/request/",{});self.assertEqual(r.status_code,200)
        self.assertEqual(len(mail.outbox),1)
        token=parse_qs(urlsplit(mail.outbox[0].body.splitlines()[1]).fragment)["token"][0]
        r=self.c.post("/api/account/verify/confirm/",{"token":token});self.assertEqual(r.status_code,200,r.data)
        self.assertEqual(VerifiedEmail.objects.get(user=self.u).email,self.u.email)
        self.assertTrue(self.c.get("/api/session/").data["user"]["email_verified"])
        self.c.force_authenticate(None)
        self.assertEqual(self.c.post("/api/account/forgot/",{"email":self.u.email}).status_code,200)
        self.assertEqual(len(mail.outbox),2)
        params={k:v[0] for k,v in parse_qs(urlsplit(mail.outbox[1].body.splitlines()[1]).fragment).items()}
        params["password"]="New-password-20271!"
        self.assertEqual(self.c.post("/api/account/reset/",params).status_code,200)
        self.u.refresh_from_db();self.assertTrue(self.u.check_password(params["password"]))
        self.assertEqual(self.c.post("/api/account/reset/",params).status_code,400)
    def test_unverified_no_reset_or_email_collision(self):
        self.c.post("/api/account/forgot/",{"email":self.u.email});self.assertEqual(len(mail.outbox),0)
        VerifiedEmail.objects.create(user=self.v,email=self.u.email)
        self.assertEqual(self.c.post("/api/account/verify/confirm/",{"token":verification_token(self.u)}).status_code,400)
    @override_settings(REQUIRE_VERIFIED_EMAIL=True)
    def test_verify_gate(self):
        body={"title":"Track","genre":"Indie","spotify_url":"https://open.spotify.com/track/"+"a"*22}
        self.assertEqual(self.c.post("/api/tracks/",body).status_code,403)
        VerifiedEmail.objects.create(user=self.u,email=self.u.email)
        self.assertEqual(self.c.post("/api/tracks/",body).status_code,201)
    def test_export_delete(self):
        Message.objects.create(sender=self.v,recipient=self.u,body="hello")
        self.assertEqual(self.c.post("/api/account/export/",{"password":"wrong"}).status_code,403)
        r=self.c.post("/api/account/export/",{"password":"Good-long-test-19040!"});self.assertEqual(r.status_code,200)
        self.assertEqual(r.data["account"]["email"],self.u.email);self.assertEqual(len(r.data["messages"]),1)
        self.assertNotIn("password",r.data["account"])
        self.assertEqual(self.c.post("/api/account/delete/",{"password":"Good-long-test-19040!","confirmation":"no"}).status_code,400)
        self.assertEqual(self.c.post("/api/account/delete/",{"password":"Good-long-test-19040!","confirmation":"DELETE"}).status_code,200)
        self.assertFalse(User.objects.filter(username="artist").exists())
        self.assertTrue(User.objects.filter(username="curator").exists())
    def test_collection_ownership(self):
        r=self.c.post("/api/collections/",{"title":"Indie favorites"});self.assertEqual(r.status_code,201,r.data);url="/api/collections/"+str(r.data["id"])+"/"
        r=self.c.post(url+"membership/",{"playlist":self.p.pk,"add":True});self.assertEqual(r.status_code,200);self.assertEqual(len(r.data["playlists"]),1)
        self.c.force_authenticate(self.v)
        self.assertEqual(self.c.get(url).status_code,404)
        self.assertEqual(self.c.post(url+"membership/",{"playlist":self.p.pk}).status_code,404)
        self.c.force_authenticate(self.u)
        self.p.hidden=True;self.p.save()
        self.assertEqual(len(self.c.get(url).data["playlists"]),0)
    def test_smart_links(self):
        body={"slug":"new-song","title":"New song","links":{"Spotify":"https://open.spotify.com/track/"+"a"*22},"published":False}
        r=self.c.post("/api/smart-links/",body,format="json");self.assertEqual(r.status_code,201,r.data);url="/api/smart-links/"+str(r.data["id"])+"/"
        self.assertEqual(self.c.get("/api/public-links/new-song/").status_code,404)
        self.assertEqual(self.c.patch(url,{"published":True},format="json").status_code,200)
        self.assertEqual(self.c.get("/api/public-links/new-song/").status_code,200)
        for bad in ["https://open.spotify.com.evil.org/a","javascript:alert(1)","https://open.spotify.com@evil.org/a","https://open.spotify.com/a b"]:
            self.assertEqual(self.c.patch(url,{"links":{"Spotify":bad}},format="json").status_code,400)
        self.c.force_authenticate(self.v);self.assertEqual(self.c.patch(url,{"title":"hijacked"},format="json").status_code,404)
    def test_csrf_reset(self):
        c=APIClient(enforce_csrf_checks=True)
        self.assertEqual(c.post("/api/account/forgot/",{"email":self.u.email}).status_code,403)

class GoogleIdentityTests(TestCase):
    def test_disabled_routes(self):
        c=APIClient()
        self.assertEqual(c.get("/api/auth/google/start/").status_code,404)
        self.assertEqual(c.get("/api/auth/google/callback/").status_code,404)
    def test_google_subject_and_no_auto_link(self):
        from .google_oidc import resolve_identity
        claims={"sub":"test-subject","email":"google@example.org","email_verified":True,"name":"Artist"}
        u=resolve_identity(claims);self.assertFalse(u.has_usable_password());self.assertEqual(resolve_identity(claims).pk,u.pk)
        self.assertTrue(VerifiedEmail.objects.filter(user=u,email=u.email).exists())
        with self.assertRaises(ValueError): resolve_identity({**claims,"sub":"other-subject"})
        with self.assertRaises(ValueError): resolve_identity({**claims,"email_verified":False})
        with self.assertRaises(ValueError): resolve_identity({**claims,"email":"changed@example.org"})

class PublicIndexTests(TestCase):
    def test_only_eligible_public_content(self):
        u=User.objects.create_user("indexartist",password="Good-long-password!")
        Profile.objects.create(user=u,display_name="Index artist",bio="A detailed original artist biography. "*8)
        long="A substantive playlist description for music discovery. "*8
        p=Playlist.objects.create(owner=u,title="Public playlist",description=long,genre="Indie",spotify_url="https://open.spotify.com/playlist/"+"a"*22)
        private=Track.objects.create(owner=u,title="Private track",description=long,genre="Indie",spotify_url="https://open.spotify.com/track/"+"b"*22,discoverable=False)
        hidden=Playlist.objects.create(owner=u,title="Hidden playlist",description=long,genre="Indie",spotify_url="https://open.spotify.com/playlist/"+"c"*22,hidden=True)
        c=APIClient();r=c.get("/api/indexable-content/")
        self.assertEqual(r.status_code,200)
        paths=r.data["paths"]
        self.assertIn("/listing/playlist/"+str(p.pk),paths)
        self.assertIn("/creator/"+str(u.pk),paths)
        self.assertNotIn("/listing/track/"+str(private.pk),paths)
        self.assertNotIn("/listing/playlist/"+str(hidden.pk),paths)
        self.assertEqual(c.get("/api/session/")["Cache-Control"],"private, no-store")
