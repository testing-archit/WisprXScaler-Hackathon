# SPEC: "One day with Sunita" (Storyline A)

GOAL:    A judge who has never met an ASHA understands, in under 3 minutes, that ASHA Saathi turns
         what she already says aloud into a checked health record, and that her ANM hears about
         risk the same day.
OUTPUT:  HyperFrames, 1920×1080, 30 fps. Two renders from one cut, `en` and `hinglish`, which
         differ only in the narration track and its captions.
TIME:    176 s × 30 = 5,280 frames (hard cap 180 s). The narrator is the clock. Music is about 92 bpm, 19.6 frames a beat.

LOOK:    Ground #f8f8fc (the deck's), 1.5% paper grain only on the paper-register shots.
         Ink #2a2840. One accent, the app's rose #c8305f, used only on what is "heard" (the
         live waveform, the field that just changed) and on the end-card mark.
         Display: DM Sans 600, 88 px, tracking −1.5%. Body and captions: DM Sans 500, 40 px
         (Hindi captions 40 px, English gloss 30 px at 70% ink).
         Medium: real product UI. The phone recordings sit in a plain dark-graphite phone body
         (12 px bezel, 56 px corner radius) at 78% of the frame height, with a contact shadow of
         0 24 48 px at 0.28. Desktop ANM screens sit in a thin browser chrome at 86% of the frame width.
         Time stamps ("8:00 am · Rampur, Bihar") are DM Sans 600, 44 px, typed on at 2 frames a character.

OBJECTS: A paper ASHA register: ruled pages with handwritten rows, "140/90" circled in red pen.
         The phone: a real device shape, not a rounded rectangle.
         The ANM's laptop screen.

MOTION:  Enter: power3.out over 14 f. Move or camera: power2.inOut over 24–36 f. Exit: power2.in over 10 f.
         One hero move a shot. Secondary moves start 4–6 f later and travel 60%.
         A field that changes gets a 6 f rose underline that wipes left to right as its value lands.
         No breathing or floating loops on UI.

SHOTS (narration anchors; times approximate until the voice is timed):
  S1  0–10 s     Hook. Macro on the paper register; the pen circles 140/90; time stamp types on.
                 Sound: pen scratch, room tone.
  S2  10–22 s    Tension. The register page photocopies into a laptop form (the same numbers typed
                 again); a "3 weeks" calendar flip to the ANM. Sound: keyboard, a flat tick.
  S3  22–30 s    Reveal. The phone rises into frame; the title "ASHA Saathi" lands on the word.
                 Music enters.
  S4  30–42 s    8:00 am briefing. "Aaj ka plan batao" is heard (01); the app's spoken plan, ducked
                 under the narrator.
  S5  42–78 s    11:30 am Rekha's visit. Line 02 is heard; the transcript streams; the fields fill.
                 The app's readback is heard. Line 03 corrects; only the BP field flips 130→140 with
                 a rose underline. Line 04 "Haan"; saved; offline badge, then synced.
  S6  78–96 s    Red card "high-risk" → cut to the ANM laptop: Rekha at the top of Flagged, with the
                 rule shown → Mark reviewed. Music lifts here.
  S7  96–132 s   5:30 pm, same house. Line 05 adds Ramesh; line 07 is his CBAC; the score counts up
                 to 8, "Screen at NCD day". A quick insert: a TB cough → "TB test" chip.
  S8  132–150 s  ANM desk. Line 10 "Aaj ki report sunao"; the spoken summary with captions; quick
                 cuts: RCH export, NCD export, the 30-language picker scrolling.
  S9  150–168 s  Impact and how it was built. "10.40 lakh+ ASHAs" lands (PIB, 31 Dec 2025).
                 Pilot targets, marked "pilot target". Wispr Flow line.
  S10 168–176 s  End card. The ASHA Saathi mark is carried in from the app icon, with the line and
                 the repo URL. Holds 3 s.

NARRATION. English (en), about 300 words:
  S1  Every day, Sunita, an ASHA worker in Bihar, visits five or six homes and writes every reading into a paper register.
  S2  Later she types the same numbers again. Rekha's BP is 140 over 90, her feet are swollen — but her ANM may only see it weeks later.
  S3  With ASHA Saathi, Sunita just speaks.
  S4  Her day starts with a spoken plan: who is urgent, who is due.
  S5  At Rekha's door, she talks the way she already reports — Hindi, Hinglish, Indian numbers. "Ek sau tees by nabbe" becomes 130/90. The app reads every field back. One word fixes one field. Nothing is saved until she says yes.
  S6  No network? It's kept on the phone and synced later. Fixed government rules — not AI — mark Rekha high-risk, and her ANM sees it the same day.
  S7  In the evening, the same household. Her husband Ramesh is added by voice, and his NCD checklist is spoken and scored: 8, so he's screened first.
  S8  Her ANM gets a spoken report every morning, with RCH and NCD registers ready to export — in 30 Indian languages and dialects.
  S9  India has over ten lakh ASHAs. In a pilot we'll aim for every visit under two minutes, and every high-risk case with the ANM within a day. We built ASHA Saathi by voice, too — dictating the spec with Wispr Flow.
  S10 ASHA Saathi. She speaks; the register fills itself.

NARRATION. Hinglish (hinglish):
  S1  Yeh hain Sunita, Bihar ki ek ASHA worker. Roz paanch-chhe gharon mein jaati hain, aur har reading paper register mein likhti hain.
  S2  Phir wahi numbers dobara type karti hain. Rekha ka BP 140/90 hai, pairon mein soojan bhi — par ANM ko shayad hafton baad pata chale.
  S3  ASHA Saathi ke saath, Sunita bas bolti hain.
  S4  Din shuru hota hai bole hue plan se: kaun urgent hai, kiska visit due hai.
  S5  Rekha ke ghar par woh waise hi bolti hain jaise ANM ko batati hain. "Ek sau tees by nabbe" ban jaata hai 130/90. App har field padhkar sunata hai, ek shabd se ek field theek. Jab tak woh "haan" na kahein, kuch save nahi hota.
  S6  Network nahi? Phone par save, baad mein sync. Sarkari niyam — AI nahi — Rekha ko high-risk batate hain, aur ANM ko usi din pata chal jaata hai.
  S7  Shaam ko, wahi ghar. Pati Ramesh ko bolkar joda, aur unki NCD checklist bhi bolkar bhari: score 8, toh jaanch pehle.
  S8  ANM ko roz subah report bhi bolkar milti hai, RCH aur NCD register export ke liye taiyaar — 30 Bharatiya bhashaon aur boliyon mein.
  S9  Desh mein das lakh se zyada ASHA hain. Pilot mein lakshya: har visit do minute se kam, aur har high-risk case ek din ke andar ANM tak. Aur ASHA Saathi bhi humne bolkar banaya — spec Wispr Flow se dictate karke.
  S10 ASHA Saathi. Woh bolti hain, register khud bharta hai.

SOUND:   The narrator (Gemini TTS) is at 1.0. Recorded lines and the app's readback are at 1.0 with
         the narrator silent over them. Music (Lyria) is at 0.14 under the voice and 0.30 in gaps.
         Effects only on visible actions: pen scratch (S1), keys (S2), a soft tick on each field fill
         (S5, at most 3 takes rotated), one riser into the S6 red card. The mix is −14 LUFS with peaks
         at −1 dBTP.

CAPTIONS: Every spoken line is burned in, 80% title-safe, bottom third. Recorded Hindi lines are
         shown in Devanagari with an English gloss beneath.

BANNED:  Dark void ground; glow or particles; three cards in a row; a title over a dimmed screenshot;
         a docked logo; everything sliding up; drawn mock-ups of the app (real recordings only);
         unmeasured claims ("saves 15 minutes") stated as fact; bullet slides.

QA:      Check frames at 2 s (hook reads without sound), 60 s (the BP field mid-flip), 90 s (the ANM
         flag), 120 s (the CBAC score), 160 s (the targets carry the "pilot target" label) and 175 s
         (the end card). Total length 176 s or less. The voice is intelligible on a phone speaker.

CONFIRM WITH TEAM: the Wispr Flow line in S9 must match how the team actually used Wispr Flow.
