# ScalerxWispr: India Runs on Voice hackathon (Scaler × Wispr Flow)

Personal project. Team: Archit and Vedant. Last updated 26 Nov 2026.
Older background: `HACKATHON_NOTES.md` (rules, rubric, prizes) and `WINNING_IDEAS.md` (the 5 ranked ideas, from 20 Nov).

## Decision
**Building ASHA Saathi** (voice-first health records for ASHA workers). Backup: **Padhai Meter**, if the Round 2 problem statement is about education or we can reach real teachers.
This replaced the 20 Nov pick (Padhai Meter) after the masterclass. Why:
- Proven workaround: paper registers, then the same data typed into an app again.
- Very frequent: several home visits a day, every day, by about 10 lakh ASHA workers.
- Why voice: busy hands, dialect, little typing. The spoken readback builds trust.
- The demo holds up: adult speech and testable number parsing. Padhai Meter relies on children's speech recognition, the part most likely to break live.
- Distribution: one PHC or block adopts it, and every ASHA under it gets it.
- Next step: talk to 3–5 real ASHA or ANM workers before 30 Nov. Use their quotes and numbers in place of our estimates.

Shared engine, so we can swap the problem statement: speech recognition → Indian number parsing ("ek sau chalis by nabbe" = 140/90) → structured fields → spoken readback and confirm → deterministic rules → offline sync.

## Dates (as shown on the site on 26 Nov)
- Activity 1 (Idea) due 27 Nov. Activities 2 (Prompt) and 3 (Impact) due 29 Nov.
- Round 2: opens 27 Nov, closes 30 Nov (Monday, end of day). The same problem statement for everyone, released at the start.
- Results 3 Dec. Finale 13 Dec at Scaler's campus, Electronic City, Bengaluru.
- Round 2 scoring: voice-first 30%, India relevance 25%, working product 25%, originality 20%. The build is 90% of the final score and Round 1 is 10%.
- Submit: a 3-minute screen recording, the GitHub repo, and a note on how we used Wispr Flow.

## Form limits (from the submission pages)
- Activity 1, Idea: 50–500 words. Headings: The problem / Who has it, where and how often / The voice-first product / Why voice comes first.
- Activity 2, Prompt: 80–800 words. Headings: Your users and their languages / The voice flow, step by step / What the product says or shows back / Noise, accents, mixed languages and misheard input. It must be detailed enough that "two builders would produce nearly the same prototype".
- Activity 3, Impact: 50–500 words. Headings: Who benefits, and roughly how many / What changes compared with today / How you'd know it worked / The main risk.
- The site suggests dictating each answer with Wispr Flow. Do it, because it gives us material for the "how we used Wispr Flow" note.

## Masterclass, 25 Nov: "Build Your Hackathon Prototype LIVE", Rahul Mathur (VC, ex-founder)
Video: https://www.youtube.com/live/zcuAyQ0ZbEg (2h03m; the talk runs from about 10:45 to 2:02:00). Full timestamped transcript (Deepgram nova-3): `masterclass/masterclass-transcript.txt`. One-page summary: `masterclass/onepager.html`, rendered as `masterclass-onepager.png`.

**How a VC judges an idea**
- One core insight earned from real users, not a "McKinsey says…" statistic. He said about half of pitches fail here.
- Proven → Better → New (Mark Pincus): start from the workaround people already use, make it easier, then lead them to something new.
- Marty Cagan's four risks: value, usability, feasibility, viability. AI made feasibility cheap, so prove value and usability by watching users in person.
- Think about distribution from day one: the first 10 users, ideally "super spreaders".
- A moat is dug every day. Early on it's the team's obsession plus how fast it ships.

**Wispr Flow's four questions:** problem and user / frequency and scale / why now, why voice (not just "AI got cheaper") / alternatives (today's workaround). Voice as input captures more of what people mean; voice as output builds trust.

**His live build, "Blindspot":** a voice coach for junior VCs. A call transcript goes in and spoken feedback comes out, with cited mental models taken from a Notion knowledge base. He dictated the spec with Wispr Flow in about 8 minutes, then Codex built it and deployed it to Railway in about 8 minutes. The preloaded demo worked. The live demo failed on earphone audio, a missing Chrome mic permission, and a 2-minute recording limit that Codex had hard-coded in the backend.

**Practical tips**
- Indian speech-to-text and text-to-speech: Sarvam (free credits, handles code-switching, has a Bobiz integration for phone numbers). OpenRouter for free models. Emergent for building with free credits.
- A good voice product trades off voice quality, latency and cost. Focus on the use case, not a polished voice.
- Guardrails for coding agents: tell the agent it's a demo and not to push to prod without asking. Cap usage-billed API spend. Check dev tools for leaked keys. Have a second model look for the holes.
- **Test the demo exactly as we'll record it** (same mic, browser permissions, recording length). Keep a backup recording.

---

## Activity 1: Idea (final text, 485 words; also in `submissions/activity1-idea.txt`)

The problem: India's maternal health records depend on about 10 lakh ASHA workers, and almost all of it starts as handwriting. After each home visit, an ASHA writes the details into several paper registers, then the same data is copied again into government systems like the RCH portal. Her incentive payments depend on these records, so she cannot skip the paperwork, but she also cannot do it well. Entries get delayed, mistyped or lost, and the most important thing gets missed: nobody connects the dots. A woman in her seventh month with BP 140/90 and swollen feet has two warning signs of pre-eclampsia, but on paper they are just two lines no doctor will read this week.

Who has it, where and how often: ASHA workers in villages and small towns across every state, each covering roughly 1,000 people. She does several home visits a day, so this is a daily, repeated pain. Many have limited schooling, find typing hard, and work in Hindi, Bhojpuri, Marathi, Odia and many other languages. The real cost falls on rural mothers and newborns, whose risks are noticed late.

The voice-first product: ASHA Saathi turns a spoken visit into a checked, structured health record.
1. Standing outside the house, the ASHA speaks the way she already reports to her ANM: "Sunita Devi, saatvan mahina, BP ek sau chalis by nabbe, pairon mein soojan, iron ki goli nahi le rahi."
2. ASHA Saathi understands code-mixed speech and spoken Indian numbers ("ek sau chalis by nabbe" becomes 140/90) and fills the register fields: name, month of pregnancy, BP, symptoms, iron tablets.
3. It reads the entry back in her language: "BP 140 by 90. Yeh zyada hai. Sahi hai?" She says "haan" or corrects it by speaking. Nothing is saved until she confirms.
4. Clear rules based on the government's high-risk pregnancy criteria, not AI guesswork, mark Sunita as high-risk and alert the ANM and PHC doctor the same day.
5. In the evening she asks, "Kal kiske ghar jaana hai?" (whose house tomorrow?) and hears a priority list, high-risk women first.
It works offline and syncs when the network returns, since village networks are patchy.
Before: about 15 minutes of writing and copying per visit, with risks found days later. After: about 30 seconds of speaking, with risks flagged the same day.

Why voice comes first: Voice is not added on top here; it is how this job already happens. ASHAs already tell their ANM about visits out loud, so ASHA Saathi records what she would say anyway. Her hands and attention belong to the family, not a phone keyboard. Speech handles her dialect and numbers the way people actually say them, which no form can. And the spoken readback is the safety net: hearing "BP 140 by 90, sahi hai?" catches mistakes before they reach a medical record. Take voice away and you are back to the paper register.


## Activity 2: Prompt (final text, 777 words; also in `submissions/activity2-prompt.txt`)

Build "ASHA Saathi", a voice-first mobile web app (installable PWA) where an ASHA health worker records a pregnancy home visit by speaking, hears it read back, confirms it, and high-risk cases reach her supervisor the same day. Every screen works by voice; typing is never required.

Your users and their languages:
1. ASHA worker (main user): village woman, 25 to 45, cheap Android phone, limited schooling, uncomfortable typing. Speaks Hindi, Bhojpuri, Marathi or Odia, with regional accents, mixed with English words like "BP", "sugar", "injection". Build Hindi first; language is a setting.
2. ANM or PHC doctor (supervisor): sees a desktop dashboard of high-risk cases in her area.

The voice flow, step by step:
1. ASHA opens the app. A big mic button fills the bottom third of the screen. App says: "Namaste Sunita ji. Kiske ghar se aa rahi hain?"
2. She holds the mic and speaks the whole visit in one go: "Rekha Devi, saatvan mahina, BP ek sau chalis by nabbe, pairon mein soojan, iron ki goli nahi le rahi."
3. Speech-to-text (Sarvam Saarika, Deepgram as fallback) shows a live transcript. An LLM with a strict JSON schema fills a visit card: patient name, month of pregnancy, BP (systolic/diastolic), haemoglobin, weight, symptoms (list), iron tablets taken (yes/no), next visit date. Fields not clearly said stay empty, never guessed.
4. A parser converts spoken Indian numbers to digits before extraction: "ek sau chalis" = 140, "nabbe" = 90, "saade nau" = 9.5, "dedh" = 1.5, "140 by 90" = 140/90. Include unit tests for 30 such phrases.
5. App reads the card back (step-by-step lines below). She says "haan" to save, or corrects by speaking: "nahi, BP ek sau tees by nabbe". Only that field changes and is read back again. Nothing saves without her confirmation.
6. A rules engine in plain code, not the LLM, checks high-risk criteria from one editable config file: BP 140/90 or higher; haemoglobin below 7 (below 11 is a warning); swelling with high BP; bleeding, severe headache, blurred vision, fits or reduced baby movement; age under 18 or over 35; previous C-section or stillbirth. Any fired rule sends the case to the supervisor dashboard, showing which rule.
7. Anytime she can ask: "Kal kiske ghar jaana hai?" (priority list, high-risk first) or "Rekha ki pichhli visit batao" (last visit summary, spoken).
8. Voice commands on every screen: "haan", "nahi", "dobara bolo" (repeat), "ruko" (stop), "peeche jao" (back).

What the product says or shows back:
- Home screen: big mic button, today's visit count, "pending sync" badge, recent visits with a red dot for high-risk.
- While recording: waveform animation, live transcript, status "Sun rahi hoon...".
- Visit card: large labelled chips, each tappable to re-speak just that field; a "Sahi hai" button as backup.
- Readback in her language, one short warm sentence per field, highlighting each chip as it speaks: "Rekha Devi. Saatvan mahina. BP 140 by 90, yeh zyada hai. Pairon mein soojan. Iron ki goli nahi. Sahi hai?" Use Sarvam Bulbul text-to-speech.
- High-risk: card turns red and app says "Rekha ji high-risk hain. ANM didi ko bata diya hai."
- Supervisor dashboard: table of high-risk cases with reason, ASHA name, village and time, filterable by reason.
- Design: mobile-first, large text, high contrast, 5-inch screens.

Noise, accents, mixed languages and misheard input:
- Noise: enable browser noise suppression. If speech-to-text confidence is low, say "Awaaz saaf nahi aayi, ek baar phir boliye" instead of guessing.
- Accents and mixed languages: use a speech model that supports code-mixed Indian speech; the number parser handles Hindi and English numbers in the same sentence.
- Misheard or missing values: ask only for the missing field by voice ("BP kitna tha?"). Read back implausible values (BP 400/90, month 14) and ask to confirm; never save them silently.
- No network: save audio and visits on the device (IndexedDB), say "Network nahi hai, baad mein bhejenge", and transcribe and sync automatically when online. Never lose a recording.
- API failure: retry twice, then keep the audio as pending and tell her by voice.
- Long recordings: allow over 2 minutes; split into chunks if the API has a limit.

Build details: Next.js PWA with Tailwind; small backend for speech, LLM and storage (SQLite); API keys on the server only; no patient data sent to analytics. Seed demo data: 3 ASHAs, 15 pregnant women in 3 villages, 2 already high-risk.

Done when: a visit spoken in Hindi with background noise becomes a correct, confirmed card in under 30 seconds; a spoken correction updates one field; a high-risk case appears on the dashboard; and an offline visit syncs once the network returns.


## Activity 3: Impact (final text, 476 words; also in `submissions/activity3-impact.txt`)

Who benefits, and roughly how many:
1. About 10 lakh ASHA workers, who get back hours of paperwork every week.
2. The women they look after. India has about 2.5 crore births a year, and most rural pregnancies are tracked by an ASHA. Pre-eclampsia and severe anaemia are leading causes of maternal death, and both show warning signs an ASHA can catch at a home visit.
3. ANMs and PHC doctors, who see high-risk cases the same day instead of in a monthly register.
Start: one block, about 30 ASHAs and 1,500 pregnant women. Then district, then state, through the National Health Mission's existing ASHA network.

What changes compared with today:
Today, Sunita, an ASHA in a Bihar village, visits Rekha, who is seven months pregnant. Rekha's BP is 140/90 and her feet are swollen. Sunita writes it in a paper register that evening, copies it again later, and the ANM sees it at the monthly meeting, about three weeks later. No one adds up the two warning signs.
With ASHA Saathi, Sunita speaks the visit in Hindi outside the house in about 30 seconds and hears it read back: "BP 140 by 90, yeh zyada hai. Sahi hai?" She says "haan". The app flags Rekha as high-risk and the ANM gets the alert that day. Rekha is referred for a check-up this week, not next month.
For Sunita: about 15 minutes of writing and copying per visit becomes under a minute of speaking. For Rekha: her risk is noticed in days, not weeks.

How you'd know it worked (8-week pilot in one block):
- Recording time per visit: from about 15 minutes to under 2 minutes.
- Accuracy: at least 90% of fields match an ANM's spot check of 100 visits.
- Speed of escalation: high-risk cases reach the ANM within 24 hours, against about 3 weeks on paper.
- Missed risks: at least 30% more high-risk pregnancies flagged than the paper registers show for the same women.
- Real use: at least 80% of ASHAs still recording visits by voice in week 8.

The main risk:
A wrong value in a health record. If the app mishears "ek sau tees" (130) as "ek sau chalis" (140), a woman could be wrongly flagged, or a real risk missed. We handle this in three ways. Nothing is saved until the ASHA hears the readback and says "haan". Impossible values are always questioned. And the risk decision comes from fixed government criteria in plain code, not from AI. ASHA Saathi supports the ASHA and ANM; it never diagnoses.
A second, honest limit: if the app's records are not accepted as official, ASHAs will be doing paperwork twice and will stop using it. So the pilot needs a block health officer's backing, and the app must export in the same format as the RCH portal from day one.

---

## Facts to check before submitting
These came from memory or are estimates:
- About 10 lakh ASHA workers. Check against National Health Mission figures.
- About 2.5 crore births a year; pre-eclampsia and severe anaemia as leading causes of maternal death.
- High-risk rules: BP ≥140/90, haemoglobin <7 severe (<11 warning), age <18 or >35. Check against NHM's high-risk pregnancy guidance.
- Estimates: about 15 minutes of paperwork per visit, about 3 weeks for the ANM to see the paper register, about 1,000 people per ASHA, and all the pilot targets. Replace them with real numbers from ASHA or ANM interviews.

## Files
- `masterclass/`: transcript and the one-pager's HTML source.
- `submissions/`: the three Round 1 texts, ready to paste.
- `masterclass-onepager.png`: the one-page summary image.
- `wispr-api-docs/`: Wispr Flow API docs (REST, WebSocket, auth, billing).
- `site/`: raw copy of the hackathon site, including its API JSON and the tips video.
- The masterclass video (720p, 318 MB) was downloaded only to a temporary session folder. Download it again with `yt-dlp` if needed.
- Secrets: keep API keys (Deepgram, Sarvam, OpenAI) in `.env`, never in this file or in git.
