// Mana Chronicle: Three Shrines — World & Dungeon Maps + Puzzle Engine
// Owned by world-architect. Strictly follows ARCHITECTURE.md contracts.

export const TILE = 16;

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

// Tiles that block walking movement
export const SOLID_TILES = new Set([
  T.WATER,
  T.TREE,
  T.CLIFF,
  T.HOUSE_WALL,
  T.HOUSE_ROOF,
  T.STONE_WALL,
  T.CHASM,
  T.LAVA,
  T.GATE_CLOSED,
  T.CRYSTAL_BRIDGE_OFF,
  T.SIGN,
  T.PILLAR,
  T.SANCTUM_VOID,
]);

// Tiles that block projectiles (WATER, CHASM, LAVA, CRYSTAL_BRIDGE_OFF, SANCTUM_VOID do NOT!)
export const FLY_BLOCK_TILES = new Set([
  T.TREE,
  T.CLIFF,
  T.HOUSE_WALL,
  T.HOUSE_ROOF,
  T.STONE_WALL,
  T.GATE_CLOSED,
  T.PILLAR,
]);

// ---------------------------------------------------------------------------
// Grid Helpers
// ---------------------------------------------------------------------------

function makeGrid(cols, rows, fillTile) {
  const tiles = new Array(rows);
  for (let r = 0; r < rows; r++) {
    tiles[r] = new Array(cols).fill(fillTile);
  }
  return tiles;
}

function setTile(tiles, tx, ty, id) {
  if (ty >= 0 && ty < tiles.length && tx >= 0 && tx < tiles[0].length) {
    tiles[ty][tx] = id;
  }
}

function fillRect(tiles, x0, y0, w, h, id) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      setTile(tiles, x, y, id);
    }
  }
}

function strokeRect(tiles, x0, y0, w, h, id) {
  for (let x = x0; x < x0 + w; x++) {
    setTile(tiles, x, y0, id);
    setTile(tiles, x, y0 + h - 1, id);
  }
  for (let y = y0; y < y0 + h; y++) {
    setTile(tiles, x0, y, id);
    setTile(tiles, x0 + w - 1, y, id);
  }
}

function cx(tx) {
  return tx * TILE + TILE / 2;
}

function cy(ty) {
  return ty * TILE + TILE / 2;
}

function makeProp(id, kind, tx, ty, extra = {}) {
  return {
    id,
    kind,
    tx,
    ty,
    x: cx(tx),
    y: cy(ty),
    active: false,
    ...extra,
  };
}

function makeChest(id, tx, ty, reward, progress) {
  return {
    id,
    tx,
    ty,
    x: cx(tx),
    y: cy(ty),
    opened: Boolean(progress?.openedChests?.[id]),
    reward,
  };
}

function makeNpc(id, name, sprite, tx, ty) {
  return {
    id,
    name,
    sprite,
    tx,
    ty,
    x: cx(tx),
    y: cy(ty),
  };
}

// Deterministic pseudo-random helper for lush natural foliage/flowers
function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// 1. OVERWORLD — Emerald Valley (64 x 48)
// ---------------------------------------------------------------------------

function buildOverworld(progress) {
  const cols = 64;
  const rows = 48;
  const tiles = makeGrid(cols, rows, T.GRASS);

  // Sprinkle lush wildflowers & tall grass across open fields
  for (let y = 2; y < rows - 2; y++) {
    for (let x = 2; x < cols - 2; x++) {
      const h = hash2(x, y);
      if (h < 0.09) tiles[y][x] = T.GRASS_FLOWER;
      else if (h < 0.22) tiles[y][x] = T.GRASS_TALL;
    }
  }

  // Outer lush forest & mountain border (2 tiles thick)
  fillRect(tiles, 0, 0, cols, 2, T.TREE);
  fillRect(tiles, 0, rows - 2, cols, 2, T.TREE);
  fillRect(tiles, 0, 0, 2, rows, T.TREE);
  fillRect(tiles, cols - 2, 0, 2, rows, T.TREE);
  // Volcanic cliffs along south-east border
  fillRect(tiles, 46, rows - 2, 18, 2, T.CLIFF);
  fillRect(tiles, cols - 2, 32, 2, 16, T.CLIFF);

  // --- Azure River flowing North-South along cols 42..44 ---
  for (let y = 2; y < rows - 2; y++) {
    const bend = y < 16 ? 0 : y < 32 ? -1 : 0;
    const rx = 43 + bend;
    setTile(tiles, rx - 2, y, T.SAND);
    setTile(tiles, rx - 1, y, T.WATER);
    setTile(tiles, rx, y, T.WATER);
    setTile(tiles, rx + 1, y, T.WATER);
    setTile(tiles, rx + 2, y, T.SAND);
  }

  // --- North-Center: Mana Sanctuary Altar (cols 26..37, rows 2..11) ---
  fillRect(tiles, 25, 2, 14, 10, T.GRASS);
  // Sacred grove frame around Altar
  fillRect(tiles, 25, 2, 14, 2, T.TREE);
  fillRect(tiles, 25, 2, 2, 8, T.TREE);
  fillRect(tiles, 37, 2, 2, 8, T.TREE);
  // Marble Altar Dais
  fillRect(tiles, 28, 4, 8, 6, T.STONE_FLOOR);
  fillRect(tiles, 29, 5, 6, 4, T.SANCTUM_FLOOR);
  setTile(tiles, 31, 6, T.ALTAR);
  setTile(tiles, 32, 6, T.ALTAR);

  // --- Central Mana Village (cols 23..40, rows 18..31) ---
  fillRect(tiles, 23, 18, 17, 13, T.GRASS);
  // Cobbled Village Square
  fillRect(tiles, 26, 21, 12, 8, T.PATH);
  // Flower borders around village square
  for (let x = 25; x <= 38; x++) {
    if (x < 30 || x > 33) {
      setTile(tiles, x, 18, T.GRASS_FLOWER);
      setTile(tiles, x, 30, T.GRASS_FLOWER);
    }
  }
  // Glowing Mana Healing Spring (2x2 center of plaza)
  fillRect(tiles, 31, 24, 2, 2, T.SPRING);

  // 4 Warm Village Cottages (each 4 wide x 3 tall: 2 rows roof, 1 row wall)
  const buildHouse = (hx, hy) => {
    fillRect(tiles, hx, hy, 4, 2, T.HOUSE_ROOF);
    fillRect(tiles, hx, hy + 2, 4, 1, T.HOUSE_WALL);
  };
  buildHouse(25, 19); // Elder's Cottage (NW plaza)
  buildHouse(35, 19); // Baker's Cottage (NE plaza)
  buildHouse(24, 27); // Villager Cottage (SW plaza)
  buildHouse(36, 26); // Blacksmith's Forge (SE plaza)
  fillRect(tiles, 35, 29, 4, 1, T.PATH); // Cobbles in front of forge

  // --- Cardinal Village Roads (2 tiles wide, guaranteed walkable) ---
  // North Road to Mana Sanctuary Altar
  fillRect(tiles, 31, 10, 2, 11, T.PATH);
  // West Road to Sunny Glade
  fillRect(tiles, 15, 24, 11, 2, T.PATH);
  // East Road across Azure River
  fillRect(tiles, 38, 24, 12, 2, T.PATH);
  // South Road to Southern Wilds
  fillRect(tiles, 31, 29, 2, 11, T.PATH);
  // Southern East-West Trail connecting Earth & Fire foothills (rows 39..40)
  fillRect(tiles, 15, 39, 36, 2, T.PATH);
  // West North-South Trail linking Whispering Grove, Sunny Glade, Earth Temple (cols 18..19)
  fillRect(tiles, 18, 15, 2, 26, T.PATH);
  // East North-South Trail linking Water Temple & Fire Temple (cols 47..48)
  fillRect(tiles, 47, 12, 2, 29, T.PATH);
  // Northern Forest Trail from Altar to Overworld Chest #1
  fillRect(tiles, 21, 11, 10, 2, T.PATH);
  fillRect(tiles, 21, 7, 2, 5, T.PATH);
  // Northern East Trail across North Bridge to Water Temple
  fillRect(tiles, 33, 12, 21, 2, T.PATH);

  // --- 3 Wooden Bridges across Azure River ---
  // North Bridge (rows 11..13)
  fillRect(tiles, 41, 11, 5, 3, T.BRIDGE);
  // Main Central East Bridge (rows 23..25)
  fillRect(tiles, 40, 23, 5, 3, T.BRIDGE);
  // South Bridge (rows 38..40)
  fillRect(tiles, 41, 38, 5, 3, T.BRIDGE);

  // --- West: Sunny Glade (Chicken King Boss Clearing, cols 4..16, rows 19..30) ---
  fillRect(tiles, 3, 18, 14, 13, T.TREE);
  fillRect(tiles, 5, 20, 11, 10, T.GRASS);
  // Golden wildflower accents inside Sunny Glade
  setTile(tiles, 6, 21, T.GRASS_FLOWER);
  setTile(tiles, 14, 21, T.GRASS_FLOWER);
  setTile(tiles, 6, 28, T.GRASS_FLOWER);
  setTile(tiles, 14, 28, T.GRASS_FLOWER);
  setTile(tiles, 10, 21, T.GRASS_FLOWER);
  // Wide eastern opening to West Trail & West Road
  fillRect(tiles, 15, 23, 5, 4, T.PATH);

  // --- North-West: Whispering Grove (Elder Treant Boss Clearing, cols 4..19, rows 3..16) ---
  fillRect(tiles, 3, 3, 17, 13, T.TREE);
  fillRect(tiles, 5, 5, 13, 10, T.GRASS);
  // Natural tall grass patches around edges of clearing
  setTile(tiles, 6, 6, T.GRASS_TALL);
  setTile(tiles, 16, 6, T.GRASS_TALL);
  setTile(tiles, 6, 13, T.GRASS_TALL);
  setTile(tiles, 16, 13, T.GRASS_TALL);
  // Wide southern entrance connecting to West Trail
  fillRect(tiles, 15, 14, 5, 3, T.PATH);

  // --- Overworld Chest #1 Alcove (North of Whispering Grove road, cols 20..23, rows 5..9) ---
  fillRect(tiles, 20, 5, 4, 5, T.GRASS);
  setTile(tiles, 20, 5, T.TREE);
  setTile(tiles, 23, 5, T.TREE);
  setTile(tiles, 21, 6, T.GRASS_FLOWER);
  setTile(tiles, 22, 6, T.GRASS_FLOWER);

  // --- South-West: Earth Temple Entrance (cols 4..17, rows 34..45) ---
  fillRect(tiles, 4, 34, 14, 11, T.GRASS);
  // Rocky cliff canyon framing the temple
  fillRect(tiles, 4, 34, 13, 2, T.CLIFF);
  fillRect(tiles, 4, 34, 3, 11, T.CLIFF);
  fillRect(tiles, 4, 43, 13, 2, T.CLIFF);
  // Ancient stone temple facade (intact!)
  fillRect(tiles, 8, 36, 8, 3, T.STONE_WALL);
  fillRect(tiles, 9, 39, 6, 4, T.STONE_FLOOR);
  // Earth Temple Portal Doorway
  setTile(tiles, 11, 38, T.PORTAL_EARTH);
  setTile(tiles, 12, 38, T.PORTAL_EARTH);
  // Clean approach path connecting courtyard to Southern Trail
  fillRect(tiles, 15, 39, 4, 2, T.PATH);

  // --- North-East: Water Temple Entrance (cols 47..60, rows 3..14) ---
  // Shimmering temple lake
  fillRect(tiles, 47, 3, 14, 11, T.WATER);
  // Sandy southern shore
  fillRect(tiles, 46, 13, 15, 2, T.SAND);
  // Temple island
  fillRect(tiles, 50, 4, 8, 6, T.STONE_FLOOR);
  fillRect(tiles, 50, 4, 8, 2, T.STONE_WALL);
  setTile(tiles, 50, 6, T.STONE_WALL);
  setTile(tiles, 57, 6, T.STONE_WALL);
  // Water Temple Portal Doorway
  setTile(tiles, 53, 5, T.PORTAL_WATER);
  setTile(tiles, 54, 5, T.PORTAL_WATER);
  // Stone causeway bridge across temple pond to Northern East Trail
  fillRect(tiles, 53, 10, 2, 4, T.BRIDGE);
  fillRect(tiles, 47, 13, 8, 2, T.PATH);

  // --- South-East: Fire Temple Entrance (cols 49..61, rows 33..45) ---
  fillRect(tiles, 49, 33, 12, 12, T.SAND);
  // Volcanic cliff rim & glowing lava pools
  fillRect(tiles, 50, 33, 11, 2, T.CLIFF);
  fillRect(tiles, 59, 33, 2, 12, T.CLIFF);
  fillRect(tiles, 50, 43, 11, 2, T.CLIFF);
  fillRect(tiles, 50, 35, 2, 3, T.LAVA);
  fillRect(tiles, 57, 35, 2, 6, T.LAVA);
  // Basalt Fire Temple facade (intact!)
  fillRect(tiles, 52, 35, 5, 2, T.STONE_WALL);
  fillRect(tiles, 52, 37, 5, 5, T.STONE_FLOOR);
  // Fire Temple Portal Doorway
  setTile(tiles, 54, 36, T.PORTAL_FIRE);
  setTile(tiles, 55, 36, T.PORTAL_FIRE);
  // Clean approach from East Trail & South Bridge
  fillRect(tiles, 47, 39, 5, 2, T.PATH);

  // --- Overworld Chest #2 Volcanic Overlook (cols 55..60, rows 23..29) ---
  fillRect(tiles, 55, 23, 6, 7, T.GRASS);
  fillRect(tiles, 56, 23, 5, 1, T.CLIFF);
  fillRect(tiles, 60, 23, 1, 7, T.CLIFF);
  fillRect(tiles, 56, 29, 5, 1, T.CLIFF);
  fillRect(tiles, 48, 25, 10, 2, T.PATH);

  // --- Decorative Tree Clusters (scenic, never blocking roads) ---
  const treeSpots = [
    [21, 18], [22, 18], [21, 19],
    [21, 29], [22, 30], [21, 31],
    [38, 16], [39, 16], [39, 17],
    [26, 33], [27, 33], [36, 33], [37, 33],
    [51, 19], [52, 19], [55, 18], [56, 18],
    [24, 42], [25, 42], [34, 42], [35, 42],
  ];
  for (const [tx, ty] of treeSpots) {
    setTile(tiles, tx, ty, T.TREE);
  }

  // --- Signposts ---
  const signs = [
    {
      tx: 29,
      ty: 27,
      text: 'Mana Village — Step into the glowing Mana Spring to heal HP/MP and save! North: Mana Altar. West: Glade & Grove. South-West: Earth Temple.',
    },
    {
      tx: 37,
      ty: 23,
      text: 'East Road across Azure River -> North-East: Water Temple. South-East: Fire Temple.',
    },
    {
      tx: 29,
      ty: 9,
      text: 'Mana Sanctuary Altar — Restore all 3 Temple Seals (Earth, Water, Fire) to open the path to the Mana Sanctum!',
    },
    {
      tx: 9,
      ty: 40,
      text: 'Earth Temple — Shrine of the Terra Seal. Heavy Charge Attacks or Egg Bombs shatter thick armor!',
    },
    {
      tx: 51,
      ty: 9,
      text: 'Water Temple — Shrine of the Aqua Seal. Awaken the 3 Tide Orbs to summon the Crystal Bridges.',
    },
    {
      tx: 52,
      ty: 41,
      text: 'Fire Temple — Shrine of the Ember Seal. Ignite all 4 Braziers to raise the Magma Drawbridge.',
    },
  ];
  for (const s of signs) {
    setTile(tiles, s.tx, s.ty, T.SIGN);
  }

  // --- Portals ---
  const portals = [
    {
      tx: 31,
      ty: 6,
      w: 2,
      h: 1,
      targetMap: 'mana_sanctum',
      targetTx: 14,
      targetTy: 18,
      label: 'Mana Sanctum',
      requiresSeals: 3,
    },
    {
      tx: 11,
      ty: 38,
      w: 2,
      h: 1,
      targetMap: 'earth_temple',
      targetTx: 18,
      targetTy: 25,
      label: 'Earth Temple',
    },
    {
      tx: 53,
      ty: 5,
      w: 2,
      h: 1,
      targetMap: 'water_temple',
      targetTx: 18,
      targetTy: 25,
      label: 'Water Temple',
    },
    {
      tx: 54,
      ty: 36,
      w: 2,
      h: 1,
      targetMap: 'fire_temple',
      targetTx: 18,
      targetTy: 25,
      label: 'Fire Temple',
    },
  ];

  // --- Village NPCs ---
  const npcs = [
    makeNpc('elder', 'Village Elder', 'elder', 27, 22),
    makeNpc('baker', 'Baker Pip', 'baker', 36, 22),
    makeNpc('smith', 'Blacksmith Gorn', 'smith', 37, 29),
  ];

  // --- Overworld Treasure Chests ---
  const chests = [
    makeChest(
      'ow_chest_grove',
      21,
      7,
      { type: 'maxhp', amount: 20, label: 'Vitality Fruit (+20 Max HP)' },
      progress
    ),
    makeChest(
      'ow_chest_cinder',
      58,
      26,
      { type: 'ore', amount: 1, label: 'Mana Crystal Ore (+1)' },
      progress
    ),
  ];

  // --- Decorative Props ---
  const props = [
    makeProp('ow_altar_torch_l', 'torch', 29, 5, { active: true }),
    makeProp('ow_altar_torch_r', 'torch', 34, 5, { active: true }),
    makeProp('ow_altar_torch_bl', 'torch', 30, 9, { active: true }),
    makeProp('ow_altar_torch_br', 'torch', 33, 9, { active: true }),
    makeProp('ow_village_torch_1', 'torch', 30, 23, { active: true }),
    makeProp('ow_village_torch_2', 'torch', 33, 23, { active: true }),
  ];

  // --- Wild Enemies (balanced across outer meadows/woods, none in Village) ---
  const enemySpawns = [
    // Western Woods & Glade approaches
    { kind: 'rabite', tx: 20, ty: 22 },
    { kind: 'rabite', tx: 19, ty: 27 },
    { kind: 'mushboom', tx: 18, ty: 16 },
    { kind: 'mushboom', tx: 18, ty: 32 },
    // Northern Road Meadows
    { kind: 'rabite', tx: 26, ty: 14 },
    { kind: 'rabite', tx: 37, ty: 14 },
    // Southern Wilds & Earth Approach
    { kind: 'rabite', tx: 26, ty: 35 },
    { kind: 'mushboom', tx: 22, ty: 39 },
    { kind: 'mushboom', tx: 29, ty: 41 },
    { kind: 'goblin', tx: 36, ty: 39 },
    // Eastern Riverbank & Temple Trails
    { kind: 'rabite', tx: 47, ty: 22 },
    { kind: 'goblin', tx: 54, ty: 20 },
    { kind: 'goblin', tx: 53, ty: 16 },
    { kind: 'goblin', tx: 54, ty: 28 },
    { kind: 'goblin', tx: 48, ty: 30 },
    { kind: 'mushboom', tx: 55, ty: 31 },
  ];

  // --- Overworld Boss Triggers ---
  const bossTriggers = [
    {
      bossId: 'chicken_king',
      tx: 10,
      ty: 24,
      arenaRect: { x: 5 * TILE, y: 20 * TILE, w: 11 * TILE, h: 10 * TILE },
      gateTiles: [],
    },
    {
      bossId: 'elder_treant',
      tx: 11,
      ty: 9,
      arenaRect: { x: 5 * TILE, y: 5 * TILE, w: 13 * TILE, h: 10 * TILE },
      gateTiles: [],
    },
  ];

  // --- Minimap Landmarks ---
  const landmarks = [
    { label: 'Mana Village', tx: 31, ty: 24, color: '#5ce1e6', icon: 'spring' },
    { label: 'Mana Altar', tx: 31, ty: 6, color: '#f4d06f', icon: 'altar' },
    { label: 'Sunny Glade', tx: 10, ty: 24, color: '#ffd166', icon: 'boss' },
    { label: 'Whispering Grove', tx: 11, ty: 9, color: '#63c74d', icon: 'boss' },
    { label: 'Earth Temple', tx: 11, ty: 38, color: '#c48a47', icon: 'earth' },
    { label: 'Water Temple', tx: 53, ty: 5, color: '#38bdf8', icon: 'water' },
    { label: 'Fire Temple', tx: 54, ty: 36, color: '#f97316', icon: 'fire' },
  ];

  return {
    id: 'overworld',
    name: 'Emerald Valley',
    subtitle: 'Overworld',
    theme: 'overworld',
    music: 'overworld',
    cols,
    rows,
    tiles,
    defaultSpawn: { x: cx(31), y: cy(27) },
    portals,
    npcs,
    signs,
    chests,
    props,
    enemySpawns,
    bossTrigger: bossTriggers[0],
    bossTriggers,
    puzzles: {},
    landmarks,
  };
}

// ---------------------------------------------------------------------------
// 2. EARTH TEMPLE — Shrine of Terra (36 x 30)
// ---------------------------------------------------------------------------

function buildEarthTemple(progress) {
  const cols = 36;
  const rows = 30;
  const tiles = makeGrid(cols, rows, T.STONE_WALL);

  const solvedAll = Boolean(progress?.solvedPuzzles?.earth_temple);
  const solvedBridge = solvedAll || Boolean(progress?.solvedPuzzles?.earth_temple_bridge);

  // --- Entrance Vestibule (cols 13..22, rows 24..28) ---
  fillRect(tiles, 13, 24, 10, 5, T.STONE_FLOOR);
  setTile(tiles, 17, 27, T.PORTAL_EXIT);
  setTile(tiles, 18, 27, T.PORTAL_EXIT);

  // Wide doorway to Lower Puzzle Hall
  fillRect(tiles, 16, 23, 4, 2, T.STONE_FLOOR);

  // --- Lower Hall: Boulder & Rune Puzzle (cols 5..30, rows 18..23) ---
  // Generous 26x6 open hall so boulders have 2+ open tiles on all sides and can NEVER soft-lock!
  fillRect(tiles, 5, 18, 26, 6, T.STONE_FLOOR);
  // Rune floor pads
  setTile(tiles, 9, 20, T.RUNE_FLOOR);
  setTile(tiles, 26, 20, T.RUNE_FLOOR);

  // --- Central Chasm (rows 16..17 across cols 2..33) ---
  fillRect(tiles, 2, 16, 32, 2, T.CHASM);
  const bridgeTiles = [
    { tx: 17, ty: 16 },
    { tx: 18, ty: 16 },
    { tx: 17, ty: 17 },
    { tx: 18, ty: 17 },
  ];
  for (const b of bridgeTiles) {
    setTile(tiles, b.tx, b.ty, solvedBridge ? T.CRYSTAL_BRIDGE_ON : T.CRYSTAL_BRIDGE_OFF);
  }

  // --- Middle Hall: Crystal Switch Chasm & Hidden Chest (cols 6..29, rows 12..15) ---
  fillRect(tiles, 6, 12, 24, 4, T.STONE_FLOOR);
  // Hidden western chest alcove (cols 2..5, rows 13..15)
  fillRect(tiles, 2, 13, 4, 3, T.STONE_FLOOR);

  // West & East Chasm Alcoves with Crystal Switch islands (only 2-tile chasm: easy ranged shot!)
  fillRect(tiles, 6, 10, 4, 2, T.CHASM);
  setTile(tiles, 7, 10, T.STONE_FLOOR); // West switch island
  setTile(tiles, 8, 10, T.STONE_FLOOR);

  fillRect(tiles, 26, 10, 4, 2, T.CHASM);
  setTile(tiles, 27, 10, T.STONE_FLOOR); // East switch island
  setTile(tiles, 28, 10, T.STONE_FLOOR);

  // Northern Boss Gate Corridor (row 10..11, cols 17..18)
  fillRect(tiles, 17, 11, 2, 1, T.STONE_FLOOR);
  const gateTiles = [
    { tx: 17, ty: 10 },
    { tx: 18, ty: 10 },
  ];
  for (const g of gateTiles) {
    setTile(tiles, g.tx, g.ty, solvedAll ? T.GATE_OPEN : T.GATE_CLOSED);
  }

  // --- Boss Chamber: Iron Beetle Lord (cols 9..26, rows 2..9) ---
  fillRect(tiles, 9, 2, 18, 8, T.STONE_FLOOR);
  // 4 Temple Pillars for cracking Iron Beetle's armor!
  setTile(tiles, 13, 4, T.PILLAR);
  setTile(tiles, 22, 4, T.PILLAR);
  setTile(tiles, 13, 7, T.PILLAR);
  setTile(tiles, 22, 7, T.PILLAR);

  // --- Signs ---
  const signs = [
    {
      tx: 15,
      ty: 25,
      text: 'Earth Temple: Push both boulders onto the glowing runes to raise the bridge! Strike the Mana Crystal between them to reset boulders anytime.',
    },
    {
      tx: 15,
      ty: 14,
      text: 'Strike both Crystal Switches across the chasms with your Wind Boomerang, Egg Launcher, or Fireball to unlock the Boss Gate!',
    },
  ];
  for (const s of signs) {
    setTile(tiles, s.tx, s.ty, T.SIGN);
  }

  // --- Props ---
  const b1Tx = solvedBridge ? 9 : 12;
  const b2Tx = solvedBridge ? 26 : 23;
  const props = [
    makeProp('earth_boulder_1', 'boulder', b1Tx, 20, {
      pushable: !solvedBridge,
      solid: true,
      active: solvedBridge,
      homeX: cx(12),
      homeY: cy(20),
    }),
    makeProp('earth_boulder_2', 'boulder', b2Tx, 20, {
      pushable: !solvedBridge,
      solid: true,
      active: solvedBridge,
      homeX: cx(23),
      homeY: cy(20),
    }),
    makeProp('earth_reset_crystal', 'mana_crystal', 17, 21, {
      role: 'reset_boulders',
      active: true,
    }),
    makeProp('earth_switch_1', 'crystal_switch', 7, 10, {
      active: solvedAll,
      targetGroup: 'boss_gate',
    }),
    makeProp('earth_switch_2', 'crystal_switch', 28, 10, {
      active: solvedAll,
      targetGroup: 'boss_gate',
    }),
    // Decorative torches
    makeProp('earth_torch_1', 'torch', 14, 27, { active: true }),
    makeProp('earth_torch_2', 'torch', 21, 27, { active: true }),
    makeProp('earth_torch_3', 'torch', 16, 11, { active: true }),
    makeProp('earth_torch_4', 'torch', 19, 11, { active: true }),
    makeProp('earth_torch_5', 'torch', 10, 3, { active: true }),
    makeProp('earth_torch_6', 'torch', 25, 3, { active: true }),
  ];

  // --- Chest (+1 SP) ---
  const chests = [
    makeChest(
      'earth_chest_sp',
      3,
      14,
      { type: 'sp', amount: 1, label: 'Skill Gem (+1 SP)' },
      progress
    ),
  ];

  // --- Enemies ---
  const enemySpawns = [
    { kind: 'mushboom', tx: 7, ty: 22 },
    { kind: 'mushboom', tx: 28, ty: 22 },
    { kind: 'golem', tx: 12, ty: 13 },
    { kind: 'golem', tx: 23, ty: 13 },
    { kind: 'mushboom', tx: 18, ty: 13 },
  ];

  // --- Boss Trigger ---
  const bossTrigger = {
    bossId: 'iron_beetle',
    tx: 18,
    ty: 5,
    arenaRect: { x: 9 * TILE, y: 2 * TILE, w: 18 * TILE, h: 8 * TILE },
    gateTiles: [
      { tx: 17, ty: 10 },
      { tx: 18, ty: 10 },
    ],
  };

  const portals = [
    {
      tx: 17,
      ty: 27,
      w: 2,
      h: 1,
      targetMap: 'overworld',
      targetTx: 11,
      targetTy: 40,
      label: 'Emerald Valley',
    },
  ];

  const landmarks = [
    { label: 'Exit', tx: 17, ty: 27, color: '#94a3b8', icon: 'exit' },
    { label: 'Boulder Runes', tx: 17, ty: 20, color: '#d97706', icon: 'puzzle' },
    { label: 'Crystal Switches', tx: 17, ty: 13, color: '#38bdf8', icon: 'puzzle' },
    { label: 'Iron Beetle', tx: 18, ty: 5, color: '#ef4444', icon: 'boss' },
  ];

  return {
    id: 'earth_temple',
    name: 'Earth Temple',
    subtitle: 'Shrine of Terra',
    theme: 'earth',
    music: 'earth',
    cols,
    rows,
    tiles,
    defaultSpawn: { x: cx(18), y: cy(25) },
    portals,
    npcs: [],
    signs,
    chests,
    props,
    enemySpawns,
    bossTrigger,
    bossTriggers: [bossTrigger],
    puzzles: {
      runes: [
        { tx: 9, ty: 20 },
        { tx: 26, ty: 20 },
      ],
      bridgeTiles,
      gateTiles,
      bridgeRaised: solvedBridge,
      gateOpened: solvedAll,
      resetCooldown: 0,
    },
    landmarks,
  };
}

// ---------------------------------------------------------------------------
// 3. WATER TEMPLE — Shrine of Aqua (36 x 30)
// ---------------------------------------------------------------------------

function buildWaterTemple(progress) {
  const cols = 36;
  const rows = 30;
  const tiles = makeGrid(cols, rows, T.STONE_WALL);

  const solvedAll = Boolean(progress?.solvedPuzzles?.water_temple);

  // Fill main central atrium cavity with shimmering temple water
  fillRect(tiles, 2, 11, 32, 13, T.WATER);

  // --- Entrance Sanctuary (cols 13..22, rows 24..28) ---
  fillRect(tiles, 13, 24, 10, 5, T.STONE_FLOOR);
  setTile(tiles, 17, 27, T.PORTAL_EXIT);
  setTile(tiles, 18, 27, T.PORTAL_EXIT);
  fillRect(tiles, 16, 22, 4, 3, T.STONE_FLOOR);

  // --- Southern Walkway connecting West, Center, and East Wings ---
  fillRect(tiles, 5, 21, 26, 3, T.STONE_FLOOR);

  // --- West Wing (cols 4..9, rows 13..22) ---
  fillRect(tiles, 4, 13, 6, 9, T.STONE_FLOOR);

  // --- Center Wing Platform (cols 14..21, rows 14..18) + South Bridge ---
  fillRect(tiles, 14, 14, 8, 5, T.STONE_FLOOR);
  fillRect(tiles, 17, 19, 2, 2, T.STONE_FLOOR);

  // --- East Wing (cols 26..31, rows 13..22) + Hidden Chest Ledge ---
  fillRect(tiles, 26, 13, 6, 9, T.STONE_FLOOR);
  fillRect(tiles, 32, 13, 2, 3, T.STONE_FLOOR); // Chest alcove at (33, 14)

  // --- Crystal Bridges ---
  const westBridgeTiles = [];
  for (let x = 10; x <= 13; x++) {
    westBridgeTiles.push({ tx: x, ty: 15 }, { tx: x, ty: 16 });
  }
  const eastBridgeTiles = [];
  for (let x = 22; x <= 25; x++) {
    eastBridgeTiles.push({ tx: x, ty: 15 }, { tx: x, ty: 16 });
  }
  const northBridgeTiles = [
    { tx: 17, ty: 11 },
    { tx: 18, ty: 11 },
    { tx: 17, ty: 12 },
    { tx: 18, ty: 12 },
    { tx: 17, ty: 13 },
    { tx: 18, ty: 13 },
  ];

  const setGroupTiles = (list, id) => {
    for (const p of list) setTile(tiles, p.tx, p.ty, id);
  };
  setGroupTiles(westBridgeTiles, solvedAll ? T.CRYSTAL_BRIDGE_ON : T.CRYSTAL_BRIDGE_OFF);
  setGroupTiles(eastBridgeTiles, solvedAll ? T.CRYSTAL_BRIDGE_ON : T.CRYSTAL_BRIDGE_OFF);
  setGroupTiles(northBridgeTiles, solvedAll ? T.CRYSTAL_BRIDGE_ON : T.CRYSTAL_BRIDGE_OFF);

  // --- Boss Gate (row 10, cols 17..18) ---
  const gateTiles = [
    { tx: 17, ty: 10 },
    { tx: 18, ty: 10 },
  ];
  for (const g of gateTiles) {
    setTile(tiles, g.tx, g.ty, solvedAll ? T.GATE_OPEN : T.GATE_CLOSED);
  }

  // --- Sunken Boss Chamber: Abyssal Sea Serpent (cols 8..27, rows 2..9) ---
  fillRect(tiles, 8, 2, 20, 8, T.STONE_FLOOR);
  // Decorative side water moats outside the boss arena walls
  fillRect(tiles, 3, 3, 4, 6, T.WATER);
  fillRect(tiles, 29, 3, 4, 6, T.WATER);

  // --- Signs ---
  const signs = [
    {
      tx: 15,
      ty: 25,
      text: 'Water Temple: Awaken the 3 Tide Orbs in the West, Center, and East wings (slash, shoot, or touch them) to raise the Crystal Bridges!',
    },
  ];
  for (const s of signs) {
    setTile(tiles, s.tx, s.ty, T.SIGN);
  }

  // --- Props (3 Tide Orbs + Torches) ---
  const props = [
    makeProp('water_orb_west', 'tide_orb', 6, 14, {
      active: solvedAll,
      targetGroup: 'west',
    }),
    makeProp('water_orb_center', 'tide_orb', 18, 16, {
      active: solvedAll,
      targetGroup: 'center',
    }),
    makeProp('water_orb_east', 'tide_orb', 29, 14, {
      active: solvedAll,
      targetGroup: 'east',
    }),
    makeProp('water_torch_1', 'torch', 14, 27, { active: true }),
    makeProp('water_torch_2', 'torch', 21, 27, { active: true }),
    makeProp('water_torch_3', 'torch', 15, 14, { active: true }),
    makeProp('water_torch_4', 'torch', 20, 14, { active: true }),
    makeProp('water_torch_5', 'torch', 9, 3, { active: true }),
    makeProp('water_torch_6', 'torch', 26, 3, { active: true }),
  ];

  // --- Hidden Chest (+1 SP) ---
  const chests = [
    makeChest(
      'water_chest_sp',
      33,
      14,
      { type: 'sp', amount: 1, label: 'Skill Gem (+1 SP)' },
      progress
    ),
  ];

  // --- Enemies ---
  const enemySpawns = [
    { kind: 'aqua_slime', tx: 7, ty: 18 },
    { kind: 'coral_crab', tx: 6, ty: 15 },
    { kind: 'aqua_slime', tx: 15, ty: 16 },
    { kind: 'aqua_slime', tx: 20, ty: 16 },
    { kind: 'coral_crab', tx: 28, ty: 18 },
    { kind: 'coral_crab', tx: 29, ty: 16 },
  ];

  // --- Rhythmic Water Jet Hazards ---
  const waterJets = [
    { tx: 6, ty: 19, x: cx(6), y: cy(19), kind: 'water_jet', period: 3.6, timer: 0.0, warnTime: 0.8, activeTime: 0.9, r: 12, dmg: 12 },
    { tx: 8, ty: 17, x: cx(8), y: cy(17), kind: 'water_jet', period: 3.6, timer: 1.8, warnTime: 0.8, activeTime: 0.9, r: 12, dmg: 12 },
    { tx: 17, ty: 20, x: cx(17), y: cy(20), kind: 'water_jet', period: 4.0, timer: 1.0, warnTime: 0.85, activeTime: 0.9, r: 12, dmg: 12 },
    { tx: 28, ty: 19, x: cx(28), y: cy(19), kind: 'water_jet', period: 3.6, timer: 0.9, warnTime: 0.8, activeTime: 0.9, r: 12, dmg: 12 },
    { tx: 27, ty: 17, x: cx(27), y: cy(17), kind: 'water_jet', period: 3.6, timer: 2.7, warnTime: 0.8, activeTime: 0.9, r: 12, dmg: 12 },
  ];

  const bossTrigger = {
    bossId: 'sea_serpent',
    tx: 18,
    ty: 5,
    arenaRect: { x: 8 * TILE, y: 2 * TILE, w: 20 * TILE, h: 8 * TILE },
    gateTiles: [
      { tx: 17, ty: 10 },
      { tx: 18, ty: 10 },
    ],
  };

  const portals = [
    {
      tx: 17,
      ty: 27,
      w: 2,
      h: 1,
      targetMap: 'overworld',
      targetTx: 53,
      targetTy: 8,
      label: 'Emerald Valley',
    },
  ];

  const landmarks = [
    { label: 'Exit', tx: 17, ty: 27, color: '#94a3b8', icon: 'exit' },
    { label: 'West Orb', tx: 6, ty: 14, color: '#38bdf8', icon: 'puzzle' },
    { label: 'Center Orb', tx: 18, ty: 16, color: '#38bdf8', icon: 'puzzle' },
    { label: 'East Orb', tx: 29, ty: 14, color: '#38bdf8', icon: 'puzzle' },
    { label: 'Sea Serpent', tx: 18, ty: 5, color: '#ef4444', icon: 'boss' },
  ];

  return {
    id: 'water_temple',
    name: 'Water Temple',
    subtitle: 'Shrine of Aqua',
    theme: 'water',
    music: 'water',
    cols,
    rows,
    tiles,
    defaultSpawn: { x: cx(18), y: cy(25) },
    portals,
    npcs: [],
    signs,
    chests,
    props,
    enemySpawns,
    bossTrigger,
    bossTriggers: [bossTrigger],
    puzzles: {
      westBridgeTiles,
      eastBridgeTiles,
      northBridgeTiles,
      gateTiles,
      westRaised: solvedAll,
      eastRaised: solvedAll,
      gateOpened: solvedAll,
      emitters: waterJets,
    },
    landmarks,
  };
}

// ---------------------------------------------------------------------------
// 4. FIRE TEMPLE — Shrine of Ember (36 x 30)
// ---------------------------------------------------------------------------

function buildFireTemple(progress) {
  const cols = 36;
  const rows = 30;
  const tiles = makeGrid(cols, rows, T.STONE_WALL);

  const solvedAll = Boolean(progress?.solvedPuzzles?.fire_temple);

  // Fill central volcanic caldera with glowing magma
  fillRect(tiles, 2, 11, 32, 13, T.LAVA);

  // --- Entrance Hall (cols 13..22, rows 24..28) ---
  fillRect(tiles, 13, 24, 10, 5, T.STONE_FLOOR);
  setTile(tiles, 17, 27, T.PORTAL_EXIT);
  setTile(tiles, 18, 27, T.PORTAL_EXIT);
  fillRect(tiles, 16, 22, 4, 3, T.STONE_FLOOR);

  // --- Volcanic Walkways & Brazier Platforms ---
  // Central Obsidian Island (cols 15..20, rows 16..23)
  fillRect(tiles, 15, 16, 6, 8, T.STONE_FLOOR);
  // West & East Connecting Bridges across Lava
  fillRect(tiles, 10, 19, 5, 3, T.STONE_FLOOR);
  fillRect(tiles, 21, 19, 5, 3, T.STONE_FLOOR);
  // West Brazier Wing (cols 4..10, rows 13..22)
  fillRect(tiles, 4, 13, 7, 10, T.STONE_FLOOR);
  // Hidden Treasure Spur on Far West (cols 2..4, rows 14..16)
  fillRect(tiles, 2, 14, 3, 3, T.STONE_FLOOR);
  // East Brazier Wing (cols 25..31, rows 13..22)
  fillRect(tiles, 25, 13, 7, 10, T.STONE_FLOOR);

  // --- Magma Drawbridge (cols 17..18, rows 11..15) ---
  const bridgeTiles = [];
  for (let y = 11; y <= 15; y++) {
    bridgeTiles.push({ tx: 17, ty: y }, { tx: 18, ty: y });
  }
  for (const b of bridgeTiles) {
    setTile(tiles, b.tx, b.ty, solvedAll ? T.CRYSTAL_BRIDGE_ON : T.CRYSTAL_BRIDGE_OFF);
  }

  // --- Boss Gate (row 10, cols 17..18) ---
  const gateTiles = [
    { tx: 17, ty: 10 },
    { tx: 18, ty: 10 },
  ];
  for (const g of gateTiles) {
    setTile(tiles, g.tx, g.ty, solvedAll ? T.GATE_OPEN : T.GATE_CLOSED);
  }

  // --- Volcanic Boss Chamber: Infernal Cerberus (cols 8..27, rows 2..9) ---
  fillRect(tiles, 8, 2, 20, 8, T.STONE_FLOOR);
  // Decorative lava moats outside boss walls
  fillRect(tiles, 3, 3, 4, 6, T.LAVA);
  fillRect(tiles, 29, 3, 4, 6, T.LAVA);

  // --- Signs ---
  const signs = [
    {
      tx: 15,
      ty: 25,
      text: 'Fire Temple: Light all 4 Sacred Braziers using Fireball, Egg Launcher, or your Sword to extend the Magma Drawbridge!',
    },
  ];
  for (const s of signs) {
    setTile(tiles, s.tx, s.ty, T.SIGN);
  }

  // --- Props (4 Unlit Braziers + Torches) ---
  const props = [
    makeProp('fire_brazier_sw', 'brazier', 7, 21, { active: solvedAll, targetGroup: 'drawbridge' }),
    makeProp('fire_brazier_nw', 'brazier', 7, 14, { active: solvedAll, targetGroup: 'drawbridge' }),
    makeProp('fire_brazier_se', 'brazier', 28, 21, { active: solvedAll, targetGroup: 'drawbridge' }),
    makeProp('fire_brazier_ne', 'brazier', 28, 14, { active: solvedAll, targetGroup: 'drawbridge' }),
    makeProp('fire_torch_1', 'torch', 14, 27, { active: true }),
    makeProp('fire_torch_2', 'torch', 21, 27, { active: true }),
    makeProp('fire_torch_3', 'torch', 15, 16, { active: true }),
    makeProp('fire_torch_4', 'torch', 20, 16, { active: true }),
    makeProp('fire_torch_5', 'torch', 9, 3, { active: true }),
    makeProp('fire_torch_6', 'torch', 26, 3, { active: true }),
  ];

  // --- Hidden Chest (+2 SP) ---
  const chests = [
    makeChest(
      'fire_chest_sp',
      3,
      15,
      { type: 'sp', amount: 2, label: 'Ancient Skill Gem (+2 SP)' },
      progress
    ),
  ];

  // --- Enemies ---
  const enemySpawns = [
    { kind: 'ember_imp', tx: 8, ty: 19 },
    { kind: 'magma_bat', tx: 6, ty: 16 },
    { kind: 'ember_imp', tx: 18, ty: 17 },
    { kind: 'magma_bat', tx: 18, ty: 21 },
    { kind: 'ember_imp', tx: 27, ty: 19 },
    { kind: 'magma_bat', tx: 29, ty: 16 },
  ];

  // --- Rhythmic Lava Geyser Hazards ---
  const lavaGeysers = [
    { tx: 12, ty: 20, x: cx(12), y: cy(20), kind: 'lava_geyser', period: 3.8, timer: 0.0, warnTime: 0.85, activeTime: 0.95, r: 13, dmg: 15 },
    { tx: 7, ty: 17, x: cx(7), y: cy(17), kind: 'lava_geyser', period: 3.8, timer: 1.9, warnTime: 0.85, activeTime: 0.95, r: 13, dmg: 15 },
    { tx: 17, ty: 19, x: cx(17), y: cy(19), kind: 'lava_geyser', period: 4.2, timer: 1.1, warnTime: 0.9, activeTime: 0.95, r: 13, dmg: 15 },
    { tx: 23, ty: 20, x: cx(23), y: cy(20), kind: 'lava_geyser', period: 3.8, timer: 0.7, warnTime: 0.85, activeTime: 0.95, r: 13, dmg: 15 },
    { tx: 28, ty: 17, x: cx(28), y: cy(17), kind: 'lava_geyser', period: 3.8, timer: 2.6, warnTime: 0.85, activeTime: 0.95, r: 13, dmg: 15 },
  ];

  const bossTrigger = {
    bossId: 'cerberus',
    tx: 18,
    ty: 5,
    arenaRect: { x: 8 * TILE, y: 2 * TILE, w: 20 * TILE, h: 8 * TILE },
    gateTiles: [
      { tx: 17, ty: 10 },
      { tx: 18, ty: 10 },
    ],
  };

  const portals = [
    {
      tx: 17,
      ty: 27,
      w: 2,
      h: 1,
      targetMap: 'overworld',
      targetTx: 54,
      targetTy: 39,
      label: 'Emerald Valley',
    },
  ];

  const landmarks = [
    { label: 'Exit', tx: 17, ty: 27, color: '#94a3b8', icon: 'exit' },
    { label: 'West Braziers', tx: 7, ty: 17, color: '#f97316', icon: 'puzzle' },
    { label: 'East Braziers', tx: 28, ty: 17, color: '#f97316', icon: 'puzzle' },
    { label: 'Cerberus', tx: 18, ty: 5, color: '#ef4444', icon: 'boss' },
  ];

  return {
    id: 'fire_temple',
    name: 'Fire Temple',
    subtitle: 'Shrine of Ember',
    theme: 'fire',
    music: 'fire',
    cols,
    rows,
    tiles,
    defaultSpawn: { x: cx(18), y: cy(25) },
    portals,
    npcs: [],
    signs,
    chests,
    props,
    enemySpawns,
    bossTrigger,
    bossTriggers: [bossTrigger],
    puzzles: {
      bridgeTiles,
      gateTiles,
      gateOpened: solvedAll,
      emitters: lavaGeysers,
      hintShown: false,
    },
    landmarks,
  };
}

// ---------------------------------------------------------------------------
// 5. MANA SANCTUM — Astral Floating Island (28 x 24)
// ---------------------------------------------------------------------------

function buildManaSanctum() {
  const cols = 28;
  const rows = 24;
  const tiles = makeGrid(cols, rows, T.SANCTUM_VOID);

  // Floating astral marble island (cols 5..22, rows 4..15)
  fillRect(tiles, 5, 4, 18, 12, T.SANCTUM_FLOOR);
  // Subtle crystal chamfer on extreme outer corners (arenaRect stays strictly inside cols 6..21, rows 5..14)
  setTile(tiles, 5, 4, T.SANCTUM_VOID);
  setTile(tiles, 22, 4, T.SANCTUM_VOID);
  setTile(tiles, 5, 15, T.SANCTUM_VOID);
  setTile(tiles, 22, 15, T.SANCTUM_VOID);

  // Southern astral causeway leading up to the arena
  fillRect(tiles, 12, 16, 4, 5, T.SANCTUM_FLOOR);
  setTile(tiles, 13, 20, T.PORTAL_EXIT);
  setTile(tiles, 14, 20, T.PORTAL_EXIT);

  const props = [
    makeProp('sanctum_crystal_nw', 'mana_crystal', 6, 5, { active: true }),
    makeProp('sanctum_crystal_ne', 'mana_crystal', 21, 5, { active: true }),
    makeProp('sanctum_crystal_sw', 'mana_crystal', 6, 14, { active: true }),
    makeProp('sanctum_crystal_se', 'mana_crystal', 21, 14, { active: true }),
    makeProp('sanctum_torch_l', 'torch', 12, 17, { active: true }),
    makeProp('sanctum_torch_r', 'torch', 15, 17, { active: true }),
  ];

  const bossTrigger = {
    bossId: 'mana_beast',
    tx: 14,
    ty: 9,
    arenaRect: { x: 6 * TILE, y: 5 * TILE, w: 16 * TILE, h: 10 * TILE },
    gateTiles: [
      { tx: 12, ty: 16 },
      { tx: 13, ty: 16 },
      { tx: 14, ty: 16 },
      { tx: 15, ty: 16 },
    ],
  };

  const portals = [
    {
      tx: 13,
      ty: 20,
      w: 2,
      h: 1,
      targetMap: 'overworld',
      targetTx: 31,
      targetTy: 8,
      label: 'Emerald Valley',
    },
  ];

  const landmarks = [
    { label: 'Return Portal', tx: 13, ty: 20, color: '#94a3b8', icon: 'exit' },
    { label: 'Mana Beast', tx: 14, ty: 9, color: '#e879f9', icon: 'boss' },
  ];

  return {
    id: 'mana_sanctum',
    name: 'Mana Sanctum',
    subtitle: 'Astral Sanctuary',
    theme: 'sanctum',
    music: 'finalboss',
    cols,
    rows,
    tiles,
    defaultSpawn: { x: cx(14), y: cy(18) },
    portals,
    npcs: [],
    signs: [],
    chests: [],
    props,
    enemySpawns: [],
    bossTrigger,
    bossTriggers: [bossTrigger],
    puzzles: {},
    landmarks,
  };
}

// ---------------------------------------------------------------------------
// 6. BOSS RUSH — Grand Colosseum Arena (26 x 22)
// ---------------------------------------------------------------------------

function buildBossRush() {
  const cols = 26;
  const rows = 22;
  const tiles = makeGrid(cols, rows, T.STONE_WALL);

  // Spacious 20x16 grand colosseum combat floor (cols 3..22, rows 3..18)
  fillRect(tiles, 3, 3, 20, 16, T.STONE_FLOOR);
  // Decorative radiant astral center emblem (walkable)
  fillRect(tiles, 11, 9, 4, 4, T.SANCTUM_FLOOR);

  // 4 Tactical Pillars (ideal for cracking Iron Beetle's armor in Boss Rush!)
  setTile(tiles, 7, 6, T.PILLAR);
  setTile(tiles, 18, 6, T.PILLAR);
  setTile(tiles, 7, 15, T.PILLAR);
  setTile(tiles, 18, 15, T.PILLAR);

  // Ceremonial torches along arena perimeter
  const props = [
    makeProp('rush_torch_nw', 'torch', 4, 4, { active: true }),
    makeProp('rush_torch_ne', 'torch', 21, 4, { active: true }),
    makeProp('rush_torch_sw', 'torch', 4, 17, { active: true }),
    makeProp('rush_torch_se', 'torch', 21, 17, { active: true }),
    makeProp('rush_torch_n1', 'torch', 11, 3, { active: true }),
    makeProp('rush_torch_n2', 'torch', 14, 3, { active: true }),
  ];

  const arenaRect = { x: 3 * TILE, y: 3 * TILE, w: 20 * TILE, h: 16 * TILE };

  const landmarks = [
    { label: 'Colosseum Center', tx: 13, ty: 10, color: '#f4d06f', icon: 'boss' },
  ];

  return {
    id: 'boss_rush',
    name: 'Colosseum of Trials',
    subtitle: 'Boss Rush Arena',
    theme: 'rush',
    music: 'boss',
    cols,
    rows,
    tiles,
    defaultSpawn: { x: cx(13), y: cy(15) },
    portals: [],
    npcs: [],
    signs: [],
    chests: [],
    props,
    enemySpawns: [],
    bossTrigger: null,
    bossTriggers: [],
    arenaRect,
    puzzles: {
      rushArenaRect: arenaRect,
      bossSpawn: { x: cx(13), y: cy(8) },
    },
    landmarks,
  };
}

// ---------------------------------------------------------------------------
// Public Map Factory
// ---------------------------------------------------------------------------

export function createMapInstance(mapId, progress = null) {
  switch (mapId) {
    case 'overworld':
      return buildOverworld(progress);
    case 'earth_temple':
      return buildEarthTemple(progress);
    case 'water_temple':
      return buildWaterTemple(progress);
    case 'fire_temple':
      return buildFireTemple(progress);
    case 'mana_sanctum':
      return buildManaSanctum(progress);
    case 'boss_rush':
      return buildBossRush(progress);
    default:
      return buildOverworld(progress);
  }
}

// ---------------------------------------------------------------------------
// Collision Queries
// ---------------------------------------------------------------------------

export function isSolidAt(map, px, py, ignoreProp = null) {
  if (!map || !map.tiles) return true;
  if (px < 0 || py < 0) return true;
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return true;

  if (SOLID_TILES.has(map.tiles[ty][tx])) return true;

  if (map.props) {
    for (let i = 0; i < map.props.length; i++) {
      const p = map.props[i];
      if (p === ignoreProp) continue;
      if (p.kind === 'boulder' || p.solid) {
        if (Math.abs(px - p.x) < 6.5 && Math.abs(py - p.y) < 6.5) {
          return true;
        }
      }
    }
  }
  return false;
}

export function isProjectileBlockedAt(map, px, py) {
  if (!map || !map.tiles) return true;
  if (px < 0 || py < 0) return true;
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return true;
  return FLY_BLOCK_TILES.has(map.tiles[ty][tx]);
}

// ---------------------------------------------------------------------------
// Puzzle & Hazard Update Helpers
// ---------------------------------------------------------------------------

function getPlayerSwingPoint(player) {
  if (!player) return null;
  let ang = player.attackAngle;
  if (typeof ang !== 'number' || Number.isNaN(ang)) {
    if (player.dir === 'up') ang = -Math.PI / 2;
    else if (player.dir === 'down') ang = Math.PI / 2;
    else if (player.dir === 'left') ang = Math.PI;
    else ang = 0;
  }
  return {
    x: player.x + Math.cos(ang) * 16,
    y: player.y + Math.sin(ang) * 16,
  };
}

function isHitByPlayerSword(player, prop, radius = 22) {
  if (!player || !(player.attackTimer > 0)) return false;
  const sw = getPlayerSwingPoint(player);
  const dx = prop.x - sw.x;
  const dy = prop.y - sw.y;
  if (dx * dx + dy * dy <= radius * radius) return true;
  const pdx = prop.x - player.x;
  const pdy = prop.y - player.y;
  return pdx * pdx + pdy * pdy <= 24 * 24;
}

function findHittingPlayerProjectile(projectiles, prop, allowedKinds = null) {
  if (!projectiles) return null;
  for (let i = 0; i < projectiles.length; i++) {
    const proj = projectiles[i];
    if (!proj || proj.owner !== 'player') continue;
    if (allowedKinds && !allowedKinds.has(proj.kind)) continue;
    const hitR = (proj.r || 6) + 12;
    const dx = proj.x - prop.x;
    const dy = proj.y - prop.y;
    if (dx * dx + dy * dy <= hitR * hitR) {
      return proj;
    }
  }
  return null;
}

function updateRhythmicEmitters(game, emitters, dt) {
  if (!emitters || !emitters.length) return;
  const player = game.player;
  for (let i = 0; i < emitters.length; i++) {
    const em = emitters[i];
    em.timer += dt;
    if (em.timer >= em.period) {
      em.timer -= em.period;
      // Only spawn active hazard when player is within audible/visible region
      if (player) {
        const dx = player.x - em.x;
        const dy = player.y - em.y;
        if (dx * dx + dy * dy > 340 * 340) continue;
      }
      if (typeof game.spawnHazard === 'function') {
        game.spawnHazard({
          x: em.x,
          y: em.y,
          r: em.r,
          kind: em.kind,
          timer: 0,
          warnTime: em.warnTime,
          activeTime: em.activeTime,
          dmg: em.dmg,
          owner: 'map',
        });
      }
    }
  }
}

function updateEarthTemplePuzzles(game, map, dt) {
  const pz = map.puzzles;
  const player = game.player;
  const projectiles = game.projectiles;

  if (pz.resetCooldown > 0) pz.resetCooldown = Math.max(0, pz.resetCooldown - dt);

  // 1. Track pushable boulders & snap onto RUNE_FLOOR pads
  const boulders = map.props.filter((p) => p.kind === 'boulder');
  const runes = pz.runes || [];
  let seatedCount = 0;

  for (const b of boulders) {
    b.tx = Math.floor(b.x / TILE);
    b.ty = Math.floor(b.y / TILE);

    if (!b.active) {
      for (const r of runes) {
        const rx = cx(r.tx);
        const ry = cy(r.ty);
        const occupied = boulders.some((other) => other !== b && other.active && other.tx === r.tx && other.ty === r.ty);
        if (occupied) continue;
        if (Math.hypot(b.x - rx, b.y - ry) <= 10) {
          b.x = rx;
          b.y = ry;
          b.tx = r.tx;
          b.ty = r.ty;
          b.active = true;
          b.pushable = false;
          game.audio?.playSfx?.('puzzleChime');
          game.spawnBurst?.(rx, ry, '#f4d06f', 16, 65);
          game.spawnFloatText?.(rx, ry - 12, 'RUNE LIT!', '#f4d06f', 1.1);
          break;
        }
      }
    }
    if (b.active) seatedCount++;
  }

  // Reset Crystal (allows resetting un-seated boulders anytime)
  const resetCrystal = map.props.find((p) => p.role === 'reset_boulders');
  if (resetCrystal && !pz.bridgeRaised && pz.resetCooldown <= 0) {
    const hitReset =
      isHitByPlayerSword(player, resetCrystal, 20) ||
      Boolean(findHittingPlayerProjectile(projectiles, resetCrystal));
    if (hitReset) {
      pz.resetCooldown = 0.8;
      let movedAny = false;
      for (const b of boulders) {
        if (!b.active && typeof b.homeX === 'number') {
          if (Math.hypot(b.x - b.homeX, b.y - b.homeY) > 4) {
            b.x = b.homeX;
            b.y = b.homeY;
            b.tx = Math.floor(b.x / TILE);
            b.ty = Math.floor(b.y / TILE);
            game.spawnBurst?.(b.x, b.y, '#5ce1e6', 12, 55);
            movedAny = true;
          }
        }
      }
      if (movedAny) {
        game.audio?.playSfx?.('puzzleChime');
        game.addToast?.('Boulders reset to starting pedestals!', '#5ce1e6');
      }
    }
  }

  // Open middle crystal bridge once both runes are depressed
  if (!pz.bridgeRaised && runes.length > 0 && seatedCount >= runes.length) {
    pz.bridgeRaised = true;
    for (const bt of pz.bridgeTiles) {
      setTile(map.tiles, bt.tx, bt.ty, T.CRYSTAL_BRIDGE_ON);
      game.spawnBurst?.(cx(bt.tx), cy(bt.ty), '#5ce1e6', 10, 50);
    }
    if (game.progress?.solvedPuzzles) {
      game.progress.solvedPuzzles.earth_temple_bridge = true;
    }
    game.audio?.playSfx?.('gateOpen');
    game.addShake?.(3);
    game.addToast?.('Crystal Bridge Raised!', '#5ce1e6');
  }

  // 2. Crystal Switches across chasm -> Open Boss Gate
  const switches = map.props.filter((p) => p.kind === 'crystal_switch');
  let activeSwitches = 0;

  for (const sw of switches) {
    if (!sw.active) {
      const hitProj = findHittingPlayerProjectile(projectiles, sw);
      const hitSword = isHitByPlayerSword(player, sw, 22);
      if (hitProj || hitSword) {
        sw.active = true;
        if (hitProj && !hitProj.pierce && hitProj.kind !== 'boomerang') {
          hitProj.life = 0;
        }
        game.audio?.playSfx?.('puzzleChime');
        game.spawnBurst?.(sw.x, sw.y, '#63e6be', 16, 70);
        game.spawnFloatText?.(sw.x, sw.y - 12, 'SWITCH!', '#63e6be', 1.1);
      }
    }
    if (sw.active) activeSwitches++;
  }

  if (!pz.gateOpened && switches.length > 0 && activeSwitches >= switches.length) {
    pz.gateOpened = true;
    for (const gt of pz.gateTiles) {
      setTile(map.tiles, gt.tx, gt.ty, T.GATE_OPEN);
      game.spawnBurst?.(cx(gt.tx), cy(gt.ty), '#f4d06f', 14, 65);
    }
    if (game.progress?.solvedPuzzles) {
      game.progress.solvedPuzzles.earth_temple = true;
    }
    game.audio?.playSfx?.('gateOpen');
    game.addShake?.(4);
    game.addToast?.('Earth Boss Gate Unlocked!', '#f4d06f');
  }
}

function updateWaterTemplePuzzles(game, map, dt) {
  const pz = map.puzzles;
  const player = game.player;
  const projectiles = game.projectiles;

  // Rhythmic water-jet hazards
  updateRhythmicEmitters(game, pz.emitters, dt);

  const orbs = map.props.filter((p) => p.kind === 'tide_orb');
  let activeOrbs = 0;

  for (const orb of orbs) {
    if (!orb.active) {
      const hitProj = findHittingPlayerProjectile(projectiles, orb);
      const hitSword = isHitByPlayerSword(player, orb, 22);
      const touched = player && Math.hypot(player.x - orb.x, player.y - orb.y) <= 16;
      if (hitProj || hitSword || touched) {
        orb.active = true;
        if (hitProj && !hitProj.pierce && hitProj.kind !== 'boomerang') {
          hitProj.life = 0;
        }
        game.audio?.playSfx?.('puzzleChime');
        game.spawnBurst?.(orb.x, orb.y, '#5ce1e6', 18, 75);
        game.spawnFloatText?.(orb.x, orb.y - 12, 'TIDE ORB!', '#5ce1e6', 1.1);
      }
    }

    if (orb.active) {
      activeOrbs++;
      // Instant wing bridge feedback when West or East orb is awakened
      if (orb.targetGroup === 'west' && !pz.westRaised) {
        pz.westRaised = true;
        for (const bt of pz.westBridgeTiles) {
          setTile(map.tiles, bt.tx, bt.ty, T.CRYSTAL_BRIDGE_ON);
          game.spawnBurst?.(cx(bt.tx), cy(bt.ty), '#5ce1e6', 6, 40);
        }
        game.addToast?.('West Crystal Bridge Raised!', '#5ce1e6');
      } else if (orb.targetGroup === 'east' && !pz.eastRaised) {
        pz.eastRaised = true;
        for (const bt of pz.eastBridgeTiles) {
          setTile(map.tiles, bt.tx, bt.ty, T.CRYSTAL_BRIDGE_ON);
          game.spawnBurst?.(cx(bt.tx), cy(bt.ty), '#5ce1e6', 6, 40);
        }
        game.addToast?.('East Crystal Bridge Raised!', '#5ce1e6');
      }
    }
  }

  // All 3 Tide Orbs -> Raise North Crystal Bridge & Open Boss Gate
  if (!pz.gateOpened && orbs.length > 0 && activeOrbs >= orbs.length) {
    pz.gateOpened = true;
    for (const bt of pz.northBridgeTiles) {
      setTile(map.tiles, bt.tx, bt.ty, T.CRYSTAL_BRIDGE_ON);
      game.spawnBurst?.(cx(bt.tx), cy(bt.ty), '#5ce1e6', 10, 55);
    }
    for (const gt of pz.gateTiles) {
      setTile(map.tiles, gt.tx, gt.ty, T.GATE_OPEN);
      game.spawnBurst?.(cx(gt.tx), cy(gt.ty), '#f4d06f', 14, 65);
    }
    if (game.progress?.solvedPuzzles) {
      game.progress.solvedPuzzles.water_temple = true;
    }
    game.audio?.playSfx?.('gateOpen');
    game.addShake?.(4);
    game.addToast?.('All Tide Orbs Lit! Boss Gate Open!', '#5ce1e6');
  }
}

const FIRE_LIGHTER_PROJS = new Set(['fireball', 'egg', 'mega_egg']);

function updateFireTemplePuzzles(game, map, dt) {
  const pz = map.puzzles;
  const player = game.player;
  const projectiles = game.projectiles;

  // Rhythmic lava-geyser hazards
  updateRhythmicEmitters(game, pz.emitters, dt);

  const braziers = map.props.filter((p) => p.kind === 'brazier');
  let litCount = 0;

  for (const br of braziers) {
    if (!br.active) {
      const hitFire = findHittingPlayerProjectile(projectiles, br, FIRE_LIGHTER_PROJS);
      const hitSword = isHitByPlayerSword(player, br, 24);
      if (hitFire || hitSword) {
        br.active = true;
        if (hitFire && !hitFire.pierce) {
          hitFire.life = 0;
        }
        game.audio?.playSfx?.('puzzleChime');
        game.spawnBurst?.(br.x, br.y, '#ff922b', 18, 75);
        game.spawnFloatText?.(br.x, br.y - 12, 'IGNITED!', '#ff922b', 1.1);
      } else if (!pz.hintShown) {
        const hitOther = findHittingPlayerProjectile(projectiles, br);
        if (hitOther) {
          pz.hintShown = true;
          game.addToast?.('Light braziers with Fireball, Egg Launcher, or Sword!', '#ff922b');
        }
      }
    }
    if (br.active) litCount++;
  }

  // All 4 Braziers lit -> Extend Magma Drawbridge & Open Boss Gate
  if (!pz.gateOpened && braziers.length > 0 && litCount >= braziers.length) {
    pz.gateOpened = true;
    for (const bt of pz.bridgeTiles) {
      setTile(map.tiles, bt.tx, bt.ty, T.CRYSTAL_BRIDGE_ON);
      game.spawnBurst?.(cx(bt.tx), cy(bt.ty), '#ff922b', 10, 55);
    }
    for (const gt of pz.gateTiles) {
      setTile(map.tiles, gt.tx, gt.ty, T.GATE_OPEN);
      game.spawnBurst?.(cx(gt.tx), cy(gt.ty), '#f4d06f', 14, 65);
    }
    if (game.progress?.solvedPuzzles) {
      game.progress.solvedPuzzles.fire_temple = true;
    }
    game.audio?.playSfx?.('gateOpen');
    game.addShake?.(4);
    game.addToast?.('Magma Drawbridge Extended! Boss Gate Open!', '#ff922b');
  }
}

export function updateMapPuzzles(game, dt) {
  if (!game || !game.map) return;
  if (game.mode && game.mode !== 'playing') return;

  const map = game.map;
  if (map.id === 'earth_temple') {
    updateEarthTemplePuzzles(game, map, dt);
  } else if (map.id === 'water_temple') {
    updateWaterTemplePuzzles(game, map, dt);
  } else if (map.id === 'fire_temple') {
    updateFireTemplePuzzles(game, map, dt);
  }
}
