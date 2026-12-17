# Game verification

## One checkpoint retry per level · 17 December 2026

Chromium, Firefox and WebKit passed the retry checks in the first mission. The browser tests triggered deaths and HQ losses, then used the on-screen controls. Pause and defeat shared one retry. Defeat before the first checkpoint or after spending the retry offered a full restart. The [campaign tests](../tests/campaign.test.mjs) also checked that ordinary respawns preserve live progress and that entering the Last Stand cannot restore a spent retry.

The [recovery runs](../scripts/checkpoint-balance.mjs) cleared every mission on every difficulty at least once. These results describe the scripted runs only.

| Difficulty | Attempts | Wins without a retry | Wins after one retry |
| --- | ---: | ---: | ---: |
| Recruit | 15 | 15 | 0 |
| Regular | 15 | 13 | 1 |
| Veteran | 25 | 12 | 6 |

The separate 40-run balance check recorded 10/10 supported wins on Recruit, 8/10 on Regular and 4/10 on Veteran. The star challenge runs earned all 15 stars.

## Two boss encounters per mission · 15 December 2026

Chromium and WebKit both finished all five missions on Regular using the [campaign driver](../scripts/driver.mjs) with seed 42, fixed 60 Hz simulation steps and accelerated rendering. Each mission had exactly two appearances of its signature boss. The commander damaged the boss in each fight and saw all three phases on the return. Neither run needed a checkpoint retry.

| Mission | Opening clash | Final fight | Mission clock |
| --- | ---: | ---: | ---: |
| Grassland Front | 12.9 s | 48.2 s | 147 s |
| Frozen Front | 15.7 s | 80.8 s | 215 s |
| Military Complex | 14.8 s | 121.0 s | 333 s |
| Volcanic Siege | 11.2 s | 53.3 s | 257 s |
| The Last Stronghold | 14.0 s | 62.7 s | 318 s |

Fight times count active combat near the boss. Crossing the outer defenses or a breach on either side starts the first clash. In Missions 1–4, the return depends on the last HQ, its defenses and the commander’s position. The Samurai returns in the courtyard. Destroying every HQ early still leaves both encounters mandatory. The [campaign](../tests/campaign.test.mjs), [roads](../tests/fronts.test.mjs), [rush](../tests/game.test.mjs) and [finale](../tests/finale.test.mjs) tests cover these triggers, lane changes, rewards and retries.

After Mission 1, a fresh tab and a reload in each browser showed Mission 2 available and Mission 3 locked. After Mission 5, reloading restored the same stars. The [save code](../dist/app.js) stores [campaign records](../dist/record.js) in local storage. Retrying uses a separate [in-memory checkpoint](../dist/checkpoints.js).

### Repeatable checks

- `npm run check` validated 66 modules, 21 images and 274 atlas cells. All 258 tests passed with `npm test`.
- `npm run balance:check` covered 40 runs. Supported clears were 10/10 on Recruit, 8/10 on Regular and 4/10 on Veteran. All five unattended squads and all five solo runs lost.
- `node scripts/regular-balance.mjs` paired four seeds with and without evasion. With evasion, average health lost rose across missions from 2.02 to 3.51, 4.24, 4.72 and 5.65 bars.
- `npm run balance:recovery` covered 55 attempts with up to four retries per run. Recruit cleared 15/15, Regular 15/15 and Veteran 22/25. Twelve clears required checkpoint recovery.
- `npm run balance:bosses` covered 120 isolated final fights. `npm run balance:stars` earned all 15 stars and 12 cosmetics. The Frozen Front replay uses seed 91 for a deathless orb reflection on the revised route.

## Previous campaign · 14 December 2026

This version had one three-phase encounter per mission. The final assault starts on three roads and ends in a single courtyard. Each boss changes tactics near 68% and 34% health. An attack that has already started can finish before the change.

### Browser playthroughs

Scripted runs in Chromium, Firefox and WebKit completed the campaign on Regular. They used the [campaign driver](../scripts/driver.mjs) at the game's fixed 60 Hz, advancing multiple steps between rendered frames. All three finished with one life and 12 of 15 stars. The fourth mission took a checkpoint retry. Reloading the page preserved the stars. A separate Recruit run earned all 15, then equipped Honor Guard, Aurora and Gold Crest after reloading.

| Front | Winning mission clock | Active boss time | Commander share of boss damage | Stars |
| --- | ---: | ---: | ---: | ---: |
| Grassland Front | 162.1 s | 54.4 s | 84.5% | 3 |
| Frozen Front | 184.0 s | 51.6 s | 69.8% | 3 |
| Military Complex | 259.6 s | 53.8 s | 89.8% | 3 |
| Volcanic Siege | 379.1 s | 84.3 s | 97.6% | 2 |
| The Last Stronghold | 376.8 s | 63.6 s | 98.7% | 1 |

The mission clock rewinds to the saved milestone on retry. Active boss time counts only periods when the commander is alive, nearby and on the same road. Damage share uses credited damage divided by the boss's maximum health. Squad composition, equipment and terrain affect individual encounters. The mission clock is independent of wall time.

Separate keyboard and mouse tests exercised menus, both audio toggles, movement, weapon swaps, discards, pausing, retries and Practice. The armory and field manual were also checked without the simulation driver in all three engines. In Chromium, real-time samples of the title, five marches and five boss themes had no clipped samples. The highest peak was 67% of full scale in this capture. See the [soundtrack notes](music-direction.md).

### Repeatable checks

Run from the repository root with Node.js 20.11 or newer. The counts below describe scripted trials. They measure specific strategies and seeds, so human players may see different results.

| Command | Result |
| --- | --- |
| `npm run check` | Validated 66 modules, 21 images and 274 atlas cells. |
| `npm test` | 255 tests passed. |
| [`npm run balance:check`](../scripts/verify-balance.mjs) | 40 runs. Supported clears were 10/10 on Recruit, 8/10 on Regular and 2/10 on Veteran. The five solo and five unattended Regular runs all lost. |
| [`node scripts/regular-balance.mjs`](../scripts/regular-balance.mjs) | 40 runs on four paired seeds. With evasion, mean health lost rose from 2.10 to 3.17, 3.63, 4.61 and 6.00 health bars. This includes health restored by food and respawns. |
| [`npm run balance:recovery`](../scripts/checkpoint-balance.mjs) | 55 clears including retries. Sampling controls every 133 ms with up to 18 pixels of aim error gave 15/15 first-attempt wins on Recruit and 13/15 on Regular. A separate, faster Veteran policy with precise tower aim won 8/25 on the first attempt. All other runs needed one or two checkpoint retries. |
| [`npm run balance:stars`](../scripts/replay-balance.mjs) | Five Recruit victories without deaths or retries earned every challenge and unlocked 12 cosmetics. |

### Boss comparisons

[`npm run balance:bosses`](../scripts/boss-balance.mjs) uses 12 paired seeds per boss. Running `node scripts/boss-balance.mjs 48` expanded this to **480 encounters**. Each pair uses the same starting positions on Regular, once with evasive movement and once without. The driver has a full mission loadout and ammunition refills. There are no squads, patrols or terrain hazards in this comparison. The 45–90 second target applies to mean active combat with evasion.

| Boss | Phase one → two → three | Mean time | HP lost with evasion | HP lost without evasion |
| --- | --- | ---: | ---: | ---: |
| Armored Helicopter | Strafing run → missile barrage → damaged low pass | 51.9 s | 188 | 460 |
| Sling Raider | Stinger volley → burrow → deep freeze | 54.9 s | 253 | 797 |
| Doomtraxx | Artillery → defensive drones → exposed core | 57.3 s | 414 | 746 |
| Hell Bearer | Fire breath → aerial dive → eruptions | 71.7 s | 914 | 1,281 |
| Warlord Samurai | Energy sweeps → twin swords → charges | 73.9 s | 977 | 1,041 |

### What to check when changing combat

1. [Squads](../tests/squads.test.mjs) send two to five units per road. Nearby allies receive a bonus. Bosses punish clusters and limit new squads to one or two per road every ten seconds.
2. [Campaign progression](../tests/campaign.test.mjs) covers physical armor, varied defenses, enemy limits, supplies, checkpoints and restoring the Last Stand without duplicating the escort.
3. [Movement](../tests/movement.test.mjs) covers double taps, roll recovery, secured ground and the slow-motion damage window.
4. [Enemy counters](../tests/counters.test.mjs) cover the blue orb, lunge, second slash, hook, shield, heal, coolant chamber and explosive pack.
5. [Boss phases](../tests/boss-phases.test.mjs) check warnings, openings, projectile origins and camera framing. [Sword tests](../tests/warlord.test.mjs) follow the hands and blade tips through phase changes.
6. [Battlefield effects](../tests/battlefield.test.mjs) check collapsing towers, aircraft impacts, persistent damage, snow, reactions and reward text.
7. [Terrain](../tests/terrain.test.mjs) covers trenches, ice, generators, vents, elite formations and all six orders for taking the linked HQs.
8. [Streak tests](../tests/streaks.test.mjs) verify participation, all five milestones, radio, timing and air support.
9. [Armory tests](../tests/arsenal.test.mjs) cover 24 weapon identities, reloads, seven impact materials, four rare abilities and discarded ammunition.
10. [Campaign records](../tests/record.test.mjs) cover challenge stars, independent replays, older saves, Practice and cosmetic-only rewards.

<details>
<summary>Earlier builds and historical playtest results</summary>

These notes describe previous versions. The old repeating boss timer, armor rules, starting formations and performance figures are retained here for comparison.

## The Stronghold and the Last Stand · 14 December 2026

Mission 5 now starts with three fronts. Each has four towers, a headquarters and a different pair of returning specialists. Destroying the third HQ triggers a 4.3-second entrance at the eclipse gate. A gong, brass and a drum roll lead into the Samurai theme. The Samurai and three elite guards fight on a single front with no further enemy waves.

The healthiest surviving allied HQ becomes the camp. The foremost surviving ground unit on each front can follow the commando. The transition preserves lives, funds, score and equipment, restores up to 40% of maximum health and brings ammunition up to at least half capacity. Waves take 10 seconds to regroup in the courtyard. The blue center of each Samurai sweep follows a fixed path through troops. Ordinary shots still hit the escort.

All 151 tests and the static checks passed. The [finale tests](../tests/finale.test.mjs) cover each possible last HQ, pausing, defeat and respawn at the breach, the courtyard handoff, the music and dodging behind armor. The [campaign check](../scripts/verify-balance.mjs) now requires Mission 5 victories to include contributions at all three HQs, both Samurai patterns and a one-front finish.

Across 40 campaign simulations, supported runs won 10 of 10 on Recruit, 10 of 10 on Regular and 2 of 10 on Veteran. The two Veteran runs in Mission 5 both ended during the siege. The five solo and five unattended Regular runs all lost.

In the [paired Regular runs](../scripts/regular-balance.mjs) for Mission 5, the driver won with evasive movement in 330.7, 341.8, 380.4 and 413.7 seconds. It lost all four with evasion disabled. In a separate Veteran comparison on seed 2026, aiming at the body ended in defeat after 315.9 seconds. With `interruptAim` set to `precise`, the [same driver](../scripts/balance.mjs) interrupted seven tower volleys and won in 452.1 seconds with one life left. Precise aim still lost on seeds 42, 91 and 19. These scripted runs compare strategies on the same seeds. They do not estimate human win rates.

Chromium completed Mission 5 in Regular Practice in 346.7 seconds of game time with one life left. The run used scripted keyboard and pointer input, up to 3× speed for the siege and normal speed for the entrance and duel. The commando lost two lives during the siege. The final fight took about 19 seconds and the commando stayed at full health in all 40 samples. Two waves joined the escort in the courtyard. A separate UI check paused and resumed the entrance, restarted the mission with three HQs and verified that a Practice victory returned to Mission Select without changing campaign progress.

## Title music · 14 December 2026

The opening theme [Colours at Dawn](../dist/score.js) runs for 48 bars in 6/8 at 96 dotted quarters per minute. It loops once a minute. The horn call returns with full brass after a quieter flute passage. The five mission themes and their volume settings are unchanged.

Chromium played the theme on load when autoplay was allowed. With autoplay blocked, both **Play Theme** and opening a briefing started it. The same playback continued through the menu screens. Each mission took over at deployment, stayed silent in pause options and returned to its own music on resume. Saved mute and zero music volume stayed silent across reloads.

All 144 tests and the static checks passed. Stereo renders of the complete loop at 44.1 kHz had no clipped samples at either the default or maximum music setting.

## Five mission playthroughs, boss attacks and battle music · 13 December 2026

All 142 tests passed with `npm test`. The static check validated 33 JavaScript modules, 21 images and 274 atlas cells. The [combat tests](../tests/combat-pressure.test.mjs) cover every front, all seven follow-up moves, patrol effects, mounted firing and planted hooves.

Gold armor accounts for 25% of each enemy HQ and 48% of each boss. Commando damage counts toward the breach from the first hit. Troops can deal the finishing blow once the gold is gone. Their siege damage falls when the commando leaves. A concentrated allied volley can remove at most 4.8% of a boss’s maximum health. This allowance replenishes at 2.7% per second.

The first boss normally arrives at 2:30. If the last enemy HQ falls first, the countdown shortens to at most six seconds. Later arrivals use the same mission boss on an available front and gain 5% health per arrival, up to 10%. Victory requires the first boss and every enemy HQ to fall.

When a boss falls, the next commando hit on an enemy HQ with living troops on that front starts a 15-second double damage bonus against HQs. A bugle and a gold timer signal the opening. Changing fronts before that first hit costs no time on the bonus. A fallen commando can also regroup behind a friendly tower already passed on a supported front. An enemy breakthrough can cut off that route.

### Browser playthroughs

Two passes through all five missions used Regular difficulty in Practice mode in Chromium, with scripted keyboard and pointer events. Both used the normal boss timer, health, money and reinforcements. The second pass included changes to movement, weapon selection and aim as well as the game changes. The times below measure each entire mission in game time.

| Mission | First run | Replay | Lives left on replay |
| --- | ---: | ---: | ---: |
| Grassland Front | Victory 3:33 | Victory 3:13 | 3 |
| Frozen Front | Victory 4:28 | Victory 3:44 | 3 |
| Military Complex | Victory 4:06 | Victory 4:30 | 2 |
| Volcanic Siege | Defeat 6:39 | Victory 4:41 | 3 |
| The Last Stronghold | Defeat 5:24 | Victory 3:09 | 2 |

The first runs on Volcanic Siege and The Last Stronghold stalled at the HQ after the first boss died. On the replay, the Terminator brought down Hell Bearer in about seven seconds. That prompted a new heat shield. In a follow-up with the same weapon, the fight lasted about 15 seconds and Hell Bearer launched three volleys. The replay results above predate the shield, final Military Complex tuning and the requirement for allied troops to activate the HQ bonus and forward respawn. The balance checks below use the final rules.

### Where attacks begin

Sling Raider curls its tail at three joints. The animation and the simulation use the same [joint positions](../dist/boss-motion.js). At launch, the game records the position of each stinger. The shard continues to its marked landing spot as the tail recoils. A trail of frost leads into a cluster of crystals that grows and shatters on impact. Hell Bearer uses the same flight timing system for fire from its jaw. The [boss tests](../tests/boss-patterns.test.mjs) check the launch and landing positions and the timing of the hits.

Watch the helicopter’s rotor for the gust, Doomtraxx’s alternating barrels for the next shot and the Samurai’s glowing mask for the energy volley.

### What to watch for

- Jump the Armored Helicopter’s rotor wash after the grenades. It can push you back into the formation.
- Watch the second mark change sides between volleys. Jump Sling Raider’s ground spikes, then duck the ice beam or move between the falling icicles.
- Watch for Doomtraxx’s returning shockwave or a high EMP pulse that can stall vehicles.
- Hell Bearer ignites the vents from the outside in. Jump as the fire waves spread out. Explosions do less damage against the flaming shield. Aim for the jaw or wait for the shield to fade.
- During the Warlord Samurai’s second phase, move between the blades or hit the glowing core during the warning to cancel the strike.

Bosses can return fire for 2.4 seconds after a long-range hit. The retreat test starts the commando 105 pixels beyond each boss’s nominal range, fires while backing up, and checks for a response on the same front. All five bosses respond. Before the fix, this tactic defeated the first two bosses without either attacking.

### Balance results

| Mission | Patrol attack | Regular health bars lost | HP lost to boss, basic | HP lost to boss, reactive | Reactive clear time |
| --- | --- | ---: | ---: | ---: | ---: |
| Grassland Front | Meadow Hornet drops shootable pods | 4.99 | 139 | 59.3 | 10.3 s |
| Frozen Front | Rime Owl slows movement | 6.06 | 383 | 95.7 | 15.1 s |
| Military Complex | Vault Eye fans out three pulses. The center pulse can strike two targets. | 6.45 | 395 | 193.2 | 19.2 s |
| Volcanic Siege | Ash Drake fires bouncing coals | 6.94 | 481.4 | 207.9 | 27.9 s |
| The Last Stronghold | Oni Watcher throws returning discs | 7.82 | 500 | 397.9 | 30.3 s |

The [Regular comparison](../scripts/regular-balance.mjs) uses seeds 42, 91, 19 and 2026 per mission. Health bars measure mean cumulative player damage over a mission, including health restored by supplies and respawns. The driver with evasive movement cleared 20/20 missions. With evasive movement disabled, the driver cleared 10/20. On Volcanic Siege it won four times with evasion and once without it.

The last three columns measure player health lost and encounter length in [isolated boss fights](../scripts/boss-balance.mjs). The two strategies use the same 500 HP commando and the same 24 seeds per boss. Timing and health loss can vary in the campaign because allies and earned equipment change the fight. Reading warnings and aiming at exposed weak points cleared 120/120 fights. The basic strategy cleared 81/120, including nine Hell Bearer fights and no Samurai fights.

The [40-run campaign check](../scripts/verify-balance.mjs) passed. With army support the driver won 10/10 on Recruit, 10/10 on Regular and 4/10 on Veteran. Every win met the commando damage requirement for each HQ and the mission boss. All five solo and five unattended Regular runs ended in defeat. These results describe the scripted strategies and seeds. Human difficulty still needs playtesting.

### Browser and audio

Chromium exercised deployment, all five boss themes, mute, pause, resume and victory. A press and release between frames fired once. Two rapid jump presses climbed one front. The field manual and all five briefings fit the desktop game viewport. A separate check rendered 3,100 combat frames across the five missions with both commandos and reduced motion on and off. All seven boss follow-ups appeared. Instrumented drawing calls had finite coordinates and the canvas state stack balanced after each frame. The four README images are staged encounters captured directly from the game renderer.

Each [mission score](../dist/score.js) runs for 64 bars before repeating. Web Audio synthesizes the instruments, including a [percussion section](../dist/drumline.js) shared across missions.

| Mission | BPM | Musical cues |
| --- | ---: | --- |
| Grassland Front | 132 | Bugle calls answered by low brass over rolling field snares |
| Frozen Front | 116 | A descending violin line over climbing cellos, chimes and timpani |
| Military Complex | 144 | Staggered metal strikes and clipped trombone phrases |
| Volcanic Siege | 152 | Galloping strings and drums with a brass melody |
| The Last Stronghold | 126 | Flute calls over a five-stroke taiko pattern and plucked strings |

Changing fronts adds parts without restarting the music. Approaching a fort brings in heavier drums and brass. Each boss has a separate theme that intensifies at half health. Sustained fire and overlapping explosions fade back during boss warnings so the warning and the music stay audible. Five stereo renders at 44.1 kHz with maximum music and effects settings, sustained fire, explosions and boss cues had no clipped samples. Device playback and other browsers remain untested.

## Earlier December checks

The local release uses browser ES modules, Canvas 2D and Web Audio. Its server and checks use Node's standard library. The browser loaded Mission 1 from the local menu and deployed its opening 17-unit wave with Space. A separate HTTP check compared every served game file with the checkout and confirmed that a malformed URL and a missing asset both leave the server able to serve the menu.

The balance suite runs the same 60 Hz combat simulation as the browser. On each of the five missions, it drives the commando through movement, front changes, aiming, firing, collecting supplies and dispatching reinforcements. Seeds 42 and 91 are reused on every difficulty. Each mission also has a Regular solo run and a Regular unattended run that buys one opening wave and spends the rest of the mission idle. All runs start with normal mission resources.

The previous settings gave the supported driver zero victories in the five baseline Regular runs. The local release adjusts enemy durability, incoming damage, reinforcement intervals and bounties. Bombs now apply difficulty scaling consistently with bomber gunfire. To keep troops relevant, a commando attacking a fort deals 65% of normal structure damage until living allied troops are within that fort's range on the same front. The third mission now starts with $65,000 to cover its three fronts. Extra medium tank reinforcements rotate between fronts.

On 7 December 2026, all 66 regression tests and the asset checks passed. All 40 simulations reached victory or defeat within the game-time limit. Each cell below counts wins out of the indicated number of runs.

| Mission | Recruit with army (2) | Regular with army (2) | Veteran with army (2) | Regular solo (1) | Regular unattended (1) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 2 | 2 | 2 | 0 | 0 |
| 2 | 2 | 2 | 0 | 0 | 0 |
| 3 | 2 | 1 | 0 | 0 | 0 |
| 4 | 2 | 2 | 0 | 0 | 0 |
| 5 | 2 | 2 | 1 | 0 | 0 |

### Samurai encounter and adaptive audio

After the encounter revision, all 70 tests and 40 playthroughs passed. On Regular, the Samurai survived 41.2 seconds after arrival with seed 42 and 37.1 seconds with seed 91. The earlier runs finished the entire mission 11 and 13 seconds after its arrival. Both new runs saw at least four complete volleys in each phase. Two additional Regular seeds (19 and 2026) saw both patterns and cleared the encounter in 30.5 and 39.6 seconds. Each supported final-mission result in the JSON report now records the boss lifetime and the completed volleys per phase.

The Veteran victory on mission 5 in the earlier table became a defeat. The new supported outcomes were 10/10 Recruit, 9/10 Regular and 2/10 Veteran. All five solo and unattended Regular comparisons still lost. Focused tests cover both directions of approach to the exposed port, fixed projectile bearings, same-front support cues and music transitions including alarm priority. Visual checks used the game renderer. Audio event and scheduling checks do not measure perceived loudness on a player's speakers.

The results describe this scripted strategy and these seeds. Human difficulty, audio playback on different devices and cross-browser behavior require separate playtesting.

### Reinforcements on every front

In Mission 3 practice mode, selecting wheeled armor and pressing Space once deployed 51 troops and reduced funds from $65,000 to $45,000. The HUD showed 17 per front. Automated tests compare the exact roster on every front for each of the eleven tiers in all five missions. They also cover a cleared front, a front with a lost allied HQ, insufficient funds and repeat input during cooldown.

The balance check compares the commando's damage to combat on their current front, plus any shots they land across fronts. Allied damage elsewhere still counts toward the army's campaign total. Every supported victory must spend some money earned in combat on reinforcements, and an opening wave left unattended must lose each Regular mission. In the 40 simulated playthroughs, supported runs won 10/10 on Recruit, 10/10 on Regular and 6/10 on Veteran. All five solo runs and all five unattended runs lost. The lowest commando share on their active front in a winning run was 28.6%.

### Siege interrupts, repair trucks and weapon swaps

A direct player shot at the exposed gold cap can cancel an enemy siege tower's rocket volley during the final 0.85 seconds of its wind-up. The jam lasts for the tower's normal 3.3-second recovery. Its next volley is shielded until it finishes. The cap uses the same world coordinates for aiming, collision and drawing. Tests cover both directions, direct rockets, the ALX beam, nearby explosions, allied fire and the protected volley.

Run `node scripts/interrupt-balance.mjs` to compare three aiming policies with seeds 42 and 91. In the one-minute encounter the commando has a rifle, a fixed firing position and replenished health and ammunition. Each tower fired 11 volleys against body aim, 7–8 against approximate aim and 6 against precise aim. The campaign trials use regular mission resources. Across missions 1–3 on Regular, each policy won its six runs. Mean clear times were 207, 198 and 200 seconds respectively. A body shot policy can still land a stray pellet on an exposed cap. On the Veteran finale, body aim won one of two runs and both cap-aiming policies won two. The approximate policy scored zero jams in those two wins. These small samples distinguish aim timing from overall outcomes only in the controlled encounter.

Military Complex sends a repair crew from a living enemy HQ to a damaged tower on a different front from the player. The wrench on the map shows the outbound truck and stays visible during the four-second repair. One delivery restores up to 18% of the tower's maximum health. Both interception and successful delivery were exercised. A browser test with a filled rack confirmed that pressing R and clicking the offer each exchanged the named guns and returned focus to the battlefield.

An initial campaign run cleared missions 4 and 5 solo on Regular, including a final mission with zero jams. Unsupported player shots against an enemy HQ now deal 45% of normal structure damage (previously 65%). Same-front army support restores full damage. Veteran reinforcement and counterattack intervals use a multiplier of 1.16 (previously 1.24). The final 40-run suite passed. Supported runs cleared 10/10 on Recruit, 10/10 on Regular and 9/10 on Veteran, up from 6/10 on Veteran before this revision. All five Regular solo and all five unattended runs lost.

### Rifle bursts and mortar locks

The target-practice fixture fires 90 rounds at an eight-pixel mark 350 world units from the player. With seeds 42 and 91, three-round bursts hit all 90 times with both rifles. Holding the trigger hit 25 and 33 times with the SG-200 and 28 and 38 times with the MK-150. Firing in bursts took 14.7 seconds with the SG-200 and 13.7 with the MK-150, compared with 8.9 and 7.4 seconds for continuous fire.

In a matched Regular encounter on Frozen Front, a tank took 95.2 damage from a mortar salvo when the player held position. Starting beside the same tank and running ahead drew the lock onto the commando, who escaped the blasts. The tank took 33.9 damage. The checks follow all three shells after launch, including a separate case where the target leaves contact after lock. The game renderer was checked at both stages of the warning and at both extremes of rifle spread. The audio test checks the two-tone cue and mute.

All 40 campaign simulations passed their balance checks. With army support, the scripted player won 10/10 on Recruit, 10/10 on Regular and 5/10 on Veteran. All five Regular solo runs and all five unattended armies lost. In the one-minute siege encounter, precise aim still held the tower to six volleys versus eleven for body aim on both seeds.

### Themed enemy formations

Seven encounter tests cover the Outrider's interrupted charge and airborne dodge, frozen tracks with a working turret, thaw immunity, shooting the exposed coolant tank from either side, the barrier's projectile collision and retrieval, and the damage from intercepting slag over each army. They also check front isolation, deployment from surviving HQs, the repair convoy's escort and the interval between the two warnings on the final front.

The 40 campaign checks passed. In ten supported runs per difficulty, the scripted player won ten on Recruit, ten on Regular and six on Veteran. All five Regular solo runs and all five unattended armies lost. During tuning, a Regular army could destroy the cryo tank before it attacked. Advancing during the pump charge let it reach the spray and vent stages in the Frozen Front seed 42 run.

All four encounters were inspected with the game renderer. A browser practice run on Frozen Front loaded the new sprite sheets, deployed medium tanks on both fronts and reached a cryo tank in combat.

### Armored Helicopter

The 60 Hz encounter tests check both launcher positions, alternating fire, arcing trajectories and a committed four-round salvo. A stationary pair of allied troops takes splash damage, a moving player can escape, and troops on the adjacent front keep their health. The flight test follows a full change of direction in each direction and checks acceleration and bank on every frame. [Encounter tests](../tests/helicopter.test.mjs)

A local browser encounter recorded four launches in 153 frames. An advancing allied tank fell from 3,053 to 2,925 HP. The browser rendered the open cabin and its crew without console errors. The 40 campaign simulations also met the existing participation and difficulty checks across all five missions.

### Regular campaign difficulty

Each row compares the same army-supported commando on seeds 42, 91, 19 and 2026. The health columns count cumulative health-bar losses across the whole mission, including health later recovered from food or respawns. The last column uses the same controller with projectile-dodging jumps and movement out of blast markers disabled. It still fires, deploys, collects supplies and changes fronts.

| Front | Health bars lost before | Health bars lost after | Clears with dodging | Clears without dodging |
| --- | ---: | ---: | ---: | ---: |
| Grassland | 4.44 | 4.17 | 4/4 | 4/4 |
| Frozen | 4.02 | 4.99 | 4/4 | 4/4 |
| Military Complex | 4.87 | 5.34 | 3/4 | 2/4 |
| Volcanic Siege | 4.25 | 7.44 | 4/4 | 1/4 |
| Last Stronghold | 4.47 | 7.81 | 4/4 | 3/4 |

The baseline controller lost a life in four of its 20 runs. After tuning, it lost a life in 15 of 20. Across the last two missions the controller cleared eight runs with evasive movement and four without it. Mission 4 is a longer three-front siege. Mission 5 concentrates the fighting on one front. Four seeds per stage give a repeatable comparison, with human clear rates still unmeasured.

On Regular and Veteran, eligible forts can release one local reserve section behind their front line. The sections progress from a shield and outrider to mixed armor, infantry and specialists. Later sections can exchange an escort for air cover. From Mission 3, siege launchers alternate their direct volley with two marked rocket barrages. Mission 4 suppressors also use the pattern. Rockets arc over the gap, with the solid mark firing first. On the final front a surviving forward tower can spot for the mortar, fighters respond to allied air deployments, and an isolated commando can draw an interception team. Field rations restore 38%, 34%, 30%, 26% and 22% health by mission. Food from a fort or boss restores 40%.

Run `node scripts/regular-balance.mjs` for the 40 paired runs, or append a mission number to compare one stage. The existing `npm run balance:check` also exercises Recruit, Veteran, solo play and an unattended army. [Encounter regression tests](../tests/front-defense.test.mjs)

### Five mission bosses

The first scheduled arrival at 2:30 is the named boss for that mission. Clearing every enemy headquarters early displays its countdown. Winning also requires defeating that boss. If the fight continues for another 2:30, reinforcements can arrive on a free front.

The isolated Regular benchmark runs each encounter on 24 seeds with two player strategies. Both use 500 HP, an Avenger with replenished ammunition and ordinary movement, weapon and collision code at 60 Hz. Each fight ends on the first death. Both strategies adjust their distance and fire. The second also reads attack warnings, dodges and aims at the Samurai's exposed port during recovery. Each table entry is a mean across the same 24 seeds. [Run the benchmark with `npm run balance:bosses`](../scripts/boss-balance.mjs)

| Mission boss | HP lost with body aim | HP lost reading attacks | Clear time reading attacks |
| --- | ---: | ---: | ---: |
| Armored Helicopter | 29.4 | 28.5 | 7.8 s |
| Sling Raider | 155.8 | 36.3 | 11.1 s |
| Doomtraxx | 157.0 | 120.7 | 15.2 s |
| Hell Bearer | 302.5 | 156.4 | 24.4 s |
| Warlord Samurai | 500.0 | 397.9 | 30.3 s |

Reading the patterns cleared all 120 encounters. Body aim cleared the first four bosses on all seeds and lost all 24 Samurai duels. The benchmark checks increasing health loss separately for each strategy. It also checks increasing clear times for the player reading the patterns.

In a full mission, troops fight on multiple fronts, the player can collect supplies and the boss can take hits before the player arrives. Doomtraxx and Hell Bearer resist allied volleys while attacking and expose their armor during recovery. Direct player shots can damage them throughout. The campaign check records each required boss's name, front, lifetime and defeat in `artifacts/balance-report.json`. [Campaign verification](../scripts/verify-balance.mjs)

Across 40 campaign runs on the final settings, the army-supported player cleared 10/10 on Recruit, 10/10 on Regular and 8/10 on Veteran. All five solo and all five unattended Regular runs ended in defeat. Army strength and position can shorten a particular fight. On the same two supported Regular seeds, Hell Bearer survived 7.9 and 50.1 seconds after arrival.

A separate 40-run Regular comparison paired the two campaign movement policies on four seeds per mission. The evasive player cleared all 20 missions and lost a mean of 4.17, 5.12, 5.58, 7.49 and 7.81 health bars across the respective missions, counting damage recovered with food or a respawn. The four-seed result measures this scripted strategy. [Paired Regular playthroughs](../scripts/regular-balance.mjs)

### Mission music and boss effects

Each mission has a 32-bar arrangement with a stronger percussion layer near enemy forts. The score follows the boss on the player's front, then the surviving mission objective or another live boss. All seven bosses have a theme that builds at half health. The five mission bosses also have sounds timed to their windups and strikes. [Audio regression tests](../tests/audio.test.mjs) cover these transitions, rapid fire, competing fronts, muted channels and the result fanfare.

The audio revision passed 114 tests and static validation. All 40 campaign simulations and 240 isolated boss fights reproduced the outcomes above. The music and effects use Web Audio and draw no random numbers from the simulation.

A local Chromium check brought each mission boss forward to test playback, mute, pause and resume. Separate 44.1 kHz stereo renders combined each boss with sustained fire, explosions and warning cues at maximum music and effects volume. No sample clipped in those five renders. Speaker balance and playback on other browsers still need listening checks.

## Earlier releases

Verified 15 September 2026. Run `npm test`, `npm run check` and `npm run balance:check` from the project directory.

### September automated checks

All 54 deterministic tests pass. Coverage includes every mission/front jump, visible landing surfaces, sustained drill thrust, swept collision, every weapon, ownership and inventory replacement, enemy aim locking, crouch evasion, finite firing ranges, tower health, armor penetration, mixed waves, complete highlighted deployment waves and their single total charge, respawns and all five victory conditions. Large armies cannot evict live HQs during debris cleanup. New checks cover all eleven unit types across front boundaries, projectile and blast isolation, tower pattern order/aim/recovery, shield flanking and guard breaks, medic treatment and interruption, death cues/ejected equipment, low-health heartbeat timing, the six-slot mouse selector, and reinforcement routing to active fronts.

The static check validates eleven JavaScript modules and their local imports, sixteen PNG images, 231 atlas cells, local entrypoint references and the existing hosting manifest. This static project has no dependency installation or compilation step.

### September campaign comparisons

The fixed scripted controller uses normal funds, health, ammunition, rewards, movement, and deployment rules. It gets no extra resources or invulnerability. It collects supplies, switches weapons, follows armor, changes fronts, crouches/jumps, and dodges marked mortar impact zones. It is a simple repeatable policy, not an expert human player.

| Mission | Recruit with army (seed 91) | Lives left | Regular with army | Regular without army |
| --- | --- | --- | --- | --- |
| 1 | Victory at 3:10 | 3 | Victory at 4:36 | Defeat at 3:23 |
| 2 | Victory at 4:03 | 3 | Defeat at 5:04 | Defeat at 3:15 |
| 3 | Victory at 4:35 | 3 | Defeat at 9:02 | Defeat at 3:05 |
| 4 | Victory at 4:35 | 3 | Defeat at 6:14 | Defeat at 3:10 |
| 5 | Victory at 3:17 | 3 | Defeat at 3:04 | Defeat at 1:29 |

Regular uses the previous fixture seeds: 91, 42, 42, 91, 91. The final scripted policy clears all five Recruit missions and the introductory Regular mission. It loses the four later Regular missions, which remain demanding; those outcomes are reported as defeats, not evidence of human completion. Deployed troops contribute 70–92% of total damage in the Recruit clears and 66–83% in supported Regular runs. The mandatory Warlord Samurai is included in the final Recruit victory.

`npm run balance:check` passes the retained progression criteria: five Recruit victories, an introductory Regular victory, substantial army contribution, greater supported combat progress/survival in every Regular mission, and five unsupported Regular defeats. All 15 unaltered final scenario results are written to `artifacts/balance-report.json`. No fixture seeds or acceptance thresholds were changed. These deterministic probes are not a population estimate or a substitute for human difficulty feedback.

### September rendering and browser contracts

Offline rendering uses the actual Canvas game renderer and local sprite atlases. Inspected the revised projectiles, minimap, hover weapon selector, jump apex and mission battlefields. Additional renders show both commando rigs aiming left/right/up/down with recoil, food/ammo pickups, the new enemy roles and low-health treatment. Images can be regenerated with `scripts/render-art.mjs` and a local `@napi-rs/canvas` installation. The bottom deployment controls are DOM content and are therefore absent from the offline canvas images.

The local browser's WebMCP surface registered all five intended tools with their schemas and annotations. Checked mission start, deployments and fund deduction, pause/resume, owned-weapon selection and read-back. After the full-wave correction, the $20,000 preview reported six types and 17 units; the deployment charged $20,000 once and the read-back showed all 17 allied units and one wave deployed. Selecting an empty weapon slot, starting an invalid mission and deploying while paused failed intentionally; funds, inventory and paused time remained intact. This was a focused tool contract check, not a full manual browser playthrough.

The original footage was inspected at the timestamps in `research.md`. Geometry, combat numbers and attack timing remain authored reconstruction choices; no frame-perfect or original-source equivalence is claimed.

## Previous browser check — 14 September 2026

On the local preview, started Mission 3 in practice mode, opened the large current-weapon panel by mouse, selected MC-5 Defender, and pressed Space. The read-back confirmed 23 allied units from nine highlighted types for one $40,000 wave, followed by a successful pause. No campaign progress was modified. This was a focused live interaction check, not a complete manual run through all five missions. Original synthesized audio code was reviewed; it was not compared to an original audio recording.


## Spacing and death revision — 15 September 2026

The six new tests cover mirrored fort separation and camera limits, the full infantry death sequence, explosive versus bullet knockback and impact direction, single landing cues and front-local settling, player death/input/loot/respawn state, aircraft crashes, and removal of a captured HQ’s reinforcement share. Cosmetic landing particles use a separate random stream from combat.

Inspected fresh offline renders of all eight infantry identities at six times, a commando death within the actual battlefield, and all fort positions across three fronts. Six consistent generated identities use five death poses; the grenadier, medic and melee enemies use articulated original sprites. Background clipping uses the existing atlas mask mechanism and the bitmap remains unchanged.

All original balance fixture seeds were retained. Enemy health and damage were preserved; wave intervals increased by 40% for the longer march, and destroying an HQ now removes its front’s reinforcement share instead of redistributing it. No new browser interaction testing was performed for this revision. The new landing sound cue was validated in simulation and syntax checks; no listening comparison or replacement soundtrack is claimed.

## Weapon, hit-feedback and difficulty revision — 15 September 2026

Six added tests exercise reduced allied armor damage and full cohorts; increasing tower/HQ/boss/army stats and wave pressure; actual player damage after caps; muzzle/trajectory agreement in both directions and every tower pattern; instantaneous ALX penetration, single damage application and fixed visual origin; and projectile/melee/splash hit reactions without input lock. All 43 tests pass.

Fresh offline sheets exercise seven fortification rigs at six angles, twelve representative weapon effects, and player feedback at impact, 0.06, 0.13 and 0.25 seconds. Buildings remain stationary while barrel assemblies rotate. The mortar trajectory solves against its moving muzzle and keeps the original target committed through a volley. Existing generated art is reused; no new bitmap or external dependency is required. Static validation covers all eleven modules and their imported local paths.

No browser gameplay QA was performed during this revision. Browser use was limited to the user-requested original gameplay research and the preview/deployment handoff. Reference inspection and its limits are recorded in `research.md`.


## Front controls, fort collisions and specialist enemies — 15 September 2026

Eleven additional tests cover W versus WW, the 280 ms tap window, top/front bounds and pausing, player visibility throughout climbs, clipping of neighboring fronts, exact tower-face projectile and ALX endpoints in both directions, marksman aim/interruption/retreat, raider strafing/ballistic satchels, infantry counterfire against low flying raiders, interruptible sapper planting, mine arming/fuse/jump/shoot counterplay, mine blast isolation, campaign appearances, and new identities settling on their original front after death. Updated the existing movement and explosive penetration expectations to match the requested controls and tower blocking. All 54 tests pass.

Offline inspection covers the occupied-front view, ordinary jump versus WW climb, three specialist identities in standing/stride/attack/impact/fall/landed poses, and all three new attacks together with mines. A detected hovering-raider gun/face overlap was corrected by matching the weapon pose to the tucked-leg hover stance. New atlas references and all 231 mapped cells pass static validation. No browser gameplay QA was performed in this revision.

The final campaign controller retains the previous strategy and fixture seeds. Its input adaptation sends two separate W presses to climb and permits ordinary defensive hops on every front. It still uses ordinary funds, health, ammunition, damage and player actions. The existing completion assertions are retained, so failures are reported rather than hidden by changing seeds or acceptance thresholds.


The new collider tests caught an explosion mismatch: projectiles could contact a widened tower edge while small blast radii still used the old narrower rectangle, reducing or even losing direct-hit damage. Projectiles and splash now use the same bounds, with a dedicated full-impact-damage regression test. Difficulty testing also caught identical capped heavy hits on Recruit and Regular; the cap now retains the selected damage multiplier. Regular's cap is unchanged.


All cosmetic variation (spark counts, smoke, shell casings, pose/death variation and pickup art variants) now uses a separate random stream. A 30-second mirrored combat regression with radically different cosmetic randomness produces identical entities, health, funds, loot decisions and combat RNG. This prevents visual changes from inadvertently changing balance through random-number consumption.


The final economy adjustment removes the quarter-rate combat-income penalty from deployed units; owned troops now earn the same damage income as the commando, while passive fortification income remains reduced. This funds replacements when the larger specialist roster and existing armored formations destroy a deployed wave. A dedicated regression checks player/army reward parity and reduced passive fort rewards. Weapon rewards still require kill drops and collection; no guns or army waves are granted for free.

## Contribution rewards and enemy siege response — 15 September 2026

The current revision replaces the preceding damage-income economy. Only an enemy with positive, applied player damage can pay cash, score, kill credit or supplies when it dies, regardless of whether the last hit is from the player, a deployed unit, a fort or a hazard. Nonlethal damage, unassisted allied kills and waiting pay nothing. Applied damage is tracked through armor and shield reduction. Contributed armor kills provide food and ammunition; corpses and thrown equipment from unassisted kills remain visual debris rather than collectible rewards.

All four tower tiers now cause front-local area damage. Per-hit damage increases through the tiers and headquarters, with the existing campaign multipliers. The final barbette launches six to eight rockets per salvo and the HQ launches eight to ten. Wind-up tracking, limited formation leading, cluster selection and per-port muzzle geometry allow fortifications to hit moving allied troops. A fired rocket never changes trajectory. Ground impacts and range expiration detonate explosive rounds instead of letting them pass harmlessly into terrain. Allied armor damage reductions remain in place.

Ordinary waves add armor sections. Timed counterattacks add tanks, artillery, grenadiers, medics and, against large air formations, a fighter. They require an advancing allied force with sufficient strength, respect a local troop cap and cooldown, and cannot launch from a destroyed HQ. Existing formations retain their front ownership. Boss scheduling cycles the mission roster, is more frequent on Regular, and does not stop after the original roster is exhausted. Scheduled bosses are limited to one per front; the unique final Samurai objective can join an existing escort. Boss width and height are each exactly 1.5 times their former size.

The built-in image generator produced one original 4×4 atlas containing four projectile bodies, four exhaust frames, four blast frames and four damage decals. The 1254×1254 RGBA result is preserved unchanged; per-cell bounds select its usable pixels. Existing painted vehicle barrels are masked and articulated at measured pivots. Offline inspection covers all tank rigs in both directions, missile silhouettes/exhaust, four tower health states, the boss B marker, dimming fort icons and an occupied-front battle. There was no browser gameplay QA or external audio comparison. The distinct boss arrival alarm is checked through the audio event path and honors mute.

The regression suite now contains 63 checks, including reward attribution and non-awards, no passive growth, moving allied targets hit by every tower tier, group blast damage, ground detonation, front isolation, fixed missile trajectories, repeated boss scheduling and dimensions, bounded counters, barrel/muzzle agreement and boss audio routing. Static validation covers 12 JavaScript modules, 17 PNGs and 247 atlas cells.

Campaign probes retain the original fixture seeds. The controller uses ordinary health, ammunition, funds and player inputs, follows pickups through jumps, avoids going inside an enemy HQ for loot, replaces depleted armies and keeps outside the blast radius around friendly armor when its weapon can still reach the target. Recruit retains a complete five-mission victory requirement with both player and army participation. Its health/damage/wave modifiers are more forgiving to accommodate the stronger area attacks. Regular and Veteran retain the full enemy response.

The updated balance contract explicitly tests the requested behavior: a starting army left unattended must lose every Regular mission and earn zero cash, score or drops. It also records active Regular and solo outcomes. Earlier automatic Regular-victory, survival-time and army-dominance assertions are superseded: these were not reliable measures for a revision specifically requiring active contribution and area attacks that punish standing beside allied tanks. Active Regular completion is reported without claiming an automated policy represents an expert player. Full manual campaign balance remains a qualitative playtest question; no human playthrough is claimed.

Final deterministic campaign results (all stated acceptance checks passed):

| Mission | Active Recruit | Deployments | Player / army damage | Active Regular | Solo Regular | Unattended Regular |
|---|---|---:|---|---|---|---|
| 1 | victory 154.3s | 3 | 51% / 49% | defeat 180.2s | defeat 253.1s | defeat 211.7s; $0 earned |
| 2 | victory 243.2s | 4 | 33% / 67% | defeat 164.2s | defeat 204.5s | defeat 220s; $0 earned |
| 3 | victory 382.7s | 8 | 47% / 51% | defeat 123.2s | defeat 188.9s | defeat 200.9s; $0 earned |
| 4 | victory 230.6s | 6 | 43% / 57% | defeat 118.8s | defeat 132.9s | defeat 194.6s; $0 earned |
| 5 | victory 114.3s | 5 | 55% / 45% | defeat 101.3s | defeat 96.8s | defeat 195.2s; $0 earned |

The active Regular controller did not clear any mission in these fixtures. These failures are retained in the report, not represented as verified Regular victories. Campaign victory routing is exercised by all five Recruit completions.

## Boss cadence and tower damage adjustment

Boss arrivals now wait 150 seconds from mission start and 150 seconds after each scheduled spawn, independently of mission and difficulty. The existing one-live-boss-per-front limit can defer an arrival further. The final Samurai occupies the first scheduled slot, replacing its former early time/HQ-damage trigger, and remains required even if its HQ has already fallen. Tower and HQ base damage is reduced by 10% before integer rounding; health, splash radius, salvo counts and progression are unchanged.

All 64 gameplay tests and static validation pass. The cadence regression checks the first and subsequent arrivals across all 15 mission/difficulty combinations, including the unique Samurai slot; victory routing also covers an HQ destroyed before the final boss arrives. The balance campaign table above describes the prior revision and was not rerun for this focused adjustment.

</details>
