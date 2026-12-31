// Mana Chronicle: Three Shrines — Boss Battles & AI State Machines
// 6 distinct Secret of Mana 2 inspired bosses with telegraphed attacks,
// fair dodge windows, armor counterplay, multi-segment physics, and Phase 2 twists.

import { T, isSolidAt } from './maps.js';
import { createEnemy } from './entities.js';

export const BOSS_META = {
  chicken_king: {
    name: 'CHICKEN KING',
    title: 'Sovereign of the Glade',
    maxHp: 220,
    xp: 120,
    color: '#f4d06f',
  },
  elder_treant: {
    name: 'ELDER TREANT',
    title: 'Heart of the Grove',
    maxHp: 300,
    xp: 180,
    color: '#63c74d',
  },
  iron_beetle: {
    name: 'IRON BEETLE LORD',
    title: 'Guardian of Terra',
    maxHp: 340,
    xp: 240,
    color: '#d4a84f',
  },
  sea_serpent: {
    name: 'ABYSSAL SEA SERPENT',
    title: 'Leviathan of Tides',
    maxHp: 420,
    xp: 320,
    color: '#38c8e8',
  },
  cerberus: {
    name: 'INFERNAL CERBERUS',
    title: 'Hound of Embers',
    maxHp: 520,
    xp: 450,
    color: '#ff5a2f',
  },
  mana_beast: {
    name: 'ASTRAL MANA BEAST',
    title: 'True Sovereign of Mana',
    maxHp: 700,
    xp: 800,
    color: '#7ef9ff',
  },
};

const BOSS_RADIUS = {
  chicken_king: 16,
  elder_treant: 21,
  iron_beetle: 18,
  sea_serpent: 16,
  cerberus: 20,
  mana_beast: 24,
};

const PHASE2_THRESHOLD = {
  chicken_king: 0.55,
  elder_treant: 0.55,
  iron_beetle: 0.5,
  sea_serpent: 0.5,
  cerberus: 0.55,
  mana_beast: 0.5,
};

const CONTACT_DAMAGE = {
  chicken_king: 10,
  elder_treant: 12,
  iron_beetle: 13,
  sea_serpent: 14,
  cerberus: 16,
  mana_beast: 16,
};

const SERPENT_SEGMENT_COUNT = 10;
const SERPENT_SEGMENT_SPACING = 11;

// ---------------------------------------------------------------------------
// Utility Helpers
// ---------------------------------------------------------------------------

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function hypot(dx, dy) {
  return Math.sqrt(dx * dx + dy * dy);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function playSfx(game, name) {
  if (game && game.audio && typeof game.audio.playSfx === 'function') {
    game.audio.playSfx(name);
  }
}

function spawnParticle(game, opts) {
  if (game && typeof game.spawnParticle === 'function') {
    game.spawnParticle(opts);
  }
}

function spawnBurst(game, x, y, color, count = 12, speed = 80) {
  if (game && typeof game.spawnBurst === 'function') {
    game.spawnBurst(x, y, color, count, speed);
  }
}

function spawnFloatText(game, x, y, text, color = '#ffffff', scale = 1) {
  if (game && typeof game.spawnFloatText === 'function') {
    game.spawnFloatText(x, y, text, color, scale);
  }
}

function addToast(game, text, color = '#f4d06f') {
  if (game && typeof game.addToast === 'function') {
    game.addToast(text, color);
  }
}

function addShake(game, amount) {
  if (game && typeof game.addShake === 'function') {
    game.addShake(amount);
  }
}

function addHitstop(game, sec) {
  if (game && typeof game.addHitstop === 'function') {
    game.addHitstop(sec);
  }
}

function spawnProj(game, opts) {
  if (!game || typeof game.spawnProjectile !== 'function') return null;
  const proj = {
    x: opts.x,
    y: opts.y,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    r: opts.r ?? 5,
    dmg: opts.dmg ?? 10,
    owner: 'enemy',
    kind: opts.kind || 'fire_orb',
    life: opts.life ?? 2.4,
    maxLife: opts.maxLife ?? (opts.life ?? 2.4),
    pierce: opts.pierce ?? false,
    returning: false,
    color: opts.color || '#ffffff',
    explodeRadius: opts.explodeRadius || 0,
    hitSet: new Set(),
    _bossOwned: true,
    _bounceArena: opts._bounceArena || 0,
  };
  game.spawnProjectile(proj);
  return proj;
}

function spawnHaz(game, opts) {
  if (!game || typeof game.spawnHazard !== 'function') return;
  game.spawnHazard({
    x: opts.x,
    y: opts.y,
    r: opts.r ?? 18,
    kind: opts.kind || 'root_spike',
    timer: 0,
    warnTime: opts.warnTime ?? 0.75,
    activeTime: opts.activeTime ?? 0.45,
    dmg: opts.dmg ?? 14,
    owner: 'enemy',
    _bossOwned: true,
  });
}

function clampToArena(boss, extraPad = 4) {
  const a = boss.arena;
  if (!a) return { hitX: false, hitY: false };
  const padX = Math.min(boss.r + extraPad, Math.max(4, a.w * 0.42));
  const padY = Math.min(boss.r + extraPad, Math.max(4, a.h * 0.42));
  const minX = a.x + padX;
  const maxX = a.x + a.w - padX;
  const minY = a.y + padY;
  const maxY = a.y + a.h - padY;

  let hitX = false;
  let hitY = false;
  if (boss.x < minX) {
    boss.x = minX;
    hitX = true;
  } else if (boss.x > maxX) {
    boss.x = maxX;
    hitX = true;
  }
  if (boss.y < minY) {
    boss.y = minY;
    hitY = true;
  } else if (boss.y > maxY) {
    boss.y = maxY;
    hitY = true;
  }
  return { hitX, hitY };
}

function clampPointToArena(arena, x, y, pad = 16) {
  if (!arena) return { x, y };
  const px = Math.min(pad, Math.max(4, arena.w * 0.4));
  const py = Math.min(pad, Math.max(4, arena.h * 0.4));
  return {
    x: clamp(x, arena.x + px, arena.x + arena.w - px),
    y: clamp(y, arena.y + py, arena.y + arena.h - py),
  };
}

function drawTelegraphLine(game, x1, y1, angle, length, color, steps = 7) {
  for (let i = 1; i <= steps; i++) {
    const dist = (length * i) / steps;
    const px = x1 + Math.cos(angle) * dist;
    const py = y1 + Math.sin(angle) * dist;
    spawnParticle(game, {
      x: px,
      y: py,
      vx: Math.cos(angle) * 14,
      vy: Math.sin(angle) * 14,
      life: 0.16,
      maxLife: 0.16,
      color,
      size: i === steps ? 3 : 2,
      gravity: 0,
      glow: true,
    });
  }
}

function drawTelegraphRing(game, cx, cy, radius, color, count = 8) {
  const base = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = base + (i / count) * Math.PI * 2;
    spawnParticle(game, {
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
      vx: -Math.cos(a) * 16,
      vy: -Math.sin(a) * 16,
      life: 0.22,
      maxLife: 0.22,
      color,
      size: 2,
      gravity: 0,
      glow: true,
    });
  }
}

function countBossMinions(game, kind) {
  if (!game || !Array.isArray(game.enemies)) return 0;
  let count = 0;
  for (let i = 0; i < game.enemies.length; i++) {
    const e = game.enemies[i];
    if (e && e.hp > 0 && e.kind === kind) count++;
  }
  return count;
}

function spawnBossMinion(game, boss, kind, maxAlive, burstColor) {
  if (!game || !Array.isArray(game.enemies)) return false;
  if (countBossMinions(game, kind) >= maxAlive) return false;

  const a = boss.arena;
  let sx = boss.x;
  let sy = boss.y;

  // Try a few radial offsets around the boss inside the arena & walkable tiles
  for (let attempt = 0; attempt < 10; attempt++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 28 + Math.random() * 34;
    const pt = clampPointToArena(a, boss.x + Math.cos(ang) * dist, boss.y + Math.sin(ang) * dist, 20);
    const blocked = game.map ? isSolidAt(game.map, pt.x, pt.y) : false;
    const p = game.player;
    const distP = p ? hypot(pt.x - p.x, pt.y - p.y) : 99;
    if (!blocked && distP > 26) {
      sx = pt.x;
      sy = pt.y;
      break;
    }
  }

  const minion = createEnemy(kind, sx, sy);
  if (!minion) return false;
  minion._bossMinion = boss.id;
  game.enemies.push(minion);
  spawnBurst(game, sx, sy, burstColor, 10, 65);
  return true;
}

function isPillarAt(map, px, py) {
  if (!map || !map.tiles) return false;
  const tx = Math.floor(px / 16);
  const ty = Math.floor(py / 16);
  if (ty < 0 || ty >= map.tiles.length) return false;
  const row = map.tiles[ty];
  if (!row || tx < 0 || tx >= row.length) return false;
  const pillarId = T && typeof T.PILLAR === 'number' ? T.PILLAR : 27;
  if (row[tx] === pillarId) return true;

  if (Array.isArray(map.props)) {
    for (let i = 0; i < map.props.length; i++) {
      const prop = map.props[i];
      if (!prop) continue;
      if (prop.kind === 'pillar' || prop.kind === 'boulder') {
        if (Math.abs(prop.x - px) < 11 && Math.abs(prop.y - py) < 11) return true;
      }
    }
  }
  return false;
}

function checkPillarCrash(map, boss, nextX, nextY) {
  if (!map) return false;
  const speed = hypot(boss.vx, boss.vy);
  const ang = speed > 1 ? Math.atan2(boss.vy, boss.vx) : 0;
  const reach = boss.r + 3;
  const offsets = [0, -0.45, 0.45, -0.9, 0.9];
  for (let i = 0; i < offsets.length; i++) {
    const a = ang + offsets[i];
    if (isPillarAt(map, nextX + Math.cos(a) * reach, nextY + Math.sin(a) * reach)) {
      return true;
    }
  }
  return false;
}

function repelFromPillars(map, boss) {
  if (!map || !map.tiles) return;
  const pillarId = T && typeof T.PILLAR === 'number' ? T.PILLAR : 27;
  const cx = Math.floor(boss.x / 16);
  const cy = Math.floor(boss.y / 16);
  for (let ty = cy - 2; ty <= cy + 2; ty++) {
    if (ty < 0 || ty >= map.tiles.length) continue;
    const row = map.tiles[ty];
    if (!row) continue;
    for (let tx = cx - 2; tx <= cx + 2; tx++) {
      if (tx < 0 || tx >= row.length) continue;
      if (row[tx] !== pillarId) continue;
      const px = tx * 16 + 8;
      const py = ty * 16 + 8;
      const dx = boss.x - px;
      const dy = boss.y - py;
      const d = hypot(dx, dy);
      const minD = boss.r + 8;
      if (d < minD) {
        const nx = d > 0.01 ? dx / d : 1;
        const ny = d > 0.01 ? dy / d : 0;
        boss.x = px + nx * minD;
        boss.y = py + ny * minD;
      }
    }
  }
}

function updateBouncingBossProjectiles(game, boss) {
  if (!game || !Array.isArray(game.projectiles) || !boss.arena) return;
  const a = boss.arena;
  const minX = a.x + 10;
  const maxX = a.x + a.w - 10;
  const minY = a.y + 10;
  const maxY = a.y + a.h - 10;

  for (let i = 0; i < game.projectiles.length; i++) {
    const p = game.projectiles[i];
    if (!p || !p._bounceArena || p._bounceArena <= 0) continue;
    let bounced = false;
    if (p.x <= minX && p.vx < 0) {
      p.x = minX;
      p.vx = -p.vx;
      bounced = true;
    } else if (p.x >= maxX && p.vx > 0) {
      p.x = maxX;
      p.vx = -p.vx;
      bounced = true;
    }
    if (p.y <= minY && p.vy < 0) {
      p.y = minY;
      p.vy = -p.vy;
      bounced = true;
    } else if (p.y >= maxY && p.vy > 0) {
      p.y = maxY;
      p.vy = -p.vy;
      bounced = true;
    }
    if (bounced) {
      p._bounceArena -= 1;
      spawnBurst(game, p.x, p.y, '#ffe588', 5, 45);
    }
  }
}

function updateSerpentSegments(boss, dt) {
  if (!Array.isArray(boss.segments) || boss.segments.length === 0) return;

  if (boss.state === 'dive') {
    // Submerging: smoothly draw trailing segments into the dive vortex
    let prevX = boss.x;
    let prevY = boss.y;
    for (let i = 0; i < boss.segments.length; i++) {
      const seg = boss.segments[i];
      const pull = Math.min(1, dt * 8);
      seg.x += (prevX - seg.x) * pull;
      seg.y += (prevY - seg.y) * pull;
      prevX = seg.x;
      prevY = seg.y;
    }
    return;
  }

  let prevX = boss.x;
  let prevY = boss.y;
  for (let i = 0; i < boss.segments.length; i++) {
    const seg = boss.segments[i];
    const dx = seg.x - prevX;
    const dy = seg.y - prevY;
    const dist = hypot(dx, dy);
    if (dist > 0.001) {
      const targetDist = SERPENT_SEGMENT_SPACING;
      if (dist > targetDist) {
        seg.x = prevX + (dx / dist) * targetDist;
        seg.y = prevY + (dy / dist) * targetDist;
      } else {
        // Gentle lateral undulation so body always looks alive
        const sway = Math.sin(boss.animTimer * 5.2 - i * 0.65) * 6 * dt;
        const nx = -dy / dist;
        const ny = dx / dist;
        seg.x += nx * sway;
        seg.y += ny * sway;
      }
    } else {
      seg.x = prevX - boss.facing * SERPENT_SEGMENT_SPACING * 0.5;
      seg.y = prevY;
    }
    prevX = seg.x;
    prevY = seg.y;
  }
}

// ---------------------------------------------------------------------------
// Iron Beetle Armor Cracking
// ---------------------------------------------------------------------------

function crackBeetleArmor(game, boss, fromPillar = false) {
  if (!boss || boss.id !== 'iron_beetle') return;
  const wasArmored = boss.armored;
  boss.armored = false;
  boss.armorTimer = 7.0;
  boss.stunTimer = 2.2;
  boss.state = 'recover';
  boss.stateTimer = 2.2;
  boss.vx = 0;
  boss.vy = 0;
  boss._rollBounces = 0;

  playSfx(game, 'eggExplode');
  playSfx(game, 'puzzleChime');
  addShake(game, 7);
  addHitstop(game, 0.08);

  spawnBurst(game, boss.x, boss.y, '#ffd700', 22, 135);
  spawnBurst(game, boss.x, boss.y, '#fff5b8', 12, 85);
  spawnFloatText(
    game,
    boss.x,
    boss.y - boss.r - 8,
    fromPillar ? 'PILLAR CRASH!' : 'ARMOR CRACKED!',
    '#ffd700',
    1.25
  );
  if (wasArmored) {
    addToast(game, 'ARMOR CRACKED! Vulnerable for 7s (150% DMG)!', '#ffd700');
  }
}

function isArmorCrackingHit(game, meta) {
  if (meta && typeof meta === 'object') {
    if (meta.isCharged) return true;
    if ((meta.chargeLevel ?? 0) >= 1) return true;
    if ((meta.attackLevel ?? 0) >= 1) return true;
    if ((meta.level ?? 0) >= 1) return true;
    if (meta.weapon === 'egg_launcher') return true;
    if (
      meta.kind === 'egg' ||
      meta.kind === 'mega_egg' ||
      meta.kind === 'egg_explosion' ||
      meta.source === 'egg' ||
      meta.source === 'mega_egg' ||
      meta.source === 'egg_launcher'
    ) {
      return true;
    }
    if (meta.crackArmor || meta.heavy) return true;
    if ((meta.isExplosive || meta.explosive) && meta.weapon !== 'fireball') return true;
  }
  // Defensive fallback for charged melee swings if attackLevel was kept on player
  const p = game && game.player;
  if (
    p &&
    p.attackTimer > 0 &&
    p.attackLevel >= 1 &&
    (!meta || (!meta.kind && meta.source !== 'spell' && meta.element !== 'arcane'))
  ) {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Phase 2 Transition & Death Trigger
// ---------------------------------------------------------------------------

function checkPhaseTransition(game, boss) {
  if (boss.phase >= boss.maxPhase || boss.state === 'dead') return false;
  const threshold = PHASE2_THRESHOLD[boss.id] ?? 0.5;
  if (boss.hp > boss.maxHp * threshold) return false;

  boss.phase = 2;
  boss.vx = 0;
  boss.vy = 0;
  boss.state = 'recover';
  boss.stateTimer = 0.7;
  boss.subTimer = 0;
  boss.attackKind = '';
  boss._chainLeft = 0;
  boss._rollBounces = 0;

  playSfx(game, 'bossRoar');
  addShake(game, 6.5);
  addHitstop(game, 0.08);

  const meta = BOSS_META[boss.id] || { color: '#ff7043' };
  spawnBurst(game, boss.x, boss.y, meta.color, 26, 130);
  spawnBurst(game, boss.x, boss.y, '#ffffff', 12, 85);

  const callouts = {
    chicken_king: ['ROYAL FURY!', 'Chicken King rallies his royal brood!'],
    elder_treant: ['GROVE AWAKENS!', 'Elder Treant channels the ancient forest!'],
    iron_beetle: ['OVERDRIVE SHELL!', 'Iron Beetle Lord enters high-speed overdrive!'],
    sea_serpent: ['ABYSSAL SURGE!', 'The Leviathan whips the tides into a maelstrom!'],
    cerberus: ['INFERNAL ENRAGE!', 'Infernal Cerberus roars in crimson fury!'],
    mana_beast: ['ASTRAL AWAKENING!', 'The Mana Beast unveils its true astral power!'],
  };
  const [floatLabel, toastMsg] = callouts[boss.id] || ['PHASE 2!', `${boss.name} powers up!`];
  spawnFloatText(game, boss.x, boss.y - boss.r - 12, floatLabel, meta.color, 1.3);
  addToast(game, toastMsg, meta.color);

  // Cerberus Phase 2 crimson burst ring
  if (boss.id === 'cerberus') {
    spawnBurst(game, boss.x, boss.y, '#ff2244', 24, 150);
  }
  return true;
}

function triggerBossDeath(game, boss) {
  if (!boss || boss.defeatTriggered) return;
  boss.defeatTriggered = true;
  boss.hp = 0;
  boss.state = 'dead';
  boss.vx = 0;
  boss.vy = 0;
  boss.stunTimer = 0;
  boss.armored = false;

  const meta = BOSS_META[boss.id] || { color: '#ffd700' };

  playSfx(game, 'bossRoar');
  playSfx(game, 'enemyDie');
  addShake(game, 9);
  addHitstop(game, 0.12);

  // Dramatic multi-ring defeat explosion
  spawnBurst(game, boss.x, boss.y, meta.color, 34, 150);
  spawnBurst(game, boss.x, boss.y, '#ffffff', 22, 110);
  spawnBurst(game, boss.x, boss.y, '#ffd700', 20, 90);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    spawnBurst(
      game,
      boss.x + Math.cos(a) * (boss.r * 0.8),
      boss.y + Math.sin(a) * (boss.r * 0.8),
      i % 2 === 0 ? '#ffe066' : meta.color,
      8,
      70
    );
  }

  // Burst Sea Serpent trailing segments dramatically too
  if (boss.id === 'sea_serpent' && Array.isArray(boss.segments)) {
    for (let i = 0; i < boss.segments.length; i++) {
      const seg = boss.segments[i];
      spawnBurst(game, seg.x, seg.y, i % 2 === 0 ? '#5ce1e6' : '#ffffff', 7, 75);
    }
  }

  spawnFloatText(game, boss.x, boss.y - boss.r - 10, `${boss.name} DEFEATED!`, '#ffd700', 1.3);

  // Clear boss-owned enemy projectiles and hazards so player isn't hit posthumously
  if (game && Array.isArray(game.projectiles)) {
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      if (game.projectiles[i] && game.projectiles[i].owner === 'enemy') {
        game.projectiles.splice(i, 1);
      }
    }
  }
  if (game && Array.isArray(game.hazards)) {
    for (let i = game.hazards.length - 1; i >= 0; i--) {
      if (game.hazards[i] && game.hazards[i]._bossOwned) {
        game.hazards.splice(i, 1);
      }
    }
  }

  // Cleanly dissolve any remaining boss-summoned minions
  if (game && Array.isArray(game.enemies)) {
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];
      if (e && e._bossMinion === boss.id) {
        spawnBurst(game, e.x, e.y, '#ffe066', 10, 65);
        game.enemies.splice(i, 1);
      }
    }
  }

  // Celebratory recovery drops (especially welcome in Boss Rush)
  if (game && typeof game.spawnPickup === 'function') {
    game.spawnPickup(boss.x - 14, boss.y, 'heart', 25);
    game.spawnPickup(boss.x + 14, boss.y, 'heart', 25);
    game.spawnPickup(boss.x, boss.y + 12, 'mana', 18);
  }

  if (game && typeof game.onBossDefeated === 'function') {
    game.onBossDefeated(boss.id);
  }
}

// ---------------------------------------------------------------------------
// Factory: createBoss
// ---------------------------------------------------------------------------

export function createBoss(bossId, x, y, arenaRect) {
  const meta = BOSS_META[bossId] || BOSS_META.chicken_king;
  const r = BOSS_RADIUS[bossId] || 18;
  const arena = arenaRect
    ? { x: arenaRect.x, y: arenaRect.y, w: arenaRect.w, h: arenaRect.h }
    : { x: x - 112, y: y - 80, w: 224, h: 160 };

  const segments = [];
  if (bossId === 'sea_serpent') {
    for (let i = 0; i < SERPENT_SEGMENT_COUNT; i++) {
      segments.push({
        x: x - (i + 1) * SERPENT_SEGMENT_SPACING,
        y: y + Math.sin(i * 0.5) * 3,
      });
    }
  }

  const boss = {
    id: bossId,
    name: meta.name,
    title: meta.title,
    x,
    y,
    vx: 0,
    vy: 0,
    r,
    hp: meta.maxHp,
    maxHp: meta.maxHp,
    phase: 1,
    maxPhase: 2,
    armored: bossId === 'iron_beetle',
    armorTimer: 0,
    state: 'intro',
    stateTimer: 0.9,
    attackIndex: 0,
    hurtTimer: 0,
    stunTimer: 0,
    arena,
    segments,
    facing: 1,
    animTimer: 0,
    xp: meta.xp,
    isBoss: true,

    // Internal AI coordination fields
    attackKind: '',
    subTimer: 0,
    targetX: x,
    targetY: y,
    aimAngle: 0,
    spiralAngle: 0,
    stance: bossId === 'mana_beast' ? 'terra' : '',
    summonCooldown: 2.0,
    _introRoared: false,
    _chainLeft: 0,
    _rollBounces: 0,
    _leapStartX: x,
    _leapStartY: y,
    _leapDuration: 0.5,
    _diveTargetX: x,
    _diveTargetY: y,
    _diveHazardSpawned: false,
    _beamSweepDir: 1,
    _beamStartAngle: 0,
    _auraTimer: 0,
    defeatTriggered: false,
  };

  clampToArena(boss, 6);
  return boss;
}

// ---------------------------------------------------------------------------
// Damage Handling: damageBoss
// ---------------------------------------------------------------------------

export function damageBoss(game, boss, amount, knockX = 0, knockY = 0, meta = {}) {
  if (!boss || boss.state === 'dead' || boss.defeatTriggered) return 0;
  if (boss.state === 'intro') return 0;

  // Sea Serpent is briefly untargetable while submerged in 'dive'
  if (boss.state === 'dive') {
    spawnBurst(game, boss.x, boss.y, '#5ce1e6', 5, 45);
    return 0;
  }

  const metaObj = typeof meta === 'boolean' ? { isCrit: meta } : (meta || {});
  const isCrit = !!metaObj.isCrit;
  let dmg = Math.max(1, Number(amount) || 1);

  // Iron Beetle armor counterplay
  if (boss.id === 'iron_beetle') {
    const cracks = isArmorCrackingHit(game, metaObj);
    if (boss.armored) {
      if (cracks) {
        dmg = Math.max(1, Math.round(dmg * 1.15));
        crackBeetleArmor(game, boss, false);
      } else {
        dmg = Math.max(1, Math.round(dmg * 0.35));
        playSfx(game, 'armorClank');
        spawnBurst(game, boss.x, boss.y, '#c0cbdc', 7, 70);
        spawnFloatText(game, boss.x, boss.y - boss.r - 12, 'ARMORED!', '#c0cbdc', 0.9);
      }
    } else if (boss.armorTimer > 0) {
      // Exposed cracked shell takes 150% damage for 7 seconds!
      dmg = Math.max(1, Math.round(dmg * 1.5));
    }
  }

  boss.hp = Math.max(0, boss.hp - dmg);
  boss.hurtTimer = 0.16;

  // Feedback: hitstop, shake, sparks, floating damage number
  const color =
    boss.id === 'iron_beetle' && boss.armored
      ? '#c0cbdc'
      : isCrit || (boss.id === 'iron_beetle' && !boss.armored && boss.armorTimer > 0)
      ? '#ffd700'
      : '#ffffff';

  spawnFloatText(
    game,
    boss.x + (Math.random() - 0.5) * 10,
    boss.y - boss.r - 2,
    `${dmg}${isCrit ? '!' : ''}`,
    color,
    isCrit ? 1.2 : 1.0
  );

  if (!(boss.id === 'iron_beetle' && boss.armored)) {
    playSfx(game, 'hit');
    spawnBurst(game, boss.x, boss.y, isCrit ? '#ffd700' : '#ffaa66', isCrit ? 10 : 6, 75);
  }

  addHitstop(game, isCrit ? 0.045 : 0.025);
  addShake(game, isCrit ? 3.5 : 1.8);

  // Light knockback resistance (never push during roll/dive/attack charge)
  if (boss.state !== 'roll' && boss.state !== 'attack') {
    boss.x += (knockX || 0) * 0.12;
    boss.y += (knockY || 0) * 0.12;
    if (boss.id === 'iron_beetle' && game.map) repelFromPillars(game.map, boss);
    clampToArena(boss, 4);
  }

  if (boss.hp <= 0) {
    triggerBossDeath(game, boss);
    return dmg;
  }

  checkPhaseTransition(game, boss);
  return dmg;
}

// ---------------------------------------------------------------------------
// Contact Damage Check
// ---------------------------------------------------------------------------

function checkBossContactDamage(game, boss) {
  const player = game && game.player;
  if (!player || player.hp <= 0) return;
  if (boss.state === 'intro' || boss.state === 'dead' || boss.state === 'dive') return;

  const baseDmg = CONTACT_DAMAGE[boss.id] || 12;
  let contactDmg = baseDmg;
  if (boss.state === 'roll') contactDmg = 18;
  else if (boss.id === 'chicken_king' && boss.state === 'attack' && boss.attackKind === 'charge') {
    contactDmg = 14;
  } else if (boss.id === 'cerberus' && boss.state === 'attack' && boss.attackKind === 'pounce') {
    contactDmg = 18;
  }

  // Head / main body collision
  const dx = player.x - boss.x;
  const dy = player.y - boss.y;
  const hitDist = boss.r + 5;
  if (dx * dx + dy * dy < hitDist * hitDist) {
    const d = hypot(dx, dy) || 1;
    const kx = (dx / d) * 140;
    const ky = (dy / d) * 140;
    if (typeof game.damagePlayer === 'function') {
      const elem =
        boss.id === 'cerberus'
          ? 'fire'
          : boss.id === 'sea_serpent'
          ? 'water'
          : boss.id === 'iron_beetle'
          ? 'earth'
          : undefined;
      game.damagePlayer(contactDmg, kx, ky, elem);
    }
    return;
  }

  // Sea Serpent trailing body segment collision (first 6 solid segments)
  if (boss.id === 'sea_serpent' && Array.isArray(boss.segments)) {
    const checkCount = Math.min(6, boss.segments.length);
    for (let i = 0; i < checkCount; i++) {
      const seg = boss.segments[i];
      const sdx = player.x - seg.x;
      const sdy = player.y - seg.y;
      const sr = Math.max(8, 13 - i * 0.8);
      if (sdx * sdx + sdy * sdy < sr * sr) {
        const d = hypot(sdx, sdy) || 1;
        if (typeof game.damagePlayer === 'function') {
          game.damagePlayer(10, (sdx / d) * 110, (sdy / d) * 110, 'water');
        }
        return;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Boss 1: CHICKEN KING — Sovereign of the Glade (220 HP)
// ---------------------------------------------------------------------------

function updateChickenKing(game, boss, dt, player) {
  const p2 = boss.phase >= 2;
  updateBouncingBossProjectiles(game, boss);
  if (boss.summonCooldown > 0) boss.summonCooldown -= dt;

  if (boss.state === 'idle') {
    // Playfully hop toward mid-range of player
    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = p2 ? 0.36 : 0.48;
      const ang = angleTo(boss.x, boss.y, player.x, player.y) + (Math.random() - 0.5) * 0.9;
      const hopSpeed = p2 ? 95 : 75;
      boss.vx = Math.cos(ang) * hopSpeed;
      boss.vy = Math.sin(ang) * hopSpeed;
      spawnBurst(game, boss.x, boss.y + 8, '#f4d06f', 4, 35);
    }
    boss.vx *= Math.max(0, 1 - dt * 3.5);
    boss.vy *= Math.max(0, 1 - dt * 3.5);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 6);

    if (boss.stateTimer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      // Phase 2: prioritize summoning mini_chicks if under cap and off cooldown
      if (p2 && boss.summonCooldown <= 0 && countBossMinions(game, 'mini_chick') < 2) {
        boss.attackKind = 'summon';
        boss.state = 'telegraph';
        boss.stateTimer = 0.55;
        playSfx(game, 'bossRoar');
        spawnFloatText(game, boss.x, boss.y - 24, 'COCK-A-DOODLE!', '#ffe066', 0.95);
        return;
      }

      const cycle = p2 ? ['triple_charge', 'feather_bounce', 'triple_charge', 'feather_fan'] : ['charge', 'feather_fan'];
      boss.attackKind = cycle[boss.attackIndex % cycle.length];
      boss.attackIndex++;

      boss.state = 'telegraph';
      boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      boss.subTimer = 0;
      if (boss.attackKind === 'charge') {
        boss.stateTimer = 0.65;
        boss._chainLeft = 0;
        playSfx(game, 'chargeTick');
      } else if (boss.attackKind === 'triple_charge') {
        boss.stateTimer = 0.48;
        boss._chainLeft = 2; // 3 total charges
        playSfx(game, 'chargeTick');
      } else {
        boss.stateTimer = 0.5;
        playSfx(game, 'chargeReady');
      }
    }
    return;
  }

  if (boss.state === 'telegraph') {
    boss.subTimer -= dt;
    if (boss.attackKind === 'charge' || boss.attackKind === 'triple_charge') {
      // Track player slightly during first half of telegraph, then lock
      if (boss.stateTimer > 0.2) {
        boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      }
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.1;
        drawTelegraphLine(game, boss.x, boss.y, boss.aimAngle, 120, '#ff4d4d', 7);
      }
    } else if (boss.attackKind === 'summon') {
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.14;
        drawTelegraphRing(game, boss.x, boss.y, 24, '#ffe066', 6);
      }
    } else {
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.12;
        drawTelegraphRing(game, boss.x, boss.y, 20, '#f4d06f', 8);
      }
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      if (boss.attackKind === 'charge' || boss.attackKind === 'triple_charge') {
        const speed = boss.attackKind === 'triple_charge' ? 235 : 210;
        boss.vx = Math.cos(boss.aimAngle) * speed;
        boss.vy = Math.sin(boss.aimAngle) * speed;
        boss.stateTimer = boss.attackKind === 'triple_charge' ? 0.42 : 0.55;
        playSfx(game, 'roll');
        spawnBurst(game, boss.x, boss.y, '#ff7744', 8, 70);
      } else if (boss.attackKind === 'summon') {
        const needed = Math.min(2, 2 - countBossMinions(game, 'mini_chick'));
        for (let i = 0; i < needed; i++) {
          spawnBossMinion(game, boss, 'mini_chick', 2, '#ffe066');
        }
        boss.summonCooldown = 9.0;
        boss.state = 'recover';
        boss.stateTimer = 0.7;
      } else if (boss.attackKind === 'feather_fan') {
        const base = angleTo(boss.x, boss.y, player.x, player.y);
        // 5-feather aimed fan + 6-feather radial ring
        for (let i = -2; i <= 2; i++) {
          const a = base + i * 0.24;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 122,
            vy: Math.sin(a) * 122,
            r: 5,
            dmg: 9,
            kind: 'feather',
            life: 2.3,
            color: '#f4d06f',
          });
        }
        for (let i = 0; i < 6; i++) {
          const a = base + (i / 6) * Math.PI * 2 + 0.3;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 95,
            vy: Math.sin(a) * 95,
            r: 5,
            dmg: 9,
            kind: 'feather',
            life: 2.4,
            color: '#fff0a8',
          });
        }
        playSfx(game, 'boomerang');
        spawnBurst(game, boss.x, boss.y, '#f4d06f', 12, 80);
        boss.state = 'recover';
        boss.stateTimer = p2 ? 0.65 : 0.85;
      } else if (boss.attackKind === 'feather_bounce') {
        // Phase 2 bouncing feather burst!
        const base = angleTo(boss.x, boss.y, player.x, player.y);
        const count = 8;
        for (let i = 0; i < count; i++) {
          const a = base + (i / count) * Math.PI * 2;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 126,
            vy: Math.sin(a) * 126,
            r: 5,
            dmg: 10,
            kind: 'feather',
            life: 3.1,
            color: '#ffd700',
            _bounceArena: 1,
          });
        }
        playSfx(game, 'boomerang');
        addShake(game, 2.5);
        spawnBurst(game, boss.x, boss.y, '#ffd700', 14, 90);
        boss.state = 'recover';
        boss.stateTimer = 0.75;
      }
    }
    return;
  }

  if (boss.state === 'attack') {
    // Pecking dash movement
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    const hit = clampToArena(boss, 6);

    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = 0.05;
      spawnParticle(game, {
        x: boss.x,
        y: boss.y + 4,
        vx: -boss.vx * 0.15,
        vy: -boss.vy * 0.15,
        life: 0.22,
        maxLife: 0.22,
        color: p2 ? '#ff6644' : '#f4d06f',
        size: 3,
        gravity: 0,
        glow: true,
      });
    }

    if (hit.hitX || hit.hitY || boss.stateTimer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      if (hit.hitX || hit.hitY) {
        addShake(game, 2.5);
        spawnBurst(game, boss.x, boss.y, '#f4d06f', 8, 60);
      }
      if (boss.attackKind === 'triple_charge' && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.state = 'telegraph';
        boss.stateTimer = 0.36;
        boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
        boss.subTimer = 0;
        playSfx(game, 'chargeTick');
      } else {
        boss.state = 'recover';
        boss.stateTimer = boss.attackKind === 'triple_charge' ? 1.05 : 0.85;
      }
    }
    return;
  }

  if (boss.state === 'recover') {
    boss.vx *= Math.max(0, 1 - dt * 8);
    boss.vy *= Math.max(0, 1 - dt * 8);
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = p2 ? 0.75 : 1.0;
      boss.subTimer = 0;
    }
  }
}

// ---------------------------------------------------------------------------
// Boss 2: ELDER TREANT — Heart of the Grove (300 HP)
// ---------------------------------------------------------------------------

function updateElderTreant(game, boss, dt, player) {
  const p2 = boss.phase >= 2;
  if (boss.summonCooldown > 0) boss.summonCooldown -= dt;

  const anchorX = boss.arena.x + boss.arena.w * 0.5;
  const anchorY = boss.arena.y + boss.arena.h * 0.36;

  if (boss.state === 'idle') {
    // Slow regal drift around grove center
    const tx = anchorX + Math.sin(boss.animTimer * 0.9) * (boss.arena.w * 0.22);
    const ty = anchorY + Math.cos(boss.animTimer * 0.7) * (boss.arena.h * 0.14);
    const dx = tx - boss.x;
    const dy = ty - boss.y;
    const d = hypot(dx, dy);
    if (d > 4) {
      const spd = p2 ? 42 : 30;
      boss.vx = (dx / d) * spd;
      boss.vy = (dy / d) * spd;
      boss.x += boss.vx * dt;
      boss.y += boss.vy * dt;
      clampToArena(boss, 8);
    }

    if (boss.stateTimer <= 0) {
      boss.vx = 0;
      boss.vy = 0;

      if (p2 && boss.summonCooldown <= 0 && countBossMinions(game, 'forest_wisp') < 2) {
        boss.attackKind = 'summon_wisp';
        boss.state = 'telegraph';
        boss.stateTimer = 0.55;
        boss.subTimer = 0;
        playSfx(game, 'heal');
        return;
      }

      const cycle = p2
        ? ['root_wave', 'double_spiral', 'root_wave', 'double_spiral']
        : ['root_spikes', 'acorn_spiral'];
      boss.attackKind = cycle[boss.attackIndex % cycle.length];
      boss.attackIndex++;
      boss.state = 'telegraph';
      boss.stateTimer = 0.55;
      boss.subTimer = 0;
      playSfx(game, 'chargeTick');
    }
    return;
  }

  if (boss.state === 'telegraph') {
    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = 0.12;
      const col = boss.attackKind.includes('root') ? '#8d5524' : '#63c74d';
      drawTelegraphRing(game, boss.x, boss.y, 26, col, 8);
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      boss.subTimer = 0;
      boss.spiralAngle = angleTo(boss.x, boss.y, player.x, player.y);

      if (boss.attackKind === 'summon_wisp') {
        spawnBossMinion(game, boss, 'forest_wisp', 2, '#7ef9a0');
        boss.summonCooldown = 10.5;
        boss.state = 'recover';
        boss.stateTimer = 0.7;
      } else if (boss.attackKind === 'root_spikes') {
        boss.stateTimer = 1.25;
        boss._chainLeft = 3;
        addShake(game, 3);
        playSfx(game, 'hit');
      } else if (boss.attackKind === 'root_wave') {
        boss.stateTimer = 1.05;
        boss._chainLeft = 2;
        addShake(game, 4);
        playSfx(game, 'bossRoar');
      } else if (boss.attackKind === 'acorn_spiral') {
        boss.stateTimer = 1.65;
      } else if (boss.attackKind === 'double_spiral') {
        boss.stateTimer = 1.85;
      }
    }
    return;
  }

  if (boss.state === 'attack') {
    boss.subTimer -= dt;

    if (boss.attackKind === 'root_spikes') {
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.38;
        const pt = clampPointToArena(boss.arena, player.x, player.y, 16);
        spawnHaz(game, {
          x: pt.x,
          y: pt.y,
          r: 18,
          kind: 'root_spike',
          warnTime: 0.75,
          activeTime: 0.45,
          dmg: 15,
        });
        spawnBurst(game, pt.x, pt.y, '#8d5524', 5, 35);
      }
    } else if (boss.attackKind === 'root_wave') {
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.5;
        const base = angleTo(boss.x, boss.y, player.x, player.y);
        // Wider 4-spike fan wave + 1 direct root under player
        for (let i = -2; i <= 2; i++) {
          const a = base + i * 0.38;
          const dist = 48 + (1 - boss._chainLeft) * 34;
          const pt = clampPointToArena(
            boss.arena,
            boss.x + Math.cos(a) * dist,
            boss.y + Math.sin(a) * dist,
            16
          );
          spawnHaz(game, {
            x: pt.x,
            y: pt.y,
            r: 18,
            kind: 'root_spike',
            warnTime: 0.78,
            activeTime: 0.45,
            dmg: 15,
          });
        }
        const underP = clampPointToArena(boss.arena, player.x, player.y, 16);
        spawnHaz(game, {
          x: underP.x,
          y: underP.y,
          r: 19,
          kind: 'root_spike',
          warnTime: 0.78,
          activeTime: 0.45,
          dmg: 15,
        });
        addShake(game, 3);
      }
    } else if (boss.attackKind === 'acorn_spiral') {
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.16;
        boss.spiralAngle += 0.52;
        spawnProj(game, {
          x: boss.x,
          y: boss.y,
          vx: Math.cos(boss.spiralAngle) * 100,
          vy: Math.sin(boss.spiralAngle) * 100,
          r: 5,
          dmg: 10,
          kind: 'acorn',
          life: 2.8,
          color: '#b87a3d',
        });
        playSfx(game, 'boomerang');
      }
    } else if (boss.attackKind === 'double_spiral') {
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.15;
        boss.spiralAngle += 0.46;
        for (let arm = 0; arm < 2; arm++) {
          const a = boss.spiralAngle + arm * Math.PI;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 108,
            vy: Math.sin(a) * 108,
            r: 5,
            dmg: 10,
            kind: 'acorn',
            life: 2.8,
            color: arm === 0 ? '#b87a3d' : '#63c74d',
          });
        }
        playSfx(game, 'boomerang');
      }
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = p2 ? 0.8 : 1.0;
    }
    return;
  }

  if (boss.state === 'recover') {
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = p2 ? 0.8 : 1.05;
    }
  }
}

// ---------------------------------------------------------------------------
// Boss 3: IRON BEETLE LORD — Guardian of Terra (340 HP)
// ---------------------------------------------------------------------------

function spawnBeetleRockRing(game, boss, count = 8, speed = 110) {
  const base = Math.random() * 0.4;
  for (let i = 0; i < count; i++) {
    const a = base + (i / count) * Math.PI * 2;
    spawnProj(game, {
      x: boss.x,
      y: boss.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 5,
      dmg: 12,
      kind: 'rock',
      life: 2.3,
      color: '#c9a66b',
    });
  }
}

function updateIronBeetle(game, boss, dt, player) {
  const p2 = boss.phase >= 2;

  // Armor recovery timer when shell is cracked (7s vulnerability window)
  if (!boss.armored && boss.armorTimer > 0) {
    boss.armorTimer -= dt;
    if (boss.armorTimer <= 0) {
      boss.armorTimer = 0;
      boss.armored = true;
      playSfx(game, 'armorClank');
      spawnBurst(game, boss.x, boss.y, '#d4a84f', 16, 85);
      spawnFloatText(game, boss.x, boss.y - boss.r - 10, 'ARMOR RESTORED!', '#d4a84f', 1.0);
    }
  }

  if (boss.state === 'idle') {
    // Lumber toward player while avoiding pillars
    const ang = angleTo(boss.x, boss.y, player.x, player.y);
    const spd = p2 ? 54 : 42;
    boss.vx = Math.cos(ang) * spd;
    boss.vy = Math.sin(ang) * spd;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    repelFromPillars(game.map, boss);
    clampToArena(boss, 6);

    if (boss.stateTimer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      const cycle = p2 ? ['roll', 'roll', 'rock_slam'] : ['roll', 'rock_slam'];
      boss.attackKind = cycle[boss.attackIndex % cycle.length];
      boss.attackIndex++;
      boss.state = 'telegraph';
      boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      boss.stateTimer = boss.attackKind === 'roll' ? (p2 ? 0.58 : 0.72) : 0.6;
      boss.subTimer = 0;
      playSfx(game, 'chargeTick');
    }
    return;
  }

  if (boss.state === 'telegraph') {
    boss.subTimer -= dt;
    if (boss.attackKind === 'roll') {
      if (boss.stateTimer > 0.22) {
        boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      }
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.09;
        drawTelegraphLine(game, boss.x, boss.y, boss.aimAngle, 140, '#ffd700', 8);
      }
    } else if (boss.subTimer <= 0) {
      boss.subTimer = 0.12;
      drawTelegraphRing(game, boss.x, boss.y, 24, '#d4a84f', 8);
    }

    if (boss.stateTimer <= 0) {
      if (boss.attackKind === 'roll') {
        const speed = p2 ? 238 : 195;
        boss.vx = Math.cos(boss.aimAngle) * speed;
        boss.vy = Math.sin(boss.aimAngle) * speed;
        boss.state = 'roll';
        boss.stateTimer = p2 ? 1.85 : 1.35;
        boss._rollBounces = p2 ? 3 : 1;
        boss.subTimer = 0;
        playSfx(game, 'roll');
        spawnBurst(game, boss.x, boss.y, '#d4a84f', 10, 80);
      } else {
        boss.state = 'attack';
        addShake(game, 4.5);
        playSfx(game, 'hit');
        spawnBeetleRockRing(game, boss, p2 ? 10 : 6, p2 ? 118 : 102);
        // Plus 2 aimed boulders
        const aim = angleTo(boss.x, boss.y, player.x, player.y);
        for (const off of [-0.22, 0.22]) {
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(aim + off) * 128,
            vy: Math.sin(aim + off) * 128,
            r: 6,
            dmg: 13,
            kind: 'rock',
            life: 2.3,
            color: '#e0b96b',
          });
        }
        spawnBurst(game, boss.x, boss.y, '#c9a66b', 14, 95);
        boss.state = 'recover';
        boss.stateTimer = p2 ? 0.75 : 0.95;
      }
    }
    return;
  }

  if (boss.state === 'roll') {
    const nextX = boss.x + boss.vx * dt;
    const nextY = boss.y + boss.vy * dt;

    // Check pillar collision FIRST -> cracks armor & stuns!
    if (checkPillarCrash(game.map, boss, nextX, nextY)) {
      // Bounce back slightly from the pillar
      const spd = hypot(boss.vx, boss.vy) || 1;
      boss.x -= (boss.vx / spd) * 10;
      boss.y -= (boss.vy / spd) * 10;
      clampToArena(boss, 6);
      crackBeetleArmor(game, boss, true);
      return;
    }

    boss.x = nextX;
    boss.y = nextY;
    const hit = clampToArena(boss, 6);

    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = 0.05;
      spawnParticle(game, {
        x: boss.x,
        y: boss.y + 6,
        vx: (Math.random() - 0.5) * 30,
        vy: -12,
        life: 0.24,
        maxLife: 0.24,
        color: boss.armored ? '#d4a84f' : '#ffe680',
        size: 3,
        gravity: 30,
        glow: false,
      });
    }

    if (hit.hitX || hit.hitY) {
      addShake(game, 4);
      playSfx(game, 'armorClank');
      spawnBurst(game, boss.x, boss.y, '#d4a84f', 12, 85);

      // Phase 2: shockwave rock ring on every wall bounce!
      if (p2) {
        spawnBeetleRockRing(game, boss, 8, 108);
      }

      if (boss._rollBounces > 0) {
        boss._rollBounces--;
        if (hit.hitX) boss.vx = -boss.vx;
        if (hit.hitY) boss.vy = -boss.vy;
        // Gently steer rebound partially toward player so player can bait into pillars
        const toP = angleTo(boss.x, boss.y, player.x, player.y);
        const cur = Math.atan2(boss.vy, boss.vx);
        const spd = hypot(boss.vx, boss.vy);
        let diff = toP - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const newAng = cur + clamp(diff, -0.55, 0.55);
        boss.vx = Math.cos(newAng) * spd;
        boss.vy = Math.sin(newAng) * spd;
      } else {
        boss.vx = 0;
        boss.vy = 0;
        boss.state = 'recover';
        boss.stateTimer = p2 ? 0.85 : 1.05;
        return;
      }
    }

    if (boss.stateTimer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      boss.state = 'recover';
      boss.stateTimer = p2 ? 0.8 : 1.0;
    }
    return;
  }

  if (boss.state === 'recover') {
    boss.vx *= Math.max(0, 1 - dt * 8);
    boss.vy *= Math.max(0, 1 - dt * 8);
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = p2 ? 0.75 : 1.05;
    }
  }
}

// ---------------------------------------------------------------------------
// Boss 4: ABYSSAL SEA SERPENT — Leviathan of Tides (420 HP)
// ---------------------------------------------------------------------------

function updateSeaSerpent(game, boss, dt, player) {
  const p2 = boss.phase >= 2;
  const a = boss.arena;
  const cx = a.x + a.w * 0.5;
  const cy = a.y + a.h * 0.5;

  if (boss.state === 'idle') {
    // Graceful figure-8 serpentine weave around the arena
    const freq = p2 ? 1.55 : 1.15;
    const t = boss.animTimer * freq;
    const rx = Math.max(36, a.w * 0.34);
    const ry = Math.max(28, a.h * 0.3);
    const tx = cx + Math.sin(t) * rx;
    const ty = cy + Math.sin(t * 2) * ry * 0.75;
    const dx = tx - boss.x;
    const dy = ty - boss.y;
    const d = hypot(dx, dy) || 1;
    const spd = p2 ? 112 : 84;
    boss.vx = (dx / d) * Math.min(spd, d * 5);
    boss.vy = (dy / d) * Math.min(spd, d * 5);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 8);

    if (boss.stateTimer <= 0) {
      const cycle = p2
        ? ['water_fan', 'twin_spiral', 'dive', 'twin_spiral']
        : ['water_fan', 'dive', 'water_fan'];
      boss.attackKind = cycle[boss.attackIndex % cycle.length];
      boss.attackIndex++;
      boss.state = 'telegraph';
      boss.stateTimer = 0.55;
      boss.subTimer = 0;
      boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      playSfx(game, boss.attackKind === 'dive' ? 'frost' : 'chargeTick');
    }
    return;
  }

  if (boss.state === 'telegraph') {
    boss.vx *= Math.max(0, 1 - dt * 5);
    boss.vy *= Math.max(0, 1 - dt * 5);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 8);

    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = 0.11;
      drawTelegraphRing(
        game,
        boss.x,
        boss.y,
        boss.attackKind === 'dive' ? 24 : 20,
        boss.attackKind === 'twin_spiral' ? '#a0f4ff' : '#38c8e8',
        8
      );
    }

    if (boss.stateTimer <= 0) {
      if (boss.attackKind === 'dive') {
        boss.state = 'dive';
        boss.stateTimer = p2 ? 1.15 : 1.3;
        boss._diveHazardSpawned = false;
        const dest = clampPointToArena(a, player.x, player.y, 26);
        boss._diveTargetX = dest.x;
        boss._diveTargetY = dest.y;
        playSfx(game, 'frost');
        spawnBurst(game, boss.x, boss.y, '#5ce1e6', 18, 95);
      } else if (boss.attackKind === 'water_fan') {
        boss.state = 'attack';
        boss.stateTimer = 1.15;
        boss._chainLeft = 2;
        boss.subTimer = 0;
      } else if (boss.attackKind === 'twin_spiral') {
        boss.state = 'attack';
        boss.stateTimer = 1.65;
        boss.spiralAngle = angleTo(boss.x, boss.y, player.x, player.y);
        boss.subTimer = 0;
      }
    }
    return;
  }

  if (boss.state === 'dive') {
    // Travel rapidly beneath water toward resurface point with ripple trail
    const dx = boss._diveTargetX - boss.x;
    const dy = boss._diveTargetY - boss.y;
    const d = hypot(dx, dy);
    if (d > 4) {
      const spd = p2 ? 185 : 145;
      boss.vx = (dx / d) * spd;
      boss.vy = (dy / d) * spd;
      boss.x += boss.vx * dt;
      boss.y += boss.vy * dt;
      clampToArena(boss, 14);
    } else {
      boss.vx = 0;
      boss.vy = 0;
    }

    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = 0.1;
      drawTelegraphRing(game, boss.x, boss.y, 16, '#5ce1e6', 6);
    }

    // Spawn clear resurface ripple hazard 0.7s before bursting up
    if (!boss._diveHazardSpawned && boss.stateTimer <= 0.7) {
      boss._diveHazardSpawned = true;
      const dest = clampPointToArena(a, boss._diveTargetX, boss._diveTargetY, 22);
      boss.x = dest.x;
      boss.y = dest.y;
      spawnHaz(game, {
        x: dest.x,
        y: dest.y,
        r: p2 ? 28 : 24,
        kind: 'water_jet',
        warnTime: 0.7,
        activeTime: 0.45,
        dmg: 14,
      });
    }

    if (boss.stateTimer <= 0) {
      // Dramatic resurface + radial splash wave!
      boss.state = 'recover';
      boss.stateTimer = p2 ? 0.8 : 0.95;
      boss.vx = 0;
      boss.vy = 0;
      playSfx(game, 'bossRoar');
      playSfx(game, 'frost');
      addShake(game, 5);
      spawnBurst(game, boss.x, boss.y, '#5ce1e6', 24, 130);
      spawnBurst(game, boss.x, boss.y, '#ffffff', 12, 90);

      const count = p2 ? 14 : 10;
      const base = angleTo(boss.x, boss.y, player.x, player.y);
      for (let i = 0; i < count; i++) {
        const ang = base + (i / count) * Math.PI * 2;
        spawnProj(game, {
          x: boss.x,
          y: boss.y,
          vx: Math.cos(ang) * (p2 ? 120 : 108),
          vy: Math.sin(ang) * (p2 ? 120 : 108),
          r: 5,
          dmg: 13,
          kind: 'water_jet',
          life: 2.4,
          color: '#5ce1e6',
        });
      }
    }
    return;
  }

  if (boss.state === 'attack') {
    // Gentle serpentine sway while firing
    const sway = Math.cos(boss.animTimer * (p2 ? 3.2 : 2.2)) * (p2 ? 48 : 34);
    const perp = boss.aimAngle + Math.PI * 0.5;
    boss.vx = Math.cos(perp) * sway;
    boss.vy = Math.sin(perp) * sway;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 10);

    boss.subTimer -= dt;
    if (boss.attackKind === 'water_fan') {
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.52;
        const base = angleTo(boss.x, boss.y, player.x, player.y);
        const half = p2 ? 3 : 2;
        for (let i = -half; i <= half; i++) {
          const ang = base + i * 0.22;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 132,
            vy: Math.sin(ang) * 132,
            r: 5,
            dmg: 13,
            kind: 'water_jet',
            life: 2.3,
            color: '#38c8e8',
          });
        }
        playSfx(game, 'frost');
        spawnBurst(game, boss.x, boss.y, '#5ce1e6', 8, 65);
      }
    } else if (boss.attackKind === 'twin_spiral') {
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.14;
        boss.spiralAngle += 0.44;
        // Counter-rotating hydro-frost twin spiral
        const a1 = boss.spiralAngle;
        const a2 = -boss.spiralAngle + Math.PI;
        spawnProj(game, {
          x: boss.x,
          y: boss.y,
          vx: Math.cos(a1) * 116,
          vy: Math.sin(a1) * 116,
          r: 5,
          dmg: 12,
          kind: 'water_jet',
          life: 2.6,
          color: '#38c8e8',
        });
        spawnProj(game, {
          x: boss.x,
          y: boss.y,
          vx: Math.cos(a2) * 110,
          vy: Math.sin(a2) * 110,
          r: 5,
          dmg: 12,
          kind: 'frost_shard',
          life: 2.6,
          color: '#b8f7ff',
        });
        playSfx(game, 'frost');
      }
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = p2 ? 0.65 : 0.85;
    }
    return;
  }

  if (boss.state === 'recover') {
    boss.vx *= Math.max(0, 1 - dt * 5);
    boss.vy *= Math.max(0, 1 - dt * 5);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 10);
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = p2 ? 1.25 : 1.7;
    }
  }
}

// ---------------------------------------------------------------------------
// Boss 5: INFERNAL CERBERUS — Hound of Embers (520 HP)
// ---------------------------------------------------------------------------

function updateCerberus(game, boss, dt, player) {
  const p2 = boss.phase >= 2;

  // Phase 2 crimson enrage aura particles
  if (p2) {
    boss._auraTimer -= dt;
    if (boss._auraTimer <= 0) {
      boss._auraTimer = 0.08;
      const a = Math.random() * Math.PI * 2;
      spawnParticle(game, {
        x: boss.x + Math.cos(a) * (boss.r + 3),
        y: boss.y + Math.sin(a) * (boss.r * 0.7),
        vx: Math.cos(a) * 18,
        vy: -28 - Math.random() * 18,
        life: 0.34,
        maxLife: 0.34,
        color: Math.random() < 0.5 ? '#ff2244' : '#ff9933',
        size: 3,
        gravity: 0,
        glow: true,
      });
    }
  }

  if (boss.state === 'idle') {
    // Stalks aggressively at medium distance
    const dx = player.x - boss.x;
    const dy = player.y - boss.y;
    const dist = hypot(dx, dy) || 1;
    const spd = p2 ? 78 : 58;
    if (dist > 62) {
      boss.vx = (dx / dist) * spd;
      boss.vy = (dy / dist) * spd;
    } else {
      // Strafe menacingly
      boss.vx = (-dy / dist) * spd * 0.7;
      boss.vy = (dx / dist) * spd * 0.7;
    }
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 8);

    if (boss.stateTimer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      const cycle = p2
        ? ['sync_barrage', 'double_leap', 'flame_ring', 'magma_puddles']
        : ['triple_breath', 'pounce', 'magma_puddles'];
      boss.attackKind = cycle[boss.attackIndex % cycle.length];
      boss.attackIndex++;
      boss.state = 'telegraph';
      boss.subTimer = 0;
      boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);

      if (boss.attackKind === 'pounce' || boss.attackKind === 'double_leap') {
        const dest = clampPointToArena(boss.arena, player.x, player.y, 20);
        boss.targetX = dest.x;
        boss.targetY = dest.y;
        boss._chainLeft = boss.attackKind === 'double_leap' ? 1 : 0;
        boss.stateTimer = boss.attackKind === 'double_leap' ? 0.5 : 0.65;
        playSfx(game, 'bossRoar');
      } else {
        boss.stateTimer = 0.58;
        playSfx(game, 'chargeTick');
      }
    }
    return;
  }

  if (boss.state === 'telegraph') {
    boss.subTimer -= dt;
    if (boss.attackKind === 'pounce' || boss.attackKind === 'double_leap') {
      if (boss.stateTimer > 0.22) {
        const dest = clampPointToArena(boss.arena, player.x, player.y, 20);
        boss.targetX = dest.x;
        boss.targetY = dest.y;
        boss.aimAngle = angleTo(boss.x, boss.y, dest.x, dest.y);
      }
      if (boss.subTimer <= 0) {
        boss.subTimer = 0.1;
        const dist = hypot(boss.targetX - boss.x, boss.targetY - boss.y);
        drawTelegraphLine(game, boss.x, boss.y, boss.aimAngle, Math.min(160, dist), '#ff4422', 7);
        drawTelegraphRing(game, boss.targetX, boss.targetY, 22, '#ff8833', 8);
      }
    } else if (boss.subTimer <= 0) {
      boss.subTimer = 0.11;
      drawTelegraphRing(game, boss.x, boss.y, 26, p2 ? '#ff2244' : '#ff6622', 8);
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      boss.subTimer = 0;

      if (boss.attackKind === 'triple_breath') {
        boss.stateTimer = 1.05;
        boss._chainLeft = 3; // 3 heads staggered
      } else if (boss.attackKind === 'sync_barrage') {
        boss.stateTimer = 0.9;
        boss._chainLeft = 2; // 2 synchronized 3-head barrages
      } else if (boss.attackKind === 'pounce' || boss.attackKind === 'double_leap') {
        boss._leapStartX = boss.x;
        boss._leapStartY = boss.y;
        boss._leapDuration = boss.attackKind === 'double_leap' ? 0.45 : 0.52;
        boss.stateTimer = boss._leapDuration;
        playSfx(game, 'roll');
        spawnBurst(game, boss.x, boss.y, '#ff5a2f', 12, 95);
      } else if (boss.attackKind === 'magma_puddles') {
        const count = p2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          let tx = player.x;
          let ty = player.y;
          if (i > 0) {
            const ang = (i / (count - 1)) * Math.PI * 2 + Math.random() * 0.5;
            tx = player.x + Math.cos(ang) * 44;
            ty = player.y + Math.sin(ang) * 38;
          }
          const pt = clampPointToArena(boss.arena, tx, ty, 18);
          spawnHaz(game, {
            x: pt.x,
            y: pt.y,
            r: 20,
            kind: 'fire_puddle',
            warnTime: 0.75,
            activeTime: 2.6,
            dmg: 12,
          });
        }
        playSfx(game, 'fireball');
        addShake(game, 3.5);
        spawnBurst(game, boss.x, boss.y, '#ff6a2b', 14, 90);
        boss.state = 'recover';
        boss.stateTimer = p2 ? 0.65 : 0.8;
      } else if (boss.attackKind === 'flame_ring') {
        boss.stateTimer = 1.45;
        boss._chainLeft = 3;
        boss.spiralAngle = angleTo(boss.x, boss.y, player.x, player.y);
      }
    }
    return;
  }

  if (boss.state === 'attack') {
    boss.subTimer -= dt;

    if (boss.attackKind === 'triple_breath') {
      // Staggered Left -> Center -> Right head cones
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        const headIdx = 3 - boss._chainLeft; // 0, 1, 2
        boss._chainLeft--;
        boss.subTimer = 0.32;
        const headOffset = (headIdx - 1) * 11;
        const base = angleTo(boss.x, boss.y, player.x, player.y) + (headIdx - 1) * 0.14;
        for (let k = -1; k <= 1; k++) {
          const ang = base + k * 0.19;
          spawnProj(game, {
            x: boss.x + headOffset,
            y: boss.y - 4,
            vx: Math.cos(ang) * 138,
            vy: Math.sin(ang) * 138,
            r: 5,
            dmg: 14,
            kind: 'fire_orb',
            life: 2.3,
            color: '#ff6622',
          });
        }
        playSfx(game, 'fireball');
      }
    } else if (boss.attackKind === 'sync_barrage') {
      // Phase 2 synchronized all-3-heads 9-orb barrage
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.42;
        const base = angleTo(boss.x, boss.y, player.x, player.y);
        for (let i = -4; i <= 4; i++) {
          const ang = base + i * 0.16;
          const spd = i % 2 === 0 ? 148 : 126;
          spawnProj(game, {
            x: boss.x + (i % 3) * 6,
            y: boss.y - 4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 5,
            dmg: 14,
            kind: 'fire_orb',
            life: 2.3,
            color: i % 2 === 0 ? '#ff2244' : '#ff8833',
          });
        }
        playSfx(game, 'fireball');
        addShake(game, 3);
      }
    } else if (boss.attackKind === 'pounce' || boss.attackKind === 'double_leap') {
      const progress = clamp(1 - boss.stateTimer / boss._leapDuration, 0, 1);
      boss.x = boss._leapStartX + (boss.targetX - boss._leapStartX) * progress;
      boss.y = boss._leapStartY + (boss.targetY - boss._leapStartY) * progress;
      clampToArena(boss, 8);

      if (boss.subTimer <= 0) {
        boss.subTimer = 0.05;
        spawnParticle(game, {
          x: boss.x,
          y: boss.y + 4,
          vx: (Math.random() - 0.5) * 20,
          vy: -14,
          life: 0.25,
          maxLife: 0.25,
          color: '#ff5522',
          size: 3,
          gravity: 0,
          glow: true,
        });
      }

      if (boss.stateTimer <= 0) {
        // Landing impact shockwave!
        playSfx(game, 'eggExplode');
        addShake(game, 6);
        spawnBurst(game, boss.x, boss.y, '#ff5a2f', 18, 120);
        spawnBurst(game, boss.x, boss.y, '#ffcc44', 10, 75);
        const ringCount = p2 ? 10 : 8;
        const off = Math.random() * 0.4;
        for (let i = 0; i < ringCount; i++) {
          const ang = off + (i / ringCount) * Math.PI * 2;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 116,
            vy: Math.sin(ang) * 116,
            r: 5,
            dmg: 14,
            kind: 'fire_orb',
            life: 2.0,
            color: '#ff7733',
          });
        }

        if (boss.attackKind === 'double_leap' && boss._chainLeft > 0) {
          boss._chainLeft--;
          boss.state = 'telegraph';
          boss.stateTimer = 0.44;
          const dest = clampPointToArena(boss.arena, player.x, player.y, 20);
          boss.targetX = dest.x;
          boss.targetY = dest.y;
          boss.aimAngle = angleTo(boss.x, boss.y, dest.x, dest.y);
          boss.subTimer = 0;
          playSfx(game, 'bossRoar');
          return;
        }
        boss.state = 'recover';
        boss.stateTimer = boss.attackKind === 'double_leap' ? 1.0 : 0.9;
        return;
      }
    } else if (boss.attackKind === 'flame_ring') {
      // Phase 2 rotating flame-ring wave
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.44;
        boss.spiralAngle += 0.28;
        const count = 12;
        for (let i = 0; i < count; i++) {
          const ang = boss.spiralAngle + (i / count) * Math.PI * 2;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 112,
            vy: Math.sin(ang) * 112,
            r: 5,
            dmg: 15,
            kind: 'fire_orb',
            life: 2.4,
            color: i % 2 === 0 ? '#ff2244' : '#ffaa33',
          });
        }
        playSfx(game, 'fireball');
        addShake(game, 3);
      }
    }

    if (boss.stateTimer <= 0 && boss.state === 'attack') {
      boss.state = 'recover';
      boss.stateTimer = p2 ? 0.75 : 0.85;
    }
    return;
  }

  if (boss.state === 'recover') {
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = p2 ? 0.65 : 0.95;
    }
  }
}

// ---------------------------------------------------------------------------
// Boss 6: ASTRAL MANA BEAST — True Sovereign of Mana (700 HP)
// ---------------------------------------------------------------------------

function spawnManaBeamLine(game, boss, angle, warnTime = 0.58) {
  const a = boss.arena;
  const maxDist = Math.max(a.w, a.h) * 0.9;
  const step = 20;
  for (let d = 24; d <= maxDist; d += step) {
    const px = boss.x + Math.cos(angle) * d;
    const py = boss.y + Math.sin(angle) * d;
    if (px < a.x + 8 || px > a.x + a.w - 8 || py < a.y + 8 || py > a.y + a.h - 8) break;
    spawnHaz(game, {
      x: px,
      y: py,
      r: 14,
      kind: 'beam',
      warnTime,
      activeTime: 0.45,
      dmg: 20,
    });
  }
}

function updateManaBeast(game, boss, dt, player) {
  const p2 = boss.phase >= 2;
  const a = boss.arena;
  const cx = a.x + a.w * 0.5;
  const cy = a.y + a.h * 0.42;

  // Radiant astral wing sparkles
  boss._auraTimer -= dt;
  if (boss._auraTimer <= 0) {
    boss._auraTimer = p2 ? 0.07 : 0.12;
    const stanceColors = {
      terra: '#d4a84f',
      aqua: '#5ce1e6',
      ember: '#ff6644',
      astral: '#c48bff',
    };
    const col = p2 && Math.random() < 0.45 ? '#7ef9ff' : stanceColors[boss.stance] || '#7ef9ff';
    spawnParticle(game, {
      x: boss.x + (Math.random() - 0.5) * 40,
      y: boss.y + (Math.random() - 0.5) * 22,
      vx: (Math.random() - 0.5) * 24,
      vy: -16 - Math.random() * 14,
      life: 0.35,
      maxLife: 0.35,
      color: col,
      size: 2,
      gravity: 0,
      glow: true,
    });
  }

  if (boss.state === 'idle') {
    // Swoop gracefully across the starry sanctum
    const freq = p2 ? 1.3 : 0.95;
    const t = boss.animTimer * freq;
    const tx = cx + Math.sin(t) * (a.w * 0.32);
    const ty = cy + Math.sin(t * 2) * (a.h * 0.18);
    const dx = tx - boss.x;
    const dy = ty - boss.y;
    const d = hypot(dx, dy) || 1;
    const spd = p2 ? 105 : 80;
    boss.vx = (dx / d) * Math.min(spd, d * 4);
    boss.vy = (dy / d) * Math.min(spd, d * 4);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    clampToArena(boss, 10);

    if (boss.stateTimer <= 0) {
      const cycle = p2
        ? ['mana_beam', 'terra_rings', 'astral_burst', 'aqua_spiral', 'mana_beam', 'ember_meteors']
        : ['terra_rings', 'aqua_spiral', 'ember_meteors'];
      boss.attackKind = cycle[boss.attackIndex % cycle.length];
      boss.attackIndex++;

      const prevStance = boss.stance;
      if (boss.attackKind === 'terra_rings') boss.stance = 'terra';
      else if (boss.attackKind === 'aqua_spiral') boss.stance = 'aqua';
      else if (boss.attackKind === 'ember_meteors') boss.stance = 'ember';
      else boss.stance = 'astral';

      if (boss.stance !== prevStance) {
        const labels = {
          terra: ['TERRA STANCE', '#d4a84f'],
          aqua: ['AQUA STANCE', '#5ce1e6'],
          ember: ['EMBER STANCE', '#ff6644'],
          astral: ['ASTRAL BEAM!', '#7ef9ff'],
        };
        const [txt, col] = labels[boss.stance] || ['MANA SURGE', '#7ef9ff'];
        spawnFloatText(game, boss.x, boss.y - boss.r - 12, txt, col, 1.05);
      }

      boss.state = 'telegraph';
      boss.subTimer = 0;
      boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      boss.stateTimer = boss.attackKind === 'mana_beam' ? 0.85 : 0.6;
      playSfx(game, boss.attackKind === 'mana_beam' ? 'chargeReady' : 'chargeTick');
    }
    return;
  }

  if (boss.state === 'telegraph') {
    // Drift gently toward upper-center when preparing Mana Beam
    if (boss.attackKind === 'mana_beam') {
      const dx = cx - boss.x;
      const dy = (a.y + a.h * 0.28) - boss.y;
      boss.x += dx * Math.min(1, dt * 3);
      boss.y += dy * Math.min(1, dt * 3);
      clampToArena(boss, 10);
      if (boss.stateTimer > 0.25) {
        boss.aimAngle = angleTo(boss.x, boss.y, player.x, player.y);
      }
    }

    boss.subTimer -= dt;
    if (boss.subTimer <= 0) {
      boss.subTimer = 0.1;
      if (boss.attackKind === 'mana_beam') {
        drawTelegraphLine(game, boss.x, boss.y, boss.aimAngle - 0.35, 165, '#7ef9ff', 8);
        drawTelegraphLine(game, boss.x, boss.y, boss.aimAngle + 0.35, 165, '#c48bff', 8);
      } else {
        const col =
          boss.stance === 'terra'
            ? '#d4a84f'
            : boss.stance === 'aqua'
            ? '#5ce1e6'
            : boss.stance === 'ember'
            ? '#ff6644'
            : '#c48bff';
        drawTelegraphRing(game, boss.x, boss.y, 28, col, 10);
      }
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      boss.subTimer = 0;
      boss.spiralAngle = angleTo(boss.x, boss.y, player.x, player.y);

      if (boss.attackKind === 'terra_rings') {
        boss.stateTimer = 1.15;
        boss._chainLeft = 2;
      } else if (boss.attackKind === 'aqua_spiral') {
        boss.stateTimer = 1.75;
      } else if (boss.attackKind === 'ember_meteors') {
        boss.stateTimer = 1.45;
        boss._chainLeft = p2 ? 4 : 3;
      } else if (boss.attackKind === 'mana_beam') {
        boss.stateTimer = 1.35;
        boss._chainLeft = 3; // 3 sweeping beam lines across an arc
        boss._beamSweepDir = Math.random() < 0.5 ? 1 : -1;
        boss._beamStartAngle = boss.aimAngle - boss._beamSweepDir * 0.42;
        playSfx(game, 'chargeRelease');
        addShake(game, 5);
      } else if (boss.attackKind === 'astral_burst') {
        boss.stateTimer = 1.35;
        boss._chainLeft = 3;
        playSfx(game, 'chargeRelease');
      }
    }
    return;
  }

  if (boss.state === 'attack') {
    boss.subTimer -= dt;

    if (boss.attackKind === 'terra_rings') {
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.52;
        const count = p2 ? 12 : 10;
        const off = (1 - boss._chainLeft) * 0.25;
        for (let i = 0; i < count; i++) {
          const ang = off + (i / count) * Math.PI * 2;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 114,
            vy: Math.sin(ang) * 114,
            r: 5,
            dmg: 15,
            kind: 'rock',
            life: 2.5,
            color: '#d4a84f',
          });
        }
        const pt = clampPointToArena(a, player.x, player.y, 18);
        spawnHaz(game, {
          x: pt.x,
          y: pt.y,
          r: 20,
          kind: 'root_spike',
          warnTime: 0.78,
          activeTime: 0.45,
          dmg: 16,
        });
        playSfx(game, 'hit');
        addShake(game, 3.5);
      }
    } else if (boss.attackKind === 'aqua_spiral') {
      // Swoop gently while spinning frost spirals
      boss.x += Math.cos(boss.animTimer * 2.1) * 38 * dt;
      clampToArena(boss, 10);
      if (boss.subTimer <= 0) {
        boss.subTimer = p2 ? 0.13 : 0.16;
        boss.spiralAngle += 0.42;
        for (let arm = 0; arm < 2; arm++) {
          const ang = boss.spiralAngle + arm * Math.PI;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 114,
            vy: Math.sin(ang) * 114,
            r: 5,
            dmg: 14,
            kind: arm === 0 ? 'frost_shard' : 'water_jet',
            life: 2.6,
            color: '#5ce1e6',
          });
        }
        playSfx(game, 'frost');
      }
    } else if (boss.attackKind === 'ember_meteors') {
      // Swoop across top while raining fire meteors
      boss.x += Math.sin(boss.animTimer * 2.6) * 58 * dt;
      clampToArena(boss, 10);
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.34;
        const pt = clampPointToArena(
          a,
          player.x + (Math.random() - 0.5) * 36,
          player.y + (Math.random() - 0.5) * 32,
          18
        );
        spawnHaz(game, {
          x: pt.x,
          y: pt.y,
          r: 20,
          kind: 'lava_geyser',
          warnTime: 0.78,
          activeTime: 0.5,
          dmg: 16,
        });
        // Aimed ember triple
        const aim = angleTo(boss.x, boss.y, player.x, player.y);
        for (let k = -1; k <= 1; k++) {
          const ang = aim + k * 0.24;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 130,
            vy: Math.sin(ang) * 130,
            r: 5,
            dmg: 14,
            kind: 'fire_orb',
            life: 2.3,
            color: '#ff6644',
          });
        }
        playSfx(game, 'fireball');
      }
    } else if (boss.attackKind === 'mana_beam') {
      // Phase 2 sweeping telegraphed Mana Beam + flanking astral stars
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        const stepIdx = 3 - boss._chainLeft; // 0, 1, 2
        boss._chainLeft--;
        boss.subTimer = 0.42;
        const beamAngle = boss._beamStartAngle + boss._beamSweepDir * stepIdx * 0.42;
        spawnManaBeamLine(game, boss, beamAngle, 0.58);
        playSfx(game, 'chargeRelease');
        addShake(game, 4);
        // Flanking astral mana_orbs (leaves clean gaps around the beam!)
        for (const side of [-0.75, 0.75]) {
          const ang = beamAngle + side;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 118,
            vy: Math.sin(ang) * 118,
            r: 5,
            dmg: 14,
            kind: 'mana_orb',
            life: 2.5,
            color: '#c48bff',
          });
        }
      }
    } else if (boss.attackKind === 'astral_burst') {
      // Phase 2 dense rhythmic astral orb petals with readable weave gaps
      if (boss.subTimer <= 0 && boss._chainLeft > 0) {
        boss._chainLeft--;
        boss.subTimer = 0.42;
        boss.spiralAngle += 0.26;
        const count = 12;
        for (let i = 0; i < count; i++) {
          const ang = boss.spiralAngle + (i / count) * Math.PI * 2;
          spawnProj(game, {
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 115,
            vy: Math.sin(ang) * 115,
            r: 5,
            dmg: 14,
            kind: 'mana_orb',
            life: 2.6,
            color: i % 2 === 0 ? '#7ef9ff' : '#e09eff',
          });
        }
        playSfx(game, 'chargeRelease');
        spawnBurst(game, boss.x, boss.y, '#7ef9ff', 12, 95);
      }
    }

    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.attackKind === 'mana_beam' ? 1.05 : p2 ? 0.75 : 0.9;
    }
    return;
  }

  if (boss.state === 'recover') {
    // Hover gently so player can land counterattacks
    boss.y += Math.sin(boss.animTimer * 4) * 10 * dt;
    clampToArena(boss, 10);
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = p2 ? 0.95 : 1.25;
    }
  }
}

// ---------------------------------------------------------------------------
// Main Update Loop: updateBoss
// ---------------------------------------------------------------------------

export function updateBoss(game, boss, dt) {
  if (!boss || !game) return;

  // Safety check in case HP reached 0 outside damageBoss
  if (boss.hp <= 0) {
    if (!boss.defeatTriggered) triggerBossDeath(game, boss);
    return;
  }
  if (boss.state === 'dead') return;

  boss.animTimer += dt;
  if (boss.hurtTimer > 0) boss.hurtTimer = Math.max(0, boss.hurtTimer - dt);

  const player = game.player;

  // Face toward player (or velocity during fast dashes/rolls)
  if (boss.state === 'roll' || (boss.state === 'attack' && Math.abs(boss.vx) > 40)) {
    boss.facing = boss.vx >= 0 ? 1 : -1;
  } else if (player) {
    boss.facing = player.x >= boss.x ? 1 : -1;
  }

  // Dramatic intro state (brief roar + entrance particles)
  if (boss.state === 'intro') {
    if (!boss._introRoared) {
      boss._introRoared = true;
      playSfx(game, 'bossRoar');
      addShake(game, 4.5);
      const meta = BOSS_META[boss.id] || { color: '#ffd700' };
      spawnBurst(game, boss.x, boss.y, meta.color, 20, 105);
    }
    boss.stateTimer -= dt;
    if (boss.id === 'sea_serpent') updateSerpentSegments(boss, dt);
    if (boss.stateTimer <= 0) {
      boss.state = 'idle';
      boss.stateTimer = 0.7;
      boss.subTimer = 0;
    }
    return;
  }

  // Stunned state (e.g. Iron Beetle armor cracked)
  if (boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    boss.vx *= Math.max(0, 1 - dt * 10);
    boss.vy *= Math.max(0, 1 - dt * 10);
    if (Math.random() < dt * 8) {
      const a = boss.animTimer * 6 + Math.random() * Math.PI * 2;
      spawnParticle(game, {
        x: boss.x + Math.cos(a) * 14,
        y: boss.y - boss.r - 2 + Math.sin(a) * 4,
        vx: 0,
        vy: -12,
        life: 0.25,
        maxLife: 0.25,
        color: '#ffd700',
        size: 2,
        gravity: 0,
        glow: true,
      });
    }
    // Still tick Iron Beetle's armor recovery timer cleanly
    if (boss.id === 'iron_beetle' && !boss.armored && boss.armorTimer > 0) {
      boss.armorTimer = Math.max(0, boss.armorTimer - dt);
    }
    if (boss.id === 'sea_serpent') updateSerpentSegments(boss, dt);
    clampToArena(boss, 6);
    return;
  }

  boss.stateTimer -= dt;

  if (player) {
    switch (boss.id) {
      case 'chicken_king':
        updateChickenKing(game, boss, dt, player);
        break;
      case 'elder_treant':
        updateElderTreant(game, boss, dt, player);
        break;
      case 'iron_beetle':
        updateIronBeetle(game, boss, dt, player);
        break;
      case 'sea_serpent':
        updateSeaSerpent(game, boss, dt, player);
        break;
      case 'cerberus':
        updateCerberus(game, boss, dt, player);
        break;
      case 'mana_beast':
        updateManaBeast(game, boss, dt, player);
        break;
      default:
        updateChickenKing(game, boss, dt, player);
        break;
    }
  }

  if (boss.id === 'sea_serpent') {
    updateSerpentSegments(boss, dt);
  }

  clampToArena(boss, 4);
  checkBossContactDamage(game, boss);
}
