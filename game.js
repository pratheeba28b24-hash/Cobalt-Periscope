/* ==========================================================================
   COBALT PERISCOPE — 4-Level Rhythm-Puzzle Engine, Audio & Canvas Renderer
   ========================================================================== */
(() => {
  'use strict';

  const LOGICAL_W = 1000;
  const LOGICAL_H = 560;

  const DIR_NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const DIR_DEGREES = [0, 45, 90, 135, 180, 225, 270, 315];

  const BPM = 96;
  const BEAT_INTERVAL = 60 / BPM;
  const BEAT_WINDOW = 0.24;

  const STORAGE_UNLOCK_KEY = 'cobalt_periscope_unlocked_level';
  const STORAGE_BEST_PREFIX = 'cobalt_periscope_best_lvl_';

  // ========================================================================
  // 1. PROCEDURAL WEB AUDIO ENGINE
  // ========================================================================
  class CobaltAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    init() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return !this.muted;
    }

    _playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.14, gain = 0.11, delay = 0 }) {
      if (this.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const amp = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }
        amp.gain.setValueAtTime(0.0001, now);
        amp.gain.linearRampToValueAtTime(gain, now + 0.012);
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(amp);
        amp.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {
        // Ignore audio scheduling issues in restricted browsers
      }
    }

    playBeatPulse(beatNum, levelId) {
      if (this.muted || !this.ctx) return;
      const root = levelId >= 3 ? 65.41 : 55.0;
      const accent = beatNum % 4 === 0;
      this._playTone({
        freq: accent ? root * 1.5 : root,
        endFreq: root * 0.75,
        type: 'triangle',
        duration: accent ? 0.2 : 0.13,
        gain: accent ? 0.055 : 0.035
      });
      if (beatNum % 2 === 1) {
        this._playTone({
          freq: levelId >= 3 ? 523.25 : 440,
          type: 'sine',
          duration: 0.06,
          gain: 0.016
        });
      }
    }

    playRotate(onBeat) {
      this.init();
      this._playTone({
        freq: onBeat ? 540 : 390,
        endFreq: onBeat ? 680 : 450,
        type: 'sine',
        duration: 0.09,
        gain: 0.085
      });
    }

    playSelect() {
      this.init();
      this._playTone({ freq: 620, endFreq: 740, type: 'triangle', duration: 0.06, gain: 0.055 });
    }

    playExactMatch(onBeat) {
      this.init();
      const notes = onBeat ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
      notes.forEach((f, idx) => {
        this._playTone({ freq: f, type: 'triangle', duration: 0.18, gain: 0.09, delay: idx * 0.05 });
      });
    }

    playError() {
      this.init();
      this._playTone({ freq: 185, endFreq: 115, type: 'sawtooth', duration: 0.2, gain: 0.08 });
    }

    playCorridorActive() {
      this.init();
      [392, 493.88, 587.33, 783.99].forEach((f, i) => {
        this._playTone({ freq: f, type: 'sine', duration: 0.24, gain: 0.095, delay: i * 0.06 });
      });
    }

    playTremorWarning() {
      this.init();
      this._playTone({ freq: 310, endFreq: 470, type: 'sawtooth', duration: 0.13, gain: 0.055 });
    }

    playTremorHit() {
      this.init();
      this._playTone({ freq: 95, endFreq: 38, type: 'sawtooth', duration: 0.45, gain: 0.15 });
      this._playTone({ freq: 145, endFreq: 55, type: 'square', duration: 0.35, gain: 0.075, delay: 0.04 });
    }

    playVictory() {
      this.init();
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._playTone({ freq: f, type: 'triangle', duration: 0.28, gain: 0.1, delay: i * 0.08 });
      });
    }

    playGameOver() {
      this.init();
      [311.13, 277.18, 220, 146.83].forEach((f, i) => {
        this._playTone({ freq: f, type: 'sawtooth', duration: 0.24, gain: 0.085, delay: i * 0.1 });
      });
    }
  }

  // ========================================================================
  // 2. FOUR LEVEL CONFIGURATIONS
  // ========================================================================
  const LEVEL_CONFIGS = {
    // LEVEL 1 – Periscope Training (Easy)
    1: {
      id: 1,
      hudLabel: 'LVL 1 · EASY',
      title: 'Periscope Training',
      budget: 12,
      refundAmount: 1,
      hasTremors: false,
      sequentialTargets: false,
      emitter: { x: 115, y: 175, dir: 2 },
      startDock: { x: 140, y: 395 },
      exitGate: { x: 870, y: 395 },
      prisms: [
        { id: 'P1', label: 'P1', x: 330, y: 175, initDir: 2, acceptableTargets: [4] },
        { id: 'P2', label: 'P2', x: 330, y: 395, initDir: 4, acceptableTargets: [2] }
      ],
      targets: [
        {
          id: 'T1',
          label: 'T1',
          order: 1,
          x: 820,
          y: 395,
          radius: 26,
          moving: false
        }
      ],
      obstacles: [
        { x: 520, y: 145, r: 34 },
        { x: 710, y: 185, r: 32 },
        { x: 185, y: 285, r: 28 }
      ],
      sentries: [
        { id: 'S1', x1: 600, y1: 215, x2: 600, y2: 475, speed: 82, phase: 0.1, radius: 22 }
      ],
      crystals: [
        { x: 75, y: 95, scale: 1.0, hue: 195 },
        { x: 925, y: 110, scale: 1.15, hue: 205 },
        { x: 110, y: 495, scale: 0.9, hue: 190 },
        { x: 915, y: 495, scale: 1.05, hue: 200 }
      ],
      magneticOres: [],
      corridorPoints: [
        { x: 140, y: 395 },
        { x: 330, y: 395 },
        { x: 870, y: 395 }
      ]
    },

    // LEVEL 2 – Sentry Corridor (Easy to Medium, 3 nodes, 2 sentries, moving light target)
    2: {
      id: 2,
      hudLabel: 'LVL 2 · EASY–MED',
      title: 'Sentry Corridor',
      budget: 13,
      refundAmount: 1,
      hasTremors: false,
      sequentialTargets: false,
      emitter: { x: 105, y: 160, dir: 2 },
      startDock: { x: 120, y: 320 },
      exitGate: { x: 875, y: 160 },
      prisms: [
        { id: 'P1', label: 'P1', x: 260, y: 160, initDir: 1, acceptableTargets: [3] }, // SE -> P2(420,320)
        { id: 'P2', label: 'P2', x: 420, y: 320, initDir: 3, acceptableTargets: [1] }, // NE -> P3(580,160)
        { id: 'P3', label: 'P3', x: 580, y: 160, initDir: 0, acceptableTargets: [2] }  // E -> T1(815,160)
      ],
      targets: [
        {
          id: 'T1',
          label: 'T1',
          order: 1,
          x: 815,
          y: 160,
          radius: 26,
          moving: true,
          x1: 815,
          y1: 105,
          x2: 815,
          y2: 245,
          speed: 58,
          phase: 0.35,
          lockX: 815,
          lockY: 160
        }
      ],
      obstacles: [
        { x: 420, y: 125, r: 30 },
        { x: 240, y: 420, r: 34 },
        { x: 580, y: 360, r: 32 }
      ],
      sentries: [
        { id: 'S1', x1: 340, y1: 140, x2: 340, y2: 410, speed: 102, phase: 0.1, radius: 21 },
        { id: 'S2', x1: 700, y1: 95, x2: 700, y2: 295, speed: 108, phase: 0.65, radius: 21 }
      ],
      crystals: [
        { x: 75, y: 80, scale: 1.05, hue: 195 },
        { x: 930, y: 85, scale: 1.0, hue: 205 },
        { x: 80, y: 480, scale: 0.95, hue: 190 },
        { x: 925, y: 475, scale: 1.1, hue: 200 }
      ],
      magneticOres: [],
      corridorPoints: [
        { x: 120, y: 320 },
        { x: 420, y: 320 },
        { x: 580, y: 160 },
        { x: 875, y: 160 }
      ]
    },

    // LEVEL 3 – Magnetic Tremor Challenge (Medium, 4 nodes, tremors at regular intervals, 2 sentries)
    3: {
      id: 3,
      hudLabel: 'LVL 3 · MEDIUM',
      title: 'Magnetic Tremor Challenge',
      budget: 14,
      refundAmount: 1,
      hasTremors: true,
      tremorFirstDelay: 8.0,
      tremorInterval: 12.5,
      tremorWarningTime: 3.2,
      tremorTargetsCount: 1,
      sequentialTargets: false,
      emitter: { x: 100, y: 280, dir: 2 },
      startDock: { x: 115, y: 280 },
      exitGate: { x: 880, y: 280 },
      prisms: [
        { id: 'P1', label: 'P1', x: 240, y: 280, initDir: 6, acceptableTargets: [1] }, // NE -> P2(370,150)
        { id: 'P2', label: 'P2', x: 370, y: 150, initDir: 4, acceptableTargets: [2] }, // E -> P3(550,150)
        { id: 'P3', label: 'P3', x: 550, y: 150, initDir: 1, acceptableTargets: [3] }, // SE -> P4(680,280)
        { id: 'P4', label: 'P4', x: 680, y: 280, initDir: 4, acceptableTargets: [2] }  // E -> T1(835,280)
      ],
      targets: [
        {
          id: 'T1',
          label: 'T1',
          order: 1,
          x: 835,
          y: 280,
          radius: 26,
          moving: false
        }
      ],
      obstacles: [
        { x: 460, y: 300, r: 36 },
        { x: 215, y: 125, r: 28 },
        { x: 695, y: 125, r: 28 }
      ],
      sentries: [
        { id: 'S1', x1: 305, y1: 115, x2: 305, y2: 365, speed: 122, phase: 0.2, radius: 21 },
        { id: 'S2', x1: 760, y1: 145, x2: 760, y2: 415, speed: 130, phase: 0.7, radius: 21 }
      ],
      crystals: [
        { x: 70, y: 80, scale: 1.05, hue: 205 },
        { x: 930, y: 90, scale: 1.0, hue: 195 },
        { x: 75, y: 480, scale: 0.95, hue: 200 },
        { x: 925, y: 480, scale: 1.1, hue: 210 }
      ],
      magneticOres: [
        { x: 265, y: 65 },
        { x: 560, y: 65 },
        { x: 265, y: 495 },
        { x: 560, y: 495 }
      ],
      corridorPoints: [
        { x: 115, y: 280 },
        { x: 240, y: 280 },
        { x: 370, y: 150 },
        { x: 550, y: 150 },
        { x: 680, y: 280 },
        { x: 880, y: 280 }
      ]
    },

    // LEVEL 4 – Deep Mine Finale (Hard, 5 nodes, 3 sentries, frequent tremors, sequential targets T1 -> T2)
    4: {
      id: 4,
      hudLabel: 'LVL 4 · HARD',
      title: 'Deep Mine Finale',
      budget: 15,
      refundAmount: 1,
      hasTremors: true,
      tremorFirstDelay: 10.0,
      tremorInterval: 11.5,
      tremorWarningTime: 2.8,
      tremorTargetsCount: 1,
      sequentialTargets: true,
      emitter: { x: 95, y: 280, dir: 2 },
      startDock: { x: 110, y: 280 },
      exitGate: { x: 885, y: 280 },
      prisms: [
        { id: 'P1', label: 'P1', x: 220, y: 280, initDir: 6, acceptableTargets: [1, 3] }, // NE->P2 (for T1), SE->P4 (for T2)
        { id: 'P2', label: 'P2', x: 340, y: 160, initDir: 0, acceptableTargets: [2] },    // E->P3
        { id: 'P3', label: 'P3', x: 540, y: 160, initDir: 4, acceptableTargets: [2] },    // E->T1(725,160)
        { id: 'P4', label: 'P4', x: 340, y: 400, initDir: 4, acceptableTargets: [2] },    // E->P5
        { id: 'P5', label: 'P5', x: 540, y: 400, initDir: 3, acceptableTargets: [1] }     // NE->T2(660,280)
      ],
      targets: [
        {
          id: 'T1',
          label: 'T1 (#1)',
          order: 1,
          x: 725,
          y: 160,
          radius: 25,
          moving: false
        },
        {
          id: 'T2',
          label: 'T2 (#2)',
          order: 2,
          x: 660,
          y: 280,
          radius: 25,
          moving: false
        }
      ],
      obstacles: [
        { x: 440, y: 280, r: 34 },
        { x: 155, y: 125, r: 26 },
        { x: 155, y: 435, r: 26 },
        { x: 815, y: 125, r: 28 },
        { x: 815, y: 435, r: 28 }
      ],
      sentries: [
        { id: 'S1', x1: 280, y1: 130, x2: 280, y2: 425, speed: 118, phase: 0.0, radius: 20 },
        { id: 'S2', x1: 375, y1: 340, x2: 635, y2: 340, speed: 104, phase: 0.0, radius: 20 },
        { id: 'S3', x1: 775, y1: 145, x2: 775, y2: 415, speed: 108, phase: 0.1, radius: 20 }
      ],
      crystals: [
        { x: 65, y: 75, scale: 1.1, hue: 205 },
        { x: 935, y: 80, scale: 1.05, hue: 195 },
        { x: 70, y: 485, scale: 1.0, hue: 200 },
        { x: 930, y: 485, scale: 1.15, hue: 210 }
      ],
      magneticOres: [
        { x: 245, y: 60 },
        { x: 490, y: 60 },
        { x: 245, y: 500 },
        { x: 490, y: 500 },
        { x: 695, y: 495 }
      ],
      corridorPoints: [
        { x: 110, y: 280 },
        { x: 220, y: 280 },
        { x: 340, y: 400 },
        { x: 540, y: 400 },
        { x: 660, y: 280 },
        { x: 885, y: 280 }
      ]
    }
  };

  // ========================================================================
  // 3. GEOMETRY HELPERS
  // ========================================================================
  function dirToRad(dir) {
    return ((dir * 45) - 90) * (Math.PI / 180);
  }

  function shortestAngleDiff(current, target) {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function rayCircleIntersect(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = (fx * fx + fy * fy) - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / 2;
    const t2 = (-b + sqrtDisc) / 2;
    if (t1 > 4) return t1;
    if (t2 > 4) return t2;
    return null;
  }

  function rayBoundsDistance(ox, oy, dx, dy) {
    let minT = 1400;
    if (dx > 0.0001) minT = Math.min(minT, (LOGICAL_W - 22 - ox) / dx);
    if (dx < -0.0001) minT = Math.min(minT, (22 - ox) / dx);
    if (dy > 0.0001) minT = Math.min(minT, (LOGICAL_H - 22 - oy) / dy);
    if (dy < -0.0001) minT = Math.min(minT, (22 - oy) / dy);
    return Math.max(10, minT);
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return dist(px, py, x1, y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return dist(px, py, x1 + t * (x2 - x1), y1 + t * (y2 - y1));
  }

  // ========================================================================
  // 4. PROGRESSION & STORAGE
  // ========================================================================
  function getUnlockedLevel() {
    try {
      const val = parseInt(localStorage.getItem(STORAGE_UNLOCK_KEY) || '1', 10);
      return Number.isFinite(val) ? Math.max(1, Math.min(4, val)) : 1;
    } catch (_) {
      return 1;
    }
  }

  function unlockNextLevel(completedLevel) {
    const next = Math.min(4, completedLevel + 1);
    const current = getUnlockedLevel();
    if (next > current) {
      try {
        localStorage.setItem(STORAGE_UNLOCK_KEY, String(next));
      } catch (_) {}
    }
  }

  function saveBestScore(lvl, score) {
    try {
      const key = `${STORAGE_BEST_PREFIX}${lvl}`;
      const prev = parseInt(localStorage.getItem(key) || '0', 10);
      if (score > prev) {
        localStorage.setItem(key, String(score));
      }
    } catch (_) {}
  }

  function refreshLevelSelectUI() {
    const unlocked = getUnlockedLevel();
    for (let lvl = 1; lvl <= 4; lvl++) {
      const card = document.querySelector(`.level-card[data-level="${lvl}"]`);
      const lockLabel = document.getElementById(`lock-status-${lvl}`);
      const btn = document.getElementById(`btn-start-lvl-${lvl}`);
      const bestEl = document.getElementById(`best-lvl-${lvl}`);

      const isUnlocked = lvl <= unlocked;
      if (card) card.classList.toggle('is-locked', !isUnlocked);
      if (lockLabel) lockLabel.textContent = isUnlocked ? 'UNLOCKED' : 'LOCKED';
      if (btn) {
        btn.disabled = !isUnlocked;
        btn.textContent = isUnlocked ? `PLAY LEVEL ${lvl}` : 'LOCKED';
      }

      if (bestEl) {
        try {
          const best = localStorage.getItem(`${STORAGE_BEST_PREFIX}${lvl}`);
          bestEl.textContent = best ? `Best Score: ${best}` : 'Best Score: —';
        } catch (_) {
          bestEl.textContent = 'Best Score: —';
        }
      }
    }
  }

  // ========================================================================
  // 5. DOM REFERENCES & GAME STATE
  // ========================================================================
  const audio = new CobaltAudio();
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const screens = {
    menu: document.getElementById('screen-menu'),
    levels: document.getElementById('screen-levels'),
    instructions: document.getElementById('screen-instructions'),
    game: document.getElementById('screen-game')
  };

  const overlays = {
    pause: document.getElementById('overlay-pause'),
    victory: document.getElementById('overlay-victory'),
    finalVictory: document.getElementById('overlay-final-victory'),
    gameover: document.getElementById('overlay-gameover')
  };

  const hud = {
    level: document.getElementById('hud-level'),
    progressBar: document.getElementById('hud-progress-bar'),
    progressText: document.getElementById('hud-progress-text'),
    budget: document.getElementById('hud-budget'),
    chipBudget: document.getElementById('chip-budget'),
    refunded: document.getElementById('hud-refunded'),
    prism: document.getElementById('hud-prism'),
    direction: document.getElementById('hud-direction'),
    alignment: document.getElementById('hud-alignment'),
    sentry: document.getElementById('hud-sentry'),
    chipSentry: document.getElementById('chip-sentry'),
    tremor: document.getElementById('hud-tremor'),
    chipTremor: document.getElementById('chip-tremor'),
    score: document.getElementById('hud-score'),
    guideBanner: document.getElementById('guide-banner'),
    guideText: document.getElementById('guide-text'),
    rhythmDot: document.getElementById('rhythm-dot'),
    rhythmFeedback: document.getElementById('rhythm-feedback'),
    confirmBtn: document.getElementById('ctrl-confirm')
  };

  let state = null;
  let lastTimestamp = 0;

  const ambientDust = Array.from({ length: 42 }, () => ({
    x: Math.random() * LOGICAL_W,
    y: Math.random() * LOGICAL_H,
    r: 1 + Math.random() * 2.2,
    vy: -(8 + Math.random() * 14),
    vx: (Math.random() - 0.5) * 10,
    alpha: 0.2 + Math.random() * 0.45
  }));

  function showScreen(name) {
    Object.values(screens).forEach((s) => s.classList.remove('active'));
    screens[name].classList.add('active');
    hideAllOverlays();
    if (name === 'game') {
      resizeCanvas();
    } else if (name === 'levels') {
      refreshLevelSelectUI();
    }
  }

  function hideAllOverlays() {
    Object.values(overlays).forEach((o) => o.classList.add('hidden'));
  }

  function createGameState(levelId) {
    const cfg = LEVEL_CONFIGS[levelId];
    const prisms = cfg.prisms.map((p) => ({
      ...p,
      dir: p.initDir,
      visualAngle: dirToRad(p.initDir),
      powered: false,
      locked: false,
      refundAvailable: true,
      beamEnd: null,
      shakeTimer: 0,
      tremorTargeted: false
    }));

    const targets = cfg.targets.map((t) => ({
      ...t,
      x: t.moving ? t.x1 : t.x,
      y: t.moving ? t.y1 : t.y,
      tPhase: t.phase || 0,
      dirSign: 1,
      hitByBeam: false,
      activated: false
    }));

    const sentries = cfg.sentries.map((s) => ({
      ...s,
      x: s.x1,
      y: s.y1,
      t: s.phase,
      dirSign: 1,
      scanAngle: 0
    }));

    return {
      levelId,
      cfg,
      status: 'playing', // playing | paused | victory | gameover
      time: 0,
      beatTime: 0,
      beatCount: 0,
      beatFlash: 0,
      budget: cfg.budget,
      movesUsed: 0,
      movesRefunded: 0,
      score: 0,
      rhythmCombo: 0,
      selectedIndex: 0,
      prisms,
      targets,
      sentries,
      emitterBeamEnd: null,
      activeChain: [],
      corridorActive: false,
      corridorPoints: cfg.corridorPoints,
      pod: {
        x: cfg.startDock.x,
        y: cfg.startDock.y,
        moving: false,
        waypointIndex: 0,
        speed: 460,
        radius: 15
      },
      tremor: {
        active: cfg.hasTremors,
        state: cfg.hasTremors ? 'cooldown' : 'inactive',
        timer: cfg.hasTremors ? cfg.tremorFirstDelay : 0,
        targetIds: [],
        recoveryCreditsLeft: 8,
        screenShake: 0,
        flashAlpha: 0
      },
      particles: [],
      floatingTexts: [],
      rhythmFeedbackText: 'SYNC',
      rhythmFeedbackTimer: 0,
      sentryAlert: 'CLEAR'
    };
  }

  function startLevel(levelId) {
    if (levelId > getUnlockedLevel()) return;
    audio.init();
    state = createGameState(levelId);
    computeBeamChain();
    showScreen('game');
    updateHUD();
  }

  // ========================================================================
  // 6. RAYCASTING, BEAM REFLECTION & TARGET EVALUATION
  // ========================================================================
  function castRay(ox, oy, dir, ignorePrismId = null) {
    const rad = dirToRad(dir);
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);

    let bestT = rayBoundsDistance(ox, oy, dx, dy);
    let hitType = 'wall';
    let hitId = null;

    // Prism nodes
    for (const p of state.prisms) {
      if (p.id === ignorePrismId) continue;
      const t = rayCircleIntersect(ox, oy, dx, dy, p.x, p.y, 26);
      if (t !== null && t < bestT) {
        bestT = t;
        hitType = 'prism';
        hitId = p.id;
      }
    }

    // Light targets
    for (const tgt of state.targets) {
      const t = rayCircleIntersect(ox, oy, dx, dy, tgt.x, tgt.y, tgt.radius);
      if (t !== null && t < bestT) {
        bestT = t;
        hitType = 'target';
        hitId = tgt.id;
      }
    }

    // Mine obstacles
    for (const obs of state.cfg.obstacles) {
      const ot = rayCircleIntersect(ox, oy, dx, dy, obs.x, obs.y, obs.r);
      if (ot !== null && ot < bestT) {
        bestT = ot;
        hitType = 'obstacle';
        hitId = null;
      }
    }

    return {
      x: ox + dx * bestT,
      y: oy + dy * bestT,
      hitType,
      hitId
    };
  }

  function computeBeamChain() {
    if (!state) return;

    for (const p of state.prisms) {
      p.powered = false;
      p.beamEnd = null;
    }
    for (const t of state.targets) {
      t.hitByBeam = false;
    }
    state.activeChain = [];

    const em = state.cfg.emitter;
    const emHit = castRay(em.x, em.y, em.dir, null);
    state.emitterBeamEnd = emHit;

    let currentId = emHit.hitType === 'prism' ? emHit.hitId : null;
    const visited = new Set();

    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const node = state.prisms.find((p) => p.id === currentId);
      if (!node) break;

      node.powered = true;
      state.activeChain.push(node.id);

      const hit = castRay(node.x, node.y, node.dir, node.id);
      node.beamEnd = hit;

      if (hit.hitType === 'prism') {
        currentId = hit.hitId;
      } else if (hit.hitType === 'target') {
        const tgt = state.targets.find((t) => t.id === hit.hitId);
        if (tgt) tgt.hitByBeam = true;
        currentId = null;
      } else {
        currentId = null;
      }
    }

    // Evaluate Safe Corridor condition:
    // All targets must be activated AND the active beam chain reaching the final target must stay locked!
    const allTargetsActivated = state.targets.every((t) => t.activated);
    const activeNodesLocked =
      state.activeChain.length > 0 &&
      state.activeChain.every((id) => {
        const p = state.prisms.find((n) => n.id === id);
        return p && p.locked;
      });

    // If a tremor disturbed a prism in the final chain after targets were activated,
    // temporarily close corridor until re-locked!
    const lastTarget = state.targets[state.targets.length - 1];
    state.corridorActive = allTargetsActivated && activeNodesLocked && lastTarget.hitByBeam;
  }

  // ========================================================================
  // 7. MOVING TARGETS, RHYTHM & PLAYER ACTIONS
  // ========================================================================
  function updateTargets(dt) {
    for (const tgt of state.targets) {
      if (!tgt.moving || tgt.activated) continue;
      const len = dist(tgt.x1, tgt.y1, tgt.x2, tgt.y2);
      const step = (tgt.speed * dt) / Math.max(1, len);
      tgt.tPhase += step * tgt.dirSign;
      if (tgt.tPhase >= 1) {
        tgt.tPhase = 1;
        tgt.dirSign = -1;
      } else if (tgt.tPhase <= 0) {
        tgt.tPhase = 0;
        tgt.dirSign = 1;
      }
      tgt.x = tgt.x1 + (tgt.x2 - tgt.x1) * tgt.tPhase;
      tgt.y = tgt.y1 + (tgt.y2 - tgt.y1) * tgt.tPhase;
    }
  }

  function getBeatOffset() {
    const phase = (state.beatTime % BEAT_INTERVAL) / BEAT_INTERVAL;
    return Math.min(phase, 1 - phase) * BEAT_INTERVAL;
  }

  function isOnBeat() {
    return getBeatOffset() <= BEAT_WINDOW;
  }

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 110;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 2.5,
        color
      });
    }
  }

  function addFloatingText(x, y, text, color = '#6ff7ff') {
    state.floatingTexts.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
  }

  function selectPrismByIndex(idx) {
    if (!state || state.status !== 'playing') return;
    const len = state.prisms.length;
    state.selectedIndex = ((idx % len) + len) % len;
    audio.playSelect();
    updateHUD();
  }

  // W / Up Arrow = Previous (-1), S / Down Arrow = Next (+1)
  function selectPrevPrism() {
    selectPrismByIndex(state.selectedIndex - 1);
  }

  function selectNextPrism() {
    selectPrismByIndex(state.selectedIndex + 1);
  }

  function rotateSelected(delta) {
    if (!state || state.status !== 'playing') return;
    if (state.pod.moving) {
      addFloatingText(state.pod.x, state.pod.y - 24, 'POD IN TRANSIT!', '#ffd15c');
      return;
    }
    if (state.budget <= 0) {
      triggerGameOver('Move budget reached zero before reaching the exit.');
      return;
    }

    const node = state.prisms[state.selectedIndex];
    const onBeat = isOnBeat();

    node.dir = (node.dir + delta + 8) % 8;
    if (node.locked) {
      node.locked = false;
    }

    state.budget -= 1;
    state.movesUsed += 1;
    audio.playRotate(onBeat);

    if (onBeat) {
      state.score += 25;
      state.rhythmFeedbackText = 'ON BEAT!';
      state.rhythmFeedbackTimer = 0.65;
    }

    computeBeamChain();
    spawnBurst(node.x, node.y, '#34d8ff', 6);
    updateHUD();

    if (state.budget <= 0 && !state.corridorActive) {
      triggerGameOver('Move budget reached zero before activating the safe corridor.');
    }
  }

  function confirmAction() {
    if (!state || state.status !== 'playing') return;

    if (state.corridorActive) {
      if (!state.pod.moving) {
        launchPod();
      }
      return;
    }

    const node = state.prisms[state.selectedIndex];
    const onBeat = isOnBeat();

    // Determine whether this prism's beam hits a valid next node OR a valid target
    const hit = node.beamEnd;
    const isPowered = node.powered;

    let exactAlignment = false;
    let targetHitObj = null;
    let sequenceBlocked = false;

    if (isPowered && hit) {
      if (hit.hitType === 'prism' && node.acceptableTargets.includes(node.dir)) {
        exactAlignment = true;
      } else if (hit.hitType === 'target' && node.acceptableTargets.includes(node.dir)) {
        targetHitObj = state.targets.find((t) => t.id === hit.hitId);
        if (targetHitObj) {
          // Check sequential order in Level 4
          if (state.cfg.sequentialTargets) {
            const nextRequired = state.targets.find((t) => !t.activated);
            if (nextRequired && targetHitObj.id !== nextRequired.id) {
              sequenceBlocked = true;
            } else {
              exactAlignment = true;
            }
          } else {
            exactAlignment = true;
          }
        }
      }
    }

    if (sequenceBlocked) {
      state.budget -= 1;
      state.movesUsed += 1;
      node.shakeTimer = 0.35;
      audio.playError();
      addFloatingText(node.x, node.y - 36, 'ACTIVATE T1 FIRST!', '#ff4d6d');
      updateHUD();
      if (state.budget <= 0) {
        triggerGameOver('Move budget exhausted after out-of-sequence target attempt.');
      }
      return;
    }

    if (exactAlignment) {
      if (node.locked && (!targetHitObj || targetHitObj.activated)) {
        addFloatingText(node.x, node.y - 34, 'ALREADY LOCKED', '#8aa7cc');
        autoAdvanceToNextNode();
        updateHUD();
        return;
      }

      node.locked = true;
      if (targetHitObj) {
        targetHitObj.activated = true;
        if (targetHitObj.moving) {
          targetHitObj.x = targetHitObj.lockX;
          targetHitObj.y = targetHitObj.lockY;
        }
        spawnBurst(targetHitObj.x, targetHitObj.y, '#38f2a4', 22);
      }

      if (onBeat) {
        state.rhythmCombo += 1;
        state.score += 200 + state.rhythmCombo * 30;
        state.rhythmFeedbackText = `SYNC x${state.rhythmCombo}`;
        state.rhythmFeedbackTimer = 0.9;
      } else {
        state.rhythmCombo = 0;
        state.score += 120;
        state.rhythmFeedbackText = 'EXACT!';
        state.rhythmFeedbackTimer = 0.7;
      }

      if (node.refundAvailable) {
        node.refundAvailable = false;
        const refund = state.cfg.refundAmount;
        state.budget += refund;
        state.movesRefunded += refund;
        addFloatingText(
          node.x,
          node.y - 36,
          onBeat ? `ON BEAT! +${refund} MOVE` : `EXACT MATCH! +${refund} MOVE`,
          '#38f2a4'
        );
      } else {
        addFloatingText(node.x, node.y - 36, 'LOCKED', '#6ff7ff');
      }

      audio.playExactMatch(onBeat);
      spawnBurst(node.x, node.y, '#38f2a4', 18);

      const wasCorridor = state.corridorActive;
      computeBeamChain();

      if (state.corridorActive && !wasCorridor) {
        audio.playCorridorActive();
        state.score += 300;
        addFloatingText(
          state.cfg.exitGate.x - 60,
          state.cfg.exitGate.y - 46,
          'SAFE CORRIDOR OPEN!',
          '#38f2a4'
        );
      } else if (state.levelId === 4 && targetHitObj && targetHitObj.id === 'T1') {
        // In Level 4, guide player back to P1 to route lower path to T2
        state.selectedIndex = 0;
        addFloatingText(targetHitObj.x, targetHitObj.y - 36, 'T1 LOCKED! NOW ROUTE TO T2', '#ffd15c');
      } else {
        autoAdvanceToNextNode();
      }
      updateHUD();
    } else {
      // Incorrect alignment consumes a move and gives NO refund
      state.budget -= 1;
      state.movesUsed += 1;
      state.rhythmCombo = 0;
      node.shakeTimer = 0.35;
      audio.playError();

      let msg = 'MISALIGNED (-1 MOVE)';
      if (!isPowered) msg = 'NO BEAM INPUT (-1 MOVE)';
      else if (state.levelId === 2 && node.id === 'P3' && node.dir === 2) {
        msg = 'TIMING MISSED! (-1 MOVE)';
      }

      addFloatingText(node.x, node.y - 36, msg, '#ff4d6d');
      state.rhythmFeedbackText = 'MISS';
      state.rhythmFeedbackTimer = 0.7;
      spawnBurst(node.x, node.y, '#ff4d6d', 10);

      updateHUD();
      if (state.budget <= 0) {
        triggerGameOver('Move budget reached zero due to alignment errors.');
      }
    }
  }

  function autoAdvanceToNextNode() {
    const nextIdx = state.prisms.findIndex((p) => p.powered && !p.locked);
    if (nextIdx !== -1) {
      state.selectedIndex = nextIdx;
    }
  }

  function launchPod() {
    if (!state.corridorActive || state.pod.moving) return;
    state.pod.moving = true;
    state.pod.waypointIndex = 0;
    state.pod.x = state.corridorPoints[0].x;
    state.pod.y = state.corridorPoints[0].y;
    audio.playCorridorActive();
    addFloatingText(state.pod.x + 28, state.pod.y - 28, 'POD DEPLOYED!', '#6ff7ff');
    updateHUD();
  }

  // ========================================================================
  // 8. SENTRIES, MAGNETIC TREMORS & WIN/LOSE
  // ========================================================================
  function updateSentries(dt) {
    let danger = false;
    let near = false;

    for (const s of state.sentries) {
      const length = dist(s.x1, s.y1, s.x2, s.y2);
      const stepT = (s.speed * dt) / Math.max(1, length);
      s.t += stepT * s.dirSign;
      if (s.t >= 1) { s.t = 1; s.dirSign = -1; }
      else if (s.t <= 0) { s.t = 0; s.dirSign = 1; }
      s.x = s.x1 + (s.x2 - s.x1) * s.t;
      s.y = s.y1 + (s.y2 - s.y1) * s.t;
      s.scanAngle += dt * 3.4;

      const pts = state.corridorPoints;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = pointToSegmentDist(s.x, s.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (d < s.radius + 48) danger = true;
        else if (d < s.radius + 95) near = true;
      }

      if (state.pod.moving) {
        const hitDist = dist(state.pod.x, state.pod.y, s.x, s.y);
        if (hitDist < state.pod.radius + s.radius + 2) {
          spawnBurst(state.pod.x, state.pod.y, '#ff4d6d', 28);
          triggerGameOver('Detected and intercepted by a patrolling mine sentry!');
          return;
        }
      }
    }

    state.sentryAlert = danger ? 'DANGER!' : near ? 'PATROL NEAR' : 'CLEAR';
  }

  function updateTremors(dt) {
    const tr = state.tremor;
    if (!tr.active) return;

    if (tr.screenShake > 0) tr.screenShake = Math.max(0, tr.screenShake - dt * 2.2);
    if (tr.flashAlpha > 0) tr.flashAlpha = Math.max(0, tr.flashAlpha - dt * 1.4);

    if (state.pod.moving) return;

    tr.timer -= dt;

    if (tr.state === 'cooldown' && tr.timer <= 0) {
      tr.state = 'warning';
      tr.timer = state.cfg.tremorWarningTime;
      const candidates = state.prisms.filter((p) => p.locked || p.powered);
      const pool = candidates.length > 0 ? candidates : state.prisms;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      tr.targetIds = [chosen.id];
      chosen.tremorTargeted = true;
      audio.playTremorWarning();
      addFloatingText(chosen.x, chosen.y - 42, '⚡ TREMOR WARNING!', '#df5cff');
    } else if (tr.state === 'warning') {
      if (Math.floor((tr.timer + dt) * 2) !== Math.floor(tr.timer * 2)) {
        audio.playTremorWarning();
      }
      if (tr.timer <= 0) {
        executeTremorHit();
      }
    } else if (tr.state === 'hit' && tr.timer <= 0) {
      tr.state = 'cooldown';
      tr.timer = state.cfg.tremorInterval;
    }
  }

  function executeTremorHit() {
    const tr = state.tremor;
    tr.state = 'hit';
    tr.timer = 1.5;
    tr.screenShake = 1.0;
    tr.flashAlpha = 0.55;
    audio.playTremorHit();

    for (const id of tr.targetIds) {
      const node = state.prisms.find((p) => p.id === id);
      if (!node) continue;
      node.tremorTargeted = false;
      const shift = Math.random() < 0.5 ? 1 : -1;
      node.dir = (node.dir + shift + 8) % 8;
      node.locked = false;
      node.shakeTimer = 0.55;

      if (tr.recoveryCreditsLeft > 0) {
        node.refundAvailable = true;
        tr.recoveryCreditsLeft -= 1;
      }

      spawnBurst(node.x, node.y, '#df5cff', 20);
      addFloatingText(node.x, node.y - 38, '⚡ TREMOR SHIFT!', '#df5cff');
    }

    tr.targetIds = [];
    computeBeamChain();
    updateHUD();
  }

  function updatePodMovement(dt) {
    const pod = state.pod;
    if (!pod.moving || state.corridorPoints.length < 2) return;

    const nextIdx = pod.waypointIndex + 1;
    if (nextIdx >= state.corridorPoints.length) {
      pod.moving = false;
      triggerVictory();
      return;
    }

    const target = state.corridorPoints[nextIdx];
    const dx = target.x - pod.x;
    const dy = target.y - pod.y;
    const d = Math.hypot(dx, dy);
    const step = pod.speed * dt;

    if (d <= step) {
      pod.x = target.x;
      pod.y = target.y;
      pod.waypointIndex = nextIdx;
      if (nextIdx >= state.corridorPoints.length - 1) {
        pod.moving = false;
        triggerVictory();
      }
    } else {
      pod.x += (dx / d) * step;
      pod.y += (dy / d) * step;
    }
  }

  function triggerVictory() {
    state.status = 'victory';
    audio.playVictory();

    const finalScore = state.score + 500 + state.budget * 100;
    state.score = finalScore;
    saveBestScore(state.levelId, finalScore);

    if (state.levelId < 4) {
      unlockNextLevel(state.levelId);
      document.getElementById('victory-title').textContent = `LEVEL ${state.levelId} COMPLETE!`;
      document.getElementById('victory-message').textContent =
        `${state.cfg.title} cleared! Sector ${state.levelId + 1} is now unlocked.`;
      document.getElementById('vic-score').textContent = String(finalScore);
      document.getElementById('vic-left').textContent = String(state.budget);
      document.getElementById('vic-refunded').textContent = String(state.movesRefunded);
      overlays.victory.classList.remove('hidden');
    } else {
      document.getElementById('fvic-score').textContent = String(finalScore);
      document.getElementById('fvic-used').textContent = String(state.movesUsed);
      document.getElementById('fvic-refunded').textContent = String(state.movesRefunded);
      overlays.finalVictory.classList.remove('hidden');
    }

    updateHUD();
  }

  function triggerGameOver(reason) {
    if (state.status !== 'playing') return;
    state.status = 'gameover';
    audio.playGameOver();

    document.getElementById('gameover-reason').textContent = reason;
    document.getElementById('go-score').textContent = String(state.score);
    document.getElementById('go-used').textContent = String(state.movesUsed);

    overlays.gameover.classList.remove('hidden');
    updateHUD();
  }

  function togglePause() {
    if (!state) return;
    if (state.status === 'playing') {
      state.status = 'paused';
      overlays.pause.classList.remove('hidden');
    } else if (state.status === 'paused') {
      state.status = 'playing';
      overlays.pause.classList.add('hidden');
    }
  }

  // ========================================================================
  // 9. MAIN UPDATE & HUD SYNC
  // ========================================================================
  function update(dt) {
    for (const p of ambientDust) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -10) { p.y = LOGICAL_H + 10; p.x = Math.random() * LOGICAL_W; }
      if (p.x < -10) p.x = LOGICAL_W + 10;
      if (p.x > LOGICAL_W + 10) p.x = -10;
    }

    if (!state || state.status !== 'playing') return;

    state.time += dt;
    state.beatTime += dt;

    const currentBeat = Math.floor(state.beatTime / BEAT_INTERVAL);
    if (currentBeat !== state.beatCount) {
      state.beatCount = currentBeat;
      state.beatFlash = 1.0;
      audio.playBeatPulse(currentBeat, state.levelId);
    }
    state.beatFlash = Math.max(0, state.beatFlash - dt * 2.6);

    if (state.rhythmFeedbackTimer > 0) {
      state.rhythmFeedbackTimer -= dt;
      if (state.rhythmFeedbackTimer <= 0) state.rhythmFeedbackText = 'SYNC';
    }

    for (const p of state.prisms) {
      const targetRad = dirToRad(p.dir);
      const diff = shortestAngleDiff(p.visualAngle, targetRad);
      p.visualAngle += diff * Math.min(1, dt * 16);
      if (p.shakeTimer > 0) p.shakeTimer = Math.max(0, p.shakeTimer - dt);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    updateTargets(dt);
    computeBeamChain();
    updateTremors(dt);
    updateSentries(dt);
    updatePodMovement(dt);
    updateHUD();
  }

  function updateHUD() {
    if (!state) return;

    const selected = state.prisms[state.selectedIndex];
    const activatedTargets = state.targets.filter((t) => t.activated).length;
    const totalTargets = state.targets.length;

    const pct = state.status === 'victory'
      ? 100
      : state.pod.moving
      ? 95
      : state.corridorActive
      ? 85
      : Math.round(
          ((state.prisms.filter((p) => p.locked).length + activatedTargets) /
            (state.prisms.length + totalTargets)) *
            80
        );

    hud.level.textContent = state.cfg.hudLabel;
    hud.progressBar.style.width = `${pct}%`;
    hud.progressText.textContent = `${pct}%`;

    hud.budget.textContent = String(state.budget);
    hud.chipBudget.classList.remove('chip-danger', 'chip-warning');
    hud.budget.classList.remove('accent-cyan', 'accent-amber', 'accent-red');
    if (state.budget <= 2) {
      hud.chipBudget.classList.add('chip-danger');
      hud.budget.classList.add('accent-red');
    } else if (state.budget <= 4) {
      hud.chipBudget.classList.add('chip-warning');
      hud.budget.classList.add('accent-amber');
    } else {
      hud.budget.classList.add('accent-cyan');
    }

    hud.refunded.textContent = String(state.movesRefunded);
    hud.prism.textContent = `${selected.label} / ${state.prisms.length}`;
    hud.direction.textContent = `${DIR_NAMES[selected.dir]} (${DIR_DEGREES[selected.dir]}°)`;
    hud.alignment.textContent = state.corridorActive
      ? 'CORRIDOR OPEN'
      : `${activatedTargets} / ${totalTargets} TARGETS`;
    hud.alignment.classList.toggle('accent-green', state.corridorActive);

    hud.sentry.textContent = state.sentryAlert;
    hud.chipSentry.classList.remove('chip-danger', 'chip-warning');
    hud.sentry.classList.remove('accent-green', 'accent-amber', 'accent-red');
    if (state.sentryAlert === 'DANGER!') {
      hud.chipSentry.classList.add('chip-danger');
      hud.sentry.classList.add('accent-red');
    } else if (state.sentryAlert === 'PATROL NEAR') {
      hud.chipSentry.classList.add('chip-warning');
      hud.sentry.classList.add('accent-amber');
    } else {
      hud.sentry.classList.add('accent-green');
    }

    hud.chipTremor.classList.remove('chip-danger', 'chip-warning');
    hud.tremor.classList.remove('accent-magenta', 'accent-amber', 'accent-cyan');
    if (!state.tremor.active) {
      hud.tremor.textContent = 'INACTIVE';
    } else if (state.tremor.state === 'warning') {
      hud.tremor.textContent = `WARN ${state.tremor.timer.toFixed(1)}s`;
      hud.chipTremor.classList.add('chip-danger');
      hud.tremor.classList.add('accent-magenta');
    } else if (state.tremor.state === 'hit') {
      hud.tremor.textContent = 'TREMOR HIT!';
      hud.chipTremor.classList.add('chip-danger');
      hud.tremor.classList.add('accent-magenta');
    } else {
      hud.tremor.textContent = `STABLE (${Math.ceil(state.tremor.timer)}s)`;
      hud.tremor.classList.add('accent-cyan');
    }

    hud.score.textContent = String(state.score);

    const phase = (state.beatTime % BEAT_INTERVAL) / BEAT_INTERVAL;
    const tri = phase < 0.5 ? 0.5 + phase : phase - 0.5;
    hud.rhythmDot.style.left = `${tri * 100}%`;
    hud.rhythmFeedback.textContent = state.rhythmFeedbackText;

    if (state.corridorActive) {
      hud.confirmBtn.textContent = state.pod.moving ? 'POD CROSSING...' : '▶ CROSS CORRIDOR [SPACE]';
      hud.confirmBtn.classList.add('corridor-ready');
    } else {
      hud.confirmBtn.textContent = '✓ CONFIRM ALIGNMENT [SPACE]';
      hud.confirmBtn.classList.remove('corridor-ready');
    }

    updateGuideBanner();
  }

  function updateGuideBanner() {
    if (!state) return;
    hud.guideBanner.classList.remove('hidden');

    if (state.pod.moving) {
      hud.guideText.textContent = 'Scout Pod crossing the Safe Corridor to the Exit Door...';
      return;
    }
    if (state.corridorActive) {
      hud.guideText.textContent =
        state.sentryAlert === 'DANGER!'
          ? 'Sentry blocking corridor! Wait until CLEAR, then press SPACE or click EXIT.'
          : 'Safe Corridor CLEAR! Press SPACE or click the Exit Door to escape!';
      return;
    }

    if (state.levelId === 1) {
      const p1 = state.prisms[0];
      const p2 = state.prisms[1];
      if (!p1.locked) {
        hud.guideText.textContent =
          p1.dir === 4
            ? 'P1 aims at P2! Press SPACE to lock P1 & earn a +1 move refund.'
            : 'Level 1: Press D (or →) twice to aim P1 South (180°) into P2.';
      } else if (!p2.locked) {
        hud.guideText.textContent =
          p2.dir === 2
            ? 'P2 hits Target T1! Press SPACE to unlock the Safe Corridor.'
            : 'Press S (or click P2) and rotate CCW (A / ←) to aim East (90°) at Target T1.';
      }
    } else if (state.levelId === 2) {
      hud.guideText.textContent =
        'Level 2: Chain P1 → P2 → P3, then press SPACE at the exact moment Moving Target T1 crosses the beam!';
    } else if (state.levelId === 3) {
      hud.guideText.textContent =
        state.tremor.state === 'warning'
          ? '⚡ Magnetic Tremor incoming! Prepare to re-align disturbed prisms.'
          : 'Level 3: Chain P1 → P2 → P3 → P4 → T1 and recover quickly from magnetic tremors.';
    } else {
      const t1 = state.targets[0];
      hud.guideText.textContent = !t1.activated
        ? 'Level 4 (Step 1/2): Route P1 → P2 → P3 to activate Target T1 (#1) first!'
        : 'Level 4 (Step 2/2): Switch P1 SE → P4 → P5 to activate Target T2 (#2) & unlock Exit!';
    }
  }

  // ========================================================================
  // 10. CANVAS RENDERING
  // ========================================================================
  function resizeCanvas() {
    const frame = canvas.parentElement;
    if (!frame) return;
    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    if (fw <= 0 || fh <= 0) return;

    const targetRatio = LOGICAL_W / LOGICAL_H;
    let drawW = fw;
    let drawH = fw / targetRatio;
    if (drawH > fh) {
      drawH = fh;
      drawW = fh * targetRatio;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${Math.floor(drawW)}px`;
    canvas.style.height = `${Math.floor(drawH)}px`;
    canvas.width = Math.floor(LOGICAL_W * dpr);
    canvas.height = Math.floor(LOGICAL_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.save();
    if (state && state.tremor.screenShake > 0) {
      const mag = state.tremor.screenShake * 8;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawMineEnvironment();

    if (state) {
      drawSafeCorridors();
      drawSentryTracks();
      drawLaserBeams();
      drawObstacles();
      drawEmitter();
      drawTargets();
      drawExitGate();
      drawPrismNodes();
      drawSentries();
      drawScoutPod();
      drawParticles();
      drawFloatingTexts();
      drawTremorOverlay();
    }

    ctx.restore();
  }

  function drawMineEnvironment() {
    const bg = ctx.createRadialGradient(500, 280, 40, 500, 280, 620);
    bg.addColorStop(0, '#0c2347');
    bg.addColorStop(0.55, '#07152e');
    bg.addColorStop(1, '#030916');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.strokeStyle = 'rgba(52, 180, 255, 0.055)';
    ctx.lineWidth = 1;
    for (let x = 40; x < LOGICAL_W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, LOGICAL_H); ctx.stroke();
    }
    for (let y = 40; y < LOGICAL_H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(LOGICAL_W, y); ctx.stroke();
    }

    ctx.strokeStyle = '#193d70';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, LOGICAL_W - 10, LOGICAL_H - 10);

    if (state) {
      for (const c of state.cfg.crystals) drawCrystalCluster(c.x, c.y, c.scale, c.hue);
      for (const ore of state.cfg.magneticOres) drawMagneticOre(ore.x, ore.y);
    }

    for (const p of ambientDust) {
      ctx.fillStyle = `rgba(98, 224, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCrystalCluster(x, y, scale, hue) {
    const pulse = state ? 0.65 + 0.35 * state.beatFlash : 0.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    glow.addColorStop(0, `hsla(${hue}, 100%, 68%, ${0.32 * pulse})`);
    glow.addColorStop(1, `hsla(${hue}, 100%, 50%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();

    for (const sh of [
      { ang: -0.45, w: 9, h: 28 },
      { ang: 0.05, w: 12, h: 36 },
      { ang: 0.55, w: 8, h: 24 }
    ]) {
      ctx.save();
      ctx.rotate(sh.ang);
      ctx.beginPath();
      ctx.moveTo(0, -sh.h);
      ctx.lineTo(sh.w, 0);
      ctx.lineTo(-sh.w, 0);
      ctx.closePath();
      ctx.fillStyle = `hsla(${hue}, 95%, 56%, 0.75)`;
      ctx.fill();
      ctx.strokeStyle = `hsla(${hue}, 100%, 84%, 0.8)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMagneticOre(x, y) {
    const warn = state && state.tremor.state === 'warning';
    const hit = state && state.tremor.state === 'hit';
    const intensity = hit ? 1.0 : warn ? 0.65 + 0.35 * Math.sin(state.time * 14) : 0.35;

    ctx.save();
    ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 48);
    glow.addColorStop(0, `rgba(223, 92, 255, ${0.55 * intensity})`);
    glow.addColorStop(1, 'rgba(223, 92, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -22); ctx.lineTo(18, -5); ctx.lineTo(11, 18);
    ctx.lineTo(-14, 16); ctx.lineTo(-18, -6); ctx.closePath();
    ctx.fillStyle = warn || hit ? '#b833ff' : '#65269c';
    ctx.fill();
    ctx.strokeStyle = '#f2a8ff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawObstacles() {
    for (const obs of state.cfg.obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.beginPath();
      const sides = 7;
      for (let i = 0; i < sides; i++) {
        const ang = (Math.PI * 2 * i) / sides;
        const rad = obs.r * (0.86 + (i % 2) * 0.14);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(-obs.r, -obs.r, obs.r, obs.r);
      g.addColorStop(0, '#223d66');
      g.addColorStop(1, '#0c182d');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#4075b8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSafeCorridors() {
    const pts = state.corridorPoints;
    if (pts.length < 2) return;

    if (!state.corridorActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 130, 210, 0.16)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
      return;
    }

    const pulse = 0.78 + 0.22 * state.beatFlash;
    ctx.save();
    ctx.strokeStyle = `rgba(38, 240, 200, ${0.24 * pulse})`;
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = `rgba(92, 255, 224, ${0.86 * pulse})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -state.time * 48;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.rotate(ang);
      ctx.strokeStyle = '#9effea';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-7, -7); ctx.lineTo(3, 0); ctx.lineTo(-7, 7);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawLaserBeams() {
    if (state.emitterBeamEnd) {
      drawSingleBeam(state.cfg.emitter.x, state.cfg.emitter.y, state.emitterBeamEnd.x, state.emitterBeamEnd.y, true);
    }
    for (const p of state.prisms) {
      if (p.powered && p.beamEnd) {
        drawSingleBeam(p.x, p.y, p.beamEnd.x, p.beamEnd.y, p.locked);
      }
    }
  }

  function drawSingleBeam(x1, y1, x2, y2, isLocked) {
    const pulse = 0.75 + 0.25 * state.beatFlash;
    ctx.save();
    ctx.strokeStyle = isLocked ? `rgba(56, 242, 180, ${0.32 * pulse})` : `rgba(38, 210, 255, ${0.3 * pulse})`;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    ctx.strokeStyle = isLocked ? '#9affdf' : '#7ef9ff';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    const segLen = dist(x1, y1, x2, y2);
    const count = Math.max(1, Math.floor(segLen / 75));
    for (let i = 0; i < count; i++) {
      const t = (state.time * 1.45 + i / count) % 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isLocked ? '#66ffcf' : '#6ff7ff';
    ctx.beginPath();
    ctx.arc(x2, y2, 4.5 + state.beatFlash * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEmitter() {
    const em = state.cfg.emitter;
    ctx.save();
    ctx.translate(em.x, em.y);
    ctx.fillStyle = '#183259';
    ctx.strokeStyle = '#53b7ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-24, -20, 44, 40, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6ff7ff';
    ctx.beginPath();
    ctx.arc(16, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9ac8f5';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMITTER', -2, -26);
    ctx.restore();
  }

  function drawTargets() {
    for (const tgt of state.targets) {
      if (tgt.moving) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 209, 92, 0.32)';
        ctx.lineWidth = 4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(tgt.x1, tgt.y1);
        ctx.lineTo(tgt.x2, tgt.y2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(tgt.x, tgt.y);

      const lit = tgt.activated || tgt.hitByBeam;
      ctx.beginPath();
      ctx.arc(0, 0, tgt.radius, 0, Math.PI * 2);
      ctx.fillStyle = tgt.activated
        ? 'rgba(56, 242, 164, 0.28)'
        : tgt.hitByBeam
        ? 'rgba(255, 209, 92, 0.3)'
        : 'rgba(18, 42, 82, 0.85)';
      ctx.fill();
      ctx.strokeStyle = tgt.activated ? '#38f2a4' : tgt.hitByBeam ? '#ffd15c' : '#4a88cc';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ffffff' : '#2a4d7d';
      ctx.fill();

      ctx.fillStyle = tgt.activated ? '#66ffcf' : '#ffd15c';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tgt.activated ? `${tgt.label} ✓` : tgt.label, 0, -tgt.radius - 7);
      ctx.restore();
    }
  }

  function drawExitGate() {
    const gate = state.cfg.exitGate;
    const active = state.corridorActive;

    ctx.save();
    ctx.translate(gate.x, gate.y);
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
    glow.addColorStop(0, active ? 'rgba(56, 242, 164, 0.55)' : 'rgba(40, 120, 220, 0.2)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = active ? '#134e4a' : '#162947';
    ctx.strokeStyle = active ? '#38f2a4' : '#4a7cb8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-22, -32, 44, 64, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? '#4ef7b4' : '#1f3b66';
    ctx.beginPath();
    ctx.roundRect(-12, -20, 24, 40, 5);
    ctx.fill();

    ctx.fillStyle = active ? '#05261c' : '#9cc2ea';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', 0, 4);
    ctx.fillStyle = active ? '#66ffcf' : '#8aa7cc';
    ctx.fillText(active ? 'OPEN' : 'LOCKED', 0, -39);
    ctx.restore();
  }

  function drawPrismNodes() {
    const selectedNode = state.prisms[state.selectedIndex];

    for (const p of state.prisms) {
      const isSelected = p.id === selectedNode.id;
      const shakeX = p.shakeTimer > 0 ? Math.sin(state.time * 60) * 4 : 0;

      ctx.save();
      ctx.translate(p.x + shakeX, p.y);

      if (isSelected && !state.corridorActive) {
        const beatProg = (state.beatTime % BEAT_INTERVAL) / BEAT_INTERVAL;
        const ringR = 54 - beatProg * 20;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(111, 247, 255, ${0.2 + 0.55 * beatProg})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (p.tremorTargeted) {
        ctx.beginPath();
        ctx.arc(0, 0, 40 + Math.sin(state.time * 16) * 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#df5cff';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(0, 0, 35, 0, Math.PI * 2);
        ctx.strokeStyle = '#6ff7ff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = p.locked ? '#103c42' : '#13284a';
      ctx.fill();
      ctx.strokeStyle = p.locked ? '#38f2a4' : p.powered ? '#34d8ff' : '#3c6296';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      for (let d = 0; d < 8; d++) {
        const tr = dirToRad(d);
        ctx.beginPath();
        ctx.moveTo(Math.cos(tr) * 21, Math.sin(tr) * 21);
        ctx.lineTo(Math.cos(tr) * 25, Math.sin(tr) * 25);
        ctx.strokeStyle = d === p.dir ? '#ffffff' : 'rgba(130, 190, 255, 0.35)';
        ctx.lineWidth = d === p.dir ? 2.2 : 1;
        ctx.stroke();
      }

      ctx.save();
      ctx.rotate(p.visualAngle);
      ctx.fillStyle = '#335d96';
      ctx.fillRect(8, -5, 16, 10);

      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -13);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-10, 13);
      ctx.closePath();

      const cGrad = ctx.createLinearGradient(-12, -12, 14, 12);
      if (p.locked) {
        cGrad.addColorStop(0, '#b5ffea'); cGrad.addColorStop(1, '#12b886');
      } else if (p.powered) {
        cGrad.addColorStop(0, '#c2ffff'); cGrad.addColorStop(1, '#0088ff');
      } else {
        cGrad.addColorStop(0, '#78a5d8'); cGrad.addColorStop(1, '#26436e');
      }
      ctx.fillStyle = cGrad;
      ctx.fill();
      ctx.strokeStyle = '#dffaff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#eef7ff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, 0, -39);

      if (p.locked) {
        ctx.fillStyle = '#38f2a4';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('✓ LOCKED', 0, 42);
      }

      if (isSelected && !state.corridorActive && !state.pod.moving) {
        drawCanvasRotateArrow(-48, 0, '↺');
        drawCanvasRotateArrow(48, 0, '↻');
      }

      ctx.restore();
    }
  }

  function drawCanvasRotateArrow(ox, oy, symbol) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(13, 38, 76, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#34d8ff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#8ef6ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 0, 1);
    ctx.restore();
  }

  function drawSentryTracks() {
    for (const s of state.sentries) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 77, 109, 0.22)';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSentries() {
    for (const s of state.sentries) {
      ctx.save();
      ctx.translate(s.x, s.y);

      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, s.radius + 16);
      aura.addColorStop(0, 'rgba(255, 77, 109, 0.45)');
      aura.addColorStop(1, 'rgba(255, 77, 109, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, s.radius + 16, 0, Math.PI * 2); ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#2d1424';
      ctx.fill();
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.save();
      ctx.rotate(s.scanAngle);
      ctx.strokeStyle = '#ff8fa3';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(s.radius - 3, 0); ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4d6d';
      ctx.fill();

      ctx.fillStyle = '#ffb3c1';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SENTRY', 0, -s.radius - 7);
      ctx.restore();
    }
  }

  function drawScoutPod() {
    const pod = state.pod;
    ctx.save();
    ctx.translate(pod.x, pod.y);

    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    glow.addColorStop(0, 'rgba(111, 247, 255, 0.65)');
    glow.addColorStop(1, 'rgba(0, 149, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();

    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-6, 0); ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fillStyle = '#34d8ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#b8f4ff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POD', 0, 23);
    ctx.restore();
  }

  function drawParticles() {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloatingTexts() {
    for (const ft of state.floatingTexts) {
      const a = Math.max(0, Math.min(1, ft.life / 0.5));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#030a18';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawTremorOverlay() {
    if (state.tremor.flashAlpha > 0) {
      ctx.fillStyle = `rgba(223, 92, 255, ${state.tremor.flashAlpha * 0.24})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
  }

  // ========================================================================
  // 11. INPUT HANDLERS & UI WIRING
  // ========================================================================
  function handleCanvasClick(evt) {
    if (!state || state.status !== 'playing') return;
    audio.init();

    const rect = canvas.getBoundingClientRect();
    const lx = ((evt.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((evt.clientY - rect.top) / rect.height) * LOGICAL_H;

    if (!state.corridorActive && !state.pod.moving) {
      const sel = state.prisms[state.selectedIndex];
      if (dist(lx, ly, sel.x - 48, sel.y) <= 18) { rotateSelected(-1); return; }
      if (dist(lx, ly, sel.x + 48, sel.y) <= 18) { rotateSelected(1); return; }
    }

    for (let i = 0; i < state.prisms.length; i++) {
      const p = state.prisms[i];
      if (dist(lx, ly, p.x, p.y) <= 32) {
        if (state.selectedIndex === i && !state.corridorActive) {
          if (p.powered && p.acceptableTargets.includes(p.dir) && !p.locked) {
            confirmAction();
          }
        } else {
          selectPrismByIndex(i);
        }
        return;
      }
    }

    if (state.corridorActive && !state.pod.moving) {
      const gate = state.cfg.exitGate;
      if (dist(lx, ly, gate.x, gate.y) <= 44 || dist(lx, ly, state.pod.x, state.pod.y) <= 34) {
        launchPod();
      }
    }
  }

  window.addEventListener('keydown', (evt) => {
    if (!state || !screens.game.classList.contains('active')) return;

    const key = evt.key;
    if (key === 'Escape') {
      evt.preventDefault();
      if (state.status === 'playing' || state.status === 'paused') togglePause();
      return;
    }

    if (key === 'r' || key === 'R') {
      evt.preventDefault();
      startLevel(state.levelId);
      return;
    }

    if (state.status !== 'playing') return;

    if (key === 'a' || key === 'A' || key === 'ArrowLeft') {
      evt.preventDefault();
      rotateSelected(-1);
    } else if (key === 'd' || key === 'D' || key === 'ArrowRight') {
      evt.preventDefault();
      rotateSelected(1);
    } else if (key === 'w' || key === 'W' || key === 'ArrowUp') {
      evt.preventDefault();
      selectPrevPrism();
    } else if (key === 's' || key === 'S' || key === 'ArrowDown') {
      evt.preventDefault();
      selectNextPrism();
    } else if (key === ' ') {
      evt.preventDefault();
      confirmAction();
    }
  });

  function bindUI() {
    document.getElementById('btn-play').addEventListener('click', () => startLevel(1));
    document.getElementById('btn-level-select').addEventListener('click', () => showScreen('levels'));
    document.getElementById('btn-instructions').addEventListener('click', () => showScreen('instructions'));
    document.getElementById('btn-levels-back').addEventListener('click', () => showScreen('menu'));
    document.getElementById('btn-instructions-back').addEventListener('click', () => showScreen('menu'));
    document.getElementById('btn-instructions-play').addEventListener('click', () => startLevel(1));

    document.querySelectorAll('.start-level-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = parseInt(btn.getAttribute('data-level'), 10);
        startLevel(lvl);
      });
    });

    document.getElementById('btn-audio').addEventListener('click', (e) => {
      audio.init();
      e.currentTarget.textContent = audio.toggleMute() ? '🔊' : '🔇';
    });
    document.getElementById('btn-restart-hud').addEventListener('click', () => {
      if (state) startLevel(state.levelId);
    });
    document.getElementById('btn-pause-hud').addEventListener('click', togglePause);

    document.getElementById('ctrl-prev').addEventListener('click', selectPrevPrism);
    document.getElementById('ctrl-next').addEventListener('click', selectNextPrism);
    document.getElementById('ctrl-ccw').addEventListener('click', () => rotateSelected(-1));
    document.getElementById('ctrl-cw').addEventListener('click', () => rotateSelected(1));
    document.getElementById('ctrl-confirm').addEventListener('click', confirmAction);

    // Pause Overlay
    document.getElementById('btn-resume').addEventListener('click', togglePause);
    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      if (state) startLevel(state.levelId);
    });
    document.getElementById('btn-pause-levels').addEventListener('click', () => {
      state = null;
      showScreen('levels');
    });
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      state = null;
      showScreen('menu');
    });

    // Level Completion Overlay (Levels 1-3)
    document.getElementById('btn-next-level').addEventListener('click', () => {
      if (state) startLevel(Math.min(4, state.levelId + 1));
    });
    document.getElementById('btn-vic-replay').addEventListener('click', () => {
      if (state) startLevel(state.levelId);
    });
    document.getElementById('btn-vic-menu').addEventListener('click', () => {
      state = null;
      showScreen('menu');
    });

    // Final Victory Overlay (Level 4)
    document.getElementById('btn-fvic-levels').addEventListener('click', () => {
      state = null;
      showScreen('levels');
    });
    document.getElementById('btn-fvic-menu').addEventListener('click', () => {
      state = null;
      showScreen('menu');
    });

    // Game Over Overlay
    document.getElementById('btn-retry').addEventListener('click', () => {
      if (state) startLevel(state.levelId);
    });
    document.getElementById('btn-go-levels').addEventListener('click', () => {
      state = null;
      showScreen('levels');
    });
    document.getElementById('btn-go-menu').addEventListener('click', () => {
      state = null;
      showScreen('menu');
    });

    canvas.addEventListener('click', handleCanvasClick);
    window.addEventListener('resize', resizeCanvas);
  }

  function gameLoop(ts) {
    if (!lastTimestamp) lastTimestamp = ts;
    const dt = Math.min(0.05, (ts - lastTimestamp) / 1000);
    lastTimestamp = ts;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  window.__COBALT_DEBUG__ = {
    getState: () => state
  };

  bindUI();
  refreshLevelSelectUI();
  resizeCanvas();
  requestAnimationFrame(gameLoop);
})();
