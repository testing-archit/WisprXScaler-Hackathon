# ASHA Saathi

An ASHA can speak a maternal or newborn home visit, hear each extracted field, correct one measurement and confirm the record. An ANM can open the same visit in a different language, hear the original recording when available, review the rule that flagged it and track a referral. The practice register starts with five fictional ASHAs and 30 households across Bihar, Maharashtra, Tamil Nadu, West Bengal and Odisha. Three seeded visits are flagged, including one urgent case.

## Start the app

From the repository root, with Docker Compose 2.24 or newer installed, run

```sh
docker compose up
```

Open **http://localhost:3000**, choose your language and select **Try a sample** or **Start recording**. No account or API keys are required. The default image has no speech packages to install, source code to compile or model to download. Docker needs internet on the first pull of the Node base image. For a native start, use Node 24 and run `node app/server.mjs`.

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

The first screen lists language names in their own scripts and offers spoken previews. ASHA and supervisor choices are independent. Odia uses `od-IN` with Sarvam and `or-IN` with browsers. Browser voice and recognition availability depend on the platform.

| Language or dialect | Sarvam speech recognition | Readback | Bundled demo |
| --- | --- | --- | --- |
| Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Odia, Punjabi, Indian English | Selected language | Bulbul with a key, otherwise device voice or text | Audio and transcript in each language |
| Assamese, Urdu, Nepali, Konkani, Kashmiri, Sindhi, Sanskrit, Santali, Manipuri, Bodo, Maithili, Dogri | Selected language | Device voice or text | Transcript in each language |
| Bhojpuri, Awadhi, Magahi, Chhattisgarhi, Rajasthani/Marwari, Haryanvi | Hindi speech with dialect aliases | Hindi | Hindi sample |
| Tulu | Kannada speech with dialect aliases | Kannada | Kannada sample |

Sarvam Saaras accepts code-mixed speech. The app splits up to three minutes of audio into short WAV requests at low-energy boundaries. With no key, it tries browser recognition, then the optional offline recogniser, then transcript entry. Browser recognition can require the browser vendor’s online service. Spoken readback uses Bulbul for supported languages, then a matching device voice, then large text. A new language pack supplies its own strings, speech codes, numbers, field words, commands and readback templates. The server discovers these files automatically. [Language packs](app/public/lang/) · [Saaras speech recognition](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) · [Bulbul speech synthesis](https://docs.sarvam.ai/api-reference/text-to-speech/convert) · [Number data attribution](https://github.com/AI4Bharat/indic-numtowords)

### Optional services

```sh
docker compose --profile offline-speech up
```

The optional service uses the supplied ARM64 or x86-64 whisper.cpp binary. First use downloads a checksum-verified model of approximately 190 MB. A named Docker volume retains it. Language coverage and recognition quality depend on the model.

Copy `.env.example` to the git-ignored `.env` to enable cloud features. Keys are read server-side. Selecting local speech on the visit setup disables cloud speech and optional Gemini extraction for that visit. Sarvam translation on the supervisor screen requires a connection the first time. Successful translations are cached on that device.

| Variable | Purpose |
| --- | --- |
| `SARVAM_API_KEY` | Optional speech recognition, supported readback voices and transcript translation |
| `GEMINI_API_KEY` | Optional suggestions for missing measurements. Each accepted number must match a measurement-specific span in the transcript. |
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

**2,482 tests passed.** Coverage includes native and Roman number variants, mixed-language visits, extraction for all sample languages, rule boundaries, corrections, registration, dose dates, storage validation, API isolation, retry idempotence and persistence.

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
