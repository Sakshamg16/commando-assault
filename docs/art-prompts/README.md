# Art generation record

All raster artwork was created with the built-in ImageGen tool. The text files in this directory retain the exact submitted prompts. No original game sprite sheets or soundtrack were extracted.

| Runtime asset | Prompt record |
| --- | --- |
| infantry.png | infantry.prompt.txt |
| vehicles.png | vehicles.prompt.txt |
| structures.png | structures.prompt.txt |
| weapons.png | weapons-corrected.generate.prompt.txt |
| enemies.png | enemies.prompt.txt |
| terrain.png | terrain.prompt.txt |
| mission1.png through mission5.png | matching mission1.prompt.txt through mission5.prompt.txt |

The original weapon prompt and subsequent edit prompts are preserved as design history. The final corrected sheet replaced the initial weapon image. Atlas JSON files measure the final PNGs; cell-local alpha masks keep adjacent silhouettes from bleeding into a frame. Enemy animation uses one reference height per row to maintain a consistent scale.


## Combat revision assets

Generated with the built-in ImageGen tool in three independent requests (no CLI fallback). Original generated pixels and alpha are preserved; crop metadata defines sprite frames.

- [Articulated infantry sheet](../../dist/assets/infantry-rig.png): eight identities, four body poses and two limb pieces each (48 cells).
- [Loot sheet](../../dist/assets/loot.png): four food items and four ammunition pickups (8 cells).
- [Fortifications sheet](../../dist/assets/fortifications.png): four tower tiers, three HQs and a riot shield (8 cells).
- [Exact final prompt set](combat-revision.json).

Saved in `dist/assets/`; prompt set in `docs/art-prompts/combat-revision.json`.

## Death animation revision

One built-in ImageGen request produced [infantry-deaths.png](../../dist/assets/infantry-deaths.png); the exact request is [death-atlas-prompt.txt](death-atlas-prompt.txt). The generated bitmap is preserved unchanged. Its checkerboard was baked into RGB, so the existing runtime atlas clipping system uses measured foreground masks from `scripts/map-death-atlas.mjs` to isolate the painted silhouettes. This is the same mask-run mechanism used for the original opaque weapon atlas.

The requested eight identities yielded seven rows. Six rows consistently match Jack, Mary, allied infantry, enemy infantry, shield trooper and flame trooper, and supply five poses each. The inconsistent grenadier/medic row is unused. Those two roles and the original melee enemies instead bend the existing sprite pieces at their hips and shoulders, preserving their identities. Source bounds and limitations are recorded in [death-atlas-source-bounds.json](death-atlas-source-bounds.json).

- `siege-effects.txt`: exact built-in image-generator prompt for the 16-cell siege atlas. The untouched generated RGBA image is in `dist/assets/siege-effects.png`; `siege-effects-source.json` preserves observed dimensions/alpha/grid metadata and the runtime bounds map selects each cell. Existing vehicle sprites supply the rotating barrel art.

## Themed enemy formations

Built-in ImageGen produced the character sheet used for the rider, cryo tank, engineer and cinder launcher. Each row contains three poses. The game anchors each row at a shared scale and animates its equipment during combat. [Character sheet](../../dist/assets/front-specialists.png) · [Generation prompt](front-specialists.txt)

A second sheet supplies the rotating slag, portable projector, tread ice and burning patches. The six transparent crops are packed into a smaller runtime texture. [Effects sheet](../../dist/assets/specialist-effects.png) · [Generation prompt](specialist-effects.txt)

## Armored Helicopter

The helicopter sheet contains the open cabin, a seated door gunner and a grenade launcher. Both gunners use the same painted parts so their weapons can aim and recoil independently. The game draws the rotating blades over the hull. [Sprite sheet](../../dist/assets/helicopter-crew.png) · [Generation prompt](helicopter-crew.txt)

## Flying patrols

[The patrol atlas](../../dist/assets/patrol.png) contains one painted flying unit for each of the five missions and a spinning disc. The [ImageGen prompt](patrol.txt) and [measured bounds](../../dist/assets/patrol.bounds.json) accompany the original transparent PNG.
