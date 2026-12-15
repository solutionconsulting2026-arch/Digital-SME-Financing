# RHB SME Financing — Customer Digital (Phase 1)

A responsive, production-quality customer-facing web application for Malaysian SME directors to apply for business financing online, track progress live, and complete Relationship Manager (RM) tasks. Styled with the **RHB Theme** (`src/theme.ts` and `tailwind.config.ts`).

## Four codebases

RHB SME Financing is maintained as four separate apps, each deployed on its own:

| # | Journey | Repository | Live path | AI in the journey |
|---|---|---|---|---|
| 1 | Digital application: BRN + OTP, SSM and CTOS check, amount, tenure and need, submit to CRM | **Digital-SME-Financing** (this repo) | `/apply` | AI product advisor reads the customer's own words with the SSM sector and CTOS profile and recommends the facility. There is no product picker. |
| 2 | Business owner consent link: verify, OTP, MyKad front/back, selfie, credit & PDPA consent | **consentsme** | `/consent/:ref/:directorId` | MyKad image quality, OCR name/MyKad match, tamper check, passive liveness, face match, plain-language consent summary |
| 3 | Document upload link: bank statements, SSM, financials, e-Invoice TIN | **documentsuploadsme** | `/documents/:ref` | Per-file checks (format, password, type, wrong section, bank, 6-month period), readiness score, preliminary cash-flow read |
| 4 | RM site visit | **sitevisitsme** | sitevisitsme.vercel.app | AI photo validation and annotation remarks |

Set `VITE_DEMO_MODE=true` on the consentsme and documentsuploadsme Vercel projects to show the demo SMS reference, OTP and sample-file helpers.

## Journey and repositories

The customer journey ends at submission. Consent and documents are collected afterwards through links the RM sends from the CRM. Each link is a separate app in its own repository:

| Step | Who | App | Path |
|---|---|---|---|
| 1. Business verification | Applicant | this repo | `/apply/business` |
| 2. Details & financing: amount, tenure, need in own words, AI-recommended facility | Applicant | this repo | `/apply/details` |
| 3. Review & submit: creates the application and the CRM lead (Pending Consent) | Applicant | this repo | `/apply/review` |
| 4. RM sends consent links (SMS, 16-digit reference ID) | RM in CRM | this repo (Demo panel / CRM) | — |
| 5. Business owner consent: OTP, MyKad, selfie, credit & PDPA consent, face match | Each director with 25% or more, and the applicant | **consentsme** | `/consent/:ref/:directorId` |
| 6. RM sends document link (only after every owner has consented) | RM in CRM | this repo (Demo panel / CRM) | — |
| 7. Documents: bank statements, SSM, financials, e-Invoice TIN | Applicant | **documentsuploadsme** | `/documents/:ref` |

CRM lead statuses: New Lead → Pending Consent (on submit) → Document Collection Pending (last owner consents) → Credit Approval in Progress (documents submitted). The lead state is stored on the application record, so the links move the lead on from any phone.

The two link apps are served under this domain (`vercel.json` rewrites; `vite.config.ts` proxy in dev), so they share the `/api/crm` proxy and, in demo mode, the demo data.

Local dev with all three apps:

```bash
(cd ../consentsme && npm run dev -- --port 5174)
(cd ../documentsuploadsme && npm run dev -- --port 5175)
npm run dev
```

Full end-to-end test across the three apps:

```bash
CONSENT_APP_DIR=../consentsme DOCUMENTS_APP_DIR=../documentsuploadsme npm run test:e2e
```

Without those variables the e2e test covers the journey up to the consent links. Docker/nginx deployments must also route `/consent/` and `/documents/` to the two apps.

## Tech Stack

- **React 18**, **TypeScript**, **Vite**
- **Tailwind CSS** (custom RHB design tokens in `src/theme.ts` & `tailwind.config.ts`)
- **React Router v6**
- **Zustand** persisted to `localStorage` (`sme-digital-v1`)
- **React Hook Form + Zod**
- **i18next** (EN complete; BM & ZH translations included)
- **MSW (Mock Service Worker)** with realistic 600–1800 ms delays
- **lucide-react** outline icons
- **Vitest + React Testing Library** & **Playwright**

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

### Useful Scripts

- `npm run build` — TypeScript check + Vite production bundle
- `npm test` — Vitest unit & component tests
- `npm run test:e2e` — Playwright end-to-end happy path test

## Demo Credentials & Test Fixtures

When `VITE_DEMO_MODE=true` (configured in `.env`), the Demo OTP (`123456`) banner and the floating **Demo** CRM control panel are enabled.

- **Demo OTP:** `123456`
- **Seeded Tracked Application:** `APP-2026-01781` (visit `/track/APP-2026-01781`)

### Demo BRNs (Step 1: Business Verification)

| BRN | Incorporation Date | Outcome |
|---|---|---|
| `201901031904` | `2019-03-14` | **MAJU JAYA ENGINEERING SDN. BHD** — ETB ("Welcome back"), 3 directors (60/30/10%) |
| `202001045512` | `2020-07-02` | **Vortex Logistics Sdn Bhd** — NTB, 2 directors (70/30%) |
| `201801004421` | `2018-02-11` | **Ongoing application stop screen** (`APP-2026-01781`, RM Imran Hakim) |
| `202201000001` | `2022-01-15` | **SSM unavailable** — manual company entry fallback |
| `202301000002` | `2023-05-19` | **CTOS no record** — manual director entry with soft warning |
| Any valid `YYYYEENNNNNN` | Matching `YYYY` | Generic NTB company `Syarikat Demo XXXX Sdn Bhd` with 1 director (100%) |

## Using the Demo CRM Control Panel

1. Complete an application (or visit `/track/APP-2026-01781`).
2. Click the floating **Demo** button at the bottom-left of the screen.
3. Trigger RM/CRM actions:
   - **CRM links**: **1. Send consent links**, then **2. Send document link** (enabled once every business owner has consented)
   - **Advance CRM stage** (or **Approve now** / **Decline now**)
   - **Send RM tasks**: Director eKYC link, 6-month Bank Statements, Supporting Document, Site Visit slot
   - **Issue Offer in Principle**: customise amount, tenure, and rate
   - **RM Controls**: mark an open task as "Done by RM" or toggle the **RM take-over lock**
4. All actions write directly into the MSW store (`rhb-sme-mock-db-v1`), and the tracker's 5-second poll detects changes automatically and triggers in-app notifications and toasts.

## Connecting to the Real CRM Backend (Phase 2)

1. Implement the endpoints documented in [API_CONTRACT.md](./API_CONTRACT.md).
2. Update `.env`:
   ```env
   VITE_API_BASE=https://your-crm-api.example.com/api
   VITE_DEMO_MODE=false
   ```
3. Because `src/main.tsx` skips MSW startup whenever `VITE_API_BASE` is set to a non-`/api` URL, zero UI code changes are required.

## Assumptions

- **RHB Theme Branding:** Per user request, the bank logo and theme tokens are configured for RHB (`#0057A8` RHB Blue, `#E6F0FA` soft blue, `#E42313` RHB red diamond accent, and `/rhb-logo.png`).
- **Tenure Options:** Product cards allow 12–84 months (12–60 for Working Capital Line; all 6 standard tenures selectable in Step 2 calculator).
- **Bank Statement Validation:** When uploading bank statements, selecting `fromMonth` and `toMonth` validates that at least a 6-month span is covered before submission.
- **eKYC Camera Fallback:** On desktop browsers without a camera, file upload and a demo-mode sample capture button allow testing the full MyKad front/back, selfie blink liveness, OCR NRIC verification, and signature canvas flow.

## CRMNEXT Lead Integration

The apply journey creates and moves a Lead in CRMNEXT through the `crm-api` Vercel service (`crm-api/src/crm.ts`, a Hono app routed at `/api/crm/*` in `vercel.json`). Every call logs in first (`/oauth2/token`) for a new token, then calls `crmWebApi/saveObject`. Credentials stay server-side.

| Journey step completed | CRM call | Lead status |
|---|---|---|
| Business verification (OTP + SSM/CTOS) | Create | New Lead |
| Company & director details confirmed | Update | Document Collection Pending |
| Documents uploaded / deferred | Upload SSM, bank statement & financial files, then Update | Pending Consent |
| Consents accepted & application submitted | Upload MyKad front/back, then Update | Credit Approval in Progress |

- Sync logic is in `src/lib/crm.ts`. Calls run one at a time, and if a step's call fails, the next step catches up. CRM errors never block the customer. They show in the browser console and in the Vercel function logs.
- MyKad photos are attached to the lead via `POST /api/crm/document` → CRMNEXT `api/v1/document/6/{leadId}` (`relatedobjectid`, `relatedobjecttype=6`, `file`). Images are downscaled to JPEG (max 1600 px) in the browser first so each upload stays under Vercel's 4.5 MB request limit. A failed upload is logged and doesn't block the lead or the customer.
- Documents-step files (SSM, bank statements, financials) are kept in memory (`src/lib/docFiles.ts`) and uploaded to the lead the same way. Files over 4 MB are skipped and logged. Built-in sample documents have no file, so they're not uploaded.
- Product mapping (in `crm-api/src/crm.ts`): Term Loan – SME Online → `Term Loan`, Working Capital Line → `Working Capital Loan`, Term Loan – BNM Fund → `Medium/Long-Term Loan`.
- `GET /api/crm/health` checks the CRM login only. It writes nothing.
- The lead ID and stage are saved on the draft (`draft.crm`) and shown on the confirmation page.
- Configure `CRMNEXT_USER` and `CRMNEXT_PASSWORD` (plus the optional overrides in `.env.example`) in Vercel's environment variables.
- Local: `vercel dev` serves all services, including `crm-api`. Plain `npm run dev` doesn't, so CRM calls are logged as failed and the journey continues.
