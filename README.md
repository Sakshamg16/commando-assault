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

## How to play

**Losing even one allied HQ ends the mission.** Destroy every enemy HQ, drive the boss back in the first fight and defeat it when it returns.

You get **three lives and one retry per level**. The battle continues when you respawn. Use your retry from Pause or after defeat to return to the latest checkpoint with three lives. Once it's spent, a defeat means restarting the level from the beginning.

| Action | Controls |
| --- | --- |
| Move left or right | **A / D** |
| Jump or crouch | **W / S** |
| Change roads | Double-tap **W** to go up or **S** to drop down |
| Roll or sprint | Double-tap **A / D** to roll, hold **Shift** to sprint on secured ground |
| Aim and shoot | Move the mouse to aim and left-click to fire |
| Melee or parry | **V** |
| Switch weapons | **1–6**, **Q / E**, **Ctrl** or mouse wheel |
| Reload or pick up a weapon | **R** |
| Drop a weapon | Hold **G** |
| Deploy your squad | **Space** |
| Call air support | **X** when ready |
| Pause or resume | **Esc** or **P** |
| Toggle full screen | **F** |
| Toggle music or all sound | **N** for music, **M** for all sound |

[Soundtrack](docs/music-direction.md) · [Playtests](docs/verification.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE)
