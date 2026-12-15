# Commando Assault

The Karato Master brings his hands together. A blue orb flies straight at you. Face it and tap **V** just before it hits to send it back.

Lead Jack or Mary across **five fronts** in this unofficial arcade game inspired by *Commando Assault* on Miniclip. Drive the boss back at your front line, break through the defenses with your squad and face the same boss again in a three-phase showdown. Every front has its own march and boss theme.

| Grassland Front · Armored Helicopter | Frozen Front · Sling Raider |
| :---: | :---: |
| [![Jack fires a bolt of lightning from a trench as the helicopter sweeps over his squad at sunset.][grass]][grass] | [![Jack leaps over allied cavalry as Sling Raider fires ice from its stinger.][ice]][ice] |
| **Volcanic Siege · Hell Bearer** | **The Last Stand · Warlord Samurai** |
| [![Jack dodges two eruptions in midair as Hell Bearer draws fire into its jaws.][siege]][siege] | [![Under an eclipse, the Warlord Samurai draws both swords as Jack and two tanks hold the gate.][samurai]][samurai] |

[grass]: docs/screenshots/grassland-front.webp
[ice]: docs/screenshots/frozen-front.webp
[siege]: docs/screenshots/volcanic-siege.webp
[samurai]: docs/screenshots/warlord-samurai.webp

## Play locally

With [Node.js](https://nodejs.org/) 20.11 or newer, run the following commands.

```sh
git clone https://github.com/Sakshamg16/commando-assault.git
cd commando-assault
npm start
```

Open [the game](http://127.0.0.1:4173/) in a desktop browser and choose **Deploy to the front**. To try any mission without changing your campaign record, use **Mission Select → Practice**.

| Action | Controls |
| --- | --- |
| Move, roll, sprint | **A / D** to move, double-tap to roll, hold **Shift** on secured ground |
| Jump, crouch, change roads | **W / S** to jump or crouch, double-tap to climb or drop |
| Attack | Aim and fire with the mouse, tap **V** for melee or a parry |
| Switch weapons | **1–6**, **Q / E**, **Ctrl** or mouse wheel |
| Manage gear | **R** to reload or accept a pickup, hold **G** to drop a gun |
| Call support | **Space** sends the selected squad to every road, **X** calls a flyby at 50 kills and assists |
| Pause and display | **Esc / P** to pause, **F** for full screen |
| Audio | **N** or the music note toggles front music, **M** or the speaker toggles all sound |

## Break through

- **Stay near your squad.** Green chevrons mark allies who fight harder beside you. Help take down a tower and reach its ruins to raise a green flag. Your next squad can join you there while the route stays clear.
- **Drive the boss back.** Cross your outer defenses or breach a tower to start the first fight. Empty the gold **Repel** bar to make the boss retreat. Land a hit yourself in each fight before your squad can damage the boss’s health.
- **Finish the fight.** In Missions 1–4, expect the boss on the road to the last HQ as you close in or break its defenses. In Mission 5 the Samurai returns at the gate after all three HQs fall. You need both the boss and the HQs down to win. Break the amber bolt, then aim for the blue core.
- **Choose your route.** In the Military Complex, destroy generators to silence sentries. In the Last Stronghold, taking the upper, middle or lower HQ cuts off aircraft, armor or artillery across all three roads.

Earn a star for victory, another for winning without losing a life or retrying a checkpoint, and a third for beating that mission’s challenge. Stars carry over between runs and unlock **12 cosmetic rewards** in the Field Locker.

### Saved progress

Winning outside Practice records the clear, stars, high score and next unlocked mission in your browser’s local storage under `commando-assault-v1`. Return with the same browser profile and site address, including the port if playing locally. Clearing site data removes the record. Checkpoints only last for the current attempt and disappear on reload.

[Soundtrack](docs/music-direction.md) · [Playtests](docs/verification.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE)
