# SUPER BUS COMPANY — Nidaamka Maamulka

Website maamul oo dhamaystiran oo loogu talagalay **SUPER Bus Company** — saddex laan: **Garoowe · Boosaaso · Gaalkacyo** — hal database online ah oo la wadaago, plus Super Admin oo arka dhammaan.

## Sida uu u shaqeeyo (Architecture)

```
Google Sign-In (1 shared company Gmail)   ← albaabka gudaha
        │
        ▼  device-session swap (automatic)
Hidden device auth user: dev_<id>@device.super
        │  request.auth.uid = device identity
        ▼
Firestore rules → get(devices/{uid}) → { role, branchId }
        │
        ▼
branch devices ONLY see/write their own branchId docs;
superadmin devices see everything — server-enforced.
```

**Hal Gmail** ayaa la isticmaalaa dhammaan aaladaha. Maadaama Google Sign-In aanu kala soocayn shaqaalaha, **device-ka** ayaa lala xisaabtamaa: Super Admin wuxuu abuuraa **pairing code** → aaladda cusub waxay gudubtaa code-ka → waxay abuurtaa hidden device auth account (`dev_*@device.super`) → `devices/{uid}` wuxuu kaydsanayaa `role` + `branchId` → rules-ka Firestore ayaa runtii xaqiijiya (mana aha kaliya buttons la qariyey). Device-ku wuxuu xasuustaa session-kisa — marka app-ka la furfurto, dashboard-kaaga si toos ah ayuu furmaa.

> **Note:** `functions/` folder wuxuu ka koobnaa custom-token model oo kale —
> upgrade path haddii project-ka lala tago **Blaze plan**. Nidaamka hadda
> wuu shaqeeyaa **Spark plan (bilaash)** — deploy lama rabo functions-ka.

## Stack
React 19 + TypeScript + Vite · Firebase Auth (Google + custom token) · Cloud Firestore (real-time + offline cache) · Cloud Functions (device auth) · jsPDF + SheetJS (PDF/Excel) · Recharts

## Run locally
```bash
npm install
cp .env.example .env      # geli Firebase config-kaaga
npm run dev               # http://localhost:5173
```

## Firebase setup (mar kasta oo la qoran yahay)
1. **Authentication → Get started → Sign-in method** → daami **Google** + **Email/Password**
2. **Firestore Database** → Create database → rules + indexes: `npx firebase deploy --only firestore`
3. **Hosting** (ikhtiyaari): `npm run build && npx firebase deploy --only hosting`

## Firestore collections
| Collection | Scope | Content |
|---|---|---|
| `trips` | per branch | safarro: taariikh, bas, nooc (biriimo/sugunto), waddo, waqti, rakaab, qiimo, dakhli |
| `additionalPassengers` | per branch | rakaab dheeri: pickup, tirada, qiimo, wadarta |
| `buses` | per branch | regNo, magac, nooc, xaalad |
| `finances` | per branch | lacagta la filayo / la bixiyay / haraaga (trip-linked ama manual) |
| `payments` | per branch | lacag kasta oo la bixiyay — transaction-protected |
| `routes` | company | waddooyinka + qiimaha Biriimo/Sugunto (admin manages) |
| `devices` | admin | aaladaha la oggolaaday + role/branch assignment |
| `pairingCodes` | function-only | codes hal mar loo isticmaalo (24h expiry) |
| `activityLogs` | append-only | hawl kasta: action, branch, device, waqti |
| `settings` | company | dejinta shirkadda |

## Security notes
- `request.auth.token.role/branchId/deviceId` — client-ku ma beddeli karo (custom claims).
- Branch device **cannot** read or write another branch's docs — server-enforced.
- `secretHash` (SHA-256) ee device-ka client weligiis ma qori karo — Functions oo keliya.
- Pairing codes: hal mar, 24 saac, Super Admin oo keliya abuura.
- Payments delete: admin-only. Activity logs: append-only.

## Backup
Super Admin → **Kayd-saar**: soo dejiso JSON file leh dhammaan collections; restore-ku wuxuu merge-by-ID ku qorayaa (xaqiijin ayaa laga codsadaa). Faylka kaydso meel ammaan ah — wuxuu xambaarsan yahay xogta shirkadda.
