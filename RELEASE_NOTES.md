# JanSamadhan360 — Secure Update

## Main changes

- Public self-registration is restricted to the CITIZEN role; privileged staff roles must be provisioned by a trusted administrator.
- Demo role switching and seeded demo accounts are development-only. The demo credentials panel is not rendered in production.
- API routes and server-rendered staff portals check the signed session against the current database user and linked officer/contractor profile.
- Complaint reads/actions are scoped by complainant ownership, assigned officer, or assigned contractor. Complaint updates use transactional writes and an optimistic concurrency guard.
- Complaint photos are size-limited, Base64-validated and checked against JPEG/PNG/WebP file signatures.
- Public voting now requires a signed-in citizen and is limited to one vote per complaint per citizen using a database uniqueness constraint.
- Contractor operational data is role-scoped and projected to only the fields required by each portal; command-center vendor lookup returns only internal review status fields.
- Audit hashes cover event notes and use a grievance-specific genesis digest. The UI/PDF clearly states that this is an internal consistency check, not blockchain or independently anchored evidence.
- AI fallback responses are explicitly marked as heuristic and not image recognition; Gemini API calls use a server-side request header.
- Added request limits, same-origin checks, secure cookie handling, production secret validation, security headers and focused unit tests.
- Updated Next.js to 15.5.29 and renamed the PDF generator to `CaseSummaryPdf.ts` to reflect its actual purpose.

## Environment setup

```bash
npm install
npm run setup:env
# Add your Google AI Studio key to GEMINI_API_KEY in .env (optional)
npm run setup
npm run dev
```

`npm run setup:env` creates `.env`, generates a private random `SESSION_SECRET`, preserves a non-empty Gemini key and applies restrictive file permissions. The release archive excludes `.env`, `.env.local`, database files and `node_modules`.

## Verification status

- Passed: `node --check scripts/setup-env.mjs`.
- Passed: JSON parsing for `package.json` and `tsconfig.json`.
- Passed: TypeScript/TSX syntax parsing across 52 source, Prisma, test and config files with zero parse diagnostics.
- Passed: isolated environment bootstrap test, including secret generation, placeholder replacement and `.env` permission check.
- Not completed: dependency-backed TypeScript type-check, ESLint, Prisma schema validation, automated test execution and Next production build. The npm registry was unreachable in the editing environment and the existing `node_modules` directory was only partially populated. Run `npm install` and then `npm run check`, `npx prisma validate` and `npm run build` locally before deployment.

## Important deployment limitations

This remains a prototype. Before production use, provision real staff accounts through a trusted process, rotate any previously exposed API key, use a persistent managed database and object storage, configure a trusted reverse proxy and distributed rate limiter, add MFA/identity integration, and obtain independent security/privacy/legal review. Do not seed production with demo accounts.
