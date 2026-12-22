# Phase 12: Audio Bible

- `audio.js` (BrpAudio) replaces the old one-block read-aloud. Uses the device's own voice (Web Speech API); no recordings, so nothing to license or download.
- Reads one verse at a time: the verse being read is highlighted and kept in view; chapter headings are announced ("James chapter 2.").
- Controls (bottom right of the reader): Listen/Pause/Resume, ⏮ ⏭ a verse back/forward, speed (1×, 1.25×, 1.5×, 2×, 0.75×, remembered), sleep timer (15/30/60 min or End of chapter), Stop.
- "▶ Listen from here" on the verse sheet. Listen picks up where you paused or stopped in the same passage (localStorage brp-audio-pos).
- At the end of a plan reading: "Finished" with "✓ Mark as read".
- Voice choice in Reading preferences (Aa) when the device has more than one English voice (brp-audio).
- Pause cancels and restarts the verse on resume (speechSynthesis.pause() is unreliable on phones).
- Chrome on Linux often has no voices: Listen stays hidden there, as before.
- Found and fixed while testing: the sleep button always went back to 15 min instead of moving on.
- Tests: `tools/phase12.test.mjs`; phase5's read-aloud check updated for the new player.
