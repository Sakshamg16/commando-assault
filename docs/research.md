# Research and reconstruction notes

Research date: 14 September 2026. The user confirmed **Commando Assault**, not Commando 3, and accepted newly created sprites with a relatively similar appearance.

## References

- [Miniclip's original developer listing on Kongregate](https://www.kongregate.com/en/games/miniclip/commando-assault) confirms WASD movement, mouse aiming/firing, Q/E or wheel weapon switching, double S to descend, and Space to dispatch troops.
- [Free Games Explorer — Commando Assault Game](https://www.youtube.com/watch?v=KKCGw8W34WE), 2014. Visually inspected the menu, first grassland front, unit bar, health/money display, barbettes and vehicles.
- [LogixGenic — Commando Assault (Full Game)](https://www.youtube.com/watch?v=W-mOaYlAmWo), 2019. Mission chapter starts: 00:17, 08:42, 23:30, 48:56, 1:21:02. Inspected gameplay from all five settings, including stacked snow platforms, the dark industrial interior, volcanic combat and snowy final front.
- [Commando Assault reference](https://commando2.fandom.com/wiki/Commando_Assault): campaign structure, boss lists, funds, reinforcements and costs.
- [Weapon roster](https://commando2.fandom.com/wiki/List_of_Weapons): Flash-era mission loadouts and special pickups. Some indexed variants describe the later Steam collection; this recreation follows the Flash list with Double-barreled shotgun, Big Lester, Metal Driller and Kee-Jerk Terminator.
- Specific behaviors cross-checked: [ALX-W30 electricity](https://commando2.fandom.com/wiki/ALX-W30), [Dragon Destructor explosive penetration](https://commando2.fandom.com/wiki/Dragon_Destructor), [C25 Marrugo homing](https://commando2.fandom.com/wiki/C25_Marrugo), [Dominator triple missiles](https://commando2.fandom.com/wiki/Dominator), [Big Lester twin machinegun fire](https://commando2.fandom.com/wiki/Big_Lester), [Metal Driller melee/thrust](https://commando2.fandom.com/wiki/Metal_Driller), [Kee-Jerk Terminator hybrid](https://commando2.fandom.com/wiki/Kee-Jerk_Terminator).

## Campaign reference mapping

The Mission 1 helicopter shows its left-facing cockpit and open troop bay as the ground army moves underneath. Two troopers fire from the cabin. The recreation keeps that side visible as the helicopter drifts and uses an authored four-grenade salvo aimed at one patch of ground. [Original helicopter encounter, 1:54](https://www.youtube.com/watch?v=W-mOaYlAmWo&t=114s)

| Mission | Setting | Fronts | Starting funds |
| --- | --- | --- | --- |
| 1 | Grassland battlefield, pink/purple sky and ochre earth | 1 | 20,000 |
| 2 | Snowy military front and firs | 2 | 30,000 |
| 3 | Military building with dark metal platforms | 3 | 40,000 |
| 4 | Volcano, lava and dark rocky platforms | 3 | 75,000 |
| Final Battle | Snow near volcanic mountains | 1 | 75,000 |

Reinforcement tier thresholds retain the documented 1,000 / 5,000 / 7,500 / 10,000 / 15,000 / 20,000 / 25,000 / 30,000 / 40,000 / 50,000 / 75,000 costs. Each included infantry/cavalry/motorcycle cohort contains three units; armor and aircraft cohorts contain two. The user clarified that Space releases every highlighted troop type. This revision treats the selected threshold as the total price for the whole highlighted wave, including every lower tier. The UI previews the exact wave count and total charge.

## Original implementation choices

The world's exact geometry and combat numbers are authored for this engine. Defeat occurs when any allied HQ falls or the commando loses all lives. Each mission requires destroying every enemy HQ and defeating its signature boss. In Missions 1–4 a quick victory can avoid later reinforcements. In Mission 5 the third enemy HQ’s fall brings the commando and surviving escorts to a single courtyard for the Warlord Samurai’s Last Stand.

The engine uses fixed 60 Hz updates, swept projectile collision, independent projectile travel, per-front ground AI, aircraft targeting, optional camera shake, authored procedural audio, and device-local save data. Practice mode is an added way to inspect all five missions immediately.

Art uses newly generated military cartoon raster sprites with dark outlines, exaggerated soldier proportions and detailed painted equipment. The provided bounds and alpha masks avoid atlas bleed. Backgrounds and ground materials are separately generated. All prompts are saved in `art-prompts/`.

Known departures: art and map coordinates are approximate; enemy timing and weapon balance are new; individual enemy attack animations are newly authored; soundtrack and effects are newly composed/synthesized rather than matched recordings.

## Gameplay revision: reference observations

The second pass focused on combat behavior in LogixGenic's full-game recording. These are targeted visual observations, including short continuous passages; this is not a claim to have watched every second of the 92-minute recording.

| Recording time | Observation used in this revision |
| --- | --- |
| 00:20–00:40 | Shaped HQ/barbette icons on the minimap; shotgun and rocket ammunition; early turret fire costs health while towers survive sustained attacks. |
| 01:28–01:51 | ALX uses bright jagged electrical effects; jumping/somersaulting keeps the commando and ground in frame; helicopter arrival and visible airborne fire. |
| 02:53 | A live barbette retains substantial health amid destroyed armor. |
| 09:16–09:46 | Snow-platform jumps keep the landing surface visible. Mixed tanks/bikes and large orange/yellow projectiles make the two fronts visually readable. |
| 24:11–25:24 | Industrial platforms, grenade/projectile volleys and large orange penetrating shells; allied armor forms the forward line. |
| 51:07 | Volcanic front with armor, tower destruction and prominent explosive effects. |
| 1:21:02 and 1:24:13 | Final snowy/volcanic front, persistent fortified barbettes, dense armor and heavy-weapon fire. |
| 1:27:05–1:29:20 | Continued heavy exchanges, orange fire plumes, bright tracers and sustained fire against the final HQ. |

The developer listing confirms Q/E and wheel switching. The footage and mission roster show five firearms supplied initially. At the user's explicit request this version instead starts with a pistol and rifle and awards the remaining weapons through kills. It uses a bounded rack of five firearms plus the retained knife. The footage's starting loadout does not establish an exact maximum inventory or replacement policy; the rack capacity and full-rack replacement rule here are explicit reconstruction choices.

Grounded camera anchoring, shorter jump arcs, fixed-direction enemy bursts with a firing cue, finite ranges, armor resistance, stronger HQ/barbette health, and mixed formations implement the reported gameplay corrections. Only the player's C25 Marrugo retains homing. Specific numerical values, wave timing and boss spread angles are authored, not measurements extracted from Flash. No footage, extracted sprites or commercial audio is bundled in the game.

## Combat presentation revision

Revisited the opening and snow-front chapters of the LogixGenic recording. Selected frames at 01:27, 01:37 and 01:42 show the compact three-part HUD, bright electrical impacts and visibly collapsed wrecks. In the snow chapter, a rocket held at shoulder/chest height and cartridge bundles near a destroyed emplacement informed the grip and ammunition art. These were targeted samples, not a new full-length viewing. Food pickups follow the user's explicit health-as-food reference.

The revised commando uses generated armless body frames and separate upper-arm/forearm pieces. Measured per-weapon trigger grips, support grips and muzzle coordinates drive a shared rendering/physics pose, so the wrists follow the gun and bullets leave its visible muzzle. Infantry deaths fall, eject their weapon and fade; armored wrecks collapse with staggered explosions. Voices, impact sounds and a low-health heartbeat are original procedural audio.

New ordinary roles (shield trooper, grenadier, medic, flame trooper) and the four escalating tower patterns are authored gameplay additions requested by the user. They are not asserted to be an exact original roster or exact Flash attack timings. The seven existing reference-based bosses remain. Strict front isolation applies to both armies, towers, aircraft, bombs and splash damage. The player's manually aimed shots remain free to cross fronts. Each front receives the full highlighted allied wave. Existing units stay on their own floors.
# Spacing and death revision — 15 September 2026

Revisited [LogixGenic's original gameplay](https://www.youtube.com/watch?v=W-mOaYlAmWo), including the early destroyed-fort/wreck views at 0:57–1:17 and frame-stepped the Karato Master encounter around 24:11–24:15. The fatal grenade hit is followed by a sharp upward/rightward throw, the health bar disappears and the reward appears. The footage supports a distinct fatal reaction and continued body motion instead of an immediate disappearance. This was targeted inspection, not a claim of watching the entire 92-minute recording or verifying every original death animation.

The revised poses, trajectory values, six-second debris lifetime and 2.5-second commando respawn are authored reconstruction choices. Player deaths share the staged reaction rather than hiding the player sprite. New map dimensions (5,200 world units; 420 between allied and enemy tower neighbors) are the requested larger battlefield, not measurements claimed from the original.

## Weapon and difficulty revision — 15 September 2026

Frame-stepped the [ALX sequence around 1:28–1:29](https://www.youtube.com/watch?v=W-mOaYlAmWo&t=88s). One shot at 1:29 spans nearly the entire visible battlefield with several thin, jagged white strands; the next frames show the discharge gone and the gun raised. This is a brief line discharge, not the travelling cyan bolt used in the previous version. The revised ALX applies its penetrating hit immediately and leaves a fixed 0.11-second braided flash. Its range, two-target limit, damage and exact timing remain authored balance values. The earlier observation recorded only “jagged electricity” and missed this important distinction.

Also stepped the [industrial encounter around 24:09–24:10](https://www.youtube.com/watch?v=W-mOaYlAmWo&t=1449s): Moonshadow launches a spread of light-colored capsule-shaped rounds, followed by separate bright impacts. Around 24:18–24:19, the Dragon Destructor is equipped amid large orange/white explosive bursts. Opening frames around 0:38–0:39 show the rocket launcher, heavy barrel movement, and short yellow/white army muzzle flashes. These observations inform distinct capsule grenades, rocket exhaust/backblast, a round orange Dragon projectile, short conventional tracers, weapon-family recoil/recovery, and shotgun support-hand cycling. The contact sheets are original rendering, not copied video frames. Not every weapon has been independently verified shot-by-shot; exact Flash timing, art and recoil are not claimed.

Fortification guns now rotate separately from their stationary buildings using masked portions of the existing generated atlas. The same measured port transform starts each projectile at the visible barrel, including alternating ports and ballistic mortar launch angles. Target snapshots stay fixed during a volley. The ALX visual is fixed at the shot's origin; it does not follow subsequent mouse movement.

Requested balance changes are explicit reconstruction decisions: allied wheeled armor damage is reduced 28%, medium tanks 32%, heavy tanks 35%, and assault guns 25%. Enemy vehicle damage is preserved at Mission 1 and gains campaign scaling. Boss HP gains 35% at Mission 1 through 80% at the final mission; boss damage gains 35% through 92%, including Samurai radial shots. Every front's innermost siege tower and HQ gain additional health and damage. Later missions increase enemy HP, damage, and reinforcement frequency. Heavy player hits now scale before a survivable per-hit cap, so these increases are observable in combat.


## Front controls and specialist enemies — 15 September 2026

This revision implements the user's explicit control and framing choices: adjacent fronts are 440 world units apart, a single W/Up press hops on the occupied front, and a second press within 280 ms climbs exactly one front. A late second press does not climb, the top front cannot be exceeded, and pausing clears the pending double tap. Ordinary jumps keep the ground visible; deliberate climbing/dropping moves the camera continuously between floor anchors. The settled view shows at most a thin strip of the front above. These are authored control/geometry values, not newly measured Flash values.

All hostile fortifications block projectiles, including the ALX discharge and Dragon/Precision penetration. Their collision width follows the generated structure art. Impacts appear on the first structure's surface and the beam/projectile ends there; penetration through ordinary troops remains. Explosions can still reach nearby targets within their splash radius.

Three additional ordinary enemies are original extensions requested by the user, not claims about the original Flash roster: a hooded marksman with a scoped MK-150, a rust-armored jetpack raider, and a yellow-suited sapper. Marksmen kneel, advertise a committed shot with a red line, retreat at close range, and lose their charge when hit. Raiders unfold into short strafing runs, fire a fixed spread and drop a ballistic satchel with a landing cue. Sappers kneel to plant mines, can be interrupted, and withdraw after planting. Mines have an arming delay and an audible/visible trigger warning; jumping clears them and gunfire can destroy them. Every new attack and blast respects its front. The seven reference-based bosses are unchanged.

The built-in image generator produced one 1536×1024 RGBA atlas with 18 body/arm cells and six mine, satchel and jetpack props. The original pixels are preserved. Bounds accommodate uneven cell placement; measured shoulder sockets and limb anchors attach painted arms to the weapons. The first three rows retain their own identity through articulated death, with thrown weapon/pack debris. Running uses standing/stride frames; the two generated stride variants are similar. The final generation prompt is saved in `art-prompts/enemy-reinforcements.txt`, the atlas in `../dist/assets/enemy-reinforcements.png`, and the reproducible crop/rig mapping in `../scripts/map-reinforcements.mjs`. New sniper reports, jet bursts and mine warning beeps use the existing original procedural sound system.


Campaign verification exposed three interactions fixed alongside the requested work: explosion falloff now shares the new tower collider, Recruit/Veteran heavy-hit caps retain their selected damage multiplier, and deployed units earn full owned-unit combat income to fund replacements. Passive fort damage still earns one quarter of that income. Cosmetic randomness is isolated from combat so changing sparks or death variation does not reroll aim and rewards. These are authored balance/engine decisions, not new claims about the original Flash game.

### Current authored siege and reward changes — 15 September 2026

The latest user-directed revision supersedes the prior shared combat-income rule: player contribution is now required for any kill reward, and neither hits nor elapsed time pay money. New enemy counterattacks, blast radii, repeated boss timings and contribution rewards are authored gameplay decisions responding to the user's feedback, rather than claims about exact mechanics of the Flash release. Existing original vehicle art is articulated for aiming. A new generated siege-effects atlas supplies missile bodies, exhaust, explosions and damage decals; its prompt and observed grid are preserved in `art-prompts/siege-effects.txt` and `art-prompts/siege-effects-source.json`.
