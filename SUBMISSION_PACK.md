# Submission pack — TechArenaX Vibe Coding Challenge S01

Copy-paste answers for the Google Form (submission window: **7 Dec 2026, 12:00 AM → 10 Dec 2026, 11:59 PM BST, UTC+6**).

| # | Field | Answer |
|---|---|---|
| 1 | Team name & Team ID (fill in the form only — never commit personal details here) | `<YOUR TEAM NAME>` · `<TEAM ID from the registration email>` |
| 2 | Team leader's email (used at registration) | `<YOUR REGISTERED EMAIL>` |
| 3 | Project title & short description | **Hatekhori (হাতেখড়ি) — learn Bangla Sign Language with live AI coaching.** A free web app that teaches the BdSL fingerspelling alphabet and digits to the hearing family, teachers and classmates of deaf children. Show a sign to your webcam and an on-device AI (MediaPipe hand tracking + our own model trained on the BdSL47 dataset) recognises it and tells you which finger to bend or straighten. Includes spaced-repetition practice, a fingerspelling board, Text → Sign, and a no-camera mode. Nothing is uploaded: everything runs in the browser. |
| 4 | Live web app URL | https://hatekhori.vercel.app |
| 5 | GitHub repository URL | https://github.com/ishruq1317/hatekhori |
| 6 | Final commit URL | `https://github.com/ishruq1317/hatekhori/commit/<FULL SHA>` — see below |
| 7 | Demo video URL | `<YouTube (unlisted) or Google Drive link — set sharing to "Anyone with the link">` |
| 8 | Demo login credentials | **Not required** — the app has no accounts or login. Open the URL and start; use *"No camera? Watch the demo"* if the device has no webcam. |
| 9 | AI tools used | Claude Code with Claude Opus 5.5 (Anthropic) — primary coding agent for architecture, code, ML pipeline, tests and docs; Claude Fable 5.2 — one planning consultation (advice only); Claude Sonnet 5.5 and Haiku 5.5 — research helpers (dataset licences, statistics, free-tier limits); Google MediaPipe Hand Landmarker — pretrained hand-landmark model used in training and in the app; our own BdSL recognisers, trained by us on Kaggle (free GPU/CPU) from the BdSL47 dataset (CC BY 4.0). No LLM runs inside the app. |
| 10 | Selected theme & categories | **Theme 01 — Empower People.** Categories: **Accessibility & Digital Inclusion** (primary) and **Education & Skill Development**. |

## Capturing the final commit URL

1. After the last change is pushed, run in the repo folder:
   ```powershell
   git rev-parse HEAD
   ```
2. Paste the full SHA into `https://github.com/ishruq1317/hatekhori/commit/<SHA>` and open it in a private window to check it is public.
3. **Do not push anything after submitting** — the final commit URL must identify the evaluated version (Vercel redeploys on every push).

## Pre-submission checklist

- [ ] Live URL opens in a private window on desktop and on a phone
- [ ] "Try your first sign" works with a webcam; "Watch the demo" works without one
- [ ] GitHub repo is public; README renders; CI is green
- [ ] Demo video link opens in a private window (no sign-in needed)
- [ ] Team ID and registered email filled in above

---

## Demo video script (~4–5 minutes)

Record at 1080p with the browser at 100 % zoom. Turn on captions (YouTube auto-captions + a quick correction), since this app is about accessibility.

| Time | Shot | Say (suggested) |
|---|---|---|
| 0:00–0:30 | Title card → Home page | "In Bangladesh, millions of people live with deafness or hearing loss, and over 90 % of deaf children are born to hearing parents. Interpreters are scarce, so families have to learn sign language themselves — but videos can't tell you if your hand is right. This is Hatekhori, হাতেখড়ি." |
| 0:30–0:50 | Scroll Home: *Who it's for*, privacy card | "It's for the people around a deaf child: parents, siblings, teachers, classmates. No account and no upload — everything runs in the browser." |
| 0:50–1:50 | Click *Try your first sign* → allow camera → sign অ wrongly, then correctly | "MediaPipe finds 21 points on my hand, and our model — trained on Kaggle — recognises the sign. Watch the coach: it highlights the finger I need to fix… *index finger, curl it more*… and when I hold it, it's correct and moves on." |
| 1:50–2:20 | *Learn* page: lessons, mastery chips | "All 47 BdSL signs: 37 letter signs and 10 digits, in short lessons, with progress saved on this device." |
| 2:20–2:50 | *Practice* → *Recognise it* quiz with the keyboard | "Spaced repetition brings back hard signs. There's a camera mode and a no-camera quiz — and everything works with the keyboard." |
| 2:50–3:20 | *Fingerspell* board: spell a short name, swap a shared letter, copy | "The fingerspelling board turns signs into Bangla text. Some letters share one handshape, so you can swap between them." |
| 3:20–3:50 | *Text → Sign*: type a name, press Play | "Type a name in Bangla and see how to fingerspell it. Anything approximated — vowel signs, conjuncts — is clearly flagged." |
| 3:50–4:30 | *How it works*: metrics, per-signer chart, limitations | "We measured accuracy on people the model has never seen, using leave-one-signer-out evaluation, and we show the weak spots openly." |
| 4:30–4:50 | Toggle বাংলা + dark theme; show *Use demo hands* | "Bangla and English, light and dark, and demo hands for anyone without a camera." |
| 4:50–5:10 | Closing card: limitations + planned | "What's not built yet: word signs, moving and two-handed signs, and sentence translation. Hatekhori is a fingerspelling tutor, not a translator — and it's free, private and works offline." |
