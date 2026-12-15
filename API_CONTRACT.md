# API Contract — RHB SME Financing Customer Digital

Base URL is configured via `VITE_API_BASE` (defaults to `/api` served by MSW in Phase 1).  
All JSON error responses use the standard shape:

```json
{
  "code": "ERROR_CODE",
  "message": "Human-readable explanation and recovery step."
}
```

## Endpoints

### 1. OTP Verification

#### `POST /api/otp/send`
Request:
```json
{ "mobile": "+60 12-345 6789" }
```
Response `200 OK`:
```json
{ "requestId": "otp-1733651200000-a1b2", "expiresIn": 300 }
```

#### `POST /api/otp/verify`
Request:
```json
{ "requestId": "otp-1733651200000-a1b2", "otp": "123456" }
```
Response `200 OK`:
```json
{ "verified": true, "token": "tok-1733651205000" }
```
Errors: `400 OTP_INVALID` (up to 3 attempts), `429 OTP_LOCKED` (10-minute lockout).

---

### 2. Business Pre-screen (SSM + CTOS + Existing Relationship)

#### `POST /api/prescreen`
Request:
```json
{ "brn": "201901031904", "incorporationDate": "2019-03-14" }
```
Response `200 OK` (`PrescreenResponse`):
```ts
interface PrescreenResponse {
  customerType: 'ETB' | 'NTB';
  ongoingApplication: boolean;
  ongoingRef?: string;
  ongoingStatus?: string;
  ongoingRm?: string;
  ongoingRmPhone?: string;
  ongoingRmEmail?: string;
  ssmUnavailable?: boolean;
  ctosNoRecord?: boolean;
  company: {
    name: string;
    entityType: string;
    incorporationDate: string;
    msic: { code: string; description: string };
    registeredAddress: string;
    paidUpCapital: number;
  };
  directors: {
    id: string;
    name: string;
    nric: string;
    role: string;
    sharePct: number;
    direct: boolean;
  }[];
}
```

---

### 3. Draft Persistence (Save & Resume)

#### `POST /api/drafts`
Request: `DraftApplication`
Response `200 OK`:
```json
{ "draftId": "draft-123", "savedAt": "2026-12-08T10:00:00Z" }
```

#### `GET /api/drafts?brn={brn}&mobile={mobile}`
Headers: `Authorization: Bearer {token}`
Response `200 OK`: `DraftApplication`

---

### 4. Application Submission & Tracker Polling

#### `POST /api/applications`
Request: `DraftApplication & { scorecard: "SME_FAST_200K" | "IPINTAS" }`
Response `200 OK`:
```json
{
  "ref": "APP-2026-01801",
  "stage": "LEAD_RECEIVED",
  "assignedRm": {
    "name": "Imran Hakim",
    "phone": "+60 12-678 4410",
    "email": "imran.hakim@rhbgroup.com"
  }
}
```

#### `GET /api/applications/:ref`
Polled every 5 seconds and on window focus.
Response `200 OK` (`TrackedApplication`):
```ts
interface TrackedApplication {
  ref: string;
  companyName: string;
  brn: string;
  product: 'TL_ONLINE' | 'WC_LINE' | 'TL_BNM';
  amount: number;
  tenureMonths: number;
  concept: 'CONVENTIONAL' | 'ISLAMIC';
  scorecard: 'SME_FAST_200K' | 'IPINTAS';
  stage:
    | 'LEAD_RECEIVED'
    | 'PENDING_CONSENT'
    | 'PENDING_DOCUMENTS'
    | 'APPLICATION_RECEIVED'
    | 'PENDING_AIP_ACCEPTANCE'
    | 'PENDING_SITE_VISIT'
    | 'RMTL_CONCURRENCE'
    | 'PENDING_CREDIT_ASSESSMENT'
    | 'APPROVED'
    | 'DECLINED';
  declineCategory?: string;
  assignedRm: { name: string; phone: string; email: string };
  takenOverBy?: string;
  tasks: {
    id: string;
    type:
      | 'DIRECTOR_EKYC'
      | 'UPLOAD_BANK_STATEMENTS'
      | 'UPLOAD_SUPPORTING_DOC'
      | 'AIP_OFFER'
      | 'SITE_VISIT_SCHEDULE';
    status: 'OPEN' | 'DONE' | 'DONE_BY_RM';
    dueDate?: string;
    payload: Record<string, any>;
  }[];
  aip?: {
    amount: number;
    tenureMonths: number;
    ratePct: number;
    instalment: number;
    validUntil: string;
    conditions: string[];
    status: 'OFFERED' | 'ACCEPTED' | 'DECLINED' | 'CHANGE_REQUESTED';
  };
  directors: {
    id: string;
    name: string;
    nric: string;
    kycStatus: 'PENDING' | 'LINK_SENT' | 'VERIFIED' | 'MISMATCH';
  }[];
  activity: { at: string; text: string }[];
}
```

---

### 5. Document Uploads, eKYC, Offer in Principle & Site Visit

- `POST /api/applications/:ref/documents` — `multipart/form-data` (`file`, `bank`, `fromMonth`, `toMonth`, `taskId`, `markComplete`) -> `{ docId }`
- `POST /api/applications/:ref/kyc/:directorId` — `{ frontImg, backImg, selfieImg, signature, ocrNric? }` -> `{ status: "VERIFIED" | "MISMATCH" }`
- `POST /api/applications/:ref/aip/accept` — `{ acceptTnc: true }` -> `TrackedApplication`
- `POST /api/applications/:ref/aip/decline` — `{ reason, comment }` -> `TrackedApplication`
- `POST /api/applications/:ref/aip/change` — `{ amount, tenure, comment }` -> `TrackedApplication`
- `POST /api/applications/:ref/site-visit/confirm` — `{ slot, action?: "CONFIRM" | "RESCHEDULE" }` -> `TrackedApplication`

### 6. Links sent from the CRM (consent and documents)

After submission (`POST /applications`, stage `PENDING_CONSENT`), the RM sends links from the CRM.
The link apps live in separate repositories (Digital-SME-Consent, Digital-SME-Documents) and call these endpoints.

| Method | Path | Body | Result |
|---|---|---|---|
| `POST` | `/applications/{ref}/crm` | `CrmLeadSync` (`leadId`, `stage`, `statusName`, `uploadedDocs`) | Stores the CRMNEXT lead state on the application, so links can advance the lead from any device. |
| `POST` | `/applications/{ref}/consent/{directorId}` | `{ referenceId, faceMatchScore }` | Records the director's consent (`CONSENTED`, `SMS_LINK`). When every owner (applicant, or 25% or more) has consented, the consent task is `DONE`. `409 LINK_NOT_SENT` if no link was sent; `400 REFERENCE_MISMATCH`. Returns `TrackedApplication`. |
| `POST` | `/applications/{ref}/documents` | multipart: `file`, `taskId`, `bank?`, `fromMonth?`, `toMonth?` | Uploads one document against the document task. |
| `POST` | `/applications/{ref}/documents/submit` | `{ taskId, einvoice: { registered, tin } }` | Closes the document task; stage `APPLICATION_RECEIVED`. Returns `TrackedApplication`. |

CRM actions (RM):

| Task type | Effect |
|---|---|
| `DIRECTOR_CONSENT` | For each owner without consent: `consent = { status: 'SMS_SENT', mobile, referenceId (16 digits), sentAt }`; SMS link `/consent/{ref}/{directorId}`, valid 5 days. A resend replaces the open request. |
| `DOCUMENT_UPLOAD` | Refused with `409 CONSENT_PENDING` until every owner has consented. Sends `/documents/{ref}` to the applicant (OTP to the applicant mobile on file); stage `PENDING_DOCUMENTS`. |

`TrackedDirector` gains `role`, `sharePct`, `isApplicant`, `consentRequired` and `consent` (`DirectorConsent`); `TrackedApplication` gains `applicantMobile`, `einvoice` and `crm`.
