# SUPER BUS COMPANY — Nidaamka Maamulka

Website maamul oo dhamaystiran oo loogu talagalay **SUPER Bus Company** — saddex laan: **Garoowe · Boosaaso · Gaalkacyo** — hal database online ah oo la wadaago, plus Super Admin oo arka dhammaan.

## Sida uu u shaqeeyo (Architecture)

```
Google Sign-In (1 shared company Gmail)
        │
        ▼
┌─────────────────────────────────┐
│  Cloud Functions (authorisation)│
│  deviceLogin / claimDevice /    │
│  createPairingCode / bootstrap  │
└─────────────────────────────────┘
        │  custom token + claims
        ▼
Device session: { role: superadmin|branch, branchId, deviceId }
        │
        ▼
Firestore rules enforce: branch devices ONLY see/write their
own branchId docs; superadmin devices see everything.
```

**Hal Gmail** ayaa la isticmaalaa dhammaan aaladaha. Maadaama Google Sign-In aanu kala soocayn shaqaalaha, **device-ka** ayaa lala xisaabtamaa: Super Admin wuxuu abuuraa **pairing code** → aaladda cusub waxay gudubtaa code-ka markeed ugu horreysa → server-ku wuxuu siiyaa custom token leh `role` + `branchId` claims → rules-ka Firestore ayaa runtii xaqiijiya (mana aha kaliya buttons la qariyey).

## Stack
React 19 + TypeScript + Vite · Firebase Auth (Google + custom token) · Cloud Firestore (real-time + offline cache) · Cloud Functions (device auth) · jsPDF + SheetJS (PDF/Excel) · Recharts

## Run locally
```bash
npm install
cp .env.example .env      # geli Firebase config-kaaga
npm run dev               # http://localhost:5173
```

## Firebase setup (mar kasta oo la qoran yahay)
1. **Authentication → Sign-in method** → daami **Google**
2. **Firestore Database** → Create database → ku dheji `firestore.rules`
3. **Indexes** → deploy `firestore.indexes.json` (`firebase deploy --only firestore:indexes`)
4. **Functions** → `cd functions && npm install` → `firebase deploy --only functions`
   (Cloud Functions waxay u baahan yihiin Blaze plan — free tier waa ballaarin)
5. **Hosting** (ikhtiyaari): `npm run build && firebase deploy --only hosting`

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
