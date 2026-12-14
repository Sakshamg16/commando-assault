# Soundtrack

The game synthesizes its score locally with Web Audio. A quiet bass march and horn call accompany travel. Approaching a live enemy fort or boss on the occupied front brings in drums and a driving bass line on the same beat. A short hold keeps the percussion from cutting in and out at the edge of tower range.

The Samurai has a separate low-drum and descending brass motif that enters after its arrival alarm. Boss alarms and warnings for nearby incoming rocket salvos briefly lower the music. Music and effects retain separate volume controls.

## Streak radio

Each milestone sends an original radio line through the effects bus. The score answers in the current front’s key, including during boss encounters. The voices stay audible with front music muted, and captions remain visible with all audio off.

The six calls in `dist/assets/radio/` were rendered offline with Kokoro-82M v1.0 voices am_michael and am_fenrir via kokoro-js 1.2.1. Only the filtered, 12 kHz mono calls ship. Decoding starts after the first user gesture. If a clip is unavailable, the radio tones and captions still work.

## Further recording ideas

Recommended direction: instrumental arcade military action, with punchy drums, a driving bass line, rhythmic guitar/synth textures and short brass accents. Use longer arrangements with quieter traversal sections, additional combat layers, and a separate boss theme. Keep melodic parts out of the way of weapon and warning sounds. Give the five missions related but distinguishable themes.

The strongest asset package would contain five 60–120 second level loops, one boss loop and short victory/defeat cues. Separate drum, bass and melody/tension tracks are useful for synchronized dynamic mixing, but stereo mixes are sufficient to begin. WAV masters or high-quality OGG/MP3 files with permission for distribution inside the game can be placed directly in this project. No streaming-account access is needed.

An alternative is authorized generation through a music service. ElevenLabs documents a paid Music API and stem separation: https://elevenlabs.io/docs/eleven-api/guides/cookbooks/music and https://elevenlabs.io/docs/api-reference/music/separate-stems (checked 15 September 2026). This would require the user’s paid API access, a key configured locally as a secret, and an agreed generation budget. Check the chosen plan’s game-use terms before selecting assets. No account was connected and no paid music generation was requested during this revision.

Once assets are selected, integration includes loop boundaries, synchronized layer starts, fades between battle states, volume balancing and preserving existing music/SFX controls.
