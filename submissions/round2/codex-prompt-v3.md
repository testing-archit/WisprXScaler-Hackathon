# Prompt for Codex: ASHA Saathi v2, driven by the CTO spec

Paste everything below the line into Codex, run from the repository root.

---

You are the implementing engineer for **ASHA Saathi**, a voice-first web app in this repository that lets ASHA health workers across India record maternal and newborn home visits by speaking, in their own language. I am the CTO. The full build spec is in **`docs/spec/index.html`**. It is the source of truth for architecture, decisions, screens, copy, data model, API, milestones and tests.

## Before writing any code

1. Read `docs/spec/index.html` completely (it is HTML; read the text, the tables, the mockup markup and the `<pre>` blocks). Then read `README.md`, `app/server.mjs`, `app/providers.mjs`, everything in `app/public/` and `app/test/`.
2. Reply with: (a) a one-paragraph summary of what you are building, (b) the list of milestones M0–M7 with your estimate for each, (c) any part of the spec you think is wrong or impossible, with a concrete alternative. Then start M0 without waiting.

## How to work

- **Follow the spec's decisions (§2 ADRs). Do not re-open them.** If something is unclear, pick the simplest option that keeps the demo working and record it in `docs/spec/DECISIONS-LOG.md` (date, question, decision, why).
- **Milestones in order (§16), one at a time.** Each milestone ends with: all tests green (`node --test app/test/*.mjs`), its "done when" criteria checked by you, and a local commit named `M<n>: <summary>`. Never start the next milestone with the current one broken.
- **Respect the cut line.** If you are running long, finish M0–M5 completely before touching M6–M7.
- **Hard constraints (§1) are non-negotiable**, especially:
  - `docker compose up` from a fresh clone with **no `.env` and no keys** shows the main screen in under 2 minutes. Verify this yourself after M0 and again at the end (`docker compose build --no-cache && docker compose up`).
  - Keys only in server env, never in the client, logs, tests or git. Tests never call live providers; use recorded fixtures.
  - No AI decides risk. Nothing saves without the ASHA's confirmation.
  - Do not rewrite the stack or add frameworks. Node 24 built-ins + vanilla ES modules.
  - **Do not `git push`, change remotes, or make anything public.** Do not delete files outside `app/`, `docs/`, `Dockerfile`, `docker-compose.yml`, `.env.example` and `README.md` without asking.
- **Provider APIs:** check Sarvam's and Gemini's current official docs for endpoints, model names, language codes and limits before coding the adapters. Do not guess. Put model names in env vars with documented defaults (§14).
- **Quality bar:** files under ~400 lines, descriptive names, every string from a language pack, every HTML interpolation escaped, no dead code left behind (remove the old whisper/eSpeak paths fully).
- **Match the mockups (§10, §11)** in layout, hierarchy and copy. Use the design tokens in §13. Check every ASHA screen at 360×640 and 412×915.

## When you finish (or stop)

Print a report:
1. Per milestone: done / partial / not started, and what is left.
2. Test count and result.
3. Exact commands to run it keyless and with keys.
4. Every entry you added to `DECISIONS-LOG.md`.
5. Anything in the §18 demo script that does not work yet.
