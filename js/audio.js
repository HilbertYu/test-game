// ============================================================================
// Mana Chronicle: Three Shrines — 16-Bit SNES Web Audio Synthesizer
// Inspired by Hiroki Kikuta's Secret of Mana (聖劍傳說2) — 100% Original
// ============================================================================

const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FREQ_CACHE = new Map();

function noteToFreq(note) {
  if (typeof note === 'number') return note;
  if (!note) return 0;
  let cached = FREQ_CACHE.get(note);
  if (cached !== undefined) return cached;
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(note);
  if (!m) return 0;
  let semi = NOTE_SEMITONES[m[1].toUpperCase()];
  if (m[2] === '#') semi += 1;
  else if (m[2] === 'b') semi -= 1;
  const oct = parseInt(m[3], 10);
  const midi = (oct + 1) * 12 + semi;
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  FREQ_CACHE.set(note, freq);
  return freq;
}

// Helper to build a step-indexed event map from compact note lists:
// Each item is [step, noteOrNotes, durSteps, velocity]
function buildVoiceMap(events, length) {
  const map = new Map();
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const step = ev[0];
    if (step < 0 || step >= length) continue;
    let bucket = map.get(step);
    if (!bucket) {
      bucket = [];
      map.set(step, bucket);
    }
    bucket.push(ev);
  }
  return map;
}

// Helper to generate repeating arpeggio events across bars
// chords: [{ start, dur, notes: ['F3','C4','E4','G4','A4'], stepSize: 2, vel: 0.45 }]
function expandArps(chords) {
  const out = [];
  for (const ch of chords) {
    const stepSize = ch.stepSize || 2;
    const noteDur = ch.noteDur || stepSize * 2.2;
    const vel = ch.vel !== undefined ? ch.vel : 0.45;
    const notes = ch.notes;
    for (let s = 0; s < ch.dur; s += stepSize) {
      const idx = Math.floor(s / stepSize) % notes.length;
      const n = notes[idx];
      if (n) out.push([ch.start + s, n, noteDur, vel]);
    }
  }
  return out;
}

// Helper to expand sustained chord pads
// pads: [[start, ['F3','A3','C4'], dur, vel], ...]
function expandPads(pads) {
  const out = [];
  for (const [start, notes, dur, vel] of pads) {
    for (const n of notes) {
      out.push([start, n, dur, vel !== undefined ? vel : 0.24]);
    }
  }
  return out;
}

// Helper to parse drum pattern string (16 chars per bar, spaces ignored)
// Supports multiple layered pattern strings tiled across totalLength
function expandDrums(patterns, totalLength) {
  const out = [];
  for (const { pattern, vel = 0.7, start = 0, end = totalLength } of patterns) {
    const clean = pattern.replace(/\s+/g, '');
    if (!clean.length) continue;
    for (let s = start; s < end; s++) {
      const ch = clean[(s - start) % clean.length];
      if (ch !== '.' && ch !== '-') {
        out.push([s, ch, 1, vel]);
      }
    }
  }
  return out;
}

// ============================================================================
// 8 ORIGINAL 16-BIT SNES COMPOSITIONS
// ============================================================================

function createTracks() {
  const tracks = {};

  // --------------------------------------------------------------------------
  // 1. TITLE — "Whispers of the Mana Tree" (F Major / Nostalgic Lydian, 84 BPM)
  // Dreamy shimmering Celtic harp arpeggios + floating breathy Pan Flute + lush strings
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars of 16th notes
    const harp = expandArps([
      // Bar 1: Fmaj9
      { start: 0, dur: 16, notes: ['F3', 'C4', 'G4', 'A4', 'C5', 'A4', 'G4', 'C4'], stepSize: 2, noteDur: 5, vel: 0.44 },
      // Bar 2: Em7
      { start: 16, dur: 16, notes: ['E3', 'B3', 'G4', 'B4', 'D5', 'B4', 'G4', 'B3'], stepSize: 2, noteDur: 5, vel: 0.42 },
      // Bar 3: Dm9
      { start: 32, dur: 16, notes: ['D3', 'A3', 'E4', 'F4', 'A4', 'F4', 'E4', 'A3'], stepSize: 2, noteDur: 5, vel: 0.44 },
      // Bar 4: Bbmaj7 -> Csus4
      { start: 48, dur: 8, notes: ['Bb2', 'F3', 'A3', 'D4'], stepSize: 2, noteDur: 5, vel: 0.42 },
      { start: 56, dur: 8, notes: ['C3', 'G3', 'C4', 'F4'], stepSize: 2, noteDur: 5, vel: 0.44 },
      // Bar 5: Fmaj9
      { start: 64, dur: 16, notes: ['F3', 'C4', 'G4', 'A4', 'E5', 'C5', 'A4', 'G4'], stepSize: 2, noteDur: 5, vel: 0.46 },
      // Bar 6: Am7 -> Dm7
      { start: 80, dur: 8, notes: ['A3', 'E4', 'G4', 'C5'], stepSize: 2, noteDur: 5, vel: 0.43 },
      { start: 88, dur: 8, notes: ['D3', 'A3', 'F4', 'A4'], stepSize: 2, noteDur: 5, vel: 0.43 },
      // Bar 7: Gm9
      { start: 96, dur: 16, notes: ['G3', 'D4', 'A4', 'Bb4', 'D5', 'Bb4', 'A4', 'D4'], stepSize: 2, noteDur: 5, vel: 0.44 },
      // Bar 8: C9sus4 -> C7
      { start: 112, dur: 8, notes: ['C3', 'G3', 'Bb3', 'D4'], stepSize: 2, noteDur: 5, vel: 0.42 },
      { start: 120, dur: 8, notes: ['C3', 'G3', 'Bb3', 'E4'], stepSize: 2, noteDur: 6, vel: 0.45 },
    ]);

    const flute = [
      // Phrase 1: tender floating melody
      [4, 'C5', 6, 0.56], [10, 'A4', 2, 0.48], [12, 'G4', 4, 0.52],
      [16, 'B4', 8, 0.54], [24, 'G4', 4, 0.48], [28, 'A4', 4, 0.50],
      [32, 'F4', 6, 0.52], [38, 'G4', 2, 0.48], [40, 'A4', 4, 0.54], [44, 'C5', 4, 0.56],
      [48, 'D5', 8, 0.58], [56, 'C5', 6, 0.52],
      // Phrase 2: soaring emotional peak
      [64, 'E5', 6, 0.60], [70, 'F5', 2, 0.56], [72, 'G5', 4, 0.62], [76, 'E5', 4, 0.56],
      [80, 'C5', 6, 0.56], [86, 'D5', 2, 0.52], [88, 'A4', 8, 0.54],
      [96, 'Bb4', 4, 0.54], [100, 'C5', 4, 0.56], [104, 'D5', 4, 0.58], [108, 'F5', 4, 0.60],
      [112, 'E5', 6, 0.56], [118, 'D5', 2, 0.50], [120, 'C5', 6, 0.52],
    ];

    const strings = expandPads([
      [0, ['F3', 'A3', 'C4'], 16, 0.19],
      [16, ['E3', 'G3', 'B3'], 16, 0.18],
      [32, ['D3', 'F3', 'A3'], 16, 0.19],
      [48, ['Bb2', 'D3', 'F3'], 8, 0.19],
      [56, ['C3', 'F3', 'G3'], 8, 0.20],
      [64, ['F3', 'A3', 'E4'], 16, 0.23],
      [80, ['A3', 'C4', 'E4'], 8, 0.21],
      [88, ['D3', 'F3', 'A3'], 8, 0.21],
      [96, ['G3', 'Bb3', 'D4'], 16, 0.22],
      [112, ['C3', 'G3', 'Bb3'], 16, 0.21],
    ]);

    const bell = [
      [0, 'A5', 10, 0.25],
      [32, 'E5', 10, 0.22],
      [64, 'C6', 12, 0.26],
      [96, 'A5', 10, 0.22],
      [112, 'G5', 12, 0.22],
    ];

    tracks.title = {
      bpm: 84,
      length: len,
      loopStart: 0,
      echoWet: 0.46,
      echoTime: 0.32,
      echoTimeL: 0.215,
      echoTimeR: 0.295,
      echoFeedback: 0.38,
      voices: [
        { inst: 'strings', events: buildVoiceMap(strings, len) },
        { inst: 'harp', events: buildVoiceMap(harp, len) },
        { inst: 'flute', events: buildVoiceMap(flute, len) },
        { inst: 'bell', events: buildVoiceMap(bell, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 2. OVERWORLD — "Emerald Wind Over the Valley" (G Major, 118 BPM)
  // Joyful lush adventurous Kikuta flute + marimba + harp + bongo/conga/shaker groove!
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars
    const flute = [
      // Bar 1-2: bouncy joyful hook (G -> D/F#)
      [0, 'D5', 2, 0.58], [2, 'G5', 4, 0.62], [6, 'F#5', 2, 0.55], [8, 'E5', 2, 0.56], [10, 'D5', 2, 0.54], [12, 'B4', 4, 0.56],
      [16, 'A4', 2, 0.54], [18, 'B4', 2, 0.55], [20, 'D5', 4, 0.60], [24, 'E5', 4, 0.58], [28, 'D5', 4, 0.54],
      // Bar 3-4: Em7 -> Cmaj7 -> D7
      [32, 'G5', 3, 0.62], [35, 'F#5', 3, 0.58], [38, 'E5', 2, 0.55], [40, 'B4', 4, 0.56], [44, 'D5', 4, 0.58],
      [48, 'E5', 4, 0.60], [52, 'G5', 2, 0.60], [54, 'F#5', 2, 0.58], [56, 'D5', 6, 0.56],
      // Bar 5-6: Am7 -> Bm7 -> Cmaj7 -> D7 (soaring B-phrase)
      [64, 'C5', 2, 0.56], [66, 'E5', 4, 0.60], [70, 'G5', 2, 0.62], [72, 'F#5', 4, 0.60], [76, 'D5', 4, 0.56],
      [80, 'E5', 3, 0.60], [83, 'G5', 3, 0.62], [86, 'A5', 2, 0.64], [88, 'B5', 4, 0.64], [92, 'A5', 4, 0.60],
      // Bar 7-8: Em7 -> Cmaj7 -> D7 -> G
      [96, 'G5', 4, 0.62], [100, 'E5', 2, 0.56], [102, 'D5', 2, 0.56], [104, 'E5', 4, 0.60], [108, 'G5', 4, 0.62],
      [112, 'F#5', 4, 0.60], [116, 'E5', 2, 0.56], [118, 'F#5', 2, 0.58], [120, 'G5', 6, 0.64],
    ];

    // Infectious Kikuta-style syncopated woody marimba groove
    const marimba = [
      // Bar 1 (G)
      [0, 'G4', 2, 0.42], [3, 'B4', 2, 0.38], [6, 'D5', 2, 0.42], [8, 'B4', 2, 0.36], [11, 'G4', 2, 0.40], [14, 'D4', 2, 0.38],
      // Bar 2 (D/F#)
      [16, 'F#4', 2, 0.42], [19, 'A4', 2, 0.38], [22, 'D5', 2, 0.42], [24, 'A4', 2, 0.36], [27, 'F#4', 2, 0.40], [30, 'A4', 2, 0.38],
      // Bar 3 (Em7)
      [32, 'E4', 2, 0.42], [35, 'G4', 2, 0.38], [38, 'B4', 2, 0.42], [40, 'D5', 2, 0.40], [43, 'B4', 2, 0.38], [46, 'G4', 2, 0.38],
      // Bar 4 (Cmaj7 -> D7)
      [48, 'C4', 2, 0.42], [51, 'E4', 2, 0.38], [54, 'G4', 2, 0.42], [56, 'D4', 2, 0.42], [59, 'F#4', 2, 0.38], [62, 'A4', 2, 0.40],
      // Bar 5 (Am7 -> Bm7)
      [64, 'A4', 2, 0.42], [67, 'C5', 2, 0.38], [70, 'E5', 2, 0.42], [72, 'B4', 2, 0.42], [75, 'D5', 2, 0.38], [78, 'F#5', 2, 0.40],
      // Bar 6 (Cmaj7 -> D9)
      [80, 'C5', 2, 0.42], [83, 'E5', 2, 0.40], [86, 'G5', 2, 0.42], [88, 'D5', 2, 0.42], [91, 'F#5', 2, 0.40], [94, 'A5', 2, 0.42],
      // Bar 7 (Em7 -> Cmaj7)
      [96, 'E4', 2, 0.42], [99, 'B4', 2, 0.40], [102, 'G4', 2, 0.40], [104, 'C4', 2, 0.42], [107, 'G4', 2, 0.40], [110, 'E4', 2, 0.38],
      // Bar 8 (D7 -> G)
      [112, 'D4', 2, 0.42], [115, 'A4', 2, 0.40], [118, 'F#4', 2, 0.40], [120, 'G4', 2, 0.44], [123, 'B4', 2, 0.40], [126, 'D5', 2, 0.42],
    ];

    const harp = expandArps([
      { start: 0, dur: 16, notes: ['G3', 'D4', 'B4', 'D4'], stepSize: 4, noteDur: 6, vel: 0.34 },
      { start: 16, dur: 16, notes: ['F#3', 'D4', 'A4', 'D4'], stepSize: 4, noteDur: 6, vel: 0.34 },
      { start: 32, dur: 16, notes: ['E3', 'B3', 'G4', 'D4'], stepSize: 4, noteDur: 6, vel: 0.34 },
      { start: 48, dur: 8, notes: ['C3', 'G3', 'E4', 'B4'], stepSize: 2, noteDur: 4, vel: 0.34 },
      { start: 56, dur: 8, notes: ['D3', 'A3', 'F#4', 'A4'], stepSize: 2, noteDur: 4, vel: 0.34 },
      { start: 64, dur: 8, notes: ['A3', 'E4', 'C5', 'G4'], stepSize: 2, noteDur: 4, vel: 0.35 },
      { start: 72, dur: 8, notes: ['B3', 'F#4', 'D5', 'A4'], stepSize: 2, noteDur: 4, vel: 0.35 },
      { start: 80, dur: 8, notes: ['C3', 'G3', 'E4', 'B4'], stepSize: 2, noteDur: 4, vel: 0.35 },
      { start: 88, dur: 8, notes: ['D3', 'A3', 'F#4', 'C5'], stepSize: 2, noteDur: 4, vel: 0.35 },
      { start: 96, dur: 8, notes: ['E3', 'B3', 'G4', 'D5'], stepSize: 2, noteDur: 4, vel: 0.35 },
      { start: 104, dur: 8, notes: ['C3', 'G3', 'E4', 'B4'], stepSize: 2, noteDur: 4, vel: 0.35 },
      { start: 112, dur: 8, notes: ['D3', 'A3', 'F#4', 'C5'], stepSize: 2, noteDur: 4, vel: 0.36 },
      { start: 120, dur: 8, notes: ['G3', 'D4', 'B4', 'G5'], stepSize: 2, noteDur: 6, vel: 0.38 },
    ]);

    const bass = [
      // Groovy syncopated overworld bass
      [0, 'G2', 3, 0.56], [4, 'G2', 2, 0.45], [6, 'D2', 2, 0.50], [8, 'G2', 3, 0.54], [12, 'B2', 2, 0.50], [14, 'G2', 2, 0.46],
      [16, 'F#2', 3, 0.56], [20, 'F#2', 2, 0.45], [22, 'D2', 2, 0.50], [24, 'F#2', 3, 0.54], [28, 'A2', 2, 0.50], [30, 'F#2', 2, 0.46],
      [32, 'E2', 3, 0.56], [36, 'E2', 2, 0.45], [38, 'B2', 2, 0.50], [40, 'E2', 3, 0.54], [44, 'G2', 2, 0.50], [46, 'E2', 2, 0.46],
      [48, 'C2', 3, 0.56], [52, 'G2', 2, 0.48], [54, 'C2', 2, 0.50], [56, 'D2', 3, 0.56], [60, 'A2', 2, 0.50], [62, 'D2', 2, 0.50],
      [64, 'A2', 3, 0.56], [68, 'E2', 2, 0.48], [70, 'A2', 2, 0.50], [72, 'B2', 3, 0.56], [76, 'F#2', 2, 0.50], [78, 'B2', 2, 0.50],
      [80, 'C2', 3, 0.56], [84, 'G2', 2, 0.48], [86, 'C2', 2, 0.50], [88, 'D2', 3, 0.56], [92, 'A2', 2, 0.52], [94, 'F#2', 2, 0.50],
      [96, 'E2', 3, 0.56], [100, 'B2', 2, 0.48], [102, 'E2', 2, 0.50], [104, 'C2', 3, 0.56], [108, 'G2', 2, 0.50], [110, 'E2', 2, 0.48],
      [112, 'D2', 3, 0.56], [116, 'A2', 2, 0.50], [118, 'D2', 2, 0.52], [120, 'G2', 4, 0.58], [124, 'D2', 2, 0.48], [126, 'G2', 2, 0.48],
    ];

    // Iconic Hiroki Kikuta jungle/adventure world-percussion bounce (congas, bongos, shakers, woodblock)
    const drums = expandDrums([
      { pattern: 'K.....K.K...K...', vel: 0.44 },
      { pattern: 'X.x.X.x.X.x.X.O.', vel: 0.30 },
      { pattern: '..bB..G...bB.bGB', vel: 0.42 },
      { pattern: '......W.......W.', vel: 0.24 },
    ], len);

    tracks.overworld = {
      bpm: 118,
      length: len,
      loopStart: 0,
      echoWet: 0.35,
      echoTime: 0.25,
      echoTimeL: 0.185,
      echoTimeR: 0.245,
      echoFeedback: 0.34,
      voices: [
        { inst: 'slapbass', events: buildVoiceMap(bass, len) },
        { inst: 'harp', events: buildVoiceMap(harp, len) },
        { inst: 'marimba', events: buildVoiceMap(marimba, len) },
        { inst: 'flute', events: buildVoiceMap(flute, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 3. EARTH — "Pulse of the Terran Cavern" (D Dorian Pentatonic, 102 BPM)
  // Earthy pentatonic marimba + deep cavernous flute + tribal conga/tom/shaker pulse
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars
    const marimba = [
      // Hypnotic pentatonic marimba ostinato across 2-bar cells
      // Bar 1-2 (Dm7)
      [0, 'D4', 2, 0.48], [2, 'A4', 2, 0.40], [4, 'C5', 2, 0.44], [6, 'A4', 2, 0.38], [8, 'F4', 2, 0.46], [10, 'G4', 2, 0.42], [12, 'A4', 2, 0.44], [14, 'C4', 2, 0.38],
      [16, 'D4', 2, 0.48], [18, 'A4', 2, 0.40], [20, 'G4', 2, 0.44], [22, 'F4', 2, 0.40], [24, 'C4', 2, 0.46], [26, 'F4', 2, 0.42], [28, 'G4', 2, 0.44], [30, 'A4', 2, 0.40],
      // Bar 3-4 (G9 / C -> Dm)
      [32, 'G4', 2, 0.48], [34, 'B4', 2, 0.42], [36, 'D5', 2, 0.46], [38, 'B4', 2, 0.40], [40, 'A4', 2, 0.44], [42, 'G4', 2, 0.40], [44, 'F4', 2, 0.44], [46, 'D4', 2, 0.40],
      [48, 'C4', 2, 0.48], [50, 'G4', 2, 0.42], [52, 'A4', 2, 0.44], [54, 'G4', 2, 0.40], [56, 'D4', 2, 0.48], [58, 'F4', 2, 0.42], [60, 'A4', 2, 0.44], [62, 'C5', 2, 0.42],
      // Bar 5-6 (Bb -> C -> Dm)
      [64, 'Bb3', 2, 0.48], [66, 'F4', 2, 0.42], [68, 'A4', 2, 0.46], [70, 'F4', 2, 0.40], [72, 'C4', 2, 0.48], [74, 'G4', 2, 0.42], [76, 'A4', 2, 0.44], [78, 'G4', 2, 0.40],
      [80, 'D4', 2, 0.48], [82, 'A4', 2, 0.42], [84, 'C5', 2, 0.46], [86, 'D5', 2, 0.44], [88, 'C5', 2, 0.44], [90, 'A4', 2, 0.40], [92, 'G4', 2, 0.44], [94, 'F4', 2, 0.40],
      // Bar 7-8 (Gm7 -> A7sus4 -> Dm)
      [96, 'G4', 2, 0.48], [98, 'Bb4', 2, 0.42], [100, 'D5', 2, 0.46], [102, 'C5', 2, 0.42], [104, 'A4', 2, 0.46], [106, 'G4', 2, 0.42], [108, 'F4', 2, 0.44], [110, 'E4', 2, 0.42],
      [112, 'D4', 2, 0.48], [114, 'A4', 2, 0.42], [116, 'G4', 2, 0.44], [118, 'F4', 2, 0.42], [120, 'D4', 2, 0.48], [122, 'C4', 2, 0.42], [124, 'D4', 4, 0.46],
    ];

    const flute = [
      // Deep ancient Dorian cavern flute
      [0, 'A4', 6, 0.56], [6, 'G4', 2, 0.50], [8, 'F4', 4, 0.54], [12, 'D4', 4, 0.52],
      [20, 'C5', 4, 0.56], [24, 'A4', 4, 0.54], [28, 'G4', 4, 0.50],
      [32, 'B4', 6, 0.58], [38, 'A4', 2, 0.52], [40, 'G4', 4, 0.54], [44, 'A4', 4, 0.54],
      [48, 'G4', 4, 0.52], [52, 'E4', 4, 0.50], [56, 'D4', 8, 0.56],
      [64, 'F5', 6, 0.58], [70, 'D5', 2, 0.54], [72, 'E5', 4, 0.56], [76, 'C5', 4, 0.54],
      [80, 'D5', 8, 0.60], [88, 'C5', 4, 0.54], [92, 'A4', 4, 0.52],
      [96, 'Bb4', 4, 0.56], [100, 'C5', 4, 0.58], [104, 'A4', 6, 0.56], [110, 'G4', 2, 0.52],
      [112, 'F4', 4, 0.54], [116, 'E4', 4, 0.52], [120, 'D4', 8, 0.56],
    ];

    const bass = [
      [0, 'D2', 6, 0.62], [8, 'D2', 4, 0.54], [12, 'A1', 4, 0.52],
      [16, 'D2', 6, 0.62], [24, 'C2', 4, 0.56], [28, 'A1', 4, 0.52],
      [32, 'G2', 6, 0.60], [40, 'G2', 4, 0.54], [44, 'F2', 4, 0.52],
      [48, 'C2', 6, 0.60], [56, 'D2', 8, 0.62],
      [64, 'Bb1', 6, 0.62], [72, 'C2', 6, 0.60],
      [80, 'D2', 6, 0.62], [88, 'C2', 4, 0.54], [92, 'A1', 4, 0.54],
      [96, 'G2', 6, 0.60], [104, 'A1', 6, 0.60],
      [112, 'D2', 6, 0.62], [120, 'D2', 4, 0.56], [124, 'A1', 4, 0.52],
    ];

    const strings = expandPads([
      [0, ['D3', 'A3'], 32, 0.16],
      [32, ['G3', 'B3'], 16, 0.16],
      [48, ['C3', 'G3'], 8, 0.16],
      [56, ['D3', 'A3'], 8, 0.16],
      [64, ['Bb2', 'F3'], 8, 0.18],
      [72, ['C3', 'G3'], 8, 0.18],
      [80, ['D3', 'A3'], 16, 0.18],
      [96, ['G3', 'Bb3'], 8, 0.18],
      [104, ['A2', 'E3'], 8, 0.18],
      [112, ['D3', 'A3'], 16, 0.17],
    ]);

    // Deep resonant subterranean conga/bongo/tom/shaker tribal pulse
    const drums = expandDrums([
      { pattern: 'K..T..G.K.T.M..b', vel: 0.52 },
      { pattern: '..b..B....b..B.B', vel: 0.40 },
      { pattern: 'X.x.x.X.x.x.X.x.', vel: 0.28 },
      { pattern: '....W.......W...', vel: 0.22 },
    ], len);

    tracks.earth = {
      bpm: 102,
      length: len,
      loopStart: 0,
      echoWet: 0.40,
      echoTime: 0.29,
      echoTimeL: 0.195,
      echoTimeR: 0.265,
      echoFeedback: 0.36,
      voices: [
        { inst: 'strings', events: buildVoiceMap(strings, len) },
        { inst: 'bass', events: buildVoiceMap(bass, len) },
        { inst: 'marimba', events: buildVoiceMap(marimba, len) },
        { inst: 'flute', events: buildVoiceMap(flute, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 4. WATER — "Shrine of the Crystal Tide" (C Minor 9 / Eb Major, 92 BPM)
  // Crystalline harp & sparkling bell arpeggios drenched in airy echo
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars
    const harp = expandArps([
      // Bar 1: Cm9
      { start: 0, dur: 16, notes: ['C3', 'G3', 'D4', 'Eb4', 'G4', 'Bb4', 'G4', 'D4'], stepSize: 2, noteDur: 6, vel: 0.44 },
      // Bar 2: Abmaj7
      { start: 16, dur: 16, notes: ['Ab2', 'Eb3', 'G3', 'C4', 'Eb4', 'G4', 'Eb4', 'C4'], stepSize: 2, noteDur: 6, vel: 0.43 },
      // Bar 3: Fm9
      { start: 32, dur: 16, notes: ['F3', 'C4', 'G4', 'Ab4', 'C5', 'Ab4', 'G4', 'C4'], stepSize: 2, noteDur: 6, vel: 0.44 },
      // Bar 4: G7sus4 -> G7
      { start: 48, dur: 8, notes: ['G2', 'D3', 'G3', 'C4'], stepSize: 2, noteDur: 6, vel: 0.42 },
      { start: 56, dur: 8, notes: ['G2', 'D3', 'F3', 'B3'], stepSize: 2, noteDur: 6, vel: 0.43 },
      // Bar 5: Ebmaj9
      { start: 64, dur: 16, notes: ['Eb3', 'Bb3', 'F4', 'G4', 'Bb4', 'D5', 'Bb4', 'G4'], stepSize: 2, noteDur: 6, vel: 0.45 },
      // Bar 6: Bb6/D -> Cm7
      { start: 80, dur: 8, notes: ['D3', 'Bb3', 'F4', 'G4'], stepSize: 2, noteDur: 6, vel: 0.43 },
      { start: 88, dur: 8, notes: ['C3', 'G3', 'Eb4', 'Bb4'], stepSize: 2, noteDur: 6, vel: 0.43 },
      // Bar 7: Abmaj7 -> Fm7
      { start: 96, dur: 8, notes: ['Ab2', 'Eb3', 'C4', 'G4'], stepSize: 2, noteDur: 6, vel: 0.44 },
      { start: 104, dur: 8, notes: ['F3', 'C4', 'Ab4', 'G4'], stepSize: 2, noteDur: 6, vel: 0.44 },
      // Bar 8: Gsus4 -> G7
      { start: 112, dur: 16, notes: ['G3', 'C4', 'D4', 'G4', 'F4', 'D4', 'B3', 'G3'], stepSize: 2, noteDur: 6, vel: 0.43 },
    ]);

    const bell = [
      // Sparkling water droplet crystalline lead
      [0, 'G5', 4, 0.44], [4, 'D6', 4, 0.40], [8, 'Eb6', 4, 0.46], [12, 'Bb5', 4, 0.38],
      [16, 'C6', 6, 0.44], [22, 'Bb5', 2, 0.36], [24, 'G5', 8, 0.42],
      [32, 'Ab5', 4, 0.44], [36, 'G5', 4, 0.40], [40, 'F5', 4, 0.42], [44, 'Eb5', 4, 0.38],
      [48, 'D5', 6, 0.42], [54, 'F5', 2, 0.36], [56, 'G5', 8, 0.44],
      [64, 'Bb5', 4, 0.46], [68, 'F6', 4, 0.44], [72, 'G6', 4, 0.46], [76, 'D6', 4, 0.40],
      [80, 'F6', 4, 0.44], [84, 'D6', 4, 0.40], [88, 'Eb6', 6, 0.46], [94, 'D6', 2, 0.38],
      [96, 'C6', 4, 0.44], [100, 'Bb5', 4, 0.40], [104, 'Ab5', 4, 0.42], [108, 'G5', 4, 0.40],
      [112, 'F5', 4, 0.40], [116, 'G5', 4, 0.42], [120, 'D6', 8, 0.44],
    ];

    const flute = [
      // Gentle airy counter-melody entering bar 3 & bar 5
      [36, 'C5', 6, 0.42], [42, 'Bb4', 2, 0.38], [44, 'Ab4', 4, 0.40],
      [48, 'G4', 10, 0.42],
      [68, 'G5', 6, 0.46], [74, 'F5', 2, 0.42], [76, 'Eb5', 4, 0.44],
      [80, 'D5', 6, 0.44], [86, 'Eb5', 2, 0.42], [88, 'G5', 8, 0.46],
      [96, 'Eb5', 6, 0.44], [104, 'F5', 6, 0.44], [112, 'D5', 12, 0.42],
    ];

    const strings = expandPads([
      [0, ['C3', 'G3', 'Eb4'], 16, 0.19],
      [16, ['Ab2', 'Eb3', 'C4'], 16, 0.19],
      [32, ['F3', 'C4', 'Ab4'], 16, 0.18],
      [48, ['G2', 'D3', 'B3'], 16, 0.18],
      [64, ['Eb3', 'Bb3', 'G4'], 16, 0.21],
      [80, ['D3', 'Bb3', 'F4'], 8, 0.19],
      [88, ['C3', 'G3', 'Eb4'], 8, 0.20],
      [96, ['Ab2', 'Eb3', 'C4'], 8, 0.20],
      [104, ['F3', 'C4', 'Ab4'], 8, 0.20],
      [112, ['G2', 'D3', 'B3'], 16, 0.19],
    ]);

    const drums = expandDrums([
      { pattern: '....x.......O...', vel: 0.16 },
      { pattern: 'K...........G...', vel: 0.22 },
    ], len);

    tracks.water = {
      bpm: 92,
      length: len,
      loopStart: 0,
      echoWet: 0.54,
      echoTime: 0.36,
      echoTimeL: 0.235,
      echoTimeR: 0.325,
      echoFeedback: 0.42,
      voices: [
        { inst: 'strings', events: buildVoiceMap(strings, len) },
        { inst: 'harp', events: buildVoiceMap(harp, len) },
        { inst: 'bell', events: buildVoiceMap(bell, len) },
        { inst: 'flute', events: buildVoiceMap(flute, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 5. FIRE — "Dance of the Magma Forge" (E Phrygian Dominant, 132 BPM)
  // Driving minor-key tribal percussion + tense synth brass + fiery marimba
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars
    const brass = [
      // Tense Phrygian Dominant stabs & fiery theme (E F G# A B C D)
      [0, 'E4', 3, 0.58], [4, 'F4', 2, 0.54], [6, 'G#4', 4, 0.62], [10, 'A4', 2, 0.56], [12, 'B4', 4, 0.64],
      [16, 'C5', 3, 0.62], [20, 'B4', 2, 0.56], [22, 'A4', 2, 0.56], [24, 'G#4', 4, 0.60], [28, 'F4', 4, 0.56],
      [32, 'E4', 4, 0.60], [36, 'B4', 4, 0.62], [40, 'C5', 3, 0.62], [44, 'D5', 4, 0.64],
      [48, 'C5', 2, 0.58], [50, 'B4', 2, 0.58], [52, 'A4', 2, 0.56], [54, 'G#4', 2, 0.58], [56, 'F4', 4, 0.58], [60, 'E4', 4, 0.60],
      // Bars 5-8: soaring tense minor climb
      [64, 'E5', 4, 0.66], [68, 'F5', 2, 0.62], [70, 'E5', 2, 0.60], [72, 'D5', 4, 0.62], [76, 'C5', 4, 0.60],
      [80, 'B4', 4, 0.62], [84, 'C5', 2, 0.58], [86, 'B4', 2, 0.58], [88, 'A4', 4, 0.60], [92, 'G#4', 4, 0.60],
      [96, 'A4', 3, 0.62], [100, 'B4', 3, 0.62], [104, 'C5', 4, 0.64], [108, 'D5', 4, 0.66],
      [112, 'F5', 4, 0.66], [116, 'E5', 2, 0.62], [118, 'D5', 2, 0.60], [120, 'B4', 4, 0.62], [124, 'G#4', 4, 0.60],
    ];

    const marimba = [
      // Rapid tribal percussive marimba pulse
      [2, 'E4', 1, 0.36], [4, 'G#4', 1, 0.38], [8, 'B4', 1, 0.40], [10, 'F4', 1, 0.36], [14, 'G#4', 1, 0.38],
      [18, 'F4', 1, 0.36], [20, 'A4', 1, 0.38], [24, 'C5', 1, 0.40], [26, 'B4', 1, 0.36], [30, 'G#4', 1, 0.38],
      [34, 'E4', 1, 0.36], [36, 'G#4', 1, 0.38], [40, 'B4', 1, 0.40], [42, 'C5', 1, 0.38], [46, 'B4', 1, 0.38],
      [50, 'F4', 1, 0.36], [52, 'A4', 1, 0.38], [56, 'G#4', 1, 0.40], [58, 'F4', 1, 0.38], [62, 'E4', 1, 0.38],
      [66, 'E5', 1, 0.38], [68, 'B4', 1, 0.38], [72, 'G#4', 1, 0.40], [74, 'F4', 1, 0.38], [78, 'E4', 1, 0.38],
      [82, 'D4', 1, 0.36], [84, 'F4', 1, 0.38], [88, 'A4', 1, 0.40], [90, 'G#4', 1, 0.38], [94, 'F4', 1, 0.38],
      [98, 'A4', 1, 0.38], [100, 'C5', 1, 0.40], [104, 'B4', 1, 0.40], [106, 'G#4', 1, 0.38], [110, 'F4', 1, 0.38],
      [114, 'F4', 1, 0.38], [116, 'G#4', 1, 0.40], [120, 'B4', 1, 0.42], [122, 'F4', 1, 0.38], [126, 'E4', 1, 0.38],
    ];

    const bass = [];
    const fireRoots = ['E2', 'E2', 'F2', 'F2', 'E2', 'D2', 'F2', 'E2'];
    for (let bar = 0; bar < 8; bar++) {
      const r = fireRoots[bar];
      const hi = r === 'E2' ? 'E3' : r === 'F2' ? 'F3' : 'D3';
      const b = bar * 16;
      bass.push(
        [b + 0, r, 2, 0.62], [b + 2, r, 2, 0.50], [b + 4, hi, 2, 0.54], [b + 6, r, 2, 0.56],
        [b + 8, r, 2, 0.62], [b + 10, hi, 2, 0.52], [b + 12, r, 2, 0.58], [b + 14, r === 'E2' ? 'F2' : 'E2', 2, 0.54]
      );
    }

    // Driving hypnotic magma-forge tribal percussion (congas, bongos, shakers, woodblock, toms)
    const drums = expandDrums([
      { pattern: 'K..K..K.K.T.K..T', vel: 0.60 },
      { pattern: '....S.......S...', vel: 0.52 },
      { pattern: '..b..B.G..b..BBG', vel: 0.46 },
      { pattern: 'X.x.X.x.X.x.X.O.', vel: 0.30 },
      { pattern: '..W.......W.....', vel: 0.24 },
    ], len);

    tracks.fire = {
      bpm: 132,
      length: len,
      loopStart: 0,
      echoWet: 0.28,
      echoTime: 0.22,
      echoTimeL: 0.165,
      echoTimeR: 0.225,
      echoFeedback: 0.31,
      voices: [
        { inst: 'bass', events: buildVoiceMap(bass, len) },
        { inst: 'marimba', events: buildVoiceMap(marimba, len) },
        { inst: 'brass', events: buildVoiceMap(brass, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 6. BOSS — "Clash of the Guardians" (A Minor, 146 BPM)
  // Urgent syncopated SNES boss theme with heroic lead & driving slap bass!
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars
    const lead = [
      // Bar 1-2: urgent syncopated Am -> G -> F riff
      [0, 'A4', 2, 0.64], [2, 'C5', 2, 0.60], [4, 'E5', 3, 0.68], [7, 'D5', 3, 0.64], [10, 'C5', 2, 0.60], [12, 'B4', 4, 0.64],
      [16, 'A4', 2, 0.62], [18, 'G4', 2, 0.58], [20, 'A4', 2, 0.62], [22, 'C5', 2, 0.64], [24, 'D5', 4, 0.66], [28, 'E5', 4, 0.68],
      // Bar 3-4: F -> G -> E7 heroic leap
      [32, 'F5', 3, 0.70], [35, 'E5', 3, 0.66], [38, 'D5', 2, 0.62], [40, 'C5', 2, 0.62], [42, 'D5', 2, 0.64], [44, 'E5', 4, 0.68],
      [48, 'G#5', 4, 0.70], [52, 'F5', 2, 0.64], [54, 'E5', 2, 0.64], [56, 'D5', 2, 0.62], [58, 'C5', 2, 0.60], [60, 'B4', 4, 0.64],
      // Bar 5-6: soaring heroic climax (Am -> F -> G -> Am)
      [64, 'A5', 3, 0.72], [67, 'G5', 3, 0.68], [70, 'E5', 2, 0.64], [72, 'C5', 2, 0.62], [74, 'E5', 2, 0.64], [76, 'G5', 4, 0.68],
      [80, 'F5', 3, 0.70], [83, 'E5', 3, 0.66], [86, 'C5', 2, 0.64], [88, 'D5', 4, 0.68], [92, 'E5', 4, 0.70],
      // Bar 7-8: dramatic Bb -> E7 turnaround!
      [96, 'F5', 2, 0.68], [98, 'G5', 2, 0.70], [100, 'A5', 4, 0.74], [104, 'Bb5', 4, 0.74], [108, 'A5', 2, 0.68], [110, 'G5', 2, 0.66],
      [112, 'G#5', 4, 0.72], [116, 'E5', 2, 0.64], [118, 'B4', 2, 0.62], [120, 'E5', 2, 0.66], [122, 'G#5', 2, 0.68], [124, 'B5', 4, 0.72],
    ];

    const brass = [
      // Punchy harmonic counter-hits
      [0, 'E4', 4, 0.42], [12, 'G4', 4, 0.42],
      [16, 'F4', 4, 0.42], [28, 'B4', 4, 0.44],
      [32, 'A4', 4, 0.44], [44, 'B4', 4, 0.44],
      [48, 'B4', 6, 0.46], [56, 'G#4', 6, 0.44],
      [64, 'C5', 6, 0.46], [72, 'B4', 6, 0.46],
      [80, 'A4', 6, 0.46], [88, 'B4', 6, 0.46],
      [96, 'D5', 4, 0.48], [104, 'D5', 4, 0.48],
      [112, 'B4', 6, 0.50], [120, 'G#4', 6, 0.48],
    ];

    const bass = [];
    const bossChords = [
      ['A2', 'A3', 'G2'], ['F2', 'F3', 'G2'],
      ['F2', 'F3', 'G2'], ['E2', 'E3', 'G#2'],
      ['A2', 'A3', 'E2'], ['F2', 'F3', 'G2'],
      ['D2', 'Bb2', 'D3'], ['E2', 'E3', 'B2'],
    ];
    for (let bar = 0; bar < 8; bar++) {
      const [r, hi, alt] = bossChords[bar];
      const b = bar * 16;
      bass.push(
        [b + 0, r, 2, 0.66], [b + 2, r, 1, 0.54], [b + 3, hi, 2, 0.60], [b + 6, r, 2, 0.62],
        [b + 8, alt, 2, 0.60], [b + 10, r, 2, 0.58], [b + 12, hi, 2, 0.62], [b + 14, r, 2, 0.58]
      );
    }

    const strings = expandPads([
      // Dramatic boss harmony swells (Am -> F -> G -> E7 -> Am -> F -> Bb -> E7)
      [0, ['A3', 'C4', 'E4'], 12, 0.16],
      [12, ['G3', 'B3', 'D4'], 4, 0.15],
      [16, ['F3', 'A3', 'C4'], 8, 0.16],
      [24, ['G3', 'B3', 'D4'], 8, 0.17],
      [32, ['F3', 'A3', 'C4'], 12, 0.18],
      [44, ['G3', 'B3', 'D4'], 4, 0.17],
      [48, ['E3', 'G#3', 'B3'], 16, 0.20],
      [64, ['A3', 'C4', 'E4'], 16, 0.20],
      [80, ['F3', 'A3', 'C4'], 8, 0.20],
      [88, ['G3', 'B3', 'D4'], 8, 0.20],
      [96, ['D3', 'F3', 'A3'], 8, 0.21],
      [104, ['Bb2', 'D3', 'F3'], 8, 0.22],
      [112, ['E3', 'G#3', 'B3'], 16, 0.23],
    ]);

    const drums = expandDrums([
      { pattern: 'K..K..K.K..K.K..', vel: 0.66 },
      { pattern: '....S.......S..S', vel: 0.60 },
      { pattern: 'H.H.H.H.H.H.H.O.', vel: 0.32 },
      { pattern: 'C...............', vel: 0.42, start: 0, end: 16 },
      { pattern: 'C...............', vel: 0.44, start: 64, end: 80 },
    ], len);

    tracks.boss = {
      bpm: 146,
      length: len,
      loopStart: 0,
      echoWet: 0.26,
      echoTime: 0.20,
      echoTimeL: 0.155,
      echoTimeR: 0.208,
      echoFeedback: 0.29,
      voices: [
        { inst: 'strings', events: buildVoiceMap(strings, len) },
        { inst: 'slapbass', events: buildVoiceMap(bass, len) },
        { inst: 'brass', events: buildVoiceMap(brass, len) },
        { inst: 'lead', events: buildVoiceMap(lead, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 7. FINALBOSS — "Wrath of the Astral Mana Beast" (D Minor -> F Minor, 160 BPM)
  // Epic fast-tempo multi-layered Mana Beast finale: harp storm + brass + lead + strings!
  // --------------------------------------------------------------------------
  {
    const len = 128; // 8 bars of blazing 16th-note intensity
    const lead = [
      // Bar 1-2: soaring tragic-heroic Dm -> Bb -> C -> A7 theme
      [0, 'D5', 2, 0.70], [2, 'F5', 2, 0.66], [4, 'A5', 4, 0.74], [8, 'G5', 2, 0.68], [10, 'F5', 2, 0.66], [12, 'E5', 4, 0.70],
      [16, 'F5', 3, 0.70], [19, 'G5', 3, 0.70], [22, 'A5', 2, 0.72], [24, 'Bb5', 4, 0.74], [28, 'A5', 4, 0.70],
      // Bar 3-4: Gm -> Dm -> Eb (Neapolitan!) -> A7
      [32, 'G5', 2, 0.70], [34, 'Bb5', 2, 0.72], [36, 'D6', 4, 0.76], [40, 'C6', 2, 0.72], [42, 'Bb5', 2, 0.70], [44, 'A5', 4, 0.72],
      [48, 'Bb5', 2, 0.72], [50, 'G5', 2, 0.68], [52, 'Eb5', 4, 0.70], [56, 'E5', 4, 0.72], [60, 'C#5', 4, 0.70],
      // Bar 5-6: dramatic modulation to F Minor! (Fm -> Db -> Eb -> C7)
      [64, 'F5', 2, 0.72], [66, 'Ab5', 2, 0.70], [68, 'C6', 4, 0.76], [72, 'Bb5', 2, 0.72], [74, 'Ab5', 2, 0.70], [76, 'G5', 4, 0.72],
      [80, 'Ab5', 3, 0.72], [83, 'Bb5', 3, 0.72], [86, 'C6', 2, 0.74], [88, 'Db6', 4, 0.78], [92, 'C6', 4, 0.74],
      // Bar 7-8: astral climax cascade back to A7 -> Dm!
      [96, 'Bb5', 2, 0.74], [98, 'Ab5', 2, 0.70], [100, 'G5', 2, 0.70], [102, 'F5', 2, 0.68], [104, 'E5', 4, 0.74], [108, 'G5', 4, 0.74],
      [112, 'A5', 4, 0.76], [116, 'Bb5', 2, 0.74], [118, 'A5', 2, 0.72], [120, 'G5', 2, 0.70], [122, 'F5', 2, 0.70], [124, 'E5', 4, 0.74],
    ];

    // Dramatic heroic synth-brass harmony swells & stabs (Meridian Dance grandeur!)
    const brass = [
      [0, 'A4', 6, 0.44], [12, 'A4', 4, 0.44],
      [16, 'D5', 6, 0.44], [24, 'E5', 6, 0.46],
      [32, 'D5', 6, 0.46], [44, 'D5', 4, 0.44],
      [48, 'G4', 6, 0.48], [56, 'A4', 6, 0.50],
      [64, 'C5', 6, 0.48], [76, 'C5', 4, 0.46],
      [80, 'F5', 6, 0.48], [88, 'G5', 6, 0.50],
      [96, 'F5', 6, 0.50], [104, 'G5', 6, 0.52],
      [112, 'E5', 8, 0.52], [120, 'C#5', 8, 0.50],
    ];

    // Shimmering rapid 16th-note Harp arpeggios cutting through the battle (Kikuta signature!)
    const harp = expandArps([
      { start: 0, dur: 16, notes: ['D4', 'F4', 'A4', 'D5'], stepSize: 2, noteDur: 3, vel: 0.34 },
      { start: 16, dur: 8, notes: ['Bb3', 'D4', 'F4', 'Bb4'], stepSize: 2, noteDur: 3, vel: 0.34 },
      { start: 24, dur: 8, notes: ['C4', 'E4', 'G4', 'C5'], stepSize: 2, noteDur: 3, vel: 0.34 },
      { start: 32, dur: 16, notes: ['G4', 'Bb4', 'D5', 'G5'], stepSize: 2, noteDur: 3, vel: 0.35 },
      { start: 48, dur: 8, notes: ['Eb4', 'G4', 'Bb4', 'Eb5'], stepSize: 2, noteDur: 3, vel: 0.35 },
      { start: 56, dur: 8, notes: ['A3', 'C#4', 'E4', 'A4'], stepSize: 2, noteDur: 3, vel: 0.36 },
      { start: 64, dur: 16, notes: ['F4', 'Ab4', 'C5', 'F5'], stepSize: 2, noteDur: 3, vel: 0.36 },
      { start: 80, dur: 8, notes: ['Db4', 'F4', 'Ab4', 'Db5'], stepSize: 2, noteDur: 3, vel: 0.36 },
      { start: 88, dur: 8, notes: ['Eb4', 'G4', 'Bb4', 'Eb5'], stepSize: 2, noteDur: 3, vel: 0.36 },
      { start: 96, dur: 8, notes: ['Bb3', 'Db4', 'F4', 'Bb4'], stepSize: 2, noteDur: 3, vel: 0.36 },
      { start: 104, dur: 8, notes: ['C4', 'E4', 'G4', 'C5'], stepSize: 2, noteDur: 3, vel: 0.36 },
      { start: 112, dur: 16, notes: ['A3', 'C#4', 'E4', 'A4', 'C#5', 'E5', 'A4', 'E4'], stepSize: 2, noteDur: 3, vel: 0.38 },
    ]);

    const strings = expandPads([
      [0, ['D3', 'A3', 'F4'], 16, 0.22],
      [16, ['Bb2', 'F3', 'D4'], 8, 0.22],
      [24, ['C3', 'G3', 'E4'], 8, 0.22],
      [32, ['G3', 'D4', 'Bb4'], 16, 0.23],
      [48, ['Eb3', 'Bb3', 'G4'], 8, 0.23],
      [56, ['A2', 'E3', 'C#4'], 8, 0.24],
      [64, ['F3', 'C4', 'Ab4'], 16, 0.25],
      [80, ['Db3', 'Ab3', 'F4'], 8, 0.25],
      [88, ['Eb3', 'Bb3', 'G4'], 8, 0.25],
      [96, ['Bb2', 'F3', 'Db4'], 8, 0.25],
      [104, ['C3', 'G3', 'E4'], 8, 0.26],
      [112, ['A2', 'E3', 'C#4'], 16, 0.26],
    ]);

    const bass = [];
    const finalRoots = [
      ['D2', 'D3', 'D2', 'D3'],
      ['Bb1', 'Bb2', 'C2', 'C3'],
      ['G2', 'G3', 'G2', 'G3'],
      ['Eb2', 'Eb3', 'A1', 'A2'],
      ['F2', 'F3', 'F2', 'F3'],
      ['Db2', 'Db3', 'Eb2', 'Eb3'],
      ['Bb1', 'Bb2', 'C2', 'C3'],
      ['A1', 'A2', 'A1', 'E2'],
    ];
    for (let bar = 0; bar < 8; bar++) {
      const [lo1, hi1, lo2, hi2] = finalRoots[bar];
      const b = bar * 16;
      for (let s = 0; s < 16; s += 2) {
        const hi = s % 4 === 2;
        const note = s < 8 ? (hi ? hi1 : lo1) : (hi ? hi2 : lo2);
        bass.push([b + s, note, 1.8, hi ? 0.56 : 0.68]);
      }
    }

    const drums = expandDrums([
      { pattern: 'K.K.K.K.K.K.K.KK', vel: 0.64 },
      { pattern: '....S.......S...', vel: 0.64 },
      { pattern: 'H.H.H.H.H.H.H.H.', vel: 0.32 },
      { pattern: 'C...............', vel: 0.48, start: 0, end: 16 },
      { pattern: 'C...............', vel: 0.50, start: 64, end: 80 },
      { pattern: 'C.......C.......', vel: 0.46, start: 112, end: 128 },
    ], len);

    tracks.finalboss = {
      bpm: 160,
      length: len,
      loopStart: 0,
      echoWet: 0.30,
      echoTime: 0.19,
      echoTimeL: 0.148,
      echoTimeR: 0.198,
      echoFeedback: 0.31,
      voices: [
        { inst: 'strings', events: buildVoiceMap(strings, len) },
        { inst: 'slapbass', events: buildVoiceMap(bass, len) },
        { inst: 'brass', events: buildVoiceMap(brass, len) },
        { inst: 'harp', events: buildVoiceMap(harp, len) },
        { inst: 'lead', events: buildVoiceMap(lead, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 8. VICTORY — "Triumph of the Three Seals" (C Major Fanfare + Joyful Loop, 124 BPM)
  // Steps 0..31: Classic triumphant 16-bit RPG victory fanfare!
  // Steps 32..95 (loopStart: 32): Warm celebratory resolution loop!
  // --------------------------------------------------------------------------
  {
    const len = 96; // 2-bar fanfare + 4-bar celebratory loop
    const brass = [
      // Triumphant RPG Fanfare (Bars 1-2: C -> Ab -> Bb -> C!)
      [0, 'C5', 2, 0.70], [2, 'C5', 2, 0.68], [4, 'C5', 2, 0.68], [6, 'C5', 4, 0.74],
      [10, 'Ab4', 4, 0.70], [14, 'Bb4', 4, 0.72],
      [18, 'C5', 3, 0.74], [21, 'Bb4', 2, 0.66], [23, 'C5', 9, 0.78],
      // Harmony accents in fanfare
      [6, 'G4', 4, 0.50], [10, 'Eb4', 4, 0.50], [14, 'F4', 4, 0.50], [23, 'G4', 9, 0.54], [23, 'E4', 9, 0.50],
    ];

    const flute = [
      // Joyful celebratory melody (Bars 3-6, loops cleanly)
      [32, 'G5', 4, 0.60], [36, 'E5', 2, 0.56], [38, 'F5', 2, 0.56], [40, 'G5', 4, 0.62], [44, 'C6', 4, 0.64],
      [48, 'B5', 4, 0.60], [52, 'A5', 4, 0.58], [56, 'G5', 6, 0.60], [62, 'E5', 2, 0.54],
      [64, 'F5', 4, 0.60], [68, 'A5', 4, 0.62], [72, 'G5', 4, 0.60], [76, 'E5', 4, 0.58],
      [80, 'D5', 4, 0.58], [84, 'E5', 2, 0.56], [86, 'F5', 2, 0.56], [88, 'G5', 8, 0.62],
    ];

    const harp = [
      // Sparkling victory glissando on fanfare resolve!
      [23, 'C4', 6, 0.45], [24, 'E4', 6, 0.46], [25, 'G4', 6, 0.48], [26, 'C5', 6, 0.50],
      [27, 'E5', 6, 0.50], [28, 'G5', 6, 0.52], [29, 'C6', 6, 0.54],
      ...expandArps([
        { start: 32, dur: 16, notes: ['C4', 'G4', 'E5', 'G4'], stepSize: 2, noteDur: 5, vel: 0.40 },
        { start: 48, dur: 16, notes: ['G3', 'D4', 'B4', 'D5'], stepSize: 2, noteDur: 5, vel: 0.40 },
        { start: 64, dur: 8, notes: ['F3', 'C4', 'A4', 'C5'], stepSize: 2, noteDur: 5, vel: 0.40 },
        { start: 72, dur: 8, notes: ['C4', 'G4', 'E5', 'G4'], stepSize: 2, noteDur: 5, vel: 0.40 },
        { start: 80, dur: 8, notes: ['D4', 'A4', 'F5', 'A4'], stepSize: 2, noteDur: 5, vel: 0.40 },
        { start: 88, dur: 8, notes: ['G3', 'D4', 'B4', 'G5'], stepSize: 2, noteDur: 5, vel: 0.42 },
      ]),
    ];

    const bell = [
      [6, 'C6', 6, 0.42], [10, 'Ab5', 4, 0.38], [14, 'Bb5', 4, 0.40], [23, 'C6', 10, 0.48],
      [32, 'C6', 8, 0.32], [48, 'B5', 8, 0.30], [64, 'A5', 8, 0.30], [88, 'G5', 8, 0.32],
    ];

    const bass = [
      // Fanfare bass
      [0, 'C2', 2, 0.62], [2, 'C2', 2, 0.56], [4, 'C2', 2, 0.56], [6, 'C2', 4, 0.66],
      [10, 'Ab1', 4, 0.64], [14, 'Bb1', 4, 0.64], [18, 'C2', 3, 0.66], [21, 'Bb1', 2, 0.60], [23, 'C2', 9, 0.68],
      // Loop bass
      [32, 'C2', 4, 0.58], [36, 'G2', 4, 0.52], [40, 'C2', 4, 0.56], [44, 'E2', 4, 0.52],
      [48, 'G2', 4, 0.58], [52, 'D2', 4, 0.52], [56, 'G2', 4, 0.56], [60, 'B2', 4, 0.52],
      [64, 'F2', 4, 0.58], [68, 'C2', 4, 0.52], [72, 'E2', 4, 0.56], [76, 'C2', 4, 0.52],
      [80, 'D2', 4, 0.58], [84, 'A2', 4, 0.52], [88, 'G2', 4, 0.58], [92, 'G2', 4, 0.54],
    ];

    const strings = expandPads([
      [32, ['C3', 'E3', 'G3'], 16, 0.20],
      [48, ['G3', 'B3', 'D4'], 16, 0.20],
      [64, ['F3', 'A3', 'C4'], 8, 0.20],
      [72, ['C3', 'E3', 'G3'], 8, 0.20],
      [80, ['D3', 'F3', 'A3'], 8, 0.20],
      [88, ['G3', 'B3', 'D4'], 8, 0.21],
    ]);

    const drums = [
      // Fanfare snare hits & crash
      [0, 'S', 1, 0.48], [2, 'S', 1, 0.46], [4, 'S', 1, 0.48], [6, 'K', 1, 0.62], [6, 'C', 1, 0.45],
      [10, 'K', 1, 0.58], [10, 'S', 1, 0.46], [14, 'K', 1, 0.58], [14, 'S', 1, 0.48],
      [18, 'K', 1, 0.60], [21, 'S', 1, 0.48], [23, 'K', 1, 0.66], [23, 'C', 1, 0.54],
      ...expandDrums([
        { pattern: 'K.......K...K...', vel: 0.42, start: 32, end: 96 },
        { pattern: '....S.......S...', vel: 0.34, start: 32, end: 96 },
        { pattern: '..X.x.X...X.x.O.', vel: 0.24, start: 32, end: 96 },
      ], len),
    ];

    tracks.victory = {
      bpm: 124,
      length: len,
      loopStart: 32,
      echoWet: 0.40,
      echoTime: 0.25,
      echoTimeL: 0.185,
      echoTimeR: 0.248,
      echoFeedback: 0.35,
      voices: [
        { inst: 'strings', events: buildVoiceMap(strings, len) },
        { inst: 'bass', events: buildVoiceMap(bass, len) },
        { inst: 'harp', events: buildVoiceMap(harp, len) },
        { inst: 'brass', events: buildVoiceMap(brass, len) },
        { inst: 'flute', events: buildVoiceMap(flute, len) },
        { inst: 'bell', events: buildVoiceMap(bell, len) },
        { inst: 'drum', events: buildVoiceMap(drums, len) },
      ],
    };
  }

  return tracks;
}

// ============================================================================
// SOUND ENGINE CLASS
// ============================================================================

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.masterWarmth = null;
    this.compressor = null;
    this.musicBus = null;
    this.musicWarmShelf = null;
    this.musicFilter = null;
    this.sfxBus = null;
    this.echoInput = null;
    this.echoDelay = null;
    this.echoDelayL = null;
    this.echoDelayR = null;
    this.echoFeedback = null;
    this.echoFeedbackL = null;
    this.echoFeedbackR = null;
    this.echoWetGain = null;

    this.whiteNoise = null;
    this.pinkNoise = null;
    this.metallicNoise = null;

    this.muted = false;
    this.volume = 0.72;

    this.tracks = createTracks();
    this.currentTrack = null;   // actively running track name
    this._desiredTrack = null;  // track requested (even before unlock)
    this._activeTrackGain = null;
    this._schedulerId = null;
    this._nextStepTime = 0;
    this._currentStep = 0;
    this._trackSessionId = 0;

    // Rate-limit timestamps for rapid UI/charge SFX
    this._lastSfxTime = new Map();
  }

  // Safe stereo panner helper (falls back to unity GainNode if StereoPannerNode unavailable)
  _createPanner(pan = 0) {
    const ctx = this.ctx;
    if (!ctx) return null;
    try {
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
        return panner;
      }
    } catch (_) { /* fall through to unity GainNode */ }
    const g = ctx.createGain();
    g.gain.setValueAtTime(1.0, ctx.currentTime);
    return g;
  }

  // --------------------------------------------------------------------------
  // Lifecycle & Controls
  // --------------------------------------------------------------------------

  unlock() {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this._setupGraph();
        this.ctx.addEventListener('statechange', () => {
          try {
            if (this.ctx && this.ctx.state === 'running') {
              if (this._desiredTrack && this.currentTrack !== this._desiredTrack) {
                this._startTrack(this._desiredTrack);
              }
            }
          } catch (_) { /* ignore */ }
        });
      }

      if (this.ctx.state === 'suspended') {
        const p = this.ctx.resume();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (this._desiredTrack && this.currentTrack !== this._desiredTrack) {
              this._startTrack(this._desiredTrack);
            }
          }).catch(() => {});
        }
      } else if (this.ctx.state === 'running') {
        if (this._desiredTrack && this.currentTrack !== this._desiredTrack) {
          this._startTrack(this._desiredTrack);
        }
      }
    } catch (_) {
      // Never throw if AudioContext is blocked or unsupported
    }
  }

  _setupGraph() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dynamics compressor to keep layered 16-bit audio warm & punchy without clipping
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-14, now);
    this.compressor.knee.setValueAtTime(16, now);
    this.compressor.ratio.setValueAtTime(3.6, now);
    this.compressor.attack.setValueAtTime(0.006, now);
    this.compressor.release.setValueAtTime(0.18, now);

    // Gentle SPC700 master warmth filter (soft roll-off above ~7.5 kHz so oscillators never sound harsh or plastic)
    this.masterWarmth = ctx.createBiquadFilter();
    this.masterWarmth.type = 'lowpass';
    this.masterWarmth.frequency.setValueAtTime(7500, now);
    this.masterWarmth.Q.setValueAtTime(0.55, now);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, now);

    this.compressor.connect(this.masterWarmth);
    this.masterWarmth.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Music bus with warm Super Famicom analog body + S-DSP 32kHz-inspired lowpass coloration
    this.musicBus = ctx.createGain();
    this.musicBus.gain.setValueAtTime(0.56, now);

    this.musicWarmShelf = ctx.createBiquadFilter();
    this.musicWarmShelf.type = 'lowshelf';
    this.musicWarmShelf.frequency.setValueAtTime(240, now);
    this.musicWarmShelf.gain.setValueAtTime(1.8, now);

    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.setValueAtTime(7400, now);
    this.musicFilter.Q.setValueAtTime(0.55, now);

    this.musicBus.connect(this.musicWarmShelf);
    this.musicWarmShelf.connect(this.musicFilter);
    this.musicFilter.connect(this.compressor);

    // Lush Dual-Tap Stereo-Panned SNES SPC700 Echo Bus (cross-fed L ~185ms / R ~245ms through warm 2400 Hz LPF)
    this.echoInput = ctx.createGain();
    this.echoInput.gain.setValueAtTime(1.0, now);

    // Gentle high-pass before delay loop keeps stereo echo airy without bass mud
    const echoHP = ctx.createBiquadFilter();
    echoHP.type = 'highpass';
    echoHP.frequency.setValueAtTime(165, now);
    echoHP.Q.setValueAtTime(0.6, now);
    this.echoInput.connect(echoHP);

    this.echoDelayL = ctx.createDelay(1.0);
    this.echoDelayL.delayTime.setValueAtTime(0.185, now);
    this.echoDelayR = ctx.createDelay(1.0);
    this.echoDelayR.delayTime.setValueAtTime(0.245, now);
    this.echoDelay = this.echoDelayL; // backward-compatible alias

    const echoToneL = ctx.createBiquadFilter();
    echoToneL.type = 'lowpass';
    echoToneL.frequency.setValueAtTime(2400, now);
    echoToneL.Q.setValueAtTime(0.7, now);

    const echoToneR = ctx.createBiquadFilter();
    echoToneR.type = 'lowpass';
    echoToneR.frequency.setValueAtTime(2320, now);
    echoToneR.Q.setValueAtTime(0.7, now);

    this.echoFeedbackL = ctx.createGain();
    this.echoFeedbackL.gain.setValueAtTime(0.34, now);
    this.echoFeedbackR = ctx.createGain();
    this.echoFeedbackR.gain.setValueAtTime(0.34, now);
    this.echoFeedback = this.echoFeedbackL; // backward-compatible alias

    const echoPanL = this._createPanner(-0.58);
    const echoPanR = this._createPanner(0.58);

    this.echoWetGain = ctx.createGain();
    this.echoWetGain.gain.setValueAtTime(0.36, now);

    // Left tap chain + cross-feedback L -> R
    echoHP.connect(this.echoDelayL);
    this.echoDelayL.connect(echoToneL);
    echoToneL.connect(this.echoFeedbackL);
    this.echoFeedbackL.connect(this.echoDelayR);
    echoToneL.connect(echoPanL);
    echoPanL.connect(this.echoWetGain);

    // Right tap chain + cross-feedback R -> L
    echoHP.connect(this.echoDelayR);
    this.echoDelayR.connect(echoToneR);
    echoToneR.connect(this.echoFeedbackR);
    this.echoFeedbackR.connect(this.echoDelayL);
    echoToneR.connect(echoPanR);
    echoPanR.connect(this.echoWetGain);

    this.echoWetGain.connect(this.musicFilter);

    // Crisp SFX bus routed into compressor & master warmth filter
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.setValueAtTime(0.78, now);
    this.sfxBus.connect(this.compressor);

    // Pre-generate reusable noise buffers
    this._createNoiseBuffers();
  }

  _createNoiseBuffers() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;

    // 1. White noise (1.5s)
    const whiteLen = Math.floor(sr * 1.5);
    this.whiteNoise = ctx.createBuffer(1, whiteLen, sr);
    const wd = this.whiteNoise.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      wd[i] = Math.random() * 2 - 1;
    }

    // 2. Pink noise (1.5s) — Paul Kellet's refined filter for warm breath/wind/roar
    const pinkLen = Math.floor(sr * 1.5);
    this.pinkNoise = ctx.createBuffer(1, pinkLen, sr);
    const pd = this.pinkNoise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pinkLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    // 3. Stepped LFSR-like metallic retro noise (0.4s)
    const metLen = Math.floor(sr * 0.4);
    this.metallicNoise = ctx.createBuffer(1, metLen, sr);
    const md = this.metallicNoise.getChannelData(0);
    let lfsr = 0x7FFF;
    let hold = 0;
    for (let i = 0; i < metLen; i++) {
      if (i % 6 === 0) {
        const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
        lfsr = (lfsr >> 1) | (bit << 14);
        hold = (lfsr & 1) ? 0.8 : -0.8;
      }
      md[i] = hold;
    }
  }

  _updateMasterGain() {
    try {
      if (!this.ctx || !this.masterGain) return;
      const target = this.muted ? 0 : this.volume;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.02);
    } catch (_) { /* ignore */ }
  }

  setMuted(bool) {
    this.muted = !!bool;
    this._updateMasterGain();
  }

  toggleMute() {
    this.muted = !this.muted;
    this._updateMasterGain();
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  setVolume(vol) {
    const v = Number(vol);
    if (!Number.isFinite(v)) return;
    this.volume = Math.max(0, Math.min(1, v));
    this._updateMasterGain();
  }

  getVolume() {
    return this.volume;
  }

  // --------------------------------------------------------------------------
  // Music Playback & Smooth Crossfade Scheduler
  // --------------------------------------------------------------------------

  playMusic(trackName) {
    try {
      if (!trackName) {
        this.stopMusic();
        return;
      }
      if (!this.tracks[trackName]) return;

      // Idempotent if already playing or queued for this exact track
      if (this._desiredTrack === trackName && (this.currentTrack === trackName || !this.ctx || this.ctx.state !== 'running')) {
        return;
      }

      this._desiredTrack = trackName;

      if (!this.ctx) {
        // Wait for unlock() on first user gesture; desiredTrack will auto-start
        return;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
        return;
      }

      this._startTrack(trackName);
    } catch (_) {
      // Never throw
    }
  }

  stopMusic() {
    try {
      this._desiredTrack = null;
      this.currentTrack = null;
      this._trackSessionId++;
      if (this._schedulerId !== null) {
        clearInterval(this._schedulerId);
        this._schedulerId = null;
      }
      this._fadeOutActiveTrack(0.24);
    } catch (_) { /* ignore */ }
  }

  _fadeOutActiveTrack(fadeSec) {
    const oldGain = this._activeTrackGain;
    this._activeTrackGain = null;
    if (!oldGain || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const oldEcho = oldGain._echoBus;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
      oldGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      if (oldEcho) {
        oldEcho.gain.cancelScheduledValues(now);
        oldEcho.gain.setValueAtTime(Math.max(0.0001, oldEcho.gain.value), now);
        oldEcho.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      }
      setTimeout(() => {
        try { oldGain.disconnect(); } catch (_) {}
        try { if (oldEcho) oldEcho.disconnect(); } catch (_) {}
      }, Math.ceil((fadeSec + 0.15) * 1000));
    } catch (_) { /* ignore */ }
  }

  _startTrack(trackName) {
    const track = this.tracks[trackName];
    if (!track || !this.ctx) return;

    // Stop previous scheduler & crossfade out old track bus
    if (this._schedulerId !== null) {
      clearInterval(this._schedulerId);
      this._schedulerId = null;
    }
    this._fadeOutActiveTrack(0.26);

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const sessionId = ++this._trackSessionId;
    this.currentTrack = trackName;

    // Fresh per-track dry + echo gain nodes for clean crossfade transitions
    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, now);
    trackGain.gain.exponentialRampToValueAtTime(1.0, now + 0.16);
    trackGain.connect(this.musicBus);

    const trackEcho = ctx.createGain();
    trackEcho.gain.setValueAtTime(0.0001, now);
    trackEcho.gain.exponentialRampToValueAtTime(1.0, now + 0.16);
    if (this.echoInput) trackEcho.connect(this.echoInput);
    trackGain._echoBus = trackEcho;

    this._activeTrackGain = trackGain;

    // Tune dual-tap stereo SNES SPC700 echo to complement the track's tempo & mood
    if (this.echoDelayL && this.echoDelayR && this.echoWetGain) {
      const baseTime = track.echoTime || 0.25;
      const tL = track.echoTimeL !== undefined ? track.echoTimeL : Math.max(0.11, baseTime * 0.74);
      const tR = track.echoTimeR !== undefined ? track.echoTimeR : Math.max(0.15, baseTime * 0.98);
      const fb = track.echoFeedback !== undefined ? track.echoFeedback : 0.34;
      const wet = track.echoWet !== undefined ? track.echoWet : 0.34;
      this.echoDelayL.delayTime.setTargetAtTime(tL, now, 0.08);
      this.echoDelayR.delayTime.setTargetAtTime(tR, now, 0.08);
      if (this.echoFeedbackL) this.echoFeedbackL.gain.setTargetAtTime(fb, now, 0.08);
      if (this.echoFeedbackR) this.echoFeedbackR.gain.setTargetAtTime(fb, now, 0.08);
      this.echoWetGain.gain.setTargetAtTime(wet, now, 0.08);
    }

    this._currentStep = 0;
    this._nextStepTime = now + 0.04;

    const stepDur = 60 / track.bpm / 4; // 16th note duration in seconds
    const lookahead = 0.12;             // 120ms lookahead for rock-solid timing

    const tick = () => {
      if (sessionId !== this._trackSessionId || !this.ctx || this.ctx.state !== 'running') return;
      try {
        const currentTime = this.ctx.currentTime;
        // Guard against long tab backgrounding causing huge catch-up bursts
        if (this._nextStepTime < currentTime - 0.35) {
          this._nextStepTime = currentTime + 0.04;
        }
        while (this._nextStepTime < currentTime + lookahead) {
          this._scheduleStep(track, this._currentStep, this._nextStepTime, stepDur, trackGain);
          this._nextStepTime += stepDur;
          this._currentStep++;
          if (this._currentStep >= track.length) {
            this._currentStep = track.loopStart || 0;
          }
        }
      } catch (_) { /* ignore */ }
    };

    tick();
    this._schedulerId = setInterval(tick, 25);
  }

  _scheduleStep(track, step, time, stepDur, trackGain) {
    const voices = track.voices;
    for (let i = 0; i < voices.length; i++) {
      const v = voices[i];
      const bucket = v.events.get(step);
      if (!bucket) continue;
      for (let j = 0; j < bucket.length; j++) {
        const [, note, durSteps, vel] = bucket[j];
        if (v.inst === 'drum') {
          this._playDrum(note, time, vel, trackGain);
        } else {
          const freq = noteToFreq(note);
          if (freq > 0) {
            this._playInstrument(v.inst, freq, time, durSteps * stepDur, vel, trackGain);
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 16-Bit SNES SPC700 Acoustic Instrument Synthesizers
  // --------------------------------------------------------------------------

  _connectEcho(node, sendAmount, destNode = null) {
    const target = (destNode && destNode._echoBus) ? destNode._echoBus : this.echoInput;
    if (!target || !sendAmount) return;
    const send = this.ctx.createGain();
    send.gain.setValueAtTime(sendAmount, this.ctx.currentTime);
    node.connect(send);
    send.connect(target);
  }

  _playInstrument(inst, freq, time, dur, vel, dest) {
    switch (inst) {
      case 'flute':    return this._voiceFlute(freq, time, dur, vel, dest);
      case 'harp':     return this._voiceHarp(freq, time, dur, vel, dest);
      case 'marimba':  return this._voiceMarimba(freq, time, dur, vel, dest);
      case 'bell':     return this._voiceBell(freq, time, dur, vel, dest);
      case 'strings':  return this._voiceStrings(freq, time, dur, vel, dest);
      case 'brass':    return this._voiceBrass(freq, time, dur, vel, dest);
      case 'lead':     return this._voiceLead(freq, time, dur, vel, dest);
      case 'bass':     return this._voiceBass(freq, time, dur, vel, dest, false);
      case 'slapbass': return this._voiceBass(freq, time, dur, vel, dest, true);
      default:         return this._voiceFlute(freq, time, dur, vel, dest);
    }
  }

  // Expressive Breathy Pan Flute / Ocarina
  // 35ms smooth breathy attack, subtle 0.985x->1.0x pitch scoop, delayed warm vibrato, pink-noise chiff, octave-sub warmth
  _voiceFlute(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const safeDur = Math.max(0.05, dur);
    const attack = Math.min(0.035, safeDur * 0.35);
    const scoopDur = Math.min(0.042, safeDur * 0.38);
    const end = time + safeDur + 0.16;

    const env = ctx.createGain();
    const peak = vel * 0.24;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.88, time + Math.max(attack + 0.005, safeDur * 0.86));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const fLow = Math.max(300, Math.min(2200, freq * 2.2));
    const fHigh = Math.max(400, Math.min(3200, freq * 3.5));
    filter.frequency.setValueAtTime(fLow, time);
    filter.frequency.linearRampToValueAtTime(fHigh, time + attack * 1.4);
    filter.Q.setValueAtTime(0.75, time);

    // Warm main triangle voice with upward onset pitch scoop (0.985x -> 1.0x)
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(Math.max(20, freq * 0.985), time);
    osc1.frequency.exponentialRampToValueAtTime(Math.max(20, freq), time + scoopDur);

    // Octave-sub warmth (adds woody acoustic resonance beneath the pan flute)
    const oscSub = ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(Math.max(20, freq * 0.5 * 0.985), time);
    oscSub.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 0.5), time + scoopDur);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.17, time);

    // Airy 2nd harmonic overtone
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(Math.max(20, freq * 2 * 0.985), time);
    osc2.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 2), time + scoopDur);
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.11, time);

    // Warm delayed vibrato LFO (stays pure during onset scoop, blooms smoothly on sustain)
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.4, time);
    const lfoGain = ctx.createGain();
    const vibDelay = time + Math.min(0.055, safeDur * 0.25);
    const vibFull = time + Math.min(0.20, Math.max(0.08, safeDur * 0.65));
    lfoGain.gain.setValueAtTime(0.0, time);
    lfoGain.gain.setValueAtTime(0.0, vibDelay);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0085, vibFull);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    const pan = this._createPanner(0.08);
    osc1.connect(filter);
    oscSub.connect(subGain);
    subGain.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(pan);
    pan.connect(dest);
    this._connectEcho(pan, 0.48, dest);

    // Soft pink-noise breath chiff on note onset
    if (this.pinkNoise) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.pinkNoise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(3400, freq * 2.15), time);
      bp.Q.setValueAtTime(2.4, time);
      const bEnv = ctx.createGain();
      bEnv.gain.setValueAtTime(0.0001, time);
      bEnv.gain.linearRampToValueAtTime(vel * 0.075, time + 0.016);
      bEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.078);
      breath.connect(bp);
      bp.connect(bEnv);
      bEnv.connect(pan);
      breath.start(time, Math.random() * 0.8, 0.095);
    }

    osc1.start(time);
    oscSub.start(time);
    osc2.start(time);
    lfo.start(time);
    osc1.stop(end + 0.02);
    oscSub.stop(end + 0.02);
    osc2.stop(end + 0.02);
    lfo.stop(end + 0.02);
  }

  // Lush Celtic Harp — dual slightly detuned triangle+sine pluck with silky resonance decay & high-register shimmer
  _voiceHarp(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const decay = Math.max(0.38, Math.min(1.22, dur + 0.34));
    const end = time + decay;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.23, time + 0.004);
    env.gain.exponentialRampToValueAtTime(vel * 0.085, time + Math.min(0.18, decay * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5400, freq * 6.0), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.45), time + Math.min(0.28, decay * 0.55));
    filter.Q.setValueAtTime(1.1, time);

    // Dual slightly detuned triangle + sine string body
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-3.5, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.setValueAtTime(3.5, time);
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.72, time);

    // Delicate octave & 12th high-register pluck shimmer
    const shim2 = ctx.createOscillator();
    shim2.type = 'sine';
    shim2.frequency.setValueAtTime(freq * 2, time);
    const shim2Gain = ctx.createGain();
    shim2Gain.gain.setValueAtTime(0.22, time);
    shim2Gain.gain.exponentialRampToValueAtTime(0.004, time + Math.min(0.17, decay * 0.45));

    const shim3 = ctx.createOscillator();
    shim3.type = 'sine';
    shim3.frequency.setValueAtTime(freq * 3, time);
    const shim3Gain = ctx.createGain();
    const hiBoost = freq > 440 ? 0.085 : 0.055;
    shim3Gain.gain.setValueAtTime(hiBoost, time);
    shim3Gain.gain.exponentialRampToValueAtTime(0.002, time + Math.min(0.095, decay * 0.3));

    // Gentle pitch-mapped stereo spread across the harp strings
    const panVal = Math.max(-0.28, Math.min(0.28, ((freq - 380) / 700) * 0.28));
    const pan = this._createPanner(panVal);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    shim2.connect(shim2Gain);
    shim2Gain.connect(filter);
    shim3.connect(shim3Gain);
    shim3Gain.connect(filter);
    filter.connect(env);
    env.connect(pan);
    pan.connect(dest);
    this._connectEcho(pan, 0.54, dest);

    osc1.start(time);
    osc2.start(time);
    shim2.start(time);
    shim3.start(time);
    osc1.stop(end + 0.02);
    osc2.stop(end + 0.02);
    shim2.stop(end + 0.02);
    shim3.stop(end + 0.02);
  }

  // Round Woody Resonant Marimba / Kalimba (Rosewood fundamental + 4th & bar overtones + soft mallet tap)
  _voiceMarimba(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const decay = Math.max(0.15, Math.min(0.36, dur * 1.15));
    const end = time + decay;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.25, time + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    // Warm fundamental with tiny mallet strike pitch transient
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.012, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.009);

    // Round mahogany body warmth
    const woodBody = ctx.createOscillator();
    woodBody.type = 'triangle';
    woodBody.frequency.setValueAtTime(freq, time);
    const bodyFilt = ctx.createBiquadFilter();
    bodyFilt.type = 'lowpass';
    bodyFilt.frequency.setValueAtTime(Math.min(2400, freq * 2.4), time);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.24, time);

    // Classic acoustic marimba 4th-harmonic mallet overtone
    const ot4 = ctx.createOscillator();
    ot4.type = 'sine';
    ot4.frequency.setValueAtTime(freq * 3.98, time);
    const ot4Gain = ctx.createGain();
    ot4Gain.gain.setValueAtTime(vel * 0.125, time);
    ot4Gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.038);

    // Subtle kalimba/wood-bar resonant partial
    const otBar = ctx.createOscillator();
    otBar.type = 'sine';
    otBar.frequency.setValueAtTime(freq * 2.756, time);
    const otBarGain = ctx.createGain();
    otBarGain.gain.setValueAtTime(vel * 0.055, time);
    otBarGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.024);

    const panVal = Math.max(-0.24, Math.min(0.18, ((freq - 440) / 650) * 0.22 - 0.05));
    const pan = this._createPanner(panVal);

    osc.connect(env);
    woodBody.connect(bodyFilt);
    bodyFilt.connect(bodyGain);
    bodyGain.connect(env);
    ot4.connect(ot4Gain);
    ot4Gain.connect(pan);
    otBar.connect(otBarGain);
    otBarGain.connect(pan);
    env.connect(pan);
    pan.connect(dest);
    this._connectEcho(pan, 0.26, dest);

    // Soft acoustic wooden mallet tap transient
    if (this.pinkNoise) {
      const tap = ctx.createBufferSource();
      tap.buffer = this.pinkNoise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(2600, freq * 2.2), time);
      bp.Q.setValueAtTime(2.0, time);
      const tEnv = ctx.createGain();
      tEnv.gain.setValueAtTime(vel * 0.08, time);
      tEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.014);
      tap.connect(bp);
      bp.connect(tEnv);
      tEnv.connect(pan);
      tap.start(time, Math.random() * 0.7, 0.02);
    }

    osc.start(time);
    woodBody.start(time);
    ot4.start(time);
    otBar.start(time);
    osc.stop(end + 0.02);
    woodBody.stop(end + 0.02);
    ot4.stop(time + 0.05);
    otBar.stop(time + 0.035);
  }

  // Crystalline Water Bell / Celesta (warm detuned sine pair + glassy partials + stereo sparkle)
  _voiceBell(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const decay = Math.max(0.58, Math.min(1.45, dur + 0.48));
    const end = time + decay;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.19, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-2.5, time);

    const osc1b = ctx.createOscillator();
    osc1b.type = 'sine';
    osc1b.frequency.setValueAtTime(freq, time);
    osc1b.detune.setValueAtTime(2.5, time);
    const o1bGain = ctx.createGain();
    o1bGain.gain.setValueAtTime(0.55, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.996, time);
    const o2Gain = ctx.createGain();
    o2Gain.gain.setValueAtTime(0.22, time);
    o2Gain.gain.exponentialRampToValueAtTime(0.001, time + decay * 0.45);

    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(freq * 2.0, time);
    const o3Gain = ctx.createGain();
    o3Gain.gain.setValueAtTime(0.13, time);
    o3Gain.gain.exponentialRampToValueAtTime(0.001, time + decay * 0.65);

    const panVal = Math.max(-0.28, Math.min(0.28, ((freq - 800) / 1000) * 0.25 + 0.12));
    const pan = this._createPanner(panVal);

    osc1.connect(env);
    osc1b.connect(o1bGain);
    o1bGain.connect(env);
    osc2.connect(o2Gain);
    o2Gain.connect(env);
    osc3.connect(o3Gain);
    o3Gain.connect(env);

    env.connect(pan);
    pan.connect(dest);
    this._connectEcho(pan, 0.58, dest);

    osc1.start(time);
    osc1b.start(time);
    osc2.start(time);
    osc3.start(time);
    osc1.stop(end + 0.02);
    osc1b.stop(end + 0.02);
    osc2.stop(end + 0.02);
    osc3.stop(end + 0.02);
  }

  // Warm Strings / Choir Pad — soft detuned 3-voice filtered saw/triangle swell with 120ms lush attack & stereo spread
  _voiceStrings(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const safeDur = Math.max(0.08, dur);
    const attack = Math.min(0.12, safeDur * 0.45);
    const release = 0.36;
    const end = time + safeDur + release;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.14, time + attack);
    env.gain.setValueAtTime(vel * 0.132, time + Math.max(attack + 0.01, safeDur));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, time);
    filter.frequency.linearRampToValueAtTime(2050, time + Math.min(safeDur * 0.7, attack * 2.2));
    filter.frequency.linearRampToValueAtTime(1120, end);
    filter.Q.setValueAtTime(0.8, time);

    // 3-voice lush stereo choir/string ensemble: Left Saw (-9c), Center Triangle (warm choir core), Right Saw (+9c)
    const oscL = ctx.createOscillator();
    oscL.type = 'sawtooth';
    oscL.frequency.setValueAtTime(freq, time);
    oscL.detune.setValueAtTime(-9, time);
    const gainL = ctx.createGain();
    gainL.gain.setValueAtTime(0.38, time);
    const panL = this._createPanner(-0.42);

    const oscC = ctx.createOscillator();
    oscC.type = 'triangle';
    oscC.frequency.setValueAtTime(freq, time);
    const gainC = ctx.createGain();
    gainC.gain.setValueAtTime(0.58, time);

    const oscR = ctx.createOscillator();
    oscR.type = 'sawtooth';
    oscR.frequency.setValueAtTime(freq, time);
    oscR.detune.setValueAtTime(9, time);
    const gainR = ctx.createGain();
    gainR.gain.setValueAtTime(0.38, time);
    const panR = this._createPanner(0.42);

    oscL.connect(gainL);
    gainL.connect(panL);
    panL.connect(filter);

    oscC.connect(gainC);
    gainC.connect(filter);

    oscR.connect(gainR);
    gainR.connect(panR);
    panR.connect(filter);

    filter.connect(env);
    env.connect(dest);
    this._connectEcho(env, 0.42, dest);

    oscL.start(time);
    oscC.start(time);
    oscR.start(time);
    oscL.stop(end + 0.02);
    oscC.stop(end + 0.02);
    oscR.stop(end + 0.02);
  }

  // Heroic Warm 16-bit SNES Synth Brass (detuned stereo saws + warm triangle core + sub-octave swell, zero ear fatigue)
  _voiceBrass(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const safeDur = Math.max(0.05, dur);
    const end = time + safeDur + 0.11;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.20, time + 0.022);
    env.gain.setValueAtTime(vel * 0.17, time + Math.max(0.03, safeDur * 0.85));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, time);
    filter.frequency.exponentialRampToValueAtTime(Math.min(3500, Math.max(1200, freq * 4.5)), time + 0.048);
    filter.frequency.exponentialRampToValueAtTime(Math.max(920, freq * 2.2), time + safeDur + 0.06);
    filter.Q.setValueAtTime(1.2, time);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-7, time);
    const pan1 = this._createPanner(-0.20);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.setValueAtTime(7, time);
    const pan2 = this._createPanner(0.20);
    const o2Gain = ctx.createGain();
    o2Gain.gain.setValueAtTime(0.85, time);

    const core = ctx.createOscillator();
    core.type = 'triangle';
    core.frequency.setValueAtTime(freq, time);
    const coreGain = ctx.createGain();
    coreGain.gain.setValueAtTime(0.40, time);

    // Subtle orchestral sub-octave warmth
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(Math.max(20, freq * 0.5), time);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.15, time);

    osc1.connect(pan1);
    pan1.connect(filter);
    osc2.connect(o2Gain);
    o2Gain.connect(pan2);
    pan2.connect(filter);
    core.connect(coreGain);
    coreGain.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);

    filter.connect(env);
    env.connect(dest);
    this._connectEcho(env, 0.30, dest);

    osc1.start(time);
    osc2.start(time);
    core.start(time);
    sub.start(time);
    osc1.stop(end + 0.02);
    osc2.stop(end + 0.02);
    core.stop(end + 0.02);
    sub.stop(end + 0.02);
  }

  // Heroic SNES Boss Brassy Lead — lush detuned stereo saws + warm triangle core + singing vibrato (zero harshness)
  _voiceLead(freq, time, dur, vel, dest) {
    const ctx = this.ctx;
    const safeDur = Math.max(0.05, dur);
    const end = time + safeDur + 0.10;
    const scoopDur = Math.min(0.020, safeDur * 0.25);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.185, time + 0.012);
    env.gain.setValueAtTime(vel * 0.155, time + Math.max(0.02, safeDur * 0.85));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, time);
    filter.frequency.exponentialRampToValueAtTime(Math.min(3800, Math.max(1400, freq * 3.8)), time + 0.028);
    filter.frequency.exponentialRampToValueAtTime(Math.min(2700, Math.max(1050, freq * 2.6)), time + safeDur + 0.04);
    filter.Q.setValueAtTime(1.2, time);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(Math.max(20, freq * 0.992), time);
    osc1.frequency.exponentialRampToValueAtTime(freq, time + scoopDur);
    osc1.detune.setValueAtTime(-6, time);
    const pan1 = this._createPanner(-0.15);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(Math.max(20, freq * 0.992), time);
    osc2.frequency.exponentialRampToValueAtTime(freq, time + scoopDur);
    osc2.detune.setValueAtTime(6, time);
    const pan2 = this._createPanner(0.15);
    const o2Gain = ctx.createGain();
    o2Gain.gain.setValueAtTime(0.82, time);

    const core = ctx.createOscillator();
    core.type = 'triangle';
    core.frequency.setValueAtTime(Math.max(20, freq * 0.992), time);
    core.frequency.exponentialRampToValueAtTime(freq, time + scoopDur);
    const coreGain = ctx.createGain();
    coreGain.gain.setValueAtTime(0.45, time);

    const edge = ctx.createOscillator();
    edge.type = 'square';
    edge.frequency.setValueAtTime(Math.max(20, freq * 0.992), time);
    edge.frequency.exponentialRampToValueAtTime(freq, time + scoopDur);
    const edgeGain = ctx.createGain();
    edgeGain.gain.setValueAtTime(0.20, time);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.8, time);
    const lfoGain = ctx.createGain();
    const vibStart = time + Math.min(0.055, safeDur * 0.28);
    lfoGain.gain.setValueAtTime(0, time);
    lfoGain.gain.setValueAtTime(0, vibStart);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0075, time + Math.min(0.14, safeDur * 0.65));
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);
    lfoGain.connect(core.frequency);
    lfoGain.connect(edge.frequency);

    osc1.connect(pan1);
    pan1.connect(filter);
    osc2.connect(o2Gain);
    o2Gain.connect(pan2);
    pan2.connect(filter);
    core.connect(coreGain);
    coreGain.connect(filter);
    edge.connect(edgeGain);
    edgeGain.connect(filter);

    filter.connect(env);
    env.connect(dest);
    this._connectEcho(env, 0.32, dest);

    osc1.start(time);
    osc2.start(time);
    core.start(time);
    edge.start(time);
    lfo.start(time);
    osc1.stop(end + 0.02);
    osc2.stop(end + 0.02);
    core.stop(end + 0.02);
    edge.stop(end + 0.02);
    lfo.stop(end + 0.02);
  }

  // Punchy Warm 16-bit Synth Bass & Groovy Kikuta Slap Bass
  _voiceBass(freq, time, dur, vel, dest, slap) {
    const ctx = this.ctx;
    const safeDur = Math.max(0.05, dur);
    const end = time + safeDur + 0.045;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.30, time + 0.005);
    env.gain.exponentialRampToValueAtTime(vel * 0.165, time + Math.min(0.105, safeDur));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(slap ? 2250 : 1100, time);
    filter.frequency.exponentialRampToValueAtTime(slap ? 360 : 280, time + 0.08);
    filter.Q.setValueAtTime(slap ? 2.2 : 1.3, time);

    // Solid warm low-end fundamental
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, time);

    const subWeight = ctx.createOscillator();
    subWeight.type = 'sine';
    subWeight.frequency.setValueAtTime(freq, time);
    const swGain = ctx.createGain();
    swGain.gain.setValueAtTime(0.45, time);

    // Warm punchy slap / fingered string body
    const body = ctx.createOscillator();
    body.type = slap ? 'sawtooth' : 'sawtooth';
    body.frequency.setValueAtTime(freq, time);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(slap ? 0.56 : 0.42, time);

    sub.connect(filter);
    subWeight.connect(swGain);
    swGain.connect(filter);
    body.connect(bodyGain);
    bodyGain.connect(filter);

    // Iconic Kikuta SNES slap-bass thumb-pop harmonic burst on attack
    if (slap) {
      const pop = ctx.createOscillator();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(freq * 2.0, time);
      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.42, time);
      popGain.gain.exponentialRampToValueAtTime(0.001, time + 0.036);
      pop.connect(popGain);
      popGain.connect(filter);
      pop.start(time);
      pop.stop(time + 0.045);
    }

    filter.connect(env);
    env.connect(dest);

    sub.start(time);
    subWeight.start(time);
    body.start(time);
    sub.stop(end + 0.02);
    subWeight.stop(end + 0.02);
    body.stop(end + 0.02);
  }

  // Secret of Mana World Percussion Kit
  // K=Kick, S=Snare, H/O=Hi-Hat, X/x=Cabasa/Shaker, B=High Bongo/Slap Conga, b=Open Conga, G=Deep Tumba Conga, T/M=Toms, W=Woodblock, C=Crash
  _playDrum(kind, time, vel, dest) {
    const ctx = this.ctx;
    switch (kind) {
      case 'K': { // Warm Punchy 16-bit Acoustic Kick
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(142, time);
        osc.frequency.exponentialRampToValueAtTime(44, time + 0.085);
        const env = ctx.createGain();
        env.gain.setValueAtTime(vel * 0.43, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.145);
        osc.connect(env);
        env.connect(dest);
        osc.start(time);
        osc.stop(time + 0.155);

        // Subtle warm beater click so kick punches on all speakers
        const click = ctx.createOscillator();
        click.type = 'triangle';
        click.frequency.setValueAtTime(320, time);
        click.frequency.exponentialRampToValueAtTime(95, time + 0.018);
        const cEnv = ctx.createGain();
        cEnv.gain.setValueAtTime(vel * 0.14, time);
        cEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
        click.connect(cEnv);
        cEnv.connect(dest);
        click.start(time);
        click.stop(time + 0.028);
        break;
      }
      case 'S': { // Warm Crisp SNES SPC700 Snare
        if (this.whiteNoise) {
          const src = ctx.createBufferSource();
          src.buffer = this.whiteNoise;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2050, time);
          bp.Q.setValueAtTime(0.85, time);
          const nEnv = ctx.createGain();
          nEnv.gain.setValueAtTime(vel * 0.27, time);
          nEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
          src.connect(bp);
          bp.connect(nEnv);
          nEnv.connect(dest);
          this._connectEcho(nEnv, 0.09, dest);
          src.start(time, Math.random() * 0.6, 0.15);
        }
        const tone = ctx.createOscillator();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(208, time);
        tone.frequency.exponentialRampToValueAtTime(116, time + 0.055);
        const tEnv = ctx.createGain();
        tEnv.gain.setValueAtTime(vel * 0.23, time);
        tEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
        tone.connect(tEnv);
        tEnv.connect(dest);
        tone.start(time);
        tone.stop(time + 0.085);
        break;
      }
      case 'H':
      case 'O': { // Crisp Closed / Open Hi-Hat
        if (!this.whiteNoise) break;
        const dur = kind === 'O' ? 0.13 : 0.038;
        const src = ctx.createBufferSource();
        src.buffer = this.whiteNoise;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(kind === 'O' ? 5800 : 7200, time);
        const env = ctx.createGain();
        env.gain.setValueAtTime(vel * 0.20, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        const pan = this._createPanner(0.18);
        src.connect(hp);
        hp.connect(env);
        env.connect(pan);
        pan.connect(dest);
        src.start(time, Math.random() * 0.8, dur + 0.02);
        break;
      }
      case 'X':
      case 'x': { // Kikuta Warm Cabasa / Jungle Maraca Shaker (accented & ghost pulse)
        const buf = this.pinkNoise || this.whiteNoise;
        if (!buf) break;
        const isAccent = kind === 'X';
        const dur = isAccent ? 0.056 : 0.036;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(isAccent ? 5100 : 4400, time);
        bp.Q.setValueAtTime(1.6, time);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(vel * (isAccent ? 0.24 : 0.13), time + 0.009);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        const pan = this._createPanner(isAccent ? 0.26 : 0.18);
        src.connect(bp);
        bp.connect(env);
        env.connect(pan);
        pan.connect(dest);
        this._connectEcho(pan, 0.14, dest);
        src.start(time, Math.random() * 0.8, dur + 0.02);
        break;
      }
      case 'T':
      case 'M': { // Resonant Tribal Floor / Mid Tom
        const hi = kind === 'M' ? 218 : 138;
        const lo = kind === 'M' ? 122 : 68;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hi, time);
        osc.frequency.exponentialRampToValueAtTime(lo, time + 0.12);
        const body = ctx.createOscillator();
        body.type = 'sine';
        body.frequency.setValueAtTime(hi * 0.99, time);
        body.frequency.exponentialRampToValueAtTime(lo, time + 0.13);
        const env = ctx.createGain();
        env.gain.setValueAtTime(vel * 0.24, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
        const pan = this._createPanner(kind === 'M' ? 0.20 : -0.24);
        osc.connect(env);
        body.connect(env);
        env.connect(pan);
        pan.connect(dest);
        this._connectEcho(pan, 0.18, dest);
        osc.start(time);
        body.start(time);
        osc.stop(time + 0.17);
        body.stop(time + 0.17);
        break;
      }
      case 'B': // Kikuta High Bongo / Slap Conga
      case 'b': // Warm Open Conga / Low Bongo
      case 'G': { // Deep Resonant Tumba Conga
        const cfg = kind === 'B'
          ? { hi: 435, lo: 295, pitchT: 0.042, decay: 0.085, gain: 0.25, pan: 0.24, slap: true }
          : kind === 'b'
            ? { hi: 305, lo: 202, pitchT: 0.055, decay: 0.115, gain: 0.27, pan: -0.22, slap: false }
            : { hi: 215, lo: 142, pitchT: 0.072, decay: 0.155, gain: 0.30, pan: -0.15, slap: false };

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(cfg.hi, time);
        osc.frequency.exponentialRampToValueAtTime(cfg.lo, time + cfg.pitchT);

        // Warm drumhead overtone resonance
        const skin = ctx.createOscillator();
        skin.type = 'triangle';
        skin.frequency.setValueAtTime(cfg.hi * 1.48, time);
        skin.frequency.exponentialRampToValueAtTime(cfg.lo * 1.42, time + cfg.pitchT);
        const skinGain = ctx.createGain();
        skinGain.gain.setValueAtTime(0.18, time);
        skinGain.gain.exponentialRampToValueAtTime(0.001, time + cfg.decay * 0.55);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(vel * cfg.gain, time + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, time + cfg.decay);

        const pan = this._createPanner(cfg.pan);
        osc.connect(env);
        skin.connect(skinGain);
        skinGain.connect(env);
        env.connect(pan);
        pan.connect(dest);
        this._connectEcho(pan, 0.22, dest);

        // Subtle palm-slap transient on high bongo / open conga
        if (this.pinkNoise) {
          const slapSrc = ctx.createBufferSource();
          slapSrc.buffer = this.pinkNoise;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(cfg.slap ? 1350 : 900, time);
          bp.Q.setValueAtTime(1.8, time);
          const sEnv = ctx.createGain();
          sEnv.gain.setValueAtTime(vel * (cfg.slap ? 0.14 : 0.08), time);
          sEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);
          slapSrc.connect(bp);
          bp.connect(sEnv);
          sEnv.connect(pan);
          slapSrc.start(time, Math.random() * 0.7, 0.024);
        }

        osc.start(time);
        skin.start(time);
        osc.stop(time + cfg.decay + 0.015);
        skin.stop(time + cfg.decay + 0.015);
        break;
      }
      case 'W': { // Hollow Rosewood Woodblock / Clave accent
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(840, time);
        osc.frequency.exponentialRampToValueAtTime(775, time + 0.026);
        const ot = ctx.createOscillator();
        ot.type = 'triangle';
        ot.frequency.setValueAtTime(1610, time);
        const otGain = ctx.createGain();
        otGain.gain.setValueAtTime(0.26, time);
        otGain.gain.exponentialRampToValueAtTime(0.001, time + 0.016);
        const env = ctx.createGain();
        env.gain.setValueAtTime(vel * 0.22, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.036);
        const pan = this._createPanner(0.18);
        osc.connect(env);
        ot.connect(otGain);
        otGain.connect(env);
        env.connect(pan);
        pan.connect(dest);
        this._connectEcho(pan, 0.24, dest);
        osc.start(time);
        ot.start(time);
        osc.stop(time + 0.045);
        ot.stop(time + 0.03);
        break;
      }
      case 'C': { // Warm Shimmering SNES Crash Cymbal
        if (!this.whiteNoise) break;
        const src = ctx.createBufferSource();
        src.buffer = this.whiteNoise;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(5200, time);
        bp.Q.setValueAtTime(0.65, time);
        const env = ctx.createGain();
        env.gain.setValueAtTime(vel * 0.23, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.56);
        const pan = this._createPanner(-0.14);
        src.connect(bp);
        bp.connect(env);
        env.connect(pan);
        pan.connect(dest);
        this._connectEcho(pan, 0.20, dest);
        src.start(time, Math.random() * 0.5, 0.58);
        break;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 25 Crisp Retro 16-Bit Sound Effects
  // --------------------------------------------------------------------------

  playSfx(name) {
    try {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      // Prevent rapid-fire audio spam on tick/blip effects
      if (name === 'dialogBlip' || name === 'chargeTick') {
        const minGap = name === 'dialogBlip' ? 0.042 : 0.055;
        const prev = this._lastSfxTime.get(name) || 0;
        if (now - prev < minGap) return;
        this._lastSfxTime.set(name, now);
      }

      const fn = this._sfxHandlers()[name];
      if (fn) fn(now);
    } catch (_) {
      // Never throw if AudioContext is unavailable or locked
    }
  }

  // Helper: quick single-tone synth burst into sfxBus
  _tone(type, fStart, fEnd, start, dur, gain, echoSend = 0) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, fStart), start);
    if (fEnd && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + dur);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + Math.min(0.006, dur * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(env);
    env.connect(this.sfxBus);
    if (echoSend > 0) this._connectEcho(env, echoSend);

    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  // Helper: filtered noise burst into sfxBus
  _noise(buffer, filterType, fStart, fEnd, q, start, dur, gain, echoSend = 0) {
    if (!buffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(Math.max(40, fStart), start);
    if (fEnd && fEnd !== fStart) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), start + dur);
    }
    filt.Q.setValueAtTime(q || 1, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + Math.min(0.01, dur * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    src.connect(filt);
    filt.connect(env);
    env.connect(this.sfxBus);
    if (echoSend > 0) this._connectEcho(env, echoSend);

    src.start(start, Math.random() * 0.35, dur + 0.02);
  }

  // Helper: play a crisp melodic note sequence for chimes/jingles
  _jingle(notes, type, baseGain, echoSend = 0.25) {
    const now = this.ctx.currentTime;
    for (const [offset, note, dur, mult = 1] of notes) {
      const f = noteToFreq(note);
      if (f > 0) this._tone(type, f, f, now + offset, dur, baseGain * mult, echoSend);
    }
  }

  // Helper: crystalline 16-bit celesta/bell harmonic sparkle tone with subtle stereo width
  _sparkle(noteOrFreq, start, dur, gain, echoSend = 0.42, panVal = 0) {
    const freq = typeof noteOrFreq === 'number' ? noteOrFreq : noteToFreq(noteOrFreq);
    if (!freq || freq <= 0) return;
    const ctx = this.ctx;
    const safeDur = Math.max(0.04, dur);
    const end = start + safeDur;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + Math.min(0.004, safeDur * 0.15));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const f1 = ctx.createOscillator();
    f1.type = 'sine';
    f1.frequency.setValueAtTime(Math.max(20, freq), start);

    const f2 = ctx.createOscillator();
    f2.type = 'sine';
    f2.frequency.setValueAtTime(Math.max(20, freq * 2), start);
    f2.detune.setValueAtTime(4, start);
    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(0.32, start);
    f2Gain.gain.exponentialRampToValueAtTime(0.001, start + safeDur * 0.62);

    const f3 = ctx.createOscillator();
    f3.type = 'sine';
    f3.frequency.setValueAtTime(Math.max(20, Math.min(7200, freq * 3.005)), start);
    const f3Gain = ctx.createGain();
    f3Gain.gain.setValueAtTime(0.14, start);
    f3Gain.gain.exponentialRampToValueAtTime(0.001, start + safeDur * 0.35);

    const pan = this._createPanner(panVal);
    f1.connect(env);
    f2.connect(f2Gain);
    f2Gain.connect(env);
    f3.connect(f3Gain);
    f3Gain.connect(env);
    env.connect(pan);
    pan.connect(this.sfxBus);
    if (echoSend > 0) this._connectEcho(pan, echoSend);

    f1.start(start);
    f2.start(start);
    f3.start(start);
    f1.stop(end + 0.02);
    f2.stop(end + 0.02);
    f3.stop(end + 0.02);
  }

  _sfxHandlers() {
    if (this._sfxMap) return this._sfxMap;
    const jitter = (pct = 0.04) => 1 + (Math.random() * 2 - 1) * pct;

    this._sfxMap = {
      // 1. slash — crisp sword swing whoosh + crystalline steel edge glint
      slash: (t) => {
        const j = jitter(0.05);
        this._noise(this.whiteNoise, 'bandpass', 2500 * j, 580 * j, 1.4, t, 0.11, 0.27);
        this._tone('triangle', 660 * j, 185 * j, t, 0.09, 0.20);
        // Crystalline 16-bit blade shimmer glint
        this._tone('sine', 2380 * j, 3260 * j, t + 0.008, 0.055, 0.095, 0.18);
        this._sparkle(1760 * j, t + 0.012, 0.068, 0.075, 0.22, 0.16);
      },

      // 2. chargeTick — subtle rising resonant crystal tick while charging
      chargeTick: (t) => {
        const j = jitter(0.06);
        this._tone('sine', 780 * j, 960 * j, t, 0.045, 0.11);
      },

      // 3. chargeReady — bright crystalline 16-bit power-up chime (Lv1 / Lv2 ready!)
      chargeReady: (t) => {
        this._tone('triangle', noteToFreq('G5'), noteToFreq('G5'), t, 0.15, 0.22, 0.28);
        this._sparkle('G5', t, 0.20, 0.14, 0.36, -0.22);
        this._sparkle('D6', t + 0.062, 0.28, 0.22, 0.44, 0.22);
        this._sparkle('G6', t + 0.112, 0.34, 0.20, 0.48, -0.10);
        this._sparkle('B6', t + 0.145, 0.26, 0.11, 0.44, 0.28);
      },

      // 4. chargeRelease — heroic sweeping spin/Mana burst slash with crystalline sparkle cascade!
      chargeRelease: (t) => {
        this._noise(this.whiteNoise, 'bandpass', 3200, 400, 1.5, t, 0.27, 0.34, 0.24);
        this._tone('sawtooth', 880, 210, t, 0.22, 0.21, 0.26);
        this._tone('triangle', 440, 110, t + 0.018, 0.25, 0.26);
        this._tone('sine', 1320, 660, t, 0.17, 0.16, 0.32);
        // Sparkling Mana energy arc overtones
        this._sparkle('G5', t + 0.005, 0.14, 0.14, 0.36, -0.32);
        this._sparkle('B5', t + 0.028, 0.16, 0.15, 0.40, 0.26);
        this._sparkle('D6', t + 0.052, 0.20, 0.16, 0.42, -0.18);
        this._sparkle('G6', t + 0.078, 0.26, 0.15, 0.46, 0.30);
      },

      // 5. boomerang — spinning wooden-air whirr-whoosh
      boomerang: (t) => {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.linearRampToValueAtTime(460, t + 0.12);
        osc.frequency.linearRampToValueAtTime(300, t + 0.24);

        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(22, t);
        const lfoG = ctx.createGain();
        lfoG.gain.setValueAtTime(55, t);
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.20, t + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

        osc.connect(env);
        env.connect(this.sfxBus);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + 0.26);
        lfo.stop(t + 0.26);
        this._noise(this.whiteNoise, 'bandpass', 1400, 900, 2.2, t, 0.20, 0.16);
      },

      // 6. eggFire — punchy playful retro launcher pop-thunk
      eggFire: (t) => {
        const j = jitter(0.05);
        this._tone('sine', 175 * j, 540 * j, t, 0.095, 0.28);
        this._tone('triangle', 260 * j, 120 * j, t + 0.02, 0.07, 0.18);
        this._noise(this.whiteNoise, 'bandpass', 1200, 600, 1.2, t, 0.06, 0.16);
      },

      // 7. eggExplode — chunky 16-bit fiery blast with sparkling ember crackle burst
      eggExplode: (t) => {
        this._tone('sine', 135, 32, t, 0.32, 0.42);
        this._tone('triangle', 98, 28, t, 0.20, 0.24);
        this._noise(this.whiteNoise, 'lowpass', 2200, 180, 1.1, t, 0.35, 0.40, 0.20);
        this._noise(this.metallicNoise, 'bandpass', 1100, 320, 1.4, t, 0.18, 0.20);
        // Fiery 16-bit spark pop glints
        this._sparkle('E5', t + 0.015, 0.12, 0.13, 0.28, -0.25);
        this._sparkle('B5', t + 0.045, 0.15, 0.12, 0.32, 0.25);
        this._sparkle('E6', t + 0.080, 0.18, 0.10, 0.36, 0.0);
      },

      // 8. fireball — blazing ignition whoosh + golden ember harmonic sparkle
      fireball: (t) => {
        this._noise(this.pinkNoise, 'bandpass', 480, 1950, 1.3, t, 0.13, 0.34, 0.22);
        this._noise(this.whiteNoise, 'lowpass', 1900, 320, 1.0, t + 0.05, 0.24, 0.28, 0.20);
        this._tone('sawtooth', 240, 95, t, 0.22, 0.17);
        // Bright Salamander ember crackle sparkles
        this._sparkle('A5', t + 0.01, 0.11, 0.12, 0.30, -0.22);
        this._sparkle('E6', t + 0.045, 0.14, 0.13, 0.36, 0.24);
        this._sparkle('A6', t + 0.085, 0.17, 0.10, 0.40, -0.10);
      },

      // 9. frost — sparkling crystalline Frost Nova burst (Undine ice bells in stereo!)
      frost: (t) => {
        this._noise(this.whiteNoise, 'highpass', 3600, 6400, 1.2, t, 0.28, 0.22, 0.38);
        const notes = [
          [0.00, 'E6', 0.24, 0.17, -0.34],
          [0.03, 'B5', 0.24, 0.15, 0.30],
          [0.06, 'G6', 0.28, 0.19, -0.22],
          [0.09, 'D6', 0.28, 0.16, 0.28],
          [0.125, 'B6', 0.34, 0.15, -0.14],
          [0.16, 'E7', 0.36, 0.10, 0.24],
        ];
        for (const [off, note, dur, g, pan] of notes) {
          this._sparkle(note, t + off, dur, g, 0.50, pan);
        }
      },

      // 10. heal — warm angelic Mana harp/celesta bloom with lush stereo shimmer
      heal: (t) => {
        // Warm soft harmonic bed underneath
        this._tone('sine', noteToFreq('C4'), noteToFreq('C4'), t, 0.42, 0.11, 0.44);
        this._tone('sine', noteToFreq('G4'), noteToFreq('G4'), t + 0.04, 0.44, 0.11, 0.44);
        // Shimmering rising Mana harp-bell cascade
        const notes = [
          [0.00, 'C5', 0.28, 0.15, -0.30],
          [0.048, 'E5', 0.30, 0.16, 0.22],
          [0.096, 'G5', 0.32, 0.17, -0.20],
          [0.144, 'B5', 0.34, 0.17, 0.26],
          [0.192, 'D6', 0.38, 0.18, -0.14],
          [0.240, 'G6', 0.48, 0.17, 0.18],
          [0.290, 'C7', 0.46, 0.10, 0.0],
        ];
        for (const [off, note, dur, g, pan] of notes) {
          this._sparkle(note, t + off, dur, g, 0.54, pan);
        }
      },

      // 11. roll — nimble dodge dash swish
      roll: (t) => {
        const j = jitter(0.05);
        this._noise(this.pinkNoise, 'bandpass', 720 * j, 1650 * j, 1.5, t, 0.13, 0.26);
        this._tone('sine', 220 * j, 340 * j, t, 0.08, 0.12);
      },

      // 12. hit — meaty crisp SNES impact thwack
      hit: (t) => {
        const j = jitter(0.06);
        this._tone('square', 250 * j, 68 * j, t, 0.09, 0.26);
        this._tone('triangle', 160 * j, 52 * j, t, 0.10, 0.28);
        this._noise(this.whiteNoise, 'bandpass', 1500 * j, 450, 1.0, t, 0.065, 0.24);
      },

      // 13. armorClank — unmistakable metallic deflection clang!
      armorClank: (t) => {
        const j = jitter(0.04);
        this._tone('square', 1180 * j, 1080 * j, t, 0.12, 0.18, 0.15);
        this._tone('sine', 1765 * j, 1680 * j, t, 0.16, 0.20, 0.20);
        this._tone('triangle', 2690 * j, 2400 * j, t, 0.10, 0.16);
        this._noise(this.metallicNoise, 'highpass', 2400, 3800, 1.5, t, 0.08, 0.22);
      },

      // 14. playerHit — sharp urgent hurt crunch
      playerHit: (t) => {
        this._tone('sawtooth', 235, 82, t, 0.18, 0.28);
        this._tone('square', 155, 62, t + 0.02, 0.16, 0.22);
        this._noise(this.whiteNoise, 'lowpass', 1100, 260, 1.2, t, 0.14, 0.24);
      },

      // 15. enemyDie — classic SNES enemy dissolve poof
      enemyDie: (t) => {
        this._tone('square', 520, 180, t, 0.09, 0.18);
        this._tone('triangle', 380, 90, t + 0.06, 0.14, 0.22);
        this._tone('sine', 240, 62, t + 0.11, 0.16, 0.24);
        this._noise(this.whiteNoise, 'bandpass', 1600, 350, 1.2, t + 0.05, 0.20, 0.24, 0.20);
      },

      // 16. bossRoar — massive dramatic SNES monster roar!
      bossRoar: (t) => {
        const ctx = this.ctx;
        // FM-growling bass roar
        const carrier = ctx.createOscillator();
        carrier.type = 'sawtooth';
        carrier.frequency.setValueAtTime(175, t);
        carrier.frequency.exponentialRampToValueAtTime(56, t + 0.68);

        const mod = ctx.createOscillator();
        mod.type = 'sine';
        mod.frequency.setValueAtTime(34, t);
        mod.frequency.linearRampToValueAtTime(18, t + 0.68);
        const modGain = ctx.createGain();
        modGain.gain.setValueAtTime(65, t);
        mod.connect(modGain);
        modGain.connect(carrier.frequency);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1100, t);
        lp.frequency.exponentialRampToValueAtTime(280, t + 0.70);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.34, t + 0.05);
        env.gain.setValueAtTime(0.30, t + 0.42);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.74);

        carrier.connect(lp);
        lp.connect(env);
        env.connect(this.sfxBus);
        this._connectEcho(env, 0.30);

        carrier.start(t);
        mod.start(t);
        carrier.stop(t + 0.76);
        mod.stop(t + 0.76);

        this._noise(this.pinkNoise, 'bandpass', 650, 220, 1.4, t, 0.68, 0.42, 0.28);
      },

      // 17. puzzleChime — sparkling crystalline 16-bit secret-solved motif!
      puzzleChime: (t) => {
        const motif = [
          [0.00, 'G5', 0.16, 0.17, -0.26],
          [0.07, 'A5', 0.16, 0.17, 0.20],
          [0.14, 'B5', 0.18, 0.18, -0.18],
          [0.21, 'D6', 0.20, 0.19, 0.24],
          [0.28, 'F#6', 0.22, 0.19, -0.12],
          [0.36, 'G6', 0.54, 0.22, 0.0],
        ];
        for (const [off, note, dur, g, pan] of motif) {
          this._sparkle(note, t + off, dur, g, 0.50, pan);
        }
        // Radiant final harmonic chord shimmer
        this._tone('triangle', noteToFreq('B5'), noteToFreq('B5'), t + 0.36, 0.46, 0.13, 0.46);
        this._tone('triangle', noteToFreq('D6'), noteToFreq('D6'), t + 0.36, 0.46, 0.13, 0.46);
        this._sparkle('B6', t + 0.40, 0.42, 0.11, 0.52, -0.28);
        this._sparkle('D7', t + 0.44, 0.44, 0.09, 0.52, 0.28);
      },

      // 18. gateOpen — heavy ancient temple stone gate rumbling open
      gateOpen: (t) => {
        this._noise(this.pinkNoise, 'lowpass', 240, 140, 1.6, t, 0.78, 0.48);
        for (let i = 0; i < 6; i++) {
          const st = t + i * 0.11;
          this._tone('triangle', 88 - i * 4, 48, st, 0.09, 0.24);
        }
        // Final heavy stone latch thud
        this._tone('sine', 110, 38, t + 0.68, 0.18, 0.34);
      },

      // 19. chestOpen — joyous treasure fanfare!
      chestOpen: () => {
        this._jingle([
          [0.00, 'C5', 0.12, 0.85],
          [0.08, 'E5', 0.12, 0.90],
          [0.16, 'G5', 0.14, 0.95],
          [0.25, 'C6', 0.42, 1.05],
        ], 'triangle', 0.25, 0.38);
        this._jingle([
          [0.25, 'E5', 0.38, 0.65],
          [0.25, 'G5', 0.38, 0.65],
          [0.30, 'E6', 0.35, 0.55],
        ], 'sine', 0.20, 0.42);
      },

      // 20. levelUp — triumphant heroic 16-bit Level Up jingle with crystalline victory sparkle!
      levelUp: (t) => {
        this._jingle([
          [0.00, 'C5', 0.11, 0.88],
          [0.08, 'E5', 0.11, 0.90],
          [0.16, 'G5', 0.11, 0.94],
          [0.24, 'C6', 0.18, 0.98],
          [0.38, 'A5', 0.12, 0.92],
          [0.48, 'C6', 0.54, 1.06],
        ], 'sawtooth', 0.14, 0.36);
        this._jingle([
          [0.00, 'C5', 0.12, 0.80],
          [0.16, 'G5', 0.12, 0.85],
          [0.24, 'E5', 0.18, 0.80],
          [0.48, 'E5', 0.50, 0.80],
          [0.48, 'G5', 0.50, 0.85],
        ], 'triangle', 0.19, 0.44);
        // Sparkling celesta/harp victory bloom
        this._sparkle('C6', t + 0.24, 0.24, 0.14, 0.46, -0.24);
        this._sparkle('E6', t + 0.48, 0.46, 0.16, 0.48, 0.26);
        this._sparkle('G6', t + 0.52, 0.48, 0.15, 0.50, -0.22);
        this._sparkle('C7', t + 0.56, 0.52, 0.13, 0.54, 0.0);
      },

      // 21. ringOpen — iconic Secret of Mana Ring Menu crystalline shimmer bloom!
      ringOpen: (t) => {
        this._sparkle('E5', t + 0.000, 0.16, 0.15, 0.44, -0.28);
        this._sparkle('B5', t + 0.032, 0.19, 0.17, 0.46, 0.24);
        this._sparkle('E6', t + 0.064, 0.26, 0.18, 0.50, -0.14);
        this._sparkle('G#6', t + 0.094, 0.24, 0.12, 0.50, 0.26);
        this._sparkle('B6', t + 0.120, 0.28, 0.10, 0.52, 0.0);
      },

      // 22. ringMove — crisp pleasant Ring Menu cursor rotation pip
      ringMove: (t) => {
        this._tone('triangle', 880, 1120, t, 0.042, 0.16);
      },

      // 23. dialogBlip — gentle nostalgic retro RPG typewriter blip
      dialogBlip: (t) => {
        const j = jitter(0.08);
        this._tone('triangle', 540 * j, 600 * j, t, 0.036, 0.11);
      },

      // 24. questComplete — warm uplifting heroic quest-clear cadence!
      questComplete: () => {
        this._jingle([
          [0.00, 'F5', 0.12, 0.85],
          [0.09, 'A5', 0.12, 0.90],
          [0.18, 'C6', 0.14, 0.95],
          [0.28, 'D6', 0.14, 0.95],
          [0.38, 'F6', 0.50, 1.05],
        ], 'triangle', 0.24, 0.46);
        this._jingle([
          [0.38, 'A5', 0.46, 0.65],
          [0.38, 'C6', 0.46, 0.70],
        ], 'sine', 0.20, 0.46);
      },

      // 25. springHeal — radiant watery Mana Spring restoration cascade!
      springHeal: () => {
        this._jingle([
          [0.00, 'D5', 0.24, 0.80],
          [0.055, 'F#5', 0.26, 0.85],
          [0.11, 'A5', 0.28, 0.90],
          [0.165, 'B5', 0.30, 0.90],
          [0.22, 'D6', 0.34, 0.95],
          [0.275, 'F#6', 0.38, 0.90],
          [0.33, 'A6', 0.50, 0.85],
        ], 'sine', 0.20, 0.56);
        this._jingle([
          [0.02, 'A4', 0.30, 0.60],
          [0.18, 'D5', 0.38, 0.65],
          [0.33, 'D6', 0.48, 0.65],
        ], 'triangle', 0.16, 0.52);
      },
    };

    return this._sfxMap;
  }
}
