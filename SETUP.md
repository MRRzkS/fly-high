# HITTER PROTOCOL — Setup Guide

Your daily training app as an installable iPhone web app (PWA).
**Free forever. Never expires. Works offline. No Mac, no App Store, no $99.**

What you traded away (your choice, wisely made):
- ❌ Lock-screen widget — impossible for web apps; that door stays open for a native Phase 2 later.
- ⚠️ The 17:00 reminder is handled by an iOS Shortcuts automation (Part 3), because Apple does not let web apps schedule their own notifications.

Files in this folder — upload ALL of them, exactly as they are:

```
index.html              ← the app
app.js                  ← the logic
sw.js                   ← offline support
manifest.webmanifest    ← install metadata
icon-192.png
icon-512.png
icon-maskable-512.png
apple-touch-icon.png    ← home screen icon
```

---

## Part 1 — Host it on GitHub Pages (free, ~10 minutes, one time)

1. Go to **github.com** and sign in (create a free account if needed — as an informatics student you will want one anyway).
2. Top-right **+** → **New repository**.
   - Repository name: `hitter-protocol`
   - Visibility: **Public** (required for free Pages)
   - Click **Create repository**.
3. On the new repo page, click **uploading an existing file** (link in the setup text).
4. Drag **all 8 files** from this folder into the upload area → click **Commit changes**.
5. Go to **Settings** (tab) → **Pages** (left sidebar).
   - Under *Build and deployment* → Source: **Deploy from a branch**
   - Branch: **main**, folder: **/ (root)** → **Save**.
6. Wait 1–2 minutes, refresh the Pages screen. Your app is now live at:

```
https://YOUR-USERNAME.github.io/hitter-protocol/
```

---

## Part 2 — Install it on your iPhone (~1 minute)

1. Open that URL in **Safari** (must be Safari, not Chrome).
2. Tap the **Share** button (square with arrow).
3. Tap **Add to Home Screen** → **Add**.
4. From now on, **always open it from the home screen icon** — that is the real app: fullscreen, offline-capable, with its own storage.

First launch caches everything; after that it works with no internet at all — gym, kosan, anywhere.

---

## Part 3 — The 17:00 Sentinel (iOS Shortcuts, ~2 minutes)

Apple forbids web apps from scheduling their own notifications, so we deputize the Shortcuts app:

1. Open the **Shortcuts** app → **Automation** tab → **+** (New Automation).
2. Choose **Time of Day** → set **17:00**, Repeat: **Daily**.
3. Select **Run Immediately** (so it fires without asking) → **Next**.
4. Choose **New Blank Automation** → **Add Action** → search **"Show Notification"**.
5. Set the text, for example: `Hitter Protocol — the dial awaits.`
6. Tap **Done**.

**Honest note:** this fires every day at 17:00 whether or not you have trained — Shortcuts cannot see inside the app. Consider it a butler who announces dinner regardless; if you have already eaten, dismiss him with a swipe.

---

## Part 4 — Guard your data

- Your streak lives **on the phone, tied to the home screen icon**. Deleting the icon deletes the streak.
- Insurance: in the app, open **Backup & data** → **Export** → copy the text into Apple Notes occasionally. **Import** restores it on any device.

---

## Part 5 — Updates

When you receive updated files later: open the repo on github.com → **Add file → Upload files** → drag the changed files → **Commit**. The installed app picks up the new version on its next launch (force-close it once if it seems stale).

---

## Part 6 — Phase 2: the widget door (for later)

When you are ready for the Duolingo-style lock-screen widget, the path is: native SwiftUI app + WidgetKit, built free on GitHub Actions cloud Mac runners, signed and installed weekly via Sideloadly on your Windows PC (or annually with the paid developer account). Say the word and the code shall be written.

*The routine never changes — only the dial does.*
