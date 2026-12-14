# Commando Assault

The Karato Master brings his hands together. A blue orb flies straight at you. Face it and tap **V** just before it hits to send it back.

Lead Jack or Mary across **five fronts** in this unofficial arcade game inspired by *Commando Assault* on Miniclip. Fight alongside your squad, break through enemy headquarters and take on five bosses that change tactics twice each. Every front has its own march and boss theme.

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
- **Watch the boss.** A last-second dodge slows time and boosts damage. Break the amber bolt, then aim for the blue core. Use **Pause → Field manual** for counters and streak rewards.
- **Choose your route.** In the Military Complex, destroy generators to silence sentries. In the Last Stronghold, taking the upper, middle or lower HQ cuts off aircraft, armor or artillery across all three roads.

Earn a star for victory, another for winning without losing a life or retrying a checkpoint, and a third for beating that mission’s challenge. Stars carry over between runs and unlock **12 cosmetic rewards** in the Field Locker. Campaign progress saves in your browser. Checkpoints last until you leave the mission.

[Soundtrack](docs/music-direction.md) · [Playtests](docs/verification.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE)
