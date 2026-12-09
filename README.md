# RHB SME Financing — Customer Digital (Phase 1)

A responsive, production-quality customer-facing web application for Malaysian SME directors to apply for business financing online, track progress live, and complete Relationship Manager (RM) tasks. Styled with the **RHB Theme** (`src/theme.ts` and `tailwind.config.ts`).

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
| `201901031904` | `2019-03-14` | **Nusantara Organic Foods Sdn Bhd** — ETB ("Welcome back"), 3 directors (60/30/10%) |
| `202001045512` | `2020-07-02` | **Vortex Logistics Sdn Bhd** — NTB, 2 directors (70/30%) |
| `201801004421` | `2018-02-11` | **Ongoing application stop screen** (`APP-2026-01781`, RM Imran Hakim) |
| `202201000001` | `2022-01-15` | **SSM unavailable** — manual company entry fallback |
| `202301000002` | `2023-05-19` | **CTOS no record** — manual director entry with soft warning |
| Any valid `YYYYEENNNNNN` | Matching `YYYY` | Generic NTB company `Syarikat Demo XXXX Sdn Bhd` with 1 director (100%) |

## Using the Demo CRM Control Panel

1. Complete an application (or visit `/track/APP-2026-01781`).
2. Click the floating **Demo** button at the bottom-left of the screen.
3. Trigger RM/CRM actions:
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
