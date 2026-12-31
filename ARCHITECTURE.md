# Mana Chronicle: Three Shrines — Shared Architecture & Module Contract

This file is the single source of truth for all modules in `/home/antigravity/test-game`. Every worker MUST strictly adhere to these exports, constants, and data shapes so all ES modules integrate cleanly with zero build step (`<script type="module" src="./js/main.js"></script>`).

## Core Display & Constants
- Internal Canvas Resolution: `480 x 270` (16:9 SNES HD widescreen, crisp `image-rendering: pixelated`).
- Tile Size: `TILE = 16` pixels.
- Coordinate system: World pixel coordinates `(x, y)` represent center of entities; tile coordinates `(tx, ty)` satisfy `x = tx * 16 + 8, y = ty * 16 + 8`.

## Tile IDs (`T` enum exported by `js/maps.js` and used by `js/sprites.js`)
```js
export const T = {
  GRASS: 0,
  GRASS_FLOWER: 1,
  GRASS_TALL: 2,
  PATH: 3,
  WATER: 4,         // Solid (passable only for projectiles/flying)
  BRIDGE: 5,        // Walkable over water
  TREE: 6,          // Solid canopy tree (Secret of Mana lush round foliage)
  CLIFF: 7,         // Solid rocky cliff wall
  HOUSE_WALL: 8,    // Solid village house wall
  HOUSE_ROOF: 9,    // Solid warm village roof
  SPRING: 10,       // Glowing Mana Healing Spring (walkable/interactive, heals + saves)
  ALTAR: 11,        // Mana Sanctuary Altar (interactive, opens Mana Sanctum when 3 seals)
  STONE_FLOOR: 12,  // Temple floor (tinted by map theme: earth/water/fire/sanctum/rush)
  STONE_WALL: 13,   // Solid temple wall
  CHASM: 14,        // Solid pit (projectiles fly over!)
  LAVA: 15,         // Solid/damaging magma (projectiles fly over!)
  GATE_CLOSED: 16,  // Solid locked temple gate (opens when puzzle solved -> rendered as open)
  GATE_OPEN: 17,    // Walkable open doorway
  RUNE_FLOOR: 18,   // Pressure rune pad (earth temple boulder target)
  CRYSTAL_BRIDGE_OFF: 19, // Solid water/pit until tide orb/switch raises it
  CRYSTAL_BRIDGE_ON: 20,  // Walkable glowing crystal walkway
  PORTAL_EARTH: 21, // Walkable doorway to Earth Temple
  PORTAL_WATER: 22, // Walkable doorway to Water Temple
  PORTAL_FIRE: 23,  // Walkable doorway to Fire Temple
  PORTAL_EXIT: 24,  // Walkable exit back to Overworld
  SIGN: 25,         // Solid wooden signpost (interactive)
  SAND: 26,         // Shore / warm sand
  PILLAR: 27,       // Solid destructible/bumpable temple pillar (cracks Iron Beetle!)
  SANCTUM_FLOOR: 28,// Starry astral marble floor
  SANCTUM_VOID: 29, // Solid starry abyss around floating island
};
```

## Shared `game` State Object (owned & created by `js/main.js`, passed to all modules)
```js
game = {
  // High-level state: 'title' | 'playing' | 'ring' | 'skilltree' | 'dialog' | 'victory' | 'gameover'
  mode: 'title',
  time: 0,           // elapsed seconds
  dt: 0,             // clamped delta seconds (max 0.05)
  hitstop: 0,        // brief freeze frames on big hits
  shake: 0,          // screen shake intensity
  fade: { alpha: 0, dir: 0, callback: null }, // smooth area transition
  banner: { text: '', sub: '', timer: 0 },    // area name / unlock banner
  toasts: [],        // [{ text, color, timer }]

  // Current map state
  mapId: 'overworld',
  map: null,         // live cloned map instance from maps.js
  camera: { x: 0, y: 0 },

  // Player object (created by entities.js)
  player: {
    x, y, vx, vy, w: 12, h: 12,
    dir: 'down',     // 'up' | 'down' | 'left' | 'right'
    animTimer: 0, moving: false,
    hp: 100, maxHp: 100,
    mp: 40, maxMp: 40,
    level: 1, xp: 0, nextXp: 50, sp: 1,
    gold: 0,
    weapon: 'sword', // 'sword' | 'boomerang' | 'egg_launcher'
    spell: 'fireball', // 'fireball' | 'frost_nova' | 'heal_light'
    unlockedWeapons: { sword: true, boomerang: true, egg_launcher: false },
    unlockedSpirits: { ember: true, aqua: false, terra: false }, // ember starts unlocked or village elder grants it; aqua from Water/Treant; terra from Treant/Earth
    items: { candy: 4, walnut: 2 },
    skills: {},      // { skillId: rank }
    // Combat state
    charge: 0,       // 0..200 (100 = Lv1, 200 = Lv2)
    charging: false,
    attackTimer: 0, attackDuration: 0, attackAngle: 0, attackLevel: 0,
    attackCooldown: 0,
    rollTimer: 0, rollCooldown: 0, rollDx: 0, rollDy: 0,
    invulnTimer: 0,
    hurtTimer: 0,
    secondWindUsed: false,
    manaOre: 0, goldenFeathers: 0,
  },

  // World entities in active map
  enemies: [],       // regular enemies
  boss: null,        // active boss object (from bosses.js) or null
  projectiles: [],   // { x, y, vx, vy, r, dmg, owner:'player'|'enemy', kind, life, maxLife, pierce, returning, color, explodeRadius, hitSet }
  particles: [],     // { x, y, vx, vy, life, maxLife, color, size, gravity, glow }
  floatTexts: [],    // { x, y, vy, text, color, life, scale }
  pickups: [],       // { x, y, kind:'heart'|'mana'|'xp'|'candy'|'walnut'|'gold', value, life, bob }
  hazards: [],       // { x, y, r, kind:'lava_geyser'|'water_jet'|'root_spike'|'fire_puddle'|'beam', timer, warnTime, activeTime, dmg, owner }

  // Persistent progression (saved to localStorage)
  progress: {
    defeatedBosses: {
      chicken_king: false,
      elder_treant: false,
      iron_beetle: false,
      sea_serpent: false,
      cerberus: false,
      mana_beast: false,
    },
    seals: { earth: false, water: false, fire: false },
    openedChests: {},       // { chestId: true }
    solvedPuzzles: {},      // { mapId: true }
    quests: {
      elder_seals: { state: 'active', count: 0, target: 3 },       // Restore 3 Temple Seals
      baker_eggs: { state: 'available', count: 0, target: 1 },     // Defeat Chicken King & bring Golden Feather
      smith_ore: { state: 'available', count: 0, target: 3 },      // Collect 3 Mana Crystals from enemies/temples
    },
    bossRushUnlocked: false,
    bestBossRushTime: null,
  },

  // Boss Rush tracking
  bossRush: { active: false, index: 0, order: ['chicken_king', 'elder_treant', 'iron_beetle', 'sea_serpent', 'cerberus', 'mana_beast'], timer: 0 },

  // Dialog & UI state
  dialog: { active: false, speaker: '', portrait: 'elder', pages: [], index: 0, charIndex: 0, onComplete: null },
  ringMenu: { open: false, category: 0, index: 0, angle: 0, targetAngle: 0 }, // categories: 0=Weapons, 1=Magic, 2=Items

  // References to subsystems
  audio: null,
  sprites: null,
  ui: null,

  // Helper callbacks provided by main.js so bosses/entities/maps can trigger effects cleanly
  spawnParticle(opts) {},
  spawnBurst(x, y, color, count, speed) {},
  spawnFloatText(x, y, text, color, scale) {},
  spawnPickup(x, y, kind, value) {},
  spawnProjectile(proj) {},
  spawnHazard(hazard) {},
  damagePlayer(amount, knockX, knockY, element) {},
  damageEnemy(enemy, amount, knockX, knockY, isCrit) {},
  showDialog(speaker, portrait, pages, onComplete) {},
  showBanner(text, sub) {},
  addToast(text, color) {},
  addShake(amount) {},
  addHitstop(sec) {},
  grantXp(amount) {},
  changeMap(mapId, spawnX, spawnY) {},
  saveGame() {},
  onBossDefeated(bossId) {},
}
```

## Module 1: `js/sprites.js` (Owner: `pixel-artist`)
Must export:
- `export function createSpriteBank()` returning `sprites` object with:
  - `drawTile(ctx, tileId, dx, dy, theme, animFrame)` — renders crisp 16x16 pixel art tile. `theme` is `'overworld' | 'earth' | 'water' | 'fire' | 'sanctum' | 'rush'`. `animFrame` is integer frame counter (0..59).
  - `drawHero(ctx, player, time)` — draws 16-bit Secret of Mana hero at `(player.x, player.y)` with walk cycle, facing dir, charge aura glow (Lv1 gold, Lv2 cyan-white), sword/boomerang/egg-launcher visual swing, roll spin, invuln blink, and tiny orbiting Elemental Spirit wisps for unlocked spirits!
  - `drawNPC(ctx, npc, time)` — draws village NPCs (`'elder'`, `'baker'`, `'smith'`) with idle bob & quest exclamation/check mark icon above head when `npc.marker` is `'!'` or `'?'`.
  - `drawEnemy(ctx, enemy, time)` — draws crisp 16-bit pixel sprites for: `'rabite'`, `'mushboom'`, `'goblin'`, `'golem'`, `'aqua_slime'`, `'coral_crab'`, `'ember_imp'`, `'magma_bat'`, `'mini_chick'`, `'forest_wisp'`. Handles hurt flash (`enemy.hurtTimer > 0`), shadow underneath, and mini HP bar if damaged.
  - `drawBoss(ctx, boss, time)` — draws large detailed 16-bit multi-part bosses:
    - `'chicken_king'` (32x32 golden crowned rooster + flap animation)
    - `'elder_treant'` (44x48 ancient glowing tree guardian)
    - `'iron_beetle'` (36x36 armored emerald-gold scarab; shows cracked shell when `boss.armored === false`, spinning shell when `boss.state === 'roll'`)
    - `'sea_serpent'` (multi-segment sapphire leviathan using `boss.segments` array `[{x,y}]` + horned head)
    - `'cerberus'` (44x40 three-headed fiery volcanic hound with crimson aura in phase 2)
    - `'mana_beast'` (56x48 radiant astral winged Mana Dragon with shimmering rainbow/cyan wings and glowing core)
  - `drawProp(ctx, prop, time)` — draws interactive world props: `'chest_closed'`, `'chest_open'`, `'boulder'`, `'crystal_switch_off'`, `'crystal_switch_on'`, `'tide_orb_off'`, `'tide_orb_on'`, `'brazier_off'`, `'brazier_on'`, `'torch'`, `'mana_crystal'`.
  - `drawProjectile(ctx, proj, time)` — draws `'boomerang'`, `'egg'`, `'mega_egg'`, `'fireball'`, `'frost_shard'`, `'acorn'`, `'feather'`, `'water_jet'`, `'fire_orb'`, `'mana_orb'`, `'spore'`, `'rock'`.
  - `drawPickup(ctx, pickup, time)` — draws `'heart'`, `'mana'`, `'xp'`, `'candy'`, `'walnut'`, `'gold'`, `'ore'`.
  - `drawIcon(ctx, iconId, cx, cy, size)` — draws 16x16 pixel icons for Ring Menu & HUD (`'sword'`, `'boomerang'`, `'egg_launcher'`, `'fireball'`, `'frost_nova'`, `'heal_light'`, `'candy'`, `'walnut'`, `'seal_earth'`, `'seal_water'`, `'seal_fire'`, `'hero_portrait'`, `'elder_portrait'`, `'baker_portrait'`, `'smith_portrait'`).
- IMPORTANT: Pre-bake static 16x16 / 32x32 pixel-art sprites into offscreen canvases at init time for blazing 60 FPS performance! Rich Secret of Mana 2 palette (lush greens `#3ca34b`, `#63c74d`, `#25713b`, warm golds `#f4d06f`, vibrant turquoise water `#28a8c4`, `#5ce1e6`, warm earth browns, deep outlines `#181425`).

## Module 2: `js/audio.js` (Owner: `composer`)
Must export:
- `export class SoundEngine` with:
  - `unlock()` — creates/resumes `AudioContext` on first user gesture.
  - `setMuted(bool)` / `toggleMute()` / `isMuted()`
  - `setVolume(0..1)`
  - `playMusic(trackName)` — smoothly switches looping 16-bit SNES track (`'title' | 'overworld' | 'earth' | 'water' | 'fire' | 'boss' | 'finalboss' | 'victory' | null`). Idempotent if already playing `trackName`.
  - `playSfx(name)` — plays crisp retro SFX: `'slash'`, `'chargeTick'`, `'chargeReady'`, `'chargeRelease'`, `'boomerang'`, `'eggFire'`, `'eggExplode'`, `'fireball'`, `'frost'`, `'heal'`, `'roll'`, `'hit'`, `'armorClank'`, `'playerHit'`, `'enemyDie'`, `'bossRoar'`, `'puzzleChime'`, `'gateOpen'`, `'chestOpen'`, `'levelUp'`, `'ringOpen'`, `'ringMove'`, `'dialogBlip'`, `'questComplete'`, `'springHeal'`.
- Must NEVER throw if AudioContext is locked or unavailable.

## Module 3: `js/maps.js` (Owner: `world-architect`)
Must export:
- `export const T = { ... }` (exact tile enum above)
- `export const SOLID_TILES = new Set([...])` (for walking collision)
- `export const FLY_BLOCK_TILES = new Set([...])` (walls/cliffs/houses/gates/pillars that block projectiles — WATER, CHASM, LAVA do NOT block projectiles!)
- `export function createMapInstance(mapId, progress)` returning a fresh mutable map object:
  ```js
  {
    id: mapId,
    name: 'Emerald Valley',
    subtitle: 'Overworld',
    theme: 'overworld', // 'overworld'|'earth'|'water'|'fire'|'sanctum'|'rush'
    music: 'overworld',
    cols, rows,
    tiles: Uint8Array (or number[][]), // use 2D array tiles[row][col] for clarity!
    defaultSpawn: { x, y },
    portals: [{ tx, ty, w, h, targetMap, targetTx, targetTy, label, requiresSeals? }],
    npcs: [{ id, name, sprite, tx, ty, x, y }],
    signs: [{ tx, ty, text }],
    chests: [{ id, tx, ty, x, y, opened, reward: { type:'sp'|'candy'|'maxhp'|'maxmp'|'ore', amount, label } }],
    props: [{ id, kind, tx, ty, x, y, active, pushable?, targetGroup? }],
    enemySpawns: [{ kind, tx, ty }],
    bossTrigger: { bossId, tx, ty, arenaRect: { x, y, w, h }, gateTiles: [{tx,ty}] } | null, // OR array `bossTriggers` for Overworld (Chicken King + Elder Treant)!
    bossTriggers: [ ... ], // Always provide array (empty if none)
    puzzles: { ... }, // map-specific puzzle metadata (bridgeTiles, gateTiles, geysers, etc.)
    landmarks: [{ label, tx, ty, color, icon }], // for minimap markers!
  }
  ```
- `export function isSolidAt(map, px, py)` — checks solid tiles + solid pushable boulders/pillars.
- `export function isProjectileBlockedAt(map, px, py)` — checks walls/cliffs/gates/pillars.
- `export function updateMapPuzzles(game, dt)` — handles:
  - Earth Temple: pushable boulders onto `T.RUNE_FLOOR` tiles + hitting `crystal_switch` props with boomerang/egg/sword -> opens bridge/gate with `puzzleChime` & `gateOpen` SFX!
  - Water Temple: hitting/interacting with 3 `tide_orb` props -> converts `T.CRYSTAL_BRIDGE_OFF` to `T.CRYSTAL_BRIDGE_ON` & opens boss gate + rhythmic `water_jet` hazards!
  - Fire Temple: lighting 4 `brazier` props (by hitting with Fireball, Egg Launcher, or Sword) -> opens magma drawbridge & boss gate + rhythmic `lava_geyser` hazards!
- IMPORTANT: Double check every map's walkability! Ensure spawn points, portals, bridges, temple entrances, boss arenas, and puzzle corridors are 100% reachable and never soft-locked!

## Module 4: `js/bosses.js` (Owner: `boss-designer`)
Must export:
- `export const BOSS_META = { chicken_king: { name, title, maxHp, xp, color }, elder_treant: ..., iron_beetle: ..., sea_serpent: ..., cerberus: ..., mana_beast: ... }`
- `export function createBoss(bossId, x, y, arenaRect)` returning boss object:
  ```js
  {
    id, name, title, x, y, vx, vy, r,
    hp, maxHp, phase: 1, maxPhase: 2,
    armored: false, armorTimer: 0,
    state: 'intro'|'idle'|'telegraph'|'attack'|'recover'|'roll'|'dive'|'dead',
    stateTimer: 0, attackIndex: 0,
    hurtTimer: 0, stunTimer: 0,
    arena: arenaRect,
    segments: [], // used by sea_serpent
    facing: 1, animTimer: 0,
    xp: 120,
    isBoss: true,
  }
  ```
- `export function updateBoss(game, boss, dt)` — runs AI state machine, spawns telegraphed projectiles/hazards/minions, handles phase 2 transition with dramatic roar & burst, handles Iron Beetle armor crack on pillar crash or heavy/explosive hit, handles defeat -> calls `game.onBossDefeated(boss.id)`!
- `export function damageBoss(game, boss, amount, knockX, knockY, meta)` — handles damage calculation (e.g. Iron Beetle takes 35% when armored unless hit by charge Lv1/Lv2 or Egg Launcher which cracks armor!), hitstop, floating numbers, and death trigger.

## Module 5: `js/entities.js` (Owner: `engine-lead`)
Must export:
- `export const SKILLS = [ ... ]` (12 skills across 3 branches: `'blade'`, `'vitality'`, `'arcane'`, each with `{ id, branch, tier, name, desc, maxRank, req, icon }`)
- `export function getSkillRank(player, id)`
- `export function getPlayerStats(player)` — computes derived `{ atk, maxHp, maxMp, chargeRate, rollCd, rollIframes, critChance, critMult, boomerangRange, eggRadius, elemDmgMult }`
- `export function createPlayer(x, y)`
- `export function createEnemy(kind, x, y)`
- `export function updatePlayer(game, input, dt)` — movement, dodge roll, weapon attack & charge (0->100->200), elemental magic casting, item usage, pushable boulder interaction, NPC/Spring/Altar/Chest interaction, portal transitions.
- `export function updateEnemies(game, dt)`
- `export function updateProjectiles(game, dt)`
- `export function updateHazards(game, dt)`
- `export function updatePickups(game, dt)`
- `export function updateParticles(game, dt)`
- `export function castActiveSpell(game)` — casts `'fireball'`, `'frost_nova'`, or `'heal_light'` (costs MP, uses elemental spirit effects).
- `export function useItem(game, itemId)` — uses `'candy'` (+50% HP) or `'walnut'` (+60% MP).

## Module 6: `js/ui.js`, `index.html`, `style.css` (Owner: `ui-designer`)
`js/ui.js` must export:
- `export class GameUI` with:
  - `constructor(game)` — binds DOM elements (Title Screen, HUD, Skill Tree Modal, Quest Panel, Boss Bar, Victory/GameOver screens, Mobile Touch Joystick & Action Buttons).
  - `update(dt)` — syncs DOM HUD values smoothly (HP/MP/XP/Charge/Level/Seals/Quests/Boss Bar/Dialog typewriter) without thrashing DOM every frame.
  - `drawCanvasOverlays(ctx)` — draws in-canvas Secret of Mana **Ring Menu** rotating around the player, Area Banner, Floating Toasts, and crisp Top-Right **Minimap** directly on canvas!
  - `toggleSkillTree()` / `openSkillTree()` / `closeSkillTree()`
  - `openRingMenu()` / `closeRingMenu()` / `handleRingInput(dirOrConfirm)`
  - `showTitle()` / `showVictory()` / `showGameOver()`
  - `getTouchInput()` — returns `{ moveX, moveY, attackDown, attackJustPressed, attackJustReleased, rollJustPressed, magicJustPressed, interactJustPressed, ringJustPressed, skillJustPressed, healJustPressed }` (clears one-shot flags when read via `consumeTouchButtons()`).
- `index.html` must include:
  - `<canvas id="game-canvas" width="480" height="270"></canvas>`
  - Semantic HUD container, Title Screen overlay, Skill Tree overlay, Dialog box overlay, Boss HP overlay, Victory / Game Over overlays, Mobile Touch Controls overlay (auto-shown on touch devices + toggle button in HUD).
  - `<script type="module" src="./js/main.js"></script>`

## Module 7: `js/main.js` (Owner: `engine-lead`)
- Initializes `SoundEngine`, `createSpriteBank`, `GameUI`, `createPlayer`, loads `overworld` map.
- Wires keyboard + mouse + `ui.getTouchInput()` unified input.
- Implements all `game.*` helper methods (`spawnParticle`, `damagePlayer`, `damageEnemy`, `changeMap`, `onBossDefeated`, `saveGame`, `loadGame`, `startNewGame`, `startBossRush`, etc.).
- Runs `requestAnimationFrame` loop with crisp pixel canvas rendering (sorted by Y-depth for entities/props/trees where appropriate, plus lighting glow pass for torches/springs/spells/bosses!).
- Exposes `window.__GAME__ = game` for easy debugging & automated verification.
