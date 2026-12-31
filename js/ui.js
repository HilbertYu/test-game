import { SKILLS, getSkillRank, getPlayerStats, useItem, castActiveSpell } from './entities.js';
import { T } from './maps.js';
import { BOSS_META } from './bosses.js';

const SAVE_KEY = 'mana_chronicle_save_v1';
const CANVAS_W = 480;
const CANVAS_H = 270;

const RING_CATEGORIES = [
  {
    id: 'weapons',
    label: 'WEAPONS',
    color: '#ff9472',
    items: [
      {
        id: 'sword',
        icon: 'sword',
        name: 'Mana Sword',
        desc: 'Wide crescent slash. Hold ATK for Cyclone & Mana Wave.',
        lockedHint: 'Starter blade of the Mana Knight.',
      },
      {
        id: 'boomerang',
        icon: 'boomerang',
        name: 'Wind Boomerang',
        desc: 'Flies over water & pits, triggers switches & returns.',
        lockedHint: 'Wind relic of Emerald Valley.',
      },
      {
        id: 'egg_launcher',
        icon: 'egg_launcher',
        name: 'Egg Launcher',
        desc: 'Explosive golden eggs that blast crowds & crack armor!',
        lockedHint: 'Defeat the Chicken King in Emerald Valley.',
      },
    ],
  },
  {
    id: 'magic',
    label: 'SPIRIT MAGIC',
    color: '#6ce2ff',
    items: [
      {
        id: 'fireball',
        spirit: 'ember',
        mpCost: 8,
        icon: 'fireball',
        name: 'Ember Fireball',
        desc: '8 MP · Blazing fire orb that detonates & lights braziers.',
        lockedHint: 'Awaken the Ember Spirit.',
      },
      {
        id: 'frost_nova',
        spirit: 'aqua',
        mpCost: 12,
        icon: 'frost_nova',
        name: 'Aqua Frost Nova',
        desc: '12 MP · Ring of ice shards that chills & slows foes.',
        lockedHint: 'Restore the Water Shrine to awaken Aqua.',
      },
      {
        id: 'heal_light',
        spirit: 'terra',
        mpCost: 14,
        icon: 'heal_light',
        name: 'Terra Heal Light',
        desc: '14 MP · Radiant pillar restoring 45% HP + brief shield.',
        lockedHint: 'Defeat the Elder Treant to awaken Terra.',
      },
    ],
  },
  {
    id: 'items',
    label: 'ITEMS',
    color: '#7ef29d',
    items: [
      {
        id: 'candy',
        icon: 'candy',
        name: 'Sweet Candy',
        desc: 'Restores 50% of Max HP instantly.',
      },
      {
        id: 'walnut',
        icon: 'walnut',
        name: 'Faerie Walnut',
        desc: 'Restores 60% of Max MP instantly.',
      },
    ],
  },
];

const WEAPON_LABELS = {
  sword: 'Sword',
  boomerang: 'Boomerang',
  egg_launcher: 'Egg Gun',
};

const SPELL_LABELS = {
  fireball: 'Fireball',
  frost_nova: 'Frost Nova',
  heal_light: 'Heal Light',
};

const QUEST_META = [
  {
    id: 'elder_seals',
    title: "Elder's Three Seals",
    short: 'Temple Seals',
    desc: 'Restore the Earth, Water, and Fire Shrine Seals to awaken the Mana Sanctum altar.',
    reward: 'Unlocks Mana Sanctum & Astral Finale',
    target: 3,
  },
  {
    id: 'baker_eggs',
    title: "Baker's Golden Feather",
    short: 'Golden Feather',
    desc: 'Defeat the Chicken King in Emerald Valley and bring the Golden Feather to the Village Baker.',
    reward: '+1 SP, +20 Max HP & Sweet Candies',
    target: 1,
  },
  {
    id: 'smith_ore',
    title: "Blacksmith's Mana Ore",
    short: 'Mana Ore',
    desc: 'Collect 3 Mana Crystals from monsters or temple chests for the Village Blacksmith.',
    reward: '+1 SP, Forged Blade Power & Faerie Walnuts',
    target: 3,
  },
];

const BOSS_ORDER = [
  'chicken_king',
  'elder_treant',
  'iron_beetle',
  'sea_serpent',
  'cerberus',
  'mana_beast',
];

const FALLBACK_BOSS_NAMES = {
  chicken_king: 'Chicken King',
  elder_treant: 'Elder Treant',
  iron_beetle: 'Iron Beetle',
  sea_serpent: 'Sea Serpent',
  cerberus: 'Cerberus',
  mana_beast: 'Mana Beast',
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export class GameUI {
  constructor(game) {
    this.game = game;
    this._cache = {};
    this._iconsDrawn = false;
    this._spritesWereReady = false;
    this._portraitRefreshElapsed = 0;
    this._portraitRefreshAccum = 0;
    this._lastWeaponIcon = null;
    this._lastSpellIcon = null;
    this._lastDialogPortrait = null;

    // Ring menu animation & hit-testing state
    this._ringScale = 0;
    this._ringHitTargets = [];
    this._ringCatHitTargets = [];
    this._ringClosedAt = -1000;
    this._lastMode = null;

    // Dialog typewriter accumulator
    this._dialogBlipAccum = 0;

    // Minimap cache
    this._minimapCanvas = document.createElement('canvas');
    this._minimapCtx = this._minimapCanvas.getContext('2d');
    this._minimapMapId = null;
    this._minimapRefreshTimer = 0;

    // Modal state
    this.questLogOpen = false;
    this._bossTrailHpPct = 100;
    this._lastBossId = null;

    // Touch state
    const isCoarse =
      typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        'ontouchstart' in window ||
        (navigator && navigator.maxTouchPoints > 0));
    this.touchEnabled = Boolean(isCoarse);

    this._touch = {
      moveX: 0,
      moveY: 0,
      attackDown: false,
      attackJustPressed: false,
      attackJustReleased: false,
      rollJustPressed: false,
      magicJustPressed: false,
      interactJustPressed: false,
      ringJustPressed: false,
      skillJustPressed: false,
      healJustPressed: false,
    };
    this._joystickPointerId = null;
    this._joystickOrigin = { x: 0, y: 0 };
    this._attackPointerId = null;

    this._bindDOM();
    this._bindEvents();
    this._syncTouchToggleUI();
  }

  _bindDOM() {
    const $ = (id) => document.getElementById(id);

    this.dom = {
      canvas: $('game-canvas'),

      // Overlays
      hudOverlay: $('hud-overlay'),
      titleOverlay: $('title-overlay'),
      dialogOverlay: $('dialog-overlay'),
      skilltreeOverlay: $('skilltree-overlay'),
      questlogOverlay: $('questlog-overlay'),
      victoryOverlay: $('victory-overlay'),
      gameoverOverlay: $('gameover-overlay'),
      touchControls: $('touch-controls'),

      // Title buttons
      btnNewGame: $('btn-new-game'),
      btnContinue: $('btn-continue'),
      btnBossRush: $('btn-boss-rush'),
      bossRushLockHint: $('boss-rush-lock-hint'),
      btnTitleAudio: $('btn-title-audio'),

      // HUD status
      hudPortrait: $('hud-portrait'),
      hudLevel: $('hud-level'),
      hudHpFill: $('hud-hp-fill'),
      hudHpText: $('hud-hp-text'),
      hudMpFill: $('hud-mp-fill'),
      hudMpText: $('hud-mp-text'),
      hudChargeFill: $('hud-charge-fill'),
      hudChargeText: $('hud-charge-text'),
      hudXpFill: $('hud-xp-fill'),
      hudXpText: $('hud-xp-text'),
      hudWeaponBadge: $('hud-weapon-badge'),
      hudWeaponIcon: $('hud-weapon-icon'),
      hudWeaponName: $('hud-weapon-name'),
      hudSpellBadge: $('hud-spell-badge'),
      hudSpellIcon: $('hud-spell-icon'),
      hudSpellName: $('hud-spell-name'),
      sealEarth: $('seal-earth'),
      sealWater: $('seal-water'),
      sealFire: $('seal-fire'),
      hudCandyBtn: $('hud-candy-btn'),
      hudCandyIcon: $('hud-candy-icon'),
      hudCandyCount: $('hud-candy-count'),
      hudWalnutBtn: $('hud-walnut-btn'),
      hudWalnutIcon: $('hud-walnut-icon'),
      hudWalnutCount: $('hud-walnut-count'),

      // HUD utility
      btnHudSkills: $('btn-hud-skills'),
      hudSpBadge: $('hud-sp-badge'),
      btnHudRing: $('btn-hud-ring'),
      btnHudQuests: $('btn-hud-quests'),
      hudQuestDot: $('hud-quest-dot'),
      btnHudSound: $('btn-hud-sound'),
      hudSoundIcon: $('hud-sound-icon'),
      btnHudTouch: $('btn-hud-touch'),

      // Quest tracker pill
      hudQuestTracker: $('hud-quest-tracker'),
      hudQuestHeader: $('hud-quest-header'),
      hudQuestList: $('hud-quest-list'),

      // Boss HP HUD
      bossHud: $('boss-hud'),
      bossName: $('boss-name'),
      bossTitle: $('boss-title'),
      bossStatusTag: $('boss-status-tag'),
      bossPhases: $('boss-phases'),
      bossHpTrail: $('boss-hp-trail'),
      bossHpFill: $('boss-hp-fill'),
      bossHpText: $('boss-hp-text'),

      // Dialog
      dialogBox: $('dialog-box'),
      dialogSpeaker: $('dialog-speaker'),
      dialogPortrait: $('dialog-portrait'),
      dialogText: $('dialog-text'),
      dialogPage: $('dialog-page'),
      dialogAdvance: $('dialog-advance'),

      // Skill Tree
      stSpCount: $('st-sp-count'),
      stStatLv: $('st-stat-lv'),
      stStatAtk: $('st-stat-atk'),
      stStatHp: $('st-stat-hp'),
      stStatMp: $('st-stat-mp'),
      stStatCrit: $('st-stat-crit'),
      stNodesBlade: $('st-nodes-blade'),
      stNodesVitality: $('st-nodes-vitality'),
      stNodesArcane: $('st-nodes-arcane'),
      stSvgBlade: $('st-svg-blade'),
      stSvgVitality: $('st-svg-vitality'),
      stSvgArcane: $('st-svg-arcane'),
      btnCloseSkilltree: $('btn-close-skilltree'),

      // Quest Log
      questlogCards: $('questlog-cards'),
      qlSealsRow: $('ql-seals-row'),
      qlBossCount: $('ql-boss-count'),
      qlBossesRow: $('ql-bosses-row'),
      btnCloseQuestlog: $('btn-close-questlog'),

      // Victory & Game Over
      victoryHeading: $('victory-heading'),
      victorySubtitle: $('victory-subtitle'),
      victoryTime: $('victory-time'),
      victoryBosses: $('victory-bosses'),
      victoryLevel: $('victory-level'),
      victoryUnlockBanner: $('victory-unlock-banner'),
      btnVictoryOverworld: $('btn-victory-overworld'),
      btnVictoryBossrush: $('btn-victory-bossrush'),
      btnRevive: $('btn-revive'),
      btnGameoverTitle: $('btn-gameover-title'),

      // Touch Controls
      joystickZone: $('touch-joystick-zone'),
      joystickBase: $('touch-joystick-base'),
      joystickThumb: $('touch-joystick-thumb'),
      touchBtnAtk: $('touch-btn-atk'),
      touchBtnRoll: $('touch-btn-roll'),
      touchBtnMagic: $('touch-btn-magic'),
      touchBtnTalk: $('touch-btn-talk'),
      touchBtnRing: $('touch-btn-ring'),
      touchBtnHeal: $('touch-btn-heal'),
    };
  }

  _bindEvents() {
    const { dom, game } = this;

    // Title Screen Buttons
    dom.btnNewGame?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      game.audio?.unlock?.();
      game.audio?.playSfx?.('puzzleChime');
      this._hideAllScreenOverlays();
      if (typeof game.startNewGame === 'function') {
        game.startNewGame();
      } else {
        game.mode = 'playing';
      }
    });

    dom.btnContinue?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      game.audio?.unlock?.();
      game.audio?.playSfx?.('puzzleChime');
      this._hideAllScreenOverlays();
      if (typeof game.continueGame === 'function') {
        game.continueGame();
      } else if (typeof game.loadGame === 'function') {
        game.loadGame();
        game.mode = 'playing';
      } else {
        game.mode = 'playing';
      }
    });

    dom.btnBossRush?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      if (dom.btnBossRush.disabled) return;
      game.audio?.unlock?.();
      game.audio?.playSfx?.('bossRoar');
      this._hideAllScreenOverlays();
      if (typeof game.startBossRush === 'function') {
        game.startBossRush();
      }
    });

    const handleAudioToggle = (e) => {
      e?.currentTarget?.blur?.();
      game.audio?.unlock?.();
      game.audio?.toggleMute?.();
      this._syncAudioButtons();
    };
    dom.btnTitleAudio?.addEventListener('click', handleAudioToggle);
    dom.btnHudSound?.addEventListener('click', handleAudioToggle);

    // HUD Action Buttons (blur after click so Space/Enter never re-triggers focused buttons)
    dom.btnHudSkills?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      game.audio?.unlock?.();
      this.toggleSkillTree();
    });

    const recentlyClosedRing = () =>
      typeof performance !== 'undefined' && performance.now() - this._ringClosedAt < 140;

    dom.btnHudRing?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      game.audio?.unlock?.();
      if (game.mode === 'ring') this.closeRingMenu();
      else if (game.mode === 'playing' && !recentlyClosedRing()) this.openRingMenu();
    });

    if (dom.hudWeaponBadge) {
      dom.hudWeaponBadge.title = 'Tap/Click to Quick-Swap Weapon (1/2/3 or Q for Ring Menu)';
      dom.hudWeaponBadge.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        game.audio?.unlock?.();
        if (game.mode === 'playing' && !recentlyClosedRing()) {
          this._quickCycleWeapon();
        }
      });
    }

    if (dom.hudSpellBadge) {
      dom.hudSpellBadge.title = 'Tap/Click to Quick-Swap Spirit Magic (L/X to Cast)';
      dom.hudSpellBadge.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        game.audio?.unlock?.();
        if (game.mode === 'playing' && !recentlyClosedRing()) {
          this._quickCycleSpell();
        }
      });
    }

    dom.hudCandyBtn?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      if (game.mode === 'playing') {
        game.audio?.unlock?.();
        useItem(game, 'candy');
      }
    });

    dom.hudWalnutBtn?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      if (game.mode === 'playing') {
        game.audio?.unlock?.();
        useItem(game, 'walnut');
      }
    });

    dom.btnHudQuests?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      game.audio?.unlock?.();
      this.toggleQuestLog();
    });

    dom.hudQuestTracker?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      game.audio?.unlock?.();
      this.toggleQuestLog();
    });

    dom.btnHudTouch?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      this.touchEnabled = !this.touchEnabled;
      this._syncTouchToggleUI();
    });

    // Modal Close Buttons & Backdrop
    dom.btnCloseSkilltree?.addEventListener('click', () => this.closeSkillTree());
    dom.skilltreeOverlay?.addEventListener('click', (e) => {
      if (e.target === dom.skilltreeOverlay) this.closeSkillTree();
    });

    dom.btnCloseQuestlog?.addEventListener('click', () => this.closeQuestLog());
    dom.questlogOverlay?.addEventListener('click', (e) => {
      if (e.target === dom.questlogOverlay) this.closeQuestLog();
    });

    // Dialog Click / Tap Advance
    dom.dialogOverlay?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.advanceDialog();
    });

    // Victory / Game Over Buttons
    dom.btnVictoryOverworld?.addEventListener('click', () => {
      game.audio?.unlock?.();
      this._hideAllScreenOverlays();
      if (typeof game.returnToOverworld === 'function') {
        game.returnToOverworld();
      } else {
        if (game.bossRush) game.bossRush.active = false;
        game.mode = 'playing';
        game.changeMap?.('overworld');
      }
    });

    dom.btnVictoryBossrush?.addEventListener('click', () => {
      game.audio?.unlock?.();
      this._hideAllScreenOverlays();
      if (typeof game.startBossRush === 'function') {
        game.startBossRush();
      }
    });

    dom.btnRevive?.addEventListener('click', () => {
      game.audio?.unlock?.();
      this._hideAllScreenOverlays();
      if (typeof game.reviveAtSpring === 'function') {
        game.reviveAtSpring();
      } else if (game.player) {
        game.player.hp = game.player.maxHp;
        game.player.mp = game.player.maxMp;
        if (game.bossRush) game.bossRush.active = false;
        game.mode = 'playing';
        game.changeMap?.('overworld');
        game.audio?.playSfx?.('springHeal');
      }
    });

    dom.btnGameoverTitle?.addEventListener('click', () => {
      game.audio?.unlock?.();
      this.showTitle();
    });

    // Canvas Pointer Click for Rotating Ring Menu
    dom.canvas?.addEventListener('pointerdown', (e) => {
      if (this.game.mode !== 'ring') return;
      this.game.audio?.unlock?.();
      const rect = dom.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
      const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
      if (this._handleRingCanvasClick(cx, cy)) {
        e.preventDefault();
        e.stopPropagation();
      }
    });

    // Escape closes Quest Log cleanly
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.questLogOpen) {
        this.closeQuestLog();
      }
    });

    // Touch Controls Bindings
    this._bindTouchControls();
  }

  _bindTouchControls() {
    const { dom } = this;
    const MAX_RADIUS = 40;
    const DEADZONE = 0.14;

    // Virtual Analog Joystick
    const updateStick = (clientX, clientY) => {
      const dx = clientX - this._joystickOrigin.x;
      const dy = clientY - this._joystickOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, MAX_RADIUS);
      const angle = Math.atan2(dy, dx);
      const ox = dist > 0.001 ? Math.cos(angle) * clamped : 0;
      const oy = dist > 0.001 ? Math.sin(angle) * clamped : 0;

      if (dom.joystickThumb) {
        dom.joystickThumb.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
      }

      const norm = clamped / MAX_RADIUS;
      if (norm < DEADZONE) {
        this._touch.moveX = 0;
        this._touch.moveY = 0;
      } else {
        const scaled = (norm - DEADZONE) / (1 - DEADZONE);
        this._touch.moveX = Math.cos(angle) * scaled;
        this._touch.moveY = Math.sin(angle) * scaled;
      }
    };

    const resetStick = () => {
      this._joystickPointerId = null;
      this._touch.moveX = 0;
      this._touch.moveY = 0;
      dom.joystickBase?.classList.remove('active');
      if (dom.joystickThumb) {
        dom.joystickThumb.style.transform = 'translate(0px, 0px)';
      }
    };

    dom.joystickZone?.addEventListener('pointerdown', (e) => {
      if (this._joystickPointerId !== null) return;
      e.preventDefault();
      this.game.audio?.unlock?.();
      this._joystickPointerId = e.pointerId;
      dom.joystickZone.setPointerCapture?.(e.pointerId);
      const rect = dom.joystickBase.getBoundingClientRect();
      this._joystickOrigin.x = rect.left + rect.width / 2;
      this._joystickOrigin.y = rect.top + rect.height / 2;
      dom.joystickBase?.classList.add('active');
      updateStick(e.clientX, e.clientY);
    });

    dom.joystickZone?.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._joystickPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    dom.joystickZone?.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this._joystickPointerId) return;
      e.preventDefault();
      resetStick();
    });

    dom.joystickZone?.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this._joystickPointerId) return;
      resetStick();
    });

    // ATK Button (supports press-and-HOLD for charge slash!)
    dom.touchBtnAtk?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.game.audio?.unlock?.();
      if (this.game.mode === 'ring') {
        this.handleRingInput('confirm');
        return;
      }
      if (this.game.mode === 'dialog') {
        this.advanceDialog();
        return;
      }
      this._attackPointerId = e.pointerId;
      dom.touchBtnAtk.setPointerCapture?.(e.pointerId);
      dom.touchBtnAtk.classList.add('pressed');
      if (!this._touch.attackDown) {
        this._touch.attackDown = true;
        this._touch.attackJustPressed = true;
      }
    });

    const releaseAtk = (e) => {
      if (this._attackPointerId !== null && e.pointerId !== this._attackPointerId) return;
      this._attackPointerId = null;
      dom.touchBtnAtk?.classList.remove('pressed');
      if (this._touch.attackDown) {
        this._touch.attackDown = false;
        this._touch.attackJustReleased = true;
      }
    };
    dom.touchBtnAtk?.addEventListener('pointerup', releaseAtk);
    dom.touchBtnAtk?.addEventListener('pointercancel', releaseAtk);

    // Momentary Action Buttons
    const bindOneShot = (btn, flag, ringAction) => {
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.game.audio?.unlock?.();
        btn.classList.add('pressed');

        if (this.game.mode === 'ring' && ringAction) {
          this.handleRingInput(ringAction);
          return;
        }
        if (this.game.mode === 'dialog' && flag === 'interactJustPressed') {
          this.advanceDialog();
          return;
        }
        this._touch[flag] = true;
      });
      const clear = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', clear);
      btn.addEventListener('pointercancel', clear);
      btn.addEventListener('pointerleave', clear);
    };

    bindOneShot(dom.touchBtnRoll, 'rollJustPressed', 'next');
    bindOneShot(dom.touchBtnMagic, 'magicJustPressed', 'nextCat');
    bindOneShot(dom.touchBtnTalk, 'interactJustPressed', 'confirm');
    bindOneShot(dom.touchBtnRing, 'ringJustPressed', 'close');
    bindOneShot(dom.touchBtnHeal, 'healJustPressed', null);
  }

  getTouchInput() {
    return {
      moveX: this._touch.moveX,
      moveY: this._touch.moveY,
      attackDown: this._touch.attackDown,
      attackJustPressed: this._touch.attackJustPressed,
      attackJustReleased: this._touch.attackJustReleased,
      rollJustPressed: this._touch.rollJustPressed,
      magicJustPressed: this._touch.magicJustPressed,
      interactJustPressed: this._touch.interactJustPressed,
      ringJustPressed: this._touch.ringJustPressed,
      skillJustPressed: this._touch.skillJustPressed,
      healJustPressed: this._touch.healJustPressed,
    };
  }

  consumeTouchButtons() {
    this._touch.attackJustPressed = false;
    this._touch.attackJustReleased = false;
    this._touch.rollJustPressed = false;
    this._touch.magicJustPressed = false;
    this._touch.interactJustPressed = false;
    this._touch.ringJustPressed = false;
    this._touch.skillJustPressed = false;
    this._touch.healJustPressed = false;
  }

  // ==================== SCREEN / MODAL LIFECYCLE ====================

  _hideAllScreenOverlays() {
    this.dom.titleOverlay?.classList.add('hidden');
    this.dom.victoryOverlay?.classList.add('hidden');
    this.dom.gameoverOverlay?.classList.add('hidden');
    this.dom.skilltreeOverlay?.classList.add('hidden');
    this.dom.questlogOverlay?.classList.add('hidden');
    this.questLogOpen = false;
  }

  _readSavedData() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  showTitle() {
    const { dom, game } = this;
    game.mode = 'title';
    if (game.ringMenu) game.ringMenu.open = false;
    this._hideAllScreenOverlays();
    dom.titleOverlay?.classList.remove('hidden');
    dom.hudOverlay?.classList.add('hidden');
    dom.dialogOverlay?.classList.add('hidden');

    const saved = this._readSavedData();
    const hasSave = Boolean(saved && (saved.player || saved.progress));
    dom.btnContinue?.classList.toggle('hidden', !hasSave);

    const rushUnlocked = Boolean(
      game.progress?.bossRushUnlocked ||
        game.progress?.defeatedBosses?.mana_beast ||
        saved?.progress?.bossRushUnlocked ||
        saved?.progress?.defeatedBosses?.mana_beast
    );
    if (dom.btnBossRush) {
      dom.btnBossRush.disabled = !rushUnlocked;
    }
    dom.bossRushLockHint?.classList.toggle('hidden', rushUnlocked);

    this._syncAudioButtons();
    this._syncTouchVisibility();
  }

  showVictory() {
    const { dom, game } = this;
    game.mode = 'victory';
    if (game.ringMenu) game.ringMenu.open = false;
    this._hideAllScreenOverlays();
    dom.victoryOverlay?.classList.remove('hidden');
    dom.dialogOverlay?.classList.add('hidden');

    const isRush = Boolean(game.bossRush?.active);
    if (dom.victoryHeading) {
      dom.victoryHeading.textContent = isRush ? 'BOSS RUSH CHAMPION!' : 'MANA RESTORED!';
    }
    if (dom.victorySubtitle) {
      dom.victorySubtitle.textContent = isRush
        ? 'You conquered all six Guardians in a single gauntlet of legend!'
        : 'The Astral Mana Beast is calmed, and the Three Shrines shine once more across Emerald Valley.';
    }

    const elapsed = isRush ? game.bossRush?.timer || game.time : game.time;
    if (dom.victoryTime) dom.victoryTime.textContent = formatTime(elapsed);

    const defeatedMap = game.progress?.defeatedBosses || {};
    const defeatedCount = BOSS_ORDER.filter((id) => defeatedMap[id]).length;
    if (dom.victoryBosses) dom.victoryBosses.textContent = `${defeatedCount} / 6`;
    if (dom.victoryLevel) dom.victoryLevel.textContent = `LV ${game.player?.level || 1}`;

    if (dom.victoryUnlockBanner) {
      if (isRush && game.progress?.bestBossRushTime != null) {
        dom.victoryUnlockBanner.textContent = `★ BEST BOSS RUSH RECORD: ${formatTime(game.progress.bestBossRushTime)}`;
      } else {
        dom.victoryUnlockBanner.textContent = '★ BOSS RUSH MODE UNLOCKED! Face all 6 Guardians in succession!';
      }
    }

    this._syncTouchVisibility();
  }

  showGameOver() {
    const { dom, game } = this;
    game.mode = 'gameover';
    if (game.ringMenu) game.ringMenu.open = false;
    this._hideAllScreenOverlays();
    dom.gameoverOverlay?.classList.remove('hidden');
    dom.dialogOverlay?.classList.add('hidden');
    this._syncTouchVisibility();
  }

  // ==================== SKILL TREE MODAL ====================

  toggleSkillTree() {
    if (this.game.mode === 'skilltree') {
      this.closeSkillTree();
    } else if (this.game.mode === 'playing' || this.game.mode === 'ring') {
      this.openSkillTree();
    }
  }

  openSkillTree() {
    const { game, dom } = this;
    if (game.mode === 'title' || game.mode === 'victory' || game.mode === 'gameover') return;
    if (game.ringMenu) game.ringMenu.open = false;
    this.questLogOpen = false;
    dom.questlogOverlay?.classList.add('hidden');

    game.mode = 'skilltree';
    this._renderSkillTree();
    dom.skilltreeOverlay?.classList.remove('hidden');
    game.audio?.playSfx?.('ringOpen');
    this._syncTouchVisibility();
  }

  closeSkillTree() {
    const { game, dom } = this;
    dom.skilltreeOverlay?.classList.add('hidden');
    if (game.mode === 'skilltree') {
      game.mode = 'playing';
      game.audio?.playSfx?.('ringMove');
    }
    this._syncTouchVisibility();
  }

  _isSkillReqMet(player, skill) {
    if (!skill.req) return true;
    if (typeof skill.req === 'string') {
      return getSkillRank(player, skill.req) >= 1;
    }
    if (Array.isArray(skill.req)) {
      return skill.req.every((id) => getSkillRank(player, id) >= 1);
    }
    if (typeof skill.req === 'object' && skill.req.id) {
      return getSkillRank(player, skill.req.id) >= (skill.req.rank || 1);
    }
    return true;
  }

  _upgradeSkill(skill) {
    const { game } = this;
    const player = game.player;
    if (!player) return;
    const rank = getSkillRank(player, skill.id);
    if (rank >= skill.maxRank || (player.sp || 0) <= 0 || !this._isSkillReqMet(player, skill)) {
      return;
    }

    const oldStats = getPlayerStats(player);
    if (!player.skills) player.skills = {};
    player.skills[skill.id] = rank + 1;
    player.sp = Math.max(0, (player.sp || 0) - 1);

    const newStats = getPlayerStats(player);
    if (newStats.maxHp > oldStats.maxHp) {
      const diff = newStats.maxHp - oldStats.maxHp;
      player.maxHp = newStats.maxHp;
      player.hp = Math.min(player.maxHp, player.hp + diff);
    } else {
      player.maxHp = newStats.maxHp;
    }
    if (newStats.maxMp > oldStats.maxMp) {
      const diff = newStats.maxMp - oldStats.maxMp;
      player.maxMp = newStats.maxMp;
      player.mp = Math.min(player.maxMp, player.mp + diff);
    } else {
      player.maxMp = newStats.maxMp;
    }

    game.audio?.playSfx?.('levelUp');
    game.addToast?.(`${skill.name} Lv.${rank + 1} awakened!`, '#ffe787');
    game.saveGame?.();
    this._renderSkillTree();
  }

  _renderSkillTree() {
    const { dom, game } = this;
    const player = game.player;
    if (!player) return;

    const stats = getPlayerStats(player);
    if (dom.stSpCount) dom.stSpCount.textContent = String(player.sp || 0);
    if (dom.stStatLv) dom.stStatLv.textContent = String(player.level || 1);
    if (dom.stStatAtk) dom.stStatAtk.textContent = String(Math.round(stats.atk || 0));
    if (dom.stStatHp) dom.stStatHp.textContent = String(Math.round(stats.maxHp || player.maxHp || 100));
    if (dom.stStatMp) dom.stStatMp.textContent = String(Math.round(stats.maxMp || player.maxMp || 40));
    if (dom.stStatCrit) dom.stStatCrit.textContent = `${Math.round((stats.critChance || 0) * 100)}%`;

    const branchMap = {
      blade: { container: dom.stNodesBlade, svg: dom.stSvgBlade, stroke: '#ff6b6b' },
      vitality: { container: dom.stNodesVitality, svg: dom.stSvgVitality, stroke: '#4ce381' },
      arcane: { container: dom.stNodesArcane, svg: dom.stSvgArcane, stroke: '#58c9ff' },
    };

    for (const branch of ['blade', 'vitality', 'arcane']) {
      const { container, svg, stroke } = branchMap[branch];
      if (!container) continue;
      const list = (SKILLS || [])
        .filter((s) => s.branch === branch)
        .sort((a, b) => (a.tier || 0) - (b.tier || 0));

      container.innerHTML = '';

      // Build index lookup for accurate req-based constellation edges
      const idToIndex = new Map();
      const idToSkill = new Map();
      list.forEach((s, idx) => {
        idToIndex.set(s.id, idx);
        idToSkill.set(s.id, s);
      });

      // Render SVG constellation lines connecting each skill to its exact prerequisite
      if (svg) {
        const count = Math.max(1, list.length);
        const lines = [];
        for (let i = 0; i < list.length; i++) {
          const sk = list[i];
          if (!sk.req || !idToIndex.has(sk.req)) continue;
          const reqIdx = idToIndex.get(sk.req);
          const y1 = ((reqIdx + 0.5) / count) * 320;
          const y2 = ((i + 0.5) / count) * 320;
          const reqRank = getSkillRank(player, sk.req);
          const lit = reqRank > 0;
          const color = lit ? stroke : 'rgba(169,198,245,0.22)';
          const width = lit ? 3.5 : 2.2;
          const dash = lit ? 'none' : '5 5';

          if (Math.abs(i - reqIdx) === 1) {
            lines.push(
              `<line x1="50" y1="${y1.toFixed(1)}" x2="50" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" />`
            );
            if (lit) {
              lines.push(
                `<circle cx="50" cy="${((y1 + y2) / 2).toFixed(1)}" r="3" fill="#fff4b8" />`
              );
            }
          } else {
            const ctrlX = reqIdx === 0 ? 92 : 8;
            const midY = (y1 + y2) / 2;
            lines.push(
              `<path d="M 50 ${y1.toFixed(1)} Q ${ctrlX} ${midY.toFixed(1)} 50 ${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" />`
            );
            if (lit) {
              lines.push(
                `<circle cx="${ctrlX === 92 ? 71 : 29}" cy="${midY.toFixed(1)}" r="2.8" fill="#fff4b8" />`
              );
            }
          }
        }
        svg.innerHTML = lines.join('');
      }

      for (const skill of list) {
        const rank = getSkillRank(player, skill.id);
        const maxRank = skill.maxRank || 1;
        const reqMet = this._isSkillReqMet(player, skill);
        const maxed = rank >= maxRank;
        const canUpgrade = !maxed && reqMet && (player.sp || 0) > 0;

        const node = document.createElement('div');
        node.className = 'skill-node';
        if (maxed) node.classList.add('maxed');
        else if (canUpgrade) node.classList.add('can-upgrade');
        else if (rank > 0) node.classList.add('unlocked');
        else if (!reqMet) node.classList.add('locked');

        let pipsHtml = '';
        for (let i = 0; i < maxRank; i++) {
          pipsHtml += `<span class="skill-pip${i < rank ? ' filled' : ''}"></span>`;
        }

        const reqName = skill.req && idToSkill.has(skill.req) ? idToSkill.get(skill.req).name : '';
        const rankMeta = !reqMet && reqName ? `Req: ${reqName}` : `Rank ${rank}/${maxRank}`;
        const btnLabel = maxed ? 'MAXED' : rank > 0 ? 'UPGRADE' : reqMet ? 'UNLOCK' : 'LOCKED';
        const btnClass = maxed ? 'skill-upgrade-btn is-maxed' : 'skill-upgrade-btn';

        node.innerHTML = `
          <div class="skill-node-top">
            <span class="skill-title-wrap">
              <canvas class="skill-icon-canvas" width="16" height="16"></canvas>
              <span class="skill-name">${skill.name}</span>
            </span>
            <span class="skill-pips">${pipsHtml}</span>
          </div>
          <div class="skill-desc">${skill.desc}</div>
          <div class="skill-node-foot">
            <span class="skill-rank-label">${rankMeta}</span>
            <button type="button" class="${btnClass}" ${canUpgrade ? '' : 'disabled'}>${btnLabel}</button>
          </div>
        `;

        const iconCanvas = node.querySelector('.skill-icon-canvas');
        if (iconCanvas && skill.icon) {
          this._drawIconToCanvas(iconCanvas, skill.icon, 14);
        }

        const btn = node.querySelector('button');
        if (btn && canUpgrade) {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this._upgradeSkill(skill);
          });
        }

        container.appendChild(node);
      }
    }
  }

  // ==================== QUEST LOG MODAL ====================

  toggleQuestLog() {
    if (this.questLogOpen) this.closeQuestLog();
    else this.openQuestLog();
  }

  openQuestLog() {
    const { game, dom } = this;
    if (game.mode === 'title' || game.mode === 'victory' || game.mode === 'gameover') return;
    if (game.mode === 'skilltree') this.closeSkillTree();
    if (game.mode === 'ring') this.closeRingMenu();

    this.questLogOpen = true;
    this._renderQuestLog();
    dom.questlogOverlay?.classList.remove('hidden');
    game.audio?.playSfx?.('ringOpen');
    this._syncTouchVisibility();
  }

  closeQuestLog() {
    this.questLogOpen = false;
    this.dom.questlogOverlay?.classList.add('hidden');
    this._syncTouchVisibility();
  }

  _getQuestSnapshot(meta) {
    const progress = this.game.progress || {};
    const q = progress.quests?.[meta.id] || { state: 'available', count: 0, target: meta.target };
    let count = q.count || 0;
    const target = q.target || meta.target;

    // Keep Elder's Seals count synchronized with collected seals
    if (meta.id === 'elder_seals' && progress.seals) {
      const sealCount =
        (progress.seals.earth ? 1 : 0) +
        (progress.seals.water ? 1 : 0) +
        (progress.seals.fire ? 1 : 0);
      count = Math.max(count, sealCount);
    }

    const state = q.state || 'available';
    const isCompleted = state === 'completed';
    const isReady = !isCompleted && state !== 'available' && count >= target;
    return { state, count: Math.min(count, target), target, isCompleted, isReady };
  }

  _renderQuestLog() {
    const { dom, game } = this;
    if (!dom.questlogCards) return;

    dom.questlogCards.innerHTML = QUEST_META.map((meta) => {
      const snap = this._getQuestSnapshot(meta);
      const pct = Math.round((snap.count / Math.max(1, snap.target)) * 100);
      let pillClass = snap.state;
      let pillText = snap.state.toUpperCase();
      if (snap.isCompleted) {
        pillClass = 'completed';
        pillText = '✓ COMPLETED';
      } else if (snap.isReady) {
        pillClass = 'ready';
        pillText = '★ TURN IN';
      } else if (snap.state === 'available') {
        pillText = 'TALK TO NPC';
      }

      return `
        <div class="quest-card state-${pillClass}">
          <div class="quest-card-top">
            <span class="quest-title">${meta.title}</span>
            <span class="quest-state-pill ${pillClass}">${pillText}</span>
          </div>
          <div class="quest-desc">${meta.desc}</div>
          <div class="quest-progress-row">
            <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
            <span class="quest-count-text">${snap.count} / ${snap.target}</span>
          </div>
          <div class="quest-reward">Reward: ${meta.reward}</div>
        </div>
      `;
    }).join('');

    const seals = game.progress?.seals || {};
    if (dom.qlSealsRow) {
      dom.qlSealsRow.innerHTML = [
        { key: 'earth', label: 'Earth Seal' },
        { key: 'water', label: 'Water Seal' },
        { key: 'fire', label: 'Fire Seal' },
      ]
        .map(
          (s) =>
            `<span class="chronicle-chip${seals[s.key] ? ' done' : ''}">${
              seals[s.key] ? '✦' : '◇'
            } ${s.label}</span>`
        )
        .join('');
    }

    const defeated = game.progress?.defeatedBosses || {};
    const doneCount = BOSS_ORDER.filter((id) => defeated[id]).length;
    if (dom.qlBossCount) dom.qlBossCount.textContent = `${doneCount}/6`;
    if (dom.qlBossesRow) {
      dom.qlBossesRow.innerHTML = BOSS_ORDER.map((id) => {
        const name = BOSS_META?.[id]?.name || FALLBACK_BOSS_NAMES[id] || id;
        const ok = Boolean(defeated[id]);
        return `<span class="chronicle-chip${ok ? ' done' : ''}">${ok ? '✓' : '·'} ${name}</span>`;
      }).join('');
    }
  }

  // ==================== DIALOG ====================

  advanceDialog() {
    const { game } = this;
    if (!game.dialog?.active && game.mode !== 'dialog') return;

    if (typeof game.advanceDialog === 'function') {
      game.advanceDialog();
      return;
    }

    const d = game.dialog;
    if (!d) return;
    const pages = d.pages || [];
    const currentText = String(pages[d.index] || '');
    if (d.charIndex < currentText.length) {
      d.charIndex = currentText.length;
      return;
    }

    if (d.index + 1 < pages.length) {
      d.index += 1;
      d.charIndex = 0;
      game.audio?.playSfx?.('ringMove');
    } else {
      const cb = d.onComplete;
      d.active = false;
      d.onComplete = null;
      game.mode = 'playing';
      game.audio?.playSfx?.('ringMove');
      if (typeof cb === 'function') cb();
    }
  }

  // ==================== SECRET OF MANA RING MENU ====================

  _blurFocusedElement() {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  _getDefaultRingIndex(catIdx) {
    const cat = RING_CATEGORIES[catIdx] || RING_CATEGORIES[0];
    const player = this.game.player;
    if (!cat || !cat.items?.length) return 0;

    if (catIdx === 0 && player?.weapon) {
      const idx = cat.items.findIndex((it) => it.id === player.weapon);
      if (idx >= 0) return idx;
    } else if (catIdx === 1 && player?.spell) {
      const idx = cat.items.findIndex((it) => it.id === player.spell);
      if (idx >= 0) return idx;
    } else if (catIdx === 2 && player?.items) {
      const idx = cat.items.findIndex((it) => (player.items[it.id] || 0) > 0);
      if (idx >= 0) return idx;
    }
    return 0;
  }

  _switchRingCategory(newCatIdx, swirlDir = -1) {
    const { game } = this;
    const rm = game.ringMenu;
    if (!rm) return;

    const total = RING_CATEGORIES.length;
    rm.category = ((newCatIdx % total) + total) % total;
    const nextCat = RING_CATEGORIES[rm.category] || RING_CATEGORIES[0];
    rm.index = this._getDefaultRingIndex(rm.category);

    const step = (Math.PI * 2) / Math.max(1, nextCat.items.length);
    rm.targetAngle = -rm.index * step;
    rm.angle = rm.targetAngle + swirlDir * 0.48;
    game.audio?.playSfx?.('ringOpen');
  }

  openRingMenu() {
    const { game } = this;
    if (game.mode !== 'playing' && game.mode !== 'ring') return;
    if (!game.ringMenu) {
      game.ringMenu = { open: false, category: 0, index: 0, angle: 0, targetAngle: 0 };
    }
    this.closeQuestLog();
    this._blurFocusedElement();

    const rm = game.ringMenu;
    rm.category = clamp(rm.category || 0, 0, RING_CATEGORIES.length - 1);
    rm.open = true;
    game.mode = 'ring';
    this._lastMode = 'ring';

    // Always highlight currently equipped weapon (cat 0) or spell (cat 1)
    const cat = RING_CATEGORIES[rm.category] || RING_CATEGORIES[0];
    rm.index = this._getDefaultRingIndex(rm.category);

    const step = (Math.PI * 2) / Math.max(1, cat.items.length);
    rm.targetAngle = -rm.index * step;
    rm.angle = rm.targetAngle - 0.65; // Crisp swirl-in animation
    this._ringScale = 0.08;
    game.audio?.playSfx?.('ringOpen');
    this._syncTouchVisibility();
  }

  closeRingMenu(silent = false) {
    const { game } = this;
    if (game.ringMenu) game.ringMenu.open = false;
    if (game.mode === 'ring') {
      game.mode = 'playing';
      this._lastMode = 'playing';
      if (typeof performance !== 'undefined') {
        this._ringClosedAt = performance.now();
      }
      if (!silent) {
        game.audio?.playSfx?.('ringMove');
      }
    }
    this._blurFocusedElement();
    this._syncTouchVisibility();
  }

  _isRingItemUnlocked(catIdx, item) {
    const player = this.game.player;
    if (!player) return false;
    if (catIdx === 0) return Boolean(player.unlockedWeapons?.[item.id]);
    if (catIdx === 1) return Boolean(player.unlockedSpirits?.[item.spirit]);
    if (catIdx === 2) return (player.items?.[item.id] || 0) > 0;
    return true;
  }

  _spawnHandSparkle(color = '#ffe787') {
    const { game } = this;
    const p = game.player;
    if (!p || typeof game.spawnParticle !== 'function') return;
    const dir = p.dir || 'down';
    const hx = p.x + (dir === 'left' ? -7 : dir === 'right' ? 7 : 5);
    const hy = p.y + (dir === 'up' ? -4 : 1);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 28 + Math.random() * 34;
      const life = 0.22 + Math.random() * 0.16;
      game.spawnParticle({
        x: hx,
        y: hy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
        color: i % 2 === 0 ? color : '#fff6cc',
        size: 1.8 + Math.random() * 1.4,
        glow: true,
      });
    }
  }

  _equipWeaponItem(item) {
    const { game } = this;
    const player = game.player;
    if (!player || !item) return;

    const prevToast = game.toasts?.[game.toasts.length - 1];
    const prevParticle = game.particles?.[game.particles.length - 1];
    const sparkleColor =
      item.id === 'boomerang'
        ? '#6ef7a7'
        : item.id === 'egg_launcher'
          ? '#ffd859'
          : '#7ef6ff';

    let usedGameHelper = false;
    if (typeof game.equipWeapon === 'function') {
      game.equipWeapon(item.id);
      player.weapon = item.id;
      usedGameHelper = true;
    } else {
      player.weapon = item.id;
      game.spawnFloatText?.(player.x, player.y - 16, item.name, '#ffe787', 0.85);
    }

    // Guarantee unmistakable hand sparkle burst & chime feedback
    if (game.particles?.[game.particles.length - 1] === prevParticle) {
      game.audio?.playSfx?.('puzzleChime');
      this._spawnHandSparkle(sparkleColor);
    } else if (!usedGameHelper) {
      game.audio?.playSfx?.('puzzleChime');
    }

    if (game.toasts?.[game.toasts.length - 1] === prevToast) {
      game.addToast?.(`Equipped ${item.name}`, '#ffe787');
    }
    this._syncPlayerHud();
  }

  _quickCycleWeapon() {
    const { game } = this;
    const player = game.player;
    if (!player) return;

    const weapons = RING_CATEGORIES[0]?.items || [];
    const unlocked = weapons.filter((item) => Boolean(player.unlockedWeapons?.[item.id]));
    if (unlocked.length === 0) return;

    if (unlocked.length === 1) {
      this._equipWeaponItem(unlocked[0]);
      return;
    }

    const curIdx = unlocked.findIndex((item) => item.id === player.weapon);
    const nextItem = unlocked[(curIdx + 1) % unlocked.length];
    this._equipWeaponItem(nextItem);
  }

  _quickCycleSpell() {
    const { game } = this;
    const player = game.player;
    if (!player) return;

    const spells = RING_CATEGORIES[1]?.items || [];
    const unlocked = spells.filter((item) => Boolean(player.unlockedSpirits?.[item.spirit]));
    if (unlocked.length === 0) {
      game.audio?.playSfx?.('armorClank');
      game.addToast?.('No Spirit Magic unlocked yet!', '#8be0ff');
      return;
    }

    if (unlocked.length === 1) {
      const only = unlocked[0];
      player.spell = only.id;
      game.audio?.playSfx?.('puzzleChime');
      this._spawnHandSparkle(
        only.id === 'fireball' ? '#ff9457' : only.id === 'frost_nova' ? '#70f7ff' : '#8ff7ad'
      );
      game.addToast?.(`Spirit Magic: ${only.name}`, '#7ce2ff');
      this._syncPlayerHud();
      return;
    }

    const curIdx = unlocked.findIndex((item) => item.id === player.spell);
    const nextItem = unlocked[(curIdx + 1) % unlocked.length];
    player.spell = nextItem.id;
    game.audio?.playSfx?.('puzzleChime');
    this._spawnHandSparkle(
      nextItem.id === 'fireball' ? '#ff9457' : nextItem.id === 'frost_nova' ? '#70f7ff' : '#8ff7ad'
    );
    game.spawnFloatText?.(player.x, player.y - 16, nextItem.name, '#7ce2ff', 0.85);
    game.addToast?.(`Spirit Magic: ${nextItem.name}`, '#7ce2ff');
    this._syncPlayerHud();
  }

  _confirmRingSelection() {
    const { game } = this;
    const player = game.player;
    const rm = game.ringMenu;
    if (!player || !rm) return;

    const catIdx = clamp(rm.category || 0, 0, RING_CATEGORIES.length - 1);
    const cat = RING_CATEGORIES[catIdx] || RING_CATEGORIES[0];
    const len = cat.items.length;
    const idx = ((rm.index % len) + len) % len;
    const item = cat.items[idx];
    if (!item) return;

    if (catIdx === 0) {
      if (!this._isRingItemUnlocked(0, item)) {
        game.audio?.playSfx?.('armorClank');
        game.addToast?.(item.lockedHint || 'Weapon locked!', '#ff9b85');
        return;
      }
      this.closeRingMenu(true);
      this._equipWeaponItem(item);
    } else if (catIdx === 1) {
      if (!this._isRingItemUnlocked(1, item)) {
        game.audio?.playSfx?.('armorClank');
        game.addToast?.(item.lockedHint || 'Spirit not yet awakened!', '#8be0ff');
        return;
      }
      const alreadyActive = player.spell === item.id;
      player.spell = item.id;
      this._syncPlayerHud();
      this.closeRingMenu(true);
      if (alreadyActive && (player.mp || 0) >= (item.mpCost || 0)) {
        castActiveSpell(game);
      } else {
        game.audio?.playSfx?.('puzzleChime');
        this._spawnHandSparkle(
          item.id === 'fireball' ? '#ff9457' : item.id === 'frost_nova' ? '#70f7ff' : '#8ff7ad'
        );
        game.addToast?.(`Spirit Magic: ${item.name}`, '#7ce2ff');
      }
    } else if (catIdx === 2) {
      const count = player.items?.[item.id] || 0;
      if (count <= 0) {
        game.audio?.playSfx?.('armorClank');
        game.addToast?.(`Out of ${item.name}!`, '#ff9b85');
        return;
      }
      this.closeRingMenu(true);
      useItem(game, item.id);
    }
  }

  handleRingInput(dirOrConfirm) {
    const { game } = this;
    if (game.mode !== 'ring') return;
    const rm = game.ringMenu;
    if (!rm) return;

    const action = String(dirOrConfirm || '').toLowerCase();
    const cat = RING_CATEGORIES[rm.category] || RING_CATEGORIES[0];
    const len = cat.items.length;
    const step = (Math.PI * 2) / len;

    if (action === 'left' || action === 'prev') {
      rm.index = (rm.index - 1 + len) % len;
      rm.targetAngle += step;
      game.audio?.playSfx?.('ringMove');
    } else if (action === 'right' || action === 'next') {
      rm.index = (rm.index + 1) % len;
      rm.targetAngle -= step;
      game.audio?.playSfx?.('ringMove');
    } else if (action === 'up' || action === 'prevcat') {
      this._switchRingCategory(rm.category - 1, -1);
    } else if (action === 'down' || action === 'nextcat') {
      this._switchRingCategory(rm.category + 1, 1);
    } else if (
      action === 'confirm' ||
      action === 'select' ||
      action === 'enter' ||
      action === 'space'
    ) {
      this._confirmRingSelection();
    } else if (action === 'cancel' || action === 'close' || action === 'escape') {
      this.closeRingMenu();
    }
  }

  _handleRingCanvasClick(cx, cy) {
    const rm = this.game.ringMenu;
    if (!rm) return false;

    // Check category pill clicks (auto-highlights equipped weapon/spell!)
    for (const pill of this._ringCatHitTargets) {
      if (cx >= pill.x && cx <= pill.x + pill.w && cy >= pill.y && cy <= pill.y + pill.h) {
        if (rm.category !== pill.catIdx) {
          this._switchRingCategory(pill.catIdx, -1);
        }
        return true;
      }
    }

    // Check icon medallion clicks (1-tap smoothly selects AND immediately equips/uses!)
    for (const target of this._ringHitTargets) {
      const dist = Math.hypot(cx - target.x, cy - target.y);
      if (dist <= target.r + 6) {
        if (rm.index !== target.index) {
          const cat = RING_CATEGORIES[rm.category];
          const len = cat.items.length;
          const step = (Math.PI * 2) / len;
          let delta = target.index - rm.index;
          if (delta > len / 2) delta -= len;
          if (delta < -len / 2) delta += len;
          rm.index = target.index;
          rm.targetAngle -= delta * step;
        }
        this._confirmRingSelection();
        return true;
      }
    }

    // Clicking outside closes the ring
    this.closeRingMenu();
    return true;
  }

  // ==================== UPDATE (DOM HUD SYNC & ANIMATIONS) ====================

  update(dt) {
    const { game, dom } = this;
    const safeDt = Math.min(Math.max(dt || 0.016, 0), 0.1);

    // Sync high-level screen overlays if game.mode changed externally
    if (game.mode !== this._lastMode) {
      const prev = this._lastMode;
      this._lastMode = game.mode;
      if (game.mode === 'title') {
        this.showTitle();
      } else if (game.mode === 'victory') {
        this.showVictory();
      } else if (game.mode === 'gameover') {
        this.showGameOver();
      } else {
        dom.titleOverlay?.classList.add('hidden');
        dom.victoryOverlay?.classList.add('hidden');
        dom.gameoverOverlay?.classList.add('hidden');
        if (game.mode === 'ring' && prev !== 'ring') {
          this._ringScale = 0.08;
        }
        if (game.mode === 'skilltree') {
          this._renderSkillTree();
          dom.skilltreeOverlay?.classList.remove('hidden');
        } else {
          dom.skilltreeOverlay?.classList.add('hidden');
        }
      }
      this._syncTouchVisibility();
    }

    // Animate Ring Menu rotation & bloom smoothly
    if (game.mode === 'ring' && game.ringMenu) {
      this._ringScale += (1 - this._ringScale) * Math.min(1, safeDt * 14);
      game.ringMenu.angle += (game.ringMenu.targetAngle - game.ringMenu.angle) * Math.min(1, safeDt * 12);
    }

    // Toggle HUD layer visibility
    const showHud = game.mode !== 'title' && game.mode !== 'victory' && game.mode !== 'gameover';
    if (this._cache.showHud !== showHud) {
      this._cache.showHud = showHud;
      dom.hudOverlay?.classList.toggle('hidden', !showHud);
    }

    this._syncAudioButtons();

    if (!showHud || !game.player) return;

    this._drawStaticHudIcons(safeDt);
    this._syncPlayerHud();
    this._syncQuestTracker();
    this._syncBossHud(safeDt);
    this._syncDialog(safeDt);

    // Periodic minimap refresh timer (picks up puzzle/bridge changes)
    this._minimapRefreshTimer += safeDt;
  }

  _syncAudioButtons() {
    const muted = Boolean(this.game.audio?.isMuted?.());
    if (this._cache.muted === muted) return;
    this._cache.muted = muted;
    if (this.dom.btnTitleAudio) {
      this.dom.btnTitleAudio.textContent = muted ? '✕ SOUND: OFF' : '♪ SOUND: ON';
    }
    if (this.dom.hudSoundIcon) {
      this.dom.hudSoundIcon.textContent = muted ? '✕' : '♪';
    }
    this.dom.btnHudSound?.classList.toggle('active-toggle', !muted);
  }

  _syncTouchToggleUI() {
    this.dom.btnHudTouch?.classList.toggle('active-toggle', this.touchEnabled);
    this._syncTouchVisibility();
  }

  _syncTouchVisibility() {
    const mode = this.game.mode;
    const activePlay = mode === 'playing' || mode === 'ring' || mode === 'dialog';
    const visible = Boolean(this.touchEnabled && activePlay && !this.questLogOpen);
    if (this._cache.touchVisible === visible) return;
    this._cache.touchVisible = visible;
    this.dom.touchControls?.classList.toggle('hidden', !visible);
  }

  _drawIconToCanvas(canvasEl, iconId, size) {
    if (!canvasEl || !this.game.sprites?.drawIcon) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    ctx.imageSmoothingEnabled = false;
    this.game.sprites.drawIcon(ctx, iconId, canvasEl.width / 2, canvasEl.height / 2, size);
  }

  _refreshAllPortraitsAndIcons() {
    const { dom, game } = this;
    if (!game.sprites?.drawIcon) return;
    this._drawIconToCanvas(dom.hudPortrait, 'hero_portrait', 28);
    this._drawIconToCanvas(dom.hudCandyIcon, 'candy', 14);
    this._drawIconToCanvas(dom.hudWalnutIcon, 'walnut', 14);
    if (game.player?.weapon) {
      this._drawIconToCanvas(dom.hudWeaponIcon, game.player.weapon, 14);
    }
    if (game.player?.spell) {
      this._drawIconToCanvas(dom.hudSpellIcon, game.player.spell, 14);
    }
    if (this._lastDialogPortrait && (game.dialog?.active || game.mode === 'dialog')) {
      this._drawIconToCanvas(dom.dialogPortrait, this._lastDialogPortrait, 28);
    }
  }

  _drawStaticHudIcons(dt = 0) {
    const sprites = this.game.sprites;
    if (!sprites?.drawIcon) return;

    const readyNow = Boolean(sprites.isReady?.());

    // First draw immediately on HUD entry
    if (!this._iconsDrawn) {
      this._iconsDrawn = true;
      if (readyNow) this._spritesWereReady = true;
      this._refreshAllPortraitsAndIcons();
      return;
    }

    // Immediately upgrade portraits & icons the moment async PNG sprites finish loading
    if (readyNow && !this._spritesWereReady) {
      this._spritesWereReady = true;
      this._refreshAllPortraitsAndIcons();
      return;
    }

    // Progressive refresh during the first 2.5s until sprites report ready so hero.png / npc_*.png pop in crisp ASAP
    if (!this._spritesWereReady && this._portraitRefreshElapsed < 2.5) {
      this._portraitRefreshElapsed += dt;
      this._portraitRefreshAccum += dt;
      if (this._portraitRefreshAccum >= 0.22 || this._portraitRefreshElapsed >= 2.5) {
        this._portraitRefreshAccum = 0;
        this._refreshAllPortraitsAndIcons();
      }
    }
  }

  _syncPlayerHud() {
    const { dom, game, _cache: c } = this;
    const p = game.player;

    // Level & XP
    const lvText = `LV ${p.level || 1}`;
    if (c.lvText !== lvText) {
      c.lvText = lvText;
      if (dom.hudLevel) dom.hudLevel.textContent = lvText;
    }

    const nextXp = Math.max(1, p.nextXp || 50);
    const xpPct = clamp(Math.round(((p.xp || 0) / nextXp) * 100), 0, 100);
    const xpText = `${Math.floor(p.xp || 0)}/${nextXp}`;
    if (c.xpPct !== xpPct) {
      c.xpPct = xpPct;
      if (dom.hudXpFill) dom.hudXpFill.style.width = `${xpPct}%`;
    }
    if (c.xpText !== xpText) {
      c.xpText = xpText;
      if (dom.hudXpText) dom.hudXpText.textContent = xpText;
    }

    // HP Bar
    const maxHp = Math.max(1, Math.round(p.maxHp || 100));
    const curHp = clamp(Math.ceil(p.hp || 0), 0, maxHp);
    const hpPct = clamp((p.hp / maxHp) * 100, 0, 100).toFixed(1);
    const hpText = `${curHp}/${maxHp}`;
    const hpRatio = p.hp / maxHp;
    const hpClass = hpRatio <= 0.25 ? 'hp-low' : hpRatio <= 0.52 ? 'hp-mid' : 'hp-high';

    if (c.hpPct !== hpPct) {
      c.hpPct = hpPct;
      if (dom.hudHpFill) dom.hudHpFill.style.width = `${hpPct}%`;
    }
    if (c.hpText !== hpText) {
      c.hpText = hpText;
      if (dom.hudHpText) dom.hudHpText.textContent = hpText;
    }
    if (c.hpClass !== hpClass && dom.hudHpFill) {
      c.hpClass = hpClass;
      dom.hudHpFill.classList.remove('hp-high', 'hp-mid', 'hp-low');
      dom.hudHpFill.classList.add(hpClass);
    }

    // MP Bar
    const maxMp = Math.max(1, Math.round(p.maxMp || 40));
    const curMp = clamp(Math.floor(p.mp || 0), 0, maxMp);
    const mpPct = clamp((p.mp / maxMp) * 100, 0, 100).toFixed(1);
    const mpText = `${curMp}/${maxMp}`;
    if (c.mpPct !== mpPct) {
      c.mpPct = mpPct;
      if (dom.hudMpFill) dom.hudMpFill.style.width = `${mpPct}%`;
    }
    if (c.mpText !== mpText) {
      c.mpText = mpText;
      if (dom.hudMpText) dom.hudMpText.textContent = mpText;
    }

    // Charge Gauge (0..200%)
    const chg = clamp(Math.floor(p.charge || 0), 0, 200);
    const chgPct = (chg / 2).toFixed(1);
    const chgText = `${chg}%`;
    const chgClass = chg >= 200 ? 'charge-lv2' : chg >= 100 ? 'charge-lv1' : 'charge-lv0';
    if (c.chgPct !== chgPct) {
      c.chgPct = chgPct;
      if (dom.hudChargeFill) dom.hudChargeFill.style.width = `${chgPct}%`;
    }
    if (c.chgText !== chgText) {
      c.chgText = chgText;
      if (dom.hudChargeText) dom.hudChargeText.textContent = chgText;
    }
    if (c.chgClass !== chgClass && dom.hudChargeFill) {
      c.chgClass = chgClass;
      dom.hudChargeFill.classList.remove('charge-lv1', 'charge-lv2');
      if (chgClass !== 'charge-lv0') dom.hudChargeFill.classList.add(chgClass);
    }

    // Active Weapon & Spell Badges
    const weapon = p.weapon || 'sword';
    if (this._lastWeaponIcon !== weapon) {
      this._lastWeaponIcon = weapon;
      if (dom.hudWeaponName) dom.hudWeaponName.textContent = WEAPON_LABELS[weapon] || weapon;
      this._drawIconToCanvas(dom.hudWeaponIcon, weapon, 14);
    }

    const spell = p.spell || 'fireball';
    if (this._lastSpellIcon !== spell) {
      this._lastSpellIcon = spell;
      if (dom.hudSpellName) dom.hudSpellName.textContent = SPELL_LABELS[spell] || spell;
      this._drawIconToCanvas(dom.hudSpellIcon, spell, 14);
    }

    // Elemental Seals
    const seals = game.progress?.seals || {};
    const sealsKey = `${Boolean(seals.earth)}|${Boolean(seals.water)}|${Boolean(seals.fire)}`;
    if (c.sealsKey !== sealsKey) {
      c.sealsKey = sealsKey;
      dom.sealEarth?.classList.toggle('collected', Boolean(seals.earth));
      dom.sealWater?.classList.toggle('collected', Boolean(seals.water));
      dom.sealFire?.classList.toggle('collected', Boolean(seals.fire));
    }

    // Candy & Walnut Counts
    const candy = p.items?.candy ?? 0;
    if (c.candy !== candy) {
      c.candy = candy;
      if (dom.hudCandyCount) dom.hudCandyCount.textContent = String(candy);
    }
    const walnut = p.items?.walnut ?? 0;
    if (c.walnut !== walnut) {
      c.walnut = walnut;
      if (dom.hudWalnutCount) dom.hudWalnutCount.textContent = String(walnut);
    }

    // Pulsing SP Badge
    const sp = p.sp || 0;
    if (c.sp !== sp) {
      c.sp = sp;
      if (dom.hudSpBadge) {
        dom.hudSpBadge.textContent = String(sp);
        dom.hudSpBadge.classList.toggle('hidden', sp <= 0);
      }
    }
  }

  _syncQuestTracker() {
    const { dom, game, _cache: c } = this;
    if (!dom.hudQuestTracker || !dom.hudQuestList) return;

    // Boss Rush live split tracker overrides Quest pill during Boss Rush
    if (game.bossRush?.active) {
      const idx = (game.bossRush.index || 0) + 1;
      const total = game.bossRush.order?.length || 6;
      const timeStr = formatTime(game.bossRush.timer || 0);
      const key = `rush|${idx}|${timeStr}`;
      if (c.questKey !== key) {
        c.questKey = key;
        dom.hudQuestTracker.classList.remove('hidden');
        if (dom.hudQuestHeader) dom.hudQuestHeader.textContent = `BOSS RUSH ${idx}/${total}`;
        dom.hudQuestList.innerHTML = `<div class="quest-pill-item ready"><span>⏱ Time</span><span class="quest-pill-count">${timeStr}</span></div>`;
      }
      return;
    }

    const activeItems = [];
    let hasReady = false;
    for (const meta of QUEST_META) {
      const snap = this._getQuestSnapshot(meta);
      if (snap.state === 'active' || snap.isReady) {
        if (snap.isReady) hasReady = true;
        activeItems.push({ meta, snap });
      }
    }

    const key = activeItems.map((a) => `${a.meta.id}:${a.snap.count}/${a.snap.target}:${a.snap.isReady}`).join(';');
    if (c.questKey === key) return;
    c.questKey = key;

    dom.hudQuestDot?.classList.toggle('hidden', !hasReady);

    if (activeItems.length === 0) {
      dom.hudQuestTracker.classList.add('hidden');
      return;
    }

    dom.hudQuestTracker.classList.remove('hidden');
    if (dom.hudQuestHeader) dom.hudQuestHeader.textContent = 'ACTIVE QUESTS';
    dom.hudQuestList.innerHTML = activeItems
      .map(
        ({ meta, snap }) => `
        <div class="quest-pill-item${snap.isReady ? ' ready' : ''}">
          <span>${snap.isReady ? '★' : '✦'} ${meta.short}</span>
          <span class="quest-pill-count">${snap.count}/${snap.target}</span>
        </div>`
      )
      .join('');
  }

  _syncBossHud(dt) {
    const { dom, game, _cache: c } = this;
    if (!dom.bossHud) return;

    const boss = game.boss;
    const show = Boolean(boss && boss.state !== 'dead' && boss.hp > 0);
    if (!show) {
      if (c.bossVisible !== false) {
        c.bossVisible = false;
        dom.bossHud.classList.add('hidden');
        this._lastBossId = null;
      }
      return;
    }

    if (c.bossVisible !== true) {
      c.bossVisible = true;
      dom.bossHud.classList.remove('hidden');
    }

    const maxHp = Math.max(1, boss.maxHp || 100);
    const hpPct = clamp((boss.hp / maxHp) * 100, 0, 100);

    if (this._lastBossId !== boss.id) {
      this._lastBossId = boss.id;
      this._bossTrailHpPct = hpPct;
      if (dom.bossName) dom.bossName.textContent = (boss.name || boss.id || 'BOSS').toUpperCase();
      if (dom.bossTitle) dom.bossTitle.textContent = boss.title || '';
    } else {
      if (this._bossTrailHpPct > hpPct) {
        this._bossTrailHpPct = Math.max(hpPct, this._bossTrailHpPct - dt * 28);
      } else {
        this._bossTrailHpPct = hpPct;
      }
    }

    const fillStr = `${hpPct.toFixed(1)}%`;
    const trailStr = `${this._bossTrailHpPct.toFixed(1)}%`;
    const hpText = `${Math.max(0, Math.ceil(boss.hp))} / ${Math.ceil(maxHp)}`;

    if (c.bossFill !== fillStr) {
      c.bossFill = fillStr;
      if (dom.bossHpFill) dom.bossHpFill.style.width = fillStr;
    }
    if (c.bossTrail !== trailStr) {
      c.bossTrail = trailStr;
      if (dom.bossHpTrail) dom.bossHpTrail.style.width = trailStr;
    }
    if (c.bossHpText !== hpText) {
      c.bossHpText = hpText;
      if (dom.bossHpText) dom.bossHpText.textContent = hpText;
    }

    // Phase pips
    const maxPhase = boss.maxPhase || 2;
    const phase = boss.phase || 1;
    const phaseKey = `${phase}/${maxPhase}`;
    if (c.bossPhaseKey !== phaseKey && dom.bossPhases) {
      c.bossPhaseKey = phaseKey;
      let html = '';
      for (let i = 1; i <= maxPhase; i++) {
        html += `<span class="phase-pip${i <= phase ? ' active' : ''}"></span>`;
      }
      dom.bossPhases.innerHTML = html;
    }

    // Status Tag: STUNNED > ARMORED > PHASE II
    let statusTag = '';
    let statusClass = '';
    if ((boss.stunTimer || 0) > 0) {
      statusTag = 'STUNNED';
      statusClass = 'tag-stunned';
    } else if (boss.armored) {
      statusTag = 'ARMORED';
      statusClass = 'tag-armored';
    } else if (phase >= 2) {
      statusTag = 'PHASE II';
      statusClass = 'tag-phase2';
    }

    if (c.bossStatusTag !== statusTag && dom.bossStatusTag) {
      c.bossStatusTag = statusTag;
      dom.bossStatusTag.classList.remove('tag-armored', 'tag-stunned', 'tag-phase2', 'hidden');
      if (statusTag) {
        dom.bossStatusTag.textContent = statusTag;
        dom.bossStatusTag.classList.add(statusClass);
      } else {
        dom.bossStatusTag.classList.add('hidden');
      }
    }
  }

  _syncDialog(dt) {
    const { dom, game, _cache: c } = this;
    const d = game.dialog;
    const active = Boolean(d && (d.active || game.mode === 'dialog'));

    if (!active) {
      if (c.dialogActive !== false) {
        c.dialogActive = false;
        dom.dialogOverlay?.classList.add('hidden');
      }
      return;
    }

    if (c.dialogActive !== true) {
      c.dialogActive = true;
      dom.dialogOverlay?.classList.remove('hidden');
    }

    const pages = d.pages || [];
    const idx = clamp(d.index || 0, 0, Math.max(0, pages.length - 1));
    const fullText = String(pages[idx] || '');

    // Advance typewriter smoothly (~52 chars/sec)
    if (d.charIndex < fullText.length) {
      const prevFloor = Math.floor(d.charIndex);
      d.charIndex = Math.min(fullText.length, d.charIndex + dt * 52);
      const nextFloor = Math.floor(d.charIndex);
      if (nextFloor > prevFloor) {
        this._dialogBlipAccum += nextFloor - prevFloor;
        if (this._dialogBlipAccum >= 3) {
          this._dialogBlipAccum = 0;
          game.audio?.playSfx?.('dialogBlip');
        }
      }
    }

    const speaker = d.speaker || 'Villager';
    if (c.dialogSpeaker !== speaker) {
      c.dialogSpeaker = speaker;
      if (dom.dialogSpeaker) dom.dialogSpeaker.textContent = speaker.toUpperCase();
    }

    // Speaker Portrait
    const portraitKey = d.portrait || 'elder';
    const iconId = portraitKey.endsWith('_portrait') ? portraitKey : `${portraitKey}_portrait`;
    if (this._lastDialogPortrait !== iconId && game.sprites?.drawIcon) {
      this._lastDialogPortrait = iconId;
      this._drawIconToCanvas(dom.dialogPortrait, iconId, 28);
    }

    const visibleText = fullText.slice(0, Math.floor(d.charIndex));
    if (c.dialogVisibleText !== visibleText) {
      c.dialogVisibleText = visibleText;
      if (dom.dialogText) dom.dialogText.textContent = visibleText;
    }

    const pageStr = `${idx + 1} / ${Math.max(1, pages.length)}`;
    if (c.dialogPage !== pageStr) {
      c.dialogPage = pageStr;
      if (dom.dialogPage) dom.dialogPage.textContent = pageStr;
    }
  }

  // ==================== CANVAS OVERLAYS ====================

  drawCanvasOverlays(ctx) {
    if (!ctx) return;
    const { game } = this;
    if (game.mode === 'title') return;

    ctx.save();

    // 1. Crisp Top-Right Minimap
    if (game.map && (game.mode === 'playing' || game.mode === 'dialog' || game.mode === 'ring')) {
      this._drawMinimap(ctx);
    }

    // 2. Area Name / Unlock Banner
    if (game.banner && game.banner.timer > 0 && game.banner.text) {
      this._drawAreaBanner(ctx);
    }

    // 3. Floating Toasts
    if (game.toasts && game.toasts.length > 0) {
      this._drawToasts(ctx);
    }

    // 4. Secret of Mana Rotating Ring Menu (drawn on top of world & minimap!)
    if (game.mode === 'ring') {
      this._drawRingMenu(ctx);
    }

    ctx.restore();
  }

  // ---- Top-Right Minimap ----

  _getTileMinimapColor(tileId, theme) {
    switch (tileId) {
      case T.GRASS:
        return '#3b9647';
      case T.GRASS_FLOWER:
        return '#56b85a';
      case T.GRASS_TALL:
        return '#2d7d3c';
      case T.PATH:
      case T.BRIDGE:
        return '#cfa96e';
      case T.SAND:
        return '#e2c78a';
      case T.WATER:
      case T.CRYSTAL_BRIDGE_OFF:
        return '#217ea6';
      case T.CRYSTAL_BRIDGE_ON:
        return '#66f2ff';
      case T.TREE:
        return '#1b472d';
      case T.CLIFF:
        return '#4e485c';
      case T.HOUSE_WALL:
        return '#9e6b47';
      case T.HOUSE_ROOF:
        return '#b84b3e';
      case T.SPRING:
        return '#6cfaff';
      case T.ALTAR:
        return '#ffe066';
      case T.STONE_FLOOR:
        if (theme === 'water') return '#4b6d8a';
        if (theme === 'fire') return '#73453f';
        if (theme === 'earth') return '#73654e';
        return '#696978';
      case T.STONE_WALL:
      case T.PILLAR:
        return '#2b2838';
      case T.CHASM:
      case T.SANCTUM_VOID:
        return '#0d1021';
      case T.LAVA:
        return '#e65027';
      case T.GATE_CLOSED:
        return '#c47c2b';
      case T.GATE_OPEN:
        return '#9e8e6e';
      case T.RUNE_FLOOR:
        return '#85e38c';
      case T.PORTAL_EARTH:
        return '#5be376';
      case T.PORTAL_WATER:
        return '#45d4ff';
      case T.PORTAL_FIRE:
        return '#ff7040';
      case T.PORTAL_EXIT:
        return '#ffe478';
      case T.SIGN:
        return '#ad7a42';
      case T.SANCTUM_FLOOR:
        return '#65629c';
      default:
        return '#2d3b59';
    }
  }

  _bakeMinimapTerrain(map) {
    const cols = map.cols || (map.tiles?.[0]?.length ?? 1);
    const rows = map.rows || (map.tiles?.length ?? 1);
    if (this._minimapCanvas.width !== cols || this._minimapCanvas.height !== rows) {
      this._minimapCanvas.width = cols;
      this._minimapCanvas.height = rows;
    }
    const mctx = this._minimapCtx;
    mctx.clearRect(0, 0, cols, rows);

    for (let r = 0; r < rows; r++) {
      const row = map.tiles[r];
      if (!row) continue;
      for (let c = 0; c < cols; c++) {
        mctx.fillStyle = this._getTileMinimapColor(row[c], map.theme);
        mctx.fillRect(c, r, 1, 1);
      }
    }
    this._minimapMapId = map.id;
    this._minimapRefreshTimer = 0;
  }

  _drawMinimap(ctx) {
    const { game } = this;
    const map = game.map;
    if (!map || !map.tiles) return;

    if (this._minimapMapId !== map.id || this._minimapRefreshTimer >= 0.45) {
      this._bakeMinimapTerrain(map);
    }

    const boxW = 82;
    const boxH = 52;
    const bx = CANVAS_W - boxW - 6;
    const by = 6;
    const pad = 2;
    const innerW = boxW - pad * 2;
    const innerH = boxH - pad * 2;

    // SNES Minimap Frame
    ctx.save();
    ctx.fillStyle = 'rgba(7, 13, 32, 0.88)';
    ctx.fillRect(bx - 1, by - 1, boxW + 2, boxH + 11);

    ctx.strokeStyle = '#fff3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 0.5, by - 0.5, boxW + 1, boxH + 1);
    ctx.strokeStyle = '#b87a22';
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

    // Draw cached terrain fitted cleanly with aspect preservation
    const cols = Math.max(1, map.cols || map.tiles[0].length);
    const rows = Math.max(1, map.rows || map.tiles.length);
    const scale = Math.min(innerW / cols, innerH / rows);
    const drawW = cols * scale;
    const drawH = rows * scale;
    const ox = bx + pad + (innerW - drawW) / 2;
    const oy = by + pad + (innerH - drawH) / 2;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this._minimapCanvas, ox, oy, drawW, drawH);

    const t = game.time || 0;
    const pulse = 0.55 + 0.45 * Math.sin(t * 6.5);

    // Landmarks
    if (Array.isArray(map.landmarks)) {
      for (const lm of map.landmarks) {
        const lx = ox + (lm.tx + 0.5) * scale;
        const ly = oy + (lm.ty + 0.5) * scale;
        ctx.fillStyle = lm.color || '#ffe478';
        ctx.fillRect(Math.round(lx - 1), Math.round(ly - 1), 2, 2);
      }
    }

    // Portals (pulsing cyan/gold)
    if (Array.isArray(map.portals)) {
      for (const pt of map.portals) {
        const px = ox + (pt.tx + (pt.w || 1) * 0.5) * scale;
        const py = oy + (pt.ty + (pt.h || 1) * 0.5) * scale;
        ctx.fillStyle = `rgba(112, 247, 255, ${(0.55 + pulse * 0.45).toFixed(2)})`;
        ctx.fillRect(Math.round(px - 1.5), Math.round(py - 1.5), 3, 3);
      }
    }

    // Unopened Chests (gold dots)
    if (Array.isArray(map.chests)) {
      for (const ch of map.chests) {
        if (ch.opened || game.progress?.openedChests?.[ch.id]) continue;
        const cx = ox + (ch.tx + 0.5) * scale;
        const cy = oy + (ch.ty + 0.5) * scale;
        ctx.fillStyle = '#ffe97d';
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
      }
    }

    // Boss Triggers (undefeated) & Live Boss (pulsing crimson diamond)
    const drawBossMarker = (wx, wy) => {
      const mx = ox + (wx / 16) * scale;
      const my = oy + (wy / 16) * scale;
      ctx.fillStyle = `rgba(255, 76, 86, ${(0.6 + pulse * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(mx, my - 2.6);
      ctx.lineTo(mx + 2.6, my);
      ctx.lineTo(mx, my + 2.6);
      ctx.lineTo(mx - 2.6, my);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3b8';
      ctx.fillRect(Math.round(mx - 0.5), Math.round(my - 0.5), 1, 1);
    };

    if (game.boss && game.boss.state !== 'dead' && game.boss.hp > 0) {
      drawBossMarker(game.boss.x, game.boss.y);
    } else if (Array.isArray(map.bossTriggers)) {
      for (const bt of map.bossTriggers) {
        if (!bt || game.progress?.defeatedBosses?.[bt.bossId]) continue;
        drawBossMarker((bt.tx + 0.5) * 16, (bt.ty + 0.5) * 16);
      }
    }

    // Player Pulsing Beacon
    if (game.player) {
      const px = ox + (game.player.x / 16) * scale;
      const py = oy + (game.player.y / 16) * scale;
      ctx.strokeStyle = `rgba(255, 243, 184, ${(0.45 + pulse * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + pulse * 1.4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 2.5, 2.5);
    }

    // Tiny Area Name Strip underneath minimap
    ctx.fillStyle = '#fff3b8';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = (map.name || map.id || '').toUpperCase().slice(0, 16);
    ctx.fillText(label, bx + boxW / 2, by + boxH + 5.5);

    ctx.restore();
  }

  // ---- Secret of Mana Rotating Ring Menu ----

  _drawRingMenu(ctx) {
    const { game } = this;
    const rm = game.ringMenu;
    const player = game.player;
    if (!rm || !player) return;

    const catIdx = clamp(rm.category || 0, 0, RING_CATEGORIES.length - 1);
    const cat = RING_CATEGORIES[catIdx];
    const items = cat.items;
    const len = items.length;
    const selIdx = ((rm.index || 0) % len + len) % len;
    const selectedItem = items[selIdx];

    // Subtle dark mystical focus veil
    ctx.fillStyle = 'rgba(5, 11, 28, 0.5)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Center around player screen position, safely clamped inside canvas
    const camX = game.camera?.x || 0;
    const camY = game.camera?.y || 0;
    const rawX = player.x - camX;
    const rawY = player.y - camY - 4;
    const cx = clamp(rawX, 94, CANVAS_W - 94);
    const cy = clamp(rawY, 85, CANVAS_H - 76);

    const scale = clamp(this._ringScale || 1, 0.1, 1);
    const radius = 41 * scale;
    const outerRadius = radius + 7 * scale;
    const innerRadius = radius * 0.48;
    const t = typeof performance !== 'undefined' ? performance.now() * 0.001 : (game.time || 0);

    ctx.save();

    // 1. Soft Luminous Golden-Cyan Mana Halo Backdrop behind Ring
    const auraGrad = ctx.createRadialGradient(cx, cy, radius * 0.18, cx, cy, outerRadius + 18 * scale);
    auraGrad.addColorStop(0, 'rgba(92, 238, 255, 0.2)');
    auraGrad.addColorStop(0.58, 'rgba(255, 224, 116, 0.13)');
    auraGrad.addColorStop(0.84, 'rgba(64, 198, 255, 0.09)');
    auraGrad.addColorStop(1, 'rgba(10, 24, 62, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius + 18 * scale, 0, Math.PI * 2);
    ctx.fill();

    // 2. Subtle Counter-Rotating Inner Filigree Ring around Hero
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-t * 0.42);
    ctx.strokeStyle = 'rgba(118, 240, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const ka = (k * Math.PI) / 2;
      const dx = Math.cos(ka) * innerRadius;
      const dy = Math.sin(ka) * innerRadius;
      ctx.fillStyle = k % 2 === 0 ? 'rgba(255, 243, 184, 0.72)' : 'rgba(108, 238, 255, 0.72)';
      ctx.fillRect(Math.round(dx - 1), Math.round(dy - 1), 2, 2);
    }
    ctx.restore();

    // 3. Luminous Rotating Golden-Cyan Mana Orbit Ring (Primary Orbital Band)
    const orbitGlowGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    orbitGlowGrad.addColorStop(0, 'rgba(255, 236, 140, 0.34)');
    orbitGlowGrad.addColorStop(0.5, 'rgba(92, 238, 255, 0.3)');
    orbitGlowGrad.addColorStop(1, 'rgba(255, 224, 118, 0.34)');
    ctx.strokeStyle = orbitGlowGrad;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp solid golden rim + clockwise rotating golden rune-dash arc
    ctx.strokeStyle = 'rgba(255, 240, 170, 0.56)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.58);
    ctx.setLineDash([7 * scale, 5 * scale]);
    ctx.strokeStyle = 'rgba(255, 248, 206, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 2.5 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 4. Counter-Rotating Cyan Astral Outer Orbit + Cardinal Rune Diamonds
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-t * 0.72);
    ctx.setLineDash([9 * scale, 5 * scale, 2.5 * scale, 5 * scale]);
    ctx.strokeStyle = 'rgba(96, 236, 255, 0.68)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, outerRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let n = 0; n < 4; n++) {
      const na = (n * Math.PI) / 2;
      const nx = Math.cos(na) * outerRadius;
      const ny = Math.sin(na) * outerRadius;
      ctx.fillStyle = n % 2 === 0 ? '#fff4b8' : '#7ef6ff';
      ctx.beginPath();
      ctx.moveTo(nx, ny - 2.4 * scale);
      ctx.lineTo(nx + 2.4 * scale, ny);
      ctx.lineTo(nx, ny + 2.4 * scale);
      ctx.lineTo(nx - 2.4 * scale, ny);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 5. Twinkling Orbiting Mana Sparkles behind the Medallions (14 dual-lane star motes)
    const drawSparkle = (sx, sy, twinkle, isGold) => {
      const alpha = (0.3 + twinkle * 0.7).toFixed(2);
      const col = isGold ? `rgba(255, 242, 168, ${alpha})` : `rgba(110, 244, 255, ${alpha})`;
      const rx = Math.round(sx);
      const ry = Math.round(sy);
      ctx.fillStyle = col;
      if (twinkle > 0.64) {
        // Crisp 4-point SNES pixel star flare
        ctx.fillRect(rx - 2, ry, 5, 1);
        ctx.fillRect(rx, ry - 2, 1, 5);
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 + twinkle * 0.45).toFixed(2)})`;
        ctx.fillRect(rx, ry, 1, 1);
      } else {
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
      }
    };

    for (let s = 0; s < 14; s++) {
      const outerLane = s % 2 === 0;
      const speed = outerLane ? 0.85 : -1.15;
      const sa = t * speed + (s * Math.PI * 2) / 14;
      const wobble = Math.sin(t * 2.6 + s * 1.3) * 1.8 * scale;
      const sr = (outerLane ? outerRadius : radius - 3 * scale) + wobble;
      const sx = cx + Math.cos(sa) * sr;
      const sy = cy + Math.sin(sa) * sr;
      const twinkle = 0.5 + 0.5 * Math.sin(t * 5.4 + s * 1.9);
      drawSparkle(sx, sy, twinkle, s % 3 !== 1);
    }

    // Category Tabs above the ring (clear of the bouncing selection pointer)
    this._ringCatHitTargets = [];
    const tabY = cy - outerRadius - 33;
    const tabWidths = [56, 72, 44];
    const totalTabW = tabWidths.reduce((a, b) => a + b, 0) + 8;
    let tabX = clamp(cx - totalTabW / 2, 10, CANVAS_W - totalTabW - 10);

    for (let i = 0; i < RING_CATEGORIES.length; i++) {
      const cObj = RING_CATEGORIES[i];
      const w = tabWidths[i];
      const h = 13;
      const active = i === catIdx;

      const tabGrad = ctx.createLinearGradient(tabX, tabY, tabX, tabY + h);
      if (active) {
        tabGrad.addColorStop(0, 'rgba(38, 86, 198, 0.96)');
        tabGrad.addColorStop(1, 'rgba(15, 38, 104, 0.96)');
      } else {
        tabGrad.addColorStop(0, 'rgba(15, 32, 82, 0.84)');
        tabGrad.addColorStop(1, 'rgba(7, 16, 46, 0.88)');
      }
      ctx.fillStyle = tabGrad;
      ctx.fillRect(tabX, tabY, w, h);

      ctx.strokeStyle = active ? '#fff5be' : 'rgba(169, 198, 245, 0.45)';
      ctx.lineWidth = active ? 1.2 : 1;
      ctx.strokeRect(tabX + 0.5, tabY + 0.5, w - 1, h - 1);

      if (active) {
        ctx.fillStyle = cObj.color || '#ffe98a';
        ctx.fillRect(tabX + 2, tabY + 2, w - 4, 1);
      }

      ctx.fillStyle = active ? '#fff6cc' : '#a9c6f5';
      ctx.font = 'bold 6.5px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cObj.label, tabX + w / 2, tabY + h / 2 + 0.5);

      this._ringCatHitTargets.push({ x: tabX, y: tabY, w, h, catIdx: i });
      tabX += w + 4;
    }

    // Ring Item Medallions
    this._ringHitTargets = [];
    const step = (Math.PI * 2) / len;
    const baseAngle = -Math.PI / 2 + (rm.angle || 0);

    for (let i = 0; i < len; i++) {
      const item = items[i];
      const ang = baseAngle + i * step;
      const ix = cx + Math.cos(ang) * radius;
      const iy = cy + Math.sin(ang) * radius;
      const isSelected = i === selIdx;
      const unlocked = this._isRingItemUnlocked(catIdx, item);
      const isEquipped =
        (catIdx === 0 && player.weapon === item.id) ||
        (catIdx === 1 && player.spell === item.id);

      const medR = (isSelected ? 15.5 : 12.2) * scale;

      // Medallion Radiant Halo
      if (isSelected) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 7.5);
        const halo = ctx.createRadialGradient(ix, iy, medR * 0.65, ix, iy, medR + 7.5);
        halo.addColorStop(0, `rgba(255, 240, 148, ${(0.34 + pulse * 0.24).toFixed(2)})`);
        halo.addColorStop(0.55, `rgba(98, 238, 255, ${(0.18 + pulse * 0.16).toFixed(2)})`);
        halo.addColorStop(1, 'rgba(98, 238, 255, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(ix, iy, medR + 7.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (isEquipped) {
        ctx.fillStyle = 'rgba(104, 240, 255, 0.18)';
        ctx.beginPath();
        ctx.arc(ix, iy, medR + 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Jewel-Like Medallion Body
      const grad = ctx.createLinearGradient(ix, iy - medR, ix, iy + medR);
      if (isSelected) {
        grad.addColorStop(0, '#3672e8');
        grad.addColorStop(0.55, '#1d44a8');
        grad.addColorStop(1, '#0e225c');
      } else {
        grad.addColorStop(0, '#1e4299');
        grad.addColorStop(1, '#09163c');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ix, iy, medR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner top specular arc
      ctx.strokeStyle = 'rgba(200, 236, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ix, iy, Math.max(1, medR - 1.8), -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();

      // Crisp outer gold/cyan bezel
      ctx.strokeStyle = '#070b1a';
      ctx.lineWidth = isSelected ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(ix, iy, medR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isSelected ? '#fff7c2' : isEquipped ? '#70f7ff' : 'rgba(243, 198, 84, 0.72)';
      ctx.lineWidth = isSelected ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.arc(ix, iy, medR, 0, Math.PI * 2);
      ctx.stroke();

      // Draw Pixel Icon via SpriteBank
      ctx.save();
      if (!unlocked) ctx.globalAlpha = 0.36;
      if (game.sprites?.drawIcon) {
        game.sprites.drawIcon(ctx, item.icon, ix, iy, isSelected ? 18 * scale : 14 * scale);
      } else {
        ctx.fillStyle = '#fff3b8';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.name[0], ix, iy);
      }
      ctx.restore();

      // Lock marker / Equipped badge / Item quantity
      if (!unlocked && catIdx < 2) {
        ctx.fillStyle = 'rgba(7, 11, 26, 0.88)';
        ctx.fillRect(ix - 5, iy + 3, 10, 8);
        ctx.fillStyle = '#ff9482';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LK', ix, iy + 7);
      } else if (isEquipped) {
        ctx.fillStyle = '#0a1c4d';
        ctx.fillRect(ix - 7, iy + medR - 5, 14, 7);
        ctx.strokeStyle = '#70f7ff';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(ix - 7, iy + medR - 5, 14, 7);
        ctx.fillStyle = '#7ef8ff';
        ctx.font = 'bold 5.5px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('EQ', ix, iy + medR - 1.5);
      } else if (catIdx === 2) {
        const qty = player.items?.[item.id] || 0;
        ctx.fillStyle = 'rgba(7, 11, 26, 0.92)';
        ctx.fillRect(ix + 2, iy + 4, 13, 8);
        ctx.fillStyle = qty > 0 ? '#ffe97d' : '#ff7a7a';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`x${qty}`, ix + 8.5, iy + 8);
      }

      // Bouncing golden SNES cursor pointer above selected icon (clear of category strip)
      if (isSelected) {
        const bob = Math.sin(t * 9) * 1.4;
        const py = iy - medR - 5.5 + bob;
        ctx.beginPath();
        ctx.moveTo(ix, py + 3.5);
        ctx.lineTo(ix - 4, py - 1);
        ctx.lineTo(ix + 4, py - 1);
        ctx.closePath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#070b1a';
        ctx.stroke();
        ctx.fillStyle = '#fff5be';
        ctx.fill();
      }

      this._ringHitTargets.push({ x: ix, y: iy, r: medR, index: i });
    }

    // Bottom SNES Tooltip Banner on Canvas
    const boxW = 328;
    const boxH = 44;
    const bx = Math.round((CANVAS_W - boxW) / 2);
    const by = CANVAS_H - boxH - 8;

    const bg = ctx.createLinearGradient(bx, by, bx, by + boxH);
    bg.addColorStop(0, 'rgba(28, 62, 148, 0.95)');
    bg.addColorStop(1, 'rgba(10, 24, 68, 0.97)');
    ctx.fillStyle = bg;
    ctx.fillRect(bx, by, boxW, boxH);

    ctx.strokeStyle = '#070b1a';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx - 1, by - 1, boxW + 2, boxH + 2);
    ctx.strokeStyle = '#fff3b8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
    ctx.strokeStyle = 'rgba(184, 122, 34, 0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 2.5, by + 2.5, boxW - 5, boxH - 5);

    if (selectedItem) {
      const unlocked = this._isRingItemUnlocked(catIdx, selectedItem);
      const isEq =
        (catIdx === 0 && player.weapon === selectedItem.id) ||
        (catIdx === 1 && player.spell === selectedItem.id);

      let rightBadge = '';
      let rightColor = '#ffe787';
      if (catIdx === 2) {
        const qty = player.items?.[selectedItem.id] || 0;
        rightBadge = `OWNED: x${qty}`;
        rightColor = qty > 0 ? '#8ff7ad' : '#ff8a8a';
      } else if (!unlocked) {
        rightBadge = 'LOCKED';
        rightColor = '#ff8a8a';
      } else if (isEq) {
        rightBadge = 'EQUIPPED';
        rightColor = '#70f7ff';
      } else if (selectedItem.mpCost) {
        rightBadge = `${selectedItem.mpCost} MP`;
        rightColor = '#7ce2ff';
      } else {
        rightBadge = 'READY';
        rightColor = '#8ff7ad';
      }

      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff3b8';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(selectedItem.name.toUpperCase(), bx + 10, by + 6);

      ctx.textAlign = 'right';
      ctx.fillStyle = rightColor;
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(rightBadge, bx + boxW - 10, by + 7);

      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked || catIdx === 2 ? '#edf4ff' : '#f7b2a6';
      ctx.font = '7px monospace';
      const desc = unlocked || catIdx === 2 ? selectedItem.desc : selectedItem.lockedHint;
      ctx.fillText(desc.slice(0, 62), bx + 10, by + 19);

      ctx.fillStyle = '#9fc2f5';
      ctx.font = '6.5px monospace';
      ctx.fillText('Tap/Click Icon to Equip · ←→ Rotate · ↑↓ Ring · Q/Esc Close', bx + 10, by + 31);
    }

    ctx.restore();
  }

  // ---- Area Name Banner ----

  _drawAreaBanner(ctx) {
    const b = this.game.banner;
    const alpha = clamp(b.timer < 0.5 ? b.timer * 2 : 1, 0, 1);
    const w = 220;
    const h = b.sub ? 30 : 20;
    const x = Math.round((CANVAS_W - w) / 2);
    const y = 34;

    ctx.save();
    ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, 'rgba(12, 29, 77, 0)');
    grad.addColorStop(0.18, 'rgba(20, 48, 122, 0.92)');
    grad.addColorStop(0.82, 'rgba(20, 48, 122, 0.92)');
    grad.addColorStop(1, 'rgba(12, 29, 77, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Tapered gold filigree lines
    const lineGrad = ctx.createLinearGradient(x, y, x + w, y);
    lineGrad.addColorStop(0, 'rgba(255, 243, 184, 0)');
    lineGrad.addColorStop(0.2, '#fff3b8');
    lineGrad.addColorStop(0.8, '#fff3b8');
    lineGrad.addColorStop(1, 'rgba(255, 243, 184, 0)');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(x, y, w, 1.5);
    ctx.fillRect(x, y + h - 1.5, w, 1.5);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#070b1a';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(String(b.text).toUpperCase(), CANVAS_W / 2 + 1, y + (b.sub ? 11 : 11));
    ctx.fillStyle = '#fff3b8';
    ctx.fillText(String(b.text).toUpperCase(), CANVAS_W / 2, y + (b.sub ? 10 : 10));

    if (b.sub) {
      ctx.fillStyle = '#9be8ff';
      ctx.font = '6.5px monospace';
      ctx.fillText(String(b.sub), CANVAS_W / 2, y + 22);
    }

    ctx.restore();
  }

  // ---- Floating Toasts ----

  _drawToasts(ctx) {
    const toasts = this.game.toasts;
    const maxVisible = Math.min(4, toasts.length);
    const startIdx = toasts.length - maxVisible;
    const baseY = this.game.banner && this.game.banner.timer > 0 ? 68 : 36;

    ctx.save();
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < maxVisible; i++) {
      const toast = toasts[startIdx + i];
      if (!toast || !toast.text) continue;
      const alpha = clamp((toast.timer ?? 1) < 0.45 ? (toast.timer ?? 1) / 0.45 : 1, 0, 1);
      const text = String(toast.text).slice(0, 48);
      const tw = Math.min(270, ctx.measureText(text).width + 20);
      const tx = Math.round((CANVAS_W - tw) / 2);
      const ty = baseY + i * 16;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(11, 25, 69, 0.9)';
      ctx.fillRect(tx, ty, tw, 13);
      ctx.strokeStyle = toast.color || '#f3c654';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, 12);

      ctx.fillStyle = '#070b1a';
      ctx.fillText(text, CANVAS_W / 2 + 1, ty + 7.5);
      ctx.fillStyle = toast.color || '#fff3b8';
      ctx.fillText(text, CANVAS_W / 2, ty + 6.5);
    }

    ctx.restore();
  }
}
