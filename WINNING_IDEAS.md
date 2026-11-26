# India Runs on Voice: Winning Idea Playbook

As of 20 Nov 2026. Sources: hackathon site, dashboard rules, tips video (see `HACKATHON_NOTES.md`).

**Team:** Archit and Vedant (2 people). Both on Claude Max, building AI-heavy with parallel Claude Code agents and everything dictated through Wispr Flow.

**Bottom line:** build **Padhai Meter** (an oral reading fluency assessor). Because AI does most of the coding, build speed is no longer your limit. Your edge is picking the hardest, most impressive problem and executing it deeply. Padhai Meter is the hardest idea with the most memorable demo. **ASHA Saathi** is the backup if the 27 Nov problem statement points towards healthcare.

---

## 1. How winning is scored

The build is 90% of the final score, so what matters most is a 3-day working product where voice is the core, not an add-on. Round 1 counts for only 10% (your score out of 75 is scaled down to 10 points).

| Round 2 criterion | Weight | What a judge needs to see |
| --- | --- | --- |
| Voice-first experience | 30% | The whole job is done by speaking. Typing is never needed. Code-mixed speech, noise and wrong transcriptions are handled on screen |
| India relevance | 25% | A named Indian user group, a real government or market system it plugs into, Indian languages beyond Hindi |
| Working product | 25% | A live 3-minute recording of real speech going in and real output coming out. No mocked screens |
| Originality | 20% | Not one of the 5 examples on the site (pothole complaints, Tamil symptom intake, Bhojpuri quiz, kirana credit ledger, Bengali cab booking) |

Key constraints:

- Round 1 (Idea, Prompt, Impact) must pass all three checks by **26 Nov, 11:59 PM**, or you can't enter Round 2.
- Round 2 runs **27 to 29 Nov**. Everyone gets the same problem statement on 27 Nov, and you may extend your Round 1 idea or start a new one.
- You submit the pain point, its impact, a 3-minute screen recording, a GitHub link and a note on how you used Wispr Flow. An AI screens entries first, then judges score them.
- Open question: how tightly the 27 Nov problem statement will restrict what you can build. Section 5 hedges against this.

---

## 2. How I picked these ideas

An idea made the list only if it passed all five tests:

1. **Voice is the product, not a feature.** If you remove voice, the product has no reason to exist. That is what wins the 30% voice-first score.
2. **Today a human acts as the "typist".** This is the pattern from the tips video, where the bus conductor types in what passengers say. Here it's the ASHA worker's registers, the teacher's reading tests, the vendor's bill book.
3. **It plugs into a real Indian system**, such as NIPUN Bharat, the government's mother-and-child health register, the myScheme portal, GST or UPI. Naming the system makes the India relevance concrete.
4. **It's hard to build.** Each idea has at least one technical problem that a plain "speech-to-text, then ChatGPT" app can't solve: forced alignment, offline speech recognition, Indian number words, real-time classification, a rules engine. Most of the other teams won't solve it, and that's your originality score.
5. **A 3-minute demo can show it live**, with a before-and-after the judges can feel.

The difficulty is intentional. Lots of teams will build "voice chatbot for X". Judges remember the team that showed a child reading aloud and the screen marking each wrong word in real time.

---

## 3. The ideas, ranked

### #1 Padhai Meter: oral reading fluency assessment by voice (Education)

**Problem.** NIPUN Bharat, the national foundational literacy mission, requires checking whether every Class 1–3 child can read fluently. The main measure is words correct per minute (WCPM): e.g. the Hindi benchmark is about 30 to 35 WCPM by the end of Class 2 *(approximate, verify against the official NIPUN Bharat guidelines)*. Today a teacher listens to each child with a stopwatch and a paper sheet. With 40 children, that takes days, the results are subjective, and they're rarely recorded. ASER surveys show that about half of Class 5 children can't read a Class 2 text *(approximate)*.

**Who.** Government primary teachers, cluster resource coordinators, and parents.

**Voice-first flow.**

1. The teacher says "Class 2, Hindi, roll number 14". The app shows a passage at the right level.
2. The child reads aloud.
3. Live on screen, each word turns green when read correctly, red when wrong, grey when skipped, and yellow when the child repeats or corrects themselves.
4. The app speaks the result back: "WCPM 28, below benchmark. Struggles with conjunct consonants (ksha, tra)."
5. The teacher asks by voice: "Which children in my class are below level?" The app speaks a list and builds a remedial group.

**Why it's hard (your moat).**

- **Forced alignment against a known text.** You compare speech to the expected passage word by word, so you can catch miscues, not just transcribe. Use word-level timestamps plus a dynamic-programming alignment that allows insertions, deletions and substitutions, plus phonetic matching across Indian scripts.
- **Children's speech** is high-pitched, slow and hesitant, which is the hardest case for speech recognition. You need confidence thresholds and must not count a child's own corrections as errors.
- **Diagnosing which sound patterns cause errors** (matras, conjunct consonants) from the miscues.
- **Offline-first** for rural schools.

**Stack.** Speech recognition with word timestamps: Sarvam Saarika, AI4Bharat IndicConformer, or Deepgram for English and Hindi as a fallback. Your own alignment and scoring engine (Python). A PWA (installable web app) for the teacher, with IndexedDB for offline storage. Claude to write the diagnosis and remedial suggestions. Bulbul or Bhashini text-to-speech for spoken feedback.

**Risks and fallback.** Speech recognition on children's voices may be weak, so show confidence and use teacher override by voice ("word 12 was correct"). Start with Hindi and English, then add one more language (Marathi or Bengali) to make a multilingual claim.

**Demo moment.** A child (or a teammate imitating one) reads. Words light up red and green live. A score and diagnosis appear in 30 seconds, against 5 minutes with a stopwatch.

---

### #2 ASHA Saathi: voice-first health records for ASHA workers (Healthcare)

**Problem.** About 10 lakh ASHA workers *(approximate)* keep 10+ paper registers (pregnancy, immunisation, newborn visits) and then re-enter them into apps. They spend hours on paperwork, and data quality is poor. High-risk pregnancies get missed because nobody adds up the warning signs.

**Who.** ASHA and ANM health workers, PHC medical officers, and pregnant women in rural India.

**Voice-first flow.**

1. After a home visit, the ASHA worker speaks naturally in Hindi, Marathi or another language: "Sunita Devi, 7th month, BP 140 by 90, swelling in her feet, she hasn't taken the iron tablets."
2. The app pulls out structured fields: name, gestational age, BP, symptoms, iron-tablet compliance.
3. It reads them back for confirmation: "BP 140 by 90, high, is that right?" The worker says "yes" or corrects it by voice.
4. A rules engine flags the case as **high-risk** (BP ≥ 140/90 plus swelling suggests pre-eclampsia) and alerts the ANM or PHC.
5. "Who do I need to visit tomorrow?" gives a spoken priority list.

**Why it's hard (your moat).**

- **Reliable medical entity and number extraction** from code-mixed speech. "Ek sau chalis by nabbe" must become 140/90. Mistakes are dangerous, so the readback-and-confirm loop is required.
- **A clinical rules engine** built on the government's high-risk pregnancy criteria (anaemia, blood pressure, age, past c-section) with explainable flags.
- **Offline-first** with queued sync, because villages have poor connectivity.
- **Mapping to the real register fields** of the national mother-and-child health register (RCH portal), which shows it fits a real system.

**Stack.** Streaming speech recognition (Sarvam or Deepgram multilingual). Claude with a strict JSON schema for extraction plus validation rules. A deterministic rules engine for risk flags (not the LLM). A PWA with offline queueing. Text-to-speech for readback.

**Risks and fallback.** Medical liability: present it as decision support, not diagnosis. Without real field data, use realistic synthetic visits for the demo.

**Demo moment.** One 20-second spoken sentence becomes a filled register entry and a red high-risk alert on the PHC dashboard.

---

### #3 Kawach: live "digital arrest" scam guard for elders (Everyday access)

**Problem.** In "digital arrest" and impersonation scams, callers posing as CBI, customs or police officers frighten elderly people into transferring savings. Indians lost an estimated ₹1,750+ crore to such scams in 2024 *(approximate, verify with I4C and news sources)*. The victims are often people who can't read on-screen warnings but can hear them.

**Who.** Older and less literate phone users, and their families.

**Voice-first flow.**

1. The elder puts a suspicious call on speaker, and Kawach (running on a second phone, or as a companion app) listens.
2. Live classification picks up scam scripts in Hindi or English: "CBI", "parcel", "drugs", "arrest warrant", "don't tell anyone", "transfer to verify".
3. A **spoken** warning plays in the elder's language: "Rukiye. Police kabhi phone par paise nahi maangti." (Stop. Police never ask for money over the phone.)
4. The family is alerted automatically. The elder can say "Beta ko call karo" (call my son).
5. After the call, it gives a spoken summary and a one-tap report to the 1930 cybercrime helpline.

**Why it's hard (your moat).** Real-time streaming speech recognition with less than 2 seconds of delay. Detecting a scam from the conversation as a whole, not just keywords (escalating urgency, isolation, payment request). Few false alarms. Privacy (processing on the phone, nothing recorded).

**Stack.** Deepgram or Sarvam streaming over WebSocket. Claude Haiku-class model for rolling-window classification. Text-to-speech warnings. Push or WhatsApp alerts to family.

**Risks and fallback.** Android restricts recording calls, so frame it as a speakerphone companion device or app. In the demo, play a scripted scam call aloud.

**Demo moment.** A recorded scam call plays. Twenty seconds in, the phone interrupts with a loud warning in Hindi. Judges will remember it, and almost everyone knows someone affected by these scams.

---

### #4 Haq: speak your situation, get your government schemes (Civic services)

**Problem.** There are 3,000+ central and state welfare schemes (listed on the myScheme portal). Eligibility is buried in PDFs and forms in English or formal Hindi. People who need them most rely on middlemen who charge fees.

**Flow.** A voice interview in dialect ("Main vidhwa hoon, do bachche, Bihar mein ek acre zameen", meaning "I'm a widow with two kids and an acre of land in Bihar") leads to adaptive follow-up questions asked by voice. A rules engine finds eligible schemes, each explained aloud. A pre-filled application and checklist of documents to bring is produced.

**Why it's hard.** You must turn scheme criteria into a machine-readable eligibility rules engine (age, income, caste category, state, land, gender). Follow-up questions must adapt to reduce uncertainty in as few questions as possible. Reading scheme rules accurately is a precision task.

**Demo moment.** One minute of talking turns into "You qualify for 6 schemes worth ₹X per year," with the forms filled in.

---

### #5 Bol-Bill: voice invoicing and UPI payment for street vendors (Small business)

**Problem.** Small vendors don't issue bills, so they can't get loans, have no record of sales, and ignore GST. Billing apps need typing and English.

**Flow.** The vendor says "Dedh kilo pyaaz, dhai sau ka paneer, Sharma ji" (one and a half kilo onions, ₹250 of paneer, for Mr Sharma). The app makes an itemised bill using the vendor's own prices and sends a UPI payment link on WhatsApp. "Aaj kitna bika?" (how much did I sell today?) gives a spoken summary of the day's sales.

**Why it's hard.** **Indian fractional and colloquial number words**: dedh (1.5), dhai (2.5), sawa (+¼), paune (−¼), "sau", "hazaar", mixed with English. Units (kilo, paav, dozen, packet). Matching what's said to items in the vendor's own price list. This is a real gap in existing speech tools.

**Different from the site's ledger example** because it covers billing, payment and inventory, not credit tracking.

---

### Honourable mention: Kaam Bol (voice resume and job matching for blue-collar workers)

Strong India relevance, but easier and less original. Keep it as a backup only.

---

## 4. Ideas compared on the Round 2 rubric

Scores are my estimates out of 10 per criterion, assuming a 2-person, AI-heavy team (so "working in 3 days" is scored higher than for an average team). The weighted total uses the Round 2 weights (30/25/25/20).

| Idea | Voice-first (30%) | India relevance (25%) | Working in 3 days (25%) | Originality (20%) | Weighted /10 | Build difficulty | Demo impact |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Padhai Meter | 10 | 9 | 9 | 9 | **9.3** | Very high (alignment, children's speech) | Very high |
| ASHA Saathi | 9 | 10 | 9 | 8 | **9.1** | High (extraction accuracy, offline) | High |
| Kawach scam guard | 9 | 9 | 8 | 9 | **8.8** | Very high (real-time streaming) | Very high |
| Haq schemes | 8 | 10 | 8 | 7 | **8.3** | High (rules engine) | High |
| Bol-Bill | 8 | 9 | 9 | 6 | **8.1** | Medium-high (number parsing) | Medium |
| Kaam Bol | 7 | 8 | 9 | 5 | 7.3 | Medium | Medium |

With AI doing most of the coding, the scores are close, so **the difficulty column becomes the tie-breaker**. A harder problem done well separates you from the many teams that will also be shipping fast with AI.

---

## 5. Recommendation, strategy and 3-day plan

**Go with Padhai Meter as the main idea, and keep ASHA Saathi ready as the backup.** Use your Round 1 submissions (Activities 2 and 3) to commit to Padhai Meter now, so Round 2 extends something you've already planned.

### Going AI-heavy: how Archit and Vedant should split the work

Every team will have AI coding tools. Your advantage has to come from what you choose to build and how you run the agents.

- **Split by layer, and run several Claude Code sessions in parallel each.**
    - **Archit:** the speech pipeline. Streaming speech recognition, word timestamps, the alignment and scoring engine, the language-specific rules.
    - **Vedant:** the product. The teacher PWA, the live word-highlighting UI, the class dashboard, offline sync, text-to-speech feedback.
    - **Shared:** a written API contract between the two layers on Day 0, so the agents on each side build against the same interface.
- **Use git worktrees, one per agent,** with separate branches merged often. Each agent gets a clear brief and a test it must pass.
- **Build an evaluation set first:** 30+ recordings (children-like voices, noise, both languages) with ground-truth labels for each word. Agents iterate against the measured accuracy, not against how the output looks. This is where you get real depth.
- **Dictate everything through Wispr Flow** (prompts, specs, commit messages, the README). Screen-record a few minutes of it, because the submission needs a note on how you used Flow, and judges can see real voice-driven building.
- **Spend the time AI saves on polish and proof:** a second and third language, measured accuracy numbers in the demo, a pilot-ready teacher flow, and a clean architecture diagram.

### Hedge: build a reusable engine, not just one app

The Round 2 problem statement is unknown until 27 Nov. All five ideas share the same core, so build that core so it can serve whatever problem you're given:

```
Speech (any Indian language, code-mixed)
   -> Streaming speech recognition with word timestamps   [Sarvam / Deepgram / IndicConformer]
   -> Normalising Indian numbers and units                [dedh, dhai, sawa, "140 by 90"]
   -> Turning speech into a structured form with a schema [Claude, strict JSON]
   -> Spoken readback and confirm / correct loop          [Bulbul / Bhashini text-to-speech]
   -> Domain rules engine (deterministic, explainable)    [risk flags, eligibility, scoring]
   -> Offline queue and sync                              [PWA + IndexedDB]
```

If the problem statement fits your idea, you're ahead. If not, you keep the engine and replace only the form schema and rules (e.g. 4 to 6 hours of work instead of 3 days).

Steps 3 and 4 (turning speech into a form, and the readback loop) are not needed for Padhai Meter. Build them anyway as the hedge for whatever problem statement Round 2 gives you.

**Build the engine before 27 Nov.** Teams can't be changed after Round 2 starts, but nothing stops you writing generic code early. Check the Round 2 rules when they go live in case they require all code to be new.

### 3-day build plan

1. **Before 27 Nov:** engine skeleton (speech recognition, number normalising, extraction, readback). Collect 20 to 30 sample recordings in 2 languages with noise. Pick the stack and get API keys.
2. **Day 1 (27 Nov):** read the problem statement and lock the scope by midday. Domain schema and rules engine. End-to-end voice flow working on the happy path.
3. **Day 2 (28 Nov):** error handling: noise, code-mixing, a "didn't catch that" voice re-prompt, correction by voice, offline mode. A second language. A dashboard or results screen.
4. **Day 3 (29 Nov):** polish the demo, record the 3-minute video, README with architecture diagram, impact numbers with sources, and the note on how you built it with Wispr Flow. Submit hours before the deadline.

### 3-minute demo script

1. **0:00–0:30:** the pain, shown on camera. The paper register or the stopwatch, and one real statistic.
2. **0:30–2:00:** a live run in two languages with background noise. Deliberately say something wrong and correct it by voice.
3. **2:00–2:30:** the hard part, shown on screen: the alignment view, the risk flag, or how the number parsing works.
4. **2:30–3:00:** impact at scale (the number of users or schools) and how Wispr Flow was used to build it (dictating prompts, commit messages, docs).

### Don't forget

- Sign up to Wispr Flow with your registration email **before submitting Activity 3**, or you can't win Round 1 prizes.
- Actually build by voice and keep proof (screen clips of dictating prompts with Flow). You have to submit a note on it.
- Check every "approximate" statistic above against an official source before it goes into a submission.
