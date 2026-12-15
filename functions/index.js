/**
 * SUPER BUS COMPANY — Cloud Functions
 *
 * The whole company signs in with ONE shared Google account, so a Google
 * session alone cannot tell branches apart. These functions implement the
 * authorised-device model:
 *
 *   bootstrapSuper      — first-run setup: creates the first Super Admin device
 *   createPairingCode   — Super Admin creates a one-time code for a new device
 *   claimDevice         — a new device redeems a code → device record + token
 *   deviceLogin         — an already-authorised device logs in again → token
 *
 * Every function that succeeds returns a Firebase custom token whose claims
 * { role, branchId, deviceId, deviceName } are enforced by firestore.rules.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineString } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const crypto = require('crypto');

initializeApp();
const db = getFirestore();

// Optional hardening: set OWNER_EMAIL in functions/.env to the company Gmail.
// When set, bootstrapSuper only works for that address.
const OWNER_EMAIL = defineString('OWNER_EMAIL', { default: '' });

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const newSecret = () => crypto.randomBytes(32).toString('hex');
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L
const newCode = (n = 6) =>
  Array.from(crypto.randomBytes(n)).map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');

function secretsEqual(a, b) {
  const ba = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Mint a custom auth token carrying the device's authorisation claims. */
async function mintDeviceToken(deviceId, device) {
  const claims = {
    role: device.role,
    deviceId,
    deviceName: device.name || 'Device',
  };
  if (device.branchId) claims.branchId = device.branchId;
  return getAuth().createCustomToken(`dev_${deviceId}`, claims);
}

/** Require a signed-in Google session (the shared company account). */
function requireGoogle(request) {
  if (!request.auth || !request.auth.token || !request.auth.token.email) {
    throw new HttpsError('unauthenticated', 'Marka hore ku soo gal Google account-ka shirkadda.');
  }
  return request.auth.token.email;
}

/** Require the caller to already hold superadmin claims. */
function requireAdmin(request) {
  if (!request.auth || request.auth.token.role !== 'superadmin') {
    throw new HttpsError('permission-denied', 'Super Admin oo keliya ayaa taas samayn kara.');
  }
}

const VALID_BRANCHES = ['garoowe', 'boosaaso', 'gaalkacyo'];

// ---------------------------------------------------------------------------
// deviceLogin — authorised device presents its stored { deviceId, secret }
// ---------------------------------------------------------------------------
exports.deviceLogin = onCall({ region: 'us-central1' }, async (request) => {
  requireGoogle(request);
  const { deviceId, secret } = request.data || {};
  if (!deviceId || !secret) throw new HttpsError('invalid-argument', 'deviceId iyo secret waa loo baahan yahay.');

  const ref = db.collection('devices').doc(String(deviceId));
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Aaladdan lama oggola — code cusub isticmaal.');
  const device = snap.data();
  if (device.revoked) throw new HttpsError('permission-denied', 'Aaladdan waa la joojiyay (revoked).');
  if (!secretsEqual(sha256(secret), device.secretHash)) {
    throw new HttpsError('permission-denied', 'Sirta aaladda waa khalad.');
  }

  await ref.update({ lastSeen: FieldValue.serverTimestamp() });
  const token = await mintDeviceToken(deviceId, device);
  return { token, role: device.role, branchId: device.branchId || null };
});

// ---------------------------------------------------------------------------
// bootstrapSuper — creates the FIRST Super Admin device.
// Allowed only while the devices collection is empty (first run),
// or when the caller's email matches OWNER_EMAIL.
// ---------------------------------------------------------------------------
exports.bootstrapSuper = onCall({ region: 'us-central1' }, async (request) => {
  const email = requireGoogle(request);
  const deviceName = String(request.data?.deviceName || 'Super Admin Device').slice(0, 80);
  const owner = OWNER_EMAIL.value().trim().toLowerCase();

  const isOwner = owner && email.toLowerCase() === owner;
  if (!isOwner) {
    const count = await db.collection('devices').limit(1).get();
    if (!count.empty) {
      throw new HttpsError('failed-precondition',
        'Aalad Super Admin ah horey ayaa jirta — ka keen code Super Admin-ka.');
    }
  }

  const secret = newSecret();
  const ref = db.collection('devices').doc();
  await ref.set({
    name: deviceName,
    role: 'superadmin',
    branchId: null,
    secretHash: sha256(secret),
    revoked: false,
    createdBy: email,
    createdAt: FieldValue.serverTimestamp(),
    lastSeen: FieldValue.serverTimestamp(),
  });
  const token = await mintDeviceToken(ref.id, { role: 'superadmin', name: deviceName });
  return { deviceId: ref.id, secret, token };
});

// ---------------------------------------------------------------------------
// createPairingCode — Super Admin generates a one-time code for a new device
// ---------------------------------------------------------------------------
exports.createPairingCode = onCall({ region: 'us-central1' }, async (request) => {
  requireAdmin(request);
  const role = request.data?.role === 'superadmin' ? 'superadmin' : 'branch';
  const branchId = role === 'branch' ? String(request.data?.branchId || '') : null;
  if (role === 'branch' && !VALID_BRANCHES.includes(branchId)) {
    throw new HttpsError('invalid-argument', 'Laan aan sax ahayn.');
  }

  const code = newCode(6);
  await db.collection('pairingCodes').doc(code).set({
    code,
    role,
    branchId: branchId || null,
    label: String(request.data?.label || '').slice(0, 80),
    used: false,
    createdBy: request.auth.token.deviceId || '',
    createdAt: FieldValue.serverTimestamp(),
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
  });
  return { code };
});

// ---------------------------------------------------------------------------
// claimDevice — a new device redeems a pairing code
// ---------------------------------------------------------------------------
exports.claimDevice = onCall({ region: 'us-central1' }, async (request) => {
  const email = requireGoogle(request);
  const code = String(request.data?.code || '').trim().toUpperCase();
  const deviceName = String(request.data?.deviceName || 'Device').slice(0, 80);
  if (!code) throw new HttpsError('invalid-argument', 'Geli code-ka.');

  const codeRef = db.collection('pairingCodes').doc(code);
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(codeRef);
    if (!snap.exists || snap.data().used) {
      throw new HttpsError('not-found', 'Code-ku ma shaqeeyo ama horey ayaa loo isticmaalay.');
    }
    const d = snap.data();
    const exp = d.expiresAt?.toDate ? d.expiresAt.toDate() : new Date(d.expiresAt);
    if (exp && exp.getTime() < Date.now()) {
      throw new HttpsError('deadline-exceeded', 'Code-ku wuu dhacay — Super Admin code cusub ka codsado.');
    }
    tx.update(codeRef, { used: true, usedBy: email, usedAt: FieldValue.serverTimestamp() });

    const secret = newSecret();
    const devRef = db.collection('devices').doc();
    tx.set(devRef, {
      name: deviceName || d.label || 'Device',
      role: d.role,
      branchId: d.branchId || null,
      secretHash: sha256(secret),
      revoked: false,
      createdBy: email,
      pairedWith: code,
      createdAt: FieldValue.serverTimestamp(),
      lastSeen: FieldValue.serverTimestamp(),
    });
    return { deviceId: devRef.id, secret, role: d.role, branchId: d.branchId || null };
  });

  const token = await mintDeviceToken(result.deviceId, {
    role: result.role, branchId: result.branchId, name: deviceName,
  });
  return { deviceId: result.deviceId, secret: result.secret, token };
});
