# ASHA Saathi

A multilingual voice register for antenatal home visits. An ASHA speaks a visit, hears the extracted fields, makes corrections and confirms. The supervising ANM can then review flagged measurements and acknowledge them. The demo starts with 15 fictional visit histories, three workers and two flagged visits.

## Run the prototype

With Docker Compose v2 or newer, run the following from the repository root.

```sh
docker compose up
```

Open **http://localhost:3000**. Select **Speak to start** and speak a short sentence, or open **Browse languages** to search by English or native name. No .env file or API credentials are required. Compose starts a Node 24 image with the static app and SQLite. The default image installs no speech packages. Microphone access requires localhost or HTTPS. Browser recognition may use the browser vendor's network service. If unavailable, enter a transcript or use the keyboard microphone. A named volume keeps confirmed visits through restarts.

Compose also starts an internal whisper.cpp service using the supplied Linux ARM64/x86-64 executable. First use downloads and verifies the pinned 190 MB model into a separate named volume. Later local transcription uses the cached weights.

## Five-minute key-free demo

1. Choose **English (India)** or **हिन्दी**, then **Try a sample → Use a practice transcript**. The Sunita Devi fixture includes seven months, BP 140/90, foot swelling and missed iron tablets. Pick the correct Sunita by village.
2. Review the measurements and confirm. For an offline run, load the app once, switch the browser offline, confirm, then reload. Open the saved visit to see its screening and delivery state. Reconnect to deliver the same visit ID.
3. Open **Supervisor**, choose a display language, and open the Sunita entry. Acknowledge it with **Mark reviewed**. Enter a next action and today's date and choose **Assign to ASHA**.
4. Open **Follow-ups**. The assigned task links back to the original visit and can be marked complete. The urgent handover list spans both day filters. The scheduling calendar uses Asia/Kolkata.

### Implementation scope

This increment extends the existing browser/SQLite app so the judges can exercise the workflow with one container. The shared demo-v1 evaluator records the confirmed input ID, rule version, triggers and missing fields. The server computes the evaluation independently. Positive symptoms, degree of bleeding and site of swelling can be confirmed in the form. Legacy review flags for Hb and other reported concerns remain visible. An acknowledgement records receipt. A completed follow-up records the assigned work. Neither establishes a clinical outcome.

The ASHA and ANM views are roles in a shared synthetic workspace. Production mode is disabled. The spec's separate Expo client, PostgreSQL service, authenticated catchment permissions, clinical referral timeline and BHASHINI provider are future milestones. Additional workflow labels are in Hindi and English with English fallback.

## Try one visit

1. Select **Start recording**, choose your spoken language, and allow microphone access. Speak a name from the practice register such as Rekha Devi. For example, “Rekha Devi, seven months, blood pressure one hundred forty over ninety, swelling in her feet, not taking iron tablets.”
2. Pause for two seconds or finish the recording. Compare the transcript with the editable fields. After a microphone visit, the app reads back the draft and listens for a confirmation or a correction. Say “No, BP one hundred fifty over ninety” to change BP. Say “confirm” or “हाँ” to save. The form also supports manual corrections and a confirmation button.
3. Open **Supervisor** and select the new Rekha visit to see the reason and values. Mark it reviewed. Use **Pair a device** to open the same fictional register on a second browser. Both browsers need access to the same server. A localhost link works across browsers on the same computer. Separate devices need a reachable deployment, with HTTPS for microphones.
4. **Try a sample** always offers a labelled practice transcript. English and Hindi additionally offer prerecorded audio when server speech is available. **Enter transcript** accepts system dictation, Wispr Flow or typing.

Ask “कल किसके घर जाना है?” or “Tomorrow’s visits” for the follow-up list, or “Last visit for Rekha” for her latest entry. Follow-ups come from recorded return dates. The register supports search and CSV export.

## Languages and dialects

On first use, the microphone captures up to eight seconds and detects the spoken language with the configured speech engine. A match opens the register. All 30 language and dialect choices are also available in the searchable menu. Dialects can be recognized as their parent language; the language control in the register lets you switch. Device readback voice availability is independent of display language selection. The supervisor chooses a separate display language. Confirmed visits keep the original transcript. The supervisor can request a Sarvam translation when the server has a key.

| Language packs | Sarvam speech recognition | Sarvam readback |
| --- | --- | --- |
| Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Odia, Punjabi, Indian English | Native language | Native language |
| Assamese, Urdu, Nepali, Konkani, Kashmiri, Sindhi, Sanskrit, Santali, Manipuri, Bodo, Maithili, Dogri | Native language | Device voice when installed |
| Bhojpuri, Awadhi, Magahi, Chhattisgarhi, Rajasthani/Marwari, Haryanvi | Hindi with a dialect lexicon | Hindi |
| Tulu | Kannada with a dialect lexicon | Kannada |

Each file in `app/public/lang/` supplies UI text, speech codes, number phrases, symptom and command aliases, and readback templates. The server discovers packs automatically. Odia uses `od-IN` with Sarvam and `or-IN` with browsers. Dialect coverage is limited to the listed aliases. Translations and Roman spellings are prototype data and await native-speaker review. Native number tables include licensed [AI4Bharat data](https://github.com/AI4Bharat/indic-numtowords). Provider capabilities follow the [Saaras](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) and [Bulbul](https://docs.sarvam.ai/api-reference/text-to-speech/convert) references.

## Offline behaviour

Load the app online once to cache the shell, then go offline. Confirmed visits enter a persistent IndexedDB outbox. Raw recordings captured offline are retained and transcribed on reconnection. Open **Saved recordings** to check a recovered transcript. Confirmation is required before it enters the shared register. Delivery retries reuse visit IDs so a retry cannot add a duplicate entry. The SQLite database stores confirmed fields and review status. Raw audio used for local inference is removed from the server after transcription.

## Speech and field extraction

| Capability | With no keys | Optional cloud service |
| --- | --- | --- |
| Microphone transcription | Browser speech recognition, local Whisper, or transcript entry | Sarvam Saaras v4. Up to three minutes of PCM audio is split at low-energy boundaries below 30 seconds. |
| Spoken readback | Matching browser voice or large-text readback | Sarvam Bulbul v3, with device fallback |
| Structured fields | Local parser for registered names, Hindi and English numbers, BP, month, Hb, age, weight, signs, history, iron intake and a next-visit instruction | **Check missed fields with Gemini** requests explicit measurement spans. Each suggested number is parsed from a matching transcript quote. The worker chooses whether to apply suggestions to empty fields. |
| ANM handoff | SQLite and deterministic review rules | Uses the same local rules in either mode. |

To enable either provider, copy `.env.example` to `.env`, set `SARVAM_API_KEY` or `GEMINI_API_KEY`, and run `docker compose up -d`. Compose passes the keys to the server at runtime. Selecting the bundled engine keeps speech processing on the app server. Gemini is a separate, user-triggered action. Keep credentials outside version control and images. No patient analytics are configured.

## Scope and clinical review

This is a practice register for fictional visits. Both role views share the same demo workspace, and a pairing link grants access to it. The CSV is a prototype export. Clinical use requires authenticated roles, a retention policy, validation with ASHA and ANM users, and an approved reporting format.

The rules request human review of reported observations, including an elevated BP component, low Hb, selected danger signs or relevant history. Rules and editable thresholds live in `app/public/register.mjs`. Recognition can miss words, names and numbers. Verify every field. The prototype makes no diagnosis or treatment recommendation. The field examples draw on [National Health Mission antenatal guidance](https://nhm.gov.in/images/pdf/programmes/maternal-health/guidelines/sba_guidelines_for_skilled_attendance_at_birth.pdf) and [PMSMA high-risk categories](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2040949).

## Verification

Run the parser, threshold, validation, storage isolation, idempotence and restart tests with Node 24 or newer:

```sh
node --test app/test/*.mjs
```

The server uses Node's built-in HTTP and SQLite modules. The client is a service-worker-backed web app with IndexedDB and an AudioWorklet microphone recorder. The optional provider adapters are in `app/providers.mjs`. The [pitch deck](submissions/round2/ASHA-Saathi-pitch.pdf) and [recorded demo](submissions/round2/ASHA-Saathi-demo.mp4) are included.

With Google Chrome installed and the Compose app running, run the browser acceptance check:

```sh
cd e2e
npm ci
npm test
```

The test creates a temporary browser context, confirms the practice case offline, reloads the register, reconnects, then acknowledges, assigns and completes a follow-up. Real microphone accuracy and device voices require a separate device test.

To exercise spoken onboarding with real model inference and a prerecorded Hindi microphone input, run `node language.cjs` from `e2e/` while Compose is running. This also checks the permission-denied path and manual Konkani selection.
