To share one song, open the track's own menu, choose **Share**, then copy the link. A correct web link contains `open.spotify.com/track/` followed by an identifier. If yours says something else, find your symptom below.

## Copy the link

**Phone:** tap the three-dot menu next to the song, choose Share, then copy the link.

**Desktop:** right-click the song, or use its three-dot menu, choose Share, then **Copy Link**.

Start from the song row. Starting from the album or artist header gives you a link to the whole release or profile.

## Find your problem

| What you see | What happened | Fix |
|---|---|---|
| Address contains `/album/` | You copied the release | Copy from the song row instead |
| Address contains `/artist/` | You copied your profile | Open the song, then share it |
| Address contains `/playlist/` | You copied a list that includes the song | Open the song in that list, share the song |
| Starts with `spotify:track:` | That is a URI, not a web link | Share again without holding Alt or Option |
| Short or redirecting link | A share service shortened it | Open it, then copy the address of the track page |
| Language code in the path | The link was localised | Keep only `/track/` and the identifier |
| Opens the wrong version | Two releases hold similar recordings | See the version check below |
| Opens, but a form rejects it | The form expects the standard shape | See the next section |

## Why a form can reject a link that plays

Playlist Submission's Artist Studio expects `https://open.spotify.com/track/` followed by the recording's 22-character identifier. A shortened address can play perfectly in a browser and still fail the check. Open it, find the identifier on the track page and use the standard shape. Do not shorten or retype the identifier; copy all of it.

Extra text after a question mark is tracking information added by sharing. Playlist Submission discards it when it saves the link.

## Version check

A radio edit and an extended mix can share artwork and nearly identical titles. A format check cannot tell them apart.

1. Note the duration you expect.
2. Open the link and compare.
3. Jump to the point where the versions differ, such as an intro that one of them cuts.

For a stronger test, send the link to someone who knows only which version you intend and ask them to describe the first five seconds. “Crowd noise” when you expected a clean guitar tells you immediately.

## Links for different places

**In an email or message,** paste the full track address on its own line. Avoid hiding it behind words; cautious readers like to see where a link goes.

**In a social post,** a single link to the track works for Spotify listeners only. If you release on several services, use a page that lists each one, and test every button.

**In print,** nobody will type a 22-character identifier. Use a Spotify Code or a short address on a domain you control, and scan it with a second phone before printing hundreds.

## Two related things people mix up

A **Spotify Code** is the scannable barcode you can display from the song menu. It is useful on a poster and useless in a submission form.

An **embed code** is a block of HTML for placing a player on a web page. A curator asking for your song wants the link, not the embed.

If the track is not live yet, there is no public link to share. Wait for release, or ask the curator whether they accept private previews, which Playlist Submission's track form does not. If the link leads to a page under the wrong act, follow the [wrong artist profile guide](/guides/spotify-wrong-artist).

## Sending more than one song

A curator who receives three links in a row has to guess which one you mean. Choose one. If you are asked for several, label each line with title, version and length, and put the preferred track first:

> 1. Low Water (radio edit, 3:02): link
> 2. Low Water (full version, 4:41): link

## When someone says your link is broken

Ask what they see, not whether it works. "Unavailable in my country", "opens a different song" and "asks me to log in" are three different problems. The first may be a release territory setting to raise with your distributor; the second means a link was copied from the wrong row; the third is normal for playback. Then open your own saved copy and compare the two addresses character by character. A link cut in half by a line break is a common culprit in email.

## Before you paste it anywhere

- Put the link on its own line so punctuation does not become part of it.
- Open it once while signed out. Playback may require an account, but the title and artist should be right.
- Replace it everywhere if you find a mistake: pitch drafts, scheduled posts and your [press kit](/guides/music-press-kit).

## Source

- [Spotify: share from Spotify](https://support.spotify.com/us/article/share-from-spotify/)
