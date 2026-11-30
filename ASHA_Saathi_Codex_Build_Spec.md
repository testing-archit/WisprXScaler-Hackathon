# ASHA Saathi
## Research-backed product requirements and Codex implementation specification

**Version:** 1.0 · **Research checked:** 28 November 2026  
**Status:** Build-ready specification for a synthetic-data prototype; not approved for clinical use.  
**Primary users:** Accredited Social Health Activists (ASHAs), Auxiliary Nurse Midwives (ANMs), and Primary Health Centre (PHC) clinical staff in India.

> **Instructions to Codex:** Treat this document as the product requirements, technical contract, and acceptance criteria. Start with the vertical slice in §16. Build working software, not just wireframes. Use synthetic patients only. Do not invent medical rules, government API access, offline model capabilities, or evidence of deployment. If a required service is unavailable, implement a clearly labelled adapter or deterministic demo fixture and document the limitation. Do not mark an untested capability as complete.

---

## 1. Product vision

ASHA Saathi is a voice-first, offline-capable maternal-health visit documentation and follow-up tool. It turns the way an ASHA naturally reports a home visit into a structured, explicitly verified record, screens confirmed observations against versioned rules, and tracks handover to the appropriate clinical team.

**One-line pitch:** Speak a visit. Verify the record. Never lose the follow-up.

**North star:** Important maternal-health observations reach the appropriate healthcare worker with sufficient context to act, without imposing another layer of avoidable documentation.

### Problem

ASHAs operate at the intersection of households, paper documentation, health facilities, and government reporting. Documentation can be repetitive, delayed, and difficult to reconcile. Speech is more accessible than typing for many workers. But voice alone is not the innovation: the value comes from converting observations into confirmed, longitudinal records and accountable follow-up.

### What the product is not

- A replacement for RCH, ANMOL, PMSMA, paper registers, or an approved clinical pathway.
- A diagnostic AI, autonomous triage clinician, prescription tool, or emergency dispatch service.
- A patient-facing symptom checker or a substitute for a trained health worker.
- An automatic government incentive claim or payment platform.

## 2. Research and product implications

| Evidence | Implication |
|---|---|
| A September 2026 PIB release reports over 10.40 lakh ASHAs [R1]. | A large existing workforce; start with one pilot geography, not a national rollout. |
| The ASHA Facilitator Handbook lists village and home-visit records [R2]. | Capture must map to real documentation needs, validated with workers locally. |
| Maharashtra's RCH programme documents offline ANMOL data entry, sync and ANM/MPW eligibility [R3]. | Do not assume ASHA login privileges or a public government write API. Build an independent workflow layer. |
| A Chandigarh study published in 2025 found 38/85 surveyed healthcare workers reported more than 90 minutes per day entering RCH data; local digital adoption varied [R4]. | There is evidence of documentation burden, but this is not a national ASHA time estimate. Measure baseline locally. |
| Extended PMSMA calls for line-listing and three additional ANC visits for identified high-risk pregnancies, with referral-unit linkage [R5]. | Track acknowledgment, referral completion and follow-up; do not stop at alert creation. |
| Revised CEmONC curriculum describes repeated BP readings for hypertension diagnosis and assessment of severe features [R6]. | Single BP readings trigger screening, not diagnostic labels; keep clinical status separate. |
| BHASHINI offers Indic ASR/TTS APIs [R7–R8]. AI4Bharat's SRUTI work specifically studies rural Bhojpuri women's speech [R9]. | Benchmark actual workers' code-mixed speech and medical numbers; cloud ASR is not offline ASR. |
| ABDM uses FHIR R4 specifications [R10]. | Design for future standards-based export, not unauthorized integration. |
| WHO recommends health-worker digital decision support within the worker's existing scope [R11]. | Ensure actions fit the approved workflow, and do not substitute for clinical services. |
| India's DPDP Act and 2025 Rules establish a phased data-protection framework [R12]. | Require legal and institutional review before collecting real data; design privacy and security now. |

**Research boundaries:** The original 15-minute versus 30-second claim is an unvalidated hypothesis. The extent of paper duplication, device access, actual speech patterns, ASHA incentive verification, and reporting workflows differs by location. The prototype must not be presented as evidence that these assumptions are universally true.

## 3. Personas and permissions

| Role | Needs | Scope |
|---|---|---|
| ASHA | Quickly document visits, identify next action, hear due-list, see handover status | Only assigned households/pregnancies; create and correct her own records; acknowledge tasks; cannot diagnose or close clinical alerts |
| ANM | Review incoming observations, assess cases, coordinate referrals, assign follow-ups | Assigned catchment; acknowledge and route alerts, record authorized review, follow-up and referral events |
| PHC clinician | Review escalations, confirm clinical risk, record assessment and disposition | Assigned facility/catchment; authorized clinical assessment and closure |
| Supervisor/admin | Manage assignments and configuration, inspect operational metrics | Explicit jurisdiction and role; no blanket unrestricted clinical access; audit all privileged actions |

Prototype: ASHA and ANM working roles are mandatory; PHC clinician can use the same dashboard with distinct permissions. No production admin portal in v1. Authorization is enforced server-side, never only by hiding buttons.

## 4. Scope and priorities

### P0 — deliver an end-to-end demo

- Android-first ASHA application; Hindi and English UI, Hindi/Hinglish capture, localized readback; Bhojpuri phrases as test fixtures, not a claim of production support.
- Seeded roster of fictional mothers and active pregnancies; name-based search with explicit identity selection.
- Push-to-talk capture, editable transcript, structured extraction, focused clarification, voice or accessible button confirmation.
- Local confirmed-visit storage and outbox with real retry/restart persistence.
- Local deterministic screening, explicitly labelled demo rules, action prompt and offline status.
- ANM web inbox, case detail, acknowledgment, referral event and follow-up creation.
- ASHA due list and spoken daily priority list, including cache freshness.
- Role isolation, audit events, synthetic seed data, repeatable tests and README.

### P1 — after the vertical slice

- BHASHINI live integration using approved test audio only; local/offline ASR feasibility spike on target Android devices.
- Broader symptoms, gestation/due dates, corrections, clinical review and escalation workflow.
- Referral outcome tracking, authorized data export, localized spoken prompts, user research and accessibility testing.
- Production-grade encrypted storage and device enrollment verification before any real-data pilot.

### Out of scope for this build

Full RCH/ANMOL integration, automatic incentive payouts, emergency dispatch, real clinical deployment, all Indian languages, predictive complication modelling, patient chatbots, voice biometrics, mandatory Aadhaar/ABHA, passive listening, live location tracking, and automated treatment instructions.

## 5. End-to-end user journey

### Golden path (fictional case)

1. ASHA opens the app, selects the assigned patient Sunita Devi (demo ID `M-001`) and her active pregnancy.
2. She presses the microphone and says: “Sunita Devi, saatvan mahina, BP ek sau chalis by nabbe, pairon mein soojan, iron ki goli nahi le rahi.”
3. Parser proposes pregnancy month 7; BP 140/90 mmHg; foot swelling reported; IFA adherence no. It marks unspecified findings `unknown`, never negative by default.
4. App reads back the critical information in Hindi. It asks only necessary clarifying questions, for example measurement source or uncertain numbers. ASHA can correct “BP ek sau tees by assi” before saving.
5. ASHA explicitly confirms patient identity and the current values. A new immutable visit version is committed with its confirmation event, locally screened and added to the sync queue atomically.
6. Elevated BP screening alert appears. App explains clinical assessment is needed; it does not claim pre-eclampsia. Unconfirmed danger-sign fields remain unknown. The worker sees the approved contact/referral instructions in a live deployment; demo uses simulated contacts.
7. With connectivity, the backend receives the visit exactly once, independently checks its rule version and creates a dashboard alert. App displays **Synced** only after server acknowledgment. Clinical acknowledgment is a separate status.
8. ANM opens the case, records acknowledgment and next action; authorized staff can document a referral and its outcome. ASHA sees resulting follow-up tasks on the next successful pull.
9. ASHA asks “Kal kiske ghar jaana hai?” The app reads tomorrow's locally available priority tasks, with overdue urgent tasks surfaced separately and a stale-cache warning if applicable.

### Offline variant

- If validated local ASR is available, perform capture, extraction, confirmation, screening and save without internet.
- If it is not available, explain that voice transcription requires connectivity. Offer manual/guided field entry with local confirmation and screening. Optional pending audio is disabled by default and must never be treated as a confirmed record.
- If neither transcription nor entry is completed, do not report success.
- For a possible danger sign even before confirmation, display a cautious prompt to check immediately or contact the appropriate clinical team; do not wait for a completed form or server response. Never represent provisional data as a confirmed medical record.
- No-network mode can create an alert locally but cannot promise delivery. Show “Not sent — contact ANM/facility using the agreed route.” Phone/SMS availability is not guaranteed either.

## 6. Interface and voice UX

### Screens

| Screen | Contents and behavior |
|---|---|
| Setup/login | Demo worker selector (clearly labelled), language choice, assignment cache, permission explanations; production requires authenticated enrollment |
| Home | Large primary microphone action, today's visits, urgent/overdue follow-ups, unsynced count, offline indicator |
| Select mother | Search by name and village/household code; speak name if supported; no automatic match on ambiguous name; confirm identity |
| Mother detail | Current pregnancy, source/accuracy of gestational age, timeline, outstanding tasks, add visit |
| Record visit | Start/stop, recording indicator, cancel, accessible duration, transcript, no continuous recording |
| Review | Editable fields grouped by patient, pregnancy, BP, symptoms and IFA; readback and targeted clarification; unknown/uncertain visually distinct |
| Confirmation | Explicit readback, identity + critical values, repeat/correct/confirm; save disabled until required confirmations |
| Result | Record saved locally, alert reason(s), next action, actual sync state, contact route, acknowledgment status |
| Daily plan | Urgent/overdue strip, date picker or spoken today/tomorrow, task cards, speak list, last refreshed |
| Sync status | Pending/synced/retry/conflict counts, retry action, user-safe failure message, no PII in technical errors |
| ANM web inbox | Assigned new and open alerts, reason, priority, timestamp, status; filters; patient detail protected by role |
| ANM case detail | Timeline, source/provenance, acknowledgment, referral events, follow-up, audit history; authorized clinical actions only |

### UX rules

- Primary action visible on first screen; 48dp minimum touch target, high contrast, clear icons with labels, scalable text and TalkBack support.
- Hindi default for demo; switch English. Use Unicode Devanagari and locale-aware dates, with Romanized Hindi fixtures for parser testing. Translation reviewed by native speakers before pilot.
- Use short utterances, natural pauses, and one question at a time. Include a visible transcript/field summary. No reliance on color alone.
- Readback and microphone must not run simultaneously: prevent synthesized speech being recognized as worker confirmation.
- “Haan” counts only in the active confirmation state, for the exact version read back; uncertain recognition, background speech or corrections must not confirm. Also provide large confirm/correct buttons.
- A correction invalidates confirmation for the changed snapshot. Re-read critical values and confirm again.
- Avoid speaking names or sensitive details aloud in public by default; prompt for a private setting and allow headphones, replay, or silent accessible confirmation. Never record the mother without appropriate permissions.
- Onboarding must explain the difference between local save, server delivery, clinical acknowledgment and referral completion.

Example Hindi strings (prototype copy; clinical/local language approval required):

- Record: `बोलकर विज़िट दर्ज करें`
- Confirm BP: `बीपी 140 बाय 90 दर्ज हुआ है। क्या यह सही है?`
- Clarify: `ऊपर वाला बीपी दोबारा बताइए।`
- Local save: `रिकॉर्ड फोन में सुरक्षित किया गया है।`
- Offline alert: `सूचना अभी नहीं भेजी गई है। तय तरीके से एएनएम या स्वास्थ्य केंद्र से संपर्क करें।`
- Missing BP: `बीपी की जानकारी नहीं मिली है। क्या यह मापा गया था?`
- Clinical disclaimer: `यह जाँच का संकेत है, बीमारी का पक्का निदान नहीं।`

## 7. Voice pipeline and data extraction

### Provider interfaces

Implement interfaces first and keep cloud credentials server-side.

```ts
interface SpeechRecognitionProvider {
  capabilities(): Promise<{ available: boolean; offline: boolean; locales: string[] }>;
  transcribe(input: { audioUri: string; locale: string }): Promise<{
    text: string; provider: string; modelVersion?: string; confidence?: number;
  }>;
}
interface SpeechSynthesisProvider {
  speak(text: string, locale: string): Promise<void>;
  stop(): Promise<void>;
  available(locale: string): Promise<boolean>;
}
```

Adapters:

- `FixtureAsrProvider`: deterministic fixture transcript, visibly marked DEMO; never pretend to recognize actual arbitrary speech.
- `BhashiniAsrProvider`: real server-side integration, only when configured and explicitly selected. Use documented model discovery/config, timeouts, payload limits and auth [R7–R8]. Validate language/model support and provider data terms. Do not bake keys into mobile apps.
- `OnDeviceAsrProvider`: feasibility interface, disabled unless the device/model actually passes availability and field testing. Evaluate IndicConformer/SRUTI-related research for suitability; verify license, distribution size, runtime memory and accuracy. An Android platform recognizer may be network-dependent; do not silently treat it as offline.
- `AndroidTtsProvider`: check installed locale and voice capabilities at runtime; use local voice only when available; otherwise accessible text/button fallback or approved online TTS when connected. No silent switch to a network service.

Capture microphone audio only while user requests it. Default audio lifecycle: temporary private file, bounded size/duration, delete on completion/cancel/error; no raw audio in logs or database. Provider retention and data transfer must be separately approved before real data.

### Parser behavior

For P0 use deterministic TypeScript rules, curated vocabulary, numeric normalization, and field-level validation. Optional future constrained model extractor can propose candidates against the same schema, never commit records, set clinical severity or issue medical advice.

Pipeline:

```text
speech/audio → transcript → script and token normalization →
entity candidates + number parsing + negation/uncertainty handling →
validate units and context → clarification → readback → explicit confirmation
```

Implement both Devanagari and Romanized Hindi patterns, preserve original transcript locally only as needed for confirmation, and do not confuse 140/90 with a pulse, glucose or another quantity. Handle number phrases as complete expressions, e.g. `एक सौ चालीस`, `ek sau chalis`, `one forty`, `140`. Normalize slash/by/बाय/over only in BP context. Ambiguous `dedh sau`, decimals, incomplete BP, or unsupported idioms trigger clarification unless explicitly covered by tested grammar. Do not manufacture ASR confidence; use null when unavailable, plus extractor reason codes.

- IFA negation: “goli nahi le rahi” → `not_taking`; “nahi chhodi” or conflicting statements → clarify. Do not convert unspecified to taking.
- Swelling: distinguish feet, face, hands, generalized, not reported, unknown; do not infer generalized edema from feet.
- Gestational age: reported month is not exact gestational weeks or a precise EDD; retain source. If LMP/EDD is available, calculate only using approved methodology, with explicit date source and uncertainty.
- BP: integer systolic/diastolic, unit mmHg; invalid ordering, missing component, implausible values or contradictory readings need clarification. A valid severe value must not be silently discarded. Retain first and repeat measurements as distinct observations.
- Person names: use roster lookup and explicit user selection. Do not auto-create a patient from an uncertain transcript.
- Historical vs current: `kal BP... aaj...` must retain temporal distinction or ask which reading is current. Never silently use historical values for today's rules.
- Only specific supported voice intents: `record_visit`, `correct_field`, `confirm`, `cancel`, `repeat_readback`, `today_tasks`, `tomorrow_tasks`; unrecognized intents ask for clarification.

### Example candidate payload (not a committed record)

```json
{
  "patientId": "demo-m001",
  "pregnancyId": "demo-p001",
  "locale": "hi-IN",
  "reportedPregnancyMonth": 7,
  "gestationalAgeWeeks": null,
  "bloodPressure": {
    "systolic": 140,
    "diastolic": 90,
    "unit": "mmHg",
    "measuredAt": null,
    "measurementSource": "unknown"
  },
  "symptoms": {
    "footSwelling": "present",
    "facialSwelling": "unknown",
    "severeHeadache": "unknown",
    "visualDisturbance": "unknown",
    "upperAbdominalPain": "unknown",
    "breathingDifficulty": "unknown",
    "convulsions": "unknown",
    "vaginalBleeding": "unknown",
    "reducedFetalMovement": "unknown"
  },
  "ifaAdherence": "not_taking",
  "fieldEvidence": [
    { "path": "bloodPressure", "sourcePhrase": "ek sau chalis by nabbe", "asrConfidence": null, "extractionStatus": "parsed" },
    { "path": "ifaAdherence", "sourcePhrase": "iron ki goli nahi le rahi", "asrConfidence": null, "extractionStatus": "parsed" }
  ],
  "confirmation": { "status": "pending", "snapshotHash": null }
}
```

All candidate fields must pass a schema validator (Zod). `unknown` is different from `absent`; a null BP is not normal BP. Store minimum field evidence needed for audit, not unrestricted audio/transcript archives. No medical model training on patient data without separate lawful authority.

## 8. Clinical safety and rule engine

**Every rule below is a development fixture, not a clinically authorized protocol.** The clinical safety owner and local health authority must approve the exact eligibility, escalation, action text, time windows, measurement context, and referrals before live use. Rule logic derives only from confirmed observations and approved configuration; the ASR/parser has no authority to diagnose.

A single elevated reading in pregnancy is concerning. It does not establish hypertension diagnosis or pre-eclampsia. The CEmONC curriculum discusses repeated readings and qualifying clinical findings [R6]. Swollen feet alone are nonspecific. Do not require a second reading before displaying a safety escalation for a severe value.

### Separate statuses

- `screeningSeverity`: `urgent`, `prompt_review`, `routine_followup`, `no_trigger_observed`, `incomplete`.
- `clinicalRiskStatus`: `not_assessed`, `under_review`, `clinician_confirmed_hrp`, `clinician_not_confirmed`; only authorized clinicians update the confirmed clinical status.
- `careWorkflowStatus`: handover/referral/task lifecycle, independent from both above.

Never display “low risk” or “safe” merely because the limited screen did not trigger. Show “No warning detected in recorded fields; not a complete assessment.” Missing danger-sign information remains visible even if another alert is present.

### Demonstration rule pack `demo-v1`

| ID | Confirmed trigger (OR means either threshold suffices) | Severity | Proposed demo action |
|---|---|---|---|
| D01 | SBP ≥160 OR DBP ≥110 | urgent | Show immediate contact/referral instruction; do not wait for sync |
| D02 | SBP ≥140 OR DBP ≥90, not D01 | prompt_review | Prompt clinical assessment and appropriate repeat BP under local protocol |
| D03 | Convulsions, severe headache, visual disturbance, severe upper abdominal pain, breathing difficulty, heavy bleeding, or another approved urgent danger sign explicitly present | urgent | Immediate clinical contact/referral prompt, independent of BP |
| D04 | Facial/generalized swelling without a higher-priority trigger | prompt_review | Clinical review; no diagnosis |
| D05 | IFA not taking or missed scheduled ANC | routine_followup | Create adherence or appointment follow-up task; never change dosage |
| D06 | Important screening field unknown or inconsistent | incomplete (separate completeness flag if another rule triggered) | Prompt clarification or record why not assessed |

Reduced fetal movement and bleeding severity/gestational context require a clinician-reviewed rule pack; in this prototype surface any reported concern for clinical contact rather than claiming normality. No rule may suppress a higher-priority alert. Preserve all matched reasons; select most urgent applicable action. Don't delay urgent contact for data completion, repeat measurement, or a network connection. Incomplete screening is not a clearance.

### Engine contract

```ts
type Evaluation = {
  rulePackId: string;
  rulePackVersion: string;
  inputVisitVersionId: string;
  triggers: Array<{ ruleId: string; severity: string; evidencePaths: string[]; actionKey: string }>;
  highestSeverity: string;
  incompleteFields: string[];
};
```

Use a pure shared TypeScript module, fixed rule IDs, immutable rule-pack version and approved language strings. Evaluate on device and server with the same fixtures. A rule mismatch creates a visible review item; never silently overwrite the original evaluation. Corrections generate a new evaluation linked to the old; an existing urgent alert cannot be silently removed by a correction. Authorized clinical review is required for disposition.

## 9. Care coordination, prioritization and alerts

### Alert lifecycle

```text
local_pending_sync → server_received → acknowledged → action_planned
   → referral_initiated → arrival_reported → assessment_recorded → closed
```

Branching allowed: authorized review may determine referral is not indicated and close with documented reason; an unresolved case may be escalated or reassigned. Do not infer facility arrival or assessment from a button press that simply acknowledges receipt. Record actor, timestamp, source and reason for every transition.

`local_pending_sync` exists only on the device; server receipt is not an ANM acknowledgment. If notification delivery is not implemented, say “Available in ANM inbox,” not “ANM notified.” A push integration, if later enabled, sends only generic notification text; case details require authenticated access. No patient details in SMS or lock screen previews. Escalation deadlines and recipients must be locally configured and approved, not guessed.

### Daily plan

Use explicit task due dates, status, urgency and stable tie-break ordering:

1. Unresolved urgent handovers (visible now, not deferred to tomorrow).
2. Overdue high-priority referral/follow-up tasks.
3. High-priority due tasks for selected day.
4. Routine ANC/adherence/visit tasks due on selected day.

Sort by priority, overdue date, due time, stable task ID. Preserve tasks until completion is recorded. Respect the assigned scope and `Asia/Kolkata` local calendar. Do not invent due dates or prescribe visit schedules; use seeded demo or approved scheduling rules. Display last sync and whether the plan may omit newly assigned work.

## 10. Technical architecture and repository layout

### Stack decision

For the prototype use a TypeScript monorepo to share schemas and deterministic rules between mobile and backend, avoiding two implementations that can disagree. This replaces the earlier optional FastAPI proposal; Python can be added later for a model-serving service if needed.

- **Mobile:** React Native with Expo development build (Android first), React Navigation or Expo Router, SQLite repository, provider adapters, local TTS and microphone modules. Native integration may require a development build; Expo Go is not assumed sufficient.
- **Web:** Next.js (ANM/PHC), accessible responsive dashboard.
- **API:** Fastify + TypeScript, Zod request validation, scoped authorization, PostgreSQL via Prisma or equivalent typed ORM. Choose one ORM and document migrations.
- **Shared packages:** pure TS schema, parser, rule engine, i18n and fixtures; no Node-only dependencies in shared mobile modules.
- **Local dev:** pnpm workspaces, Docker Compose for PostgreSQL, environment template, repeatable seed, Node LTS compatible with chosen library versions. Pin versions and commit lockfile; check current official docs during implementation.

```text
asha-saathi/
  README.md
  AGENTS.md                         # working instructions derived from this spec
  .env.example
  pnpm-workspace.yaml
  docker-compose.yml
  apps/
    mobile/                         # Expo Android app
    web/                            # Next.js ANM/PHC dashboard
    api/                            # Fastify API, auth, migrations, sync
  packages/
    domain/                         # Zod schemas + types + state transitions
    voice-parser/                   # numeric parsing, evidence, intent fixtures
    risk-engine/                    # pure deterministic demo rules
    i18n/                           # reviewed UI and action keys
    fixtures/                       # synthetic patient and utterance data
  docs/
    PRODUCT.md
    CLINICAL-SAFETY.md
    PRIVACY.md
    API.md
    OFFLINE-SYNC.md
    MODEL-EVALUATION.md
  tests/
    contract/
    integration/
    e2e/
```

Architecture:

```mermaid
flowchart TD
  A[ASHA mobile app] --> B[Speech provider adapter]
  B --> C[Parser and candidate validator]
  C --> D[Readback and explicit confirmation]
  D --> E[Local transaction: visit + rule result + outbox]
  E --> F[Local alert and due list]
  E --> G[Sync API when connected]
  G --> H[PostgreSQL and server rule verification]
  H --> I[ANM / PHC dashboard]
  I --> J[Acknowledgment / referral / follow-up]
  J --> G
  G --> A
```

## 11. Data model

Use UUIDs generated client-side for offline-created entities, ISO timestamps in UTC, local date fields for task schedules, explicit tenant/catchment scope and immutable record versions. `createdAt`, `updatedAt` and version metadata on syncable entities. Device time is reported, not trusted as server receipt time.

| Entity | Minimum fields / constraints |
|---|---|
| Organization / Facility | id, name, catchment, parent, active |
| User / WorkerAssignment | user id, role, assigned catchments/patients, language, facility, assignment version |
| Mother | id, name, village/household code, optional contact and external RCH reference, tenant; avoid unnecessary identifiers |
| Pregnancy | id, motherId, status, LMP/EDD if known, source, reported month if known, clinicalRiskStatus + authorized actor |
| Visit | id, pregnancyId, authorId, type, observedAt, latestVersionId |
| VisitVersion | id, visitId, version, previousVersionId, field snapshot, confirmation method/hash/time, actor, device, rulePackVersion; append-only |
| Observation | visitVersionId, code, value, unit, source, measuredAt, evidence status, uncertainty; distinct BP measurements |
| ScreeningEvaluation | visitVersionId, rulePackVersion, reasons, severity, incomplete fields |
| Alert | id, pregnancyId, visitVersionId, severity, workflow status, assignee, timestamps; unique logical key per source visit version and alert group |
| AlertEvent | id, alertId, transition, actor, timestamp, reason, expectedVersion |
| Referral | id, alertId, facilityId or approved destination, status, reason, initiatedAt, arrivalReportedAt, assessment status |
| Task | id, pregnancyId, assignee, type, priority, dueLocalDate, status, sourceAlertId, version |
| OutboxOperation | operationId, idempotency key, type, entityId, expectedVersion, payload, attempts, nextRetryAt, state |
| AuditEvent | id, actor, scope, action, entityType/id, changed fields, reason, timestamps; append-only, restricted access |

DB constraints: foreign keys, unique operation ID scoped by tenant, unique version numbers per visit, valid enumerations, authorized transition checks, no mutation of committed visit version. No raw audio column. Corrections must be linked to the prior version and show who changed what. Soft deletion/retention must follow the approved policy; do not equate audit immutability with indefinite retention.

### Future FHIR mapping (not part of government integration)

Mother → Patient; visit → Encounter; BP and symptoms → Observation (appropriate standardized codes/components); pregnancy context and clinician-confirmed condition → appropriate profile/Condition; referral → ServiceRequest; follow-up → Task; actor and changes → Provenance/AuditEvent. Validate against the active ABDM guide and approved terminology before exporting [R10]. Never represent screening flags as confirmed diagnoses. No RCH portal scraping, undocumented endpoints, credential sharing or automatic submission.

## 12. API and offline sync contract

REST prefix `/v1`. Validate every request with shared Zod schemas; verify token, role, assignment, tenant and entity references. Return standardized errors: `{ code, message, requestId }` without patient data in logs. `409` for conflicts, `422` validation, `403` unauthorized scope. Use pagination and limits.

| Method/path | Purpose |
|---|---|
| `GET /health` | Readiness, non-sensitive |
| `POST /auth/demo-session` | Synthetic-only role/session; route absent in production |
| `GET /me` | Actor, authorized scope, language |
| `GET /roster` | Authorized roster and active pregnancies |
| `GET /pregnancies/:id/timeline` | Scoped confirmed visit history |
| `POST /speech/transcribe` | Approved test audio to configured ASR, bounded and authenticated |
| `POST /sync/push` | Batched idempotent offline operations |
| `GET /sync/pull?cursor=...` | Authorized changes, opaque cursor, tombstones/assignment removals |
| `GET /alerts` | Scoped server inbox |
| `GET /alerts/:id` | Scoped detail and history |
| `POST /alerts/:id/events` | Acknowledge/plan/escalate/close with expected version and permission |
| `POST /referrals` | Authorized referral creation |
| `POST /referrals/:id/events` | Record authorized referral status |
| `GET /tasks?date=YYYY-MM-DD` | Scoped tasks |
| `POST /tasks/:id/events` | Assign/complete/reschedule authorized tasks |

Example sync operation:

```json
{
  "operations": [
    {
      "operationId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "type": "visit.confirmed",
      "entityId": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "expectedVersion": 0,
      "payload": {
        "pregnancyId": "demo-p001",
        "visitVersionId": "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        "rulePackVersion": "demo-v1",
        "confirmation": { "method": "button", "confirmedAt": "2026-11-28T05:00:00Z", "snapshotHash": "<computed canonical SHA-256>" },
        "observations": { "bloodPressure": { "systolic": 140, "diastolic": 90, "unit": "mmHg" } }
      }
    }
  ]
}
```

Example response (illustrative):

```json
{
  "results": [
    {
      "operationId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "status": "accepted",
      "serverVersion": 1,
      "serverReceivedAt": "2026-11-28T05:02:00Z",
      "alertIds": ["demo-alert-001"]
    }
  ]
}
```

### Sync invariants

1. Confirmed visit + evaluation + outbox insert are one local DB transaction. Drafts cannot enter clinical sync.
2. On server, validate the canonical snapshot, explicit confirmation, permissions, rule-pack version and expected version. Re-evaluate server-side; client values are untrusted. A hash protects snapshot consistency, not proof that a human actually spoke.
3. Server applies operation and writes idempotency result in a single transaction. Replay of same key/payload returns the same result without duplicate alert; same key/different payload rejects.
4. Retry with capped exponential backoff/jitter; persist attempts across app restart; manual retry. Do not depend on background execution: sync when foregrounded, on user action, and on connectivity events where supported.
5. Use opaque server-issued change cursor; apply pull changes and advance cursor atomically. Do not use device timestamps as cursor. Remove revoked assignment data per approved offline policy.
6. No last-write-wins for confirmed clinical data. Conflicts remain visible and create a review task; server never silently drops a valid local record. Corrections append versions, not overwrite history.
7. Rejected authorization or expired offline enrollment stops sync and displays a safe recovery path. A local save is not guaranteed server acceptance. Preserve unresolved records securely pending authorized reconciliation.
8. Separate `local_saved`, `pending_sync`, `server_received`, `needs_review`, `sync_failed`, and `clinical_acknowledged`; show actual state to the worker.

## 13. Security, privacy and deployment gates

### Synthetic prototype

- Seed fictional people and facility names only; display “DEMO — NOT FOR CLINICAL USE” on mobile and web.
- Use no real phone numbers, RCH IDs, recordings or production credentials. Do not connect to government portals. Demo role switching is allowed only in the explicitly seeded environment.
- Secret keys in backend environment variables; never expose ASR keys to client, commit secrets, log bearer tokens, raw audio, transcripts or full patient payloads.
- Server scope checks, minimum data fields, generic notifications, audit trail. Network request validation and safe error handling.

### Before any real-data deployment (hard blockers)

- Approval from the sponsoring health authority and named clinical safety owner; state protocol validation, translation validation, escalation staffing and emergency fallback drills.
- Legal review of applicable DPDP provisions, roles of data fiduciary/processors, lawful basis, notices, consent/authorization where applicable, handling of minors, retention, data-subject requests, cross-border/processor arrangements and incident reporting. Do not assume health-program participation equals consent for recording or external AI processing.
- Encrypted local database (e.g., vetted SQLCipher integration), keys protected by Android Keystore, encryption in transit, encrypted server backups, secure session storage, short auto-lock, enrolled devices, remote revocation, offline authorization expiry and tested account switching. An ordinary SQLite demo database is not sufficient for sensitive production data.
- Role/assignment penetration tests; verify no cross-tenant access, broken object-level authorization, or role spoofing. Authentication against approved identity provider, not demo roles.
- Provider contracts, data residency/transfer review, retention/no-training agreement and verified licensing. Raw audio not retained by default.
- Incident response, restore testing, key rotation, audit retention policy, security review, field training, fallback paper workflow, and accountable clinical review service.
- Regulatory assessment of software clinical decision support and applicable medical-device requirements with qualified local counsel; no assumption of exemption.

## 14. Test matrix and acceptance criteria

### Golden utterances (synthetic)

| Input | Expected behavior |
|---|---|
| `Sunita Devi, saatvan mahina, BP ek sau chalis by nabbe, pairon mein soojan, iron ki goli nahi le rahi` | Identity selection; month 7, 140/90, foot swelling present, IFA not taking; unknown others; D02 + D05 after confirmation |
| `बीपी एक सौ साठ बाय एक सौ दस है` | 160/110; D01 urgent after confirmation; caution if detected provisionally |
| `BP 118 by 76, sar dard nahi hai` | BP 118/76, headache absent only if wording matches approved symptom semantics; other fields unknown |
| `BP 130 by 90` | D02 (diastolic alone qualifies) |
| `BP 160 by 80` | D01 (systolic alone qualifies) |
| `BP 140` | Clarify missing diastolic; no completed BP value |
| `BP nabbe by ek sau chalis` | Contradictory ordering; ask; never silently swap |
| `Kal 140/90 tha, aaj 120/80` | Distinct date context or clarification; current reading not confused with historical value |
| `Iron ki goli le rahi hai` | IFA taking, no adherence trigger |
| `Iron ki goli kabhi kabhi leti hai` | Intermittent/missed adherence or clarify; not silently taking |
| `Dono pair mein soojan, chehre par nahi` | Feet present, face absent; no inferred generalized swelling |
| `BP nahi mapa` | BP unknown/not measured, not zero/normal |
| `Aankhon ke aage dhundhla dikh raha hai` | Visual disturbance candidate; confirm; demo urgent rule |
| `Kal kiske ghar jaana hai?` | Tomorrow's authorized tasks, with urgent unresolved tasks surfaced separately |
| `Haan` outside confirmation state | No commit |
| Two roster entries named Sunita Devi | Require identity selection; no auto-match |

### Functional and safety acceptance tests

| ID | Pass condition |
|---|---|
| T01 | No visit, clinical alert, or sync operation persisted as confirmed before explicit confirmation of current snapshot. |
| T02 | Correction after readback invalidates prior confirmation; new values are read back. |
| T03 | A recorded 140/90 produces prompt review, not a diagnosis or clinician-confirmed HRP. 160/110 produces urgent prompt. |
| T04 | All rule boundaries tested, including 139/89, 140/89, 139/90, 159/109, 160/109, 159/110; high BP and serious symptoms independent; no trigger suppresses urgent. |
| T05 | Unspecified symptoms remain unknown; no complete-screen or safe claim. |
| T06 | Offline confirmed manual or validated local-ASR visit survives kill/restart and remains in outbox; app never claims it has notified ANM. |
| T07 | Reconnection sends exactly one visit/evaluation/alert despite retry, lost response, duplicate request, or restart. |
| T08 | Backend rejects unauthorized patient access, cross-catchment ID guessing, nonclinician confirmed HRP/closure and spoofed client severity. |
| T09 | ANM inbox reflects received alert; acknowledgement and referral events persist and flow back via pull. |
| T10 | Unavailable speech, microphone denied, network timeout, missing TTS locale and interrupted recording have accessible fallback; no fake success. |
| T11 | Concurrent update and correction produce review/append-only history; no silent overwrite or duplicate alert. |
| T12 | No patient detail in logs, notification previews or errors; no residual temporary audio after success/cancel. |
| T13 | Due list sorts deterministically, respects timezone and role, shows stale status, never pushes urgent unresolved work to tomorrow. |
| T14 | Automated tests demonstrate shared local/server evaluation parity and rule version recording. |
| T15 | Demo mode visibly labelled; demo auth/fixtures cannot activate in production config. |
| T16 | ASHA can complete a visit with text/guided fields when offline ASR unavailable. |
| T17 | Voice readback completes before confirmation listening; accidental/background `haan` does not save. |

Use unit tests (Vitest), API integration tests with PostgreSQL, web E2E (Playwright) and Android device/emulator scenarios (Maestro or documented manual test until automation is configured). Add deterministic seeded clock fixtures. Real microphone/ASR quality requires device testing; do not claim it from unit tests.

## 15. Pilot evaluation and model evaluation

Proposed pilot, not an approved deployment: 20–30 ASHAs, 2–3 ANMs, one PHC/clinical team, one geography/language cohort. Start with synthetic usability exercises, then authorized shadow mode (existing care remains authoritative). Compare against observed workflow before changing any official reporting process.

| Metric | Definition / suggested prototype or pilot target |
|---|---|
| Capture time | Median and p90 from visit documentation start to confirmed record, including clarifications; pilot hypothesis ≤90 seconds median, not yet demonstrated |
| Critical field accuracy | Exact match for both BP numbers, identity, gestation and symptom polarity against adjudicated truth; track raw and post-confirmation separately |
| Dangerous transcription errors | False negatives/positives near 140/90 and 160/110 boundaries; separate by dialect/device/noise; any unaddressed critical error blocks release |
| Confirmation compliance | 100% of committed records have explicit current-version confirmation in automated tests |
| Sync reliability | No lost or duplicated records in automated retry/restart/failure test suite |
| Alert timing | Measure local creation → server receipt → human acknowledgment → action separately; stratify offline delay |
| Referral completion | Eligible referral cases with documented facility attendance and assessment, not just alert acknowledgment |
| Workload | Net time and duplication across paper/RCH/ANMOL and Saathi, not app interaction time alone |
| Equity/accessibility | Breakdown by dialect, worker familiarity, phone class, microphone quality, literacy and noise; qualitative friction |

Collect consented, non-patient scripted utterances for benchmark. Include Hindi/Devanagari, Roman Hindi, English numeric code-mixing, Bhojpuri variants, false starts, negations, namesakes and background speech. Split by speaker to avoid leakage. Report WER plus exact critical-field accuracy, false-negative rate, correction burden, latency, device memory/battery and offline package size. Keep audio corpus rights and provenance. Do not use raw clinical audio as a training dataset by default. Define formal go/no-go thresholds with clinical and pilot owners.

Field interviews should map who writes each register, who enters RCH, what an ASHA is trained/equipped to measure, common reporting utterances, device sharing, language preferences, network reliability, official alert channels, referral capacity, and whether authorities will accept a new record as evidence of work. Do not promise incentive eligibility or paper replacement without agreement.

## 16. Build order for Codex

### Milestone 0 — scaffold and contract

- Inspect existing repository before modifying anything; preserve user work. If empty, initialize monorepo as above.
- Write `AGENTS.md`, README, environment example, project structure, seed and one-command local startup. Lock compatible dependency versions.
- Establish shared Zod schema, role matrix, canonical snapshot serialization, pure parser/rules and unit fixtures. Add CI lint/typecheck/test.

### Milestone 1 — first vertical slice (start here)

Implement a real runnable path with synthetic data:

1. Seed two ASHAs, one ANM, one clinician, two disjoint catchments, 8–12 fictional mothers, and a namesake case. Include Sunita as the golden case, one existing clinically reviewed case, overdue tasks and a normal prior visit.
2. ASHA chooses synthetic login and assigned mother. Capture actual microphone audio if supported, offer clearly marked fixture transcript and manual input. No cloud key needed to run the demo.
3. Parse the golden utterance, display candidates and actual TTS where installed, support edit + reconfirmation. If TTS missing, visible accessible confirmation is required.
4. Atomically persist confirmed version, demo risk evaluation and sync outbox in SQLite. Show elevated BP screening and delivery state.
5. Implement push/pull, PostgreSQL, real idempotency and rule parity. ANM dashboard lists the case after server receipt.
6. ANM acknowledges, records next action, creates follow-up task; mobile receives task on pull and reads today's/tomorrow's list.
7. Demonstrate airplane-mode manual/fixture flow, app restart, reconnect, single server record, separate acknowledgment state. Fixture mode must be explicit and must not imply offline ASR.
8. Add acceptance tests T01–T17 where applicable; identify any remaining tests requiring native device or external credentials.

### Milestone 2 — actual voice providers and resilience

Implement configured BHASHINI test integration and adapter contract tests, improved number parser, local Hindi voice checks, real-device microphone and permission tests, encrypted storage feasibility, retry/conflict handling and ASR benchmarking. Timebox a separate on-device ASR spike; do not block manual offline capture. Report unsupported dialects and device requirements.

### Milestone 3 — complete referral loop and deployment preparation

Add authorized clinical review, referral events, completion/closure, follow-up history, scope/audit security tests, approved rule pack configuration, legal/clinical documents and deployment readiness checklist. Keep real-data deployment disabled until gates in §13 are satisfied.

### Milestone 4 — authorized pilot and interoperability (future)

Validate state-specific field mapping, measure field outcomes, negotiate RCH/ANMOL integration and official export formats, evaluate FHIR profile conformance, and add additional languages only after benchmark and usability validation.

## 17. Definition of done for the prototype

- Fresh clone can run with documented setup and synthetic data; no paid API key required for basic demo.
- Mobile app and dashboard communicate with actual API/DB, not merely screenshots or static mocked navigation.
- Golden path and offline/restart/retry scenarios demonstrated with clear fixture vs live voice labels.
- Critical values are confirmed before save. Elevated BP is an alert, never a generated diagnosis. Urgent workflow cannot be silently suppressed.
- ANM acknowledgment, referral action and follow-up task are persisted and visible according to role.
- Tests pass, migrations/seed reproducible, no secrets committed, demo disclaimer visible, unsupported capabilities documented.
- README includes startup steps, test commands, architecture, screenshots or recording if available, demo instructions, current limitations and next steps.
- Production build configuration must not expose demo login or claim clinical readiness; real-data pilot blocked until explicit approval.

## 18. Five-minute demo script

1. Open ASHA app in Hindi and show assigned women plus sync status.
2. Select fictional Sunita. Speak the golden example using configured live ASR or select the labelled demo fixture.
3. Show that BP is parsed as 140/90 and IFA adherence is correctly negated. Correct a value and show that confirmation resets.
4. Confirm 140/90. Show local save, screening reason, and next action — not a diagnosis.
5. In an offline scenario show pending handover, close/restart app, then reconnect and show receipt exactly once.
6. Open ANM dashboard, acknowledge, document planned follow-up/referral and create due task.
7. Return to ASHA phone; sync, ask for tomorrow's plan and hear/read the list. Show that urgent unresolved tasks remain visible now.
8. Close with evidence of tests and explicit boundaries: synthetic data, demo rule pack, no government integration, offline ASR not verified unless actual device benchmark exists.

## 19. Open decisions and blockers

| Decision / blocker | Current default | Required before real deployment |
|---|---|---|
| State / pilot partner | One Hindi-speaking pilot cohort; Maharashtra used only as an example of existing digital workflow | Confirm actual state, languages, sponsoring authority and field access |
| Android device baseline | Android first; select versions after device survey | Benchmark lower-end target devices, offline speech, battery and storage |
| ASR provider | Fixture plus configurable BHASHINI adapter | Model/terms/licensing approval and critical-field benchmark; separately validate on-device capability |
| Clinical rule pack | Synthetic `demo-v1` only | Named clinician and state authority sign-off, validated translation, danger-sign completeness and escalation protocol |
| Data authority and retention | Synthetic records only | Legal/privacy review and approved data-processing arrangement |
| Government integration | None, internal data contract | Official authorization, supported interfaces and data mapping |
| Real delivery route | Dashboard inbox and demo contact instructions | Staffed contact/escalation pathway, facility ownership, acknowledgment SLAs |
| Paper/incentive replacement | Not claimed | Official acceptance and state-specific verification workflow |

## 20. Source register

Sources checked for relevance on 28 November 2026. Clinical source documents are inputs to review, not a substitute for local medical approval.

- **R1** — Press Information Bureau, 20 September 2026, community workforce figures. https://www.pib.gov.in/PressReleasePage.aspx?PRID=2312619&lang=1&reg=48
- **R2** — National Health Mission, Handbook for ASHA Facilitators. https://nhm.gov.in/images/pdf/communitisation/asha/Handbook_for_ASHA_Facilitators.pdf
- **R3** — NHM Maharashtra, Reproductive & Child Health (RCH) Portal / ANMOL. https://nhm.maharashtra.gov.in/en/scheme/reproductive-child-health-rch-portal/
- **R4** — Implementation Status and Usability of Digital Health Interventions Among Health Care Workers and End Users at the Primary Health Care Level in Chandigarh, North India: Cross-Sectional Study. JMIR Formative Research (2025). https://formative.jmir.org/2025/1/e69824/
- **R5** — NHM, Guidance Note: Extended PMSMA for tracking high-risk pregnancies. https://www.nhm.gov.in/New_Update-2022-23/MH/GUIDELINES-%20MH/Guidance_Note-Extended_PMSMA_for_tracking_HRPs.pdf
- **R6** — NHM, Revised CEmONC Curriculum (2024), Part 1; hypertension and obstetric emergency sections. https://nhm.gov.in/pdf/2024/Revised_CEmONC_Curriculum-2024-Part-1.pdf ; NHM maternal health guidelines index: https://nhm.gov.in/inFocus/index1.php?lang=1&level=3&lid=377&sublinkid=839
- **R7** — BHASHINI Developer Portal, getting started and model catalogue. https://bhashini-developer-portal.bhashini.co.in/docs/get-started ; https://bhashini-developer-portal.bhashini.co.in/docs/get-started/models
- **R8** — BHASHINI ASR documentation and quickstart. https://bhashini-developer-portal.bhashini.co.in/docs/capabilities/speech-to-text ; https://bhashini-developer-portal.bhashini.co.in/docs/developer-guide/asr/quickstart
- **R9** — AI4Bharat, SRUTI: Recognizing Every Voice: Towards Inclusive ASR for Rural Bhojpuri Women (Interspeech 2025). https://github.com/AI4Bharat/Sruti ; dataset: https://huggingface.co/datasets/ai4bharat/Rural_Women_Bhojpuri
- **R10** — National Resource Center for EHR Standards, FHIR Implementation Guide for ABDM (release v6.5.0; verify current production release before integration). https://nrces.in/ndhm/fhir/r4/
- **R11** — WHO, Recommendations on Digital Interventions for Health System Strengthening (2019). https://www.who.int/publications/i/item/9789241550505
- **R12** — MeitY, Digital Personal Data Protection Rules, 2025; verify phased commencement and subsequent notices with legal counsel. https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025-2

---

## 21. Copy-paste starter prompt for Codex

```text
Build ASHA Saathi using the attached ASHA_Saathi_Codex_Build_Spec.md as the source of truth.

Start by inspecting the repository. If empty, initialize the pnpm TypeScript monorepo in section 10. Create AGENTS.md, README, shared domain schemas, parser, demo risk engine and a task checklist. Then implement Milestones 0 and 1 in section 16 as a runnable vertical slice, not just a plan.

Use React Native/Expo Android, Next.js dashboard, Fastify API, PostgreSQL, SQLite local repository and shared TypeScript contracts. Pin compatible versions. Use only synthetic records and visibly label demo mode. The first run must not need an ASR API key. Implement an explicitly labelled fixture ASR adapter, manual/guided entry, actual recording/TTS when supported, and a configurable provider interface for later live BHASHINI/on-device ASR.

Prioritize the golden path: selected patient -> voice/transcript -> extracted fields -> correction/readback -> explicit confirmation -> atomic local save + deterministic demo screening -> durable sync outbox -> idempotent backend -> ANM inbox -> acknowledgment/referral action -> follow-up task -> ASHA daily plan.

Follow sections 8, 12 and 13 for safety. Do not diagnose pre-eclampsia, do not invent missing fields, do not claim an alert was delivered while offline, and do not implement production RCH access. Never use an LLM for clinical decisions. Offline ASR is a separate feasibility task, not an assumed feature. Do not enable real-data deployment.

Add the unit, integration, and E2E tests in section 14, including critical BP boundaries, negation, identity ambiguity, confirmation invalidation, crash/retry/idempotency, server-side role enforcement and no silent overwrite. Run available checks, fix failures, and document any tests that require an emulator/device or external service.

Make sensible implementation choices without waiting for routine clarification; record assumptions in README. Stop before real clinical deployment, live government integration or unapproved provider processing. At the end report files created, setup/run/test commands, working features, unresolved blockers and the next recommended milestone. Do not claim completion of anything you did not run or verify.
```
