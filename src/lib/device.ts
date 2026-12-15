// The device keeps its hidden Firebase Auth credentials in localStorage so the
// authorised work area survives restarts. These are device credentials
// (dev_*@device.super) — NOT the company Gmail password.

const KEY = 'super_device_credentials';

export interface DeviceCredentials {
  email: string;
  password: string;
}

export function loadDeviceCredentials(): DeviceCredentials | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.email && parsed?.password) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveDeviceCredentials(creds: DeviceCredentials) {
  localStorage.setItem(KEY, JSON.stringify(creds));
}

export function clearDeviceCredentials() {
  localStorage.removeItem(KEY);
}

export function defaultDeviceName(): string {
  const ua = navigator.userAgent;
  let os = 'Device';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows PC';
  else if (/mac/i.test(ua)) os = 'Mac';
  else if (/linux/i.test(ua)) os = 'Linux';
  return `${os} — ${new Date().toLocaleDateString('en-GB')}`;
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L
export function newPairingCode(n = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
