# VisionLock

In-browser AI vision with two independent pipelines and a simulated application lock screen.

- **Object recognition**: COCO-SSD runs on the webcam feed inside the tab, draws bounding boxes with
  live confidence, handles several objects at once and never sends a frame anywhere.
- **Face recognition**: faces are detected and turned into a 128-number descriptor in the browser.
  Only that descriptor is sent to the server, which does the matching. No image, no video, ever.
- **Simulated unlock**: face or PIN unlocks *this web application*. It does not touch a phone, a
  laptop, Face ID, Touch ID or any operating-system lock, and it makes no attempt to.

## Requirements

- Node 20 or newer (uses `process.loadEnvFile`)
- MongoDB running locally, or a connection string to one
- A browser with a camera, on `localhost` or HTTPS (`getUserMedia` refuses insecure origins)

## Setup

```bash
npm run install:all
npm run models
cp .env.example server/.env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # paste into JWT_SECRET
npm run dev
```

The API listens on `http://localhost:4100`, the app on `http://localhost:5173`. Vite proxies
`/api` to the server, so the browser stays on one origin.

```bash
npm test        # 16 API checks against a local mongod
npm run build   # production build of the client
```

## Flow

```
Create account  ->  Set PIN  ->  Camera permission  ->  Face enrolment (3 quality-checked samples)
     ->  Averaged 128-D template stored  ->  Unlock with face (1:N) or PIN  ->  Dashboard
```

## Pages

| Route | What it does |
|---|---|
| `/` | Landing |
| `/register` | Name, email, PIN. Returns a `setup`-scoped token |
| `/login` | Email plus PIN |
| `/enroll` | Face enrolment with a live quality gate |
| `/unlock` | Simulated lock screen: face recognition or PIN |
| `/dashboard` | Object detection, face verification, history, settings |

## The three face terms, kept separate

| Term | Meaning here | Where |
|---|---|---|
| Face **detection** | Locating faces in a frame | `client/src/vision/faceModel.js`, `detectFaces` |
| Face **recognition** (1:N) | Which enrolled user is this | `POST /api/face/identify` |
| Face **verification** (1:1) | Is this the user they claim to be | `POST /api/face/verify` |

## Security posture

- PINs are hashed with scrypt (`node:crypto`), never stored or logged in plain text.
- Tokens are HS256 JWTs in the `Authorization` header, never in a URL. They expire, and
  `tokenVersion` revokes every session for a user at once.
- Two scopes: `setup` may only enroll a face, `session` is a full unlock.
- All matching happens on the server. A client claiming "recognized" gets nothing.
- Rate limits on register, login, verify and identify. Cumulative failed-PIN lockout after 5 tries.
- helmet, a strict CORS allowlist, a 64 KB JSON cap, and validation at every boundary.
- Face templates are `select: false` and never leave the server.

## Honest limits

- COCO-SSD knows exactly 80 classes. A comb is not one of them, so a comb reads as an adjacent class
  or as nothing at all. Anything under the confidence threshold displays as **Unknown object**.
- Face matching uses a cosine-similarity threshold (`FACE_MATCH_THRESHOLD`, default 0.85). Below it the
  answer is **Unknown**, never a nearest guess.
- The COCO-SSD weights are fetched from Google's model host on first use and then browser-cached.
  The face weights are served from `client/public/models`, so they work offline after `npm run models`.
