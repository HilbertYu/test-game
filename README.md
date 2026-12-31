# Mana Chronicle: Three Shrines

A nostalgic 16-bit SNES Action-RPG inspired by **Secret of Mana (聖劍傳說2)**, built with pure Vanilla HTML5 Canvas, ES Modules, procedural pixel art, and a Web Audio API chiptune synthesizer — zero build step, zero external assets!

**Play Live on GitHub Pages:** https://hilbertyu.github.io/test-game/

---

## Features

- **16-Bit SNES Pixel Art & Lighting**: Crisp `480×270` widescreen pixel graphics with pre-baked procedural sprites, animated water/lava/mana springs, orbiting elemental spirit wisps, Y-sorted rendering, and glowing spell lighting.
- **Secret of Mana Real-Time Action Combat**:
  - **Tap Attack** for snappy combos; **Hold Attack** to charge `0% → 100% (Lv.1) → 200% (Lv.2)` for devastating Cyclone Slashes, Astral Mana Waves, Twin/Giant Piercing Gale Boomerangs, and Mega/Cluster Explosive Eggs!
  - **3 Unlockable Weapons**: **Mana Sword**, **Wind Boomerang** (flies over water & chasms, triggers crystal switches, pulls loot), and **Egg Launcher** (unlocked by defeating the Chicken King; cracks heavy armor!).
  - **3 Elemental Spirits**: **Ember Spirit** (`Fireball` — lights braziers & explodes), **Aqua Spirit** (`Frost Nova` — freezes & slows foes), and **Terra Spirit** (`Heal Light` — golden healing pillar + brief invulnerability).
  - **Iconic Rotating Ring Menu**: Switch Weapons, Spirit Magic, and Items (`Candy` & `Faerie Walnut`) smoothly around your hero.
- **6 Interconnected Areas & Classic Dungeon Puzzles**:
  - **Emerald Valley (Overworld)**: Mana Village with a glowing Mana Healing Spring (full restore + auto-save), 3 stateful NPC side-quests (Elder Rowan, Baker Pippa, Smith Borin), and two open-world bosses.
  - **Earth Temple**: Pushable boulder-on-rune puzzles, crystal switches across chasms, and **Iron Beetle Lord** (crack its armor with Charged Strikes, Egg Launcher, or baiting its roll into pillars!).
  - **Water Temple**: Tide Orb crystal bridge puzzles, rhythmic water-jet hallways, and the multi-segment **Abyssal Sea Serpent**.
  - **Fire Temple**: 4-Brazier ignition puzzle, magma drawbridge, lava geysers, and the three-headed **Infernal Cerberus**.
  - **Mana Sanctum**: Hidden astral arena unlocked once all Three Seals are restored, home to the **Astral Mana Beast**.
  - **Colosseum of Trials (Boss Rush)**: Unlocked after defeating the Mana Beast — face all 6 Guardians in one timed gauntlet!
- **12-Skill RPG Tree**: Invest Skill Points earned from leveling up, chests, quests, and bosses across **Blade**, **Vitality**, and **Arcane** branches.
- **Original 16-Bit SNES Web Audio Soundtrack**: 8 procedural looping musical themes (Pan Flute, Celtic Harp, Marimba, Strings, Bass, Percussion) plus 25 retro SFX.
- **Desktop & Mobile Ready**: Full Keyboard + Mouse support plus an auto-detected virtual analog joystick & tactile SNES action pad on touch devices.

---

## Controls

| Action | Keyboard / Mouse | Mobile Touch |
| --- | --- | --- |
| Move (8-directional) | `W A S D` or `Arrow Keys` | Left Virtual Joystick |
| Attack / **Hold to Charge** | `J`, `Z`, `Space`, or `Left Click` | `ATK` (tap or hold) |
| Dodge Roll (i-frames) | `K`, `Shift`, or `Right Click` | `ROLL` |
| Cast Active Spirit Spell | `L`, `X`, or `C` | `MAGIC` |
| Interact / Talk / Open | `E`, `F`, or `Enter` | `TALK` |
| Secret of Mana Ring Menu | `Q` or `Escape` | `RING` |
| Skill Tree | `T` | HUD `Skills` button |
| Quick Heal (Candy) / Walnut | `H` / `1` (Candy), `2` (Walnut) | `HEAL` |
| Quick Cycle Weapon | `Tab` or `V` | Ring Menu |
| Quest Log | `U` | HUD `Quests` button |
| Toggle Audio Mute | `M` | HUD `Sound` button |

---

## Project Structure

```text
test-game/
├── index.html        # Semantic SNES HUD, Title, Skill Tree, Dialog & Touch UI
├── style.css         # 16-bit royal-blue & gold filigree RPG styling
├── ARCHITECTURE.md   # Shared module interface contract
└── js/
    ├── main.js       # Game loop, input, save/load, boss triggers, Y-sorted renderer
    ├── entities.js   # Player combat, 12 skills, 10 enemy AIs, quests, projectiles, hazards
    ├── bosses.js     # 6 multi-phase Boss AI state machines
    ├── maps.js       # 6 playable maps, collision, & temple puzzle logic
    ├── sprites.js    # Pre-baked 16-bit procedural pixel-art sprite engine
    ├── audio.js      # Web Audio API SNES chiptune soundtrack & SFX synthesizer
    └── ui.js         # Canvas Ring Menu, Minimap, HUD sync, Skill Tree & Touch controls
```

---

## Running Locally

Because the game uses native ES Modules (`<script type="module">`), serve the directory with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
