<p align="center">
  <img src="app/public/favicon.svg" width="88" height="88" alt="ASHA Saathi logo">
</p>
<h1 align="center">ASHA Saathi</h1>
<p align="center"><b>Speak the home visit. Saathi fills the register.</b><br>
<span lang="hi">बोलिए, साथी रजिस्टर भरेगा और पढ़कर सुनाएगा।</span></p>

<p align="center">
  <a href="https://ashasaathi.architgupta.tech"><b>Live demo</b></a> ·
  <a href="https://github.com/testing-archit/WisprXScaler-Hackathon/releases/tag/round-2"><b>Download deck and videos</b></a> ·
  <a href="submissions/round2/ASHA-Saathi-pitch.pdf"><b>Pitch deck</b></a>
</p>

<p align="center"><a href="https://ashasaathi.architgupta.tech"><img src="app/public/og-image.jpg" width="820" alt="ASHA Saathi: Speak the home visit. Saathi fills the register. Shown beside the Hindi home screen."></a></p>

<p align="center">
  <b>Built with</b><br><br>
  <a href="https://www.sarvam.ai"><img src="submissions/round2/deck/sarvam-wordmark-black.svg" height="22" alt="Sarvam AI"></a>
  &nbsp;&nbsp;
  <img src="https://img.shields.io/badge/Google_Gemini_API-3.8_Flash_·_3.8_Live-3b3b3b" alt="Google Gemini API">
  <img src="https://img.shields.io/badge/whisper.cpp-offline-3b3b3b" alt="whisper.cpp">
  <img src="https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <img src="https://img.shields.io/badge/Docker_Compose-ready-2496ED?logo=docker&logoColor=white" alt="Docker Compose">
  <img src="https://img.shields.io/badge/PWA-offline--first-c2306a" alt="Offline-first PWA">
</p>

<p align="center"><sub>Scaler × Wispr Flow · India Runs on Voice · Healthcare access · Archit &amp; Vedant · Sarvam wordmark used under Sarvam's brand guidelines; Google products named in plain text per Google's API brand guidance; no partnership implied.</sub></p>


An ASHA can speak a maternal or newborn home visit, hear each extracted field, correct one measurement and confirm the record. An ANM can open the same visit in a different language, hear the original recording when available, review the rule that flagged it, acknowledge it, track a referral and assign a follow-up back to the ASHA. The practice register starts with five fictional ASHAs and 30 households across Bihar, Maharashtra, Tamil Nadu, West Bengal and Odisha. Three seeded visits are flagged, including one urgent case.

[![CI](https://github.com/testing-archit/WisprXScaler-Hackathon/actions/workflows/ci.yml/badge.svg)](https://github.com/testing-archit/WisprXScaler-Hackathon/actions/workflows/ci.yml)

| | |
| --- | --- |
| **Live demo** | https://ashasaathi.architgupta.tech (fictional practice register; allow the microphone when asked) |
| **Demo video** | [English, 2:59](submissions/round2/video/renders/ASHA-Saathi-demo-en-live.mp4) · [Hinglish, 2:57](submissions/round2/video/renders/ASHA-Saathi-demo-hinglish-live.mp4) |
| **Pitch deck** | [ASHA-Saathi-pitch.pdf](submissions/round2/ASHA-Saathi-pitch.pdf) (14 slides; HTML source in [submissions/round2/deck](submissions/round2/deck/)) |
| **Downloads** | [Round 2 release](https://github.com/testing-archit/WisprXScaler-Hackathon/releases/tag/round-2): deck and high-quality demo videos |
| **Run it** | `docker compose up`, then open http://localhost:3000. No keys needed. |
| **Models** | Sarvam Saaras v4 (speech-to-text) · Sarvam Bulbul v3 (readback) · Gemini 3.8 Flash (field suggestions) · Gemini 3.8 Live (Talk to Saathi) · whisper.cpp (offline fallback) |

## Start the app

From the repository root, with Docker Compose 2.24 or newer installed, run

```sh
docker compose up
```

Open **http://localhost:3000**. The welcome screen offers **Open the ASHA register** (Hindi), **Open the ANM review** (English), one-tap language chips, **Detect my language by voice**, and the full list of 30 languages and dialects. In the register, select **Start recording** or **Try a sample**. **Sign out** in the sidebar (top bar on phones) returns to the welcome screen. No account or API keys are required. The default image has no speech packages to install or source code to compile. Docker needs internet on the first pull of the Node base image. For a native start, use Node 24 and run `node app/server.mjs`.

Compose also starts an internal whisper.cpp service using the supplied Linux ARM64/x86-64 executable. First use downloads and verifies the pinned 190 MB model into a separate named volume. Later local transcription uses the cached weights.

## Five-minute key-free demo

1. Choose **English (India)** or **हिन्दी**, then **Try a sample → Use a practice transcript**. The Sunita Devi fixture includes seven months, BP 140/90, foot swelling and missed iron tablets. Pick the correct Sunita by village.
2. Review the measurements and confirm. For an offline run, load the app once, switch the browser offline, confirm, then reload. Open the saved visit to see its screening and delivery state. Reconnect to deliver the same visit ID.
3. Open **Supervisor**, choose a display language, and open the Sunita entry. Acknowledge it with **Mark reviewed**. Enter a next action and today's date and choose **Assign to ASHA**.
4. Open **Follow-ups**. The assigned task links back to the original visit and can be marked complete. The urgent handover list spans both day filters. The scheduling calendar uses Asia/Kolkata.

### Implementation scope

This increment extends the existing browser/SQLite app so the judges can exercise the workflow with one container. The shared demo-v1 evaluator records the confirmed input ID, rule version, triggers and missing fields. The server computes the evaluation independently. Positive symptoms, degree of bleeding and site of swelling can be confirmed in the form. Legacy review flags for Hb and other reported concerns remain visible. An acknowledgement records receipt. A completed follow-up records the assigned work. Neither establishes a clinical outcome.

The ASHA and ANM views are roles in a shared synthetic workspace. Production mode is disabled. The spec's separate Expo client, PostgreSQL service, authenticated catchment permissions, clinical referral timeline and BHASHINI provider are future milestones. Additional workflow labels are in Hindi and English with English fallback.

### Follow-ups by voice

- **ANM assigns by speaking.** On an acknowledged visit, choose **Speak the task** and say the action and when it is due, for example “Kal tak BP dobara check karo” or “Recheck Hb in three days”. The app understands today, tomorrow, the day after, “N din mein” and next week, using the Asia/Kolkata calendar. It asks “By when?” if no date was heard, reads the task back, and assigns it only after a yes (“haan” also works in English).
- **ASHA closes by speaking.** From the home microphone, “Mere kaam batao” reads out her open follow-ups. “Anita ka kaam ho gaya” finds that task, reads it back and closes it after a yes. With no name and several open tasks, it asks whose task. A phrase that also carries measurements or signs is still treated as a visit.
- **Offline closing.** A task closed with no network is saved on the phone, marked “Saved on device”, and sent with its closing time on the next sync. Browser speech recognition needs the network, so offline the app asks her to tap **Mark task complete** instead of answering yes aloud.
- **One severity everywhere.** The screening card takes the higher of its own demo-v1 level and the register rules that drive the 108 screen, so the two never disagree. Stored evaluations record version 1.1.

### Morning briefing

The ASHA home screen opens with **Today’s briefing**: urgent cases awaiting handover, overdue follow-ups, and what is due today. Browsers allow audio only after a tap, so her first tap on the home screen each day reads it aloud, in priority order and naming each woman once. **Hear today’s plan** or “Aaj ka plan batao” replays it. Overdue follow-ups are highlighted in the plan.

### ANM voice queue

**Ask the queue** on the supervisor screen answers aloud and on screen. “Kitne high risk hain” gives the urgent, awaiting-review and flagged-today counts. “Kaun urgent hai” lists urgent cases with village, reasons and ASHA. “Anita dekh liya” opens that woman's most pressing open case, reads it back and records the acknowledgement after a yes, through the same offline queue as the button. A shared name gets a question back.

### Alert the ANM on WhatsApp or SMS

A flagged visit has **Send to ANM**, also reached by saying “Anita ka ANM ko bhejo”. It prepares a message in the ASHA's language with the woman, village, BP, Hb, month, reasons and what to do, reads it aloud, and offers **Open in WhatsApp** and **Open in SMS**. No API or key is involved: the ASHA presses send in WhatsApp or SMS herself. The ANM number is kept on the device and shared with the 108 screen; a 10-digit Indian mobile gains the 91 code.

### RCH entry export

**Export for RCH entry** on the supervisor screen downloads one row per confirmed antenatal visit. Columns follow the order of RCH portal ANC entry: woman, husband, mobile, LMP, EDD, ANC number, ANC date, pregnancy weeks, weight, BP, Hb, IFA, Td, danger signs, high-risk flag with reasons, referral and follow-up. Dates are DD-MM-YYYY. It is a sheet for manual entry, not a portal integration. Check the column order against your state's current RCH template. Demo records have no RCH ID.

### Added on 30 November

- **Ask Saathi.** The ASHA asks a guideline question aloud and hears the answer. Answers come only from a checked set, never from free AI text.
- **Medicine stock by voice.** Spoken stock entries are parsed into a ledger that works out what is left. Low stock shows on the ANM screen. Entries queue offline.
- **Family planning register.** Methods, follow-ups and what each woman needs, entered by voice and shown on her profile. Entries queue offline.
- **Under-five growth register.** Spoken weighing is checked against the WHO weight-for-age standards and drawn on growth charts with reference curves.
- Hindi number words are understood whatever language the app is set to.
- **NCD screening by voice, from checklist to treatment.** Everything is read back and saved only after a yes, works offline, and has demo thresholds to be checked by a clinician.
  - *CBAC checklist.* “Kamla CBAC, umar paintalis, kamar baanve, roz tambaku, kasrat nahi, parivar mein sugar, do hafte se khansi” fills the form. Part A is scored (above 4 means screen first, with male and female waist bands). Part B signs refer: a TB cough asks for a sputum test, and TB in the family asks the ANM to trace the household. Unsaid items stay empty and are named in the readback.
  - *Family members.* “Rekha ke pati Ramesh, 48 saal, jodo” adds an adult to her household for screening, so men and older relatives aged 30 and over get a checklist too.
  - *Results and follow-up.* “Rekha NCD jaanch, BP ek sau pachaas by chhiyanve, sugar do sau das” records a screening (140/90 or sugar 140 means confirm at the PHC, 180/110 means care today). “Rani ka balgam bhej diya” records a sputum sample. “Kamla ne BP ki dawa li” records this month's medicine, and a refill over 30 days old is flagged.
  - *Where it shows.* Each adult gets one next action (care today, TB test, medicine overdue, confirm at PHC, screen at NCD day, CBAC due). It is on the profile and in an NCD register tab with an **Export NCD register** CSV. It is also spoken in the ASHA's morning briefing and the ANM summary. Ask Saathi answers CBAC, BP diet, sugar, tobacco and TB questions from its checked set.
- **ANM daily summary.** **Hear today’s summary** on the supervisor screen, or “Aaj ki report”, reads out urgent cases awaiting review, other flags, today’s flags, overdue and due follow-ups, NCD and TB follow-ups, and which ASHAs are low on stock.

### Talk to Saathi on Gemini Live

With a Gemini key, the home screen shows **Talk to Saathi · Live**: a real-time spoken conversation on Gemini 3.8 Live. The ASHA asks in her language (“Kal kiske ghar jaana hai?”, “Hb kam ho to kya khilayein?”) and Saathi answers aloud, using a short summary of her practice register. She can interrupt at any time, and both sides appear as a transcript. Saathi never diagnoses or saves records, and sends danger signs to 108 and the ANM.

The API key never reaches the browser. `POST /api/live` mints a one-use Gemini token that expires in 15 minutes and is locked to the model and Saathi's instructions; the browser streams 16 kHz microphone audio to Gemini and plays its 24 kHz voice. [Client](app/public/voice/live.mjs) · [Token](app/providers.mjs)

## Try a complete visit

1. Choose Hindi and tap the microphone. Allow microphone access on localhost or HTTPS. Say “Rekha Devi, saatvan mahina, BP ek sau atthais by chaurasi, Hb saade nau.” Check for month **7**, BP **128/84** and Hb **9.5**.
2. After readback, say “Nahi, BP ek sau tees by nabbe.” Listen for **130/90**. Hb stays **9.5**. Say “haan” to confirm. A low Hb adds the case to the review queue.
3. Open **Supervisor** and choose a different language. Open the new case to read its fields, see the reason for review, acknowledge it or create a bilingual referral. The original transcript stays available. **Demo tour** guides a sample through correction, confirmation and supervisor review.
4. To try the emergency screen on a fictional visit, report bleeding. The red card offers a 108 call and can use an ANM phone number entered on the device. Return to the visit to review and confirm. Opening the card does not write to the shared register.

**Try a sample** pairs an authored transcript with a bundled recording where available. Choose **Start recording** to test actual speech recognition. If the microphone or service is unavailable, use **Enter transcript** with typing, phone dictation or Wispr Flow. Recognition can mishear short words and measurements. Unclear fields can be checked and corrected before confirmation.

## What the register covers

- Voice registration includes pregnancy history, last menstrual period, estimated delivery date and pregnancy month. ANC, PNC/newborn and immunisation visits have separate forms. The child’s birth date anchors the vaccination schedule and recorded dose status. JE eligibility varies by district. [National Immunization Schedule](https://www.mohfw.gov.in/sites/default/files/Universal%20Immunization%20Programme.pdf)
- The day planner speaks due visits, previous visits and weekly high-risk counts. The incentive tracker sums confirmed activities at editable **demo rates**. Check the applicable state NHM rates before using an estimate. [Incentive settings](app/public/incentives.config.mjs)
- The supervisor can filter cases, see a worker summary, play a confirmed recording, acknowledge a flag, print/share a referral, record facility handoffs and export an ANC-style CSV. Calling a worker or ANM needs a number configured on the device. Seed data contains no contact numbers.
- The service worker caches the app after its first load. IndexedDB queues registrations, visits, audio, referrals and acknowledgements. Reconnection retries stable record IDs. Offline microphone drafts remain on the device until they can be transcribed and reviewed. Each confirmed visit has one shared register entry.

## Languages and speech

On first use, the microphone captures up to eight seconds and detects the spoken language with the configured speech engine. A match opens the register. All 30 language and dialect choices are also available in the searchable menu. Dialects can be recognized as their parent language; the language control in the register lets you switch. Device readback voice availability is independent of display language selection. The supervisor chooses a separate display language. Confirmed visits keep the original transcript. The supervisor can request a Sarvam translation when the server has a key.

The first screen lists language names in their own scripts and offers spoken previews. ASHA and supervisor choices are independent. Odia uses `od-IN` with Sarvam and `or-IN` with browsers. Browser voice and recognition availability depend on the platform.

| Language or dialect | Sarvam speech recognition | Readback | Bundled demo |
| --- | --- | --- | --- |
| Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Odia, Punjabi, Indian English | Selected language | Bulbul with a key, otherwise device voice or text | Audio and transcript in each language |
| Assamese, Urdu, Nepali, Konkani, Kashmiri, Sindhi, Sanskrit, Santali, Manipuri, Bodo, Maithili, Dogri | Selected language | Device voice or text | Transcript in each language |
| Bhojpuri, Awadhi, Magahi, Chhattisgarhi, Rajasthani/Marwari, Haryanvi | Hindi speech with dialect aliases | Hindi | Hindi sample |
| Tulu | Kannada speech with dialect aliases | Kannada | Kannada sample |

Sarvam Saaras accepts code-mixed speech. The app splits up to three minutes of audio into short WAV requests at low-energy boundaries. With no key, it tries browser recognition, then the bundled offline recogniser, then transcript entry. Browser recognition can require the browser vendor’s online service. Spoken readback uses Bulbul for supported languages, then a matching device voice, then large text. A new language pack supplies its own strings, speech codes, numbers, field words, commands and readback templates. The server discovers these files automatically. [Language packs](app/public/lang/) · [Saaras speech recognition](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) · [Bulbul speech synthesis](https://docs.sarvam.ai/api-reference/text-to-speech/convert) · [Number data attribution](https://github.com/AI4Bharat/indic-numtowords)

### Offline speech and cloud keys

`docker compose up` starts the offline speech service alongside the app. It uses the supplied ARM64 or x86-64 whisper.cpp binary. First use downloads a checksum-verified model of approximately 190 MB. A named Docker volume retains it. Language coverage and recognition quality depend on the model.

Copy `.env.example` to the git-ignored `.env` to enable cloud features. Keys are read server-side. Selecting local speech on the visit setup disables cloud speech and optional Gemini extraction for that visit. Sarvam translation on the supervisor screen requires a connection the first time. Successful translations are cached on that device.

| Variable | Purpose |
| --- | --- |
| `SARVAM_API_KEY` | Optional speech recognition, supported readback voices and transcript translation |
| `GEMINI_API_KEY` | Optional suggestions for missing measurements, and Talk to Saathi on Gemini Live. Each accepted number must match a measurement-specific span in the transcript. |
| `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL` | Speech models, default `saaras:v4` and `bulbul:v3`. The ASHA's chosen language is sent with each recording; only the welcome screen uses detection. |
| `GEMINI_MODEL`, `GEMINI_THINKING` | Field-suggestion model and thinking level, default `gemini-3.8-flash` and `low` (about 3 s per visit) |
| `GEMINI_LIVE_MODEL` | Talk to Saathi model, default `gemini-3.8-live` |
| `PUBLISHED_HOST`, `PUBLISHED_PORT` | Docker host interface and external port. Compose defaults to all interfaces on port 3000. The example binds to loopback. |
| `PORT`, `DATA_DIR` | Native HTTP port and writable SQLite/audio directory. Docker uses port 3000 and a named volume at `/app/data`. |
| `OFFLINE_SPEECH_URL` | Internal Whisper service address, default `http://offline-speech:3100` |
| `WHISPER_MODEL` | Optional path to a model already available inside the Whisper container |

To regenerate the supported sample audio with your own Sarvam key, run `node --env-file=.env app/scripts/make-samples.mjs`.

## Architecture

```text
Microphone / keyboard / authored sample
  → browser ES modules and language-pack parser
  → editable draft, deterministic flags, field readback and corrections
  → ASHA confirms → IndexedDB outbox → Node 24 HTTP API → SQLite and confirmed audio
                                                        → supervisor and referral updates

Optional server adapters → Sarvam (speech/translation), Gemini (quoted measurements)
Optional internal service → whisper.cpp with cached model
Service worker → cached screens, language packs and sample assets
```

The editable rules evaluate reported observations for human review. AI never sets severity. The rules, registration estimates and translations need clinical and native-speaker validation before field use. Thresholds are drawn from maternal and newborn guidance. A qualified worker must verify observations and local escalation protocols. The demo has a shared register link, fictional people and no patient analytics. Production would require authenticated roles, consent and retention controls. The CSV has no official RCH portal integration. [Rules](app/public/rules.config.mjs) · [NHM antenatal guidance](https://nhm.gov.in/images/pdf/programmes/maternal-health/guidelines/sba_guidelines_for_skilled_attendance_at_birth.pdf) · [WHO young-infant guidance](https://www.who.int/publications/i/item/9789241516365)

## Verification

Run the test suite with Node 24 from the repository root.

```sh
node --test app/test/*.mjs
```

**2,555 tests passed.** Coverage includes native and Roman number variants, mixed-language visits, extraction for all sample languages, rule boundaries, corrections, registration, dose dates, storage validation, API isolation, retry idempotence and persistence.

To reproduce the no-key build check from a local checkout, use a fresh target directory and unused port.

```sh
git clone --no-local . /tmp/asha-saathi-judge
cd /tmp/asha-saathi-judge
test ! -f .env
export PUBLISHED_HOST=127.0.0.1 PUBLISHED_PORT=39752 COMPOSE_PROJECT_NAME=asha-saathi-judge
docker compose build --no-cache
docker compose up -d
curl --fail --retry 10 --retry-all-errors --retry-delay 1 http://127.0.0.1:39752/health
```

Open **http://127.0.0.1:39752**, select Hindi and wait for the home microphone. On the development Mac with Docker Desktop and the Node base image already present, the clean build, startup and browser check took about six seconds. An uncached base-image pull adds network-dependent time.

Chrome recognition was exercised with prerecorded Hindi, Tamil and Bengali audio delivered through the microphone input. Each produced BP 128/84, Hb 9.5 and pregnancy month 7. One alternate Tamil pronunciation was heard as “five” and BP correctly stayed empty. The repeatable correction test injected recognition events and verified that only BP changed. Checks at 360×640 and 412×915 found 18 px base text, 48 px or larger home button targets and no horizontal overflow. An offline reload and confirmed visit synced exactly once after reconnecting. A separate live Sarvam check transcribed a three-minute fictional WAV and translated a Hindi phrase to Bengali. These checks used recorded or simulated speech and have yet to be repeated with ASHAs in the field.

The server uses Node's built-in HTTP and SQLite modules. The client is a service-worker-backed web app with IndexedDB and an AudioWorklet microphone recorder. The optional provider adapters are in `app/providers.mjs`. The [pitch deck](submissions/round2/ASHA-Saathi-pitch.pdf) and the three-minute demo film, in [English, with Talk to Saathi on Gemini Live](submissions/round2/video/renders/ASHA-Saathi-demo-en-live.mp4) and [Hinglish](submissions/round2/video/renders/ASHA-Saathi-demo-hinglish-live.mp4), are included.

With Google Chrome installed and the Compose app running, run the browser acceptance check:

```sh
cd e2e
npm ci
npm test
```

The test creates a temporary browser context, confirms the practice case offline, reloads the register, reconnects, then acknowledges, assigns and completes a follow-up. `npm test` also runs four more checks that replace the microphone with scripted speech: `voice-tasks.cjs` (spoken task assignment, RCH sheet, spoken task list, offline closing), `briefing.cjs` (first-tap and spoken briefing, once a day), `anm-voice.cjs` (queue counts, urgent list, acknowledgement by name) and `anm-alert.cjs` (alert by tap and voice, WhatsApp and SMS links). Real microphone accuracy and device voices require a separate device test.

To exercise spoken onboarding with real model inference and a prerecorded Hindi microphone input, run `node language.cjs` from `e2e/` while Compose is running. This also checks the permission-denied path and manual Konkani selection.

## Deployment and CI/CD

Every push to `main` runs [CI](.github/workflows/ci.yml): the unit tests, then `docker compose build` and a key-free `docker compose up` with a health check. The live server (Docker Compose behind Caddy with automatic HTTPS, GCP Mumbai) checks GitHub every two minutes and deploys a new commit only after its CI checks pass, then rolls back if the health check fails. Each speech request logs the engine, language, audio length and latency, never the transcript.
