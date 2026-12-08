const { test } = require('node:test'), a = require('node:assert/strict');
const { handlerFactory } = require('../api/contact');

const env = { SITE_ORIGIN: 'https://example.test' };
const response = () => ({ setHeader() {}, status(n) { this.code = n; return this; }, json(v) { this.value = v; return this; }, end() { return this; } });
const valid = { name: 'Test User', email: 'test@example.test', company: 'Acme', service: 'Cloud infrastructure', details: 'Hello, I need help with AWS.' };
const req = (over = {}) => ({ method: 'POST', headers: { origin: env.SITE_ORIGIN, ...(over.headers || {}) }, body: over.body === undefined ? valid : over.body });

function fakeStore(over = {}) {
  const calls = [];
  return {
    calls,
    cmd: async (...args) => { calls.push(args); return 'OK'; },
    limit: async () => true,
    ...over,
  };
}

test('rejects non-POST', async () => {
  const r = response();
  await handlerFactory(env, fakeStore)({ method: 'GET', headers: {} }, r);
  a.equal(r.code, 405);
});

test('rejects wrong origin', async () => {
  const r = response();
  await handlerFactory(env, fakeStore)(req({ headers: { origin: 'https://evil.test' } }), r);
  a.equal(r.code, 403);
});

test('rejects missing SITE_ORIGIN', async () => {
  const r = response();
  await handlerFactory({}, fakeStore)(req(), r);
  a.equal(r.code, 403);
});

test('rejects invalid email', async () => {
  const r = response();
  await handlerFactory(env, fakeStore)(req({ body: { ...valid, email: 'not-an-email' } }), r);
  a.equal(r.code, 400);
});

test('rejects empty details and over-long details', async () => {
  const r1 = response();
  await handlerFactory(env, fakeStore)(req({ body: { ...valid, details: '  ' } }), r1);
  a.equal(r1.code, 400);
  const r2 = response();
  await handlerFactory(env, fakeStore)(req({ body: { ...valid, details: 'x'.repeat(2001) } }), r2);
  a.equal(r2.code, 400);
});

test('rejects unknown service', async () => {
  const r = response();
  await handlerFactory(env, fakeStore)(req({ body: { ...valid, service: 'Hacking' } }), r);
  a.equal(r.code, 400);
});

test('honeypot is accepted silently and never stored', async () => {
  const store = fakeStore();
  const r = response();
  await handlerFactory(env, () => store)(req({ body: { ...valid, website: 'http://spam' } }), r);
  a.equal(r.code, 200);
  a.deepEqual(r.value, { ok: true });
  a.equal(store.calls.length, 0);
});

test('503 when storage is not configured', async () => {
  const r = response();
  await handlerFactory(env, () => { throw Error('Storage not configured'); })(req(), r);
  a.equal(r.code, 503);
});

test('IP rate limit returns 429 before storing', async () => {
  const store = fakeStore({ limit: async (k) => !k.startsWith('contact:ip:') });
  const r = response();
  await handlerFactory(env, () => store)(req({ headers: { 'x-vercel-forwarded-for': '192.0.2.1' } }), r);
  a.equal(r.code, 429);
  a.equal(store.calls.length, 0);
});

test('valid submission stores lead newest-first and trims', async () => {
  const store = fakeStore();
  const r = response();
  await handlerFactory(env, () => store)(req({ headers: { 'x-vercel-forwarded-for': '192.0.2.1' } }), r);
  a.equal(r.code, 200);
  a.deepEqual(r.value, { ok: true });
  a.equal(store.calls[0][0], 'LPUSH');
  a.equal(store.calls[0][1], 'contact:leads');
  const entry = JSON.parse(store.calls[0][2]);
  a.equal(entry.email, valid.email);
  a.equal(entry.details, valid.details);
  a.ok(!('ip' in entry)); // raw IP is never stored, only a short hash
  a.ok(entry.ipHash && entry.ipHash.length === 16);
  a.deepEqual(store.calls[1].slice(0, 2), ['LTRIM', 'contact:leads']);
});

test('notify webhook is best-effort and never breaks capture', async () => {
  const store = fakeStore();
  const r = response();
  const fetcher = async () => { throw Error('network down'); };
  await handlerFactory({ ...env, CONTACT_NOTIFY_URL: 'https://hooks.example/abc' }, () => store, fetcher)(req(), r);
  a.equal(r.code, 200);
  a.deepEqual(r.value, { ok: true });
});
