# Soundtrack

**Colours at Dawn** opens the title screen with a horn call and a flute response. The 48 bars of 6/8 repeat once a minute. The main menu, mission select, armory and field locker share that performance. Deploying starts the selected mission’s score.

The [score](../dist/score.js) runs on a single musical clock per mission. Climbing to another road adds parts on the next beat. Near a fort, the bass and drums build without restarting the melody. Each boss has its own theme and plays a more intense arrangement below half health.

| Mission | Tempo | On the march | Boss cue |
| --- | ---: | --- | --- |
| Grassland Front | 132 BPM | Dotted bugle calls answered by low brass | The helicopter adds rolling snare fills. |
| Frozen Front | 116 BPM | A descending melody against rising strings | Glass doubles Sling Raider’s violin line. |
| Military Complex | 144 BPM | A stamping press beats in groups of three | Doomtraxx adds metal strikes and low trombone. |
| Volcanic Siege | 152 BPM | Galloping strings under close brass intervals | Hell Bearer drives a seven-hit drum pattern. |
| The Last Stronghold | 126 BPM | Five drum strokes between flute calls | A gong bridges the siege and the Warlord’s flute and plucked strings. |

## Mix and controls

The [audio engine](../dist/audio.js) synthesizes the score and effects with Web Audio. The front music gain is 85% of the title gain at the same slider setting. **N** or the music note toggles the front score, **M** or the speaker toggles all audio. Both preferences survive a reload. The menu offers **Play Theme** when the browser needs a gesture.

A short dip in the music leaves space for the boss alarm. During an attack warning or radio call, ordinary combat effects recede. The soundtrack and effects use separate output channels and a shared compressor. Playback can start on a later click if the browser initially declines an audio context.

## Streak radio

Each milestone sends an original radio line through the effects bus. The score answers in the current front’s key, including during boss encounters. The voices stay audible with front music muted, and captions remain visible with all audio off.

The six calls in `dist/assets/radio/` were rendered offline with Kokoro-82M v1.0 voices am_michael and am_fenrir via kokoro-js 1.2.1. Only the filtered, 12 kHz mono calls ship. Decoding starts when the browser grants an audio context. If a clip is unavailable, the radio tones and captions still work.

The score, effects and announcements play locally. Once the game is running on your computer, it needs no internet connection or music service.

<details>
<summary>Earlier recording ideas</summary>

These design notes predate the current arrangements.

Recommended direction: instrumental arcade military action, with punchy drums, a driving bass line, rhythmic guitar/synth textures and short brass accents. Use longer arrangements with quieter traversal sections, additional combat layers, and a separate boss theme. Keep melodic parts out of the way of weapon and warning sounds. Give the five missions related but distinguishable themes.

The strongest asset package would contain five 60–120 second level loops, one boss loop and short victory/defeat cues. Separate drum, bass and melody/tension tracks are useful for synchronized dynamic mixing, but stereo mixes are sufficient to begin. WAV masters or high-quality OGG/MP3 files with permission for distribution inside the game can be placed directly in this project. No streaming-account access is needed.

An alternative is authorized generation through a music service. ElevenLabs documents a paid Music API and stem separation: https://elevenlabs.io/docs/eleven-api/guides/cookbooks/music and https://elevenlabs.io/docs/api-reference/music/separate-stems (checked 15 September 2026). This would require the user’s paid API access, a key configured locally as a secret, and an agreed generation budget. Check the chosen plan’s game-use terms before selecting assets. No account was connected and no paid music generation was requested during this revision.

Once assets are selected, integration includes loop boundaries, synchronized layer starts, fades between battle states, volume balancing and preserving existing music/SFX controls.

</details>
