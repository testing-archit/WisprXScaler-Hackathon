# ASHA Saathi

A multilingual voice register for antenatal home visits. An ASHA speaks a visit, hears the extracted fields, makes corrections and confirms. The supervising ANM can then review flagged measurements and acknowledge them. The demo starts with 15 fictional households, three workers and two flagged visits.

## Run the prototype

With Docker Compose 2.24 or newer, run the following from the repository root.

```sh
docker compose up
```

Open **http://localhost:3000**. The first build fetches the Node base image and Debian runtime packages. The repository supplies precompiled Linux x86-64 and ARM64 speech executables. The main screen starts independently of the speech model. The first use of local transcription downloads the pinned, checksum-verified 190 MB multilingual model into the persistent register volume. Later visits reuse it. Sarvam can transcribe short visits without this download. Port 3000 shows the worker's register. No account, API key or environment file is required. Browser microphone capture requires localhost or HTTPS. A named Docker volume holds the SQLite register through restarts.

## Try one visit

1. Select **Start recording**, choose your spoken language, and allow microphone access. Speak a name from the practice register such as Rekha Devi. For example, “Rekha Devi, seven months, blood pressure one hundred forty over ninety, swelling in her feet, not taking iron tablets.”
2. Pause for two seconds or finish the recording. Compare the transcript with the editable fields. After a microphone visit, the app reads back the draft and listens for a confirmation or a correction. Say “No, BP one hundred fifty over ninety” to change BP. Say “confirm” or “हाँ” to save. The form also supports manual corrections and a confirmation button.
3. Open **Supervisor** and select the new Rekha visit to see the reason and values. Mark it reviewed. Use **Pair a device** to open the same fictional register on a second browser. Both browsers need access to the same server. A localhost link works across browsers on the same computer. Separate devices need a reachable deployment, with HTTPS for microphones.
4. **Try a sample** plays a prerecorded fictional voice and sends the actual audio through the selected speech engine. **Enter transcript** accepts system dictation, Wispr Flow or typing.

Ask “कल किसके घर जाना है?” or “Tomorrow’s visits” for the follow-up list, or “Last visit for Rekha” for her latest entry. Follow-ups come from recorded return dates. The register supports search and CSV export.

## Languages and dialects

On first use, tap a language name or use the microphone to say its name. Each speaker button previews the name. The supervisor chooses a separate display language. Confirmed visits keep the original transcript. The supervisor can request a Sarvam translation when the server has a key.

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
| Microphone transcription | Precompiled whisper.cpp with on-demand multilingual Small Q5_1 weights, up to three minutes per recording | Sarvam Saaras v4 for clips under 30 seconds. Longer clips and failed cloud calls use Whisper. |
| Spoken readback | Bundled eSpeak NG on the server, device speech synthesis when disconnected and supported | Sarvam Bulbul v3, with a bundled voice on failure |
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
