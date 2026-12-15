// Helper: calls Google APIs using the firebase-tools OAuth token stored by
// `firebase login` on this machine (the account that owns the project).
// Usage: node scripts/fbapi.mjs <METHOD> <URL> [jsonBody]
import fs from 'fs';
import os from 'os';
import path from 'path';

const CFG = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');

function load() { return JSON.parse(fs.readFileSync(CFG, 'utf8')); }

async function refresh(cfg) {
  // firebase-tools public OAuth client (published in the open-source repo)
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: cfg.tokens.refresh_token,
      client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
      client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    }),
  });
  const j = await res.json();
  if (!j.access_token) throw new Error('refresh failed: ' + JSON.stringify(j));
  cfg.tokens.access_token = j.access_token;
  cfg.tokens.expires_at = Date.now() + (j.expires_in || 3600) * 1000;
  fs.writeFileSync(CFG, JSON.stringify(cfg));
  return j.access_token;
}

export async function token() {
  const cfg = load();
  if (!cfg.tokens?.access_token || (cfg.tokens.expires_at && cfg.tokens.expires_at < Date.now() + 30000)) {
    return refresh(cfg);
  }
  return cfg.tokens.access_token;
}

export async function api(method, url, body) {
  const t = await token();
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let j; try { j = JSON.parse(text); } catch { j = text; }
  return { status: res.status, body: j };
}

// CLI mode
if (process.argv[2]) {
  const [method, url, body] = process.argv.slice(2);
  const r = await api(method, url, body ? JSON.parse(body) : undefined);
  console.log(r.status, JSON.stringify(r.body, null, 1).slice(0, 2000));
}
