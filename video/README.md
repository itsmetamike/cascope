# Demo Video Renderer

The CAScope demo video is code-rendered at 1920×1080, 30 fps from real Even Hub simulator captures (`assets/lens/*.png`).

- `video.html`: frame-accurate timeline (`window.seek(t)`).
- `audio.mjs`: mixes ElevenLabs voice-over (key read from `~/.config/cascope/elevenlabs.env`) with a 4-channel 8-bit chiptune bed and procedural HUD SFX into `out/mix.wav`.
- `render.mjs`: drives headless Chrome/Brave via Playwright and pipes frames + `out/mix.wav` into `ffmpeg` (`out/cascope.mp4`).

```bash
npm install
node audio.mjs           # build out/mix.wav (requires ELEVENLABS_API_KEY in ~/.config/cascope/elevenlabs.env)
node render.mjs stills 2.5,14.5,53,87.5
node render.mjs video    # renders out/cascope.mp4
```
