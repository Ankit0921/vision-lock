# instruction_guide_summer

Everything added or edited for the AI Vision and Face Recognition application, in build order,
with the reason each piece exists. Nothing in this project existed before: the folder was empty,
so every file below is **added**. Edits made during testing are called out at the end.

---

## 1. Stack chosen, and what was deliberately left out

| Need | Chosen | Why not something else |
|---|---|---|
| UI | React 18 + Vite | Required by the brief. No Redux, no UI kit, no CSS framework: React state and one stylesheet cover it |
| Object detection | `@tensorflow/tfjs` + `@tensorflow-models/coco-ssd` | Pretrained on 80 classes, runs on WebGL in the tab. Training a custom net would be worse at all 80 |
| Face detection, landmarks, embedding | `@vladmandic/face-api` | One maintained library covers all three. MediaPipe would have needed a second library for identity embeddings |
| API | Express 4 | Required by the brief |
| Database | MongoDB + Mongoose | Required by the brief |
| PIN hashing | `node:crypto` scrypt | Standard library. bcrypt and argon2 would be extra dependencies for no gain |
| Env loading | `process.loadEnvFile()` (Node 20+) | Standard library. dotenv not needed |
| Security middleware | helmet, cors, express-rate-limit | The brief names headers, CORS and rate limiting explicitly. These three are the smallest way to get them right |
| Tests | `node:test` | Standard library test runner. No Jest, no Vitest, no supertest |

**Not used, on purpose:** Redis, Docker, message queues, microservices, cloud services, any external
AI or TTS API, any state-management library, any component library, TypeScript.
Total runtime dependencies: 6 on the server, 6 on the client.

---

## 2. Root files

| File | Purpose |
|---|---|
| `package.json` | Workspace scripts: `install:all`, `models`, `dev`, `build`, `test` |
| `.gitignore` | Ignores `node_modules`, `dist`, `.env`, and the downloaded model weight binaries |
| `.env.example` | Every server variable with a comment. Copy to `server/.env` |
| `README.md` | Setup, flow, security posture, honest limits |
| `instruction_guide_summer.md` | This file |
| `.claude/launch.json` | Dev-server definitions for the editor's preview pane |
| `scripts/fetch-face-models.mjs` | Downloads the 6 face-api weight files into `client/public/models` so face inference is local and offline-capable. Skips files already present |
| `scripts/dev.mjs` | Runs the API and Vite together with prefixed output, one command |

---

## 3. Server (`server/`), Node + Express + Mongoose

### Bootstrap
| File | Purpose |
|---|---|
| `src/index.js` | Connects to Mongo, then listens. Exits loudly if the database is unreachable |
| `src/app.js` | Builds the Express app: helmet, CORS allowlist, 64 KB JSON cap, route mounting, error handler |
| `src/config.js` | Loads `.env`, throws in production if `JWT_SECRET` is missing, falls back to an ephemeral dev secret otherwise. Holds the face-match threshold |
| `src/db.js` | Single Mongoose connection with a 5 second server-selection timeout |

### Models
| File | Purpose |
|---|---|
| `src/models/User.js` | `_id` is a random UUID v4, never a sequential integer. `pinHash` and `faceTemplate` are `select: false` so they never leak into an ordinary query. Holds `tokenVersion`, `failedAttempts`, `lockedUntil`. `toPublic()` is the only shape sent to a client |
| `src/models/Detection.js` | Optional object-recognition history: label, confidence, `userId`, timestamp. No frames, no images |

### Services
| File | Purpose |
|---|---|
| `src/services/pin.service.js` | scrypt hashing (N=16384) with a per-PIN random salt, `timingSafeEqual` verification, and a validator that rejects repeated digits (1111) and straight runs (1234) |
| `src/services/face.service.js` | Descriptor parsing and validation, L2 normalisation, sample averaging, cosine similarity, threshold check, percentage formatting |
| `src/services/token.service.js` | Issues HS256 JWTs carrying `sub`, `scope`, `method`, `v` (token version) and a random `jti` |

### Middleware
| File | Purpose |
|---|---|
| `src/middleware/auth.js` | Resolves the principal from the `Authorization` header only, checks the scope, and rejects tokens whose `v` no longer matches the user. Nothing about identity is ever read from the body |
| `src/middleware/rateLimit.js` | Three limiters: auth (20 per 15 min), register (10 per hour), general API (120 per min) |
| `src/middleware/validate.js` | String and email validators used at every entry point |
| `src/middleware/error.js` | 404 handler plus a single error handler that maps `HttpError` to status codes and never leaks a stack trace |

### Controllers and routes
| File | Purpose |
|---|---|
| `src/controllers/auth.controller.js` | `register`, `login`, `me`, `logoutAll`. Cumulative failed-PIN lockout: 5 failures locks the account for 15 minutes, and a correct PIN is still refused while locked |
| `src/controllers/face.controller.js` | `enroll` (averages 3 to 10 samples and rejects samples that disagree), `verify` (1:1), `identify` (1:N, the unlock screen), `removeTemplate`, `status` |
| `src/controllers/detection.controller.js` | `record` (batched, validated), `list`, `clear` |
| `src/routes/auth.routes.js` | `/api/auth/*` with the register and auth limiters |
| `src/routes/face.routes.js` | `/api/face/*`. Enrolment accepts a `setup` or `session` token, verification is authenticated, identification is deliberately unauthenticated but hard rate limited |
| `src/routes/detection.routes.js` | `/api/detections`, session scope only |
| `src/utils/http.js` | `HttpError` plus helpers and an async route wrapper |

### API surface

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | none | Liveness and the configured threshold |
| POST | `/api/auth/register` | none | Create account, returns a `setup` token |
| POST | `/api/auth/login` | none | Email plus PIN |
| GET | `/api/auth/me` | setup or session | Current principal |
| POST | `/api/auth/logout-all` | setup or session | Revokes every token for the user |
| POST | `/api/face/enroll` | setup or session | Stores the averaged template, upgrades to a session |
| DELETE | `/api/face/enroll` | session | Deletes the biometric template |
| POST | `/api/face/verify` | setup or session | Face verification, 1:1 |
| POST | `/api/face/identify` | none | Face recognition, 1:N, the unlock screen |
| GET | `/api/face/status` | none | Whether an email has a face enrolled |
| POST/GET/DELETE | `/api/detections` | session | Object-recognition history |

### Test
`server/test/api.test.mjs`, 16 checks with `node:test`: weak-PIN rejection, duplicate email, scope
enforcement, inconsistent and malformed enrolment samples, successful enrolment, 1:1 match and
mismatch, 1:N match and denial, history round trip, confidence-range validation, wrong then correct
PIN, token revocation, and unsigned or absent tokens. Run with `npm test`.

---

## 4. Client (`client/`), React + Vite

### Shell
| File | Purpose |
|---|---|
| `index.html`, `vite.config.js` | Entry point, and the `/api` proxy to port 4100 so the browser stays single-origin |
| `src/main.jsx` | Mounts React with the router and auth provider |
| `src/App.jsx` | Routes plus two guards: `RequireAccount` and `RequireSession`. Both are convenience only, the server re-authorises everything |
| `src/styles.css` | The entire design system: dark instrument-panel palette, one accent, monospace for numbers, camera states, lock plate, PIN pad, meters |

### Vision layer
| File | Purpose |
|---|---|
| `src/vision/objectModel.js` | Loads TensorFlow and COCO-SSD **dynamically**, picks WebGL and falls back to CPU, caches one model per base so it loads once per tab |
| `src/vision/faceModel.js` | Loads the three face-api nets from `/models` once, exposes `detectFaces` (detection only) and `computeDescriptor` (detect, align on 68 landmarks, embed) |
| `src/vision/quality.js` | The enrolment quality gate: exactly one face, detector score, distance, centring, brightness, and a laplacian sharpness check on the face crop |

### Hooks
| File | Purpose |
|---|---|
| `src/hooks/useCamera.js` | Owns the MediaStream, exposes `idle / requesting / ready / denied / error / unsupported`, lists cameras and switches between them, stops every track on unmount |
| `src/hooks/useObjectDetector.js` | Timed inference loop that never overlaps itself, filters by threshold, reports FPS and backend |
| `src/hooks/useFaceEngine.js` | Loads the face weights once and reports progress |

### Services and utils
| File | Purpose |
|---|---|
| `src/services/api.js` | One fetch wrapper. Puts the token in the `Authorization` header, keeps it in `sessionStorage`, throws a typed `ApiError` |
| `src/services/auth.jsx` | Auth context. On boot it asks the server who you are and drops the token if the answer is nobody |
| `src/utils/personality.js` | The response engine: a lookup from label to quip for all 80 COCO classes, rotating between lines so repeats do not grate. Completely separate from the model |
| `src/utils/speech.js` | `window.speechSynthesis` wrapper. No external TTS service |

### Components
| File | Purpose |
|---|---|
| `src/components/CameraView.jsx` | Video plus an overlay canvas held in the video's own pixel space, camera-state veils, and the camera picker |
| `src/components/DetectionOverlay.js` | Canvas drawing outside React: object boxes with label and confidence, and the corner-bracket face box |
| `src/components/PinPad.jsx` | Numeric pad with keyboard support. Digits live in component state and are never persisted |
| `src/components/StatusPill.jsx` | Status chip plus the similarity meter with a visible threshold marker |
| `src/components/Nav.jsx` | Top bar with the lock action |
| `src/components/VisionPanel.jsx` | The object-detection tab: live boxes, current detections, the personality response, speech toggle, model and threshold and interval controls, optional history |
| `src/components/FacePanel.jsx` | The face-verification tab, plus the plain-language distinction between detection, recognition and verification |
| `src/components/HistoryPanel.jsx` | Detection history table with a clear action |
| `src/components/SettingsPanel.jsx` | Account facts, threshold, delete or re-enrol the face template, lock this tab, sign out everywhere |

### Pages
| File | Purpose |
|---|---|
| `src/pages/Landing.jsx` | What the app does, and what it explicitly does not do |
| `src/pages/Register.jsx` | Name, email, PIN, confirmation |
| `src/pages/Login.jsx` | Email plus PIN pad |
| `src/pages/Enroll.jsx` | Live quality gate, three auto-captured samples with a cooldown between them, per-check pass/fail list, submit and restart |
| `src/pages/Unlock.jsx` | The simulated lock screen. Scans for a face, calls 1:N identification at most once every 2.5 seconds, shows the similarity meter against the threshold, falls back to PIN after three denials or a rate-limit response |
| `src/pages/Dashboard.jsx` | Tab shell over the four panels |

### Model weights
`client/public/models/` holds the six face-api weight files fetched by `npm run models`
(tiny face detector, 68-point landmarks, recognition net). The `.bin` files are gitignored, so a
fresh clone runs `npm run models` once.

---

## 5. Performance choices

- TensorFlow and face-api are **dynamic imports**, so the first paint downloads 210 KB instead of
  2.8 MB. The heavy chunks arrive only when a camera page opens.
- Inference is on a timer (150 ms by default, adjustable), never on every frame, and a new pass never
  starts while one is running.
- Boxes are drawn on a canvas in a `requestAnimationFrame` loop, outside React, so the overlay stays
  smooth without re-rendering the component tree.
- Each model loads once per tab and is cached by base name.
- WebGL where available, CPU fallback otherwise. The active backend is shown in the camera HUD.
- The unlock screen throttles network identification to one call every 2.5 seconds.

---

## 6. What was verified, and how

Backend, `npm test`: 16 of 16 pass.

In the browser, against the running app:

- Landing, register, enrolment, dashboard, history, settings and lock screen all render.
- Registration through the UI created a user with a UUID id and a `setup` token.
- Face weights load from `/models` and run on the WebGL backend. On a blank frame the detector
  correctly finds zero faces, the quality gate returns `no_face`, and the descriptor call returns null.
- COCO-SSD loads and performs real inference: a synthetic stop sign was detected as `stop sign 100%`,
  a synthetic traffic light as `traffic light 69%`, a drawn ball as `umbrella 90%` (an honest miss on a
  flat drawing), and a drawn keyboard as nothing at all.
- Through the app's own service layer: enrolment returned 99% sample consistency and upgraded the
  token to `session`, 1:1 verification matched at 99% and rejected a different template at 4%,
  1:N identification returned "Ankit" at 99% and denied an unknown template with 401 and
  "Unknown person. Access denied.", history saved and listed, and the personality lookup returned
  the right line per label.
- PIN unlock through the lock screen UI: a wrong PIN was refused with "Email or PIN is incorrect",
  the correct PIN unlocked to the dashboard.
- Console is clean apart from the intentional 401 from the denial test.

**Not verifiable here:** live camera capture. The editor's browser pane blocks `getUserMedia`, so
the camera-to-descriptor link must be exercised in your own browser at `http://localhost:5173`.
Every module in that path was executed directly and behaves correctly on synthetic frames.

---

## 7. Edits made during testing

| Change | Why |
|---|---|
| API port 4000 to 4100 (`server/.env`, `.env.example`, `vite.config.js`, `config.js`, `launch.json`) | Port 4000 was already held by another project's container on this machine |
| `styles.css`, input selector widened to `input:not([type="range"]):not([type="checkbox"])` | The Name field has no `type` attribute, so `input[type="text"]` never matched it and it rendered at default width |
| `styles.css`, `.lock-icon` given `display: block` | It is a `<span>`, so width and height were being ignored and only the shackle drew |
| `pages/Enroll.jsx`, quality gate now has a `pending` state | Every check showed a green tick before the camera had produced a single verdict, which claimed a result that did not exist |
| `vision/objectModel.js` and `vision/faceModel.js` switched to dynamic imports | The initial bundle was 2.8 MB for every visitor, including ones who never open a camera |

---

## 8. Running it

```bash
npm run install:all     # server and client dependencies
npm run models          # face weights into client/public/models
cp .env.example server/.env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # into JWT_SECRET
npm run dev             # API on 4100, app on 5173
```

Open `http://localhost:5173`, create an account, allow the camera, enrol, then lock and unlock with
your face. `npm test` runs the API suite, `npm run build` produces the production client.
