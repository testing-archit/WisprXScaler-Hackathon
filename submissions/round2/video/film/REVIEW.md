# Review: "One day with Sunita"

## Creative calls
- **Storyline A was built.** Not built: B (before and after, as a split screen) and C (the journey of one number). Both are in `../STORYLINES.md`.
- **All footage is the real app.** It was recorded by `../scripts/record.cjs`, which hands each voice line to the app as its microphone. Sarvam really transcribes every line, and every reaction on screen is the app's own. The app's voice in the film is the exact audio it played, captured as each sound began.
- **The 108 screen stays in.** At 130/90 with swelling, the real app escalates before the readback. The film shows that rather than the readback-first order in SPEC.md.
- **Narration was cut to fit 180 s.** The "No network?" claim was dropped because offline use is never shown on screen. The pilot numbers are labelled "Pilot targets, not yet measured".
- **The edit is generated.** `../scripts/build.mjs <en|hinglish>` writes every scene from the recording logs. Re-recording with the teammate's voice files and re-running it rebuilds both cuts with the new timings.

## Measured
- **`check` passes** across lint, runtime, layout, motion, contrast, craft and audio.
- **Warnings kept on purpose:**
  - `nested_media_start_basis_ambiguous`: footage times are local to the footage scene, as intended.
  - `timeline_track_too_dense`: the footage and captions scenes hold many short cuts by design.
  - One `dead_stretch` on the end card, which is a deliberate hold.
- **Narration and voice lines were transcribed with Deepgram** and compared with the script. None of the audio was listened to by a person. Every sound level was measured, not heard.

## Looked at
- The beat sheet, the seams, and frames at 0, 24, 46, 56, 57, 68, 77, 112, 131, 140, 150 and 178 s.
- Fixed after the first pass:
  - The thumbnail frame was nearly empty.
  - The title phone slid its screen up inside an empty body.
  - The narration bar covered the phone.

## Weakest shot and next steps
- **The CBAC score (about 124–134 s).** The score chip appears only in the last 2 s, after "haan", while the label already reads "Score 8". With more time, I'd add a 0.5 s push into the member row when the chip lands.
- **The voice lines are placeholders.** Sunita and Anita are Gemini voices for now. Swap in the teammate's recordings: put them in `../voice/`, re-run `record.cjs` with that folder, then `build.mjs`.
- **No sound effects.** There was no free effects source on this machine. The music bed is Lyria, with the level measured.

## Renders (30 Nov)
- **`../renders/ASHA-Saathi-demo-en.mp4`:** 178.9 s, 1920×1080, −14.6 LUFS integrated, peak −0.8 dBFS.
- **`../renders/ASHA-Saathi-demo-hinglish.mp4`:** 174.5 s, −15.0 LUFS, peak −1.2 dBFS.
- **Loudness:** after rendering, both were normalised with ffmpeg `loudnorm` (I −15, TP −1.5); the video stream was copied, not re-encoded.
- **Spoken order:** a Deepgram transcript of the English render confirms every voice line lands in order and on time.
- **Hinglish warnings kept:** the `text_below_floor` hits are on the hook's register, which shrinks to sit behind the portal form. `container_overflow` is the push-in on the phone screen, which the screen clips.
