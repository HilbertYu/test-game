// Mana Chronicle: Three Shrines — 16-bit SNES Secret of Mana Procedural Pixel-Art Renderer
// Owns all pre-baked offscreen pixel-art tiles, characters, enemies, bosses, props, projectiles, pickups, and icons.

const T = {
  GRASS: 0,
  GRASS_FLOWER: 1,
  GRASS_TALL: 2,
  PATH: 3,
  WATER: 4,
  BRIDGE: 5,
  TREE: 6,
  CLIFF: 7,
  HOUSE_WALL: 8,
  HOUSE_ROOF: 9,
  SPRING: 10,
  ALTAR: 11,
  STONE_FLOOR: 12,
  STONE_WALL: 13,
  CHASM: 14,
  LAVA: 15,
  GATE_CLOSED: 16,
  GATE_OPEN: 17,
  RUNE_FLOOR: 18,
  CRYSTAL_BRIDGE_OFF: 19,
  CRYSTAL_BRIDGE_ON: 20,
  PORTAL_EARTH: 21,
  PORTAL_WATER: 22,
  PORTAL_FIRE: 23,
  PORTAL_EXIT: 24,
  SIGN: 25,
  SAND: 26,
  PILLAR: 27,
  SANCTUM_FLOOR: 28,
  SANCTUM_VOID: 29,
};

const INK = '#181425';

const THEMES = {
  overworld: {
    floorA: '#7a8a78', floorB: '#6d7d6b', floorHi: '#98a894', floorLo: '#4a574b',
    wallTop: '#96a892', wallMid: '#6b7d6b', wallDark: '#445247', wallTrim: '#63c74d',
    accent: '#f4d06f', moss: '#3ca34b', pit: '#12181c', gem: '#5ce1e6',
  },
  earth: {
    floorA: '#9e7d52', floorB: '#8f6f46', floorHi: '#be9d6e', floorLo: '#63492c',
    wallTop: '#b59262', wallMid: '#82613b', wallDark: '#523a21', wallTrim: '#4bb54e',
    accent: '#f4d06f', moss: '#3ca34b', pit: '#1b140d', gem: '#7ce055',
  },
  water: {
    floorA: '#4c7ba6', floorB: '#426e96', floorHi: '#74a8d1', floorLo: '#29486b',
    wallTop: '#8cc0e6', wallMid: '#4c7ca8', wallDark: '#264566', wallTrim: '#85f4f8',
    accent: '#b8ffff', moss: '#28a8c4', pit: '#0e243d', gem: '#5ce1e6',
  },
  fire: {
    floorA: '#463447', floorB: '#3c2c3d', floorHi: '#624b63', floorLo: '#251a29',
    wallTop: '#634963', wallMid: '#3f2d42', wallDark: '#221726', wallTrim: '#f25427',
    accent: '#ff9c38', moss: '#bd2424', pit: '#170a0e', gem: '#ff6e30',
  },
  sanctum: {
    floorA: '#544282', floorB: '#483773', floorHi: '#7e69b5', floorLo: '#2f2252',
    wallTop: '#8b75c4', wallMid: '#56428a', wallDark: '#2c1f52', wallTrim: '#f4d06f',
    accent: '#8cf4ff', moss: '#f4d06f', pit: '#100a24', gem: '#8cf4ff',
  },
  rush: {
    floorA: '#c9a36b', floorB: '#ba945d', floorHi: '#e8c790', floorLo: '#856238',
    wallTop: '#e3be84', wallMid: '#ad834c', wallDark: '#6e4e29', wallTrim: '#d93838',
    accent: '#ffd84d', moss: '#d93838', pit: '#21160d', gem: '#ffd84d',
  },
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function px(ctx, x, y, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x | 0, y | 0, 1, 1);
}

function rect(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}

function drawGrid(ctx, rows, pal, ox = 0, oy = 0) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function bakeGrid(rows, pal, w, h) {
  const gw = w || (rows[0] ? rows[0].length : 16);
  const gh = h || rows.length;
  const { c, ctx } = makeCanvas(gw, gh);
  drawGrid(ctx, rows, pal, 0, 0);
  return c;
}

function bakeWhite(src) {
  const { c, ctx } = makeCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff9f0';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function drawCirclePx(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  const r2 = r * r;
  for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
    for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) {
      if (x * x + y * y <= r2) {
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  }
}

function drawEllipsePx(ctx, cx, cy, rx, ry, col) {
  ctx.fillStyle = col;
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.0) {
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  }
}

function drawShadow(ctx, x, y, rx, ry, alpha = 0.34) {
  ctx.save();
  ctx.fillStyle = `rgba(24, 20, 37, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Deterministic pseudo-random helper for organic tile details
function hash2(a, b) {
  let n = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// ============================================================================
// 1. TILE PRE-BAKING (16x16 Secret of Mana 2 SNES Auto-Tiled World & Temples)
// ============================================================================

// Painterly sunlit emerald meadow base — smooth, organic, zero noisy 1px static
function bakeGrassBase(ctx, variant) {
  rect(ctx, 0, 0, 16, 16, '#43b049');
  // Broad soft dappled meadow patches (2-5px painterly clusters)
  const shadePatches = [
    [[1, 1, 5, 3], [10, 8, 5, 4]],
    [[8, 1, 6, 3], [2, 10, 5, 4]],
    [[3, 4, 6, 3], [11, 11, 4, 4]],
    [[0, 7, 5, 4], [9, 2, 5, 3]],
    [[5, 0, 6, 3], [1, 11, 5, 3]],
    [[10, 4, 5, 4], [2, 2, 4, 3]],
    [[2, 8, 6, 4], [10, 1, 4, 3]],
    [[6, 10, 6, 4], [1, 2, 5, 3]],
  ][variant & 7];
  for (const [sx, sy, sw, sh] of shadePatches) {
    rect(ctx, sx, sy, sw, sh, '#3b9e44');
    rect(ctx, sx + 1, sy, Math.max(1, sw - 2), 1, '#3fa646');
  }

  const sunPatches = [
    [[7, 2, 5, 3], [2, 11, 4, 3]],
    [[1, 3, 4, 3], [10, 10, 4, 3]],
    [[9, 2, 5, 3], [1, 9, 5, 3]],
    [[6, 9, 5, 3], [2, 1, 4, 3]],
    [[11, 7, 4, 3], [2, 5, 4, 3]],
    [[4, 11, 5, 3], [8, 1, 4, 3]],
    [[9, 8, 5, 3], [1, 2, 4, 3]],
    [[3, 5, 5, 3], [11, 12, 4, 3]],
  ][variant & 7];
  for (const [sx, sy, sw, sh] of sunPatches) {
    rect(ctx, sx, sy, sw, sh, '#52bf50');
    px(ctx, sx + 1, sy, '#68d158');
  }

  // Soft curved grass blades & delicate clover rosettes
  const v = variant & 7;
  if (v === 0 || v === 4) {
    // Graceful clover rosette
    const cx = v === 0 ? 5 : 10, cy = v === 0 ? 6 : 9;
    px(ctx, cx, cy + 1, '#2b7a3c');
    px(ctx, cx - 1, cy, '#68d158');
    px(ctx, cx + 1, cy, '#68d158');
    px(ctx, cx, cy - 1, '#8ce660');
    px(ctx, cx, cy, '#3b9e44');
  }
  if (v === 1 || v === 5) {
    // Curved meadow tuft
    const bx = v === 1 ? 4 : 11, by = v === 1 ? 11 : 5;
    rect(ctx, bx, by, 2, 1, '#2b7a3c');
    px(ctx, bx - 1, by - 1, '#68d158');
    px(ctx, bx + 1, by - 1, '#68d158');
    px(ctx, bx, by - 2, '#99ec66');
  }
  if (v === 2 || v === 6) {
    // Soft miniature fern frond
    const fx = v === 2 ? 10 : 4, fy = v === 2 ? 5 : 10;
    px(ctx, fx, fy + 1, '#277038');
    px(ctx, fx + 1, fy, '#2d823f');
    px(ctx, fx - 1, fy, '#68d158');
    px(ctx, fx + 1, fy - 1, '#8ce660');
    px(ctx, fx + 2, fy - 1, '#68d158');
  }
  if (v === 3 || v === 7) {
    // Subtle sunlit grass pair
    const gx = v === 3 ? 6 : 9, gy = v === 3 ? 12 : 4;
    px(ctx, gx, gy, '#2b7a3c');
    px(ctx, gx, gy - 1, '#7de05a');
    px(ctx, gx + 1, gy - 1, '#a0ed68');
  }
}

function bakeGrassTile(variant) {
  const { c, ctx } = makeCanvas(16, 16);
  bakeGrassBase(ctx, variant);
  return c;
}

function bakeGrassFlowerTile(variant, frame) {
  const { c, ctx } = makeCanvas(16, 16);
  bakeGrassBase(ctx, variant);
  const sw = frame & 1;
  // Lush Secret of Mana wildflower bouquets (daisies, buttercups, coral blossoms, sky buds)
  const bouquets = [
    [
      { x: 4, y: 5, p: '#fffaf0', c: '#f5b031' },
      { x: 11, y: 4, p: '#ffe05c', c: '#e67e22' },
      { x: 8, y: 11, p: '#ff8ec4', c: '#fff8d6' },
      { x: 3, y: 12, p: '#fffaf0', c: '#f5b031' },
    ],
    [
      { x: 5, y: 4, p: '#ff8ec4', c: '#fff8d6' },
      { x: 12, y: 7, p: '#fffaf0', c: '#f5b031' },
      { x: 6, y: 11, p: '#9ee6ff', c: '#ffffff' },
      { x: 11, y: 13, p: '#ffe05c', c: '#e67e22' },
    ],
    [
      { x: 3, y: 6, p: '#ffe05c', c: '#e67e22' },
      { x: 9, y: 4, p: '#fffaf0', c: '#f5b031' },
      { x: 12, y: 11, p: '#ff8ec4', c: '#fff8d6' },
      { x: 5, y: 13, p: '#ffe05c', c: '#ffffff' },
    ],
    [
      { x: 4, y: 4, p: '#9ee6ff', c: '#ffffff' },
      { x: 11, y: 5, p: '#fffaf0', c: '#f5b031' },
      { x: 7, y: 9, p: '#ffe05c', c: '#e67e22' },
      { x: 12, y: 12, p: '#fffaf0', c: '#ff8ec4' },
    ],
  ][variant & 3];

  for (const f of bouquets) {
    const fx = Math.min(14, Math.max(1, f.x + sw));
    // Leafy stem base
    px(ctx, f.x, f.y + 2, '#246b38');
    px(ctx, f.x - 1, f.y + 1, '#318a43');
    px(ctx, f.x + 1, f.y + 1, '#68d158');
    // Blossom petals & bright center
    px(ctx, fx, f.y - 1, f.p);
    px(ctx, fx - 1, f.y, f.p);
    px(ctx, fx + 1, f.y, f.p);
    px(ctx, fx, f.y + 1, f.p);
    px(ctx, fx, f.y, f.c);
  }
  return c;
}

function bakeGrassTallTile(variant, frame) {
  const { c, ctx } = makeCanvas(16, 16);
  bakeGrassBase(ctx, variant + 2);
  const sw = frame & 1;
  const clusters = (variant & 1) === 0
    ? [[3, 6], [10, 5], [6, 11], [12, 13]]
    : [[4, 5], [11, 7], [3, 12], [9, 13]];
  for (const [bx, by] of clusters) {
    // Deep forest-teal shadow pocket under tuft
    rect(ctx, bx - 2, by, 5, 2, '#1d5c38');
    // Mid layered emerald blades
    px(ctx, bx - 1, by - 1, '#2f8a42');
    px(ctx, bx, by - 1, '#43b049');
    px(ctx, bx + 1, by - 1, '#2f8a42');
    px(ctx, bx + 2, by - 1, '#43b049');
    // Tall swaying sunlit tips
    px(ctx, bx - 1 + sw, by - 2, '#68d158');
    px(ctx, bx + sw, by - 3, '#9eef64');
    px(ctx, bx + 1 + sw, by - 2, '#7ee05a');
    px(ctx, bx + 2 + sw, by - 3, '#b8f573');
  }
  return c;
}

// Organic Auto-Tiled Warm Earthen / Village Cobble Path (16 grass-edge masks x 2 variants)
function bakePathTile(mask, variant) {
  // mask bits: 1=N grass, 2=E grass, 4=S grass, 8=W grass
  const { c, ctx } = makeCanvas(16, 16);
  // Smooth sun-baked golden-ochre earthen base
  rect(ctx, 0, 0, 16, 16, '#dfb982');

  if (mask === 0) {
    // Interior of village plaza / wide path: refined warm sandstone-cobble paving
    rect(ctx, 0, 0, 16, 16, '#e2be89');
    const slabs = variant === 0
      ? [[1, 1, 6, 6], [8, 1, 7, 6], [1, 8, 7, 7], [9, 8, 6, 7]]
      : [[1, 1, 8, 6], [10, 1, 5, 6], [1, 8, 5, 7], [7, 8, 8, 7]];
    for (const [sx, sy, sw, sh] of slabs) {
      rect(ctx, sx, sy, sw, sh, '#e8c998');
      rect(ctx, sx + 1, sy, sw - 2, 1, '#f3dcb2'); // soft sunlit top highlight
      rect(ctx, sx, sy + sh - 1, sw, 1, '#cca06a'); // soft warm seam
      rect(ctx, sx + sw - 1, sy, 1, sh, '#cca06a');
    }
    // Occasional tiny clover peek in plaza mortar
    if (variant === 1) {
      px(ctx, 8, 7, '#43b049');
      px(ctx, 9, 7, '#78de58');
    }
  } else {
    // Natural warm sunlit country road with gentle organic swells & smooth pebbles
    rect(ctx, 2, 2, 12, 12, '#e6c592');
    rect(ctx, 4, 4, 8, 7, '#ecd0a2');
    const pebbles = variant === 0
      ? [[4, 4, 3, 2], [10, 6, 2, 2], [5, 10, 3, 2]]
      : [[9, 3, 3, 2], [4, 7, 2, 2], [9, 10, 3, 2]];
    for (const [px0, py0, pw, ph] of pebbles) {
      rect(ctx, px0, py0 + 1, pw, ph, '#c49862');
      rect(ctx, px0, py0, pw, ph, '#eed6ab');
      px(ctx, px0, py0, '#f7e6c4');
    }
  }

  // Auto-tiled curved emerald grass edges overlapping the earthen road!
  const nG = (mask & 1) !== 0;
  const eG = (mask & 2) !== 0;
  const sG = (mask & 4) !== 0;
  const wG = (mask & 8) !== 0;

  if (nG) {
    rect(ctx, 0, 0, 16, 2, '#43b049');
    rect(ctx, 0, 2, 16, 1, '#318a43');
    rect(ctx, 0, 3, 16, 1, '#c49862'); // soft earth rim shadow
    // Organic tufted grass blades poking southward onto path
    for (const gx of [2, 6, 10, 13]) {
      px(ctx, gx, 2, '#68d158');
      px(ctx, gx + 1, 3, '#318a43');
    }
  }
  if (sG) {
    rect(ctx, 0, 14, 16, 2, '#43b049');
    rect(ctx, 0, 13, 16, 1, '#58c452');
    rect(ctx, 0, 12, 16, 1, '#c49862');
    for (const gx of [3, 7, 11, 14]) {
      px(ctx, gx, 13, '#88e35d');
      px(ctx, gx - 1, 12, '#43b049');
    }
  }
  if (wG) {
    rect(ctx, 0, 0, 2, 16, '#43b049');
    rect(ctx, 2, 0, 1, 16, '#318a43');
    rect(ctx, 3, 0, 1, 16, '#c49862');
    for (const gy of [2, 6, 10, 13]) {
      px(ctx, 2, gy, '#68d158');
      px(ctx, 3, gy + 1, '#318a43');
    }
  }
  if (eG) {
    rect(ctx, 14, 0, 2, 16, '#43b049');
    rect(ctx, 13, 0, 1, 16, '#318a43');
    rect(ctx, 12, 0, 1, 16, '#c49862');
    for (const gy of [3, 7, 11]) {
      px(ctx, 13, gy, '#68d158');
      px(ctx, 12, gy + 1, '#318a43');
    }
  }

  // Smooth rounded grass corners when two adjacent sides touch grass
  if (nG && wG) { rect(ctx, 0, 0, 5, 4, '#43b049'); rect(ctx, 0, 0, 4, 5, '#43b049'); px(ctx, 4, 4, '#318a43'); }
  if (nG && eG) { rect(ctx, 11, 0, 5, 4, '#43b049'); rect(ctx, 12, 0, 4, 5, '#43b049'); px(ctx, 11, 4, '#318a43'); }
  if (sG && wG) { rect(ctx, 0, 12, 5, 4, '#43b049'); rect(ctx, 0, 11, 4, 5, '#43b049'); px(ctx, 4, 11, '#58c452'); }
  if (sG && eG) { rect(ctx, 11, 12, 5, 4, '#43b049'); rect(ctx, 12, 11, 4, 5, '#43b049'); px(ctx, 11, 11, '#58c452'); }

  return c;
}

// Auto-tiled Golden Shore Sand (16 grass-edge masks x 2 variants)
function bakeSandTile(mask, variant) {
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, '#efd498');
  // Soft sunlit wind-swept sand swells (smooth, zero grainy static)
  rect(ctx, 2, 3, 7, 2, '#f7e5b6');
  rect(ctx, 3, 5, 6, 1, '#dec080');
  rect(ctx, 7, 10, 7, 2, '#f7e5b6');
  rect(ctx, 8, 12, 6, 1, '#dec080');

  if (variant === 1 && mask === 0) {
    // Tiny warm seashell & smooth river stone
    px(ctx, 11, 4, '#fff7ed');
    px(ctx, 12, 4, '#f59eb8');
    px(ctx, 11, 5, '#d68f7c');
    rect(ctx, 4, 11, 2, 1, '#c9a66b');
  }

  // Soft curved grass transitions wherever sand meets meadow grass
  const nG = (mask & 1) !== 0;
  const eG = (mask & 2) !== 0;
  const sG = (mask & 4) !== 0;
  const wG = (mask & 8) !== 0;
  if (nG) {
    rect(ctx, 0, 0, 16, 2, '#43b049');
    rect(ctx, 0, 2, 16, 1, '#58c452');
    for (const gx of [2, 7, 12]) px(ctx, gx, 3, '#3b9e44');
  }
  if (sG) {
    rect(ctx, 0, 14, 16, 2, '#43b049');
    rect(ctx, 0, 13, 16, 1, '#68d158');
    for (const gx of [3, 9, 13]) px(ctx, gx, 12, '#43b049');
  }
  if (wG) {
    rect(ctx, 0, 0, 2, 16, '#43b049');
    rect(ctx, 2, 0, 1, 16, '#58c452');
    for (const gy of [3, 8, 13]) px(ctx, 3, gy, '#3b9e44');
  }
  if (eG) {
    rect(ctx, 14, 0, 2, 16, '#43b049');
    rect(ctx, 13, 0, 1, 16, '#58c452');
    for (const gy of [2, 7, 12]) px(ctx, 12, gy, '#3b9e44');
  }
  if (nG && wG) { rect(ctx, 0, 0, 4, 4, '#43b049'); px(ctx, 4, 3, '#58c452'); }
  if (nG && eG) { rect(ctx, 12, 0, 4, 4, '#43b049'); px(ctx, 11, 3, '#58c452'); }
  if (sG && wG) { rect(ctx, 0, 12, 4, 4, '#43b049'); px(ctx, 4, 12, '#58c452'); }
  if (sG && eG) { rect(ctx, 12, 12, 4, 4, '#43b049'); px(ctx, 11, 12, '#58c452'); }
  return c;
}

// Sparkling Turquoise-to-Sapphire River Water (4 frames, variants: plain / pebbles / lilypad)
function bakeWaterTile(frame, style = 0, isDeep = false) {
  const { c, ctx } = makeCanvas(16, 16);
  const base = isDeep ? '#186490' : '#219ac0';
  const mid = isDeep ? '#2181b0' : '#32b6d6';
  const hi = isDeep ? '#5ce1e6' : '#85f5fa';
  const foam = '#f0ffff';
  rect(ctx, 0, 0, 16, 16, base);

  // Subtle submerged river pebbles (style 1)
  if (style === 1 && !isDeep) {
    drawEllipsePx(ctx, 5, 10, 2.2, 1.4, '#1b7fa6');
    drawEllipsePx(ctx, 12, 5, 1.8, 1.2, '#1b7fa6');
  }

  // Graceful horizontal-diagonal SNES sunlit wave ribbons
  const shift = frame * 4;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const wx = (x + shift + ((y >> 2) * 5)) & 15;
      if ((y === 2 || y === 3 || y === 10 || y === 11) && wx >= 1 && wx <= 6) px(ctx, x, y, mid);
      if ((y === 6 || y === 14) && wx >= 8 && wx <= 13) px(ctx, x, y, mid);
    }
  }
  // Sparkling sunlit crests & crisp foam glints
  const crests = [
    [(2 + shift) & 15, 2],
    [(10 + shift) & 15, 6],
    [(5 + shift) & 15, 10],
    [(13 + shift) & 15, 14],
  ];
  for (const [cx, cy] of crests) {
    px(ctx, cx, cy, hi);
    px(ctx, (cx + 1) & 15, cy, foam);
    px(ctx, (cx + 2) & 15, cy, hi);
  }

  // Occasional emerald lily pad with pink lotus blossom (style 2)
  if (style === 2 && !isDeep) {
    const bob = (frame === 1 || frame === 2) ? 1 : 0;
    drawEllipsePx(ctx, 8, 9 + bob, 4.5, 3.3, '#17546e'); // water shadow
    drawEllipsePx(ctx, 8, 8 + bob, 4.4, 3.2, '#2a8c44');
    drawEllipsePx(ctx, 7.5, 7.5 + bob, 3.2, 2.2, '#52c454');
    px(ctx, 11, 8 + bob, '#219ac0'); // classic lily pad notch
    px(ctx, 12, 8 + bob, '#219ac0');
    // Tiny pink lotus flower
    px(ctx, 7, 6 + bob, '#ff8cc6');
    px(ctx, 9, 6 + bob, '#ff8cc6');
    px(ctx, 8, 5 + bob, '#ffb8dc');
    px(ctx, 8, 6 + bob, '#fff39c');
  }
  return c;
}

// Pre-baked animated shoreline riverbank & white foam overlays for T.WATER
function bakeWaterEdgeOverlays() {
  const dirs = ['n', 's', 'e', 'w'];
  const out = {};
  for (const d of dirs) {
    out[d] = [0, 1, 2, 3].map(f => {
      const { c, ctx } = makeCanvas(16, 16);
      const wave = (f === 1 || f === 2) ? 1 : 0;
      if (d === 'n') {
        // Recessed earthen riverbank overhang + shadow + animated foam
        rect(ctx, 0, 0, 16, 2, '#997349');
        rect(ctx, 0, 0, 16, 1, '#c49d68');
        rect(ctx, 0, 2, 16, 1, '#634329');
        rect(ctx, 0, 3, 16, 2, 'rgba(18, 62, 92, 0.55)');
        for (let x = 0; x < 16; x++) {
          if (((x + f * 2) & 3) < 2) px(ctx, x, 4 + wave, '#d8ffff');
          else px(ctx, x, 4, '#6beaf2');
        }
      } else if (d === 's') {
        rect(ctx, 0, 14, 16, 2, '#d6b478');
        rect(ctx, 0, 13, 16, 1, '#6beaf2');
        for (let x = 0; x < 16; x++) {
          if (((x + f * 2) & 3) < 2) px(ctx, x, 13 - wave, '#ebffff');
        }
      } else if (d === 'w') {
        rect(ctx, 0, 0, 2, 16, '#d6b478');
        rect(ctx, 2, 0, 1, 16, '#8f6942');
        for (let y = 0; y < 16; y++) {
          if (((y + f * 2) & 3) < 2) px(ctx, 3 + wave, y, '#ebffff');
          else px(ctx, 3, y, '#6beaf2');
        }
      } else if (d === 'e') {
        rect(ctx, 14, 0, 2, 16, '#d6b478');
        rect(ctx, 13, 0, 1, 16, '#8f6942');
        for (let y = 0; y < 16; y++) {
          if (((y + f * 2) & 3) < 2) px(ctx, 12 - wave, y, '#ebffff');
          else px(ctx, 12, y, '#6beaf2');
        }
      }
      return c;
    });
  }
  return out;
}

// Auto-tiled Grand Wooden River Bridge (16 water-railing masks: 1=N water, 2=E water, 4=S water, 8=W water)
function bakeBridgeTile(mask) {
  const { c, ctx } = makeCanvas(16, 16);
  const nW = (mask & 1) !== 0;
  const eW = (mask & 2) !== 0;
  const sW = (mask & 4) !== 0;
  const wW = (mask & 8) !== 0;

  // Base cedar timber planking
  const isVertical = (eW || wW) && !nW && !sW;
  if (isVertical) {
    for (let y = 0; y < 16; y += 4) {
      rect(ctx, 0, y, 16, 3, '#c28048');
      rect(ctx, 0, y, 16, 1, '#dba067');
      rect(ctx, 0, y + 3, 16, 1, '#63381e');
      px(ctx, 2, y + 1, '#4a2915');
      px(ctx, 13, y + 1, '#4a2915');
    }
  } else {
    for (let x = 0; x < 16; x += 4) {
      rect(ctx, x, 0, 3, 16, '#c28048');
      rect(ctx, x, 0, 1, 16, '#dba067');
      rect(ctx, x + 3, 0, 1, 16, '#63381e');
      // Subtle woodgrain knot
      px(ctx, x + 1, 4 + (x & 4), '#a86a38');
      px(ctx, x + 1, 11 - (x & 4), '#a86a38');
      // Iron rivets
      px(ctx, x + 1, 2, '#472817');
      px(ctx, x + 1, 13, '#472817');
    }
  }

  // Sturdy carved guardrails & posts ONLY on edges bordering water!
  if (nW) {
    rect(ctx, 0, 0, 16, 1, '#219ac0');
    rect(ctx, 0, 1, 16, 2, '#e3aa6e');
    rect(ctx, 0, 1, 16, 1, '#f5cc90');
    rect(ctx, 0, 3, 16, 1, '#5c331b');
    // Sturdy railing posts
    rect(ctx, 1, 0, 3, 4, '#8c5129');
    rect(ctx, 1, 0, 2, 2, '#f5cc90');
    rect(ctx, 12, 0, 3, 4, '#8c5129');
    rect(ctx, 12, 0, 2, 2, '#f5cc90');
  }
  if (sW) {
    rect(ctx, 0, 11, 16, 2, '#c9884f');
    rect(ctx, 0, 11, 16, 1, '#ebb478');
    rect(ctx, 0, 13, 16, 1, '#522c17');
    rect(ctx, 0, 14, 16, 2, '#145a7d'); // dark water reflection shadow beneath bridge!
    rect(ctx, 1, 10, 3, 4, '#8c5129');
    rect(ctx, 1, 10, 2, 2, '#ebb478');
    rect(ctx, 12, 10, 3, 4, '#8c5129');
    rect(ctx, 12, 10, 2, 2, '#ebb478');
  }
  if (wW) {
    rect(ctx, 0, 0, 2, 16, '#e3aa6e');
    rect(ctx, 2, 0, 1, 16, '#5c331b');
  }
  if (eW) {
    rect(ctx, 14, 0, 2, 16, '#c9884f');
    rect(ctx, 13, 0, 1, 16, '#5c331b');
  }
  return c;
}

// Iconic Secret of Mana Lush Overlapping Woodland Canopy Tree (16 tree-neighbor masks x 2 variants)
function bakeTreeTile(mask, variant) {
  // mask bits: 1=N tree, 2=E tree, 4=S tree, 8=W tree
  const { c, ctx } = makeCanvas(16, 16);
  const nT = (mask & 1) !== 0;
  const eT = (mask & 2) !== 0;
  const sT = (mask & 4) !== 0;
  const wT = (mask & 8) !== 0;

  if (mask === 15) {
    // Deep forest interior canopy: continuous billowing emerald-lime foliage puffs!
    rect(ctx, 0, 0, 16, 16, '#1f6139');
    const puffs = variant === 0
      ? [[4, 5, 5.2], [12, 6, 5.0], [8, 12, 5.5], [1, 13, 4.2], [15, 13, 4.2], [8, 1, 4.8]]
      : [[3, 6, 5.0], [11, 4, 5.2], [7, 11, 5.2], [14, 12, 4.8], [1, 1, 4.2], [14, 1, 4.2]];
    for (const [cx, cy, r] of puffs) {
      drawCirclePx(ctx, cx, cy + 1, r, '#164530');
      drawCirclePx(ctx, cx, cy, r - 0.5, '#2d8a46');
      drawCirclePx(ctx, cx - 1, cy - 1, r * 0.72, '#4eb849');
      drawCirclePx(ctx, cx - 1.5, cy - 2, r * 0.44, '#92e354');
      px(ctx, Math.round(cx - 2), Math.round(cy - 2.5), '#d8f77e');
    }
    return c;
  }

  // Meadow grass base for edge/standalone trees
  bakeGrassBase(ctx, variant);

  // Southern edge or standalone tree shows cast shadow & sturdy oak trunk below canopy
  if (!sT) {
    drawEllipsePx(ctx, 8, 14.5, 6.8, 2.2, 'rgba(20, 48, 34, 0.55)');
    // Warm gnarled oak trunk with roots
    rect(ctx, 5, 10, 6, 5, '#472515');
    rect(ctx, 6, 10, 4, 4, '#7a4526');
    rect(ctx, 6, 10, 2, 4, '#a6653a');
    px(ctx, 4, 14, '#5c321c');
    px(ctx, 11, 14, '#5c321c');
  }

  // Build organic overlapping foliage lobes that connect seamlessly to adjacent trees
  const lobes = [];
  if (nT) { lobes.push([4, 0, 5.5], [12, 0, 5.5], [8, 2, 6.2]); }
  if (sT) { lobes.push([4, 15, 5.5], [12, 15, 5.5], [8, 13, 6.2]); }
  if (wT) { lobes.push([0, 5, 5.5], [0, 11, 5.2]); }
  if (eT) { lobes.push([15, 5, 5.5], [15, 11, 5.2]); }

  // Core rounded canopy crown (fuller & lusher!)
  const cyMain = sT ? 8 : 6.4;
  lobes.push(
    [8, cyMain, 6.8],
    [3.8, cyMain + 1.4, 4.6],
    [12.2, cyMain + 1.4, 4.6],
    [8, cyMain - 2.2, 5.2]
  );

  // Pass 1: Crisp dark forest-ink outer silhouette
  for (const [lx, ly, lr] of lobes) drawCirclePx(ctx, lx, ly + 0.5, lr + 0.8, '#17382b');
  // Pass 2: Deep forest-teal shaded canopy underside
  for (const [lx, ly, lr] of lobes) drawCirclePx(ctx, lx, ly + 0.6, lr, '#164530');
  // Pass 3: Rich Secret of Mana emerald mid-canopy
  for (const [lx, ly, lr] of lobes) drawCirclePx(ctx, lx - 0.3, ly - 0.4, lr * 0.86, '#2d8a46');
  // Pass 4: Vibrant sunlit upper-left emerald puffs
  for (const [lx, ly, lr] of lobes) drawCirclePx(ctx, lx - 0.8, ly - 1.3, lr * 0.64, '#52bf4d');
  // Pass 5: Sunlit golden-lime crown highlights
  drawCirclePx(ctx, 6.2, cyMain - 2.4, 2.8, '#95e653');
  drawCirclePx(ctx, 10.6, cyMain - 1.4, 2.0, '#85de50');
  if (variant === 0) {
    px(ctx, 5, Math.max(1, Math.round(cyMain - 4)), '#dcf781');
    px(ctx, 6, Math.max(1, Math.round(cyMain - 3)), '#dcf781');
    px(ctx, 10, Math.max(1, Math.round(cyMain - 2)), '#c7f272');
  } else {
    px(ctx, 6, Math.max(1, Math.round(cyMain - 4)), '#dcf781');
    px(ctx, 7, Math.max(1, Math.round(cyMain - 3)), '#c7f272');
    px(ctx, 4, Math.max(1, Math.round(cyMain - 1)), '#b5ef68');
  }
  return c;
}

// Multi-tiered Auto-Tiled Highland Rocky Cliff (with grassy top overhang)
function bakeCliffTile(hasN, hasW, hasE) {
  const { c, ctx } = makeCanvas(16, 16);
  // Warm highland rock face
  rect(ctx, 0, 0, 16, 16, '#7a5c46');

  // Terraced craggy rock facets
  rect(ctx, 0, 3, 7, 11, '#967458');
  rect(ctx, 8, 4, 8, 10, '#87674d');
  rect(ctx, 1, 4, 5, 3, '#b59272');
  rect(ctx, 9, 5, 6, 3, '#a68365');
  // Craggy horizontal strata & fissure crevices
  rect(ctx, 7, 3, 1, 12, '#4a3528');
  rect(ctx, 0, 9, 7, 1, '#594030');
  rect(ctx, 8, 11, 8, 1, '#594030');
  rect(ctx, 2, 10, 4, 2, '#a88768');
  rect(ctx, 10, 12, 4, 2, '#9c7b5e');

  // Exposed left/right vertical cliff borders
  if (!hasW) {
    rect(ctx, 0, 0, 1, 16, INK);
    rect(ctx, 1, 3, 1, 12, '#594030');
  }
  if (!hasE) {
    rect(ctx, 15, 0, 1, 16, INK);
    rect(ctx, 14, 3, 1, 12, '#594030');
  }

  // Lush overhanging Secret of Mana grass cap when north is not cliff!
  if (!hasN) {
    rect(ctx, 0, 0, 16, 3, '#43b049');
    rect(ctx, 0, 0, 16, 1, '#7de05a');
    rect(ctx, 0, 3, 16, 1, '#246b38');
    // Overhanging grass tufts draping over cliff lip
    for (const gx of [1, 5, 9, 13]) {
      rect(ctx, gx, 3, 2, 1, '#318a43');
      px(ctx, gx, 4, '#246b38');
    }
    rect(ctx, 0, 4, 16, 1, 'rgba(24, 20, 37, 0.35)');
  }

  // Shadowed cliff foot
  rect(ctx, 0, 14, 16, 1, '#4a3528');
  rect(ctx, 0, 15, 16, 1, INK);
  return c;
}

// ============================================================================
// TRUE SECRET OF MANA VILLAGE COTTAGE TILESET (4-wide x 3-tall)
// ============================================================================
function bakeHouseSet() {
  const roofTop = [];
  const roofBot = [];
  const wall = [];

  // Helper to draw scalloped terracotta/warm-cedar shingles cleanly
  const drawShingles = (ctx, yStart, rows, leftTrim, rightTrim) => {
    for (let r = 0; r < rows; r++) {
      const y = yStart + r * 4;
      const off = (r & 1) * 2;
      for (let x = -2; x < 16; x += 4) {
        const sx = x + off;
        rect(ctx, sx, y, 4, 3, '#d95d36');
        rect(ctx, sx, y, 3, 1, '#f0894f');
        px(ctx, sx + 1, y, '#fab873');
        rect(ctx, sx + 3, y, 1, 3, '#9c3224');
      }
      rect(ctx, 0, y + 3, 16, 1, '#75211c');
      // Scalloped lower notches
      for (let x = off; x < 16; x += 4) px(ctx, x, y + 2, '#9c3224');
    }
    if (leftTrim) {
      rect(ctx, 0, yStart, 2, rows * 4, '#6e3d21');
      rect(ctx, 1, yStart, 1, rows * 4, '#e6cfa3');
      rect(ctx, 0, yStart, 1, rows * 4, INK);
    }
    if (rightTrim) {
      rect(ctx, 14, yStart, 2, rows * 4, '#6e3d21');
      rect(ctx, 14, yStart, 1, rows * 4, '#b8834d');
      rect(ctx, 15, yStart, 1, rows * 4, INK);
    }
  };

  for (let col = 0; col < 4; col++) {
    // --- ROOF TOP ROW (ridge beam + terracotta shingles + chimney on col 3) ---
    {
      const { c, ctx } = makeCanvas(16, 16);
      bakeGrassBase(ctx, col); // meadow peeks gently above roof ridge
      // Golden oak sunlit ridge beam
      rect(ctx, col === 0 ? 1 : 0, 1, col === 0 || col === 3 ? 15 : 16, 3, '#703e22');
      rect(ctx, col === 0 ? 2 : 0, 2, col === 0 || col === 3 ? 13 : 16, 1, '#f5d272');
      rect(ctx, col === 0 ? 2 : 0, 3, col === 0 || col === 3 ? 13 : 16, 1, '#c98842');
      drawShingles(ctx, 4, 3, col === 0, col === 3);

      // Cute stone & brick cottage chimney on top-right roof tile (col 3)!
      if (col === 3) {
        rect(ctx, 6, 0, 7, 8, INK);
        rect(ctx, 7, 1, 5, 6, '#9c6052');
        rect(ctx, 7, 1, 2, 6, '#bf7d6b');
        // Chimney bricks & cap
        rect(ctx, 6, 0, 7, 2, '#d4c4b0');
        rect(ctx, 7, 0, 5, 1, '#3b2b33'); // dark chimney flue
        px(ctx, 9, 3, '#6e3f38');
        px(ctx, 8, 5, '#6e3f38');
        px(ctx, 11, 5, '#6e3f38');
      }
      roofTop.push(c);
    }

    // --- ROOF BOTTOM ROW (lower shingles + dormer window on col 1 + overhanging eaves) ---
    {
      const { c, ctx } = makeCanvas(16, 16);
      drawShingles(ctx, 0, 3, col === 0, col === 3);

      // Adorable peaked wooden dormer window on col 1
      if (col === 1) {
        rect(ctx, 4, 1, 8, 9, INK);
        rect(ctx, 5, 2, 6, 7, '#f2dfc2');
        // Mini gable roof
        rect(ctx, 3, 2, 10, 2, '#a33726');
        rect(ctx, 5, 0, 6, 2, '#e87c45');
        // Glowing amber dormer pane
        rect(ctx, 6, 4, 4, 4, '#ffd866');
        px(ctx, 6, 4, '#fff8c7');
        rect(ctx, 7, 4, 1, 4, '#6e3e22');
        rect(ctx, 6, 6, 4, 1, '#6e3e22');
      }

      // Overhanging dark-oak eaves + cream scalloped trim
      rect(ctx, 0, 12, 16, 2, '#6e3d21');
      rect(ctx, 0, 12, 16, 1, '#b87d48');
      for (let x = 1; x < 16; x += 3) px(ctx, x, 13, '#f5e6cc');
      rect(ctx, 0, 14, 16, 2, '#3b2116');
      rect(ctx, 0, 15, 16, 1, INK);
      roofBot.push(c);
    }

    // --- COTTAGE WALL ROW (plaster stucco, oak beams, arched door, shuttered flowerbox windows) ---
    {
      const { c, ctx } = makeCanvas(16, 16);
      // Warm cream plaster stucco
      rect(ctx, 0, 0, 16, 14, '#f5e6cc');
      rect(ctx, 0, 0, 16, 2, '#ccb08a'); // soft under-eave cast shadow
      // Half-timber oak framing
      rect(ctx, 0, 0, 2, 13, '#6e3d21');
      rect(ctx, 1, 0, 1, 13, '#945732');
      if (col === 3) {
        rect(ctx, 14, 0, 2, 13, '#6e3d21');
        rect(ctx, 15, 0, 1, 13, INK);
      }
      if (col === 0) rect(ctx, 0, 0, 1, 14, INK);
      // Horizontal oak wainscot beam
      rect(ctx, 0, 11, 16, 2, '#6e3d21');
      // Mossy cobblestone cottage foundation
      rect(ctx, 0, 13, 16, 3, '#7b808a');
      rect(ctx, 1, 13, 4, 2, '#a3a8b3');
      rect(ctx, 6, 13, 4, 2, '#969ca6');
      rect(ctx, 11, 13, 4, 2, '#a3a8b3');
      px(ctx, 2, 14, '#43b049'); // tiny foundation moss
      rect(ctx, 0, 15, 16, 1, INK);

      if (col === 1) {
        // Charming Arched Oak Front Door + Glowing Brass Wall Lantern + Stone Step!
        rect(ctx, 3, 2, 10, 13, INK);
        rect(ctx, 4, 3, 8, 11, '#854b28');
        rect(ctx, 5, 2, 6, 1, '#854b28'); // arched top
        rect(ctx, 5, 3, 2, 10, '#a8653b'); // warm wood plank highlight
        rect(ctx, 9, 3, 2, 10, '#995932');
        rect(ctx, 7, 3, 1, 10, '#592f19'); // center door seam
        // Wrought-iron hinge straps & gleaming gold doorknob
        rect(ctx, 4, 5, 3, 1, '#3b3d4a');
        rect(ctx, 4, 10, 3, 1, '#3b3d4a');
        rect(ctx, 10, 8, 2, 2, '#ffd84d');
        px(ctx, 10, 8, '#ffffff');
        // Warm stone welcome step
        rect(ctx, 3, 14, 10, 2, '#d4d9e0');
        rect(ctx, 4, 14, 8, 1, '#f2f6fa');
        // Cozy glowing wall lantern beside door
        rect(ctx, 13, 4, 2, 3, '#ffd84d');
        px(ctx, 13, 5, '#ffffff');
      } else {
        // Glowing Paned Cottage Window + Teal-Emerald Shutters + Colorful Flower Box!
        // Wooden shutters (cols 0 & 3)
        if (col === 0 || col === 3) {
          rect(ctx, 2, 3, 2, 7, '#226b57');
          rect(ctx, 2, 3, 1, 7, '#3ca181');
          rect(ctx, 12, 3, 2, 7, '#226b57');
          rect(ctx, 13, 3, 1, 7, '#1a4f42');
        } else {
          // Trailing emerald ivy vine on col 2
          px(ctx, 3, 2, '#2c7d3c'); px(ctx, 2, 3, '#52bf50'); px(ctx, 3, 4, '#2c7d3c');
          px(ctx, 13, 3, '#2c7d3c'); px(ctx, 14, 4, '#68d158');
        }
        // Window frame & warm candlelit panes
        rect(ctx, 4, 2, 8, 8, '#542d18');
        rect(ctx, 5, 3, 6, 6, '#f5ba42');
        rect(ctx, 5, 3, 2, 2, '#fff8c4');
        rect(ctx, 9, 3, 2, 2, '#ffe484');
        rect(ctx, 5, 7, 2, 2, '#ffe484');
        rect(ctx, 7, 3, 2, 6, '#6e3d21');
        rect(ctx, 5, 5, 6, 2, '#6e3d21');
        // Wooden flower box overflowing with colorful village blooms!
        rect(ctx, 3, 9, 10, 3, '#6e3d21');
        rect(ctx, 4, 10, 8, 1, '#a8653b');
        // Lush greenery + red, gold, pink blossoms
        rect(ctx, 4, 8, 8, 2, '#3ca34b');
        px(ctx, 5, 8, '#ff5964');
        px(ctx, 7, 8, '#ffd84d');
        px(ctx, 9, 8, '#ff8cc6');
        px(ctx, 11, 8, '#fffaf0');
      }
      wall.push(c);
    }
  }

  return { roofTop, roofBot, wall };
}

// ============================================================================
// UNIFIED SACRED 2x2 MANA SPRING (32x32 x 4 frames) + 16x16 Solo Fallback
// ============================================================================
function bakeUnifiedSpring32(frame) {
  const { c, ctx } = makeCanvas(32, 32);
  // Meadow plaza cobbles peek gracefully in the 4 outer corners
  for (let qy = 0; qy < 2; qy++) {
    for (let qx = 0; qx < 2; qx++) {
      ctx.drawImage(bakePathTile(0, (qx + qy) & 1), qx * 16, qy * 16);
    }
  }
  const cx = 16, cy = 16;
  // Soft drop shadow beneath marble fountain rim
  drawEllipsePx(ctx, cx, cy + 1.5, 15.2, 14.5, 'rgba(24, 20, 37, 0.42)');
  // Outer carved white-marble circular basin rim
  drawCirclePx(ctx, cx, cy, 14.8, INK);
  drawCirclePx(ctx, cx, cy, 13.8, '#9eb0c2');
  drawCirclePx(ctx, cx - 0.8, cy - 0.8, 13.0, '#dce8f2');
  drawCirclePx(ctx, cx - 1.5, cy - 1.8, 11.8, '#f5fbff');

  // Etched glowing golden Mana runes around the circular marble rim
  const runeCol = (frame & 1) === 0 ? '#ffd84d' : '#fff7bd';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(a) * 12.2);
    const ry = Math.round(cy + Math.sin(a) * 12.2);
    px(ctx, rx, ry, runeCol);
  }
  // Tiny lush emerald moss tufts hugging outer rim
  for (const [mx, my] of [[4, 10], [27, 11], [6, 25], [25, 24]]) {
    px(ctx, mx, my, '#2d8a46');
    px(ctx, mx + 1, my - 1, '#68d158');
  }

  // Deep inner basin edge & swirling luminous sacred turquoise-cyan water!
  drawCirclePx(ctx, cx, cy, 10.6, '#14587d');
  drawCirclePx(ctx, cx, cy, 9.8, '#1e8db8');
  drawCirclePx(ctx, cx, cy, 8.2, '#35c2de');
  const pulse = (frame === 1 || frame === 2) ? 0.6 : 0;
  drawCirclePx(ctx, cx, cy, 5.6 + pulse, '#78f4ff');
  drawCirclePx(ctx, cx, cy, 3.0 + pulse * 0.5, '#d8ffff');
  drawCirclePx(ctx, cx, cy, 1.5, '#ffffff');

  // Swirling concentric sacred water ripple arcs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + frame * 0.55;
    const sx = Math.round(cx + Math.cos(a) * 6.8);
    const sy = Math.round(cy + Math.sin(a) * 6.8);
    px(ctx, sx, sy, '#e8ffff');
    px(ctx, sx + 1, sy, '#9efbff');
  }
  // Gently rising golden-white healing motes
  const m1y = 20 - ((frame * 3) % 12);
  const m2y = 22 - (((frame * 3) + 6) % 12);
  const m3y = 18 - (((frame * 3) + 9) % 12);
  rect(ctx, 11, m1y, 2, 2, '#fff7b2');
  px(ctx, 20, m2y, '#ffffff');
  px(ctx, 16, m3y, '#b8ffff');
  return c;
}

function bakeSpringTile(frame) {
  const { c, ctx } = makeCanvas(16, 16);
  bakeGrassBase(ctx, 0);
  drawEllipsePx(ctx, 8, 8.5, 7.6, 6.8, INK);
  drawEllipsePx(ctx, 8, 8.0, 6.8, 6.0, '#dce8f2');
  drawEllipsePx(ctx, 8, 8.5, 5.0, 4.2, '#219ac0');
  drawEllipsePx(ctx, 8, 8.2, 3.6, 3.0, '#6beaf5');
  drawCirclePx(ctx, 8, 8, 1.6 + (frame & 1) * 0.4, '#e8ffff');
  px(ctx, 5, 10 - ((frame * 2) % 6), '#fff6b0');
  return c;
}

// ============================================================================
// GRAND UNIFIED 2x1 MANA SANCTUARY ALTAR (32x16 x 4 frames) + 16x16 Fallback
// ============================================================================
function bakeUnifiedAltar32(frame) {
  const { c, ctx } = makeCanvas(32, 16);
  // Starry marble sanctum floor base
  ctx.drawImage(bakeSanctumFloorTile(frame), 0, 0);
  ctx.drawImage(bakeSanctumFloorTile(frame), 16, 0);

  // Grand stepped white-marble dais
  rect(ctx, 1, 2, 30, 13, INK);
  rect(ctx, 2, 3, 28, 11, '#c8d6e6');
  rect(ctx, 2, 3, 28, 2, '#f5faff');
  rect(ctx, 2, 12, 28, 2, '#7d8ea6');
  // Ornate golden filigree frame & royal indigo altar cloth
  rect(ctx, 4, 4, 24, 9, '#d49a35');
  rect(ctx, 5, 5, 22, 7, '#2d3b70');
  // Golden Triforce / Mana Tree filigree lines
  rect(ctx, 6, 6, 20, 1, '#f4d06f');
  rect(ctx, 6, 10, 20, 1, '#f4d06f');

  // 3 Luminous Elemental Seal Sockets (Earth, Water, Fire)
  const eCol = frame === 0 ? '#b8ff8c' : '#4ee05e';
  const wCol = frame === 1 ? '#d8ffff' : '#35c2de';
  const fCol = frame === 2 ? '#ffe680' : '#f25427';
  rect(ctx, 8, 7, 3, 3, INK); rect(ctx, 9, 8, 1, 1, eCol);
  rect(ctx, 15, 9, 2, 2, wCol);
  rect(ctx, 21, 7, 3, 3, INK); rect(ctx, 22, 8, 1, 1, fCol);

  // Levitating pulsing central Mana Crystal Prism!
  const hover = (frame === 1 || frame === 2) ? -1 : 0;
  // Soft radiance halo
  drawCirclePx(ctx, 16, 6 + hover, 4.2, 'rgba(140, 244, 255, 0.35)');
  rect(ctx, 14, 2 + hover, 4, 7, INK);
  rect(ctx, 15, 1 + hover, 2, 9, INK);
  rect(ctx, 15, 2 + hover, 2, 7, '#7cf4ff');
  rect(ctx, 15, 3 + hover, 2, 3, '#ffffff');
  px(ctx, 12 + (frame * 2), 2, '#fff7bd');
  px(ctx, 20 - (frame * 2), 3, '#b8ffff');
  return c;
}

function bakeAltarTile(frame) {
  const { c, ctx } = makeCanvas(16, 16);
  ctx.drawImage(bakeSanctumFloorTile(frame), 0, 0);
  rect(ctx, 1, 2, 14, 13, INK);
  rect(ctx, 2, 3, 12, 11, '#dce8f2');
  rect(ctx, 3, 4, 10, 8, '#d49a35');
  rect(ctx, 4, 5, 8, 6, '#2d3b70');
  const h = (frame & 1);
  rect(ctx, 7, 4 - h, 2, 6, '#8cf4ff');
  px(ctx, 7, 5 - h, '#ffffff');
  return c;
}

// ============================================================================
// RICH TEMPLE MASONRY (Smooth Flagstones, 3D Sculpted Auto-Tiled Walls, Lava, Chasm)
// ============================================================================
function bakeStoneFloorTile(themeKey, variant) {
  const th = THEMES[themeKey] || THEMES.overworld;
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, th.floorA);

  // Smooth refined flagstones (lower-contrast painterly seams — zero noisy grid!)
  const blocks = (variant & 1) === 0
    ? [[0, 0, 8, 8], [8, 0, 8, 8], [0, 8, 8, 8], [8, 8, 8, 8]]
    : [[0, 0, 10, 8], [10, 0, 6, 8], [0, 8, 6, 8], [6, 8, 10, 8]];
  for (let i = 0; i < blocks.length; i++) {
    const [bx, by, bw, bh] = blocks[i];
    rect(ctx, bx, by, bw, bh, ((i + variant) & 1) === 0 ? th.floorA : th.floorB);
    // Soft subtle bevel highlight & mortar
    rect(ctx, bx + 1, by, bw - 2, 1, th.floorHi);
    rect(ctx, bx, by + bh - 1, bw, 1, th.floorLo);
    rect(ctx, bx + bw - 1, by, 1, bh, th.floorLo);
  }

  // Theme-specific subtle artistic details
  if (variant === 1) {
    if (themeKey === 'earth' || themeKey === 'overworld') {
      // Soft emerald moss tucked in stone seam
      px(ctx, 7, 7, th.moss);
      px(ctx, 8, 7, '#68d158');
      px(ctx, 7, 8, th.moss);
    } else if (themeKey === 'water') {
      // Pearl-aqua inlay fleck
      rect(ctx, 6, 6, 2, 1, th.accent);
    } else if (themeKey === 'fire') {
      // Subtle warm glowing ember vein
      px(ctx, 7, 6, th.moss);
      px(ctx, 8, 7, th.accent);
    } else if (themeKey === 'rush') {
      // Gilded sandstone mosaic accent
      px(ctx, 7, 7, th.accent);
    }
  } else if (variant === 3) {
    if (themeKey === 'sanctum') {
      px(ctx, 4, 4, th.accent);
      px(ctx, 11, 11, th.moss);
    } else {
      px(ctx, 11, 4, th.floorLo);
      px(ctx, 12, 5, th.floorLo);
    }
  }
  return c;
}

// 3D Sculpted Auto-Tiled Temple Wall (Front exposed face vs Wall top cap)
function bakeStoneWallFront(themeKey) {
  const th = THEMES[themeKey] || THEMES.overworld;
  const { c, ctx } = makeCanvas(16, 16);
  // Crisp sunlit top cap (5px)
  rect(ctx, 0, 0, 16, 5, th.wallTop);
  rect(ctx, 0, 0, 16, 1, th.floorHi);
  rect(ctx, 0, 4, 16, 1, th.wallDark);

  // Sculpted 3D vertical masonry front face (10px)
  rect(ctx, 0, 5, 16, 10, th.wallMid);
  rect(ctx, 0, 9, 16, 1, th.wallDark);
  rect(ctx, 7, 5, 1, 4, th.wallDark);
  rect(ctx, 3, 10, 1, 5, th.wallDark);
  rect(ctx, 12, 10, 1, 5, th.wallDark);

  // Theme-specific carved reliefs!
  if (themeKey === 'earth' || themeKey === 'overworld') {
    // Mossy overhanging vines + carved amber rune band
    rect(ctx, 2, 2, 12, 1, th.accent);
    rect(ctx, 1, 4, 4, 2, '#3ca34b');
    px(ctx, 2, 6, '#68d158');
    rect(ctx, 10, 4, 5, 2, '#2d8a46');
    px(ctx, 12, 6, '#68d158');
    rect(ctx, 6, 11, 4, 2, th.accent);
  } else if (themeKey === 'water') {
    // Sculpted sapphire marble pilasters + glowing aqua wave band
    rect(ctx, 1, 5, 2, 9, th.wallTop);
    rect(ctx, 13, 5, 2, 9, th.wallTop);
    rect(ctx, 4, 7, 8, 2, th.wallTrim);
    rect(ctx, 5, 7, 6, 1, '#ebffff');
    px(ctx, 7, 11, th.accent);
    px(ctx, 8, 11, th.accent);
  } else if (themeKey === 'fire') {
    // Obsidian basalt ashlar with glowing molten magma veins!
    rect(ctx, 4, 6, 2, 2, '#bd2424');
    px(ctx, 5, 7, '#ff9c38');
    rect(ctx, 10, 10, 2, 3, '#bd2424');
    px(ctx, 10, 11, '#ff9c38');
    rect(ctx, 1, 2, 14, 1, '#f25427');
    px(ctx, 7, 2, '#ffe866');
  } else if (themeKey === 'sanctum') {
    // Starlit indigo-gold temple columns & filigree
    rect(ctx, 1, 5, 2, 9, th.wallTop);
    rect(ctx, 13, 5, 2, 9, th.wallTop);
    rect(ctx, 2, 2, 12, 1, '#f4d06f');
    rect(ctx, 6, 7, 4, 4, '#2c1f52');
    rect(ctx, 7, 8, 2, 2, '#8cf4ff');
  } else if (themeKey === 'rush') {
    // Sunlit colosseum limestone arch & crimson-gold banner trim
    rect(ctx, 1, 2, 14, 1, '#ffd84d');
    rect(ctx, 5, 6, 6, 7, '#856238');
    rect(ctx, 6, 7, 4, 6, '#b82a2a');
    rect(ctx, 7, 8, 2, 3, '#ffd84d');
  }

  rect(ctx, 0, 14, 16, 1, th.wallDark);
  rect(ctx, 0, 15, 16, 1, INK);
  return c;
}

function bakeStoneWallCap(themeKey, mask) {
  // mask bits: 1=N open, 2=E open, 8=W open
  const th = THEMES[themeKey] || THEMES.overworld;
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, th.wallDark);
  rect(ctx, 1, 1, 14, 14, th.wallMid);
  // Subtle masonry roof joints
  rect(ctx, 0, 8, 16, 1, th.wallDark);
  rect(ctx, 8, 0, 1, 8, th.wallDark);
  if (mask & 1) { rect(ctx, 0, 0, 16, 2, th.wallTop); rect(ctx, 0, 0, 16, 1, th.floorHi); }
  if (mask & 8) { rect(ctx, 0, 0, 2, 16, th.wallTop); rect(ctx, 0, 0, 1, 16, INK); }
  if (mask & 2) { rect(ctx, 14, 0, 2, 16, th.wallDark); rect(ctx, 15, 0, 1, 16, INK); }
  return c;
}

function bakeChasmTile(themeKey, hasNEdge) {
  const th = THEMES[themeKey] || THEMES.earth;
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, th.pit);
  if (hasNEdge) {
    // Deep masonry ledge drop-off when walkable floor is directly north!
    rect(ctx, 0, 0, 16, 3, th.wallDark);
    rect(ctx, 0, 0, 16, 1, th.floorLo);
    rect(ctx, 0, 3, 16, 2, INK);
    rect(ctx, 4, 1, 1, 2, INK);
    rect(ctx, 11, 1, 1, 2, INK);
  }
  // Subtle atmospheric abyss lines
  px(ctx, 3, 8, th.wallDark);
  px(ctx, 12, 11, th.wallDark);
  return c;
}

function bakeLavaTile(frame) {
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, '#b8241d');
  // Smooth flowing molten magma rivers
  const off = frame * 4;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const v = (x + off + Math.floor(Math.sin((y + frame) * 0.65) * 2) + 16) & 15;
      if (v < 6) px(ctx, x, y, '#e84d20');
      else if (v >= 12) px(ctx, x, y, '#8f1717');
    }
  }
  // Pulsing incandescent lava bubbles
  const b1x = (4 + frame * 3) % 12 + 2;
  const b2x = (10 + frame * 2) % 12 + 2;
  drawCirclePx(ctx, b1x, 5, (frame & 1) === 0 ? 2.1 : 1.5, '#ff9c30');
  px(ctx, b1x, 4, '#fff496');
  drawCirclePx(ctx, b2x, 12, (frame & 1) === 1 ? 2.1 : 1.4, '#ff9c30');
  px(ctx, b2x, 11, '#fff496');
  return c;
}

function bakeGateTile(themeKey, isOpen) {
  const th = THEMES[themeKey] || THEMES.earth;
  const { c, ctx } = makeCanvas(16, 16);
  ctx.drawImage(bakeStoneFloorTile(themeKey, 0), 0, 0);
  rect(ctx, 0, 0, 3, 16, th.wallMid);
  rect(ctx, 13, 0, 3, 16, th.wallMid);
  rect(ctx, 0, 0, 16, 3, th.wallTop);
  rect(ctx, 0, 3, 16, 1, th.wallDark);
  if (isOpen) {
    rect(ctx, 4, 1, 8, 1, th.accent);
    px(ctx, 7, 8, th.accent);
    px(ctx, 8, 8, th.accent);
    px(ctx, 6, 9, th.wallTrim);
    px(ctx, 9, 9, th.wallTrim);
  } else {
    rect(ctx, 3, 4, 10, 12, '#281f33');
    for (let x = 4; x <= 11; x += 2) {
      rect(ctx, x, 4, 1, 11, '#8c96a8');
      px(ctx, x, 5, '#d6e0f0');
    }
    rect(ctx, 3, 8, 10, 2, '#697285');
    rect(ctx, 6, 7, 4, 4, INK);
    rect(ctx, 7, 8, 2, 2, th.accent);
    rect(ctx, 0, 15, 16, 1, INK);
  }
  return c;
}

function bakeRuneFloorTile(themeKey, frame) {
  const th = THEMES[themeKey] || THEMES.earth;
  const { c, ctx } = makeCanvas(16, 16);
  ctx.drawImage(bakeStoneFloorTile(themeKey, 0), 0, 0);
  rect(ctx, 2, 2, 12, 12, th.wallDark);
  rect(ctx, 3, 3, 10, 10, th.floorLo);
  const runeCol = (frame & 1) === 0 ? '#ffd84d' : '#fff7bd';
  const ringCol = (frame & 1) === 0 ? th.wallTrim : th.accent;
  rect(ctx, 5, 4, 6, 1, ringCol);
  rect(ctx, 5, 11, 6, 1, ringCol);
  rect(ctx, 4, 5, 1, 6, ringCol);
  rect(ctx, 11, 5, 1, 6, ringCol);
  rect(ctx, 7, 6, 2, 4, runeCol);
  rect(ctx, 6, 7, 4, 2, runeCol);
  px(ctx, 7, 7, '#ffffff');
  return c;
}

function bakeCrystalBridgeOffTile(themeKey, frame) {
  const { c, ctx } = makeCanvas(16, 16);
  if (themeKey === 'water' || themeKey === 'overworld') {
    ctx.drawImage(bakeWaterTile(frame, 0, true), 0, 0);
  } else if (themeKey === 'fire') {
    ctx.drawImage(bakeLavaTile(frame), 0, 0);
  } else {
    ctx.drawImage(bakeChasmTile(themeKey, false), 0, 0);
  }
  const col = (frame & 1) === 0 ? 'rgba(92,225,230,0.48)' : 'rgba(184,255,255,0.28)';
  ctx.fillStyle = col;
  ctx.fillRect(2, 2, 2, 2);
  ctx.fillRect(12, 2, 2, 2);
  ctx.fillRect(2, 12, 2, 2);
  ctx.fillRect(12, 12, 2, 2);
  ctx.fillRect(7, 7, 2, 2);
  return c;
}

function bakeCrystalBridgeOnTile(frame) {
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, '#229cc2');
  rect(ctx, 1, 1, 14, 14, '#5ce1e6');
  rect(ctx, 2, 2, 12, 12, '#8cf7fa');
  rect(ctx, 4, 4, 8, 8, '#c2ffff');
  rect(ctx, 0, 0, 16, 1, '#f4d06f');
  rect(ctx, 0, 15, 16, 1, '#d49a35');
  const sx = (frame * 4) % 12 + 2;
  rect(ctx, sx, 3, 2, 10, '#ffffff');
  px(ctx, (sx + 5) % 12 + 2, 6, '#ffffff');
  return c;
}

function bakePillarTile(themeKey) {
  const th = THEMES[themeKey] || THEMES.earth;
  const { c, ctx } = makeCanvas(16, 16);
  ctx.drawImage(bakeStoneFloorTile(themeKey, 0), 0, 0);
  drawEllipsePx(ctx, 8, 14.2, 6.2, 2.0, 'rgba(24, 20, 37, 0.45)');
  rect(ctx, 3, 1, 10, 14, INK);
  rect(ctx, 4, 2, 8, 12, th.wallMid);
  rect(ctx, 5, 2, 2, 11, th.wallTop);
  rect(ctx, 6, 2, 1, 11, th.floorHi);
  rect(ctx, 10, 2, 2, 11, th.wallDark);
  rect(ctx, 3, 1, 10, 3, th.wallTop);
  rect(ctx, 3, 1, 10, 1, th.floorHi);
  rect(ctx, 3, 12, 10, 2, th.wallTop);
  rect(ctx, 4, 7, 8, 2, th.wallTrim);
  rect(ctx, 7, 7, 2, 2, th.accent);
  return c;
}

// Grand Sculpted Elemental Temple Archway Portals!
function bakePortalTile(kind, frame) {
  const { c, ctx } = makeCanvas(16, 16);
  const cfg = {
    earth: { stone: '#8c6b42', hi: '#c9a673', dark: '#543d22', trim: '#4bb54e', coreA: '#2d8a46', coreB: '#ffd84d', glow: '#fff7bd' },
    water: { stone: '#4c7ca8', hi: '#94c8ed', dark: '#264566', trim: '#85f4f8', coreA: '#1c7ca6', coreB: '#7cf4ff', glow: '#f0ffff' },
    fire:  { stone: '#463447', hi: '#755878', dark: '#221726', trim: '#ff7a22', coreA: '#b82424', coreB: '#ff9c30', glow: '#fff496' },
    exit:  { stone: '#7a8a78', hi: '#d4e3d0', dark: '#445247', trim: '#f4d06f', coreA: '#f4d06f', coreB: '#8cf4ff', glow: '#ffffff' },
  }[kind];

  if (kind === 'exit') {
    rect(ctx, 0, 0, 16, 16, '#262b40');
    drawCirclePx(ctx, 8, 8, 7.2, '#f4d06f');
    drawCirclePx(ctx, 8, 8, 5.8, '#4ecfe6');
    drawCirclePx(ctx, 8, 8, 4.0 + (frame & 1) * 0.5, '#c4ffff');
    drawCirclePx(ctx, 8, 8, 2.2, '#ffffff');
    px(ctx, 4, (13 - frame * 3 + 16) % 14 + 1, '#fff6b0');
    px(ctx, 11, (9 - frame * 3 + 16) % 14 + 1, '#ffffff');
    return c;
  }

  // Grand carved stone temple archway with sculpted columns & glowing rune lintel
  rect(ctx, 0, 0, 16, 16, INK);
  // Carved lintel crown
  rect(ctx, 1, 0, 14, 4, cfg.stone);
  rect(ctx, 1, 0, 14, 1, cfg.hi);
  rect(ctx, 2, 2, 12, 1, cfg.trim);
  // Sculpted side pillars
  rect(ctx, 1, 4, 3, 12, cfg.stone);
  rect(ctx, 2, 4, 1, 11, cfg.hi);
  rect(ctx, 12, 4, 3, 12, cfg.stone);
  rect(ctx, 14, 4, 1, 11, cfg.dark);
  // Shadowed archway doorway depth
  rect(ctx, 4, 4, 8, 12, '#130e1c');
  rect(ctx, 5, 5, 6, 11, cfg.coreA);
  // Swirling luminescent portal vortex
  const r = 2.8 + (frame & 1) * 0.5;
  drawCirclePx(ctx, 8, 10, r, cfg.coreB);
  const sx = Math.round(8 + Math.cos(frame * Math.PI * 0.5) * 1.8);
  const sy = Math.round(10 + Math.sin(frame * Math.PI * 0.5) * 1.8);
  drawCirclePx(ctx, 8, 10, 1.4, cfg.glow);
  px(ctx, sx, sy, '#ffffff');
  // Glowing keystone crystal in lintel center
  rect(ctx, 7, 1, 2, 2, cfg.coreB);
  px(ctx, 7, 1, cfg.glow);
  return c;
}

function bakeSignTile() {
  const { c, ctx } = makeCanvas(16, 16);
  bakeGrassBase(ctx, 0);
  drawEllipsePx(ctx, 8, 14, 4.5, 1.5, 'rgba(24, 20, 37, 0.42)');
  rect(ctx, 7, 9, 2, 5, '#59311c');
  px(ctx, 7, 9, '#8c532b');
  rect(ctx, 2, 2, 12, 8, INK);
  rect(ctx, 3, 3, 10, 6, '#bd7b44');
  rect(ctx, 3, 3, 10, 1, '#e8ae72');
  rect(ctx, 3, 8, 10, 1, '#754223');
  rect(ctx, 5, 5, 6, 1, '#542c17');
  rect(ctx, 5, 7, 4, 1, '#542c17');
  return c;
}

function bakeSanctumFloorTile(frame) {
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, '#453375');
  rect(ctx, 0, 0, 15, 1, '#7d66bd');
  rect(ctx, 0, 0, 1, 15, '#7d66bd');
  rect(ctx, 0, 15, 16, 1, '#261a47');
  rect(ctx, 15, 0, 1, 16, '#261a47');
  // Delicate gold astral filigree diamond
  px(ctx, 8, 3, '#f4d06f');
  px(ctx, 8, 12, '#f4d06f');
  px(ctx, 3, 8, '#f4d06f');
  px(ctx, 12, 8, '#f4d06f');
  rect(ctx, 7, 7, 2, 2, '#5c4699');
  if (frame === 0) px(ctx, 5, 5, '#b8ffff');
  if (frame === 1) px(ctx, 11, 5, '#fff6b0');
  if (frame === 2) px(ctx, 10, 11, '#b8ffff');
  if (frame === 3) px(ctx, 5, 10, '#ffffff');
  return c;
}

function bakeSanctumVoidTile(frame, variant) {
  const { c, ctx } = makeCanvas(16, 16);
  rect(ctx, 0, 0, 16, 16, '#110a24');
  const ny = (variant * 5 + 3) % 12;
  rect(ctx, 2, ny, 6, 3, '#1f1445');
  rect(ctx, 8, (ny + 5) % 13, 5, 2, '#2b1b59');
  const stars = [
    [(3 + variant * 5) % 14 + 1, (4 + variant * 3) % 14 + 1, '#ffffff', 0],
    [(11 + variant * 3) % 14 + 1, (2 + variant * 7) % 14 + 1, '#8cf4ff', 1],
    [(6 + variant * 7) % 14 + 1, (11 + variant * 5) % 14 + 1, '#f4d06f', 2],
    [(13 + variant * 2) % 14 + 1, (9 + variant * 4) % 14 + 1, '#d18cff', 3],
  ];
  for (const [sx, sy, col, phase] of stars) {
    if (frame === phase) {
      px(ctx, sx, sy, '#ffffff');
      px(ctx, sx - 1, sy, col);
      px(ctx, sx + 1, sy, col);
    } else if (((frame + 2) & 3) === phase) {
      px(ctx, sx, sy, '#4b3b75');
    } else {
      px(ctx, sx, sy, col);
    }
  }
  return c;
}

function bakeAllTiles() {
  const masks16 = Array.from({ length: 16 }, (_, m) => m);
  const shared = {
    grass: Array.from({ length: 8 }, (_, v) => bakeGrassTile(v)),
    grassFlower: [0, 1, 2, 3].map(v => [0, 1].map(f => bakeGrassFlowerTile(v, f))),
    grassTall: [0, 1, 2, 3].map(v => [0, 1].map(f => bakeGrassTallTile(v, f))),
    path: masks16.map(m => [0, 1].map(v => bakePathTile(m, v))),
    sand: masks16.map(m => [0, 1].map(v => bakeSandTile(m, v))),
    water: [0, 1, 2].map(style => [0, 1, 2, 3].map(f => bakeWaterTile(f, style, false))),
    waterEdges: bakeWaterEdgeOverlays(),
    bridge: masks16.map(m => bakeBridgeTile(m)),
    tree: masks16.map(m => [0, 1].map(v => bakeTreeTile(m, v))),
    cliff: [0, 1, 2, 3, 4, 5, 6, 7].map(m => bakeCliffTile((m & 1) !== 0, (m & 2) !== 0, (m & 4) !== 0)),
    house: bakeHouseSet(),
    spring32: [0, 1, 2, 3].map(bakeUnifiedSpring32),
    spring: [0, 1, 2, 3].map(bakeSpringTile),
    altar32: [0, 1, 2, 3].map(bakeUnifiedAltar32),
    altar: [0, 1, 2, 3].map(bakeAltarTile),
    lava: [0, 1, 2, 3].map(bakeLavaTile),
    crystalBridgeOn: [0, 1, 2, 3].map(bakeCrystalBridgeOnTile),
    portalEarth: [0, 1, 2, 3].map(f => bakePortalTile('earth', f)),
    portalWater: [0, 1, 2, 3].map(f => bakePortalTile('water', f)),
    portalFire: [0, 1, 2, 3].map(f => bakePortalTile('fire', f)),
    portalExit: [0, 1, 2, 3].map(f => bakePortalTile('exit', f)),
    sign: bakeSignTile(),
    sanctumFloor: [0, 1, 2, 3].map(bakeSanctumFloorTile),
    sanctumVoid: [0, 1, 2, 3].map(v => [0, 1, 2, 3].map(f => bakeSanctumVoidTile(f, v))),
  };

  const themed = {};
  for (const key of Object.keys(THEMES)) {
    themed[key] = {
      stoneFloor: [0, 1, 2, 3].map(v => bakeStoneFloorTile(key, v)),
      stoneWallFront: bakeStoneWallFront(key),
      stoneWallCap: Array.from({ length: 16 }, (_, m) => bakeStoneWallCap(key, m)),
      chasmOpen: bakeChasmTile(key, false),
      chasmEdge: bakeChasmTile(key, true),
      gateClosed: bakeGateTile(key, false),
      gateOpen: bakeGateTile(key, true),
      runeFloor: [0, 1, 2, 3].map(f => bakeRuneFloorTile(key, f)),
      crystalBridgeOff: [0, 1, 2, 3].map(f => bakeCrystalBridgeOffTile(key, f)),
      pillar: bakePillarTile(key),
    };
  }
  return { shared, themed };
}

// ============================================================================
// 2. HERO PIXEL-ART PRE-BAKER (Secret of Mana Hero: 16x18, 4 dirs x 3 frames)
// ============================================================================

const HERO_PAL = {
  K: INK,
  H: '#b84c24', // auburn hair
  h: '#e67638', // sunlit hair highlight
  R: '#d93232', // scarlet bandana & cape
  r: '#ff6b57', // bandana highlight
  S: '#f7c598', // warm skin
  s: '#d9986c', // skin shade
  W: '#fffdf5', // eye white / glint
  G: '#3ca34b', // emerald tunic
  g: '#63c74d', // tunic highlight
  d: '#236936', // tunic dark
  Y: '#f4d06f', // gold buckle & pauldrons
  y: '#c48a2b', // gold shade
  B: '#6e3c20', // leather boots / belt
  b: '#9c5d33', // boot highlight
};

const HERO_GRIDS = {
  down: [
    // Idle
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '..KRrRRRRrRK....',
      '..KHSSSSSSHK....',
      '..KSSKSSKSSK....',
      '...KsSSSSsK.....',
      '..KYYgGGgYYK....',
      '.KRKggGGggKRK...',
      '.K.KGgGGgGK.K...',
      '...KBBYYBBK.....',
      '...KddGGddK.....',
      '...KGdKKdGK.....',
      '...KBBKKBBK.....',
      '...KbBKKBbK.....',
      '....KK..KK......',
    ],
    // Step Left
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '..KRrRRRRrRK....',
      '..KHSSSSSSHK....',
      '..KSSKSSKSSK....',
      '...KsSSSSsK.....',
      '..KYYgGGgYYK....',
      '.K.KggGGggKRK...',
      '...KGgGGgGK.K...',
      '...KBBYYBBK.....',
      '...KddGGddK.....',
      '..KGGdKKdGK.....',
      '..KbBK..KBBK....',
      '..KBBK...KK.....',
      '...KK...........',
    ],
    // Step Right
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '..KRrRRRRrRK....',
      '..KHSSSSSSHK....',
      '..KSSKSSKSSK....',
      '...KsSSSSsK.....',
      '..KYYgGGgYYK....',
      '.KRKggGGggK.K...',
      '.K.KGgGGgGK.....',
      '...KBBYYBBK.....',
      '...KddGGddK.....',
      '...KGdKKdGGK....',
      '..KBBK..KbBK....',
      '...KK...KBBK....',
      '.........KK.....',
    ],
  ],
  up: [
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '..KRRrRRrRRK....',
      '..KHHHHHHHHK....',
      '..KHHhHHhHHK....',
      '...KRRRRRRK.....',
      '..KYYRRRRYYK....',
      '..KRRRRRRRRK....',
      '..KRrRRRRrRK....',
      '..KRRRRRRRRK....',
      '...KddGGddK.....',
      '...KGdKKdGK.....',
      '...KBBKKBBK.....',
      '...KbBKKBbK.....',
      '....KK..KK......',
    ],
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '..KRRrRRrRRK....',
      '..KHHHHHHHHK....',
      '..KHHhHHhHHK....',
      '...KRRRRRRK.....',
      '..KYYRRRRYYK....',
      '..KRRRRRRRRK....',
      '..KRrRRRRrRK....',
      '..KRRRRRRRRK....',
      '...KddGGddK.....',
      '..KGGdKKdGK.....',
      '..KBBK..KbBK....',
      '..KK.....KK.....',
      '................',
    ],
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '..KRRrRRrRRK....',
      '..KHHHHHHHHK....',
      '..KHHhHHhHHK....',
      '...KRRRRRRK.....',
      '..KYYRRRRYYK....',
      '..KRRRRRRRRK....',
      '..KRrRRRRrRK....',
      '..KRRRRRRRRK....',
      '...KddGGddK.....',
      '...KGdKKdGGK....',
      '..KbBK..KBBK....',
      '...KK....KK.....',
      '................',
    ],
  ],
  right: [
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '.KRrRRRRRrRK....',
      '.KKHHSSSSSSK....',
      '...KHHSSKSK.....',
      '...KHsSSSSK.....',
      '..KRRYYgGGK.....',
      '.KRRRKgGGgK.....',
      '.KRR.KGGggK.....',
      '..KK.KBBYBK.....',
      '....KddGGdK.....',
      '....KGGddGK.....',
      '....KBBKKBK.....',
      '....KbBKKbK.....',
      '.....KK..KK.....',
    ],
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '.KRrRRRRRrRK....',
      '.KKHHSSSSSSK....',
      '...KHHSSKSK.....',
      '...KHsSSSSK.....',
      '..KRRYYgGGK.....',
      '.KRRRKgGGgK.....',
      '.KRR.KGGggK.....',
      '..KK.KBBYBK.....',
      '....KddGGdK.....',
      '...KGGdKGGK.....',
      '..KbBK..KBBK....',
      '..KK.....KK.....',
      '................',
    ],
    [
      '....KKKKKK......',
      '...KhhHHhhK.....',
      '..KRRRRRRRRK....',
      '.KRrRRRRRrRK....',
      '.KKHHSSSSSSK....',
      '...KHHSSKSK.....',
      '...KHsSSSSK.....',
      '..KRRYYgGGK.....',
      '.KRRRKgGGgK.....',
      '.KRR.KGGggK.....',
      '..KK.KBBYBK.....',
      '....KddGGdK.....',
      '....KGGddGK.....',
      '...KBBK.KbBK....',
      '....KK...KK.....',
      '................',
    ],
  ],
};

function flipCanvasX(src) {
  const { c, ctx } = makeCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

function bakeHeroBank() {
  const bank = { down: [], up: [], right: [], left: [], white: { down: [], up: [], right: [], left: [] } };
  for (const dir of ['down', 'up', 'right']) {
    for (const grid of HERO_GRIDS[dir]) {
      const spr = bakeGrid(grid, HERO_PAL, 16, 16);
      bank[dir].push(spr);
      bank.white[dir].push(bakeWhite(spr));
    }
  }
  for (let i = 0; i < bank.right.length; i++) {
    const fl = flipCanvasX(bank.right[i]);
    bank.left.push(fl);
    bank.white.left.push(bakeWhite(fl));
  }
  return bank;
}

// ============================================================================
// 3. NPC PIXEL-ART PRE-BAKER (Elder, Baker, Blacksmith — 16x18)
// ============================================================================

function bakeNPCBank() {
  const pal = {
    K: INK,
    W: '#fffdf7', w: '#d9e0ea', // white beard / chef hat
    S: '#f7c598', s: '#d9986c', // skin
    G: '#2d8a4e', g: '#58c26b', d: '#1c5735', // elder robe
    Y: '#f4d06f', y: '#c48a2b', // gold trim
    C: '#5ce1e6', // staff gem
    R: '#d94545', r: '#ff7878', // baker apron / smith headband
    B: '#754223', b: '#a8683a', // wood / leather / beard
    M: '#8c96a8', m: '#cfd8e6', D: '#4a505e', // iron hammer / apron
  };

  const elderGrid = [
    '....KKKKKK......',
    '...KggGGggK.....',
    '..KgGYYYYGgK....',
    '..KGSSSSSSGK....',
    '..KSKSSSSKSK.KK.',
    '..KWWWWWWWWKKCCK',
    '..KWWwWWwWWK.KYK',
    '.KGGWWwwWWGGK.BK',
    '.KgGWWWWWWGgK.BK',
    '.KGGdYYYYdGGK.BK',
    '..KGGdGGdGGK..BK',
    '..KGdGGGGdGK..BK',
    '..KddGGGGddK..BK',
    '..KGGYYYYGGK..BK',
    '...KddKKddK...KK',
    '...KBBKKBBK.....',
  ];

  const bakerGrid = [
    '...KKKKKKKK.....',
    '..KWWWWWWWWK....',
    '..KWwWWWWwWK....',
    '...KWWWWWWK.....',
    '...KSSSSSSK.....',
    '..KSSKSSKSSK....',
    '..KSrSSSSrSK....',
    '..KWWYYYYWWK....',
    '.KSKWRRRRWKSK...',
    '.KKKWRrrRWKKK...',
    '...KWRRRRWK.....',
    '...KWRrrRWK.....',
    '...KWWYYWWK.....',
    '...KBBKKBBK.....',
    '...KbBKKBbK.....',
    '....KK..KK......',
  ];

  const smithGrid = [
    '....KKKKKK......',
    '...KBBBBBBK.....',
    '..KRRRRRRRRK....',
    '..KBSSSSSSBK....',
    '..KSSKSSKSSK.KK.',
    '..KBBBBBBBBKKmMK',
    '..KBbBBBBbBKKMMK',
    '.KSSDDDDDDSSK.BK',
    '.KsSDmDDmDsSK.BK',
    '.KKKDDDDDDKKK.BK',
    '...KDDYYDDK...BK',
    '...KDDDDDDK...KK',
    '...KDDKKDDK.....',
    '...KBBKKBBK.....',
    '...KbBKKBbK.....',
    '....KK..KK......',
  ];

  return {
    elder: bakeGrid(elderGrid, pal, 16, 16),
    baker: bakeGrid(bakerGrid, pal, 16, 16),
    smith: bakeGrid(smithGrid, pal, 16, 16),
  };
}

// ============================================================================
// 4. ENEMY PIXEL-ART PRE-BAKER (All 10 Secret of Mana Enemies, 2 frames each)
// ============================================================================

function bakeEnemyBank() {
  const pal = {
    K: INK,
    W: '#ffffff',
    Y: '#ffd64d', y: '#f2a22c', o: '#c96f18', // rabite / chick yellow-orange
    P: '#ff8fb8', p: '#d95788', // pink ears / cheeks / coral
    R: '#e03e3e', r: '#ff7866', d: '#8f1d28', // red / crimson
    M: '#9c42b8', m: '#cf74eb', // mushboom / spore purple
    C: '#f5e6cc', c: '#d1ba97', // mushroom stalk / bone
    G: '#4bb54e', g: '#7ce055', e: '#25713b', // goblin / wisp emerald
    B: '#85532f', b: '#b87d4b', // wood / leather
    T: '#96826c', t: '#bfb09b', D: '#5c4e42', // golem stone
    A: '#28a8c4', a: '#6aeef2', L: '#1a688a', // aqua slime / wisp cyan
    F: '#ff7a22', f: '#ffe866', // fire / magma
    V: '#38293b', v: '#59425e', // obsidian / bat body
  };

  const specs = {
    rabite: [
      [
        '..KK......KK....',
        '.KYYK....KYYK...',
        '.KYPYYKKYYPYK...',
        '..KYYYYYYYYK....',
        '..KYyYYYYyYK....',
        '.KYYYYYYYYYYK...',
        '.KYYKYYYYKYYK...',
        '.KYPYYWWYYPYK...',
        '.KYYYYYYYYYYK...',
        '..KyyYYYYyyK....',
        '..KoyyYYyyoK....',
        '...KooooooK.....',
        '....KK..KK......',
      ],
      [
        '....KK..KK......',
        '...KYYKKYYK.....',
        '..KYPYYYYPYK....',
        '..KYYYYYYYYK....',
        '.KYYyYYYYyYYK...',
        '.KYYYYYYYYYYK...',
        '.KYYKYYYYKYYK...',
        '.KYPYYWWYYPYK...',
        '..KyyYYYYyyK....',
        '..KoyyYYyyoK....',
        '...KKooooKK.....',
        '..KK......KK....',
        '................',
      ],
    ],
    mushboom: [
      [
        '....KKKKKK......',
        '..KKmMMMMmKK....',
        '.KMMWWMMWWMMK...',
        '.KMMWWMMWWMMK...',
        'KMMMMmMMmMMMMK..',
        'KmMMMMMMMMMMmK..',
        '.KKddddddddKK...',
        '...KCCCCCCK.....',
        '...KCKCCKCK.....',
        '...KCcCCcCK.....',
        '...KCCCCCCK.....',
        '...KccKKccK.....',
        '....KK..KK......',
      ],
      [
        '................',
        '...KKKKKKKK.....',
        '.KKmMMMMMMmKK...',
        'KMMWWMMMMWWMMK..',
        'KMMMMmMMmMMMMK..',
        'KmmmmMMMMmmmmK..',
        '.KKddddddddKK...',
        '..KCCCCCCCCK....',
        '...KCKCCKCK.....',
        '...KCcCCcCK.....',
        '..KccKKKKccK....',
        '...KK....KK.....',
        '................',
      ],
    ],
    goblin: [
      [
        '.....KKKK.......',
        'K...KggggK...K..',
        'KgKKGGGGGGKKgK..',
        '.KGGGGGGGGGGK...',
        '..KGYKGGKYGK....',
        '..KGGGGGGGGK....',
        '...KeGWWGeK.....',
        '..KBBGGGGbbK....',
        '.KGBBGGGGbBGK...',
        '.KK.KBBBBK.KBK..',
        '....KBeBeK..KBK.',
        '...KGGKKGGK..KK.',
        '...KBBKKBBK.....',
      ],
      [
        '.....KKKK.......',
        'K...KggggK...K..',
        'KgKKGGGGGGKKgK..',
        '.KGGGGGGGGGGK...',
        '..KGYKGGKYGK....',
        '..KGGGGGGGGK....',
        '...KeGWWGeK.....',
        '..KBBGGGGbbK.KK.',
        '.KGBBGGGGbBGKBK.',
        '.KK.KBBBBK.KPK..',
        '....KBeBeK......',
        '..KGGK..KGGK....',
        '..KBBK..KBBK....',
      ],
    ],
    golem: [
      [
        '....KKKKKKKK....',
        '..KKtTTTTTTtKK..',
        '.KtTTTTTTggTTtK.',
        '.KTTDDTTDDggTTK.',
        'KTTTfKTTKfTTTTTK',
        'KTTTTDDDDTTTTTTK',
        'KtTTTDffDTTTTtTK',
        'KTTTDfWWfDTTTTTK',
        'KDTtTDffDTTtTTDK',
        '.KKTTDDDDTTTTKK.',
        '..KTTTTTTTTTTK..',
        '..KDDDDKKDDDDK..',
        '..KTTTTKKTTTTK..',
        '..KDDDDKKDDDDK..',
        '...KKKK..KKKK...',
      ],
      [
        '....KKKKKKKK....',
        '..KKtTTTTTTtKK..',
        '.KtTTTTTTggTTtK.',
        'KTTTDDTTDDggTTTK',
        'KTTTfKTTKfTTTTTK',
        'KTTTTDDDDTTTTTTK',
        'KtTTTDffDTTTTtTK',
        'KTTTDfWWfDTTTTTK',
        '.KDTtDffDTtTTDK.',
        '..KTTDDDDTTTTK..',
        '..KTTTTTTTTTTK..',
        '.KDDDDK..KDDDDK.',
        '.KTTTTK..KTTTTK.',
        '..KKKK....KKKK..',
        '................',
      ],
    ],
    aqua_slime: [
      [
        '.....KKKK.......',
        '...KKaaaaKK.....',
        '..KaWWaaaaaK....',
        '.KaWAAaaaaAAK...',
        '.KAAAAAAAAAaK...',
        'KAAKAAAAAAKAAK..',
        'KAAKAAaaAAKAAK..',
        'KAAAAAAAAAAAAK..',
        'KLLAAAAAAAAALK..',
        '.KLLLLLLLLLLK...',
        '..KKKKKKKKKK....',
      ],
      [
        '................',
        '....KKKKKK......',
        '..KKaaaaWWKK....',
        '.KaaaaaWAAAAK...',
        'KAAAAAAAAAAAAK..',
        'KAAKAAAAAAKAAK..',
        'KAAKAAaaAAKAAK..',
        'KLLAAAAAAAAALK..',
        'KLLLLLLLLLLLLK..',
        '.KKKKKKKKKKKK...',
        '................',
      ],
    ],
    coral_crab: [
      [
        '.KK........KK...',
        'KRRK..KK..KRRK..',
        'KRrK.KPPK.KrRK..',
        'KRRKKRRRRKKRRK..',
        '.KKRRrRRrRRKK...',
        '..KRRRRRRRRK....',
        '.KRRWKRRKWRRK...',
        '.KRRRRRRRRRRK...',
        '.KddRRRRRRddK...',
        'KRRKddddddKRRK..',
        'K.K.KRRRRK.K.K..',
        '....KK..KK......',
      ],
      [
        '..KK......KK....',
        '.KRRK.KK.KRRK...',
        '.KRrKKPPKKrRK...',
        '..KRRRRRRRRK....',
        '.KRRRrRRrRRRK...',
        '.KRRRRRRRRRRK...',
        '.KRRWKRRKWRRK...',
        '.KRRRRRRRRRRK...',
        'KddRRRRRRRRddK..',
        'K.KKddddddKK.K..',
        '...K.K..K.K.....',
        '................',
      ],
    ],
    ember_imp: [
      [
        '..KK......KK....',
        '..KFK....KFK....',
        '...KRRKKRRK.....',
        '..KRRRRRRRRK....',
        '.KRRfKRRKfRRK...',
        '.KRRRRRRRRRRK...',
        '..KddRWWWRddK...',
        'KKdRRRRRRRRdKK..',
        'KdKRRRRRRRRKdK..',
        '.KK.KRRRRK.KKfK.',
        '....KdRRdK..KFK.',
        '...KddKKddK..K..',
        '...KK....KK.....',
      ],
      [
        '..KK......KK....',
        '..KfK....KfK....',
        '...KRRKKRRK.....',
        '..KRRRRRRRRK....',
        '.KRRfKRRKfRRK...',
        'KKRRRRRRRRRRKK..',
        'KdKddRWWWRddKdK.',
        '.KKRRRRRRRRRKK..',
        '...KRRRRRRK..K..',
        '....KRRRRK..KFK.',
        '...KdRKKRdK.KfK.',
        '..KddK..KddK.K..',
        '...KK....KK.....',
      ],
    ],
    magma_bat: [
      [
        'K..............K',
        'KVK...KKKK...KVK',
        'KVFK.KVVVVK.KFVK',
        'KVFFKVVVVVVKFFVK',
        '.KVFFVfKVfVFFVK.',
        '..KVVVVVVVVVVK..',
        '...KKVVWWVVKK...',
        '.....KVVVVK.....',
        '......KKKK......',
      ],
      [
        '......KKKK......',
        '.....KVVVVK.....',
        '...KKVVVVVVKK...',
        '..KVVVfKVfVVVK..',
        '.KVFFVVVVVVFFVK.',
        'KVFFKVVWWVVKFFVK',
        'KVFK.KVVVVK.KFVK',
        'KVK...KKKK...KVK',
        'K..............K',
      ],
    ],
    mini_chick: [
      [
        '....KKKKKK......',
        '...KYYYYYYK.....',
        '..KYYfYYYYYK....',
        '..KYYKYYKYYK....',
        '.KYYYYFFYYYYK...',
        '.KyyYYFFYYyyK...',
        '..KYYYYYYYYK....',
        '...KyyYYyyK.....',
        '....KFK.KFK.....',
        '....KK...KK.....',
      ],
      [
        '....KKKKKK......',
        '...KYYYYYYK.....',
        '..KYYfYYYYYK....',
        '.KKYYKYYKYYKK...',
        'KYYyYYFFYYyYYK..',
        '.KKYYYYYYYYKK...',
        '..KyyYYYYyyK....',
        '...KKYYYYKK.....',
        '...KFK..KFK.....',
        '................',
      ],
    ],
    forest_wisp: [
      [
        '.....KKKK.......',
        '....KggggK......',
        '...KgWWWWgK.....',
        '..KgWWaaWWgK....',
        '..KgaKaaKagK....',
        '..KgaaaaaagK....',
        '...KggaaagK.....',
        '....KGGGGK......',
        '.....KgGK.......',
        '....Kg..K.......',
        '.....K..........',
      ],
      [
        '.....KKKK.......',
        '....KaaaaK......',
        '...KaWWWWaK.....',
        '..KgWWaaWWgK....',
        '..KgaKaaKagK....',
        '..KgaaaaaagK....',
        '...KggaaagK.....',
        '....KGGGGK......',
        '....KgGK........',
        '.....K.gK.......',
        '.......K........',
      ],
    ],
  };

  const bank = {};
  for (const [kind, frames] of Object.entries(specs)) {
    bank[kind] = {
      frames: frames.map(g => bakeGrid(g, pal)),
      white: frames.map(g => bakeWhite(bakeGrid(g, pal))),
    };
  }
  return bank;
}

// ============================================================================
// 5. BOSS PRE-BAKER (All 6 Secret of Mana Bosses — High-Detail Pixel Art)
// ============================================================================

function bakeChickenKing(flap) {
  const { c, ctx } = makeCanvas(34, 34);
  const cx = 17, cy = 19;
  // Plump golden body outline & shading
  drawEllipsePx(ctx, cx, cy, 11, 10, INK);
  drawEllipsePx(ctx, cx, cy, 10, 9, '#d98e26');
  drawEllipsePx(ctx, cx - 1, cy - 1, 9, 8, '#f4c042');
  drawEllipsePx(ctx, cx - 2, cy - 3, 6, 5, '#ffe678');
  // Tail plumes
  drawCirclePx(ctx, 27, 15, 4, INK);
  drawCirclePx(ctx, 27, 15, 3, '#e05828');
  drawCirclePx(ctx, 28, 12, 3, '#ffd84d');
  // Flapping golden wings
  const wy = flap ? 13 : 19;
  drawEllipsePx(ctx, 6, wy, 5, 3.5, INK);
  drawEllipsePx(ctx, 6, wy, 4, 2.5, '#f4c042');
  drawEllipsePx(ctx, 5, wy - 1, 2.5, 1.5, '#fff099');
  drawEllipsePx(ctx, 28, wy, 5, 3.5, INK);
  drawEllipsePx(ctx, 28, wy, 4, 2.5, '#e8a82e');
  // Head & scarlet comb
  drawCirclePx(ctx, 16, 11, 7, INK);
  drawCirclePx(ctx, 16, 11, 6, '#ffd84d');
  drawCirclePx(ctx, 15, 10, 4.5, '#fff099');
  // Scarlet rooster comb
  drawCirclePx(ctx, 14, 5, 2.5, '#d92b2b');
  drawCirclePx(ctx, 17, 4, 2.5, '#ff4d4d');
  drawCirclePx(ctx, 20, 5, 2.2, '#d92b2b');
  // Jeweled Golden Crown!
  rect(ctx, 11, 3, 10, 5, INK);
  rect(ctx, 12, 4, 8, 3, '#ffd84d');
  px(ctx, 12, 2, '#ffd84d');
  px(ctx, 15, 1, '#fff6b0');
  px(ctx, 16, 1, '#fff6b0');
  px(ctx, 19, 2, '#ffd84d');
  rect(ctx, 15, 5, 2, 2, '#e82c38'); // Crown ruby
  px(ctx, 13, 5, '#5ce1e6');
  px(ctx, 18, 5, '#5ce1e6');
  // Fierce royal eyebrows & eyes
  rect(ctx, 12, 9, 3, 2, INK);
  rect(ctx, 17, 9, 3, 2, INK);
  px(ctx, 13, 9, '#ffffff');
  px(ctx, 18, 9, '#ffffff');
  // Curved orange beak & scarlet wattle
  rect(ctx, 14, 11, 4, 3, INK);
  rect(ctx, 15, 12, 2, 2, '#ff7a22');
  px(ctx, 15, 12, '#ffb84d');
  rect(ctx, 15, 14, 2, 3, '#d92b2b');
  // Sturdy orange claws
  rect(ctx, 12, 28, 3, 4, '#e86f22');
  rect(ctx, 19, 28, 3, 4, '#e86f22');
  rect(ctx, 11, 31, 5, 2, INK);
  rect(ctx, 18, 31, 5, 2, INK);
  rect(ctx, 12, 31, 3, 1, '#ff9c38');
  rect(ctx, 19, 31, 3, 1, '#ff9c38');
  return c;
}

function bakeElderTreant(pulse) {
  const { c, ctx } = makeCanvas(46, 50);
  // Gnarled root feet
  drawEllipsePx(ctx, 13, 44, 6, 3.5, INK);
  drawEllipsePx(ctx, 33, 44, 6, 3.5, INK);
  drawEllipsePx(ctx, 23, 45, 7, 3.5, INK);
  drawEllipsePx(ctx, 13, 43, 5, 2.5, '#6e4124');
  drawEllipsePx(ctx, 33, 43, 5, 2.5, '#6e4124');
  drawEllipsePx(ctx, 23, 44, 6, 2.5, '#8c5530');
  // Massive ancient oak trunk
  rect(ctx, 12, 20, 22, 24, INK);
  rect(ctx, 13, 21, 20, 22, '#693c22');
  rect(ctx, 15, 21, 12, 21, '#8c5530');
  rect(ctx, 17, 22, 5, 19, '#ab6d41');
  // Bark ridges & glowing emerald Mana veins
  const vein = pulse ? '#8cf4ff' : '#63e668';
  rect(ctx, 16, 34, 1, 7, vein);
  rect(ctx, 29, 33, 1, 7, vein);
  rect(ctx, 22, 38, 2, 4, vein);
  // Ancient carved wooden arms
  rect(ctx, 4, 24, 9, 7, INK);
  rect(ctx, 5, 25, 8, 5, '#7a4729');
  rect(ctx, 33, 24, 9, 7, INK);
  rect(ctx, 33, 25, 8, 5, '#7a4729');
  // Vast lush Secret of Mana canopy crown
  const puffs = [
    [23, 14, 14], [11, 17, 9], [35, 17, 9], [16, 9, 9], [30, 9, 9],
  ];
  for (const [px0, py0, r] of puffs) drawCirclePx(ctx, px0, py0, r + 1.2, INK);
  for (const [px0, py0, r] of puffs) drawCirclePx(ctx, px0, py0, r, '#1f5c35');
  for (const [px0, py0, r] of puffs) drawCirclePx(ctx, px0 - 1, py0 - 1.5, r * 0.82, '#3ca34b');
  for (const [px0, py0, r] of puffs) drawCirclePx(ctx, px0 - 2, py0 - 3, r * 0.55, '#63c74d');
  drawCirclePx(ctx, 15, 7, 4, '#a2eb63');
  drawCirclePx(ctx, 27, 6, 3.5, '#a2eb63');
  // Glowing golden acorns in foliage
  const acorns = [[10, 15], [34, 14], [23, 8]];
  for (const [ax, ay] of acorns) {
    rect(ctx, ax, ay, 3, 3, '#ffd84d');
    px(ctx, ax + 1, ay, '#ffffff');
  }
  // Ancient brooding face on trunk
  rect(ctx, 16, 25, 5, 4, INK);
  rect(ctx, 25, 25, 5, 4, INK);
  const eyeCol = pulse ? '#fff6b0' : '#ffaa33';
  rect(ctx, 17, 26, 3, 2, eyeCol);
  rect(ctx, 26, 26, 3, 2, eyeCol);
  px(ctx, 18, 26, '#ffffff');
  px(ctx, 27, 26, '#ffffff');
  // Mossy beard & hollow mouth
  rect(ctx, 19, 31, 8, 4, INK);
  rect(ctx, 20, 32, 6, 2, '#3b1e14');
  drawEllipsePx(ctx, 23, 36, 7, 2.5, '#3ca34b');
  drawEllipsePx(ctx, 23, 35.5, 5, 1.5, '#63c74d');
  return c;
}

function bakeIronBeetle(mode, frame) {
  // mode: 'armored' | 'cracked' | 'roll'
  const { c, ctx } = makeCanvas(38, 38);
  const cx = 19, cy = 19;

  if (mode === 'roll') {
    // Curled spinning spiked iron-emerald sphere!
    drawCirclePx(ctx, cx, cy, 14.5, INK);
    drawCirclePx(ctx, cx, cy, 13, '#256e4d');
    drawCirclePx(ctx, cx - 2, cy - 2, 10, '#3ca36b');
    drawCirclePx(ctx, cx - 4, cy - 4, 5, '#7de694');
    // Spinning gold bands & spikes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + frame * 0.5;
      const sx = Math.round(cx + Math.cos(a) * 14);
      const sy = Math.round(cy + Math.sin(a) * 14);
      drawCirclePx(ctx, sx, sy, 2.4, INK);
      drawCirclePx(ctx, sx, sy, 1.5, '#ffd84d');
    }
    rect(ctx, cx - 10, cy - 2, 20, 4, '#d49a35');
    rect(ctx, cx - 9, cy - 1, 18, 2, '#fff099');
    return c;
  }

  // Articulated iron beetle legs
  const legOff = frame % 2 === 0 ? 1 : -1;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lx = cx + side * 13;
      const ly = 14 + i * 6 + (i % 2 === 0 ? legOff : -legOff);
      rect(ctx, lx - 2, ly - 1, 5, 3, INK);
      rect(ctx, lx - 1, ly, 3, 1, '#f4d06f');
    }
  }
  // Armored emerald-gold scarab carapace
  drawEllipsePx(ctx, cx, cy + 2, 13, 12, INK);
  drawEllipsePx(ctx, cx, cy + 2, 11.5, 10.5, '#1e5c45');
  drawEllipsePx(ctx, cx - 1, cy + 1, 10, 9, '#2e8c62');
  drawEllipsePx(ctx, cx - 3, cy - 1, 6, 5.5, '#59d48b');
  // Center wing seam & gold trim rivets
  rect(ctx, cx - 1, cy - 4, 2, 16, INK);
  rect(ctx, cx - 9, cy - 3, 18, 3, '#d49a35');
  rect(ctx, cx - 8, cy - 2, 16, 1, '#fff099');
  // Head & gleaming curved rhinoceros horn
  drawEllipsePx(ctx, cx, 9, 8, 5, INK);
  drawEllipsePx(ctx, cx, 9, 6.5, 3.8, '#256e4d');
  // Fierce glowing ruby eyes
  rect(ctx, 13, 8, 3, 2, '#ff4d4d');
  rect(ctx, 22, 8, 3, 2, '#ff4d4d');
  // Horn
  rect(ctx, 17, 1, 4, 7, INK);
  rect(ctx, 18, 2, 2, 5, '#ffd84d');
  px(ctx, 18, 2, '#ffffff');

  if (mode === 'cracked') {
    // Dramatic shattered shell exposing glowing vulnerable amber-orange core!
    drawEllipsePx(ctx, cx, cy + 3, 5.5, 5.5, '#ff7a22');
    drawEllipsePx(ctx, cx, cy + 3, 3.5, 3.5, '#fff080');
    // Jagged dark cracks radiating outward
    for (const [x1, y1] of [[12, 15], [14, 17], [25, 16], [23, 18], [13, 26], [24, 25]]) {
      rect(ctx, x1, y1, 2, 2, INK);
    }
  }
  return c;
}

function bakeSeaSerpentParts() {
  // Horned Leviathan Head (30x30) — closed & roaring open jaw
  const makeHead = (open) => {
    const { c, ctx } = makeCanvas(30, 30);
    // Golden crown horns
    rect(ctx, 5, 3, 4, 7, INK);
    rect(ctx, 6, 4, 2, 5, '#ffd84d');
    rect(ctx, 21, 3, 4, 7, INK);
    rect(ctx, 22, 4, 2, 5, '#ffd84d');
    // Side turquoise cheek fins
    drawEllipsePx(ctx, 4, 15, 4, 6, INK);
    drawEllipsePx(ctx, 4, 15, 3, 5, '#5ce1e6');
    drawEllipsePx(ctx, 26, 15, 4, 6, INK);
    drawEllipsePx(ctx, 26, 15, 3, 5, '#5ce1e6');
    // Main sapphire dragon-serpent head
    drawEllipsePx(ctx, 15, 15, 10, 10, INK);
    drawEllipsePx(ctx, 15, 15, 8.8, 8.8, '#1e5c9c');
    drawEllipsePx(ctx, 14, 13, 7, 6.5, '#2e88d4');
    drawEllipsePx(ctx, 14, 10, 4.5, 3.5, '#5ce1e6');
    // Golden crest jewel
    rect(ctx, 13, 7, 4, 4, '#ffd84d');
    px(ctx, 14, 8, '#ffffff');
    // Piercing golden eyes
    rect(ctx, 9, 12, 4, 3, INK);
    rect(ctx, 17, 12, 4, 3, INK);
    rect(ctx, 10, 13, 2, 2, '#ffd84d');
    rect(ctx, 18, 13, 2, 2, '#ffd84d');
    px(ctx, 10, 13, '#ffffff');
    px(ctx, 18, 13, '#ffffff');
    // Fanged jaw
    if (open) {
      rect(ctx, 9, 19, 12, 7, INK);
      rect(ctx, 10, 20, 10, 5, '#8f1d38');
      rect(ctx, 11, 20, 2, 2, '#ffffff');
      rect(ctx, 17, 20, 2, 2, '#ffffff');
      rect(ctx, 13, 22, 4, 2, '#5ce1e6'); // Charging aqua beam glow
    } else {
      rect(ctx, 10, 19, 10, 4, INK);
      rect(ctx, 11, 20, 8, 2, '#85f4f8');
      px(ctx, 11, 20, '#ffffff');
      px(ctx, 18, 20, '#ffffff');
    }
    return c;
  };

  // Body segment (20x20)
  const seg = makeCanvas(20, 20);
  drawCirclePx(seg.ctx, 10, 10, 8.8, INK);
  drawCirclePx(seg.ctx, 10, 10, 7.5, '#1b5796');
  drawCirclePx(seg.ctx, 9, 8.5, 6, '#2d84d1');
  drawCirclePx(seg.ctx, 8.5, 7, 3.5, '#5ce1e6');
  // Dorsal fin spine
  rect(seg.ctx, 9, 2, 2, 5, '#85f4f8');
  px(seg.ctx, 9, 2, '#ffffff');

  // Tail fin (18x18)
  const tail = makeCanvas(18, 18);
  drawCirclePx(tail.ctx, 9, 9, 6.2, INK);
  drawCirclePx(tail.ctx, 9, 9, 5, '#2d84d1');
  drawEllipsePx(tail.ctx, 9, 13, 6.5, 3, '#5ce1e6');
  drawEllipsePx(tail.ctx, 9, 13, 4.5, 1.8, '#b8ffff');

  const headClosed = makeHead(false);
  const headOpen = makeHead(true);
  return {
    headClosed, headOpen,
    headClosedW: bakeWhite(headClosed),
    headOpenW: bakeWhite(headOpen),
    seg: seg.c, segW: bakeWhite(seg.c),
    tail: tail.c, tailW: bakeWhite(tail.c),
  };
}

function bakeCerberus(frame, phase2) {
  const { c, ctx } = makeCanvas(46, 42);
  // Blazing flame tail behind body
  drawCirclePx(ctx, 23, 6 + (frame % 2), 5, phase2 ? '#fff080' : '#ff7a22');
  drawCirclePx(ctx, 23, 8, 3.5, '#e03128');
  // Muscular volcanic obsidian-crimson body
  drawEllipsePx(ctx, 23, 25, 15, 11, INK);
  drawEllipsePx(ctx, 23, 25, 13.5, 9.5, '#3b2436');
  drawEllipsePx(ctx, 22, 23, 11, 7.5, '#5e2e3d');
  // Molten lava stripes across shoulders
  const lavaCol = phase2 ? '#fff28c' : '#ff7a22';
  rect(ctx, 14, 21, 18, 2, '#d93228');
  rect(ctx, 16, 21, 14, 1, lavaCol);
  // Heavy clawed paws
  const pawShift = frame % 2 === 0 ? 0 : 1;
  for (const px0 of [11, 35]) {
    rect(ctx, px0 - 4, 31 + pawShift, 8, 8, INK);
    rect(ctx, px0 - 3, 32 + pawShift, 6, 6, '#4a293b');
    rect(ctx, px0 - 3, 37 + pawShift, 2, 2, '#ffd84d');
    rect(ctx, px0 + 1, 37 + pawShift, 2, 2, '#ffd84d');
  }
  // Spiked golden bronze collar
  rect(ctx, 11, 17, 24, 4, INK);
  rect(ctx, 12, 18, 22, 2, '#d49a35');
  for (let x = 14; x <= 32; x += 4) px(ctx, x, 19, '#fff6b0');

  // Three distinct snarling hound heads (Left, Right, Center)
  const drawHead = (hx, hy, r, isCenter) => {
    // Pointed ears
    rect(ctx, hx - r + 1, hy - r - 2, 3, 5, INK);
    rect(ctx, hx + r - 4, hy - r - 2, 3, 5, INK);
    rect(ctx, hx - r + 2, hy - r - 1, 1, 3, '#d93228');
    rect(ctx, hx + r - 3, hy - r - 1, 1, 3, '#d93228');
    // Head shape
    drawCirclePx(ctx, hx, hy, r + 1, INK);
    drawCirclePx(ctx, hx, hy, r, isCenter ? '#6b2833' : '#522230');
    drawCirclePx(ctx, hx, hy - 1, r * 0.72, phase2 ? '#a82c2c' : '#852d36');
    // Blazing eyes
    rect(ctx, hx - 4, hy - 2, 3, 2, phase2 ? '#ffffff' : '#ffd84d');
    rect(ctx, hx + 1, hy - 2, 3, 2, phase2 ? '#ffffff' : '#ffd84d');
    // Snarling fanged snout
    rect(ctx, hx - 3, hy + 2, 6, 4, INK);
    rect(ctx, hx - 2, hy + 3, 4, 2, '#ff5926');
    px(ctx, hx - 2, hy + 2, '#ffffff');
    px(ctx, hx + 1, hy + 2, '#ffffff');
  };

  drawHead(10, 15 + (frame % 2), 6, false);
  drawHead(36, 15 + ((frame + 1) % 2), 6, false);
  drawHead(23, 12 + (frame % 2), 7, true);
  return c;
}

function bakeManaBeast(flap, phase2) {
  const { c, ctx } = makeCanvas(60, 52);
  const cx = 30, cy = 26;
  const wy = flap ? -5 : 4;

  // Sweeping iridescent astral wings (Left & Right)
  for (const side of [-1, 1]) {
    // Wing outline
    for (let i = 0; i < 4; i++) {
      const wx = cx + side * (11 + i * 4.5);
      const y0 = cy - 4 + wy + i * 1.5;
      drawEllipsePx(ctx, wx, y0, 5.5, 9 - i * 1.2, INK);
    }
    // Wing radiant rainbow/cyan-violet feathers
    const cols = phase2
      ? ['#ff78c4', '#8cf4ff', '#ffd84d', '#b8ffff']
      : ['#5e45a8', '#3ec5e6', '#8cf4ff', '#f4d06f'];
    for (let i = 0; i < 4; i++) {
      const wx = cx + side * (11 + i * 4.5);
      const y0 = cy - 4 + wy + i * 1.5;
      drawEllipsePx(ctx, wx, y0, 4.3, 7.6 - i * 1.1, cols[i]);
      drawEllipsePx(ctx, wx, y0 - 2, 2.6, 4.0 - i * 0.5, '#ffffff');
    }
  }

  // Serpentine astral tail
  drawEllipsePx(ctx, cx, 42, 6, 7, INK);
  drawEllipsePx(ctx, cx, 42, 4.5, 5.5, '#6d54b8');
  drawEllipsePx(ctx, cx, 45, 5, 2.5, '#8cf4ff');

  // Celestial pearlescent-violet dragon torso
  drawEllipsePx(ctx, cx, cy + 4, 11, 12, INK);
  drawEllipsePx(ctx, cx, cy + 4, 9.5, 10.5, '#594299');
  drawEllipsePx(ctx, cx, cy + 3, 7.5, 8.5, '#8c72d4');
  // Golden chest armor scales
  drawEllipsePx(ctx, cx, cy + 5, 5, 6.5, '#f4d06f');
  // Glowing Mana Core Crystal!
  drawCirclePx(ctx, cx, cy + 4, 3.6, '#5ce1e6');
  drawCirclePx(ctx, cx, cy + 4, 2.2, '#ffffff');

  // Regal horned Astral Dragon Head
  // Golden antlers/horns
  rect(ctx, cx - 9, 4, 3, 8, INK);
  rect(ctx, cx - 8, 5, 2, 6, '#ffd84d');
  rect(ctx, cx + 6, 4, 3, 8, INK);
  rect(ctx, cx + 6, 5, 2, 6, '#ffd84d');
  // Starlight mane
  drawCirclePx(ctx, cx, 14, 9.5, INK);
  drawCirclePx(ctx, cx, 14, 8.2, phase2 ? '#ffd84d' : '#8cf4ff');
  // Dragon face
  drawEllipsePx(ctx, cx, 15, 7, 6.5, INK);
  drawEllipsePx(ctx, cx, 15, 5.8, 5.3, '#c8d6f5');
  drawEllipsePx(ctx, cx, 13.5, 4.5, 3.5, '#f2f7ff');
  // Glowing astral cyan/gold eyes
  rect(ctx, cx - 4, 14, 3, 2, INK);
  rect(ctx, cx + 1, 14, 3, 2, INK);
  rect(ctx, cx - 3, 14, 2, 2, phase2 ? '#ff66b2' : '#5ce1e6');
  rect(ctx, cx + 1, 14, 2, 2, phase2 ? '#ff66b2' : '#5ce1e6');
  px(ctx, cx - 3, 14, '#ffffff');
  px(ctx, cx + 1, 14, '#ffffff');
  // Forehead astral gem
  rect(ctx, cx - 1, 10, 2, 3, '#ffd84d');
  px(ctx, cx, 11, '#ffffff');
  return c;
}

function bakeBossBank() {
  const ck0 = bakeChickenKing(false), ck1 = bakeChickenKing(true);
  const tr0 = bakeElderTreant(false), tr1 = bakeElderTreant(true);
  const ibA0 = bakeIronBeetle('armored', 0), ibA1 = bakeIronBeetle('armored', 1);
  const ibC0 = bakeIronBeetle('cracked', 0), ibC1 = bakeIronBeetle('cracked', 1);
  const ibR0 = bakeIronBeetle('roll', 0), ibR1 = bakeIronBeetle('roll', 1);
  const cb0 = bakeCerberus(0, false), cb1 = bakeCerberus(1, false);
  const cbP0 = bakeCerberus(0, true), cbP1 = bakeCerberus(1, true);
  const mb0 = bakeManaBeast(false, false), mb1 = bakeManaBeast(true, false);
  const mbP0 = bakeManaBeast(false, true), mbP1 = bakeManaBeast(true, true);

  return {
    chicken_king: { frames: [ck0, ck1], white: [bakeWhite(ck0), bakeWhite(ck1)] },
    elder_treant: { frames: [tr0, tr1], white: [bakeWhite(tr0), bakeWhite(tr1)] },
    iron_beetle: {
      armored: [ibA0, ibA1], armoredW: [bakeWhite(ibA0), bakeWhite(ibA1)],
      cracked: [ibC0, ibC1], crackedW: [bakeWhite(ibC0), bakeWhite(ibC1)],
      roll: [ibR0, ibR1], rollW: [bakeWhite(ibR0), bakeWhite(ibR1)],
    },
    sea_serpent: bakeSeaSerpentParts(),
    cerberus: {
      p1: [cb0, cb1], p1W: [bakeWhite(cb0), bakeWhite(cb1)],
      p2: [cbP0, cbP1], p2W: [bakeWhite(cbP0), bakeWhite(cbP1)],
    },
    mana_beast: {
      p1: [mb0, mb1], p1W: [bakeWhite(mb0), bakeWhite(mb1)],
      p2: [mbP0, mbP1], p2W: [bakeWhite(mbP0), bakeWhite(mbP1)],
    },
  };
}

// ============================================================================
// 6. PROPS, PICKUPS & ICONS PRE-BAKER
// ============================================================================

function bakePropBank() {
  const props = {};

  // Chest closed
  {
    const { c, ctx } = makeCanvas(16, 16);
    rect(ctx, 1, 3, 14, 12, INK);
    rect(ctx, 2, 4, 12, 4, '#c48042');
    rect(ctx, 2, 4, 12, 1, '#e8ad6b');
    rect(ctx, 2, 8, 12, 6, '#8f5228');
    // Gold straps & clasp
    rect(ctx, 4, 4, 2, 10, '#f4d06f');
    rect(ctx, 10, 4, 2, 10, '#f4d06f');
    rect(ctx, 2, 8, 12, 1, INK);
    rect(ctx, 7, 7, 2, 3, '#ffd84d');
    px(ctx, 7, 7, '#ffffff');
    props.chest_closed = c;
  }

  // Chest open
  {
    const { c, ctx } = makeCanvas(16, 16);
    rect(ctx, 1, 1, 14, 14, INK);
    rect(ctx, 2, 2, 12, 4, '#a66835');
    rect(ctx, 2, 6, 12, 3, '#331c29'); // Dark open interior
    rect(ctx, 2, 9, 12, 5, '#8f5228');
    rect(ctx, 4, 9, 2, 5, '#d49a35');
    rect(ctx, 10, 9, 2, 5, '#d49a35');
    props.chest_open = c;
  }

  // Pushable Boulder
  {
    const { c, ctx } = makeCanvas(16, 16);
    drawCirclePx(ctx, 8, 8.5, 7.2, INK);
    drawCirclePx(ctx, 8, 8.5, 6.1, '#756658');
    drawCirclePx(ctx, 7, 7.2, 4.8, '#9e8e7b');
    drawCirclePx(ctx, 6, 5.8, 2.5, '#c4b5a2');
    // Carved push-rune + moss patch
    px(ctx, 8, 7, '#f4d06f');
    px(ctx, 7, 8, '#f4d06f');
    px(ctx, 9, 8, '#f4d06f');
    px(ctx, 8, 9, '#f4d06f');
    px(ctx, 11, 5, '#3ca34b');
    px(ctx, 12, 6, '#63c74d');
    props.boulder = c;
  }

  // Crystal switch (off & on)
  for (const on of [false, true]) {
    const { c, ctx } = makeCanvas(16, 18);
    // Pedestal
    rect(ctx, 3, 12, 10, 5, INK);
    rect(ctx, 4, 13, 8, 3, '#828d9c');
    rect(ctx, 4, 13, 8, 1, '#b8c4d4');
    // Faceted crystal obelisk
    rect(ctx, 5, 3, 6, 10, INK);
    rect(ctx, 6, 1, 4, 3, INK);
    rect(ctx, 6, 4, 4, 8, on ? '#4ee67e' : '#53627a');
    rect(ctx, 7, 2, 2, 10, on ? '#b8ff9e' : '#7b8da8');
    if (on) {
      px(ctx, 7, 4, '#ffffff');
      px(ctx, 8, 6, '#fff6b0');
    }
    props[on ? 'crystal_switch_on' : 'crystal_switch_off'] = c;
  }

  // Tide orb (off & on)
  for (const on of [false, true]) {
    const { c, ctx } = makeCanvas(16, 18);
    rect(ctx, 3, 12, 10, 5, INK);
    rect(ctx, 4, 13, 8, 3, '#4c7ca8');
    rect(ctx, 4, 13, 8, 1, '#8cc0e6');
    drawCirclePx(ctx, 8, 7, 5.2, INK);
    drawCirclePx(ctx, 8, 7, 4.1, on ? '#28a8c4' : '#2a3d59');
    drawCirclePx(ctx, 7, 6, 2.7, on ? '#7cf4ff' : '#4a6285');
    if (on) px(ctx, 6, 5, '#ffffff');
    props[on ? 'tide_orb_on' : 'tide_orb_off'] = c;
  }

  // Brazier (off & 3-frame animated on)
  {
    const { c, ctx } = makeCanvas(16, 18);
    rect(ctx, 3, 8, 10, 9, INK);
    rect(ctx, 4, 9, 8, 4, '#594b5e');
    rect(ctx, 5, 13, 6, 3, '#3b3040');
    rect(ctx, 4, 8, 8, 2, '#29202e'); // Dark coals
    props.brazier_off = c;
  }
  props.brazier_on = [0, 1, 2].map(f => {
    const { c, ctx } = makeCanvas(16, 18);
    ctx.drawImage(props.brazier_off, 0, 0);
    // Roaring flame
    const h = 4 + (f % 2);
    drawCirclePx(ctx, 8, 7, 4, '#d92b2b');
    drawCirclePx(ctx, 8 + (f - 1), 6 - (f % 2), 3, '#ff8826');
    drawCirclePx(ctx, 8, 7, 2, '#fff07a');
    px(ctx, 8, 7 - h + 2, '#ffffff');
    return c;
  });

  // Torch (3-frame animated)
  props.torch = [0, 1, 2].map(f => {
    const { c, ctx } = makeCanvas(16, 18);
    rect(ctx, 6, 9, 4, 8, INK);
    rect(ctx, 7, 10, 2, 6, '#754223');
    rect(ctx, 5, 8, 6, 3, '#4a4e5c');
    drawCirclePx(ctx, 8, 6, 3.2, '#e04224');
    drawCirclePx(ctx, 8 + (f === 1 ? 1 : f === 2 ? -1 : 0), 5, 2.2, '#ffa430');
    px(ctx, 8, 5, '#fff6b0');
    return c;
  });

  // Mana crystal cluster
  {
    const { c, ctx } = makeCanvas(16, 16);
    rect(ctx, 6, 2, 4, 12, INK);
    rect(ctx, 2, 6, 5, 8, INK);
    rect(ctx, 9, 5, 5, 9, INK);
    rect(ctx, 7, 3, 2, 10, '#5ce1e6');
    px(ctx, 7, 4, '#ffffff');
    rect(ctx, 3, 7, 3, 6, '#c26eff');
    px(ctx, 4, 8, '#f0d6ff');
    rect(ctx, 10, 6, 3, 7, '#3ab5d9');
    px(ctx, 11, 7, '#b8ffff');
    props.mana_crystal = c;
  }

  return props;
}

function bakePickupBank() {
  const pal = {
    K: INK, W: '#ffffff',
    R: '#e8303b', r: '#ff7d85', d: '#9c172b',
    C: '#35bad6', c: '#8cf7ff', b: '#1b6e99',
    G: '#63c74d', g: '#b8ff78',
    Y: '#ffd84d', y: '#d49a35', o: '#8c5322',
    P: '#ff78b8', p: '#ffd0e6',
    V: '#b86bff',
  };

  const grids = {
    heart: [
      '..KK..KK..',
      '.KRRKKRRK.',
      'KRWrRRRrrK',
      'KRWrrrrrRK',
      'KRRRRRRRRK',
      '.KRRRRddK.',
      '..KRRddK..',
      '...KddK...',
      '....KK....',
    ],
    mana: [
      '....KK....',
      '...KccK...',
      '..KcWccK..',
      '.KcWCCCCK.',
      '.KCCCCCCK.',
      '.KCCbbCCK.',
      '..KbbbbK..',
      '...KKKK...',
    ],
    xp: [
      '....KK....',
      '...KggK...',
      '..KgWWgK..',
      'KKgWYYWgKK',
      '.KgWYYWgK.',
      '..KGGGGK..',
      '...KGGK...',
      '....KK....',
    ],
    candy: [
      'KK......KK',
      'KPKKKKKKPK',
      '.KPPpWWPK.',
      '.KPpWWPPK.',
      '.KPPPPPPK.',
      'KPKKKKKKPK',
      'KK......KK',
    ],
    walnut: [
      '...KKKK...',
      '..KYYYYK..',
      '.KYyWWyYK.',
      'KYyoYYoyYK',
      'KyyoYYoyyK',
      '.KooooooK.',
      '..KKKKKK..',
    ],
    gold: [
      '..KKKKKK..',
      '.KYYYYYYK.',
      'KYWWYYYYyK',
      'KYWYYyYYyK',
      'KYYYYyYYyK',
      '.KyyyyyyK.',
      '..KKKKKK..',
    ],
    ore: [
      '...KKKK...',
      '..KccVVK..',
      '.KcWCVVVK.',
      'KcWCCVVbVK',
      '.KCCVVbbK.',
      '..KbbbbK..',
      '...KKKK...',
    ],
  };

  const bank = {};
  for (const [k, g] of Object.entries(grids)) bank[k] = bakeGrid(g, pal);
  return bank;
}

function bakeIconBank() {
  const pal = {
    K: INK, W: '#ffffff',
    S: '#cfd8e6', s: '#8c96a8', D: '#4d5669',
    Y: '#ffd84d', y: '#d49a35',
    B: '#8c532b', b: '#c4854d',
    G: '#3ca34b', g: '#7ce055', d: '#1f5c35',
    C: '#35bad6', c: '#8cf7ff', L: '#1b6394',
    R: '#e03838', r: '#ff785c', F: '#ff9c30',
    P: '#ff78b8', p: '#ffd6eb',
    H: '#f7c598', h: '#d9986c', // skin
    A: '#b84c24', a: '#e67638', // hero hair
    V: '#8c68d4', v: '#c7a8ff',
  };

  const grids = {
    sword: [
      '............KKKK',
      '...........KWWCK',
      '..........KWWSCK',
      '.........KWWSSK.',
      '........KWWSSK..',
      '.......KWWSSK...',
      '......KWWSSK....',
      '..KK.KWWSSK.....',
      '..KYKWWSSK......',
      '...KYYYYK.......',
      '...KBBYK........',
      '..KBBK.KK.......',
      '.KYBK...........',
      '.KKK............',
      '................',
      '................',
    ],
    boomerang: [
      '......KKKKKK....',
      '....KKgGGGGgKK..',
      '...KgGGYYYYGGgK.',
      '..KGGYKKKKKKYGK.',
      '..KGYK......KK..',
      '..KGGK..........',
      '..KGGK..........',
      '..KGGK..........',
      '..KGGK..........',
      '..KGYK..........',
      '...KGYK.........',
      '....KgYK........',
      '.....KKK........',
      '................',
      '................',
      '................',
    ],
    egg_launcher: [
      '................',
      '........KKKKK...',
      '.......KYYYYYK..',
      '....KKKYWWYYYYK.',
      '..KKbbKYYYYYyyK.',
      '.KbBBbKyyyyyyK..',
      'KBBBBBBBBKKKK...',
      'KBBYYBBBBBBK....',
      '.KBBBBBBbBK.....',
      '..KKKKKBBBKK....',
      '.....KBBBBBK....',
      '.....KBBKKBK....',
      '......KK..KK....',
      '................',
      '................',
      '................',
    ],
    fireball: [
      '.......KK.......',
      '......KRRK......',
      '....KKRFFRKK....',
      '...KRFFYYFFRK...',
      '..KRFYYWWYYFRK..',
      '.KRFFYWWWWYFFRK.',
      '.KRFYYWWWWYYFRK.',
      '.KRFFYYWWYYFFRK.',
      '..KRFFFYYFFFRK..',
      '...KRRFFFFRRK...',
      '....KKRRRRKK....',
      '.....K.KK.K.....',
      '................',
      '................',
      '................',
      '................',
    ],
    frost_nova: [
      '.......KK.......',
      '......KccK......',
      '..KK..KWWK..KK..',
      '..KcKKKccKKKcK..',
      '...KcWWccWWcK...',
      '....KccWWccK....',
      'KKccKWcWWcWKccKK',
      'KccWWcWWWWcWWccK',
      'KKccKWcWWcWKccKK',
      '....KccWWccK....',
      '...KcWWccWWcK...',
      '..KcKKKccKKKcK..',
      '..KK..KWWK..KK..',
      '......KccK......',
      '.......KK.......',
      '................',
    ],
    heal_light: [
      '......KKKK......',
      '.....KYYYYK.....',
      '.....KYWWYK.....',
      '.....KYWWYK.....',
      '.....KYWWYK.....',
      '.KKKKKYWWYKKKKK.',
      'KYYYYYYWWYYYYYYK',
      'KYWWWWWWWWWWWWYK',
      'KYWWWWWWWWWWWWYK',
      'KYYYYYYWWYYYYYYK',
      '.KKKKKYWWYKKKKK.',
      '.....KYWWYK.....',
      '.....KYWWYK.....',
      '.....KYWWYK.....',
      '.....KYYYYK.....',
      '......KKKK......',
    ],
    candy: [
      '................',
      '................',
      '..KK........KK..',
      '.KPPK.KKKK.KPPK.',
      '.KPPPKPPPPKPPPK.',
      '..KPPpWWWWpPPK..',
      '..KPpWWWWPPpPK..',
      '..KPWWPPPPWWPK..',
      '..KPPPPPPPPPPK..',
      '.KPPPKPPPPKPPPK.',
      '.KPPK.KKKK.KPPK.',
      '..KK........KK..',
      '................',
      '................',
      '................',
      '................',
    ],
    walnut: [
      '................',
      '.....KKKKKK.....',
      '...KKYYYYYYKK...',
      '..KYYyWWWWyYYK..',
      '.KYYybYYYYbyYYK.',
      '.KYybbYYYYbbyYK.',
      'KYybbYYYYYYbbyYK',
      'KYybbYYYYYYbbyYK',
      '.KYybbYYYYbbyYK.',
      '.KyybbYYYYbbyyK.',
      '..KbbbbbbbbbbK..',
      '...KKbbbbbbKK...',
      '.....KKKKKK.....',
      '................',
      '................',
      '................',
    ],
    seal_earth: [
      '.....KKKKKK.....',
      '...KKYYYYYYKK...',
      '..KYYggggggYYK..',
      '.KYggWWggggggYK.',
      '.KYgWGGGGGGGGYK.',
      'KYggGGgGGgGGGGYK',
      'KYggGGggggGGGGYK',
      'KYggGGgGGgGGGGYK',
      'KYggggGGGGddddYK',
      '.KYgggGGGGdddYK.',
      '.KYddddddddddYK.',
      '..KYYddddddYYK..',
      '...KKYYYYYYKK...',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    seal_water: [
      '.....KKKKKK.....',
      '...KKYYYYYYKK...',
      '..KYYccccccYYK..',
      '.KYccWWccccccYK.',
      '.KYcWCCCCCCCCYK.',
      'KYccCCcWWcCCCCYK',
      'KYccCCWWWWCCCCYK',
      'KYccCCcCCcCCCCYK',
      'KYccccCCCCLLLLYk'.replace('k', 'K'),
      '.KYcccCCCCLLLYK.',
      '.KYLLLLLLLLLLYK.',
      '..KYYLLLLLLYYK..',
      '...KKYYYYYYKK...',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    seal_fire: [
      '.....KKKKKK.....',
      '...KKYYYYYYKK...',
      '..KYYFFFFFFYYK..',
      '.KYFFWWFFFFFFYK.',
      '.KYFWFFYYFFFFYK.',
      'KYFFFFYWWYFFFFYK',
      'KYFFFRYWWYRFFFYK',
      'KYFFRRRYYRRRFFYK',
      'KYFFRRRRRRRRRFYK',
      '.KYRRRRRRRRRRYK.',
      '.KYRRRRRRRRRRYK.',
      '..KYYRRRRRRYYK..',
      '...KKYYYYYYKK...',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    hero_portrait: [
      'KKKKKKKKKKKKKKKK',
      'KLLLKKaaAAaaKLLK',
      'KLLKaAAaaAAaaKLK',
      'KLKRRRRRRRRRRKLK',
      'KLKRrRRRRRRrRKLK',
      'KLKAHHHHHHHHAkLK'.replace('k', 'K'),
      'KLKHHKHHHHKHHKLK',
      'KLKHHKHHHHKHHKLK',
      'KLKHHhHHHHhHHKLK',
      'KLK.KHHHHHHK.KLK',
      'KLLKYYGGGGYYKLLK',
      'KLKRRKGGGGKRRKLK',
      'KLKRRKggGGKRRKLK',
      'KLKKKKBBBBKKKKLK',
      'KLLLLLLLLLLLLLLK',
      'KKKKKKKKKKKKKKKK',
    ],
    elder_portrait: [
      'KKKKKKKKKKKKKKKK',
      'KdddKggggggKdddK',
      'KddKgGYYYYGgKddK',
      'KdKGGHHHHHHGGKdK',
      'KdKGHKHHHHKHGKdK',
      'KdKWWWWWWWWWWKdK',
      'KdKWWSSSSSSWWKdK',
      'KdKWWWWWWWWWWKdK',
      'KdKKWWWWWWWWKKdK',
      'KdKGGWWWWWWGGKdK',
      'KdKgGWWWWWWGgKdK',
      'KdKGGdWWWWdGGKdK',
      'KdKGGdYYYYdGGKdK',
      'KdKddGGGGGGddKdK',
      'KddddddddddddddK',
      'KKKKKKKKKKKKKKKK',
    ],
    baker_portrait: [
      'KKKKKKKKKKKKKKKK',
      'KbbbKWWWWWWKbbbK',
      'KbbKWWWWWWWWKbbK',
      'KbKWWSSSSSSWWKbK',
      'KbKKWWWWWWWWKKbK',
      'KbKKHHHHHHHHKKbK',
      'KbKHHKHHHHKHHKbK',
      'KbKHrHHHHHHrHKbK',
      'KbK.KHHHHHHK.KbK',
      'KbKWWWYYYYWWWKbK',
      'KbKWWWRRRRWWWKbK',
      'KbKWWRrrrrRWWKbK',
      'KbKWWWRRRRWWWKbK',
      'KbKWWWWWWWWWWKbK',
      'KbbbbbbbbbbbbbbK',
      'KKKKKKKKKKKKKKKK',
    ],
    smith_portrait: [
      'KKKKKKKKKKKKKKKK',
      'KDDDKBBBBBBKDDDK',
      'KDDKRRRRRRRRKDDK',
      'KDKBHHHHHHHHBKDK',
      'KDKHHKHHHHKHHKDK',
      'KDKHHKHHHHKHHKDK',
      'KDKBBBBBBBBBBKDK',
      'KDKBbBBBBBBbBKDK',
      'KDKBBBBBBBBBBKDK',
      'KDKKBBBBBBBBKKDK',
      'KDKHHDDDDDDHHKDK',
      'KDKHHDSSSSDHHDKK'.replace('DKK', 'KDK'),
      'KDKHHDDDDDDHHKDK',
      'KDKhhDDYYDDhhKDK',
      'KDDDDDDDDDDDDDDK',
      'KKKKKKKKKKKKKKKK',
    ],
    // Bonus utility icons for Skill Tree / HUD
    blade: [
      '............KKKK',
      '...........KWWYK',
      '..........KWWSYK',
      '.........KWWSSK.',
      '........KWWSSK..',
      '.......KWWSSK...',
      '......KWWSSK....',
      '.....KWWSSK.....',
      '....KRRRRK......',
      '...KYYYYK.......',
      '..KBBYK.........',
      '.KYBK...........',
      '.KKK............',
      '................',
      '................',
      '................',
    ],
    vitality: [
      '................',
      '..KKKK....KKKK..',
      '.KRRRRK..KRRRRK.',
      'KRWWRRRKKRRRRRRK',
      'KRWrrrrrrrrrRRRK',
      'KRRRRRRRRRRRRRRK',
      'KRRRRRRRRRRRRRRK',
      '.KRRRRRRRRRRRRK.',
      '..KRRRRRRRRRRK..',
      '...KRRRRRRRRK...',
      '....KRRRRRRK....',
      '.....KRRRRK.....',
      '......KRRK......',
      '.......KK.......',
      '................',
      '................',
    ],
    arcane: [
      '.......KK.......',
      '......KvvK......',
      '.....KvWWvK.....',
      '....KvWccWvK....',
      '...KvWccccWvK...',
      '..KvvccccccvvK..',
      '.KVVcWWccWWcVVK.',
      'KVVVccccccccVVVK',
      '.KVVVccccccVVVK.',
      '..KVVVVccVVVVK..',
      '...KVVVVVVVVK...',
      '....KKVVVVKK....',
      '......KKKK......',
      '................',
      '................',
      '................',
    ],
  };

  const bank = {};
  for (const [k, g] of Object.entries(grids)) bank[k] = bakeGrid(g, pal, 16, 16);
  return bank;
}

// ============================================================================
// MAIN EXPORT: createSpriteBank()
// ============================================================================

export function createSpriteBank() {
  const tiles = bakeAllTiles();
  const hero = bakeHeroBank();
  const npcs = bakeNPCBank();
  const enemies = bakeEnemyBank();
  const bosses = bakeBossBank();
  const props = bakePropBank();
  const pickups = bakePickupBank();
  const icons = bakeIconBank();

  function dirToAngle(dir) {
    if (dir === 'right') return 0;
    if (dir === 'down') return Math.PI * 0.5;
    if (dir === 'left') return Math.PI;
    return -Math.PI * 0.5;
  }

  // --------------------------------------------------------------------------
  // 1. drawTile(ctx, tileId, dx, dy, theme, animFrame, map, tx, ty)
  // --------------------------------------------------------------------------
  function drawTile(ctx, tileId, dx, dy, theme = 'overworld', animFrame = 0, map = null, tx = null, ty = null) {
    const th = tiles.themed[theme] || tiles.themed.overworld;
    const sh = tiles.shared;
    const x = dx | 0;
    const y = dy | 0;
    const gx = tx != null ? (tx | 0) : (x >> 4);
    const gy = ty != null ? (ty | 0) : (y >> 4);
    const af = Math.floor(animFrame || 0);
    const f4 = (af >> 2) & 3; // lively 3 fps water/mana/lava shimmer
    const f2 = (af >> 3) & 1; // gentle meadow/flower breeze sway
    const hashSeed = ((gx * 17 + gy * 31) ^ (gx * 7)) & 255;
    const v8 = hashSeed & 7;
    const v4 = hashSeed & 3;
    const v2 = hashSeed & 1;

    const rows = map && map.tiles ? map.tiles : null;
    const tileAt = (cx, cy, fb) => {
      if (!rows || cy < 0 || cy >= rows.length) return fb;
      const r = rows[cy];
      if (!r || cx < 0 || cx >= r.length) return fb;
      return r[cx];
    };
    const isGrassLike = (t) =>
      t === T.GRASS || t === T.GRASS_FLOWER || t === T.GRASS_TALL || t === T.TREE || t === T.SIGN;
    const isWaterLike = (t) =>
      t === T.WATER || t === T.BRIDGE || t === T.CRYSTAL_BRIDGE_OFF || t === T.CRYSTAL_BRIDGE_ON;
    const isTallCaster = (t) =>
      t === T.HOUSE_WALL || t === T.CLIFF || t === T.STONE_WALL || t === T.GATE_CLOSED || t === T.PILLAR;

    let img = null;
    switch (tileId) {
      case T.GRASS:
        img = sh.grass[v8];
        break;
      case T.GRASS_FLOWER:
        img = sh.grassFlower[v4][f2];
        break;
      case T.GRASS_TALL:
        img = sh.grassTall[v4][f2];
        break;
      case T.PATH: {
        let m = 0;
        if (rows) {
          if (isGrassLike(tileAt(gx, gy - 1, -1))) m |= 1;
          if (isGrassLike(tileAt(gx + 1, gy, -1))) m |= 2;
          if (isGrassLike(tileAt(gx, gy + 1, -1))) m |= 4;
          if (isGrassLike(tileAt(gx - 1, gy, -1))) m |= 8;
        }
        img = sh.path[m][v2];
        break;
      }
      case T.SAND: {
        let m = 0;
        if (rows) {
          if (isGrassLike(tileAt(gx, gy - 1, -1))) m |= 1;
          if (isGrassLike(tileAt(gx + 1, gy, -1))) m |= 2;
          if (isGrassLike(tileAt(gx, gy + 1, -1))) m |= 4;
          if (isGrassLike(tileAt(gx - 1, gy, -1))) m |= 8;
        }
        ctx.drawImage(sh.sand[m][v2], x, y);
        // Soft damp golden wet-sand strip where bordering river water
        if (rows) {
          ctx.fillStyle = 'rgba(155, 118, 66, 0.36)';
          if (tileAt(gx, gy - 1, -1) === T.WATER) ctx.fillRect(x, y, 16, 2);
          if (tileAt(gx, gy + 1, -1) === T.WATER) ctx.fillRect(x, y + 14, 16, 2);
          if (tileAt(gx - 1, gy, -1) === T.WATER) ctx.fillRect(x, y, 2, 16);
          if (tileAt(gx + 1, gy, -1) === T.WATER) ctx.fillRect(x + 14, y, 2, 16);
        }
        return;
      }
      case T.WATER: {
        const nL = rows ? !isWaterLike(tileAt(gx, gy - 1, T.WATER)) : false;
        const eL = rows ? !isWaterLike(tileAt(gx + 1, gy, T.WATER)) : false;
        const sL = rows ? !isWaterLike(tileAt(gx, gy + 1, T.WATER)) : false;
        const wL = rows ? !isWaterLike(tileAt(gx - 1, gy, T.WATER)) : false;
        let style = 0;
        if (!nL && !eL && !sL && !wL) {
          const h = hash2(gx, gy);
          if (h < 0.085) style = 2; // emerald lily pad + pink lotus
          else if (h < 0.30) style = 1; // smooth river pebbles
        }
        ctx.drawImage(sh.water[style][f4], x, y);
        if (nL) ctx.drawImage(sh.waterEdges.n[f4], x, y);
        if (sL) ctx.drawImage(sh.waterEdges.s[f4], x, y);
        if (wL) ctx.drawImage(sh.waterEdges.w[f4], x, y);
        if (eL) ctx.drawImage(sh.waterEdges.e[f4], x, y);
        return;
      }
      case T.BRIDGE: {
        let m = 5; // fallback: north & south rails
        if (rows) {
          m = 0;
          if (tileAt(gx, gy - 1, -1) === T.WATER) m |= 1;
          if (tileAt(gx + 1, gy, -1) === T.WATER) m |= 2;
          if (tileAt(gx, gy + 1, -1) === T.WATER) m |= 4;
          if (tileAt(gx - 1, gy, -1) === T.WATER) m |= 8;
        }
        img = sh.bridge[m];
        break;
      }
      case T.TREE: {
        let m = 0;
        if (rows) {
          if (tileAt(gx, gy - 1, T.TREE) === T.TREE) m |= 1;
          if (tileAt(gx + 1, gy, T.TREE) === T.TREE) m |= 2;
          if (tileAt(gx, gy + 1, T.TREE) === T.TREE) m |= 4;
          if (tileAt(gx - 1, gy, T.TREE) === T.TREE) m |= 8;
        }
        img = sh.tree[m][v2];
        break;
      }
      case T.CLIFF: {
        let m = 0;
        if (rows) {
          if (tileAt(gx, gy - 1, T.CLIFF) === T.CLIFF) m |= 1;
          if (tileAt(gx - 1, gy, T.CLIFF) === T.CLIFF) m |= 2;
          if (tileAt(gx + 1, gy, T.CLIFF) === T.CLIFF) m |= 4;
        }
        img = sh.cliff[m];
        break;
      }
      case T.HOUSE_ROOF:
      case T.HOUSE_WALL: {
        let col = 1;
        if (rows) {
          let left = 0;
          while (left < 4 && tileAt(gx - 1 - left, gy, -1) === tileId) left++;
          let right = 0;
          while (right < 4 && tileAt(gx + 1 + right, gy, -1) === tileId) right++;
          if (left === 0 && right > 0) col = 0;
          else if (right === 0 && left > 0) col = 3;
          else if (left === 1) col = 1;
          else col = 2;
        }
        if (tileId === T.HOUSE_ROOF) {
          const isTop = rows ? tileAt(gx, gy - 1, -1) !== T.HOUSE_ROOF : true;
          img = isTop ? sh.house.roofTop[col] : sh.house.roofBot[col];
        } else {
          img = sh.house.wall[col];
        }
        break;
      }
      case T.SPRING: {
        if (rows) {
          const hasN = tileAt(gx, gy - 1, -1) === T.SPRING;
          const hasS = tileAt(gx, gy + 1, -1) === T.SPRING;
          const hasW = tileAt(gx - 1, gy, -1) === T.SPRING;
          const hasE = tileAt(gx + 1, gy, -1) === T.SPRING;
          if ((hasN || hasS) && (hasW || hasE)) {
            const qx = hasW && !hasE ? 16 : 0;
            const qy = hasN && !hasS ? 16 : 0;
            ctx.drawImage(sh.spring32[f4], qx, qy, 16, 16, x, y, 16, 16);
            return;
          }
        }
        img = sh.spring[f4];
        break;
      }
      case T.ALTAR: {
        if (rows) {
          const hasW = tileAt(gx - 1, gy, -1) === T.ALTAR;
          const hasE = tileAt(gx + 1, gy, -1) === T.ALTAR;
          if (hasW || hasE) {
            const qx = hasW && !hasE ? 16 : 0;
            ctx.drawImage(sh.altar32[f4], qx, 0, 16, 16, x, y, 16, 16);
            return;
          }
        }
        img = sh.altar[f4];
        break;
      }
      case T.STONE_FLOOR:
        img = th.stoneFloor[v4];
        break;
      case T.STONE_WALL: {
        if (rows && tileAt(gx, gy + 1, T.STONE_WALL) === T.STONE_WALL) {
          let m = 0;
          if (tileAt(gx, gy - 1, T.STONE_WALL) !== T.STONE_WALL) m |= 1;
          if (tileAt(gx + 1, gy, T.STONE_WALL) !== T.STONE_WALL) m |= 2;
          if (tileAt(gx - 1, gy, T.STONE_WALL) !== T.STONE_WALL) m |= 8;
          img = th.stoneWallCap[m];
        } else {
          img = th.stoneWallFront;
        }
        break;
      }
      case T.CHASM: {
        const n = rows ? tileAt(gx, gy - 1, T.CHASM) : T.STONE_FLOOR;
        const northEdge = n !== T.CHASM && n !== T.STONE_WALL && n !== T.SANCTUM_VOID;
        img = northEdge ? th.chasmEdge : th.chasmOpen;
        break;
      }
      case T.LAVA: {
        ctx.drawImage(sh.lava[f4], x, y);
        if (rows) {
          const isLava = (t) => t === T.LAVA || t === T.CRYSTAL_BRIDGE_OFF;
          ctx.fillStyle = '#2d1c26';
          if (!isLava(tileAt(gx, gy - 1, T.LAVA))) ctx.fillRect(x, y, 16, 2);
          if (!isLava(tileAt(gx, gy + 1, T.LAVA))) ctx.fillRect(x, y + 14, 16, 2);
          if (!isLava(tileAt(gx - 1, gy, T.LAVA))) ctx.fillRect(x, y, 2, 16);
          if (!isLava(tileAt(gx + 1, gy, T.LAVA))) ctx.fillRect(x + 14, y, 2, 16);
        }
        return;
      }
      case T.GATE_CLOSED: img = th.gateClosed; break;
      case T.GATE_OPEN: img = th.gateOpen; break;
      case T.RUNE_FLOOR: img = th.runeFloor[f4]; break;
      case T.CRYSTAL_BRIDGE_OFF: img = th.crystalBridgeOff[f4]; break;
      case T.CRYSTAL_BRIDGE_ON: img = sh.crystalBridgeOn[f4]; break;
      case T.PORTAL_EARTH: img = sh.portalEarth[f4]; break;
      case T.PORTAL_WATER: img = sh.portalWater[f4]; break;
      case T.PORTAL_FIRE: img = sh.portalFire[f4]; break;
      case T.PORTAL_EXIT: img = sh.portalExit[f4]; break;
      case T.SIGN: img = sh.sign; break;
      case T.PILLAR: img = th.pillar; break;
      case T.SANCTUM_FLOOR: img = sh.sanctumFloor[f4]; break;
      case T.SANCTUM_VOID: img = sh.sanctumVoid[v4][f4]; break;
      default: img = sh.grass[0]; break;
    }

    ctx.drawImage(img, x, y);

    // Subtle 3D SNES ambient-occlusion cast shadow along south foot of walls, cottages, cliffs & pillars
    if (
      rows &&
      (tileId === T.GRASS || tileId === T.GRASS_FLOWER || tileId === T.GRASS_TALL ||
       tileId === T.PATH || tileId === T.STONE_FLOOR || tileId === T.SANCTUM_FLOOR ||
       tileId === T.RUNE_FLOOR)
    ) {
      if (isTallCaster(tileAt(gx, gy - 1, -1))) {
        ctx.fillStyle = 'rgba(24, 20, 37, 0.24)';
        ctx.fillRect(x, y, 16, 2);
        ctx.fillStyle = 'rgba(24, 20, 37, 0.11)';
        ctx.fillRect(x, y + 2, 16, 2);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. drawHero(ctx, player, time)
  // --------------------------------------------------------------------------
  function drawSpiritOrb(ctx, sx, sy, kind, time) {
    const pulse = 1 + Math.sin(time * 9) * 0.15;
    ctx.save();
    if (kind === 'ember') {
      ctx.fillStyle = 'rgba(255, 110, 40, 0.35)';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6024';
      ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
      ctx.fillStyle = '#fff080';
      ctx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sx), Math.round(sy - 2), 1, 1);
    } else if (kind === 'aqua') {
      ctx.fillStyle = 'rgba(92, 225, 230, 0.38)';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#28a8c4';
      ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
      ctx.fillStyle = '#9efbff';
      ctx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sx - 1), Math.round(sy - 2), 1, 1);
    } else {
      ctx.fillStyle = 'rgba(110, 220, 80, 0.35)';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3ca34b';
      ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
      ctx.fillStyle = '#f4d06f';
      ctx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 2, 2);
      ctx.fillStyle = '#b8ff78';
      ctx.fillRect(Math.round(sx), Math.round(sy - 2), 1, 1);
    }
    ctx.restore();
  }

  function drawHero(ctx, player, time = 0) {
    const x = Math.round(player.x);
    const y = Math.round(player.y);
    const dir = hero[player.dir] ? player.dir : 'down';

    // Walk animation frame selection (4-step cycle: 0, 1, 0, 2)
    let frameIdx = 0;
    if (player.moving) {
      const step = Math.floor((player.animTimer || time) * 9) % 4;
      frameIdx = step === 1 ? 1 : step === 3 ? 2 : 0;
    }
    const bob = player.moving ? (frameIdx === 0 ? 0 : -1) : Math.round(Math.sin(time * 3.5) * 0.4);
    const isHurt = (player.hurtTimer || 0) > 0;
    const sprite = isHurt ? hero.white[dir][frameIdx] : hero[dir][frameIdx];

    // Collect unlocked elemental spirits for 3D orbital depth pass
    const spirits = [];
    if (player.unlockedSpirits) {
      const order = ['ember', 'aqua', 'terra'].filter(k => player.unlockedSpirits[k]);
      for (let i = 0; i < order.length; i++) {
        const ang = time * 2.6 + (i * Math.PI * 2) / order.length;
        spirits.push({
          kind: order[i],
          sx: x + Math.cos(ang) * 14,
          sy: y - 3 + Math.sin(ang) * 5,
          front: Math.sin(ang) >= 0,
        });
      }
    }

    // Ground shadow
    drawShadow(ctx, x, y + 6, 6.5, 2.8, 0.36);

    // Back orbiting spirits
    for (const sp of spirits) if (!sp.front) drawSpiritOrb(ctx, sp.sx, sp.sy, sp.kind, time);

    // Charge Aura (0..200: subtle buildup -> Lv1 Gold -> Lv2 Cyan-White!)
    const charge = player.charge || 0;
    if (charge >= 12 || player.charging) {
      ctx.save();
      const pulse = 0.85 + Math.sin(time * 16) * 0.15;
      if (charge >= 200) {
        // Lv2 Transcendent Cyan-White Mana Aura
        ctx.fillStyle = `rgba(92, 225, 230, ${0.28 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, 15 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y + 5, 13 * pulse, 5.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Rising cyan-white sparkles
        for (let i = 0; i < 4; i++) {
          const a = time * 7 + i * 1.57;
          const sx = Math.round(x + Math.cos(a) * 11);
          const sy = Math.round(y + 4 - ((time * 28 + i * 6) % 18));
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#8cf4ff';
          ctx.fillRect(sx, sy, 2, 2);
        }
      } else if (charge >= 100) {
        // Lv1 Radiant Gold Aura
        ctx.fillStyle = `rgba(255, 216, 77, ${0.26 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, 12.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd84d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(x, y + 5, 10.5 * pulse, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const a = time * 5 + i * 2.1;
          ctx.fillStyle = '#fff6b0';
          ctx.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y + 3 - ((time * 20 + i * 5) % 14)), 2, 2);
        }
      } else if (charge >= 12) {
        const frac = charge / 100;
        ctx.strokeStyle = `rgba(255, 230, 120, ${0.35 + frac * 0.4})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x, y + 5, 6 + frac * 5, 2.5 + frac * 1.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dodge roll spin with translucent cyan afterimages
    const rolling = (player.rollTimer || 0) > 0;
    if (rolling) {
      const rdx = player.rollDx || 0;
      const rdy = player.rollDy || 0;
      ctx.save();
      for (let i = 2; i >= 1; i--) {
        ctx.globalAlpha = 0.22 * (3 - i);
        ctx.drawImage(hero.white[dir][0], Math.round(x - rdx * i * 6 - 8), Math.round(y - rdy * i * 6 - 9));
      }
      ctx.globalAlpha = 1;
      ctx.translate(x, y - 1);
      ctx.rotate(time * 26 * (rdx < 0 ? -1 : 1));
      ctx.drawImage(sprite, -8, -8);
      ctx.strokeStyle = 'rgba(140, 244, 255, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    } else {
      // Normal hero draw with invulnerability blink
      const blink = (player.invulnTimer || 0) > 0 && !isHurt && (Math.floor(time * 20) % 2 === 0);
      ctx.save();
      if (blink) ctx.globalAlpha = 0.42;
      const shakeX = isHurt ? (Math.floor(time * 50) % 2 === 0 ? -1 : 1) : 0;
      ctx.drawImage(sprite, x - 8 + shakeX, y - 9 + bob);
      ctx.restore();
    }

    // Weapon Attack Visuals (Sword Slash Arc / Boomerang Throw / Golden Egg Launcher)
    if ((player.attackTimer || 0) > 0) {
      const dur = Math.max(0.05, player.attackDuration || 0.22);
      const p = Math.max(0, Math.min(1, 1 - player.attackTimer / dur));
      const baseAng = typeof player.attackAngle === 'number' ? player.attackAngle : dirToAngle(dir);
      const lv = player.attackLevel || 0;

      ctx.save();
      if (player.weapon === 'sword' || !player.weapon) {
        const isSpin = lv >= 2;
        const arcSpan = isSpin ? Math.PI * 2 : (lv === 1 ? Math.PI * 1.25 : Math.PI * 0.88);
        const radius = isSpin ? 26 : (lv === 1 ? 22 : 17);
        const startA = isSpin ? baseAng + p * Math.PI * 2 - 1.6 : baseAng - arcSpan * 0.5;
        const currA = isSpin ? baseAng + p * Math.PI * 2 : startA + arcSpan * p;

        // Glowing crescent slash trail
        const trailCol = lv >= 2 ? '#8cf4ff' : (lv === 1 ? '#ffd84d' : '#d8f4ff');
        const outerCol = lv >= 2 ? 'rgba(92,225,230,0.55)' : (lv === 1 ? 'rgba(255,180,40,0.55)' : 'rgba(130,210,255,0.42)');
        ctx.strokeStyle = outerCol;
        ctx.lineWidth = lv >= 2 ? 7 : (lv === 1 ? 5.5 : 4);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x, y - 1, radius, isSpin ? currA - 2.3 : startA, currA);
        ctx.stroke();

        ctx.strokeStyle = trailCol;
        ctx.lineWidth = lv >= 1 ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.arc(x, y - 1, radius + 1, isSpin ? currA - 1.5 : Math.max(startA, currA - 1.1), currA);
        ctx.stroke();

        // Crisp Mana Sword blade rotated at currA
        ctx.translate(x, y - 1);
        ctx.rotate(currA);
        const blen = lv >= 2 ? 22 : (lv === 1 ? 18 : 14);
        ctx.fillStyle = INK;
        ctx.fillRect(5, -2, blen + 2, 5);
        ctx.fillStyle = lv >= 2 ? '#8cf4ff' : (lv === 1 ? '#ffd84d' : '#dce8f5');
        ctx.fillRect(6, -1, blen, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(7, -1, blen - 2, 1);
        // Gold crossguard
        ctx.fillStyle = '#f4d06f';
        ctx.fillRect(4, -4, 3, 9);
      } else if (player.weapon === 'egg_launcher') {
        // Brass & Golden Egg Launcher Cannon with muzzle flash!
        const recoil = Math.sin(p * Math.PI) * 3;
        ctx.translate(x, y - 1);
        ctx.rotate(baseAng);
        ctx.fillStyle = INK;
        ctx.fillRect(3 - recoil, -4, 13, 8);
        ctx.fillStyle = '#b87638';
        ctx.fillRect(4 - recoil, -3, 11, 6);
        ctx.fillStyle = '#ffd84d';
        ctx.fillRect(5 - recoil, -2, 8, 2);
        ctx.fillStyle = '#fff099';
        ctx.fillRect(12 - recoil, -3, 3, 6);
        if (p < 0.45) {
          const r = (1 - p / 0.45) * 6;
          ctx.fillStyle = '#fff6b0';
          ctx.beginPath();
          ctx.arc(17, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (player.weapon === 'boomerang') {
        // Throw wind-up swirl
        ctx.strokeStyle = 'rgba(124, 240, 120, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y - 1, 11, baseAng - 0.8 + p * 1.4, baseAng + 0.4 + p * 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Front orbiting spirits
    for (const sp of spirits) if (sp.front) drawSpiritOrb(ctx, sp.sx, sp.sy, sp.kind, time);
  }

  // --------------------------------------------------------------------------
  // 3. drawNPC(ctx, npc, time)
  // --------------------------------------------------------------------------
  function drawNPC(ctx, npc, time = 0) {
    const x = Math.round(npc.x);
    const y = Math.round(npc.y);
    const kind = npc.sprite || npc.kind || npc.id || 'elder';
    const spr = npcs[kind] || npcs.elder;
    const bob = Math.round(Math.sin(time * 3 + x * 0.1) * 0.7);

    drawShadow(ctx, x, y + 6, 6.5, 2.6, 0.34);
    ctx.drawImage(spr, x - 8, y - 9 + bob);

    // Floating quest marker ('!' or '?')
    if (npc.marker === '!' || npc.marker === '?') {
      const my = y - 19 + Math.round(Math.sin(time * 5.5) * 1.6);
      const isTurnIn = npc.marker === '?';
      ctx.save();
      // Crisp pixel speech badge
      ctx.fillStyle = INK;
      ctx.fillRect(x - 5, my - 5, 10, 10);
      ctx.fillRect(x - 1, my + 5, 2, 2);
      ctx.fillStyle = isTurnIn ? '#249ec0' : '#f4b42c';
      ctx.fillRect(x - 4, my - 4, 8, 8);
      ctx.fillStyle = isTurnIn ? '#b8ffff' : '#fff8c4';
      if (npc.marker === '!') {
        ctx.fillRect(x - 1, my - 3, 2, 4);
        ctx.fillRect(x - 1, my + 2, 2, 1);
      } else {
        ctx.fillRect(x - 2, my - 3, 4, 1);
        ctx.fillRect(x + 1, my - 2, 1, 2);
        ctx.fillRect(x - 1, my, 2, 1);
        ctx.fillRect(x - 1, my + 2, 2, 1);
      }
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 4. drawEnemy(ctx, enemy, time)
  // --------------------------------------------------------------------------
  function drawEnemy(ctx, enemy, time = 0) {
    const x = Math.round(enemy.x);
    const y = Math.round(enemy.y);
    const kind = enemy.kind || 'rabite';
    const entry = enemies[kind] || enemies.rabite;

    const phase = (enemy.animTimer || time) + (enemy.id ? Number(enemy.id) * 0.7 : 0);
    const frame = Math.floor(phase * 5.5) % entry.frames.length;
    const isHurt = (enemy.hurtTimer || 0) > 0;
    const spr = isHurt ? entry.white[frame] : entry.frames[frame];

    const isFlying = kind === 'magma_bat' || kind === 'forest_wisp';
    const hop = isFlying
      ? -4 + Math.sin(phase * 6) * 2.5
      : -Math.abs(Math.sin(phase * 6.5)) * (kind === 'rabite' || kind === 'aqua_slime' || kind === 'mini_chick' ? 3.5 : 1.5);

    const stretch = isFlying ? 1 : 1 + Math.sin(phase * 13) * 0.06;
    const squash = 1 / stretch;
    const flipX = (enemy.vx || 0) < -4 || enemy.facing === -1;

    // Ground shadow
    drawShadow(ctx, x, y + 6, Math.max(5, spr.width * 0.38), 2.5, isFlying ? 0.25 : 0.35);

    // Subtle wisp glow
    if (kind === 'forest_wisp') {
      ctx.save();
      ctx.fillStyle = 'rgba(110, 245, 190, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y + hop - 1, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x + (isHurt ? (Math.floor(time * 50) % 2 ? -1 : 1) : 0), Math.round(y + 5 + hop));
    ctx.scale(flipX ? -squash : squash, stretch);
    ctx.drawImage(spr, -Math.floor(spr.width / 2), -spr.height);
    ctx.restore();

    // Mini HP bar when damaged
    if (enemy.maxHp > 0 && enemy.hp > 0 && enemy.hp < enemy.maxHp) {
      const bw = 16;
      const bx = x - 8;
      const by = Math.round(y - spr.height * 0.7 - 5);
      const frac = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
      ctx.fillStyle = INK;
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#4a1c24';
      ctx.fillRect(bx, by, bw, 2);
      ctx.fillStyle = frac > 0.5 ? '#63c74d' : (frac > 0.25 ? '#ffd84d' : '#e83838');
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * frac)), 2);
    }
  }

  // --------------------------------------------------------------------------
  // 5. drawBoss(ctx, boss, time)
  // --------------------------------------------------------------------------
  function drawBoss(ctx, boss, time = 0) {
    if (!boss) return;
    const x = Math.round(boss.x);
    const y = Math.round(boss.y);
    const isHurt = (boss.hurtTimer || 0) > 0;
    const phase2 = (boss.phase || 1) >= 2;
    const telegraph = boss.state === 'telegraph';
    const anim = Math.floor((boss.animTimer || time) * 6) & 1;
    const shakeX = isHurt ? (Math.floor(time * 50) % 2 ? -2 : 2) : (telegraph ? (Math.floor(time * 40) % 2 ? -1 : 1) : 0);

    // Phase 2 dramatic aura glow
    if (phase2 && boss.state !== 'dead') {
      ctx.save();
      const pulse = 0.85 + Math.sin(time * 10) * 0.15;
      const r = (boss.r || 20) + 10;
      const auraCol = boss.id === 'cerberus'
        ? `rgba(255, 65, 30, ${0.28 * pulse})`
        : boss.id === 'mana_beast'
          ? `rgba(140, 244, 255, ${0.30 * pulse})`
          : `rgba(255, 210, 70, ${0.24 * pulse})`;
      ctx.fillStyle = auraCol;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Telegraph warning ring
    if (telegraph) {
      ctx.save();
      ctx.strokeStyle = (Math.floor(time * 16) % 2 === 0) ? '#ff5544' : '#fff080';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y + 4, (boss.r || 18) + 5 + Math.sin(time * 24) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // --- SEA SERPENT (Multi-segment undulating Leviathan) ---
    if (boss.id === 'sea_serpent') {
      const sp = bosses.sea_serpent;
      const diving = boss.state === 'dive';
      ctx.save();
      if (diving) ctx.globalAlpha = 0.35;

      const segs = Array.isArray(boss.segments) && boss.segments.length > 0
        ? boss.segments
        : Array.from({ length: 6 }, (_, i) => ({
            x: x - (i + 1) * 12,
            y: y + Math.sin(time * 5 + i * 0.8) * 6,
          }));

      // Draw tail-to-head so front overlaps rear cleanly
      for (let i = segs.length - 1; i >= 0; i--) {
        const s = segs[i];
        const sx = Math.round(s.x);
        const sy = Math.round(s.y);
        // Water foam ripple around each body segment
        ctx.strokeStyle = 'rgba(133, 244, 248, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 9, 4, 0, 0, Math.PI * 2);
        ctx.stroke();

        const isTail = i === segs.length - 1;
        const img = isTail ? (isHurt ? sp.tailW : sp.tail) : (isHurt ? sp.segW : sp.seg);
        ctx.drawImage(img, sx - Math.floor(img.width / 2), sy - Math.floor(img.height / 2));
      }

      // Water ring under head
      ctx.strokeStyle = 'rgba(200, 255, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 9, 14, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      const openJaw = telegraph || boss.state === 'attack';
      const headImg = openJaw
        ? (isHurt ? sp.headOpenW : sp.headOpen)
        : (isHurt ? sp.headClosedW : sp.headClosed);
      ctx.drawImage(headImg, x - 15 + shakeX, y - 15 + Math.round(Math.sin(time * 6) * 1.5));
      ctx.restore();
      return;
    }

    // --- CHICKEN KING ---
    if (boss.id === 'chicken_king') {
      const ck = bosses.chicken_king;
      const flap = (boss.state === 'attack' || boss.state === 'telegraph') ? (Math.floor(time * 14) & 1) : anim;
      const hop = Math.abs(Math.sin(time * 6)) * -4;
      drawShadow(ctx, x, y + 13, 13, 5, 0.38);
      const img = isHurt ? ck.white[flap] : ck.frames[flap];
      ctx.save();
      ctx.translate(x + shakeX, Math.round(y + hop));
      if (boss.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -17, -18);
      ctx.restore();
    }

    // --- ELDER TREANT ---
    else if (boss.id === 'elder_treant') {
      const tr = bosses.elder_treant;
      const sway = Math.sin(time * 2.5) * 1.2;
      drawShadow(ctx, x, y + 19, 18, 6.5, 0.42);
      const img = isHurt ? tr.white[anim] : tr.frames[anim];
      ctx.drawImage(img, Math.round(x - 23 + shakeX + sway), Math.round(y - 26));
    }

    // --- IRON BEETLE ---
    else if (boss.id === 'iron_beetle') {
      const ib = bosses.iron_beetle;
      drawShadow(ctx, x, y + 13, 15, 5.5, 0.4);
      let img;
      if (boss.state === 'roll') {
        const rf = Math.floor(time * 16) & 1;
        img = isHurt ? ib.rollW[rf] : ib.roll[rf];
        ctx.save();
        ctx.translate(x + shakeX, y);
        ctx.rotate(time * 14);
        ctx.drawImage(img, -19, -19);
        ctx.restore();
      } else if (boss.armored === false) {
        img = isHurt ? ib.crackedW[anim] : ib.cracked[anim];
        ctx.drawImage(img, x - 19 + shakeX, y - 19);
      } else {
        img = isHurt ? ib.armoredW[anim] : ib.armored[anim];
        ctx.drawImage(img, x - 19 + shakeX, y - 19);
      }
    }

    // --- CERBERUS ---
    else if (boss.id === 'cerberus') {
      const cb = bosses.cerberus;
      drawShadow(ctx, x, y + 16, 19, 6, 0.42);
      const list = phase2 ? (isHurt ? cb.p2W : cb.p2) : (isHurt ? cb.p1W : cb.p1);
      const img = list[anim];
      ctx.drawImage(img, x - 23 + shakeX, Math.round(y - 21 + Math.sin(time * 7) * 1.2));
      if (phase2) {
        // Rising fiery embers around Cerberus
        for (let i = 0; i < 4; i++) {
          const ex = Math.round(x + Math.cos(time * 5 + i * 1.6) * 20);
          const ey = Math.round(y + 8 - ((time * 30 + i * 9) % 28));
          ctx.fillStyle = i % 2 === 0 ? '#fff080' : '#ff5522';
          ctx.fillRect(ex, ey, 2, 2);
        }
      }
    }

    // --- MANA BEAST ---
    else if (boss.id === 'mana_beast') {
      const mb = bosses.mana_beast;
      const hover = Math.sin(time * 3.8) * 4;
      drawShadow(ctx, x, y + 22, 20, 6, 0.3);
      // Shimmering astral halo behind dragon
      ctx.save();
      ctx.strokeStyle = phase2 ? 'rgba(255, 220, 120, 0.55)' : 'rgba(140, 244, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, Math.round(y - 4 + hover), 24 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const flap = Math.floor(time * 5) & 1;
      const list = phase2 ? (isHurt ? mb.p2W : mb.p2) : (isHurt ? mb.p1W : mb.p1);
      ctx.drawImage(list[flap], x - 30 + shakeX, Math.round(y - 26 + hover));
    }

    // Stun stars circling above boss head when stunned!
    if ((boss.stunTimer || 0) > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + i * 2.1;
        const sx = Math.round(x + Math.cos(a) * 14);
        const sy = Math.round(y - (boss.r || 18) - 4 + Math.sin(a) * 4);
        ctx.fillStyle = '#fff6b0';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6. drawProp(ctx, prop, time)
  // --------------------------------------------------------------------------
  function drawProp(ctx, prop, time = 0) {
    const x = Math.round(prop.x != null ? prop.x : (prop.tx * 16 + 8));
    const y = Math.round(prop.y != null ? prop.y : (prop.ty * 16 + 8));

    // Resolve kind cleanly whether caller passes explicit *_on/*_off or base kind + active/opened
    let kind = prop.kind || 'boulder';
    if (kind === 'chest') kind = prop.opened ? 'chest_open' : 'chest_closed';
    else if (kind === 'crystal_switch') kind = prop.active ? 'crystal_switch_on' : 'crystal_switch_off';
    else if (kind === 'tide_orb') kind = prop.active ? 'tide_orb_on' : 'tide_orb_off';
    else if (kind === 'brazier') kind = prop.active ? 'brazier_on' : 'brazier_off';

    const f3 = Math.floor(time * 9) % 3;

    // Ambient lighting glow for active/emissive props
    if (kind === 'brazier_on' || kind === 'torch') {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 140, 40, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y - 3, 14 + Math.sin(time * 14) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'crystal_switch_on') {
      ctx.save();
      ctx.fillStyle = 'rgba(110, 255, 130, 0.24)';
      ctx.beginPath();
      ctx.arc(x, y - 2, 12 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'tide_orb_on' || kind === 'mana_crystal') {
      ctx.save();
      ctx.fillStyle = 'rgba(92, 225, 230, 0.26)';
      ctx.beginPath();
      ctx.arc(x, y - 2, 12 + Math.sin(time * 7) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    let spr = props[kind];
    if (Array.isArray(spr)) spr = spr[f3];
    if (!spr) spr = props.boulder;

    drawShadow(ctx, x, y + 6, 6.5, 2.4, 0.3);
    ctx.drawImage(spr, x - Math.floor(spr.width / 2), y - Math.floor(spr.height / 2) - 1);

    // Subtle glint on closed treasure chests
    if (kind === 'chest_closed' && (Math.floor(time * 3) % 4 === 0)) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 4, 2, 1);
      ctx.fillRect(x - 2, y - 5, 1, 3);
    }
  }

  // --------------------------------------------------------------------------
  // 7. drawProjectile(ctx, proj, time)
  // --------------------------------------------------------------------------
  function drawProjectile(ctx, proj, time = 0) {
    const x = Math.round(proj.x);
    const y = Math.round(proj.y);
    const kind = proj.kind || 'fireball';
    const ang = Math.atan2(proj.vy || 0, proj.vx || 1);

    ctx.save();
    ctx.translate(x, y);

    if (kind === 'boomerang') {
      ctx.rotate(time * 24);
      // Motion blur ring
      ctx.strokeStyle = 'rgba(130, 240, 110, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 1.6);
      ctx.stroke();
      // Curved emerald-gold boomerang
      ctx.fillStyle = INK;
      ctx.fillRect(-6, -6, 9, 4);
      ctx.fillRect(-6, -3, 4, 9);
      ctx.fillStyle = '#63c74d';
      ctx.fillRect(-5, -5, 7, 2);
      ctx.fillRect(-5, -3, 2, 7);
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(0, -5, 2, 2);
      ctx.fillRect(-5, 2, 2, 2);
    } else if (kind === 'egg' || kind === 'mega_egg') {
      const mega = kind === 'mega_egg';
      const s = mega ? 1.45 : 1;
      ctx.scale(s, s);
      if (mega) {
        ctx.fillStyle = 'rgba(255, 220, 90, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(time * 14);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4b830';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff39c';
      ctx.fillRect(-2, -3, 2, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -3, 1, 1);
    } else if (kind === 'fireball') {
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255, 110, 30, 0.38)';
      ctx.beginPath();
      ctx.arc(-2, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d92b2b';
      ctx.fillRect(-7, -3, 9, 6);
      ctx.fillStyle = '#ff8826';
      ctx.fillRect(-4, -3, 8, 6);
      ctx.fillStyle = '#fff28c';
      ctx.fillRect(-1, -2, 5, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, -1, 2, 2);
    } else if (kind === 'frost_shard') {
      ctx.rotate(ang);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-2, -4);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5ce1e6';
      ctx.beginPath();
      ctx.moveTo(5.5, 0);
      ctx.lineTo(-2, -2.8);
      ctx.lineTo(-4.5, 0);
      ctx.lineTo(-2, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -1, 5, 1);
    } else if (kind === 'acorn') {
      ctx.rotate(time * 12);
      ctx.fillStyle = INK;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = '#c48542';
      ctx.fillRect(-3, -1, 6, 4);
      ctx.fillStyle = '#6b3e22';
      ctx.fillRect(-3, -3, 6, 2);
      ctx.fillStyle = '#f4d06f';
      ctx.fillRect(-1, 0, 2, 2);
    } else if (kind === 'feather') {
      ctx.rotate(ang);
      ctx.fillStyle = INK;
      ctx.fillRect(-6, -2, 12, 5);
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(-5, -1, 10, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, 0, 8, 1);
    } else if (kind === 'water_jet') {
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(92, 225, 230, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#249ec0';
      ctx.fillRect(-5, -2, 10, 4);
      ctx.fillStyle = '#ebffff';
      ctx.fillRect(-2, -1, 6, 2);
    } else if (kind === 'fire_orb') {
      const r = 4.5 + Math.sin(time * 18) * 0.8;
      ctx.fillStyle = 'rgba(255, 70, 30, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e03128';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd84d';
      ctx.beginPath();
      ctx.arc(-1, -1, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'mana_orb') {
      const r = 4.5 + Math.sin(time * 14) * 0.8;
      ctx.fillStyle = 'rgba(140, 244, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7c5ce6';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8cf4ff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -1, 2, 2);
    } else if (kind === 'spore') {
      ctx.fillStyle = 'rgba(200, 100, 240, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.fillStyle = '#c45ee6';
      ctx.fillRect(-2, -2, 4, 4);
      ctx.fillStyle = '#f8d6ff';
      ctx.fillRect(-1, -1, 2, 2);
    } else if (kind === 'rock') {
      ctx.rotate(time * 10);
      ctx.fillStyle = INK;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#827160';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = '#b5a38e';
      ctx.fillRect(-3, -3, 4, 4);
    } else {
      ctx.fillStyle = proj.color || '#ffd84d';
      ctx.beginPath();
      ctx.arc(0, 0, proj.r || 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 8. drawPickup(ctx, pickup, time)
  // --------------------------------------------------------------------------
  function drawPickup(ctx, pickup, time = 0) {
    if (typeof pickup.life === 'number' && pickup.life < 2 && (Math.floor(time * 14) % 2 === 0)) {
      return; // Despawn blink warning
    }
    const x = Math.round(pickup.x);
    const y = Math.round(pickup.y);
    const spr = pickups[pickup.kind] || pickups.gold;
    const bob = Math.round(Math.sin(time * 6 + (pickup.bob || x * 0.2)) * 2);

    drawShadow(ctx, x, y + 4, 4, 1.6, 0.3);
    ctx.drawImage(spr, x - Math.floor(spr.width / 2), y - Math.floor(spr.height / 2) - 2 + bob);

    // Subtle sparkle glint
    if ((Math.floor(time * 5 + x) % 5) === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2, y - 4 + bob, 1, 1);
    }
  }

  // --------------------------------------------------------------------------
  // 9. drawIcon(ctx, iconId, cx, cy, size)
  // --------------------------------------------------------------------------
  function drawIcon(ctx, iconId, cx, cy, size = 16) {
    const spr = icons[iconId] || pickups[iconId] || icons.sword;
    const s = Math.round(size || 16);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  return {
    drawTile,
    drawHero,
    drawNPC,
    drawEnemy,
    drawBoss,
    drawProp,
    drawProjectile,
    drawPickup,
    drawIcon,
  };
}
