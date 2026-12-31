// Mana Chronicle: Three Shrines — Main Engine, Loop, Rendering, Audio/UI Wiring & Progression
import { SoundEngine } from './audio.js';
import { createSpriteBank } from './sprites.js';
import { T, createMapInstance, updateMapPuzzles } from './maps.js';
import { BOSS_META, createBoss, updateBoss } from './bosses.js';
import {
  SKILLS,
  getSkillRank,
  getPlayerStats,
  createPlayer,
  createEnemy,
  updatePlayer,
  updateEnemies,
  updateProjectiles,
  updateHazards,
  updatePickups,
  updateParticles,
  castActiveSpell,
  useItem,
  syncQuestProgress,
} from './entities.js';
import { GameUI } from './ui.js';

const CANVAS_W = 480;
const CANVAS_H = 270;
const TILE = 16;
const SAVE_KEY = 'mana_chronicle_save_v1';

// ============================================================================
// Initial Progress Factory
// ============================================================================
function createFreshProgress() {
  return {
    defeatedBosses: {
      chicken_king: false,
      elder_treant: false,
      iron_beetle: false,
      sea_serpent: false,
      cerberus: false,
      mana_beast: false,
    },
    seals: { earth: false, water: false, fire: false },
    openedChests: {},
    solvedPuzzles: {},
    quests: {
      elder_seals: { state: 'active', count: 0, target: 3 },
      baker_eggs: { state: 'available', count: 0, target: 1 },
      smith_ore: { state: 'available', count: 0, target: 3 },
    },
    bossRushUnlocked: false,
    bestBossRushTime: null,
  };
}

// ============================================================================
// Shared `game` State Object (matches ARCHITECTURE.md strictly)
// ============================================================================
const game = {
  mode: 'title',
  time: 0,
  dt: 0,
  hitstop: 0,
  shake: 0,
  flashAlpha: 0,
  flashColor: '#ffffff',
  fade: { alpha: 0, dir: 0, callback: null },
  banner: { text: '', sub: '', timer: 0 },
  toasts: [],

  mapId: 'overworld',
  map: null,
  camera: { x: 0, y: 0 },

  player: createPlayer(31 * TILE + 8, 27 * TILE + 8),

  enemies: [],
  boss: null,
  activeBossTrigger: null,
  lockedGateTiles: [],
  projectiles: [],
  particles: [],
  floatTexts: [],
  pickups: [],
  hazards: [],
  spiritSummons: [],

  progress: createFreshProgress(),

  bossRush: {
    active: false,
    index: 0,
    order: ['chicken_king', 'elder_treant', 'iron_beetle', 'sea_serpent', 'cerberus', 'mana_beast'],
    timer: 0,
    nextTimer: 0,
  },

  dialog: {
    active: false,
    speaker: '',
    portrait: 'elder_portrait',
    pages: [],
    index: 0,
    charIndex: 0,
    onComplete: null,
  },

  ringMenu: {
    open: false,
    category: 0,
    index: 0,
    angle: 0,
    targetAngle: 0,
  },

  audio: null,
  sprites: null,
  ui: null,

  _pendingVictoryTimer: 0,

  // ==========================================================================
  // Helper Callbacks used by entities.js, bosses.js, maps.js, ui.js
  // ==========================================================================
  spawnParticle(opts) {
    if (!opts) return;
    if (this.particles.length > 260) this.particles.shift();
    this.particles.push({
      x: opts.x ?? 0,
      y: opts.y ?? 0,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      life: opts.life ?? 0.35,
      maxLife: opts.maxLife ?? opts.life ?? 0.35,
      color: opts.color ?? '#ffe57f',
      size: opts.size ?? 2.5,
      gravity: opts.gravity ?? 0,
      glow: Boolean(opts.glow),
    });
  },

  spawnBurst(x, y, color = '#ffe57f', count = 10, speed = 70) {
    const n = Math.min(36, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const life = 0.24 + Math.random() * 0.26;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
        color,
        size: 2 + Math.random() * 2,
        glow: true,
      });
    }
  },

  spawnFloatText(x, y, text, color = '#ffffff', scale = 1) {
    if (this.floatTexts.length > 48) this.floatTexts.shift();
    this.floatTexts.push({
      x,
      y,
      vy: -24,
      text: String(text),
      color,
      life: 0.85,
      maxLife: 0.85,
      scale: scale || 1,
    });
  },

  spawnPickup(x, y, kind = 'heart', value = 10) {
    if (this.pickups.length > 40) this.pickups.shift();
    this.pickups.push({
      x,
      y,
      kind,
      value,
      life: 18,
      bob: Math.random() * Math.PI * 2,
    });
  },

  spawnProjectile(proj) {
    if (!proj) return;
    if (this.projectiles.length > 90) this.projectiles.shift();
    this.projectiles.push({
      x: proj.x ?? 0,
      y: proj.y ?? 0,
      vx: proj.vx ?? 0,
      vy: proj.vy ?? 0,
      r: proj.r ?? 5,
      dmg: proj.dmg ?? 10,
      owner: proj.owner ?? 'enemy',
      kind: proj.kind ?? 'mana_orb',
      life: proj.life ?? 1.5,
      maxLife: proj.maxLife ?? proj.life ?? 1.5,
      pierce: Boolean(proj.pierce),
      returning: Boolean(proj.returning),
      color: proj.color ?? '#ffe57f',
      explodeRadius: proj.explodeRadius ?? 0,
      hitSet: proj.hitSet || new Set(),
      ...proj,
    });
  },

  spawnHazard(hazard) {
    if (!hazard) return;
    if (this.hazards.length > 45) this.hazards.shift();
    this.hazards.push({
      x: hazard.x ?? 0,
      y: hazard.y ?? 0,
      r: hazard.r ?? 14,
      kind: hazard.kind ?? 'fire_puddle',
      timer: hazard.timer ?? 0,
      warnTime: hazard.warnTime ?? 0.7,
      activeTime: hazard.activeTime ?? 0.6,
      dmg: hazard.dmg ?? 14,
      owner: hazard.owner ?? 'enemy',
      ...hazard,
    });
  },

  damagePlayer(amount, knockX = 0, knockY = 0, element = null) {
    const p = this.player;
    if (!p || this.mode !== 'playing') return 0;
    if (p.invulnTimer > 0 || p.rollTimer > 0 || p.hp <= 0) return 0;

    let dmg = Math.max(1, Math.round(amount || 1));
    // Elemental Ward gives a slight elemental mitigation bonus too
    if (element) {
      const ward = getSkillRank(p, 'elemental_ward');
      if (ward > 0) dmg = Math.max(1, Math.round(dmg * (1 - 0.08 * ward)));
    }

    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.78;
    p.hurtTimer = 0.22;
    p.knockVx = knockX || 0;
    p.knockVy = knockY || 0;

    // Cancel charge on hit
    p.charging = false;
    p.charge = 0;
    p.chargeHoldTime = 0;
    p.chargeTierNotified = 0;

    this.audio?.playSfx('playerHit');
    this.addShake(4.2);
    this.addHitstop(0.035);
    this.spawnBurst(p.x, p.y, '#ff5566', 10, 80);
    this.spawnFloatText(p.x, p.y - 12, `-${dmg}`, '#ff5566', 1.05);

    // Second Wind skill check
    if (p.hp <= 0) {
      if (getSkillRank(p, 'second_wind') > 0 && !p.secondWindUsed) {
        p.secondWindUsed = true;
        p.hp = Math.max(1, Math.round(p.maxHp * 0.45));
        p.invulnTimer = 1.6;
        this.audio?.playSfx('levelUp');
        this.spawnBurst(p.x, p.y, '#ffe57f', 24, 100);
        this.spawnFloatText(p.x, p.y - 18, 'SECOND WIND!', '#ffe57f', 1.15);
        this.addToast('Second Wind saved you with 45% HP!', '#ffe57f');
        return dmg;
      }

      // Game Over
      p.hp = 0;
      this.audio?.playSfx('bossRoar');
      this.spawnBurst(p.x, p.y, '#ff5566', 24, 90);
      this.bossRush.active = false;
      this.mode = 'gameover';
      this.ui?.showGameOver();
    }

    return dmg;
  },

  damageEnemy(enemy, amount, knockX = 0, knockY = 0, isCrit = false) {
    if (!enemy || enemy.hp <= 0) return 0;
    const dmg = Math.max(1, Math.round(amount || 1));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hurtTimer = 0.16;
    enemy.knockVx = knockX || 0;
    enemy.knockVy = knockY || 0;

    this.audio?.playSfx('hit');
    this.addHitstop(isCrit ? 0.042 : 0.022);
    this.addShake(isCrit ? 3.2 : 1.6);
    this.spawnBurst(enemy.x, enemy.y, isCrit ? '#ffe57f' : '#ffffff', isCrit ? 12 : 8, isCrit ? 92 : 76);
    // Crisp 4-point star impact sparks
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      this.spawnParticle({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * (isCrit ? 115 : 80),
        vy: Math.sin(a) * (isCrit ? 115 : 80),
        life: 0.18,
        maxLife: 0.18,
        color: isCrit ? '#fff6b0' : '#ffe57f',
        size: isCrit ? 3.2 : 2.4,
        glow: true,
      });
    }
    if (isCrit) {
      this.triggerFlash('#fff6cc', 0.10);
    }
    this.spawnFloatText(
      enemy.x + (Math.random() - 0.5) * 6,
      enemy.y - 10,
      `${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffe57f' : '#ffffff',
      isCrit ? 1.15 : 0.95
    );
    return dmg;
  },

  showDialog(speaker, portrait, pages, onComplete = null) {
    const list = Array.isArray(pages) ? pages : [String(pages || '')];
    this.dialog.active = true;
    this.dialog.speaker = speaker || '';
    this.dialog.portrait = portrait || 'elder_portrait';
    this.dialog.pages = list;
    this.dialog.index = 0;
    this.dialog.charIndex = 0;
    this.dialog.onComplete = typeof onComplete === 'function' ? onComplete : null;
    this.mode = 'dialog';
    this.audio?.playSfx('ringOpen');
  },

  advanceDialog() {
    if (!this.dialog.active) return;
    const page = this.dialog.pages[this.dialog.index] || '';
    if (this.dialog.charIndex < page.length) {
      this.dialog.charIndex = page.length;
      return;
    }
    this.dialog.index += 1;
    if (this.dialog.index < this.dialog.pages.length) {
      this.dialog.charIndex = 0;
      this.audio?.playSfx('dialogBlip');
    } else {
      const cb = this.dialog.onComplete;
      this.dialog.active = false;
      this.dialog.onComplete = null;
      this.mode = 'playing';
      this.audio?.playSfx('ringMove');
      if (cb) cb();
    }
  },

  showBanner(text, sub = '') {
    this.banner.text = text || '';
    this.banner.sub = sub || '';
    this.banner.timer = 2.8;
  },

  addToast(text, color = '#ffe57f') {
    if (!text) return;
    this.toasts.push({ text: String(text), color, timer: 3.4 });
    if (this.toasts.length > 5) this.toasts.shift();
  },

  addShake(amount) {
    this.shake = Math.max(this.shake, Math.min(12, amount || 0));
  },

  addHitstop(sec) {
    this.hitstop = Math.max(this.hitstop, Math.min(0.16, sec || 0));
  },

  triggerFlash(color = '#ffffff', alpha = 0.32) {
    const clamped = Math.max(0, Math.min(0.65, alpha || 0));
    if (clamped >= this.flashAlpha) {
      this.flashColor = color || '#ffffff';
      this.flashAlpha = clamped;
    }
  },

  grantXp(amount) {
    const p = this.player;
    const gain = Math.max(0, Math.round(amount || 0));
    if (!gain) return;
    p.xp += gain;
    let leveled = false;
    while (p.xp >= p.nextXp) {
      p.xp -= p.nextXp;
      p.level += 1;
      p.sp += 1;
      p.nextXp = Math.round(50 * Math.pow(1.38, p.level - 1));
      const st = getPlayerStats(p);
      p.maxHp = st.maxHp;
      p.maxMp = st.maxMp;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      leveled = true;
    }
    if (leveled) {
      this.audio?.playSfx('levelUp');
      this.spawnBurst(p.x, p.y, '#ffe57f', 24, 95);
      this.spawnFloatText(p.x, p.y - 18, `LEVEL UP! LV.${p.level}`, '#ffe57f', 1.2);
      this.addToast(`Level ${p.level}! Full Restore & +1 Skill Point!`, '#ffe57f');
    }
  },

  equipWeapon(weaponId) {
    const p = this.player;
    if (!p) return false;
    const meta = {
      sword: { name: 'Mana Sword', color: '#ffe57f' },
      boomerang: { name: 'Wind Boomerang', color: '#80ff9b' },
      egg_launcher: { name: 'Egg Launcher', color: '#ffd54f' },
    }[weaponId];
    if (!meta) return false;

    if (!p.unlockedWeapons || !p.unlockedWeapons[weaponId]) {
      this.audio?.playSfx('armorClank');
      if (weaponId === 'egg_launcher') {
        this.addToast('Defeat Chicken King in Sunny Glade to unlock Egg Launcher!', '#ff944d');
      } else {
        this.addToast(`${meta.name} is locked!`, '#ff944d');
      }
      return false;
    }

    const changed = p.weapon !== weaponId;
    p.weapon = weaponId;
    if (changed && p.charging) {
      p.charging = false;
      p.charge = 0;
      p.chargeHoldTime = 0;
      p.chargeTierNotified = 0;
    }

    this.audio?.playSfx(changed ? 'puzzleChime' : 'ringMove');

    // Compute hand origin matching the hero's facing direction
    const handOffX = p.dir === 'left' ? -8 : p.dir === 'right' ? 8 : p.dir === 'up' ? 4 : 6;
    const handOffY = p.dir === 'up' ? -7 : -3;
    const hx = p.x + handOffX;
    const hy = p.y + handOffY;

    // Bright 8-particle golden/emerald sparkle burst around the hero's hand
    const palette =
      weaponId === 'boomerang'
        ? ['#80ff9b', '#ffe57f', '#b8ffd0', '#ffe57f']
        : ['#ffe57f', '#80ff9b', '#fff6b0', '#63c74d'];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 44 + Math.random() * 28;
      const life = 0.26 + Math.random() * 0.12;
      this.spawnParticle({
        x: hx + Math.cos(ang) * 2,
        y: hy + Math.sin(ang) * 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
        color: palette[i % palette.length],
        size: i % 2 === 0 ? 2.8 : 2.2,
        glow: true,
      });
    }

    this.spawnFloatText(p.x, p.y - 16, meta.name, meta.color, 0.9);
    return true;
  },

  // ==========================================================================
  // Map Loading & Smooth Fade Transitions
  // ==========================================================================
  _loadMapImmediate(mapId, spawnX, spawnY) {
    this.mapId = mapId;
    this.map = createMapInstance(mapId, this.progress);

    // Sync opened chests & solved puzzles
    if (this.map.chests) {
      for (const ch of this.map.chests) {
        if (this.progress.openedChests[ch.id]) ch.opened = true;
      }
    }

    // Place player
    const sx = spawnX !== undefined ? spawnX : this.map.defaultSpawn.x;
    const sy = spawnY !== undefined ? spawnY : this.map.defaultSpawn.y;
    this.player.x = sx;
    this.player.y = sy;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.knockVx = 0;
    this.player.knockVy = 0;
    this.player.charging = false;
    this.player.charge = 0;
    this.player.portalCooldown = 0.55;
    this.player.secondWindUsed = false;

    // Reset live combat arrays
    this.enemies = [];
    this.boss = null;
    this.activeBossTrigger = null;
    this.lockedGateTiles = [];
    this.projectiles = [];
    this.particles = [];
    this.floatTexts = [];
    this.pickups = [];
    this.hazards = [];
    this.spiritSummons = [];
    this.flashAlpha = 0;

    // Spawn regular enemies from map definition
    if (this.map.enemySpawns) {
      for (const sp of this.map.enemySpawns) {
        this.enemies.push(createEnemy(sp.kind, sp.tx * TILE + 8, sp.ty * TILE + 8));
      }
    }

    // Extract multi-tile landmarks (cottages, fountain, temple gates, pillars, trees, waterwheel)
    buildMapLandmarks(this.map);

    // Snap camera immediately to player
    this._updateCamera(1, true);

    // Pre-scan ambient environment landmarks (chimneys, springs, altars, portals, waterfalls) & seed motes
    initMapEnvironment(this.map);

    // Update music & show area banner (skip banner on title screen)
    if (this.mode !== 'title') {
      this.audio?.playMusic(this.map.music || 'overworld');
      this.showBanner(this.map.name, this.map.subtitle);
    }
  },

  changeMap(mapId, spawnX, spawnY) {
    if (this.fade.dir !== 0) return;
    this.fade.dir = 1;
    this.fade.callback = () => {
      this._loadMapImmediate(mapId, spawnX, spawnY);
    };
  },

  // ==========================================================================
  // Save / Load (localStorage key: 'mana_chronicle_save_v1')
  // ==========================================================================
  saveGame() {
    try {
      syncQuestProgress(this);
      const p = this.player;
      const payload = {
        version: 1,
        time: this.time,
        mapId: this.mapId === 'boss_rush' ? 'overworld' : this.mapId,
        player: {
          x: this.mapId === 'boss_rush' ? 31 * TILE + 8 : p.x,
          y: this.mapId === 'boss_rush' ? 27 * TILE + 8 : p.y,
          hp: p.hp,
          maxHp: p.maxHp,
          mp: p.mp,
          maxMp: p.maxMp,
          level: p.level,
          xp: p.xp,
          nextXp: p.nextXp,
          sp: p.sp,
          gold: p.gold,
          bonusAtk: p.bonusAtk || 0,
          bonusMaxHp: p.bonusMaxHp || 0,
          bonusMaxMp: p.bonusMaxMp || 0,
          weapon: p.weapon,
          spell: p.spell,
          unlockedWeapons: { ...p.unlockedWeapons },
          unlockedSpirits: { ...p.unlockedSpirits },
          items: { ...p.items },
          skills: { ...p.skills },
          manaOre: p.manaOre || 0,
          goldenFeathers: p.goldenFeathers || 0,
        },
        progress: JSON.parse(JSON.stringify(this.progress)),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  },

  loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !data.player || !data.progress) return false;

      const freshProg = createFreshProgress();
      this.progress = {
        ...freshProg,
        ...data.progress,
        defeatedBosses: { ...freshProg.defeatedBosses, ...(data.progress.defeatedBosses || {}) },
        seals: { ...freshProg.seals, ...(data.progress.seals || {}) },
        openedChests: { ...(data.progress.openedChests || {}) },
        solvedPuzzles: { ...(data.progress.solvedPuzzles || {}) },
        quests: {
          elder_seals: { ...freshProg.quests.elder_seals, ...(data.progress.quests?.elder_seals || {}) },
          baker_eggs: { ...freshProg.quests.baker_eggs, ...(data.progress.quests?.baker_eggs || {}) },
          smith_ore: { ...freshProg.quests.smith_ore, ...(data.progress.quests?.smith_ore || {}) },
        },
      };

      const freshPlayer = createPlayer();
      this.player = {
        ...freshPlayer,
        ...data.player,
        unlockedWeapons: { ...freshPlayer.unlockedWeapons, ...(data.player.unlockedWeapons || {}) },
        unlockedSpirits: { ...freshPlayer.unlockedSpirits, ...(data.player.unlockedSpirits || {}) },
        items: { ...freshPlayer.items, ...(data.player.items || {}) },
        skills: { ...(data.player.skills || {}) },
        attackHitSet: new Set(),
      };
      const st = getPlayerStats(this.player);
      this.player.maxHp = st.maxHp;
      this.player.maxMp = st.maxMp;
      this.player.hp = Math.min(this.player.maxHp, Math.max(1, this.player.hp || this.player.maxHp));
      this.player.mp = Math.min(this.player.maxMp, this.player.mp ?? this.player.maxMp);

      this.time = data.time || 0;
      this.bossRush.active = false;
      this._pendingVictoryTimer = 0;
      this.mode = 'playing';

      const targetMap = data.mapId && data.mapId !== 'boss_rush' ? data.mapId : 'overworld';
      this._loadMapImmediate(targetMap, this.player.x, this.player.y);
      this.addToast('Adventure Loaded!', '#5ce1e6');
      return true;
    } catch {
      return false;
    }
  },

  continueGame() {
    this.audio?.unlock();
    if (!this.loadGame()) {
      this.startNewGame();
    }
  },

  startNewGame() {
    this.audio?.unlock();
    // Preserve Boss Rush unlock & best record if previously earned
    let keepRush = this.progress.bossRushUnlocked;
    let keepBest = this.progress.bestBossRushTime;
    try {
      const prev = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (prev?.progress?.bossRushUnlocked) keepRush = true;
      if (prev?.progress?.bestBossRushTime != null) keepBest = prev.progress.bestBossRushTime;
    } catch {
      // ignore
    }

    this.progress = createFreshProgress();
    this.progress.bossRushUnlocked = keepRush;
    this.progress.bestBossRushTime = keepBest;
    this.player = createPlayer();
    this.time = 0;
    this.bossRush.active = false;
    this.bossRush.index = 0;
    this.bossRush.timer = 0;
    this.bossRush.nextTimer = 0;
    this._pendingVictoryTimer = 0;
    this.mode = 'playing';

    this._loadMapImmediate('overworld');
    this.saveGame();

    this.showDialog('ELDER ROWAN', 'elder_portrait', [
      'Welcome, Hero of Mana! Darkness stirs inside the Earth, Water, and Fire Temples.',
      'Restore all Three Elemental Seals to unlock the northern Mana Sanctum!',
      'Controls: WASD/Arrows to move, J/Space/Click to Attack (HOLD to charge!), K/Shift to Roll, L/X for Magic, Q for Ring Menu, T for Skills!',
    ]);
  },

  startBossRush() {
    this.audio?.unlock();
    // Load existing progress if starting directly from title screen
    if (this.mode === 'title') {
      this.loadGame();
    }
    this.bossRush.active = true;
    this.bossRush.index = 0;
    this.bossRush.timer = 0;
    this.bossRush.nextTimer = 1.1;
    this._pendingVictoryTimer = 0;

    // Give hero full resources & at least unlocked core gear for a thrilling gauntlet
    const p = this.player;
    p.unlockedWeapons.egg_launcher = true;
    p.unlockedSpirits.ember = true;
    p.unlockedSpirits.aqua = true;
    p.unlockedSpirits.terra = true;
    const st = getPlayerStats(p);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.items.candy = Math.max(p.items.candy, 5);
    p.items.walnut = Math.max(p.items.walnut, 4);
    p.secondWindUsed = false;

    this.mode = 'playing';
    this._loadMapImmediate('boss_rush');
    this.showBanner('BOSS RUSH', '6 Guardians — One Gauntlet!');
    this.audio?.playMusic('boss');
  },

  reviveAtSpring() {
    this.audio?.unlock();
    const p = this.player;
    const st = getPlayerStats(p);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.items.candy = Math.max(p.items.candy, 3);
    p.secondWindUsed = false;
    this.bossRush.active = false;
    this._pendingVictoryTimer = 0;
    this.mode = 'playing';
    this._loadMapImmediate('overworld');
    this.audio?.playSfx('springHeal');
    this.spawnBurst(p.x, p.y, '#5ce1e6', 20, 80);
    this.addToast('Revived at the Mana Healing Spring!', '#5ce1e6');
    this.saveGame();
  },

  returnToOverworld() {
    this.audio?.unlock();
    this.bossRush.active = false;
    this._pendingVictoryTimer = 0;
    const p = this.player;
    const st = getPlayerStats(p);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    this.mode = 'playing';
    this._loadMapImmediate('overworld');
    this.saveGame();
  },

  // ==========================================================================
  // Boss Spawning & Defeat Rewards
  // ==========================================================================
  _spawnBossRushNext() {
    const idx = this.bossRush.index;
    const bossId = this.bossRush.order[idx];
    if (!bossId || !this.map) return;

    const arena = this.map.arenaRect || this.map.puzzles?.rushArenaRect || {
      x: 3 * TILE,
      y: 3 * TILE,
      w: 20 * TILE,
      h: 16 * TILE,
    };
    const bSpawn = this.map.puzzles?.bossSpawn || { x: 13 * TILE + 8, y: 8 * TILE + 8 };

    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.boss = createBoss(bossId, bSpawn.x, bSpawn.y, arena);
    this.audio?.playSfx('bossRoar');
    this.audio?.playMusic(bossId === 'mana_beast' ? 'finalboss' : 'boss');
    this.addShake(6);
    const meta = BOSS_META[bossId] || { name: bossId, title: '' };
    this.showBanner(`ROUND ${idx + 1}/6: ${meta.name}`, meta.title);
  },

  _checkBossTriggers() {
    if (this.boss || this.bossRush.active || !this.map) return;
    const list =
      Array.isArray(this.map.bossTriggers) && this.map.bossTriggers.length > 0
        ? this.map.bossTriggers
        : this.map.bossTrigger
          ? [this.map.bossTrigger]
          : [];

    const p = this.player;
    for (const trig of list) {
      if (!trig || !trig.bossId) continue;
      if (this.progress.defeatedBosses[trig.bossId]) continue;

      const a = trig.arenaRect;
      const inArena =
        a &&
        p.x >= a.x + 10 &&
        p.x <= a.x + a.w - 10 &&
        p.y >= a.y + 10 &&
        p.y <= a.y + a.h - 10;

      if (!inArena) continue;

      // Lock arena gates while boss is active
      this.activeBossTrigger = trig;
      this.lockedGateTiles = [];
      if (Array.isArray(trig.gateTiles)) {
        for (const gt of trig.gateTiles) {
          if (this.map.tiles[gt.ty] && this.map.tiles[gt.ty][gt.tx] !== undefined) {
            this.lockedGateTiles.push({ tx: gt.tx, ty: gt.ty, prev: this.map.tiles[gt.ty][gt.tx] });
            this.map.tiles[gt.ty][gt.tx] = T.GATE_CLOSED;
          }
        }
      }

      const bx = trig.tx * TILE + 8;
      const by = trig.ty * TILE + 8;
      this.boss = createBoss(trig.bossId, bx, by, a);
      this.audio?.playSfx('bossRoar');
      this.audio?.playMusic(trig.bossId === 'mana_beast' ? 'finalboss' : 'boss');
      this.addShake(6);
      const meta = BOSS_META[trig.bossId] || { name: trig.bossId, title: '' };
      this.showBanner(meta.name, meta.title);
      break;
    }
  },

  onBossDefeated(bossId) {
    if (this.boss && this.boss._defeatHandled) return;
    if (this.boss) this.boss._defeatHandled = true;

    const bx = this.boss ? this.boss.x : this.player.x;
    const by = this.boss ? this.boss.y : this.player.y;
    const xpGain = (this.boss && this.boss.xp) || BOSS_META[bossId]?.xp || 140;

    // Clear arena threats & unlock gate tiles
    this.projectiles = this.projectiles.filter((pr) => pr.owner === 'player');
    this.hazards = [];
    this.enemies = this.enemies.filter((e) => !e._bossMinion);
    if (this.map && this.lockedGateTiles.length > 0) {
      for (const gt of this.lockedGateTiles) {
        if (this.map.tiles[gt.ty]) {
          this.map.tiles[gt.ty][gt.tx] = gt.prev === T.GATE_CLOSED ? T.GATE_OPEN : gt.prev;
        }
      }
      this.lockedGateTiles = [];
      this.audio?.playSfx('gateOpen');
    }
    this.activeBossTrigger = null;

    this.audio?.playSfx('questComplete');
    this.addShake(8.5);
    this.addHitstop(0.11);
    this.triggerFlash('#fff6d6', 0.50);
    this.spawnBurst(bx, by, '#ffe57f', 36, 130);
    this.spawnBurst(bx, by, '#7ef9ff', 24, 100);
    this.spawnBurst(bx, by, '#ffffff', 16, 75);
    this.grantXp(xpGain);
    this.boss = null;

    // ---------------- Boss Rush Progression ----------------
    if (this.bossRush.active) {
      this.bossRush.index += 1;
      if (this.bossRush.index < this.bossRush.order.length) {
        const p = this.player;
        const hpHeal = Math.round(p.maxHp * 0.45);
        const mpHeal = Math.round(p.maxMp * 0.50);
        p.hp = Math.min(p.maxHp, p.hp + hpHeal);
        p.mp = Math.min(p.maxMp, p.mp + mpHeal);
        p.secondWindUsed = false;
        this.spawnFloatText(p.x, p.y - 16, `+${hpHeal} HP  +${mpHeal} MP`, '#80ff9b', 1.0);
        this.addToast(`Guardian Defeated! Next challenger incoming...`, '#ffe57f');
        this.bossRush.nextTimer = 2.1;
      } else {
        // Conquered all 6 Boss Rush guardians!
        const runTime = this.bossRush.timer;
        if (this.progress.bestBossRushTime == null || runTime < this.progress.bestBossRushTime) {
          this.progress.bestBossRushTime = runTime;
        }
        this.progress.bossRushUnlocked = true;
        this.audio?.playMusic('victory');
        this.saveGame();
        this._pendingVictoryTimer = 1.4;
      }
      return;
    }

    // ---------------- Normal Story Progression ----------------
    this.progress.defeatedBosses[bossId] = true;
    const p = this.player;

    if (bossId === 'chicken_king') {
      p.unlockedWeapons.egg_launcher = true;
      p.goldenFeathers = Math.max(1, (p.goldenFeathers || 0) + 1);
      p.sp += 1;
      syncQuestProgress(this);
      this.showBanner('CHICKEN KING DEFEATED!', 'Unlocked: Egg Launcher & Golden Feather!');
      this.addToast('Unlocked EGG LAUNCHER [Q] + 1 SP! Return to Baker Pippa!', '#ffe57f');
      this.audio?.playMusic(this.map?.music || 'overworld');
    } else if (bossId === 'elder_treant') {
      p.unlockedSpirits.terra = true;
      p.sp += 2;
      this.showBanner('ELDER TREANT PURIFIED!', 'Terra Spirit Awakened: Heal Light + 2 SP!');
      this.addToast('Unlocked TERRA SPIRIT (Heal Light) [Q] & +2 SP!', '#80ff9b');
      this.audio?.playMusic(this.map?.music || 'overworld');
    } else if (bossId === 'iron_beetle') {
      this.progress.seals.earth = true;
      p.sp += 2;
      p.bonusMaxHp += 20;
      const st = getPlayerStats(p);
      p.maxHp = st.maxHp;
      p.hp = p.maxHp;
      syncQuestProgress(this);
      this.showBanner('EARTH SEAL RESTORED!', '+2 Skill Points & +20 Max HP!');
      this.addToast('Earth Seal Restored! (1 of 3 Temple Seals)', '#f4d06f');
      this.audio?.playMusic(this.map?.music || 'earth');
    } else if (bossId === 'sea_serpent') {
      this.progress.seals.water = true;
      p.unlockedSpirits.aqua = true;
      p.sp += 2;
      syncQuestProgress(this);
      this.showBanner('WATER SEAL RESTORED!', 'Aqua Spirit Awakened: Frost Nova + 2 SP!');
      this.addToast('Water Seal Restored & FROST NOVA Unlocked [Q]!', '#5ce1e6');
      this.audio?.playMusic(this.map?.music || 'water');
    } else if (bossId === 'cerberus') {
      this.progress.seals.fire = true;
      p.sp += 2;
      p.bonusAtk += 4;
      syncQuestProgress(this);
      this.showBanner('FIRE SEAL RESTORED!', '+4 ATK & +2 Skill Points!');
      this.addToast('Fire Seal Restored! Visit the Northern Altar when all 3 Seals shine!', '#ff944d');
      this.audio?.playMusic(this.map?.music || 'fire');
    } else if (bossId === 'mana_beast') {
      this.progress.bossRushUnlocked = true;
      p.sp += 3;
      this.showBanner('ASTRAL MANA BEAST CALMED!', 'Boss Rush Mode Unlocked!');
      this.audio?.playMusic('victory');
      this._pendingVictoryTimer = 1.6;
    }

    // Celebrate if all 3 seals are now lit!
    const s = this.progress.seals;
    if ((bossId === 'iron_beetle' || bossId === 'sea_serpent' || bossId === 'cerberus') && s.earth && s.water && s.fire) {
      this.addToast('ALL 3 SEALS RESTORED! Go to the Northern Mana Altar!', '#e879f9');
    }

    this.saveGame();
  },

  // ==========================================================================
  // Smooth Camera Tracking
  // ==========================================================================
  _updateCamera(dt, snap = false) {
    if (!this.map) return;
    const worldW = this.map.cols * TILE;
    const worldH = this.map.rows * TILE;

    let targetX;
    let targetY;

    if (this.mode === 'title') {
      // Gentle scenic attract-mode pan around Mana Village & Mana Spring
      const centerX = 31.5 * TILE - CANVAS_W / 2;
      const centerY = 24.5 * TILE - CANVAS_H / 2;
      targetX = centerX + Math.sin(this.time * 0.25) * 90;
      targetY = centerY + Math.cos(this.time * 0.2) * 55;
    } else {
      targetX = this.player.x - CANVAS_W / 2;
      targetY = this.player.y - CANVAS_H / 2;
    }

    if (worldW <= CANVAS_W) targetX = -(CANVAS_W - worldW) / 2;
    else targetX = Math.max(0, Math.min(worldW - CANVAS_W, targetX));

    if (worldH <= CANVAS_H) targetY = -(CANVAS_H - worldH) / 2;
    else targetY = Math.max(0, Math.min(worldH - CANVAS_H, targetY));

    if (snap) {
      this.camera.x = targetX;
      this.camera.y = targetY;
    } else {
      const t = Math.min(1, dt * 8.5);
      this.camera.x += (targetX - this.camera.x) * t;
      this.camera.y += (targetY - this.camera.y) * t;
    }
  },
};

// Expose for debugging & verification
window.__GAME__ = game;

// ============================================================================
// Unified Input Manager (Keyboard + Mouse + Mobile Touch)
// ============================================================================
const keysDown = new Set();
const keysJustPressed = new Set();
const keysJustReleased = new Set();

const mouseState = {
  leftDown: false,
  leftJustPressed: false,
  leftJustReleased: false,
  rightJustPressed: false,
  aimAngle: null,
};

const PREVENT_SCROLL = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

function initInput(canvas) {
  const unlockAudio = () => {
    game.audio?.unlock();
    if (game.mode === 'title') {
      game.audio?.playMusic('title');
    }
  };

  window.addEventListener('keydown', (e) => {
    unlockAudio();
    if (PREVENT_SCROLL.has(e.code) || (e.code === 'Tab' && game.mode === 'playing')) e.preventDefault();
    if (!e.repeat) {
      keysJustPressed.add(e.code);
      handleDiscreteKey(e.code);
    }
    keysDown.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
    keysJustReleased.add(e.code);
  });

  window.addEventListener('blur', () => {
    keysDown.clear();
    mouseState.leftDown = false;
  });

  if (canvas) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const computeCanvasAim = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const cx = ((clientX - rect.left) / rect.width) * CANVAS_W;
      const cy = ((clientY - rect.top) / rect.height) * CANVAS_H;
      const wx = cx + game.camera.x;
      const wy = cy + game.camera.y;
      return Math.atan2(wy - game.player.y, wx - game.player.x);
    };

    canvas.addEventListener('mousedown', (e) => {
      unlockAudio();
      if (game.mode !== 'playing') return;
      if (e.button === 0) {
        mouseState.leftDown = true;
        mouseState.leftJustPressed = true;
        mouseState.aimAngle = computeCanvasAim(e.clientX, e.clientY);
      } else if (e.button === 2) {
        mouseState.rightJustPressed = true;
      }
    });

    canvas.addEventListener('mousemove', (e) => {
      if (mouseState.leftDown && game.mode === 'playing') {
        mouseState.aimAngle = computeCanvasAim(e.clientX, e.clientY);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && mouseState.leftDown) {
        mouseState.leftDown = false;
        mouseState.leftJustReleased = true;
      }
    });
  }
}

function handleDiscreteKey(code) {
  // Mute toggle works anywhere
  if (code === 'KeyM') {
    game.audio?.toggleMute();
    return;
  }

  // Dialog mode controls
  if (game.mode === 'dialog') {
    if (
      code === 'Space' ||
      code === 'Enter' ||
      code === 'Escape' ||
      code === 'KeyE' ||
      code === 'KeyF' ||
      code === 'KeyJ' ||
      code === 'KeyZ'
    ) {
      game.advanceDialog();
    }
    return;
  }

  // Ring Menu controls
  if (game.mode === 'ring') {
    if (code === 'ArrowLeft' || code === 'KeyA') game.ui?.handleRingInput('left');
    else if (code === 'ArrowRight' || code === 'KeyD') game.ui?.handleRingInput('right');
    else if (code === 'ArrowUp' || code === 'KeyW') game.ui?.handleRingInput('up');
    else if (code === 'ArrowDown' || code === 'KeyS') game.ui?.handleRingInput('down');
    else if (code === 'Space' || code === 'Enter' || code === 'KeyJ' || code === 'KeyZ' || code === 'KeyE') {
      game.ui?.handleRingInput('confirm');
    } else if (code === 'KeyQ' || code === 'Escape') {
      game.ui?.handleRingInput('cancel');
    }
    return;
  }

  // Skill Tree controls
  if (game.mode === 'skilltree') {
    if (code === 'KeyT' || code === 'Escape') {
      game.ui?.closeSkillTree();
    }
    return;
  }

  // Playing mode UI toggles & instant weapon hotkeys
  if (game.mode === 'playing') {
    if (code === 'KeyQ' || code === 'Escape') {
      if (game.ui?.questLogOpen) game.ui.closeQuestLog();
      else game.ui?.openRingMenu();
    } else if (code === 'KeyT') {
      game.ui?.toggleSkillTree();
    } else if (code === 'KeyU') {
      game.ui?.toggleQuestLog?.();
    } else if (code === 'Digit1') {
      game.equipWeapon('sword');
    } else if (code === 'Digit2') {
      game.equipWeapon('boomerang');
    } else if (code === 'Digit3') {
      game.equipWeapon('egg_launcher');
    } else if (code === 'Tab' || code === 'KeyV') {
      // Quick weapon cycle convenience!
      const unlocked = ['sword', 'boomerang', 'egg_launcher'].filter((w) => game.player.unlockedWeapons[w]);
      if (unlocked.length > 1) {
        const idx = unlocked.indexOf(game.player.weapon);
        game.equipWeapon(unlocked[(idx + 1) % unlocked.length]);
      }
    }
  }
}

function buildFrameInput() {
  const touch = game.ui?.getTouchInput?.() || {};

  // Handle touch UI buttons even across modes
  if (touch.ringJustPressed) {
    if (game.mode === 'playing') game.ui?.openRingMenu();
    else if (game.mode === 'ring') game.ui?.closeRingMenu();
  }
  if (touch.skillJustPressed) {
    if (game.mode === 'playing' || game.mode === 'skilltree') game.ui?.toggleSkillTree();
  }
  if (game.mode === 'dialog' && (touch.interactJustPressed || touch.attackJustPressed)) {
    game.advanceDialog();
  }

  let moveX = 0;
  let moveY = 0;
  if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) moveX -= 1;
  if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) moveX += 1;
  if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) moveY -= 1;
  if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) moveY += 1;

  if (Math.abs(touch.moveX || 0) > 0.1 || Math.abs(touch.moveY || 0) > 0.1) {
    moveX = touch.moveX;
    moveY = touch.moveY;
  }

  const keyAtkDown = keysDown.has('KeyJ') || keysDown.has('KeyZ') || keysDown.has('Space');
  const keyAtkPress = keysJustPressed.has('KeyJ') || keysJustPressed.has('KeyZ') || keysJustPressed.has('Space');
  const keyAtkRel = keysJustReleased.has('KeyJ') || keysJustReleased.has('KeyZ') || keysJustReleased.has('Space');

  const input = {
    moveX,
    moveY,
    attackDown: keyAtkDown || mouseState.leftDown || Boolean(touch.attackDown),
    attackJustPressed: keyAtkPress || mouseState.leftJustPressed || Boolean(touch.attackJustPressed),
    attackJustReleased: keyAtkRel || mouseState.leftJustReleased || Boolean(touch.attackJustReleased),
    aimAngle: mouseState.leftDown || mouseState.leftJustPressed || mouseState.leftJustReleased ? mouseState.aimAngle : null,
    rollJustPressed:
      keysJustPressed.has('KeyK') ||
      keysJustPressed.has('ShiftLeft') ||
      keysJustPressed.has('ShiftRight') ||
      mouseState.rightJustPressed ||
      Boolean(touch.rollJustPressed),
    magicJustPressed:
      keysJustPressed.has('KeyL') ||
      keysJustPressed.has('KeyX') ||
      keysJustPressed.has('KeyC') ||
      Boolean(touch.magicJustPressed),
    interactJustPressed:
      keysJustPressed.has('KeyE') ||
      keysJustPressed.has('KeyF') ||
      keysJustPressed.has('Enter') ||
      Boolean(touch.interactJustPressed),
    healJustPressed: keysJustPressed.has('KeyH') || Boolean(touch.healJustPressed),
    walnutJustPressed: keysJustPressed.has('KeyG'),
  };

  // Clear one-shot input buffers
  keysJustPressed.clear();
  keysJustReleased.clear();
  mouseState.leftJustPressed = false;
  mouseState.leftJustReleased = false;
  mouseState.rightJustPressed = false;
  if (!mouseState.leftDown) mouseState.aimAngle = null;
  game.ui?.consumeTouchButtons?.();

  return input;
}

// ============================================================================
// Ground Hazard & Lighting Rendering Helpers
// ============================================================================
function drawHazards(ctx, time) {
  for (const h of game.hazards) {
    const warn = h.warnTime ?? 0.7;
    const active = h.activeTime ?? 0.6;
    const t = h.timer || 0;
    const isActive = t >= warn;
    const r = h.r || 14;

    ctx.save();
    if (h.kind === 'beam' && h.length) {
      const ang = h.angle || 0;
      ctx.translate(Math.round(h.x), Math.round(h.y));
      ctx.rotate(ang);
      if (!isActive) {
        const p = Math.min(1, t / Math.max(0.05, warn));
        ctx.fillStyle = `rgba(220, 130, 255, ${0.15 + p * 0.25})`;
        ctx.fillRect(0, -r * 0.6, h.length, r * 1.2);
        ctx.strokeStyle = `rgba(255, 220, 255, ${0.4 + p * 0.5})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(h.length, 0);
        ctx.stroke();
      } else {
        const pulse = 0.85 + Math.sin(time * 40) * 0.15;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(180, 90, 255, 0.55)';
        ctx.fillRect(0, -r * pulse, h.length, r * 2 * pulse);
        ctx.fillStyle = 'rgba(130, 245, 255, 0.75)';
        ctx.fillRect(0, -r * 0.55 * pulse, h.length, r * 1.1 * pulse);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -r * 0.22 * pulse, h.length, r * 0.44 * pulse);
      }
      ctx.restore();
      continue;
    }

    const hx = Math.round(h.x);
    const hy = Math.round(h.y);

    if (!isActive) {
      // Crisp telegraphed warning ring filling inward
      const p = Math.min(1, t / Math.max(0.05, warn));
      const col =
        h.kind === 'water_jet' ? '92, 225, 230' :
        h.kind === 'root_spike' ? '128, 255, 155' :
        '255, 110, 60';
      ctx.fillStyle = `rgba(${col}, ${0.14 + p * 0.24})`;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${col}, ${0.55 + p * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Inner expanding fill showing exact eruption timing
      ctx.fillStyle = `rgba(${col}, 0.35)`;
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(2, r * p), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const rem = 1 - (t - warn) / Math.max(0.05, active);
      const alpha = Math.min(1, rem * 2.2);
      if (h.kind === 'water_jet') {
        ctx.fillStyle = `rgba(40, 168, 196, ${0.7 * alpha})`;
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(180, 250, 255, ${0.9 * alpha})`;
        ctx.fillRect(hx - 4, hy - 14, 8, 16);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
        ctx.beginPath();
        ctx.arc(hx, hy - 12, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'root_spike') {
        ctx.fillStyle = `rgba(90, 58, 34, ${0.85 * alpha})`;
        ctx.beginPath();
        ctx.arc(hx, hy, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        // Wooden thorn spikes
        ctx.fillStyle = `rgba(60, 163, 75, ${0.95 * alpha})`;
        ctx.beginPath();
        ctx.moveTo(hx - 6, hy + 2);
        ctx.lineTo(hx, hy - 15);
        ctx.lineTo(hx + 6, hy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(180, 255, 130, ${0.85 * alpha})`;
        ctx.fillRect(hx - 1, hy - 12, 2, 10);
      } else {
        // lava_geyser / fire_puddle
        ctx.fillStyle = `rgba(255, 75, 30, ${0.78 * alpha})`;
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 200, 70, ${0.9 * alpha})`;
        ctx.beginPath();
        ctx.arc(hx, hy, r * (0.55 + Math.sin(time * 24) * 0.1), 0, Math.PI * 2);
        ctx.fill();
        if (h.kind === 'lava_geyser') {
          ctx.fillStyle = `rgba(255, 240, 160, ${0.85 * alpha})`;
          ctx.fillRect(hx - 3, hy - 14, 6, 14);
        }
      }
    }
    ctx.restore();
  }
}

// ============================================================================
// Multi-Tile Landmark Extraction (True 3/4 Secret of Mana Y-Sorting!)
// ============================================================================
function buildMapLandmarks(map) {
  if (!map) return;
  map._usesLandmarks = true;
  map._landmarks = [];
  if (!map.tiles || !map.rows || !map.cols) return;

  const rows = map.rows;
  const cols = map.cols;
  const tiles = map.tiles;
  const isOverworld = map.id === 'overworld' || map.theme === 'overworld';
  const visited = new Uint8Array(rows * cols);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const floodBox = (startR, startC, matchFn) => {
    let minC = startC;
    let maxC = startC;
    let minR = startR;
    let maxR = startR;
    const queue = [[startR, startC]];
    visited[startR * cols + startC] = 1;
    let head = 0;
    while (head < queue.length) {
      const [r, c] = queue[head++];
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      for (let d = 0; d < 4; d++) {
        const nr = r + dirs[d][0];
        const nc = c + dirs[d][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const idx = nr * cols + nc;
        if (visited[idx]) continue;
        if (matchFn(tiles[nr][nc])) {
          visited[idx] = 1;
          queue.push([nr, nc]);
        }
      }
    }
    return { minC, maxC, minR, maxR };
  };

  const isTree = (c, r) => r >= 0 && r < rows && c >= 0 && c < cols && tiles[r][c] === T.TREE;

  for (let r = 0; r < rows; r++) {
    const row = tiles[r];
    for (let c = 0; c < cols; c++) {
      const tile = row[c];
      const idx = r * cols + c;

      // 1. Contiguous rectangular cottage blocks (T.HOUSE_ROOF + T.HOUSE_WALL)
      if (!visited[idx] && (tile === T.HOUSE_ROOF || tile === T.HOUSE_WALL)) {
        const box = floodBox(r, c, (t) => t === T.HOUSE_ROOF || t === T.HOUSE_WALL);
        const centerX = ((box.minC + box.maxC + 1) / 2) * TILE;
        const bottomWallY = (box.maxR + 1) * TILE;
        map._landmarks.push({
          kind: 'cottage',
          x: centerX,
          y: bottomWallY + 2,
        });
        continue;
      }

      // 2. Contiguous 2x2 Mana Healing Spring (T.SPRING)
      if (!visited[idx] && tile === T.SPRING) {
        const box = floodBox(r, c, (t) => t === T.SPRING);
        const centerX = ((box.minC + box.maxC + 1) / 2) * TILE;
        const centerY = ((box.minR + box.maxR + 1) / 2) * TILE;
        map._landmarks.push({
          kind: 'fountain',
          x: centerX,
          y: centerY + 12,
        });
        continue;
      }

      // 3. 2-wide Elemental Temple Gates on Overworld
      if (
        isOverworld &&
        !visited[idx] &&
        (tile === T.PORTAL_EARTH || tile === T.PORTAL_WATER || tile === T.PORTAL_FIRE)
      ) {
        const targetTile = tile;
        const box = floodBox(r, c, (t) => t === targetTile);
        const centerX = ((box.minC + box.maxC + 1) / 2) * TILE;
        const portalBottomY = (box.maxR + 1) * TILE;
        const element =
          targetTile === T.PORTAL_EARTH ? 'earth' : targetTile === T.PORTAL_WATER ? 'water' : 'fire';
        map._landmarks.push({
          kind: 'temple_gate',
          element,
          x: centerX,
          y: portalBottomY + 4,
        });
        continue;
      }

      // 4. Temple / Arena Pillars
      if (tile === T.PILLAR) {
        map._landmarks.push({
          kind: 'pillar',
          x: c * TILE + 8,
          y: r * TILE + 16,
        });
        continue;
      }

      // 5. Lush Staggered Oak Trees (isolated trees + ~2-tile staggered woodland clusters)
      if (tile === T.TREE) {
        const isolated = !isTree(c, r - 1) && !isTree(c, r + 1) && !isTree(c - 1, r) && !isTree(c + 1, r);
        if (isolated || (c + (r % 2)) % 2 === 0) {
          map._landmarks.push({
            kind: 'tree',
            x: c * TILE + 8,
            y: r * TILE + 16,
          });
        }
      }
    }
  }

  // 6. Scenic Azure River Waterwheel right beside the main east bridge on Overworld
  if (isOverworld) {
    map._landmarks.push({
      kind: 'waterwheel',
      x: 40.5 * TILE,
      y: 22.8 * TILE,
    });
  }
}

// ============================================================================
// Lush SNES Ambient Environment & Ground Depth Shadow System
// ============================================================================
const envState = {
  theme: 'overworld',
  chimneys: [],         // [{ x, y, timer }]
  smokePuffs: [],       // [{ x, y, vx, vy, r, life, maxLife }]
  waterfallSources: [], // [{ x, y, timer, spread }]
  mistPuffs: [],        // [{ x, y, vx, vy, r, life, maxLife }]
  springCenters: [],    // [{ x, y }]
  altars: [],           // [{ x, y }]
  portalGlows: [],      // [{ x, y, color }]
  motes: [],            // lean pool of 22 ambient motes
};

const ELEVATED_SHADOW_CASTERS = new Set([
  T.TREE,
  T.CLIFF,
  T.HOUSE_WALL,
  T.STONE_WALL,
  T.PILLAR,
]);

const NO_SHADOW_RECEIVERS = new Set([
  T.TREE,
  T.CLIFF,
  T.HOUSE_WALL,
  T.HOUSE_ROOF,
  T.STONE_WALL,
  T.CHASM,
  T.SANCTUM_VOID,
]);

function seedAmbientMote(mote, theme, camX, camY, randomScreen = false) {
  const pad = 28;
  mote.x = camX - pad + Math.random() * (CANVAS_W + pad * 2);
  mote.y = camY - pad + Math.random() * (CANVAS_H + pad * 2);
  mote.phase = Math.random() * Math.PI * 2;
  mote.life = 2.5 + Math.random() * 5.0;
  mote.maxLife = mote.life;

  if (theme === 'overworld') {
    const roll = Math.random();
    if (roll < 0.14) {
      mote.kind = 'butterfly';
      mote.vx = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 10);
      mote.vy = (Math.random() - 0.5) * 8;
      mote.color = Math.random() < 0.5 ? '#fff3a8' : Math.random() < 0.5 ? '#9ceeff' : '#ffb7d5';
      mote.size = 2;
    } else if (roll < 0.52) {
      mote.kind = 'leaf';
      mote.vx = 9 + Math.random() * 11;
      mote.vy = 6 + Math.random() * 8;
      mote.color = Math.random() < 0.5 ? '#63c74d' : '#a8e858';
      mote.size = 2;
      if (!randomScreen) mote.y = camY - 12 - Math.random() * 20;
    } else {
      mote.kind = 'pollen';
      mote.vx = (Math.random() - 0.3) * 8;
      mote.vy = -3 - Math.random() * 5;
      mote.color = Math.random() < 0.65 ? '#ffe98a' : '#d6ff9e';
      mote.size = 1.5;
    }
  } else if (theme === 'earth') {
    mote.kind = Math.random() < 0.35 ? 'firefly' : 'spore';
    mote.vx = (Math.random() - 0.5) * 7;
    mote.vy = mote.kind === 'firefly' ? -4 + Math.random() * 8 : -2 - Math.random() * 4;
    mote.color = mote.kind === 'firefly' ? '#98f582' : '#d9a45b';
    mote.size = mote.kind === 'firefly' ? 2 : 1.5;
  } else if (theme === 'water') {
    mote.kind = Math.random() < 0.55 ? 'sparkle' : 'mist';
    mote.vx = (Math.random() - 0.5) * 9;
    mote.vy = mote.kind === 'sparkle' ? -10 - Math.random() * 10 : -3 - Math.random() * 4;
    mote.color = mote.kind === 'sparkle' ? '#aef8ff' : '#d8f6ff';
    mote.size = mote.kind === 'sparkle' ? 1.5 : 3;
    if (!randomScreen && mote.kind === 'sparkle') mote.y = camY + CANVAS_H + 8;
  } else if (theme === 'fire') {
    mote.kind = 'ember';
    mote.vx = (Math.random() - 0.45) * 14;
    mote.vy = -18 - Math.random() * 20;
    mote.color = Math.random() < 0.45 ? '#ffcf5c' : '#ff6b2b';
    mote.size = Math.random() < 0.5 ? 2 : 1.5;
    if (!randomScreen) mote.y = camY + CANVAS_H + 10;
  } else if (theme === 'sanctum') {
    mote.kind = Math.random() < 0.28 ? 'ribbon' : 'star';
    mote.vx = mote.kind === 'ribbon' ? 14 + Math.random() * 12 : (Math.random() - 0.5) * 4;
    mote.vy = mote.kind === 'ribbon' ? -5 - Math.random() * 6 : -3 - Math.random() * 4;
    mote.color = Math.random() < 0.5 ? '#c792ff' : '#8ef6ff';
    mote.size = mote.kind === 'ribbon' ? 2.5 : 1.5;
  } else {
    // rush colosseum
    mote.kind = 'pollen';
    mote.vx = (Math.random() - 0.5) * 8;
    mote.vy = -5 - Math.random() * 6;
    mote.color = '#f4d06f';
    mote.size = 1.5;
  }
}

function initMapEnvironment(map) {
  envState.theme = map?.theme || 'overworld';
  envState.chimneys = [];
  envState.smokePuffs = [];
  envState.waterfallSources = [];
  envState.mistPuffs = [];
  envState.springCenters = [];
  envState.altars = [];
  envState.portalGlows = [];
  envState.motes = [];

  if (!map || !map.tiles) return;

  // Align chimney smoke cleanly with the top-right stone chimney on each cottage landmark
  const hasCottageLandmarks =
    map._usesLandmarks && Array.isArray(map._landmarks) && map._landmarks.some((lm) => lm.kind === 'cottage');
  if (hasCottageLandmarks) {
    for (const lm of map._landmarks) {
      if (lm.kind === 'cottage') {
        envState.chimneys.push({
          x: lm.x + 21,
          y: lm.y - 72,
          timer: Math.random() * 0.9,
        });
      }
    }
  }

  let springSumX = 0;
  let springSumY = 0;
  let springCount = 0;

  for (let r = 0; r < map.rows; r++) {
    const row = map.tiles[r];
    for (let c = 0; c < map.cols; c++) {
      const tile = row[c];
      if (!hasCottageLandmarks && tile === T.HOUSE_ROOF) {
        const upSame = r > 0 && map.tiles[r - 1][c] === T.HOUSE_ROOF;
        const rightSame = c + 1 < map.cols && row[c + 1] === T.HOUSE_ROOF;
        if (!upSame && !rightSame) {
          envState.chimneys.push({
            x: c * TILE + 12,
            y: r * TILE + 2,
            timer: Math.random() * 0.9,
          });
        }
      } else if (tile === T.SPRING) {
        springSumX += c * TILE + 8;
        springSumY += r * TILE + 8;
        springCount++;
      } else if (tile === T.ALTAR) {
        envState.altars.push({ x: c * TILE + 8, y: r * TILE + 8 });
      } else if (tile === T.PORTAL_EARTH) {
        envState.portalGlows.push({ x: c * TILE + 8, y: r * TILE + 8, color: 'rgba(130, 225, 110, 0.24)' });
      } else if (tile === T.PORTAL_WATER) {
        envState.portalGlows.push({ x: c * TILE + 8, y: r * TILE + 8, color: 'rgba(92, 225, 240, 0.26)' });
      } else if (tile === T.PORTAL_FIRE) {
        envState.portalGlows.push({ x: c * TILE + 8, y: r * TILE + 8, color: 'rgba(255, 120, 55, 0.26)' });
      }
    }
  }

  if (springCount > 0) {
    envState.springCenters.push({ x: springSumX / springCount, y: springSumY / springCount });
  }

  // Gentle white waterfall mist emitters along the northern Azure River & Water Temple lake cliff + waterwheel
  if (map.id === 'overworld' || map.theme === 'overworld') {
    envState.waterfallSources.push(
      { x: 43.0 * TILE, y: 2.3 * TILE, spread: 20, timer: 0.1 },
      { x: 48.5 * TILE, y: 3.2 * TILE, spread: 22, timer: 0.25 },
      { x: 54.0 * TILE, y: 3.2 * TILE, spread: 26, timer: 0.4 },
      { x: 59.0 * TILE, y: 3.2 * TILE, spread: 18, timer: 0.55 },
      { x: 40.9 * TILE, y: 22.7 * TILE, spread: 10, timer: 0.2 }
    );
  }

  const count = envState.theme === 'overworld' ? 24 : envState.theme === 'fire' ? 22 : 20;
  for (let i = 0; i < count; i++) {
    const m = {};
    seedAmbientMote(m, envState.theme, game.camera.x, game.camera.y, true);
    envState.motes.push(m);
  }
}

function updateAmbientEnvironment(dt) {
  const camX = game.camera.x;
  const camY = game.camera.y;
  const theme = envState.theme;
  const t = game.time;

  // Update theme ambient motes
  for (let i = 0; i < envState.motes.length; i++) {
    const m = envState.motes[i];
    m.life -= dt;
    m.phase += dt * (m.kind === 'butterfly' ? 9.5 : m.kind === 'leaf' ? 3.2 : 2.6);

    if (m.kind === 'butterfly') {
      m.x += (m.vx + Math.sin(m.phase * 0.45) * 14) * dt;
      m.y += (m.vy + Math.cos(m.phase * 0.7) * 12) * dt;
    } else if (m.kind === 'leaf') {
      m.x += (m.vx + Math.sin(m.phase) * 10) * dt;
      m.y += (m.vy + Math.cos(m.phase * 0.8) * 3) * dt;
    } else if (m.kind === 'ember') {
      m.x += (m.vx + Math.sin(m.phase * 1.4) * 12) * dt;
      m.y += m.vy * dt;
    } else if (m.kind === 'ribbon') {
      m.x += m.vx * dt;
      m.y += (m.vy + Math.sin(m.phase * 1.2) * 10) * dt;
    } else {
      m.x += (m.vx + Math.sin(m.phase) * 5) * dt;
      m.y += (m.vy + Math.cos(m.phase * 0.9) * 3) * dt;
    }

    const outOfView =
      m.life <= 0 ||
      m.x < camX - 42 ||
      m.x > camX + CANVAS_W + 42 ||
      m.y < camY - 42 ||
      m.y > camY + CANVAS_H + 42;
    if (outOfView) {
      seedAmbientMote(m, theme, camX, camY, false);
    }
  }

  // Gentle cottage chimney smoke puffs in Overworld
  if (envState.chimneys.length > 0) {
    for (let i = 0; i < envState.chimneys.length; i++) {
      const ch = envState.chimneys[i];
      ch.timer -= dt;
      if (ch.timer <= 0) {
        ch.timer = 0.75 + Math.random() * 0.45;
        if (
          ch.x >= camX - 32 &&
          ch.x <= camX + CANVAS_W + 32 &&
          ch.y >= camY - 32 &&
          ch.y <= camY + CANVAS_H + 48 &&
          envState.smokePuffs.length < 24
        ) {
          envState.smokePuffs.push({
            x: ch.x + (Math.random() - 0.5) * 2,
            y: ch.y,
            vx: 4 + Math.random() * 4,
            vy: -9 - Math.random() * 4,
            r: 2.0,
            life: 1.9 + Math.random() * 0.6,
            maxLife: 2.4,
          });
        }
      }
    }

    for (let i = envState.smokePuffs.length - 1; i >= 0; i--) {
      const sp = envState.smokePuffs[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        envState.smokePuffs.splice(i, 1);
        continue;
      }
      sp.x += (sp.vx + Math.sin(t * 2 + i) * 2.5) * dt;
      sp.y += sp.vy * dt;
      sp.r += dt * 1.4;
    }
  }

  // Gentle white waterfall & waterwheel mist particles
  if (envState.waterfallSources.length > 0) {
    for (let i = 0; i < envState.waterfallSources.length; i++) {
      const wf = envState.waterfallSources[i];
      wf.timer -= dt;
      if (wf.timer <= 0) {
        wf.timer = 0.30 + Math.random() * 0.25;
        if (
          wf.x >= camX - 48 &&
          wf.x <= camX + CANVAS_W + 48 &&
          wf.y >= camY - 48 &&
          wf.y <= camY + CANVAS_H + 48 &&
          envState.mistPuffs.length < 26
        ) {
          envState.mistPuffs.push({
            x: wf.x + (Math.random() - 0.5) * wf.spread * 2,
            y: wf.y + (Math.random() - 0.5) * 5,
            vx: (Math.random() - 0.35) * 7,
            vy: -4 - Math.random() * 6,
            r: 2.2 + Math.random() * 1.8,
            life: 1.1 + Math.random() * 0.65,
            maxLife: 1.75,
          });
        }
      }
    }

    for (let i = envState.mistPuffs.length - 1; i >= 0; i--) {
      const mp = envState.mistPuffs[i];
      mp.life -= dt;
      if (mp.life <= 0) {
        envState.mistPuffs.splice(i, 1);
        continue;
      }
      mp.x += (mp.vx + Math.sin(t * 2.4 + i) * 3) * dt;
      mp.y += mp.vy * dt;
      mp.r += dt * 2.1;
    }
  }
}

function drawGroundDepthShadows(ctx, map, minCol, maxCol, minRow, maxRow) {
  const usesLandmarks = Boolean(map && map._usesLandmarks);
  ctx.save();
  for (let r = minRow; r <= maxRow; r++) {
    const row = map.tiles[r];
    if (!row) continue;
    const southRow = r + 1 < map.rows ? map.tiles[r + 1] : null;
    for (let c = minCol; c <= maxCol; c++) {
      const tile = row[c];
      if (!ELEVATED_SHADOW_CASTERS.has(tile)) continue;
      // Multi-tile landmarks render their own lush tailored oval shadows
      if (usesLandmarks && (tile === T.TREE || tile === T.HOUSE_WALL || tile === T.PILLAR)) continue;

      const x = c * TILE;
      const y = r * TILE;

      // Southern drop shadow onto walkable ground below cliffs & temple walls
      if (southRow) {
        const southTile = southRow[c];
        if (!NO_SHADOW_RECEIVERS.has(southTile) && southTile !== tile) {
          if (tile === T.TREE) {
            ctx.fillStyle = 'rgba(14, 34, 24, 0.24)';
            ctx.beginPath();
            ctx.ellipse(x + 8, y + TILE + 2.5, 7.5, 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(14, 18, 28, 0.26)';
            ctx.fillRect(x, y + TILE, TILE, 2);
            ctx.fillStyle = 'rgba(14, 18, 28, 0.12)';
            ctx.fillRect(x, y + TILE + 2, TILE, 3);
          }
        }
      }

      // Subtle eastern cast shadow for warm upper-left SNES sunlight depth
      if (c + 1 < map.cols && tile !== T.TREE && tile !== T.PILLAR) {
        const eastTile = row[c + 1];
        if (!NO_SHADOW_RECEIVERS.has(eastTile) && eastTile !== tile) {
          ctx.fillStyle = 'rgba(14, 18, 28, 0.16)';
          ctx.fillRect(x + TILE, y + 1, 2, TILE - 1);
        }
      }
    }
  }
  ctx.restore();
}

function drawAmbientEnvironment(ctx, time) {
  // Gentle white waterfall & waterwheel mist puffs
  if (envState.mistPuffs.length > 0) {
    ctx.save();
    for (let i = 0; i < envState.mistPuffs.length; i++) {
      const mp = envState.mistPuffs[i];
      const frac = Math.max(0, Math.min(1, mp.life / mp.maxLife));
      const fadeIn = Math.min(1, (1 - frac) * 4.5);
      const a = frac * fadeIn * 0.34;
      ctx.fillStyle = `rgba(235, 250, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(Math.round(mp.x), Math.round(mp.y), mp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cottage chimney smoke puffs
  if (envState.smokePuffs.length > 0) {
    ctx.save();
    for (let i = 0; i < envState.smokePuffs.length; i++) {
      const sp = envState.smokePuffs[i];
      const a = Math.max(0, Math.min(1, sp.life / sp.maxLife)) * 0.38;
      ctx.fillStyle = `rgba(246, 242, 232, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(Math.round(sp.x), Math.round(sp.y), sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Theme ambient motes (leaves, pollen, butterflies, embers, sparkles, stars)
  ctx.save();
  for (let i = 0; i < envState.motes.length; i++) {
    const m = envState.motes[i];
    const fade = Math.min(1, m.life * 1.4, (m.maxLife - m.life) * 2.0 + 0.15);
    const mx = Math.round(m.x);
    const my = Math.round(m.y);

    if (m.kind === 'butterfly') {
      const flap = Math.sin(m.phase * 2.2) > 0;
      ctx.globalAlpha = 0.92 * fade;
      ctx.fillStyle = '#181425';
      ctx.fillRect(mx, my, 1, 2);
      ctx.fillStyle = m.color;
      if (flap) {
        ctx.fillRect(mx - 2, my - 1, 2, 2);
        ctx.fillRect(mx + 1, my - 1, 2, 2);
      } else {
        ctx.fillRect(mx - 1, my, 1, 2);
        ctx.fillRect(mx + 1, my, 1, 2);
      }
    } else if (m.kind === 'leaf') {
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillStyle = m.color;
      const flip = Math.sin(m.phase) > 0;
      ctx.fillRect(mx, my, flip ? 3 : 2, flip ? 1 : 2);
      ctx.fillStyle = '#25713b';
      ctx.fillRect(mx + 1, my + 1, 1, 1);
    } else if (m.kind === 'ribbon') {
      ctx.globalAlpha = 0.45 * fade;
      ctx.fillStyle = m.color;
      ctx.fillRect(mx - 3, my, 6, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx, my, 2, 1);
    } else if (m.kind === 'mist') {
      ctx.globalAlpha = 0.18 * fade;
      ctx.fillStyle = m.color;
      ctx.fillRect(mx - 2, my, 5, 2);
    } else {
      // Glowing pollen, fireflies, sparkles, embers, stars
      const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(m.phase * 1.5 + time));
      ctx.globalAlpha = pulse * fade * 0.85;
      ctx.fillStyle = m.color;
      const sz = m.size > 1.7 ? 2 : 1;
      ctx.fillRect(mx, my, sz, sz);
      if (m.kind === 'ember' || m.kind === 'firefly' || m.kind === 'sparkle') {
        ctx.globalAlpha = pulse * fade * 0.25;
        ctx.fillRect(mx - 1, my - 1, sz + 2, sz + 2);
      }
    }
  }
  ctx.restore();
}

function drawLightingOverlay(ctx, camX, camY, time) {
  const map = game.map;
  if (!map) return;

  // Soft radial light helper
  const drawGlow = (wx, wy, rad, colorStr) => {
    const sx = wx - camX;
    const sy = wy - camY;
    if (sx < -rad || sy < -rad || sx > CANVAS_W + rad || sy > CANVAS_H + rad) return;
    const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, rad);
    g.addColorStop(0, colorStr);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Overworld: Soft diagonal sunlit god-rays & warm dappled forest light
  if (map.theme === 'overworld') {
    const rayOffsets = [42, 168, 294, 412];
    for (let i = 0; i < rayOffsets.length; i++) {
      const sway = Math.sin(time * 0.35 + i * 1.7) * 14;
      const rx = rayOffsets[i] - ((camX * 0.18) % 130) + sway;
      const alpha = 0.042 + 0.022 * Math.sin(time * 0.55 + i * 2.1);
      ctx.fillStyle = `rgba(255, 246, 198, ${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 42, 0);
      ctx.lineTo(rx + 128, CANVAS_H);
      ctx.lineTo(rx + 72, CANVAS_H);
      ctx.closePath();
      ctx.fill();
    }
    // Subtle sunlit upper-left warmth
    const sunG = ctx.createRadialGradient(36, 20, 4, 36, 20, 210);
    sunG.addColorStop(0, 'rgba(255, 242, 185, 0.09)');
    sunG.addColorStop(1, 'rgba(255, 242, 185, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, 250, 230);
  } else if (map.theme === 'earth') {
    // Faint amber cavern sunlight shafts
    for (let i = 0; i < 2; i++) {
      const rx = 90 + i * 210 + Math.sin(time * 0.3 + i) * 10;
      ctx.fillStyle = 'rgba(244, 208, 111, 0.038)';
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 36, 0);
      ctx.lineTo(rx + 100, CANVAS_H);
      ctx.lineTo(rx + 56, CANVAS_H);
      ctx.closePath();
      ctx.fill();
    }
  } else if (map.theme === 'water') {
    // Shimmering aqua caustic bands
    for (let i = 0; i < 3; i++) {
      const ry = ((i * 95 + time * 8) % (CANVAS_H + 40)) - 20;
      const alpha = 0.03 + 0.015 * Math.sin(time * 1.4 + i);
      ctx.fillStyle = `rgba(120, 245, 255, ${alpha.toFixed(4)})`;
      ctx.fillRect(0, ry, CANVAS_W, 14);
    }
  } else if (map.theme === 'fire') {
    // Warm volcanic heat shimmer glow from bottom
    const heatG = ctx.createLinearGradient(0, CANVAS_H - 95, 0, CANVAS_H);
    const pulse = 0.09 + 0.03 * Math.sin(time * 2.6);
    heatG.addColorStop(0, 'rgba(255, 90, 25, 0)');
    heatG.addColorStop(1, `rgba(255, 95, 30, ${pulse.toFixed(3)})`);
    ctx.fillStyle = heatG;
    ctx.fillRect(0, CANVAS_H - 95, CANVAS_W, 95);
  }

  // Sacred Mana Spring luminous turquoise halo
  for (let i = 0; i < envState.springCenters.length; i++) {
    const sc = envState.springCenters[i];
    drawGlow(sc.x, sc.y, 44 + Math.sin(time * 2.8) * 4, 'rgba(92, 235, 245, 0.24)');
  }

  // Mana Sanctuary Altar radiant golden-violet halo
  for (let i = 0; i < envState.altars.length; i++) {
    const al = envState.altars[i];
    drawGlow(al.x, al.y - 2, 34 + Math.sin(time * 3.4) * 3, 'rgba(244, 214, 120, 0.26)');
  }

  // Elemental Temple Archway portal glows
  for (let i = 0; i < envState.portalGlows.length; i++) {
    const pg = envState.portalGlows[i];
    drawGlow(pg.x, pg.y - 2, 24 + Math.sin(time * 3 + i) * 2, pg.color);
  }

  // Glowing player charge aura
  const p = game.player;
  if (p.charging && p.charge >= 20) {
    const lvl2 = p.charge >= 200;
    const lvl1 = p.charge >= 100;
    const rad = lvl2 ? 32 : lvl1 ? 24 : 16;
    const col = lvl2 ? 'rgba(120, 245, 255, 0.35)' : lvl1 ? 'rgba(255, 225, 110, 0.30)' : 'rgba(255, 225, 140, 0.16)';
    drawGlow(p.x, p.y, rad + Math.sin(time * 16) * 2, col);
  }

  // Glowing Elemental Spirit Summon aura halos
  for (let i = 0; i < game.spiritSummons.length; i++) {
    const s = game.spiritSummons[i];
    const frac = Math.max(0, Math.min(1, s.timer / (s.maxTimer || 0.78)));
    const alpha = (0.36 * Math.sin(frac * Math.PI)).toFixed(3);
    const col =
      s.spirit === 'ember'
        ? `rgba(255, 150, 55, ${alpha})`
        : s.spirit === 'aqua'
          ? `rgba(110, 245, 255, ${alpha})`
          : `rgba(125, 255, 155, ${alpha})`;
    drawGlow(s.x, s.y - 8, 38 + (1 - frac) * 14, col);
  }

  // Glowing projectiles (fireball, mana_orb, frost_shard)
  for (const pr of game.projectiles) {
    if (pr.kind === 'fireball' || pr.kind === 'fire_orb') {
      drawGlow(pr.x, pr.y, 18, 'rgba(255, 130, 45, 0.30)');
    } else if (pr.kind === 'mana_orb' || pr.kind === 'frost_shard') {
      drawGlow(pr.x, pr.y, 16, 'rgba(110, 240, 255, 0.25)');
    }
  }

  // Glowing lit props (braziers, torches, tide orbs, crystal switches)
  if (map.props) {
    for (const prop of map.props) {
      if (prop.kind === 'torch' || (prop.kind === 'brazier' && prop.active)) {
        drawGlow(prop.x, prop.y - 3, 24 + Math.sin(time * 10 + prop.x) * 2, 'rgba(255, 145, 50, 0.22)');
      } else if (prop.kind === 'tide_orb' && prop.active) {
        drawGlow(prop.x, prop.y - 2, 22, 'rgba(92, 225, 230, 0.22)');
      } else if (prop.kind === 'crystal_switch' && prop.active) {
        drawGlow(prop.x, prop.y - 2, 18, 'rgba(110, 255, 160, 0.20)');
      }
    }
  }

  // Glowing Boss aura (Phase 2 or Mana Beast)
  if (game.boss && game.boss.state !== 'dead') {
    if (game.boss.id === 'mana_beast') {
      drawGlow(game.boss.x, game.boss.y, 44, 'rgba(180, 120, 255, 0.25)');
    } else if (game.boss.phase >= 2) {
      drawGlow(game.boss.x, game.boss.y, 34, 'rgba(255, 95, 55, 0.22)');
    }
  }

  ctx.restore();

  // Subtle warm SNES color-grade & edge vignette for cinematic depth
  const vignetteTint =
    map.theme === 'overworld' ? 'rgba(16, 36, 26, 0.14)' :
    map.theme === 'fire' ? 'rgba(42, 8, 4, 0.27)' :
    map.theme === 'water' ? 'rgba(6, 26, 48, 0.22)' :
    map.theme === 'sanctum' ? 'rgba(18, 8, 42, 0.26)' :
    map.theme === 'rush' ? 'rgba(24, 18, 12, 0.16)' :
    'rgba(22, 16, 10, 0.22)';
  const vg = ctx.createRadialGradient(
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_H * 0.42,
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_W * 0.64
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, vignetteTint);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function updateSpiritSummons(dt) {
  for (let i = game.spiritSummons.length - 1; i >= 0; i--) {
    const s = game.spiritSummons[i];
    s.timer -= dt;
    if (s.timer <= 0) {
      game.spiritSummons.splice(i, 1);
    }
  }
}

function checkBossPhaseFlash() {
  if (game.boss && game.boss.phase >= 2 && (game.boss._lastFlashedPhase || 1) < 2) {
    game.boss._lastFlashedPhase = 2;
    const metaColor = BOSS_META[game.boss.id]?.color || '#ff6b35';
    game.triggerFlash(game.boss.id === 'cerberus' ? '#ff3b30' : metaColor, 0.38);
  }
}

// ============================================================================
// Main Update & Render Loop
// ============================================================================
function update(dt) {
  game.dt = dt;
  game.time += dt;

  // Fade transition handling
  if (game.fade.dir !== 0) {
    game.fade.alpha += game.fade.dir * dt * 3.4;
    if (game.fade.dir > 0 && game.fade.alpha >= 1) {
      game.fade.alpha = 1;
      const cb = game.fade.callback;
      game.fade.callback = null;
      if (cb) cb();
      game.fade.dir = -1;
    } else if (game.fade.dir < 0 && game.fade.alpha <= 0) {
      game.fade.alpha = 0;
      game.fade.dir = 0;
    }
  }

  // Screen shake & flash decay
  if (game.shake > 0) {
    game.shake = Math.max(0, game.shake - dt * 18);
  }
  if (game.flashAlpha > 0) {
    game.flashAlpha = Math.max(0, game.flashAlpha - dt * 1.45);
  }

  // Delayed victory transition after Mana Beast / Boss Rush final kill
  if (game._pendingVictoryTimer > 0) {
    game._pendingVictoryTimer -= dt;
    if (game._pendingVictoryTimer <= 0) {
      game._pendingVictoryTimer = 0;
      game.mode = 'victory';
      game.ui?.showVictory();
    }
  }

  // Always read & clear frame input so touch taps never get stuck
  const input = buildFrameInput();

  // Hitstop freeze frames (keep flash & UI ticking smoothly!)
  if (game.hitstop > 0) {
    checkBossPhaseFlash();
    game.hitstop = Math.max(0, game.hitstop - dt);
    game.ui?.update(dt);
    return;
  }

  if (game.mode === 'playing') {
    if (game.bossRush.active) {
      game.bossRush.timer += dt;
      if (!game.boss && game.bossRush.nextTimer > 0) {
        game.bossRush.nextTimer -= dt;
        if (game.bossRush.nextTimer <= 0) {
          game._spawnBossRushNext();
        }
      }
    }

    updatePlayer(game, input, dt);
    updateMapPuzzles(game, dt);
    game._checkBossTriggers();
    updateEnemies(game, dt);
    if (game.boss) updateBoss(game, game.boss, dt);
    updateProjectiles(game, dt);
    checkBossPhaseFlash();
    updateHazards(game, dt);
    updatePickups(game, dt);
    updateSpiritSummons(dt);
    updateParticles(game, dt);
    game._updateCamera(dt, false);
    updateAmbientEnvironment(dt);
  } else if (game.mode === 'title') {
    game._updateCamera(dt, false);
    updateAmbientEnvironment(dt);
  } else {
    // Ring menu, dialog, skilltree, victory, gameover: gently update visual particles/ambient
    updateSpiritSummons(dt * 0.25);
    updateParticles(game, dt * 0.25);
    updateAmbientEnvironment(dt * 0.35);
  }

  game.ui?.update(dt);
}

function render(ctx) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0d1020';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const map = game.map;
  if (!map || !game.sprites) return;

  // Integer-snapped camera + screen shake for ultra-crisp 16-bit pixels
  const shakeX = game.shake > 0.1 ? Math.round((Math.random() - 0.5) * game.shake * 2) : 0;
  const shakeY = game.shake > 0.1 ? Math.round((Math.random() - 0.5) * game.shake * 2) : 0;
  const camX = Math.round(game.camera.x) + shakeX;
  const camY = Math.round(game.camera.y) + shakeY;

  const animFrame = Math.floor(game.time * 12) % 60;

  ctx.save();
  ctx.translate(-camX, -camY);

  // Pass 1: Auto-Tiled Visible Tilemap (passes neighbor context: map, tx, ty)
  const minCol = Math.max(0, Math.floor(camX / TILE) - 1);
  const maxCol = Math.min(map.cols - 1, Math.ceil((camX + CANVAS_W) / TILE) + 1);
  const minRow = Math.max(0, Math.floor(camY / TILE) - 1);
  const maxRow = Math.min(map.rows - 1, Math.ceil((camY + CANVAS_H) / TILE) + 1);

  for (let r = minRow; r <= maxRow; r++) {
    const row = map.tiles[r];
    if (!row) continue;
    for (let c = minCol; c <= maxCol; c++) {
      game.sprites.drawTile(ctx, row[c], c * TILE, r * TILE, map.theme, animFrame, map, c, r);
    }
  }

  // Pass 1.5: Soft 3D Ground Cast Shadows under Cliffs & Temple Walls
  drawGroundDepthShadows(ctx, map, minCol, maxCol, minRow, maxRow);

  // Pass 2: Ground Hazards (warning telegraphs & active eruptions/beams)
  drawHazards(ctx, game.time);

  // Pass 3: True 3/4 Y-Sorted World Actors & Multi-Tile Landmarks
  // (Landmarks, Props, Chests, Pickups, NPCs, Enemies, Hero, Boss, Spirit Summons)
  const drawList = [];

  if (map._landmarks && map._landmarks.length > 0 && typeof game.sprites.drawLandmark === 'function') {
    const viewMinX = camX - 64;
    const viewMaxX = camX + CANVAS_W + 64;
    const viewMinY = camY - 64;
    const viewMaxY = camY + CANVAS_H + 96;
    for (let i = 0; i < map._landmarks.length; i++) {
      const lm = map._landmarks[i];
      if (lm.x < viewMinX || lm.x > viewMaxX || lm.y < viewMinY || lm.y > viewMaxY) continue;
      drawList.push({
        y: lm.y,
        draw: () => game.sprites.drawLandmark(ctx, lm, game.time),
      });
    }
  }

  if (map.props) {
    for (const prop of map.props) {
      drawList.push({
        y: prop.y ?? prop.ty * TILE + 8,
        draw: () => game.sprites.drawProp(ctx, prop, game.time),
      });
    }
  }

  if (map.chests) {
    for (const chest of map.chests) {
      drawList.push({
        y: chest.y ?? chest.ty * TILE + 8,
        draw: () =>
          game.sprites.drawProp(
            ctx,
            { x: chest.x, y: chest.y, kind: chest.opened ? 'chest_open' : 'chest_closed', opened: chest.opened },
            game.time
          ),
      });
    }
  }

  for (const pk of game.pickups) {
    drawList.push({
      y: pk.y - 2,
      draw: () => {
        if (pk.life < 3 && Math.floor(game.time * 16) % 2 === 0) return;
        game.sprites.drawPickup(ctx, pk, game.time);
      },
    });
  }

  if (map.npcs) {
    for (const npc of map.npcs) {
      drawList.push({
        y: npc.y,
        draw: () => game.sprites.drawNPC(ctx, npc, game.time),
      });
    }
  }

  for (const e of game.enemies) {
    drawList.push({
      y: e.y,
      draw: () => game.sprites.drawEnemy(ctx, e, game.time),
    });
  }

  if (game.mode !== 'title') {
    drawList.push({
      y: game.player.y,
      draw: () => game.sprites.drawHero(ctx, game.player, game.time),
    });
  }

  if (game.boss && game.boss.state !== 'dead') {
    drawList.push({
      y: game.boss.y + 4,
      draw: () => game.sprites.drawBoss(ctx, game.boss, game.time),
    });
  }

  for (let i = 0; i < game.spiritSummons.length; i++) {
    const summon = game.spiritSummons[i];
    drawList.push({
      y: summon.y + 6,
      draw: () => game.sprites.drawSpiritSummon?.(ctx, summon, game.time),
    });
  }

  drawList.sort((a, b) => a.y - b.y);
  for (let i = 0; i < drawList.length; i++) {
    drawList[i].draw();
  }

  // Pass 4: Projectiles
  for (const pr of game.projectiles) {
    game.sprites.drawProjectile(ctx, pr, game.time);
  }

  // Pass 5: Combat Particles (Normal + Additive Glow)
  for (const pt of game.particles) {
    const a = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 0.35)));
    ctx.save();
    ctx.globalAlpha = a;
    if (pt.glow) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pt.color || '#ffe57f';
    const sz = Math.max(1, Math.round((pt.size || 2) * (0.5 + a * 0.5)));
    ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
    ctx.restore();
  }

  // Pass 5.5: Lush Ambient Environment Layer (waterfall mist, smoke, leaves, pollen, butterflies, embers, sparkles)
  drawAmbientEnvironment(ctx, game.time);

  // Pass 7: Floating Damage & Status Numbers (world space)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of game.floatTexts) {
    const alpha = Math.max(0, Math.min(1, ft.life / 0.35));
    const pxSize = Math.max(7, Math.round(8 * (ft.scale || 1)));
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${pxSize}px monospace`;
    const fx = Math.round(ft.x);
    const fy = Math.round(ft.y);
    ctx.fillStyle = '#181425';
    ctx.fillText(ft.text, fx + 1, fy + 1);
    ctx.fillText(ft.text, fx - 1, fy);
    ctx.fillText(ft.text, fx, fy - 1);
    ctx.fillStyle = ft.color || '#ffffff';
    ctx.fillText(ft.text, fx, fy);
  }
  ctx.restore();

  ctx.restore(); // End camera world transform

  // Pass 6: Screen-Space Sunlit God-Rays, Glows & Warm SNES Atmosphere Grade
  drawLightingOverlay(ctx, camX, camY, game.time);

  // Pass 6.5: Subtle Screen Flash Post-Pass (Lv2 Mana Burst, Spirit Magic, Boss Phase 2 & Defeat)
  if (game.flashAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, game.flashAlpha);
    ctx.fillStyle = game.flashColor || '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }

  // Pass 8: Area Transition Fade Curtain
  if (game.fade.alpha > 0.01) {
    ctx.fillStyle = `rgba(10, 12, 24, ${Math.min(1, game.fade.alpha)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // Pass 9: Canvas UI Overlays (Secret of Mana Ring Menu, Minimap, Area Banner, Toasts)
  game.ui?.drawCanvasOverlays(ctx);
}

// ============================================================================
// Bootstrap
// ============================================================================
function boot() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('Missing #game-canvas element');
    return;
  }
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  game.audio = new SoundEngine();
  game.sprites = createSpriteBank();

  // Load Overworld for the living Title Screen backdrop before initializing UI
  game._loadMapImmediate('overworld');

  game.ui = new GameUI(game);
  game.ui.showTitle();

  initInput(canvas);

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render(ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
