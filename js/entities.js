// Mana Chronicle: Three Shrines — Player, Skills, Combat, Enemies, Projectiles, Hazards & Pickups
import { T, isSolidAt, isProjectileBlockedAt } from './maps.js';
import { damageBoss } from './bosses.js';

const TILE = 16;

// ============================================================================
// 12-Skill Tree across 3 Branches (Blade, Vitality, Arcane)
// ============================================================================
export const SKILLS = [
  // Blade Branch (Crimson)
  {
    id: 'keen_edge',
    branch: 'blade',
    tier: 1,
    name: 'Keen Edge',
    desc: '+18% Weapon ATK per rank.',
    maxRank: 3,
    req: null,
    icon: 'sword',
  },
  {
    id: 'swift_charge',
    branch: 'blade',
    tier: 2,
    name: 'Swift Charge',
    desc: '+35% Weapon Charge speed per rank.',
    maxRank: 2,
    req: 'keen_edge',
    icon: 'sword',
  },
  {
    id: 'whirlwind',
    branch: 'blade',
    tier: 2,
    name: 'Whirlwind Arc',
    desc: '+25% Sword reach & Cyclone Slash radius per rank.',
    maxRank: 2,
    req: 'keen_edge',
    icon: 'sword',
  },
  {
    id: 'executioner',
    branch: 'blade',
    tier: 3,
    name: 'Executioner',
    desc: '+12% Crit Chance & +35% Crit DMG per rank.',
    maxRank: 2,
    req: 'swift_charge',
    icon: 'sword',
  },

  // Vitality Branch (Emerald)
  {
    id: 'mana_heart',
    branch: 'vitality',
    tier: 1,
    name: 'Mana Heart',
    desc: '+25 Max HP & +12 Max MP per rank.',
    maxRank: 3,
    req: null,
    icon: 'heal_light',
  },
  {
    id: 'phantom_step',
    branch: 'vitality',
    tier: 2,
    name: 'Phantom Step',
    desc: '-22% Roll Cooldown & longer invulnerability.',
    maxRank: 2,
    req: 'mana_heart',
    icon: 'boomerang',
  },
  {
    id: 'life_siphon',
    branch: 'vitality',
    tier: 2,
    name: 'Life Siphon',
    desc: 'Restore 6 HP & 4 MP per rank on enemy defeat.',
    maxRank: 2,
    req: 'mana_heart',
    icon: 'candy',
  },
  {
    id: 'second_wind',
    branch: 'vitality',
    tier: 3,
    name: 'Second Wind',
    desc: 'Survive fatal damage once per map with 45% HP.',
    maxRank: 1,
    req: 'phantom_step',
    icon: 'heal_light',
  },

  // Arcane Branch (Sapphire)
  {
    id: 'boomerang_reach',
    branch: 'arcane',
    tier: 1,
    name: 'Gale Reach',
    desc: '+30% Boomerang range & +20% flight speed per rank.',
    maxRank: 2,
    req: null,
    icon: 'boomerang',
  },
  {
    id: 'explosive_yolks',
    branch: 'arcane',
    tier: 2,
    name: 'Explosive Yolks',
    desc: '+30% Egg blast radius & +20% blast DMG per rank.',
    maxRank: 2,
    req: 'boomerang_reach',
    icon: 'egg_launcher',
  },
  {
    id: 'elemental_ward',
    branch: 'arcane',
    tier: 2,
    name: 'Spirit Attunement',
    desc: '+22% Spirit Magic DMG & -15% MP cost per rank.',
    maxRank: 3,
    req: 'boomerang_reach',
    icon: 'fireball',
  },
  {
    id: 'mana_nova',
    branch: 'arcane',
    tier: 3,
    name: 'Mana Nova',
    desc: 'Dodge Roll unleashes an Arcane Shockwave hurting nearby foes.',
    maxRank: 1,
    req: 'elemental_ward',
    icon: 'frost_nova',
  },
];

export function getSkillRank(player, id) {
  return (player && player.skills && player.skills[id]) || 0;
}

export function getPlayerStats(player) {
  const lvl = Math.max(1, (player && player.level) || 1);
  const keenEdge = getSkillRank(player, 'keen_edge');
  const swiftCharge = getSkillRank(player, 'swift_charge');
  const whirlwind = getSkillRank(player, 'whirlwind');
  const executioner = getSkillRank(player, 'executioner');
  const manaHeart = getSkillRank(player, 'mana_heart');
  const phantomStep = getSkillRank(player, 'phantom_step');
  const boomReach = getSkillRank(player, 'boomerang_reach');
  const eggYolks = getSkillRank(player, 'explosive_yolks');
  const elemWard = getSkillRank(player, 'elemental_ward');

  const baseAtk = 14 + (lvl - 1) * 3 + ((player && player.bonusAtk) || 0);
  const atk = Math.round(baseAtk * (1 + 0.18 * keenEdge));
  const maxHp = 100 + (lvl - 1) * 18 + ((player && player.bonusMaxHp) || 0) + 25 * manaHeart;
  const maxMp = 40 + (lvl - 1) * 6 + ((player && player.bonusMaxMp) || 0) + 12 * manaHeart;

  return {
    atk,
    maxHp,
    maxMp,
    chargeRate: 76 * (1 + 0.35 * swiftCharge),
    rollCd: Math.max(0.24, 0.60 * (1 - 0.22 * phantomStep)),
    rollIframes: 0.26 + 0.08 * phantomStep,
    critChance: 0.08 + 0.12 * executioner,
    critMult: 1.5 + 0.35 * executioner,
    boomerangRange: 114 * (1 + 0.30 * boomReach),
    boomerangSpeed: 218 * (1 + 0.20 * boomReach),
    eggRadius: 27 * (1 + 0.30 * eggYolks),
    eggDmgMult: 1 + 0.20 * eggYolks,
    elemDmgMult: 1 + 0.22 * elemWard,
    mpCostMult: Math.max(0.50, 1 - 0.15 * elemWard),
    swordRangeMult: 1 + 0.25 * whirlwind,
    moveSpeed: 94,
  };
}

// ============================================================================
// Player Factory
// ============================================================================
export function createPlayer(x = 0, y = 0) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    w: 12,
    h: 12,
    dir: 'down',
    animTimer: 0,
    moving: false,
    hp: 100,
    maxHp: 100,
    mp: 40,
    maxMp: 40,
    level: 1,
    xp: 0,
    nextXp: 50,
    sp: 1,
    gold: 0,
    bonusAtk: 0,
    bonusMaxHp: 0,
    bonusMaxMp: 0,
    weapon: 'sword',
    spell: 'fireball',
    unlockedWeapons: { sword: true, boomerang: true, egg_launcher: false },
    unlockedSpirits: { ember: true, aqua: false, terra: false },
    items: { candy: 4, walnut: 2 },
    skills: {},
    // Combat state
    charge: 0,
    charging: false,
    chargeHoldTime: 0,
    chargeTierNotified: 0,
    chargeTickAccum: 0,
    attackTimer: 0,
    attackDuration: 0,
    attackAngle: Math.PI / 2,
    attackLevel: 0,
    attackCooldown: 0,
    attackHitSet: new Set(),
    rollTimer: 0,
    rollCooldown: 0,
    rollDx: 0,
    rollDy: 1,
    invulnTimer: 0,
    hurtTimer: 0,
    knockVx: 0,
    knockVy: 0,
    secondWindUsed: false,
    manaOre: 0,
    goldenFeathers: 0,
    // Internal helpers
    pushTimer: 0,
    pushPropId: null,
    portalCooldown: 0.4,
    springCooldown: 0,
    toastCooldown: 0,
    mpRegenTimer: 0,
    _stepDustTimer: 0.12,
  };
}

// ============================================================================
// Enemy Definitions & Factory (10 Distinct Secret of Mana Enemies)
// ============================================================================
let _enemyUid = 1;

const ENEMY_SPECS = {
  rabite:      { hp: 28, atk: 7,  xp: 12, speed: 48, r: 7,  flying: false, aggro: 110, color: '#f4c65d' },
  mushboom:    { hp: 38, atk: 9,  xp: 16, speed: 34, r: 7,  flying: false, aggro: 115, color: '#d95763' },
  goblin:      { hp: 46, atk: 11, xp: 20, speed: 58, r: 7,  flying: false, aggro: 130, color: '#6abe30' },
  golem:       { hp: 78, atk: 15, xp: 34, speed: 30, r: 9,  flying: false, aggro: 135, color: '#9badb7' },
  aqua_slime:  { hp: 52, atk: 12, xp: 24, speed: 42, r: 7,  flying: false, aggro: 125, color: '#5fcde4' },
  coral_crab:  { hp: 66, atk: 14, xp: 28, speed: 54, r: 8,  flying: false, aggro: 130, color: '#df7126' },
  ember_imp:   { hp: 58, atk: 15, xp: 32, speed: 58, r: 7,  flying: false, aggro: 145, color: '#ff5252' },
  magma_bat:   { hp: 44, atk: 13, xp: 26, speed: 68, r: 7,  flying: true,  aggro: 150, color: '#ff944d' },
  mini_chick:  { hp: 22, atk: 8,  xp: 6,  speed: 74, r: 6,  flying: false, aggro: 220, color: '#ffe57f' },
  forest_wisp: { hp: 32, atk: 11, xp: 10, speed: 54, r: 6,  flying: true,  aggro: 220, color: '#7ef9ff' },
};

export function createEnemy(kind, x, y) {
  const spec = ENEMY_SPECS[kind] || ENEMY_SPECS.rabite;
  return {
    id: _enemyUid++,
    kind,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    r: spec.r,
    hp: spec.hp,
    maxHp: spec.hp,
    atk: spec.atk,
    xp: spec.xp,
    speed: spec.speed,
    flying: spec.flying,
    aggroRange: spec.aggro,
    color: spec.color,
    aiState: 'idle',
    aiTimer: 0.4 + Math.random() * 0.9,
    actionCooldown: 0.8 + Math.random() * 1.1,
    wanderAngle: Math.random() * Math.PI * 2,
    animTimer: Math.random() * 10,
    hurtTimer: 0,
    slowTimer: 0,
    knockVx: 0,
    knockVy: 0,
    facing: 1,
    hopPhase: 0,
    _stepDustTimer: 0.15 + Math.random() * 0.35,
  };
}

// ============================================================================
// Geometry & Collision Helpers (Corner-Sliding Movement!)
// ============================================================================
function dirToAngle(dir) {
  if (dir === 'up') return -Math.PI / 2;
  if (dir === 'down') return Math.PI / 2;
  if (dir === 'left') return Math.PI;
  return 0;
}

function angleToDir(angle) {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (a >= -Math.PI / 4 && a < Math.PI / 4) return 'right';
  if (a >= Math.PI / 4 && a < (3 * Math.PI) / 4) return 'down';
  if (a >= -(3 * Math.PI) / 4 && a < -Math.PI / 4) return 'up';
  return 'left';
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function isBoxBlocked(map, cx, cy, hw, hh, flying = false) {
  if (!map) return false;
  const maxX = map.cols * TILE - hw;
  const maxY = map.rows * TILE - hh;
  if (cx < hw || cy < hh || cx > maxX || cy > maxY) return true;
  const check = flying ? isProjectileBlockedAt : isSolidAt;
  return (
    check(map, cx - hw, cy - hh) ||
    check(map, cx + hw, cy - hh) ||
    check(map, cx - hw, cy + hh) ||
    check(map, cx + hw, cy + hh)
  );
}

function moveWithSlide(map, entity, dx, dy, hw = 4.5, hh = 4.5, flying = false) {
  if (!map) {
    entity.x += dx;
    entity.y += dy;
    return;
  }
  const slideAmt = 3.2;

  // Horizontal pass
  if (dx !== 0) {
    const nx = entity.x + dx;
    if (!isBoxBlocked(map, nx, entity.y, hw, hh, flying)) {
      entity.x = nx;
    } else if (dy === 0) {
      // Corner-sliding: if one vertical corner is free, nudge smoothly toward it
      const check = flying ? isProjectileBlockedAt : isSolidAt;
      const edgeX = dx > 0 ? nx + hw : nx - hw;
      const topBlocked = check(map, edgeX, entity.y - hh);
      const botBlocked = check(map, edgeX, entity.y + hh);
      if (topBlocked && !botBlocked) {
        const ny = entity.y + Math.min(Math.abs(dx) * 0.9, slideAmt);
        if (!isBoxBlocked(map, entity.x, ny, hw, hh, flying)) entity.y = ny;
      } else if (botBlocked && !topBlocked) {
        const ny = entity.y - Math.min(Math.abs(dx) * 0.9, slideAmt);
        if (!isBoxBlocked(map, entity.x, ny, hw, hh, flying)) entity.y = ny;
      }
    }
  }

  // Vertical pass
  if (dy !== 0) {
    const ny = entity.y + dy;
    if (!isBoxBlocked(map, entity.x, ny, hw, hh, flying)) {
      entity.y = ny;
    } else if (dx === 0) {
      const check = flying ? isProjectileBlockedAt : isSolidAt;
      const edgeY = dy > 0 ? ny + hh : ny - hh;
      const leftBlocked = check(map, entity.x - hw, edgeY);
      const rightBlocked = check(map, entity.x + hw, edgeY);
      if (leftBlocked && !rightBlocked) {
        const nx = entity.x + Math.min(Math.abs(dy) * 0.9, slideAmt);
        if (!isBoxBlocked(map, nx, entity.y, hw, hh, flying)) entity.x = nx;
      } else if (rightBlocked && !leftBlocked) {
        const nx = entity.x - Math.min(Math.abs(dy) * 0.9, slideAmt);
        if (!isBoxBlocked(map, nx, entity.y, hw, hh, flying)) entity.x = nx;
      }
    }
  }
}

function getTileAt(map, px, py) {
  if (!map || !map.tiles) return T.STONE_WALL;
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return T.STONE_WALL;
  return map.tiles[ty][tx];
}

// ============================================================================
// Prop Activation & Pushable Boulders
// ============================================================================
function normalizePropBaseKind(kind) {
  if (!kind) return '';
  if (kind.startsWith('crystal_switch')) return 'crystal_switch';
  if (kind.startsWith('tide_orb')) return 'tide_orb';
  if (kind.startsWith('brazier')) return 'brazier';
  if (kind.startsWith('boulder')) return 'boulder';
  return kind;
}

export function activateProp(game, prop, source = 'weapon') {
  if (!prop || prop.hitCooldown > 0) return false;
  const base = normalizePropBaseKind(prop.kind);

  // Reset crystal support (maps.js uses role === 'reset_boulders')
  if ((base === 'mana_crystal' && prop.isReset) || prop.role === 'reset_boulders') {
    prop.hitCooldown = 0.6;
    if (game.map && game.map.props) {
      for (const p of game.map.props) {
        if (p.kind === 'boulder' && !p.active) {
          if (typeof p.homeX === 'number' && typeof p.homeY === 'number') {
            p.x = p.homeX;
            p.y = p.homeY;
            p.tx = Math.floor(p.x / TILE);
            p.ty = Math.floor(p.y / TILE);
            p.sliding = null;
          } else if (p.initTx !== undefined && p.initTy !== undefined) {
            p.tx = p.initTx;
            p.ty = p.initTy;
            p.x = p.tx * TILE + 8;
            p.y = p.ty * TILE + 8;
            p.sliding = null;
          }
        }
      }
    }
    game.audio?.playSfx('puzzleChime');
    game.spawnBurst(prop.x, prop.y, '#7ef9ff', 14, 70);
    game.spawnFloatText(prop.x, prop.y - 10, 'BOULDERS RESET', '#7ef9ff', 0.9);
    return true;
  }

  if (base === 'crystal_switch' || base === 'tide_orb' || base === 'brazier') {
    // Fire Temple braziers only ignite from fireball, eggs, sword, or direct interact
    if (
      base === 'brazier' &&
      source !== 'fireball' &&
      source !== 'egg' &&
      source !== 'mega_egg' &&
      source !== 'sword' &&
      source !== 'interact'
    ) {
      return false;
    }
    prop.hitCooldown = 0.35;
    if (!prop.active) {
      prop.active = true;
      const color = base === 'brazier' ? '#ff944d' : base === 'tide_orb' ? '#5ce1e6' : '#ffe57f';
      const label = base === 'brazier' ? 'IGNITED!' : base === 'tide_orb' ? 'TIDE ORB!' : 'SWITCH ON!';
      game.audio?.playSfx('puzzleChime');
      game.spawnBurst(prop.x, prop.y, color, 14, 75);
      game.spawnFloatText(prop.x, prop.y - 10, label, color, 0.9);
      return true;
    } else if (source === 'interact') {
      game.spawnFloatText(prop.x, prop.y - 10, 'ALREADY ACTIVE', '#cde6ff', 0.8);
    }
  }
  return false;
}

function updatePushableProps(game, dt) {
  const map = game.map;
  if (!map || !map.props) return;
  for (const prop of map.props) {
    if (prop.hitCooldown > 0) prop.hitCooldown = Math.max(0, prop.hitCooldown - dt);
    if (prop.pushable && prop.initTx === undefined) {
      prop.initTx = prop.tx;
      prop.initTy = prop.ty;
    }
    if (prop.sliding) {
      prop.sliding.t += dt;
      const p = Math.min(1, prop.sliding.t / prop.sliding.duration);
      const ease = 1 - (1 - p) * (1 - p);
      prop.x = prop.sliding.fromX + (prop.sliding.toX - prop.sliding.fromX) * ease;
      prop.y = prop.sliding.fromY + (prop.sliding.toY - prop.sliding.fromY) * ease;
      if (p >= 1) {
        prop.x = prop.sliding.toX;
        prop.y = prop.sliding.toY;
        prop.sliding = null;
      }
    }
  }
}

function tryPushBoulder(game, player, moveX, moveY, dt) {
  const map = game.map;
  if (!map || !map.props || (moveX === 0 && moveY === 0)) {
    player.pushTimer = 0;
    player.pushPropId = null;
    return;
  }
  // Cardinal dominant push direction
  let pdx = 0;
  let pdy = 0;
  if (Math.abs(moveX) >= Math.abs(moveY)) pdx = moveX > 0 ? 1 : -1;
  else pdy = moveY > 0 ? 1 : -1;

  const probeX = player.x + pdx * 11;
  const probeY = player.y + pdy * 11;

  let target = null;
  for (const prop of map.props) {
    if (!prop.pushable) continue;
    if (prop.sliding) continue;
    if (Math.abs(prop.x - probeX) < 10 && Math.abs(prop.y - probeY) < 10) {
      target = prop;
      break;
    }
  }

  if (!target) {
    player.pushTimer = 0;
    player.pushPropId = null;
    return;
  }

  if (player.pushPropId !== target.id) {
    player.pushPropId = target.id;
    player.pushTimer = 0;
  }
  player.pushTimer += dt;
  if (player.pushTimer < 0.16) return;

  player.pushTimer = 0;
  const destTx = target.tx + pdx;
  const destTy = target.ty + pdy;
  if (destTx < 0 || destTy < 0 || destTx >= map.cols || destTy >= map.rows) return;

  const destX = destTx * TILE + 8;
  const destY = destTy * TILE + 8;

  // Check tile & other props at destination
  if (isSolidAt(map, destX, destY, target)) return;
  for (const other of map.props) {
    if (other === target) continue;
    if (other.tx === destTx && other.ty === destTy) return;
  }
  // Do not push onto enemies
  for (const e of game.enemies) {
    if (distSq(e.x, e.y, destX, destY) < 14 * 14) return;
  }

  target.sliding = {
    fromX: target.x,
    fromY: target.y,
    toX: destX,
    toY: destY,
    t: 0,
    duration: 0.22,
  };
  target.tx = destTx;
  target.ty = destTy;
  game.audio?.playSfx('armorClank');
  game.spawnBurst(target.x, target.y + 4, '#c2a878', 6, 35);
}

// ============================================================================
// Quest Helpers & NPC Dialogs
// ============================================================================
export function syncQuestProgress(game) {
  const q = game.progress?.quests;
  if (!q) return;
  const seals = game.progress.seals;
  const sealCount = (seals.earth ? 1 : 0) + (seals.water ? 1 : 0) + (seals.fire ? 1 : 0);
  if (q.elder_seals) q.elder_seals.count = sealCount;
  if (q.baker_eggs) q.baker_eggs.count = game.progress.defeatedBosses.chicken_king ? 1 : 0;
  if (q.smith_ore) q.smith_ore.count = Math.min(q.smith_ore.target || 3, game.player.manaOre || 0);
}

function updateNpcMarkers(game) {
  if (!game.map || !game.map.npcs) return;
  syncQuestProgress(game);
  const quests = game.progress.quests;
  for (const npc of game.map.npcs) {
    if (npc.id === 'elder') {
      const q = quests.elder_seals;
      if (!q || q.state === 'completed') npc.marker = null;
      else if (q.count >= q.target) npc.marker = '!';
      else npc.marker = '?';
    } else if (npc.id === 'baker') {
      const q = quests.baker_eggs;
      if (!q || q.state === 'completed') npc.marker = null;
      else if (q.state === 'available' || q.count >= q.target) npc.marker = '!';
      else npc.marker = '?';
    } else if (npc.id === 'smith') {
      const q = quests.smith_ore;
      if (!q || q.state === 'completed') npc.marker = null;
      else if (q.state === 'available' || q.count >= q.target) npc.marker = '!';
      else npc.marker = '?';
    }
  }
}

function interactWithNpc(game, npc) {
  syncQuestProgress(game);
  const player = game.player;
  const quests = game.progress.quests;
  const seals = game.progress.seals;

  if (npc.id === 'elder') {
    const q = quests.elder_seals;
    if (q.state !== 'completed' && q.count >= 3) {
      game.showDialog('ELDER ROWAN', 'elder_portrait', [
        'Incredible! All Three Elemental Seals shine once more across Emerald Valley!',
        'Take this ancient blessing: +2 Skill Points, +20 Max MP, and 2 Faerie Walnuts!',
        'Ascend to the Mana Sanctuary Altar directly north of the village. The Astral Mana Beast awaits!',
      ], () => {
        q.state = 'completed';
        player.sp += 2;
        player.bonusMaxMp += 20;
        const st = getPlayerStats(player);
        player.maxMp = st.maxMp;
        player.mp = player.maxMp;
        player.items.walnut += 2;
        game.audio?.playSfx('questComplete');
        game.spawnBurst(player.x, player.y, '#7ef9ff', 22, 85);
        game.addToast('Quest Complete! +2 SP, +20 Max MP, +2 Walnuts', '#ffe57f');
        game.saveGame();
      });
    } else if (q.state !== 'completed') {
      const missing = [];
      if (!seals.earth) missing.push('Earth Temple (Southwest)');
      if (!seals.water) missing.push('Water Temple (Northeast across river)');
      if (!seals.fire) missing.push('Fire Temple (Southeast volcanic ridge)');
      game.showDialog('ELDER ROWAN', 'elder_portrait', [
        `The Mana Tree fades, young hero! Restore the Three Seals (${q.count}/3 restored).`,
        `Remaining Shrines: ${missing.join(', ')}.`,
        'Tip: Hold Attack to charge Lv1/Lv2 strikes, press [Q] for the Ring Menu, and [T] to spend Skill Points!',
      ]);
    } else if (game.progress.defeatedBosses.mana_beast) {
      game.showDialog('ELDER ROWAN', 'elder_portrait', [
        'Peace has returned to the Three Shrines, Champion of Mana!',
        'Visit the northern Mana Altar whenever you wish to test your mastery in Boss Rush!',
      ]);
    } else {
      game.showDialog('ELDER ROWAN', 'elder_portrait', [
        'All Three Seals resonate! Approach the Mana Sanctuary Altar north of town to face the Astral Mana Beast!',
      ]);
    }
    return;
  }

  if (npc.id === 'baker') {
    const q = quests.baker_eggs;
    if (q.state === 'available' && q.count === 0) {
      game.showDialog('BAKER PIPPA', 'baker_portrait', [
        'Oh thank goodness! A giant Chicken King has taken over the Sunny Glade just west of here!',
        'Defeat that royal menace and bring me a Golden Feather! Here, take a Candy for the road!',
      ], () => {
        q.state = 'active';
        player.items.candy += 1;
        game.audio?.playSfx('puzzleChime');
        game.addToast('Quest Accepted: Golden Feather! (+1 Candy)', '#ffe57f');
        game.saveGame();
      });
    } else if (q.state !== 'completed' && q.count >= 1) {
      game.showDialog('BAKER PIPPA', 'baker_portrait', [
        'You really beat the Chicken King?! And look at that shimmering Golden Feather!',
        'My royal Mana Souffle is saved! Please accept +1 SP, +15 Max HP, 3 Candy, and 2 Faerie Walnuts!',
      ], () => {
        q.state = 'completed';
        player.sp += 1;
        player.bonusMaxHp += 15;
        const st = getPlayerStats(player);
        player.maxHp = st.maxHp;
        player.hp = player.maxHp;
        player.items.candy += 3;
        player.items.walnut += 2;
        game.audio?.playSfx('questComplete');
        game.spawnBurst(player.x, player.y, '#ffe57f', 20, 80);
        game.addToast('Quest Complete! +1 SP, +15 Max HP, +3 Candy!', '#63c74d');
        game.saveGame();
      });
    } else if (q.state === 'active') {
      game.showDialog('BAKER PIPPA', 'baker_portrait', [
        'The Chicken King struts in the Sunny Glade west of town.',
        'Roll through its charge with [K]/[Shift] — and defeating it unlocks the explosive Egg Launcher!',
      ]);
    } else {
      const giveTreat = player.items.candy < 2;
      game.showDialog('BAKER PIPPA', 'baker_portrait', [
        giveTreat
          ? 'Welcome back, hero! Your pockets look light — take a fresh Mana Candy on the house!'
          : 'The whole village smells of Golden Feather Souffle! Good luck in the shrines, hero!',
      ], () => {
        if (giveTreat) {
          player.items.candy += 1;
          game.audio?.playSfx('puzzleChime');
          game.addToast('+1 Free Mana Candy from Pippa!', '#ffe57f');
        }
      });
    }
    return;
  }

  if (npc.id === 'smith') {
    const q = quests.smith_ore;
    if (q.state === 'available' && player.manaOre < q.target) {
      game.showDialog('SMITH BORIN', 'smith_portrait', [
        'Hah! That Mana Sword has fine bones, kid, but its edge can shine far brighter!',
        'Bring me 3 Mana Ore crystals from temple monsters or treasure chests and I will temper it for free!',
      ], () => {
        q.state = 'active';
        game.audio?.playSfx('puzzleChime');
        game.addToast('Quest Accepted: Collect 3 Mana Ore!', '#5ce1e6');
        game.saveGame();
      });
    } else if (q.state !== 'completed' && player.manaOre >= q.target) {
      game.showDialog('SMITH BORIN', 'smith_portrait', [
        'CLANG! CLANG! Pure resonant Mana Ore — magnificent!',
        'There! Your blade sings with astral steel! (+6 permanent ATK & +2 Skill Points!)',
      ], () => {
        q.state = 'completed';
        player.bonusAtk += 6;
        player.sp += 2;
        game.audio?.playSfx('questComplete');
        game.spawnBurst(player.x, player.y, '#ffae34', 24, 90);
        game.addToast('Mana Sword Tempered! +6 ATK & +2 SP!', '#ffae34');
        game.saveGame();
      });
    } else if (q.state === 'active') {
      game.showDialog('SMITH BORIN', 'smith_portrait', [
        `You have ${player.manaOre} / ${q.target} Mana Ore so far.`,
        'Rock Golems, Coral Crabs, Ember Imps, and temple chests often drop Mana Ore. Keep hunting!',
      ]);
    } else {
      game.showDialog('SMITH BORIN', 'smith_portrait', [
        'My finest forging yet! Remember: Charged slashes and Egg blasts crack heavy Iron Beetle armor!',
      ]);
    }
  }
}

function interactWithAltar(game) {
  const seals = game.progress.seals;
  const count = (seals.earth ? 1 : 0) + (seals.water ? 1 : 0) + (seals.fire ? 1 : 0);

  if (count < 3) {
    const status = [
      `Earth Seal: ${seals.earth ? 'RESTORED' : 'Missing (SW)'}`,
      `Water Seal: ${seals.water ? 'RESTORED' : 'Missing (NE)'}`,
      `Fire Seal: ${seals.fire ? 'RESTORED' : 'Missing (SE)'}`,
    ].join(' | ');
    game.showDialog('MANA ALTAR', 'hero_portrait', [
      `The Ancient Altar hums softly. Elemental Seals aligned: ${count} / 3.`,
      status,
      'Restore all Three Shrine Seals to open the bridge to the Mana Sanctum!',
    ]);
    return;
  }

  if (game.progress.defeatedBosses.mana_beast) {
    game.showDialog('MANA ALTAR', 'hero_portrait', [
      'The Three Seals blaze in eternal harmony, Champion of Mana!',
      'Stepping into the Colosseum of Echoes — prepare for the 6-Boss Rush!',
    ], () => {
      game.startBossRush();
    });
  } else {
    game.showDialog('MANA ALTAR', 'hero_portrait', [
      'All Three Elemental Seals resonate as one! A bridge of starlight unfurls into the sky!',
      'Ascending to the Mana Sanctum — prepare to face the Astral Mana Beast!',
    ], () => {
      game.changeMap('mana_sanctum');
    });
  }
}

function openChest(game, chest) {
  if (!chest || chest.opened) return;
  chest.opened = true;
  game.progress.openedChests[chest.id] = true;
  game.audio?.playSfx('chestOpen');
  game.spawnBurst(chest.x, chest.y, '#ffe57f', 18, 75);

  const player = game.player;
  const r = chest.reward || { type: 'sp', amount: 1, label: '+1 Skill Point' };
  const amt = r.amount || 1;
  let label = r.label || '';

  switch (r.type) {
    case 'sp':
      player.sp += amt;
      label = label || `+${amt} Skill Point${amt > 1 ? 's' : ''}!`;
      break;
    case 'candy':
      player.items.candy += amt;
      label = label || `+${amt} Mana Candy!`;
      break;
    case 'walnut':
      player.items.walnut += amt;
      label = label || `+${amt} Faerie Walnut!`;
      break;
    case 'maxhp': {
      player.bonusMaxHp += amt;
      const st = getPlayerStats(player);
      player.maxHp = st.maxHp;
      player.hp = Math.min(player.maxHp, player.hp + amt);
      label = label || `+${amt} Max HP!`;
      break;
    }
    case 'maxmp': {
      player.bonusMaxMp += amt;
      const st = getPlayerStats(player);
      player.maxMp = st.maxMp;
      player.mp = Math.min(player.maxMp, player.mp + amt);
      label = label || `+${amt} Max MP!`;
      break;
    }
    case 'ore':
      player.manaOre += amt;
      syncQuestProgress(game);
      label = label || `+${amt} Mana Ore!`;
      break;
    case 'gold':
      player.gold += amt;
      label = label || `+${amt} Gold!`;
      break;
    default:
      player.sp += 1;
      label = label || '+1 Skill Point!';
      break;
  }

  game.spawnFloatText(chest.x, chest.y - 12, label, '#ffe57f', 1.0);
  game.addToast(`Treasure Found: ${label}`, '#ffe57f');
  game.saveGame();
}

function triggerManaSpring(game) {
  const player = game.player;
  const st = getPlayerStats(player);
  player.maxHp = st.maxHp;
  player.maxMp = st.maxMp;
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  player.items.candy = Math.max(player.items.candy, 3);
  player.secondWindUsed = false;
  player.springCooldown = 4.0;
  game.audio?.playSfx('springHeal');
  game.spawnBurst(player.x, player.y, '#5ce1e6', 22, 80);
  game.spawnBurst(player.x, player.y, '#ffe57f', 12, 55);
  game.spawnFloatText(player.x, player.y - 14, 'FULL RESTORE & SAVED!', '#5ce1e6', 1.0);
  game.addToast('Mana Spring restored HP/MP, Candy (3) & Saved!', '#5ce1e6');
  game.saveGame();
}

function tryInteract(game) {
  const player = game.player;
  const map = game.map;
  if (!map) return false;

  const faceAngle = dirToAngle(player.dir);
  const lookX = player.x + Math.cos(faceAngle) * 14;
  const lookY = player.y + Math.sin(faceAngle) * 14;

  // 1. NPCs
  if (map.npcs) {
    for (const npc of map.npcs) {
      if (distSq(player.x, player.y, npc.x, npc.y) < 28 * 28 || distSq(lookX, lookY, npc.x, npc.y) < 20 * 20) {
        interactWithNpc(game, npc);
        return true;
      }
    }
  }

  // 2. Unopened Chests
  if (map.chests) {
    for (const chest of map.chests) {
      if (!chest.opened && (distSq(player.x, player.y, chest.x, chest.y) < 24 * 24 || distSq(lookX, lookY, chest.x, chest.y) < 18 * 18)) {
        openChest(game, chest);
        return true;
      }
    }
  }

  // 3. Signs
  if (map.signs) {
    for (const sign of map.signs) {
      const sx = sign.tx * TILE + 8;
      const sy = sign.ty * TILE + 8;
      if (distSq(player.x, player.y, sx, sy) < 26 * 26 || distSq(lookX, lookY, sx, sy) < 18 * 18) {
        game.showDialog('SIGNPOST', 'hero_portrait', Array.isArray(sign.text) ? sign.text : [sign.text]);
        return true;
      }
    }
  }

  // 4. Interactive Props (tide_orb, crystal_switch, brazier, reset crystal)
  if (map.props) {
    for (const prop of map.props) {
      const base = normalizePropBaseKind(prop.kind);
      if (base === 'tide_orb' || base === 'crystal_switch' || base === 'brazier' || (base === 'mana_crystal' && prop.isReset)) {
        if (distSq(player.x, player.y, prop.x, prop.y) < 24 * 24 || distSq(lookX, lookY, prop.x, prop.y) < 18 * 18) {
          if (activateProp(game, prop, 'interact')) return true;
        }
      }
    }
  }

  // 5. Mana Altar or Mana Spring nearby
  const checkTiles = [
    [player.x, player.y],
    [lookX, lookY],
    [player.x, player.y - 16],
    [player.x + 16, player.y],
    [player.x - 16, player.y],
    [player.x, player.y + 16],
  ];
  for (const [cx, cy] of checkTiles) {
    const t = getTileAt(map, cx, cy);
    if (t === T.ALTAR) {
      interactWithAltar(game);
      return true;
    }
    if (t === T.SPRING) {
      triggerManaSpring(game);
      return true;
    }
  }

  return false;
}

// ============================================================================
// Weapon Attacks (Sword, Wind Boomerang, Egg Launcher — Lv0, Lv1, Lv2)
// ============================================================================
function rollDamage(stats, rawDmg) {
  const isCrit = Math.random() < stats.critChance;
  const dmg = Math.max(1, Math.round(rawDmg * (isCrit ? stats.critMult : 1)));
  return { dmg, isCrit };
}

function performWeaponAttack(game, level, aimAngle) {
  const player = game.player;
  const stats = getPlayerStats(player);
  const weapon = player.weapon || 'sword';

  player.attackLevel = level;
  player.attackAngle = aimAngle;
  player.dir = angleToDir(aimAngle);
  player.attackHitSet = new Set();

  if (weapon === 'sword') {
    if (level === 0) {
      player.attackDuration = 0.21;
      player.attackTimer = 0.21;
      player.attackCooldown = 0.24;
      game.audio?.playSfx('slash');
      // Crisp crescent slash sparkle spray along the swing arc
      for (let i = 0; i < 6; i++) {
        const a = aimAngle - 0.85 + (i / 5) * 1.7;
        const dist = 14 + Math.random() * 9;
        game.spawnParticle({
          x: player.x + Math.cos(a) * dist,
          y: player.y + Math.sin(a) * dist,
          vx: Math.cos(a) * (45 + Math.random() * 25),
          vy: Math.sin(a) * (45 + Math.random() * 25),
          life: 0.16 + Math.random() * 0.08,
          maxLife: 0.24,
          color: i % 2 === 0 ? '#fff9e6' : '#ffe57f',
          size: 2.2,
          glow: true,
        });
      }
    } else if (level === 1) {
      // Lv1: 360° Cyclone Slash!
      player.attackDuration = 0.32;
      player.attackTimer = 0.32;
      player.attackCooldown = 0.34;
      game.audio?.playSfx('chargeRelease');
      game.addShake(3.8);
      game.triggerFlash?.('#ffe57f', 0.14);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        game.spawnParticle({
          x: player.x + Math.cos(a) * 18,
          y: player.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 98,
          vy: Math.sin(a) * 98,
          life: 0.30,
          maxLife: 0.30,
          color: i % 3 === 0 ? '#ffffff' : '#ffe57f',
          size: i % 3 === 0 ? 3.5 : 2.8,
          glow: true,
        });
      }
    } else {
      // Lv2: Astral Cyclone + Giant Piercing Mana Wave!
      player.attackDuration = 0.36;
      player.attackTimer = 0.36;
      player.attackCooldown = 0.38;
      game.audio?.playSfx('chargeRelease');
      game.addShake(6.0);
      game.addHitstop(0.035);
      game.triggerFlash?.('#9cf9ff', 0.34);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        game.spawnParticle({
          x: player.x + Math.cos(a) * 20,
          y: player.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 125,
          vy: Math.sin(a) * 125,
          life: 0.38,
          maxLife: 0.38,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#7ef9ff' : '#ffe57f',
          size: 3.6,
          glow: true,
        });
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        game.spawnParticle({
          x: player.x + Math.cos(a) * 10,
          y: player.y + Math.sin(a) * 10,
          vx: Math.cos(a) * 65,
          vy: Math.sin(a) * 65,
          life: 0.28,
          maxLife: 0.28,
          color: '#fff6c4',
          size: 2.5,
          glow: true,
        });
      }
      const { dmg, isCrit } = rollDamage(stats, stats.atk * 2.2);
      game.spawnProjectile({
        x: player.x + Math.cos(aimAngle) * 12,
        y: player.y + Math.sin(aimAngle) * 12,
        vx: Math.cos(aimAngle) * 235,
        vy: Math.sin(aimAngle) * 235,
        r: 10,
        dmg,
        isCrit,
        isCharged: true,
        chargeLevel: 2,
        weapon: 'sword',
        owner: 'player',
        kind: 'mana_orb',
        life: 0.85,
        maxLife: 0.85,
        pierce: true,
        returning: false,
        color: '#7ef9ff',
        explodeRadius: 0,
        hitSet: new Set(),
      });
    }
    return;
  }

  if (weapon === 'boomerang') {
    const activeBooms = game.projectiles.filter((p) => p.owner === 'player' && p.kind === 'boomerang').length;
    if (level === 0 && activeBooms >= 2) return;

    player.attackDuration = 0.16;
    player.attackTimer = 0.16;
    player.attackCooldown = level > 0 ? 0.30 : 0.24;
    game.audio?.playSfx(level > 0 ? 'chargeRelease' : 'boomerang');

    const speed = stats.boomerangSpeed * (level === 2 ? 1.18 : level === 1 ? 1.08 : 1.0);
    const travelTime = (stats.boomerangRange * (level === 2 ? 1.35 : level === 1 ? 1.18 : 1.0)) / speed;
    const angles = level === 0 ? [aimAngle] : level === 1 ? [aimAngle - 0.32, aimAngle + 0.32] : [aimAngle - 0.42, aimAngle, aimAngle + 0.42];
    const dmgMult = level === 2 ? 1.75 : level === 1 ? 1.35 : 0.90;

    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const isCenterGiant = level === 2 && i === 1;
      const { dmg, isCrit } = rollDamage(stats, stats.atk * dmgMult * (isCenterGiant ? 1.25 : 1));
      game.spawnProjectile({
        x: player.x + Math.cos(a) * 8,
        y: player.y + Math.sin(a) * 8,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        speed,
        r: isCenterGiant ? 11 : level >= 1 ? 8 : 7,
        dmg,
        isCrit,
        isCharged: level >= 1,
        chargeLevel: level,
        weapon: 'boomerang',
        owner: 'player',
        kind: 'boomerang',
        life: travelTime * 2.1,
        maxLife: travelTime * 2.1,
        turnTime: travelTime,
        pierce: true,
        returning: false,
        color: level === 2 ? '#7ef9ff' : '#ffe57f',
        explodeRadius: 0,
        hitSet: new Set(),
      });
    }

    // Crisp gale release sparkles
    const windCount = level === 2 ? 18 : level === 1 ? 10 : 5;
    for (let i = 0; i < windCount; i++) {
      const spread = aimAngle + (Math.random() - 0.5) * (level >= 1 ? 1.3 : 0.7);
      const spd = 60 + Math.random() * 65;
      game.spawnParticle({
        x: player.x + Math.cos(spread) * 8,
        y: player.y + Math.sin(spread) * 8,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        life: 0.22 + Math.random() * 0.1,
        maxLife: 0.32,
        color: level === 2 ? (i % 2 === 0 ? '#7ef9ff' : '#ffffff') : '#ffe57f',
        size: level >= 1 ? 2.8 : 2,
        glow: true,
      });
    }
    if (level === 1) {
      game.addShake(2.6);
      game.triggerFlash?.('#ffe57f', 0.12);
    } else if (level >= 2) {
      game.addShake(4.2);
      game.addHitstop(0.025);
      game.triggerFlash?.('#9cf9ff', 0.28);
    }
    return;
  }

  if (weapon === 'egg_launcher') {
    player.attackDuration = 0.18;
    player.attackTimer = 0.18;
    player.attackCooldown = level > 0 ? 0.34 : 0.30;
    game.audio?.playSfx(level > 0 ? 'chargeRelease' : 'eggFire');

    const angles = level === 2 ? [aimAngle - 0.34, aimAngle, aimAngle + 0.34] : [aimAngle];
    const speed = level === 2 ? 200 : level === 1 ? 190 : 180;
    const isMega = level >= 1;
    const dmgMult = (level === 2 ? 1.75 : level === 1 ? 2.10 : 1.20) * stats.eggDmgMult;
    const rad = stats.eggRadius * (level === 2 ? 1.35 : level === 1 ? 1.55 : 1.0);

    for (const a of angles) {
      const { dmg, isCrit } = rollDamage(stats, stats.atk * dmgMult);
      game.spawnProjectile({
        x: player.x + Math.cos(a) * 10,
        y: player.y + Math.sin(a) * 10,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: isMega ? 8 : 6,
        dmg,
        isCrit,
        isCharged: level >= 1,
        chargeLevel: level,
        isExplosive: true,
        cluster: level === 2,
        weapon: 'egg_launcher',
        owner: 'player',
        kind: isMega ? 'mega_egg' : 'egg',
        life: 0.72,
        maxLife: 0.72,
        pierce: false,
        returning: false,
        color: '#ffd54f',
        explodeRadius: rad,
        hitSet: new Set(),
      });
    }

    // Muzzle spark burst
    const puffCount = level === 2 ? 16 : level === 1 ? 10 : 6;
    for (let i = 0; i < puffCount; i++) {
      const a = aimAngle + (Math.random() - 0.5) * 0.9;
      const spd = 45 + Math.random() * 65;
      game.spawnParticle({
        x: player.x + Math.cos(aimAngle) * 10,
        y: player.y + Math.sin(aimAngle) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.2 + Math.random() * 0.1,
        maxLife: 0.3,
        color: i % 2 === 0 ? '#ffd54f' : '#ff8a3d',
        size: level >= 1 ? 3 : 2.2,
        glow: true,
      });
    }
    if (level === 1) {
      game.addShake(3.2);
      game.triggerFlash?.('#ffd54f', 0.14);
    } else if (level >= 2) {
      game.addShake(4.8);
      game.addHitstop(0.03);
      game.triggerFlash?.('#ffe07d', 0.30);
    }
  }
}

function updateActiveSwordSwing(game) {
  const player = game.player;
  if (player.weapon !== 'sword' || player.attackTimer <= 0) return;

  const stats = getPlayerStats(player);
  const lvl = player.attackLevel || 0;
  const reach = (lvl === 2 ? 42 : lvl === 1 ? 36 : 29) * stats.swordRangeMult;
  const is360 = lvl >= 1;
  const halfArc = 1.18; // ~135° total arc for crisp hits
  const dmgMult = lvl === 2 ? 2.55 : lvl === 1 ? 1.90 : 1.0;

  const checkHitCircle = (tx, ty, tr) => {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + tr) return false;
    if (is360 || d < 12) return true;
    const ang = Math.atan2(dy, dx);
    return Math.abs(angleDiff(ang, player.attackAngle)) <= halfArc;
  };

  // Hit enemies
  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    const key = `e_${e.id}`;
    if (player.attackHitSet.has(key)) continue;
    if (checkHitCircle(e.x, e.y, e.r)) {
      player.attackHitSet.add(key);
      const { dmg, isCrit } = rollDamage(stats, stats.atk * dmgMult);
      const ang = Math.atan2(e.y - player.y, e.x - player.x);
      const kb = lvl >= 1 ? 175 : 125;
      game.damageEnemy(e, dmg, Math.cos(ang) * kb, Math.sin(ang) * kb, isCrit);
    }
  }

  // Hit boss
  const boss = game.boss;
  if (boss && boss.hp > 0 && boss.state !== 'dead' && boss.state !== 'dive') {
    if (!player.attackHitSet.has('boss') && checkHitCircle(boss.x, boss.y, boss.r || 18)) {
      player.attackHitSet.add('boss');
      const { dmg, isCrit } = rollDamage(stats, stats.atk * dmgMult);
      const ang = Math.atan2(boss.y - player.y, boss.x - player.x);
      damageBoss(game, boss, dmg, Math.cos(ang) * 70, Math.sin(ang) * 70, {
        isCrit,
        isCharged: lvl >= 1,
        chargeLevel: lvl,
        weapon: 'sword',
      });
    }
  }

  // Hit interactive props (switches, tide orbs, braziers)
  if (game.map && game.map.props) {
    for (const prop of game.map.props) {
      const key = `p_${prop.id}`;
      if (player.attackHitSet.has(key)) continue;
      if (checkHitCircle(prop.x, prop.y, 10)) {
        if (activateProp(game, prop, 'sword')) {
          player.attackHitSet.add(key);
        }
      }
    }
  }
}

// ============================================================================
// Elemental Spirit Magic & Items
// ============================================================================
function spawnSpiritSummon(game, spirit, x, y) {
  if (!Array.isArray(game.spiritSummons)) game.spiritSummons = [];
  if (game.spiritSummons.length >= 6) game.spiritSummons.shift();
  game.spiritSummons.push({
    spirit,
    x,
    y,
    timer: 0.78,
    maxTimer: 0.78,
  });

  const palette =
    spirit === 'ember'
      ? ['#ffae34', '#ff6b35', '#ff944d', 0.20]
      : spirit === 'aqua'
        ? ['#7ef9ff', '#e0fdff', '#7ef9ff', 0.22]
        : ['#80ff9b', '#ffe57f', '#80ff9b', 0.20];

  const [colA, colB, flashCol, flashAlpha] = palette;
  // Expanding ring of elemental sparkles around the summoned spirit
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    game.spawnParticle({
      x: x + Math.cos(a) * 14,
      y: y + Math.sin(a) * 10,
      vx: Math.cos(a) * 42,
      vy: Math.sin(a) * 30 - 18,
      life: 0.48 + Math.random() * 0.16,
      maxLife: 0.64,
      color: i % 2 === 0 ? colA : colB,
      size: 2.6,
      glow: true,
    });
  }
  game.triggerFlash?.(flashCol, flashAlpha);
}

export function castActiveSpell(game) {
  const player = game.player;
  const stats = getPlayerStats(player);
  const spell = player.spell || 'fireball';

  if (spell === 'fireball') {
    if (!player.unlockedSpirits.ember) {
      game.spawnFloatText(player.x, player.y - 12, 'EMBER LOCKED!', '#ff944d', 0.85);
      return false;
    }
    const cost = Math.max(4, Math.round(8 * stats.mpCostMult));
    if (player.mp < cost) {
      game.spawnFloatText(player.x, player.y - 12, 'LOW MP!', '#5fcde4', 0.85);
      game.audio?.playSfx('ringMove');
      return false;
    }
    player.mp -= cost;
    const ang = dirToAngle(player.dir);
    const { dmg, isCrit } = rollDamage(stats, stats.atk * 1.75 * stats.elemDmgMult);
    game.audio?.playSfx('fireball');
    spawnSpiritSummon(game, 'ember', player.x, player.y);
    game.spawnProjectile({
      x: player.x + Math.cos(ang) * 10,
      y: player.y + Math.sin(ang) * 10,
      vx: Math.cos(ang) * 230,
      vy: Math.sin(ang) * 230,
      r: 7,
      dmg,
      isCrit,
      isExplosive: true,
      element: 'fire',
      owner: 'player',
      kind: 'fireball',
      life: 0.95,
      maxLife: 0.95,
      pierce: false,
      returning: false,
      color: '#ff6b35',
      explodeRadius: 30,
      hitSet: new Set(),
    });
    game.spawnBurst(player.x + Math.cos(ang) * 8, player.y + Math.sin(ang) * 8, '#ffae34', 10, 62);
    return true;
  }

  if (spell === 'frost_nova') {
    if (!player.unlockedSpirits.aqua) {
      game.spawnFloatText(player.x, player.y - 12, 'AQUA LOCKED!', '#5ce1e6', 0.85);
      return false;
    }
    const cost = Math.max(6, Math.round(12 * stats.mpCostMult));
    if (player.mp < cost) {
      game.spawnFloatText(player.x, player.y - 12, 'LOW MP!', '#5fcde4', 0.85);
      game.audio?.playSfx('ringMove');
      return false;
    }
    player.mp -= cost;
    game.audio?.playSfx('frost');
    game.addShake(3.2);
    spawnSpiritSummon(game, 'aqua', player.x, player.y);

    const shardDmg = Math.round(stats.atk * 1.45 * stats.elemDmgMult);
    const count = 10;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      game.spawnProjectile({
        x: player.x + Math.cos(a) * 10,
        y: player.y + Math.sin(a) * 10,
        vx: Math.cos(a) * 185,
        vy: Math.sin(a) * 185,
        r: 6,
        dmg: shardDmg,
        element: 'water',
        slows: true,
        owner: 'player',
        kind: 'frost_shard',
        life: 0.45,
        maxLife: 0.45,
        pierce: true,
        returning: false,
        color: '#7ef9ff',
        explodeRadius: 0,
        hitSet: new Set(),
      });
    }
    game.spawnBurst(player.x, player.y, '#7ef9ff', 22, 110);
    return true;
  }

  if (spell === 'heal_light') {
    if (!player.unlockedSpirits.terra) {
      game.spawnFloatText(player.x, player.y - 12, 'TERRA LOCKED!', '#63c74d', 0.85);
      return false;
    }
    const cost = Math.max(7, Math.round(14 * stats.mpCostMult));
    if (player.mp < cost) {
      game.spawnFloatText(player.x, player.y - 12, 'LOW MP!', '#5fcde4', 0.85);
      game.audio?.playSfx('ringMove');
      return false;
    }
    player.mp -= cost;
    const healAmt = Math.round(player.maxHp * 0.45 * (1 + 0.1 * getSkillRank(player, 'elemental_ward')));
    player.hp = Math.min(player.maxHp, player.hp + healAmt);
    player.invulnTimer = Math.max(player.invulnTimer, 0.85);
    game.audio?.playSfx('heal');
    spawnSpiritSummon(game, 'terra', player.x, player.y);
    for (let i = 0; i < 20; i++) {
      game.spawnParticle({
        x: player.x + (Math.random() - 0.5) * 18,
        y: player.y + 8 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 20,
        vy: -45 - Math.random() * 45,
        life: 0.55,
        maxLife: 0.55,
        color: i % 2 === 0 ? '#ffe57f' : '#80ff9b',
        size: 3,
        glow: true,
      });
    }
    game.spawnFloatText(player.x, player.y - 14, `+${healAmt} HP`, '#80ff9b', 1.05);
    return true;
  }

  return false;
}

export function useItem(game, itemId) {
  const player = game.player;
  if (!player.items) return false;

  if (itemId === 'candy') {
    if ((player.items.candy || 0) <= 0) {
      game.spawnFloatText(player.x, player.y - 12, 'NO CANDY!', '#ff8080', 0.85);
      game.audio?.playSfx('ringMove');
      return false;
    }
    if (player.hp >= player.maxHp) {
      game.spawnFloatText(player.x, player.y - 12, 'HP FULL!', '#80ff9b', 0.85);
      return false;
    }
    player.items.candy -= 1;
    const heal = Math.round(player.maxHp * 0.50);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    game.audio?.playSfx('heal');
    game.spawnBurst(player.x, player.y, '#80ff9b', 14, 65);
    game.spawnFloatText(player.x, player.y - 14, `+${heal} HP`, '#80ff9b', 1.0);
    return true;
  }

  if (itemId === 'walnut') {
    if ((player.items.walnut || 0) <= 0) {
      game.spawnFloatText(player.x, player.y - 12, 'NO WALNUTS!', '#5fcde4', 0.85);
      game.audio?.playSfx('ringMove');
      return false;
    }
    if (player.mp >= player.maxMp) {
      game.spawnFloatText(player.x, player.y - 12, 'MP FULL!', '#5fcde4', 0.85);
      return false;
    }
    player.items.walnut -= 1;
    const gain = Math.round(player.maxMp * 0.60);
    player.mp = Math.min(player.maxMp, player.mp + gain);
    game.audio?.playSfx('heal');
    game.spawnBurst(player.x, player.y, '#5ce1e6', 14, 65);
    game.spawnFloatText(player.x, player.y - 14, `+${gain} MP`, '#5ce1e6', 1.0);
    return true;
  }

  return false;
}

// ============================================================================
// Grounded Footstep Dust Helper (Subtle Theme & Tile-Matched Dust/Grass Puffs)
// ============================================================================
function getFootstepDustColor(map, px, py) {
  const theme = map?.theme || 'overworld';
  if (theme === 'overworld') {
    const tile = getTileAt(map, px, py);
    if (tile === T.PATH || tile === T.SAND || tile === T.BRIDGE) {
      return Math.random() < 0.5 ? 'rgba(218, 194, 148, 0.52)' : 'rgba(202, 176, 130, 0.46)';
    }
    return Math.random() < 0.55 ? 'rgba(136, 204, 124, 0.48)' : 'rgba(196, 184, 132, 0.46)';
  }
  if (theme === 'earth') {
    return Math.random() < 0.5 ? 'rgba(194, 172, 132, 0.48)' : 'rgba(142, 178, 118, 0.44)';
  }
  if (theme === 'water') {
    return Math.random() < 0.5 ? 'rgba(156, 214, 224, 0.46)' : 'rgba(186, 228, 236, 0.42)';
  }
  if (theme === 'fire') {
    return Math.random() < 0.5 ? 'rgba(212, 146, 108, 0.48)' : 'rgba(184, 124, 96, 0.44)';
  }
  if (theme === 'sanctum') {
    return Math.random() < 0.5 ? 'rgba(202, 188, 240, 0.44)' : 'rgba(174, 210, 242, 0.42)';
  }
  return Math.random() < 0.5 ? 'rgba(212, 188, 148, 0.48)' : 'rgba(192, 168, 128, 0.44)';
}

// ============================================================================
// Update Player
// ============================================================================
export function updatePlayer(game, input, dt) {
  const player = game.player;
  const stats = getPlayerStats(player);

  // Keep maxHp / maxMp synced with skills & bonuses
  player.maxHp = stats.maxHp;
  player.maxMp = stats.maxMp;
  if (player.hp > player.maxHp) player.hp = player.maxHp;
  if (player.mp > player.maxMp) player.mp = player.maxMp;

  // Cooldowns & timers
  if (player.attackTimer > 0) player.attackTimer = Math.max(0, player.attackTimer - dt);
  if (player.attackCooldown > 0) player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  if (player.rollTimer > 0) player.rollTimer = Math.max(0, player.rollTimer - dt);
  if (player.rollCooldown > 0) player.rollCooldown = Math.max(0, player.rollCooldown - dt);
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.hurtTimer > 0) player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  if (player.portalCooldown > 0) player.portalCooldown = Math.max(0, player.portalCooldown - dt);
  if (player.springCooldown > 0) player.springCooldown = Math.max(0, player.springCooldown - dt);
  if (player.toastCooldown > 0) player.toastCooldown = Math.max(0, player.toastCooldown - dt);

  // Gentle passive MP trickle so magic puzzles never soft-lock
  if (player.mp < player.maxMp) {
    player.mpRegenTimer = (player.mpRegenTimer || 0) + dt;
    if (player.mpRegenTimer >= 0.85) {
      player.mpRegenTimer = 0;
      player.mp = Math.min(player.maxMp, player.mp + 1);
    }
  }

  // Update pushable boulder animations & NPC markers
  updatePushableProps(game, dt);
  updateNpcMarkers(game);

  // Quick Heal / Magic / Interact
  if (input.healJustPressed) useItem(game, 'candy');
  if (input.walnutJustPressed) useItem(game, 'walnut');
  if (input.magicJustPressed && player.rollTimer <= 0) castActiveSpell(game);
  if (input.interactJustPressed) {
    if (tryInteract(game)) return;
  }

  // Movement vector
  let mx = input.moveX || 0;
  let my = input.moveY || 0;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }

  // Dodge Roll
  if (input.rollJustPressed && player.rollTimer <= 0 && player.rollCooldown <= 0) {
    player.charging = false;
    player.charge = 0;
    player.chargeHoldTime = 0;
    player.chargeTierNotified = 0;
    player.rollTimer = 0.24;
    player.rollCooldown = stats.rollCd;
    player.invulnTimer = Math.max(player.invulnTimer, stats.rollIframes);

    if (mag > 0.15) {
      player.rollDx = mx;
      player.rollDy = my;
      player.dir = angleToDir(Math.atan2(my, mx));
    } else {
      const a = dirToAngle(player.dir);
      player.rollDx = Math.cos(a);
      player.rollDy = Math.sin(a);
    }
    game.audio?.playSfx('roll');
    game.spawnBurst(player.x, player.y + 4, '#e6e0c8', 7, 45);

    // Mana Nova Skill!
    if (getSkillRank(player, 'mana_nova') > 0) {
      const novaDmg = Math.round(stats.atk * 1.2 * stats.elemDmgMult);
      const novaRad = 46;
      game.audio?.playSfx('frost');
      game.spawnBurst(player.x, player.y, '#c77dff', 18, 105);
      game.spawnBurst(player.x, player.y, '#7ef9ff', 10, 75);
      for (const e of game.enemies) {
        if (e.hp > 0 && distSq(player.x, player.y, e.x, e.y) <= (novaRad + e.r) ** 2) {
          const ang = Math.atan2(e.y - player.y, e.x - player.x);
          game.damageEnemy(e, novaDmg, Math.cos(ang) * 145, Math.sin(ang) * 145, false);
        }
      }
      if (game.boss && game.boss.hp > 0 && game.boss.state !== 'dead' && game.boss.state !== 'dive') {
        const br = game.boss.r || 18;
        if (distSq(player.x, player.y, game.boss.x, game.boss.y) <= (novaRad + br) ** 2) {
          const ang = Math.atan2(game.boss.y - player.y, game.boss.x - player.x);
          damageBoss(game, game.boss, novaDmg, Math.cos(ang) * 60, Math.sin(ang) * 60, {
            element: 'arcane',
            isCharged: false,
          });
        }
      }
    }
  }

  // Attack Press / Hold Charge / Release
  const aimAngle =
    input.aimAngle !== null && input.aimAngle !== undefined
      ? input.aimAngle
      : mag > 0.2
        ? Math.atan2(my, mx)
        : dirToAngle(player.dir);

  if (input.attackJustPressed && player.rollTimer <= 0) {
    if (player.attackCooldown <= 0) {
      performWeaponAttack(game, 0, aimAngle);
    }
    player.chargeHoldTime = 0;
    player.charge = 0;
    player.chargeTierNotified = 0;
    player.chargeTickAccum = 0;
  }

  if (input.attackDown && player.rollTimer <= 0) {
    player.chargeHoldTime += dt;
    if (player.chargeHoldTime >= 0.18) {
      player.charging = true;
      const prevCharge = player.charge;
      player.charge = Math.min(200, player.charge + stats.chargeRate * dt);
      player.chargeTickAccum += dt;
      if (player.charge < 200 && player.chargeTickAccum >= 0.22) {
        player.chargeTickAccum = 0;
        game.audio?.playSfx('chargeTick');
      }
      if (prevCharge < 100 && player.charge >= 100 && player.chargeTierNotified < 1) {
        player.chargeTierNotified = 1;
        game.audio?.playSfx('chargeReady');
        game.spawnBurst(player.x, player.y, '#ffe57f', 14, 70);
        game.spawnFloatText(player.x, player.y - 16, 'LV.1 READY!', '#ffe57f', 0.85);
      } else if (prevCharge < 200 && player.charge >= 200 && player.chargeTierNotified < 2) {
        player.chargeTierNotified = 2;
        game.audio?.playSfx('chargeReady');
        game.spawnBurst(player.x, player.y, '#7ef9ff', 20, 92);
        game.spawnBurst(player.x, player.y, '#ffffff', 8, 60);
        game.triggerFlash?.('#7ef9ff', 0.14);
        game.spawnFloatText(player.x, player.y - 16, 'MAX LV.2!', '#7ef9ff', 0.95);
      }
    }
  } else if (player.charging || input.attackJustReleased) {
    if (player.charging && player.charge >= 100 && player.rollTimer <= 0) {
      const lvl = player.charge >= 200 ? 2 : 1;
      performWeaponAttack(game, lvl, aimAngle);
    }
    player.charging = false;
    player.charge = 0;
    player.chargeHoldTime = 0;
    player.chargeTierNotified = 0;
  }

  // Apply knockback decay
  if (Math.abs(player.knockVx) > 2 || Math.abs(player.knockVy) > 2) {
    moveWithSlide(game.map, player, player.knockVx * dt, player.knockVy * dt, 4.5, 4.5, false);
    const decay = Math.pow(0.001, dt);
    player.knockVx *= decay;
    player.knockVy *= decay;
  } else {
    player.knockVx = 0;
    player.knockVy = 0;
  }

  // Movement execution
  if (player.rollTimer > 0) {
    const rollSpeed = 198;
    player.vx = player.rollDx * rollSpeed;
    player.vy = player.rollDy * rollSpeed;
    moveWithSlide(game.map, player, player.vx * dt, player.vy * dt, 4.5, 4.5, false);
    player.moving = true;
    player.animTimer += dt * 14;
    if (Math.random() < 0.45) {
      game.spawnParticle({
        x: player.x,
        y: player.y + 4,
        vx: -player.rollDx * 18,
        vy: -player.rollDy * 18,
        life: 0.18,
        maxLife: 0.18,
        color: '#dbe8ff',
        size: 2.5,
        glow: false,
      });
    }
  } else {
    let speed = stats.moveSpeed;
    if (player.charging) speed *= 0.56;
    else if (player.attackTimer > 0 && player.weapon === 'sword') speed *= 0.65;

    player.vx = mx * speed;
    player.vy = my * speed;
    player.moving = mag > 0.08;

    if (player.moving) {
      if (player.attackTimer <= 0) {
        if (Math.abs(mx) > Math.abs(my)) player.dir = mx > 0 ? 'right' : 'left';
        else player.dir = my > 0 ? 'down' : 'up';
      }
      const prevX = player.x;
      const prevY = player.y;
      moveWithSlide(game.map, player, player.vx * dt, player.vy * dt, 4.5, 4.5, false);
      player.animTimer += dt * (player.charging ? 5 : 9);
      tryPushBoulder(game, player, mx, my, dt);

      // Subtle grounded footstep dust/grass puffs at the hero's boots
      if (Math.hypot(player.x - prevX, player.y - prevY) > 0.05) {
        player._stepDustTimer = (player._stepDustTimer ?? 0.12) - dt;
        if (player._stepDustTimer <= 0) {
          player._stepDustTimer = player.charging ? 0.34 : 0.24;
          const puffCount = Math.random() < 0.55 ? 2 : 1;
          const dustColor = getFootstepDustColor(game.map, player.x, player.y + 7);
          for (let k = 0; k < puffCount; k++) {
            game.spawnParticle({
              x: player.x + (Math.random() - 0.5) * 5,
              y: player.y + 7 + (Math.random() - 0.5) * 1.4,
              vx: -mx * (8 + Math.random() * 8) + (Math.random() - 0.5) * 10,
              vy: -my * (6 + Math.random() * 6) - (3 + Math.random() * 5),
              life: 0.22,
              maxLife: 0.22,
              color: dustColor,
              size: 1.5 + Math.random() * 0.5,
              gravity: 14,
              glow: false,
            });
          }
        }
      }
    } else {
      player.pushTimer = 0;
      player.pushPropId = null;
      player._stepDustTimer = Math.min(player._stepDustTimer ?? 0.12, 0.10);
    }
  }

  // Active sword melee hit detection
  updateActiveSwordSwing(game);

  // Walk-over interactions: Mana Spring, Chests, Portals
  const standingTile = getTileAt(game.map, player.x, player.y);
  if (standingTile === T.SPRING && player.springCooldown <= 0) {
    triggerManaSpring(game);
  }

  // Walk-into unopened chest opens smoothly
  if (game.map && game.map.chests) {
    for (const chest of game.map.chests) {
      if (!chest.opened && distSq(player.x, player.y, chest.x, chest.y) < 14 * 14) {
        openChest(game, chest);
      }
    }
  }

  // Portals
  if (game.map && game.map.portals && player.portalCooldown <= 0 && !game.fade.dir) {
    for (const portal of game.map.portals) {
      const px = portal.tx * TILE;
      const py = portal.ty * TILE;
      const pw = (portal.w || 1) * TILE;
      const ph = (portal.h || 1) * TILE;
      if (player.x >= px + 2 && player.x <= px + pw - 2 && player.y >= py + 2 && player.y <= py + ph - 2) {
        if (portal.requiresSeals) {
          const seals = game.progress.seals;
          const cnt = (seals.earth ? 1 : 0) + (seals.water ? 1 : 0) + (seals.fire ? 1 : 0);
          const req = typeof portal.requiresSeals === 'number' ? portal.requiresSeals : 3;
          if (cnt < req) {
            if (player.toastCooldown <= 0) {
              player.toastCooldown = 2.0;
              game.addToast(`Restore all ${req} Elemental Seals first! (${cnt}/${req})`, '#ffe57f');
              game.audio?.playSfx('ringMove');
            }
            continue;
          }
        }
        player.portalCooldown = 0.8;
        const spawnX = portal.targetTx !== undefined ? portal.targetTx * TILE + 8 : undefined;
        const spawnY = portal.targetTy !== undefined ? portal.targetTy * TILE + 8 : undefined;
        game.changeMap(portal.targetMap, spawnX, spawnY);
        return;
      }
    }
  }
}

// ============================================================================
// Update Regular Enemies (10 Distinct AI Behaviors)
// ============================================================================
function dropEnemyLoot(game, enemy) {
  const roll = Math.random();
  if (roll < 0.28) {
    game.spawnPickup(enemy.x + (Math.random() - 0.5) * 8, enemy.y, 'heart', 18);
  } else if (roll < 0.52) {
    game.spawnPickup(enemy.x + (Math.random() - 0.5) * 8, enemy.y, 'mana', 12);
  } else if (roll < 0.64) {
    game.spawnPickup(enemy.x, enemy.y, 'gold', 6 + Math.floor(enemy.xp / 4));
  } else if (roll < 0.70) {
    game.spawnPickup(enemy.x, enemy.y, 'candy', 1);
  } else if (roll < 0.74) {
    game.spawnPickup(enemy.x, enemy.y, 'walnut', 1);
  }

  // Mana Ore drops for Blacksmith Borin's quest!
  const oreEligible =
    enemy.kind === 'golem' ||
    enemy.kind === 'coral_crab' ||
    enemy.kind === 'ember_imp' ||
    enemy.kind === 'aqua_slime' ||
    enemy.kind === 'magma_bat' ||
    enemy.kind === 'goblin';
  const smithState = game.progress?.quests?.smith_ore?.state;
  const needOre = smithState !== 'completed' && (game.player.manaOre || 0) < 3;
  const oreChance = enemy.kind === 'golem' ? (needOre ? 0.55 : 0.20) : oreEligible ? (needOre ? 0.28 : 0.08) : 0;
  if (oreChance > 0 && Math.random() < oreChance) {
    game.spawnPickup(enemy.x + 5, enemy.y - 4, 'ore', 1);
  }
}

export function updateEnemies(game, dt) {
  const player = game.player;
  const map = game.map;

  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const e = game.enemies[i];
    if (e.hp <= 0) {
      game.audio?.playSfx('enemyDie');
      game.spawnBurst(e.x, e.y, e.color || '#ffe57f', 12, 75);
      game.grantXp(e.xp);
      // Life Siphon skill
      const siphon = getSkillRank(player, 'life_siphon');
      if (siphon > 0) {
        const hpGain = 6 * siphon;
        const mpGain = 4 * siphon;
        player.hp = Math.min(player.maxHp, player.hp + hpGain);
        player.mp = Math.min(player.maxMp, player.mp + mpGain);
        game.spawnFloatText(player.x, player.y - 12, `+${hpGain}HP`, '#80ff9b', 0.75);
      }
      dropEnemyLoot(game, e);
      game.enemies.splice(i, 1);
      continue;
    }

    e.animTimer += dt * 6;
    if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
    if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
    if (e.actionCooldown > 0) e.actionCooldown = Math.max(0, e.actionCooldown - dt);

    // Knockback
    if (Math.abs(e.knockVx) > 2 || Math.abs(e.knockVy) > 2) {
      moveWithSlide(map, e, e.knockVx * dt, e.knockVy * dt, e.r * 0.75, e.r * 0.75, e.flying);
      const decay = Math.pow(0.0005, dt);
      e.knockVx *= decay;
      e.knockVy *= decay;
    } else {
      e.knockVx = 0;
      e.knockVy = 0;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speedMult = e.slowTimer > 0 ? 0.45 : 1.0;
    const spd = e.speed * speedMult;

    let mvx = 0;
    let mvy = 0;

    if (dist < e.aggroRange) {
      const nx = dx / dist;
      const ny = dy / dist;
      if (Math.abs(dx) > 8) e.facing = dx > 0 ? 1 : -1;

      switch (e.kind) {
        case 'rabite':
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiState = e.aiState === 'hop' ? 'rest' : 'hop';
            e.aiTimer = e.aiState === 'hop' ? 0.45 : 0.55;
            e.wanderAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.4;
          }
          if (e.aiState === 'hop') {
            mvx = Math.cos(e.wanderAngle) * spd * 1.45;
            mvy = Math.sin(e.wanderAngle) * spd * 1.45;
          }
          break;

        case 'mushboom':
          if (dist > 44) {
            mvx = nx * spd;
            mvy = ny * spd;
          }
          if (dist < 85 && e.actionCooldown <= 0) {
            e.actionCooldown = 2.6;
            for (let s = 0; s < 5; s++) {
              const a = Math.atan2(dy, dx) + ((s - 2) * 0.55);
              game.spawnProjectile({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 78,
                vy: Math.sin(a) * 78,
                r: 4,
                dmg: e.atk,
                owner: 'enemy',
                kind: 'spore',
                life: 1.15,
                maxLife: 1.15,
                color: '#c77dff',
              });
            }
          }
          break;

        case 'goblin':
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiState = e.aiState === 'dash' ? 'strafe' : 'dash';
            e.aiTimer = e.aiState === 'dash' ? 0.65 : 0.45;
          }
          if (e.aiState === 'dash') {
            mvx = nx * spd * 1.25;
            mvy = ny * spd * 1.25;
          } else {
            mvx = -ny * spd * 0.7;
            mvy = nx * spd * 0.7;
          }
          break;

        case 'golem':
          mvx = nx * spd;
          mvy = ny * spd;
          if (dist < 120 && dist > 32 && e.actionCooldown <= 0) {
            e.actionCooldown = 2.8;
            game.spawnProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 115,
              vy: ny * 115,
              r: 6,
              dmg: e.atk,
              owner: 'enemy',
              kind: 'rock',
              life: 1.35,
              maxLife: 1.35,
              color: '#9badb7',
            });
          }
          break;

        case 'aqua_slime':
          mvx = nx * spd;
          mvy = ny * spd;
          if (dist < 105 && e.actionCooldown <= 0) {
            e.actionCooldown = 2.4;
            game.spawnProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 125,
              vy: ny * 125,
              r: 5,
              dmg: e.atk,
              owner: 'enemy',
              kind: 'water_jet',
              life: 1.1,
              maxLife: 1.1,
              color: '#5ce1e6',
            });
          }
          break;

        case 'coral_crab':
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiState = e.aiState === 'scuttle' ? 'pause' : 'scuttle';
            e.aiTimer = e.aiState === 'scuttle' ? 0.55 : 0.45;
            // Scuttle mostly along dominant axis toward player
            if (Math.abs(dx) > Math.abs(dy)) {
              e.wanderAngle = dx > 0 ? 0 : Math.PI;
            } else {
              e.wanderAngle = dy > 0 ? Math.PI / 2 : -Math.PI / 2;
            }
          }
          if (e.aiState === 'scuttle') {
            mvx = Math.cos(e.wanderAngle) * spd * 1.45;
            mvy = Math.sin(e.wanderAngle) * spd * 1.45;
          }
          break;

        case 'ember_imp':
          // Kites at mid-range and lobs fire_orb
          if (dist < 52) {
            mvx = -nx * spd * 0.85;
            mvy = -ny * spd * 0.85;
          } else if (dist > 88) {
            mvx = nx * spd;
            mvy = ny * spd;
          } else {
            mvx = -ny * spd * 0.75;
            mvy = nx * spd * 0.75;
          }
          if (dist < 130 && e.actionCooldown <= 0) {
            e.actionCooldown = 2.1;
            game.spawnProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 135,
              vy: ny * 135,
              r: 5,
              dmg: e.atk,
              owner: 'enemy',
              kind: 'fire_orb',
              life: 1.3,
              maxLife: 1.3,
              color: '#ff6b35',
            });
          }
          break;

        case 'magma_bat': {
          const swoop = Math.sin(e.animTimer * 1.6) * 0.7;
          const ang = Math.atan2(dy, dx) + swoop;
          mvx = Math.cos(ang) * spd;
          mvy = Math.sin(ang) * spd;
          break;
        }

        case 'mini_chick': {
          const zig = Math.sin(e.animTimer * 2.4) * 0.55;
          const ang = Math.atan2(dy, dx) + zig;
          mvx = Math.cos(ang) * spd;
          mvy = Math.sin(ang) * spd;
          break;
        }

        case 'forest_wisp': {
          const orbit = dist < 64 ? Math.PI / 2.2 : 0.35;
          const ang = Math.atan2(dy, dx) + orbit;
          mvx = Math.cos(ang) * spd;
          mvy = Math.sin(ang) * spd;
          if (e.actionCooldown <= 0) {
            e.actionCooldown = 2.2;
            game.spawnProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 120,
              vy: ny * 120,
              r: 5,
              dmg: e.atk,
              owner: 'enemy',
              kind: 'mana_orb',
              life: 1.4,
              maxLife: 1.4,
              color: '#7ef9ff',
            });
          }
          break;
        }

        default:
          mvx = nx * spd;
          mvy = ny * spd;
      }
    } else {
      // Gentle wander around home point
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = e.aiState === 'wander' ? 'idle' : 'wander';
        e.aiTimer = 0.7 + Math.random() * 1.1;
        const hdx = e.homeX - e.x;
        const hdy = e.homeY - e.y;
        if (Math.hypot(hdx, hdy) > 42) {
          e.wanderAngle = Math.atan2(hdy, hdx);
        } else {
          e.wanderAngle = Math.random() * Math.PI * 2;
        }
      }
      if (e.aiState === 'wander') {
        mvx = Math.cos(e.wanderAngle) * spd * 0.45;
        mvy = Math.sin(e.wanderAngle) * spd * 0.45;
        if (Math.abs(mvx) > 6) e.facing = mvx > 0 ? 1 : -1;
      }
    }

    // Soft separation from other enemies
    for (let j = 0; j < game.enemies.length; j++) {
      if (i === j) continue;
      const o = game.enemies[j];
      const sdx = e.x - o.x;
      const sdy = e.y - o.y;
      const minD = e.r + o.r;
      const d2 = sdx * sdx + sdy * sdy;
      if (d2 > 0.01 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        mvx += (sdx / d) * 38;
        mvy += (sdy / d) * 38;
      }
    }

    e.vx = mvx;
    e.vy = mvy;
    const prevX = e.x;
    const prevY = e.y;
    moveWithSlide(map, e, mvx * dt, mvy * dt, e.r * 0.75, e.r * 0.75, e.flying);

    // Subtle grounded footstep dust specks for moving heavy/hopping ground enemies
    if (
      dist < 280 &&
      (e.kind === 'golem' || e.kind === 'rabite' || e.kind === 'goblin' || e.kind === 'coral_crab')
    ) {
      const moved = Math.hypot(e.x - prevX, e.y - prevY);
      if (moved > 0.05) {
        e._stepDustTimer = (e._stepDustTimer ?? 0.3) - dt;
        if (e._stepDustTimer <= 0) {
          e._stepDustTimer = 0.42 + Math.random() * 0.08;
          const footY = e.y + (e.kind === 'golem' ? 7 : 6);
          const dustColor = getFootstepDustColor(map, e.x, footY);
          const specks = e.kind === 'golem' ? 2 : 1;
          for (let k = 0; k < specks; k++) {
            game.spawnParticle({
              x: e.x + (Math.random() - 0.5) * (e.kind === 'golem' ? 7 : 5),
              y: footY + (Math.random() - 0.5) * 1.4,
              vx: -mvx * 0.08 + (Math.random() - 0.5) * 10,
              vy: -(3 + Math.random() * 4.5),
              life: 0.22,
              maxLife: 0.22,
              color: dustColor,
              size: e.kind === 'golem' ? 1.8 + Math.random() * 0.4 : 1.5 + Math.random() * 0.4,
              gravity: 14,
              glow: false,
            });
          }
        }
      }
    }

    // Contact damage to player
    if (player.invulnTimer <= 0 && player.rollTimer <= 0) {
      const hitDist = e.r + 5;
      if (distSq(e.x, e.y, player.x, player.y) < hitDist * hitDist) {
        const ang = Math.atan2(player.y - e.y, player.x - e.x);
        game.damagePlayer(e.atk, Math.cos(ang) * 140, Math.sin(ang) * 140);
      }
    }
  }
}

// ============================================================================
// Update Projectiles (Boomerang Curve, Explosive Eggs, Fireball, Frost, Enemy)
// ============================================================================
function explodeProjectile(game, p) {
  if (p._exploded) return;
  p._exploded = true;

  const rad = p.explodeRadius || 28;
  const isFire = p.kind === 'fireball' || p.element === 'fire';
  const isMega = p.kind === 'mega_egg';
  const color = isFire ? '#ff6b35' : '#ffd54f';

  game.audio?.playSfx('eggExplode');
  game.addShake(isMega ? 5.0 : 2.8);
  if (isMega) {
    game.triggerFlash?.('#ffe07d', 0.18);
  }
  game.spawnBurst(p.x, p.y, color, isMega ? 22 : 15, isMega ? 120 : 90);
  game.spawnBurst(p.x, p.y, '#fff6cc', isMega ? 12 : 8, isMega ? 72 : 54);
  // Crisp expanding blast shockwave ring
  const ringN = isMega ? 12 : 8;
  for (let k = 0; k < ringN; k++) {
    const a = (k / ringN) * Math.PI * 2;
    game.spawnParticle({
      x: p.x + Math.cos(a) * (rad * 0.42),
      y: p.y + Math.sin(a) * (rad * 0.42),
      vx: Math.cos(a) * (rad * 2.2),
      vy: Math.sin(a) * (rad * 2.2),
      life: 0.24,
      maxLife: 0.24,
      color: k % 2 === 0 ? '#ffffff' : isFire ? '#ffae34' : '#ffe57f',
      size: isMega ? 3.2 : 2.4,
      glow: true,
    });
  }

  if (p.owner === 'player') {
    // Damage enemies in blast radius
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      if (distSq(p.x, p.y, e.x, e.y) <= (rad + e.r) ** 2) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        game.damageEnemy(e, p.dmg, Math.cos(ang) * 140, Math.sin(ang) * 140, !!p.isCrit);
      }
    }
    // Damage boss in blast radius
    const boss = game.boss;
    if (boss && boss.hp > 0 && boss.state !== 'dead' && boss.state !== 'dive') {
      const br = boss.r || 18;
      if (distSq(p.x, p.y, boss.x, boss.y) <= (rad + br) ** 2) {
        const ang = Math.atan2(boss.y - p.y, boss.x - p.x);
        damageBoss(game, boss, p.dmg, Math.cos(ang) * 70, Math.sin(ang) * 70, {
          isCrit: !!p.isCrit,
          isCharged: !!p.isCharged,
          chargeLevel: p.chargeLevel || 0,
          isExplosive: true,
          weapon: p.weapon || (isFire ? 'fireball' : 'egg_launcher'),
          element: p.element || null,
        });
      }
    }
    // Activate puzzle props (braziers, crystal switches, tide orbs)
    if (game.map && game.map.props) {
      for (const prop of game.map.props) {
        if (distSq(p.x, p.y, prop.x, prop.y) <= (rad + 10) ** 2) {
          activateProp(game, prop, p.kind);
        }
      }
    }
    // Lv2 Triple Cluster Egg spawns 3 mini yolk splashes!
    if (p.cluster) {
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2 + Math.random() * 0.5;
        game.spawnProjectile({
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * 105,
          vy: Math.sin(a) * 105,
          r: 4,
          dmg: Math.max(4, Math.round(p.dmg * 0.45)),
          isExplosive: true,
          weapon: 'egg_launcher',
          owner: 'player',
          kind: 'egg',
          life: 0.22,
          maxLife: 0.22,
          pierce: false,
          returning: false,
          color: '#ffe57f',
          explodeRadius: 18,
          hitSet: new Set(),
        });
      }
    }
  } else {
    // Enemy explosive projectile
    const pl = game.player;
    if (distSq(p.x, p.y, pl.x, pl.y) <= (rad + 5) ** 2) {
      const ang = Math.atan2(pl.y - p.y, pl.x - p.x);
      game.damagePlayer(p.dmg || 12, Math.cos(ang) * 140, Math.sin(ang) * 140, p.element);
    }
  }
}

export function updateProjectiles(game, dt) {
  const player = game.player;
  const map = game.map;

  for (let i = game.projectiles.length - 1; i >= 0; i--) {
    const p = game.projectiles[i];
    if (!p.hitSet) p.hitSet = new Set();

    p.life -= dt;

    // Boomerang curving return logic
    if (p.kind === 'boomerang' && p.owner === 'player') {
      const elapsed = (p.maxLife || 1.2) - p.life;
      if (!p.returning && elapsed >= (p.turnTime || (p.maxLife || 1.2) * 0.48)) {
        p.returning = true;
        p.hitSet.clear(); // Allow return hit!
      }
      if (p.returning) {
        const dx = player.x - p.x;
        const dy = player.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 13) {
          game.spawnBurst(player.x, player.y, p.color || '#ffe57f', 5, 38);
          game.projectiles.splice(i, 1);
          continue;
        }
        const spd = (p.speed || 220) * 1.15;
        p.vx += ((dx / d) * spd - p.vx) * Math.min(1, dt * 11);
        p.vy += ((dy / d) * spd - p.vy) * Math.min(1, dt * 11);
      } else {
        // Slight outward decel
        p.vx *= Math.pow(0.55, dt);
        p.vy *= Math.pow(0.55, dt);
      }

      // Boomerang pulls pickups back to player!
      for (const pk of game.pickups) {
        if (distSq(p.x, p.y, pk.x, pk.y) < 18 * 18) {
          pk.x += (p.x - pk.x) * Math.min(1, dt * 18);
          pk.y += (p.y - pk.y) * Math.min(1, dt * 18);
        }
      }
    }

    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;

    // Trail particles for magical projectiles, boomerangs, and explosive eggs
    if ((p.kind === 'fireball' || p.kind === 'mana_orb' || p.kind === 'frost_shard') && Math.random() < 0.6) {
      game.spawnParticle({
        x: p.x + (Math.random() - 0.5) * 4,
        y: p.y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        life: 0.22,
        maxLife: 0.22,
        color: p.color || '#ffe57f',
        size: p.kind === 'mana_orb' ? 3 : 2,
        glow: true,
      });
    } else if (p.kind === 'boomerang' && Math.random() < (p.isCharged ? 0.65 : 0.35)) {
      game.spawnParticle({
        x: p.x + (Math.random() - 0.5) * 5,
        y: p.y + (Math.random() - 0.5) * 5,
        vx: -(p.vx || 0) * 0.08 + (Math.random() - 0.5) * 14,
        vy: -(p.vy || 0) * 0.08 + (Math.random() - 0.5) * 14,
        life: 0.18,
        maxLife: 0.18,
        color: p.chargeLevel >= 2 ? '#7ef9ff' : '#fff0a6',
        size: p.isCharged ? 2.4 : 1.8,
        glow: true,
      });
    } else if ((p.kind === 'egg' || p.kind === 'mega_egg') && Math.random() < 0.45) {
      game.spawnParticle({
        x: p.x + (Math.random() - 0.5) * 3,
        y: p.y + (Math.random() - 0.5) * 3,
        vx: -(p.vx || 0) * 0.1 + (Math.random() - 0.5) * 16,
        vy: -(p.vy || 0) * 0.1 - 10,
        life: 0.18,
        maxLife: 0.18,
        color: p.kind === 'mega_egg' ? '#ff944d' : '#ffd54f',
        size: p.kind === 'mega_egg' ? 2.4 : 1.8,
        glow: true,
      });
    }

    // Wall / obstacle collision (flies over water, chasm, lava!)
    const blocked = isProjectileBlockedAt(map, p.x, p.y);
    if (blocked) {
      if (p.kind === 'boomerang' && p.owner === 'player') {
        if (!p.returning) {
          p.returning = true;
          p.hitSet.clear();
          p.vx = -p.vx * 0.5;
          p.vy = -p.vy * 0.5;
          game.spawnBurst(p.x, p.y, '#ffe57f', 5, 45);
        }
      } else if (p.explodeRadius > 0) {
        explodeProjectile(game, p);
        game.projectiles.splice(i, 1);
        continue;
      } else if (!p.pierce) {
        game.spawnBurst(p.x, p.y, p.color || '#ffffff', 5, 40);
        game.projectiles.splice(i, 1);
        continue;
      }
    }

    // Lifetime expired
    if (p.life <= 0) {
      if (p.explodeRadius > 0) explodeProjectile(game, p);
      game.projectiles.splice(i, 1);
      continue;
    }

    // Collision with targets
    let removed = false;
    if (p.owner === 'player') {
      // Interactive puzzle props (switches, tide orbs, braziers)
      if (map && map.props) {
        for (const prop of map.props) {
          const base = normalizePropBaseKind(prop.kind);
          if (base === 'crystal_switch' || base === 'tide_orb' || base === 'brazier' || (base === 'mana_crystal' && prop.isReset)) {
            if (distSq(p.x, p.y, prop.x, prop.y) <= (p.r + 9) ** 2) {
              activateProp(game, prop, p.kind);
              if (p.explodeRadius > 0) {
                explodeProjectile(game, p);
                game.projectiles.splice(i, 1);
                removed = true;
                break;
              }
            }
          }
        }
      }
      if (removed) continue;

      // Enemies
      for (const e of game.enemies) {
        if (e.hp <= 0) continue;
        const key = `e_${e.id}`;
        if (p.hitSet.has(key)) continue;
        if (distSq(p.x, p.y, e.x, e.y) <= (p.r + e.r) ** 2) {
          p.hitSet.add(key);
          if (p.explodeRadius > 0) {
            explodeProjectile(game, p);
            game.projectiles.splice(i, 1);
            removed = true;
            break;
          }
          const ang = Math.atan2(p.vy || e.y - p.y, p.vx || e.x - p.x);
          if (p.slows) e.slowTimer = Math.max(e.slowTimer, 3.5);
          game.damageEnemy(e, p.dmg, Math.cos(ang) * 95, Math.sin(ang) * 95, !!p.isCrit);
          if (!p.pierce) {
            game.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;

      // Boss
      const boss = game.boss;
      if (boss && boss.hp > 0 && boss.state !== 'dead' && boss.state !== 'dive') {
        const br = boss.r || 18;
        if (!p.hitSet.has('boss') && distSq(p.x, p.y, boss.x, boss.y) <= (p.r + br) ** 2) {
          p.hitSet.add('boss');
          if (p.explodeRadius > 0) {
            explodeProjectile(game, p);
            game.projectiles.splice(i, 1);
            continue;
          }
          const ang = Math.atan2(p.vy || boss.y - p.y, p.vx || boss.x - p.x);
          damageBoss(game, boss, p.dmg, Math.cos(ang) * 50, Math.sin(ang) * 50, {
            isCrit: !!p.isCrit,
            isCharged: !!p.isCharged,
            chargeLevel: p.chargeLevel || 0,
            isExplosive: !!p.isExplosive,
            weapon: p.weapon || p.kind,
            element: p.element || null,
          });
          if (!p.pierce) {
            game.projectiles.splice(i, 1);
            continue;
          }
        }
      }
    } else {
      // Enemy projectile -> hits player
      if (player.invulnTimer <= 0 && player.rollTimer <= 0) {
        if (distSq(p.x, p.y, player.x, player.y) <= (p.r + 5) ** 2) {
          const ang = Math.atan2(p.vy || player.y - p.y, p.vx || player.x - p.x);
          game.damagePlayer(p.dmg || 10, Math.cos(ang) * 130, Math.sin(ang) * 130, p.element);
          if (p.explodeRadius > 0) explodeProjectile(game, p);
          if (!p.pierce) {
            game.projectiles.splice(i, 1);
            continue;
          }
        }
      }
    }
  }
}

// ============================================================================
// Update Hazards (Telegraphed Spikes, Lava Geysers, Water Jets, Beams)
// ============================================================================
function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
  const l2 = distSq(x1, y1, x2, y2);
  if (l2 < 0.0001) return distSq(px, py, x1, y1);
  let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * (x2 - x1);
  const projY = y1 + t * (y2 - y1);
  return distSq(px, py, projX, projY);
}

export function updateHazards(game, dt) {
  const player = game.player;

  for (let i = game.hazards.length - 1; i >= 0; i--) {
    const h = game.hazards[i];
    const warn = h.warnTime ?? 0.7;
    const active = h.activeTime ?? 0.6;
    const prevTimer = h.timer || 0;
    h.timer = prevTimer + dt;

    // Trigger burst right when transitioning from telegraph -> active
    if (prevTimer < warn && h.timer >= warn) {
      const col =
        h.kind === 'water_jet' ? '#5ce1e6' :
        h.kind === 'root_spike' ? '#63c74d' :
        h.kind === 'beam' ? '#c77dff' :
        '#ff6b35';
      game.spawnBurst(h.x, h.y, col, 10, 65);
    }

    if (h.timer >= warn && h.timer < warn + active) {
      // Active visual ambience
      if (Math.random() < 0.35) {
        const col =
          h.kind === 'water_jet' ? '#7ef9ff' :
          h.kind === 'root_spike' ? '#80ff9b' :
          h.kind === 'beam' ? '#ffffff' :
          '#ffae34';
        game.spawnParticle({
          x: h.x + (Math.random() - 0.5) * (h.r || 14),
          y: h.y + (Math.random() - 0.5) * (h.r || 14),
          vx: (Math.random() - 0.5) * 20,
          vy: -30 - Math.random() * 35,
          life: 0.25,
          maxLife: 0.25,
          color: col,
          size: 2.5,
          glow: true,
        });
      }

      // Check damage against player (for enemy/world hazards)
      if (h.owner !== 'player' && player.invulnTimer <= 0 && player.rollTimer <= 0) {
        let hit = false;
        if (h.kind === 'beam' && h.length) {
          const ang = h.angle || 0;
          const x2 = h.x + Math.cos(ang) * h.length;
          const y2 = h.y + Math.sin(ang) * h.length;
          const halfW = (h.r || 10) + 4;
          hit = pointToSegmentDistSq(player.x, player.y, h.x, h.y, x2, y2) <= halfW * halfW;
        } else {
          const rad = (h.r || 14) + 4;
          hit = distSq(player.x, player.y, h.x, h.y) <= rad * rad;
        }
        if (hit) {
          const ang = Math.atan2(player.y - h.y, player.x - h.x);
          game.damagePlayer(h.dmg || 14, Math.cos(ang) * 145, Math.sin(ang) * 145, h.kind);
        }
      }
    }

    if (h.timer >= warn + active) {
      game.hazards.splice(i, 1);
    }
  }
}

// ============================================================================
// Update Pickups
// ============================================================================
export function updatePickups(game, dt) {
  const player = game.player;

  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const pk = game.pickups[i];
    pk.life = (pk.life ?? 18) - dt;
    pk.bob = (pk.bob || 0) + dt * 5;
    if (pk.life <= 0) {
      game.pickups.splice(i, 1);
      continue;
    }

    const dx = player.x - pk.x;
    const dy = player.y - pk.y;
    const d2 = dx * dx + dy * dy;
    const magRadius = pk.kind === 'xp' || pk.kind === 'gold' ? 54 : 36;

    if (d2 < magRadius * magRadius && d2 > 1) {
      const d = Math.sqrt(d2);
      const pull = 125 * dt;
      pk.x += (dx / d) * pull;
      pk.y += (dy / d) * pull;
    }

    if (d2 <= 12 * 12) {
      switch (pk.kind) {
        case 'heart': {
          const amt = pk.value || 18;
          player.hp = Math.min(player.maxHp, player.hp + amt);
          game.audio?.playSfx('heal');
          game.spawnFloatText(player.x, player.y - 12, `+${amt} HP`, '#ff7799', 0.85);
          break;
        }
        case 'mana': {
          const amt = pk.value || 12;
          player.mp = Math.min(player.maxMp, player.mp + amt);
          game.audio?.playSfx('puzzleChime');
          game.spawnFloatText(player.x, player.y - 12, `+${amt} MP`, '#5ce1e6', 0.85);
          break;
        }
        case 'xp':
          game.grantXp(pk.value || 10);
          break;
        case 'candy':
          player.items.candy += pk.value || 1;
          game.audio?.playSfx('puzzleChime');
          game.spawnFloatText(player.x, player.y - 12, '+1 CANDY', '#80ff9b', 0.85);
          break;
        case 'walnut':
          player.items.walnut += pk.value || 1;
          game.audio?.playSfx('puzzleChime');
          game.spawnFloatText(player.x, player.y - 12, '+1 WALNUT', '#5ce1e6', 0.85);
          break;
        case 'gold':
          player.gold += pk.value || 5;
          game.audio?.playSfx('puzzleChime');
          game.spawnFloatText(player.x, player.y - 12, `+${pk.value || 5} G`, '#ffe57f', 0.8);
          break;
        case 'ore':
          player.manaOre = (player.manaOre || 0) + (pk.value || 1);
          syncQuestProgress(game);
          game.audio?.playSfx('chestOpen');
          game.spawnBurst(player.x, player.y, '#7ef9ff', 14, 70);
          game.spawnFloatText(player.x, player.y - 14, 'MANA ORE!', '#7ef9ff', 0.95);
          game.addToast(`Found Mana Ore! (${player.manaOre}/3)`, '#7ef9ff');
          break;
      }
      game.pickups.splice(i, 1);
    }
  }
}

// ============================================================================
// Update Particles, Floating Texts, Toasts & Banners
// ============================================================================
export function updateParticles(game, dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      game.particles.splice(i, 1);
      continue;
    }
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    if (pt.gravity) pt.vy = (pt.vy || 0) + pt.gravity * dt;
    const drag = Math.pow(0.18, dt);
    pt.vx = (pt.vx || 0) * drag;
    pt.vy = (pt.vy || 0) * drag;
  }

  for (let i = game.floatTexts.length - 1; i >= 0; i--) {
    const ft = game.floatTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      game.floatTexts.splice(i, 1);
      continue;
    }
    ft.y += (ft.vy ?? -22) * dt;
  }

  for (let i = game.toasts.length - 1; i >= 0; i--) {
    game.toasts[i].timer -= dt;
    if (game.toasts[i].timer <= 0) {
      game.toasts.splice(i, 1);
    }
  }

  if (game.banner && game.banner.timer > 0) {
    game.banner.timer = Math.max(0, game.banner.timer - dt);
  }
}
