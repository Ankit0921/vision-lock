// End-to-end API check. Needs a local mongod on 127.0.0.1:27017.
//   node --test server/test/api.test.mjs
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/ai_vision_test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-0123456789';
process.env.FACE_MATCH_THRESHOLD = '0.85';

const { createApp } = await import('../src/app.js');
const { connectDb } = await import('../src/db.js');

let base;
let server;

const norm = (v) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};
const randomFace = (seed) => {
  let s = seed;
  return norm(Array.from({ length: 128 }, () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648 - 0.5;
  }));
};
/** same face, different frame: small perturbation of the same vector */
const jitter = (face, amount) => norm(face.map((v, i) => v + (i % 2 ? amount : -amount) * 0.5));

const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

before(async () => {
  await connectDb();
  await mongoose.connection.dropDatabase();
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const ankit = { name: 'Ankit', email: 'ankit@example.com', pin: '4821' };
const ankitFace = randomFace(7);
const stranger = randomFace(999);
let setupToken;
let sessionToken;

test('rejects a weak PIN', async () => {
  const res = await call('/api/auth/register', { method: 'POST', body: { ...ankit, pin: '1111' } });
  assert.equal(res.status, 400);
});

test('registers and returns a setup-scoped token', async () => {
  const res = await call('/api/auth/register', { method: 'POST', body: ankit });
  assert.equal(res.status, 201);
  assert.equal(res.body.scope, 'setup');
  assert.equal(res.body.user.faceEnrolled, false);
  assert.equal(res.body.user.id.length, 36, 'ids are uuids, not sequential');
  setupToken = res.body.token;
});

test('refuses a duplicate email', async () => {
  const res = await call('/api/auth/register', { method: 'POST', body: ankit });
  assert.equal(res.status, 409);
});

test('a setup token cannot reach session-only routes', async () => {
  const res = await call('/api/detections', { token: setupToken });
  assert.equal(res.status, 403);
});

test('rejects inconsistent enrolment samples', async () => {
  const res = await call('/api/face/enroll', {
    method: 'POST', token: setupToken,
    body: { descriptors: [ankitFace, stranger, randomFace(31)] },
  });
  assert.equal(res.status, 400);
});

test('rejects a malformed descriptor', async () => {
  const res = await call('/api/face/enroll', {
    method: 'POST', token: setupToken,
    body: { descriptors: [ankitFace, ankitFace, new Array(64).fill(0.1)] },
  });
  assert.equal(res.status, 400);
});

test('enrols a face and upgrades the token to a session', async () => {
  const res = await call('/api/face/enroll', {
    method: 'POST', token: setupToken,
    body: { descriptors: [ankitFace, jitter(ankitFace, 0.02), jitter(ankitFace, -0.03)] },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.scope, 'session');
  assert.equal(res.body.user.faceEnrolled, true);
  sessionToken = res.body.token;
});

test('verification (1:1) recognises the enrolled face', async () => {
  const res = await call('/api/face/verify', {
    method: 'POST', token: sessionToken, body: { descriptor: jitter(ankitFace, 0.04) },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.recognized, true);
  assert.ok(res.body.match >= res.body.threshold);
});

test('verification rejects a different face', async () => {
  const res = await call('/api/face/verify', {
    method: 'POST', token: sessionToken, body: { descriptor: stranger },
  });
  assert.equal(res.body.recognized, false);
  assert.equal(res.body.status, 'unknown');
  assert.equal(res.body.token, null);
});

test('identification (1:N) unlocks for the enrolled user', async () => {
  const res = await call('/api/face/identify', {
    method: 'POST', body: { descriptor: jitter(ankitFace, 0.03) },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.name, 'Ankit');
  assert.ok(res.body.token);
});

test('identification denies an unknown person', async () => {
  const res = await call('/api/face/identify', { method: 'POST', body: { descriptor: stranger } });
  assert.equal(res.status, 401);
  assert.equal(res.body.recognized, false);
  assert.match(res.body.message, /Unknown person/);
});

test('records and lists detection history', async () => {
  const post = await call('/api/detections', {
    method: 'POST', token: sessionToken,
    body: { detections: [{ objectName: 'comb', confidence: 0.96 }] },
  });
  assert.equal(post.status, 201);
  const listed = await call('/api/detections', { token: sessionToken });
  assert.equal(listed.body.detections[0].objectName, 'comb');
});

test('rejects an out-of-range confidence', async () => {
  const res = await call('/api/detections', {
    method: 'POST', token: sessionToken, body: { objectName: 'comb', confidence: 4 },
  });
  assert.equal(res.status, 400);
});

test('wrong PIN fails and a correct PIN succeeds', async () => {
  const bad = await call('/api/auth/login', { method: 'POST', body: { email: ankit.email, pin: '9999' } });
  assert.equal(bad.status, 401);
  const good = await call('/api/auth/login', { method: 'POST', body: ankit });
  assert.equal(good.status, 200);
  assert.equal(good.body.scope, 'session');
});

test('logout-all revokes every issued token', async () => {
  const out = await call('/api/auth/logout-all', { method: 'POST', token: sessionToken });
  assert.equal(out.status, 200);
  const after = await call('/api/auth/me', { token: sessionToken });
  assert.equal(after.status, 401);
});

test('no route accepts an unsigned or absent token', async () => {
  assert.equal((await call('/api/auth/me')).status, 401);
  assert.equal((await call('/api/auth/me', { token: 'not.a.jwt' })).status, 401);
});
