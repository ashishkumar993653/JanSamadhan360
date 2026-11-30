# 🇮🇳 JanSamadhan 360 (जनसमाधान 360)
**India's All-in-One Civic Problem Solution & Accountability Platform (PWA)**

> Ready for **Vercel + Hosted PostgreSQL (Neon / Supabase)** deployment.

## 1. Deploy to Vercel + Neon/Supabase (Recommended)

1. **Create a free PostgreSQL database** on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and copy its connection string (`postgresql://...`).
2. **Push this repository to GitHub**:
   ```powershell
   git remote add origin https://github.com/<your-username>/JanSamadhan360.git
   git push -u origin main
   ```
3. **Import into [Vercel](https://vercel.com/new)** and set these **Environment Variables**:
   - `DATABASE_URL` = your Neon/Supabase PostgreSQL URL
   - `SESSION_SECRET` = random 32+ character secret (e.g. `openssl rand -hex 32`)
   - `GEMINI_API_KEY` = *(optional)* Google AI Studio / Gemini key
   - `DEV_ADMIN_EMAIL` / `DEV_ADMIN_PASSWORD` = *(optional)* custom `/developer` Super-Admin credentials (defaults to `dev@jansamadhan.in` / `DevAdmin@2026`)
4. **Click Deploy**: `vercel.json` runs `npm run vercel-build` (`scripts/vercel-build.mjs`), which automatically runs `prisma generate`, `prisma db push`, idempotent database seeding (`prisma/seed.ts`), and `next build`.

## 2. Local Development

```powershell
npm install
# Set DATABASE_URL (PostgreSQL) & GEMINI_API_KEY in .env.local
npm run setup
npm run dev
```

Open **http://localhost:3000** — use the **Demo Quick-Switch Bar** at the top or sign in at `/login` (demo password: `Demo@1234`).

## Portals Included
1. **Public Transparency Portal** (`/public`) — Leaflet.js live map + upvotes, Officer Directory, Tender/DLP Tracker
2. **Citizen Portal** (`/citizen`) — In-app Live Camera ONLY (Photo/Video + GPS & IST watermark), Hindi/English Voice-to-Text, Gemini AI triage + `Other Problem` category, Verify/Reject closure
3. **Officer & IAS Portal** (`/officer`) — Live SLA countdown, mandatory on-site `'After'` live photo resolution, DM District Scorecard
4. **Contractor Portal** (`/contractor`) — Active tenders, ₹0 Free-Repair DLP warranty alerts, Blacklist warnings
5. **CM / PM Command Center** (`/command-center`) — Geo heatmaps, 15+ day critical delays, Double-Billing fraud freeze
6. **Judicial Portal (Read-Only)** (`/judicial`) — HTTP 405 write protection, 30+ day Red-Zone cases, server-verified SHA-256 chain, 1-click PIL Evidence PDF
7. **Super-Admin Developer Console** (`/developer`) — Protected RBAC management console for Grievances, Users, Officers, Tenders, Contractors & 1-click Demo Reset
