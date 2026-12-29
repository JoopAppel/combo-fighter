import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { TRANSLATIONS, WEIGHT_CLASSES, HAIR_STYLES, cmToFeetInches } from './i18n.js';
import { COMBINATIONS } from './combos.js';
import { SoundEngine } from './audio.js';
import { startWavingFlags } from './flags.js';
import { buildDojoEnvironment } from './dojo.js';
import { buildArenaEnvironmentMap } from './textures.js';
import { FighterRig } from './fighter.js';
import { AVATAR_CATALOG } from './avatar.js';
import { computeIdlePose, evaluateStepPoses, VfxManager } from './animations.js';
import {
  loadAnimationManifest,
  resolveClipId,
  loadMocapClip,
  getCachedMocapClip,
  preloadEssentialClips,
  loadPairedCombo,
  getCachedPairedCombo
} from './mocap.js';
import {
  solveGroundContact,
  detectStrikeCollision,
  resolveBodySeparation,
  resolvePhysicalStrikeTarget,
  resolveGloveDepenetration
} from './physics.js';

// =========================================================================
// PALETTES & FIGHTER PRESETS
// =========================================================================
const HAIR_COLORS = ['#191412', '#3d281a', '#7a4b25', '#c99b49', '#a63421', '#d8dde6', '#1c2b3b'];
const SKIN_TONES = ['#f5d0b5', '#e4b38f', '#c98e64', '#9c6340', '#693f26', '#4a2b1a'];
const GLOVE_COLORS = ['#c92a2a', '#2467c4', '#1c1f26', '#e09a26', '#218c54', '#e8ebf2'];
const SHORTS_COLORS = ['#1d222b', '#8c1d1d', '#1c407a', '#2e593e', '#d6d9e0', '#b8761c'];

// Standard height locked to 180cm while calibrating 3D paired combos (ready for future 3x3=9 length variants)
const STANDARD_HEIGHT_CM = 180;

const FIGHTER_PRESETS = {
  balanced: { avatarId: 'muaythai_m', gender: 'male', heightCm: STANDARD_HEIGHT_CM, weightClass: 'welterweight', hairStyle: 'short', hairColor: '#241811', skinTone: '#e4b38f', shortsColor: '#8c1d1d' },
  heavy: { avatarId: 'boxer_m', gender: 'male', heightCm: STANDARD_HEIGHT_CM, weightClass: 'heavyweight', hairStyle: 'buzz', hairColor: '#191412', skinTone: '#c98e64' },
  light: { avatarId: 'kickboxer_m', gender: 'male', heightCm: STANDARD_HEIGHT_CM, weightClass: 'featherweight', hairStyle: 'spiky', hairColor: '#3d281a', skinTone: '#e4b38f' },
  female: { avatarId: 'muaythai_w', gender: 'female', heightCm: STANDARD_HEIGHT_CM, weightClass: 'featherweight', hairStyle: 'ponytail', hairColor: '#7a4b25', skinTone: '#f5d0b5', shortsColor: '#8c1d1d' }
};

// =========================================================================
// APPLICATION STATE
// =========================================================================
const urlSearchParams = new URLSearchParams(window.location.search);
const urlModeParam = (urlSearchParams.get('mode') || '').toLowerCase();
const boringTimeScale = urlSearchParams.get('boringTest') === '1' ? 15.0 : 1.0;

const state = {
  lang: 'nl',
  activeTab: 'dojo',
  editingFighter: 'attacker',
  disciplineFilter: 'all',
  difficultyFilter: 'all',
  filteredCombos: [...COMBINATIONS],
  comboIndex: 0,

  viewMode: (urlModeParam === 'pc' || urlModeParam === 'desktop')
    ? 'pc'
    : (urlModeParam === 'mobile' ? 'mobile' : 'auto'),

  isPlaying: false,
  loopEnabled: true,
  loopPauseTimer: 0,
  interStrikeTimer: 0,
  stepIndex: 0,
  stepProgress: 0,
  singleStepMode: false,
  hoveredStepIndex: -1,

  whooshFiredForStep: -1,
  impactFiredForStep: -1,
  collisionU: null,
  collisionZone: null,
  impactFlash: 0,

  intensity: 0.75,
  speed: 0.25,
  strikeDelaySec: 0.25,
  mirrorMode: false,
  trailsEnabled: true,
  aimSpotsEnabled: true,
  defenderGhostArms: true,
  boringModeEnabled: true,
  sfxEnabled: true,
  activeCameraPreset: 'side',

  // Arcade 360° fly-in intro & Boring Mode inactivity timers
  introFlyIn: null,
  inactivitySec: 0,
  boringStage: 'none', // 'none' | 'idle' | 'taunt' | 'dance'
  boringEventTimer: 0,
  boringActionLeft: 0,
  boringCycleCount: 0
};

// =========================================================================
// INIT AUDIO & SPLASH SCREEN WAVING FLAGS (Silent Splash Screen!)
// =========================================================================
const sound = new SoundEngine();
const splashEl = document.getElementById('splash-screen');
const btnSplashMusic = document.getElementById('btn-splash-music');

const flagAnim = startWavingFlags(
  document.getElementById('flag-nl'),
  document.getElementById('flag-us')
);

function updateSplashMusicUI() {
  const isMuted = !sound.musicEnabled;
  if (!btnSplashMusic) return;
  btnSplashMusic.classList.toggle('muted', isMuted);
  const label = isMuted ? 'Geluid aanzetten / Unmute music' : 'Geluid uitzetten / Mute music';
  btnSplashMusic.title = label;
  btnSplashMusic.setAttribute('aria-label', label);
}

// Splash screen is strictly silent by default (no autoplay title music!)
sound.musicEnabled = false;
sound.stopTitleMusic();
updateSplashMusicUI();

btnSplashMusic?.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.musicEnabled = !sound.musicEnabled;
  if (sound.musicEnabled) {
    sound.startTitleMusic();
  } else {
    sound.stopTitleMusic();
  }
  updateSplashMusicUI();
});

function enterDojo(lang) {
  state.lang = lang;
  sound.stopTitleMusic();
  applyLanguage();
  applyViewMode();
  splashEl.classList.add('fade-out');
  startArcadeIntroFlyIn();
  setTimeout(() => {
    splashEl.classList.add('hidden');
    flagAnim.stop();
    resizeRenderer();
  }, 460);
}

document.getElementById('btn-lang-nl').addEventListener('click', () => enterDojo('nl'));
document.getElementById('btn-lang-us').addEventListener('click', () => enterDojo('en'));

// =========================================================================
// INIT 3D SCENE, CAMERA, DOJO & FIGHTERS
// =========================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 80);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

// Arena studio PMREM environment map for rich PBR reflections on leather gloves, skin & ring metal
scene.environment = buildArenaEnvironmentMap(renderer);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.5;
controls.maxDistance = 8.5;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 1.12, 0);

const dojo = buildDojoEnvironment(scene);
const vfx = new VfxManager(scene);

const _urlParams = new URLSearchParams(window.location.search);
function resolveInitialAvatar(paramName, fallbackId, fallbackGender) {
  const req = (_urlParams.get(paramName) || '').trim();
  const found = req ? AVATAR_CATALOG.find((a) => a.id === req) : null;
  return found
    ? { avatarId: found.id, gender: found.defaultGender, heightCm: found.defaultHeightCm || STANDARD_HEIGHT_CM }
    : { avatarId: fallbackId, gender: fallbackGender, heightCm: STANDARD_HEIGHT_CM };
}
const _initAtkAv = resolveInitialAvatar('attacker', 'muaythai_m', 'male');
const _initDefAv = resolveInitialAvatar('defender', 'boxer_m', 'male');

const attacker = new FighterRig({
  name: _initAtkAv.avatarId === 'jon' ? 'Jon' : (_initAtkAv.gender === 'female' ? 'Jorina' : 'Rico'),
  avatarId: _initAtkAv.avatarId,
  gender: _initAtkAv.gender,
  heightCm: _initAtkAv.heightCm,
  weightClass: _initAtkAv.gender === 'female' ? 'featherweight' : 'middleweight',
  stance: 'orthodox',
  hairStyle: _initAtkAv.gender === 'female' ? 'ponytail' : 'short',
  hairColor: '#3d281a',
  skinTone: '#e4b38f',
  gloveColor: '#c92a2a',
  shortsColor: '#8c1d1d'
});

const defender = new FighterRig({
  name: _initDefAv.avatarId === 'jon' ? 'Jon' : 'Sparring Partner',
  avatarId: _initDefAv.avatarId,
  gender: _initDefAv.gender,
  heightCm: _initDefAv.heightCm,
  weightClass: _initDefAv.gender === 'female' ? 'featherweight' : 'welterweight',
  stance: 'orthodox',
  hairStyle: _initDefAv.gender === 'female' ? 'ponytail' : 'buzz',
  hairColor: '#191412',
  skinTone: '#c98e64',
  gloveColor: '#2467c4',
  shortsColor: '#1c407a'
});

scene.add(attacker.root);
scene.add(defender.root);

function getActivePairedCombo(combo = null) {
  const c = combo || (state.filteredCombos[state.comboIndex] || COMBINATIONS[0]);
  if (!c?.bakedComboId) return null;
  if (attacker.config.stance !== 'orthodox' || defender.config.stance !== 'orthodox') return null;
  const cached = getCachedPairedCombo(c.bakedComboId);
  if (!cached) loadPairedCombo(c.bakedComboId).then((loaded) => {
    if (loaded) positionFightersByReach();
  });
  return cached;
}

// Optimal fighting distance: uses exact 85%-Cross calibrated D_std when a paired 3D combo is active!
function positionFightersByReach() {
  const paired = getActivePairedCombo();
  let halfDist;
  if (paired?.meta?.calibratedDistanceM) {
    halfDist = paired.meta.calibratedDistanceM * 0.5;
  } else {
    const avgReach = 0.5 * (attacker.metrics.reachM + defender.metrics.reachM);
    halfDist = Math.max(0.49, Math.min(0.72, avgReach * 0.77));
  }
  attacker.root.position.set(-halfDist, 0, 0);
  attacker.root.rotation.y = Math.PI / 2;
  defender.root.position.set(halfDist, 0, 0);
  defender.root.rotation.y = -Math.PI / 2;
  attacker.resetFootLocks();
  defender.resetFootLocks();
}
positionFightersByReach();

const CAMERA_PRESETS = {
  side: { pos: [0.0, 1.62, 3.55], target: [0, 1.10, 0] },
  shoulder: { pos: [-2.35, 1.80, 0.95], target: [0.45, 1.22, 0] },
  mirror: { pos: [0.25, 1.52, 2.95], target: [-0.25, 1.15, 0] },
  low: { pos: [0.85, 0.72, 2.85], target: [0, 1.12, 0] }
};

let camLerpGoal = null;
function setCameraPreset(name) {
  stopArcadeIntroFlyIn(false);
  const key = name === 'reset' ? 'side' : name;
  const preset = CAMERA_PRESETS[key] || CAMERA_PRESETS.side;
  state.activeCameraPreset = key;
  camLerpGoal = {
    pos: new THREE.Vector3(...preset.pos),
    target: new THREE.Vector3(...preset.target)
  };
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === key);
  });
}

function easeInOutCubic(x) {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Arcade / Game-Style 360° Fly-In Intro:
 * Swoops dramatically from high in the boxing gym, orbits a full 360° around the fighters
 * while they play Entry / Warming Up, then smoothly locks onto the Ring Side camera!
 */
function startArcadeIntroFlyIn() {
  camLerpGoal = null;
  state.introFlyIn = {
    elapsed: 0,
    duration: 4.6,
    active: true
  };
  state.inactivitySec = 0;

  const tr = t();
  const titleEl = document.getElementById('hud-strike-name');
  const reactEl = document.getElementById('hud-reaction-line');
  const tgtEl = document.getElementById('hud-target-line');
  if (titleEl) titleEl.textContent = tr.introFlyInTitle;
  if (reactEl) reactEl.textContent = tr.introFlyInSub;
  if (tgtEl) tgtEl.textContent = '';

  // Trigger Entry / Warming Up Mixamo clips during the 360° hero showcase!
  loadAnimationManifest().then(() => {
    if (!state.introFlyIn?.active) return;
    const atkClipId = resolveClipId({ category: 'intro', gender: attacker.config.gender }) || 'entry';
    const defClipId = resolveClipId({ category: 'bored', gender: defender.config.gender }) || 'warming_up';
    loadMocapClip(atkClipId).then((clip) => {
      if (clip && state.introFlyIn?.active && !state.isPlaying) {
        attacker.playMocapClip(clip, { loop: false, timeScale: 1.0, fadeIn: 0.25 });
      }
    });
    loadMocapClip(defClipId).then((clip) => {
      if (clip && state.introFlyIn?.active && !state.isPlaying) {
        defender.playMocapClip(clip, { loop: true, timeScale: 0.95, fadeIn: 0.30, startTime: 0.4 });
      }
    });
  });
}

function stopArcadeIntroFlyIn(settleToSide = true) {
  if (!state.introFlyIn?.active) return;
  state.introFlyIn.active = false;
  state.introFlyIn = null;
  if (!state.isPlaying && state.boringStage === 'none') {
    attacker.stopMocapClip(0.32);
    defender.stopMocapClip(0.32);
  }
  const combo = getCurrentCombo();
  if (combo && !state.isPlaying) {
    document.getElementById('hud-strike-name').textContent = combo.name[state.lang];
    document.getElementById('hud-reaction-line').textContent = combo.notation;
  }
  if (settleToSide) {
    const preset = CAMERA_PRESETS.side;
    camLerpGoal = {
      pos: new THREE.Vector3(...preset.pos),
      target: new THREE.Vector3(...preset.target)
    };
  }
}

function updateArcadeIntroFlyIn(dt) {
  const intro = state.introFlyIn;
  if (!intro || !intro.active) return false;

  intro.elapsed += dt;
  const p = Math.min(1, intro.elapsed / intro.duration);

  // Phase 1 (0..0.24): Dramatic arcade swoop down from high gym rafters into orbit radius
  // Phase 2 (0.24..0.88): Full 360° hero orbit around the fighters so you inspect them all around!
  // Phase 3 (0.88..1.00): Crisp settle onto Ring Side camera [0, 1.62, 3.55]
  const finalPos = CAMERA_PRESETS.side.pos;
  const finalTgt = CAMERA_PRESETS.side.target;

  let cx, cy, cz, tx, ty, tz;
  if (p < 0.24) {
    const u = easeInOutCubic(p / 0.24);
    const radius = THREE.MathUtils.lerp(7.6, 3.15, u);
    const angle = THREE.MathUtils.lerp(-0.45, 0.0, u);
    cx = Math.sin(angle) * radius;
    cz = Math.cos(angle) * radius;
    cy = THREE.MathUtils.lerp(4.4, 1.68, u);
    tx = THREE.MathUtils.lerp(0.0, -0.22, u);
    ty = THREE.MathUtils.lerp(1.45, 1.15, u);
    tz = 0;
  } else if (p < 0.88) {
    const u = easeInOutCubic((p - 0.24) / 0.64);
    const angle = u * Math.PI * 2; // Full 360° showcase circle!
    const radius = 3.15 - Math.sin(u * Math.PI) * 0.35;
    cx = Math.sin(angle) * radius - 0.15 * (1 - u);
    cz = Math.cos(angle) * radius;
    cy = 1.68 - Math.sin(u * Math.PI * 2) * 0.16;
    tx = THREE.MathUtils.lerp(-0.22, finalTgt[0], u);
    ty = THREE.MathUtils.lerp(1.15, finalTgt[1], u);
    tz = 0;
  } else {
    const u = easeInOutCubic((p - 0.88) / 0.12);
    cx = THREE.MathUtils.lerp(0.0, finalPos[0], u);
    cy = THREE.MathUtils.lerp(1.68, finalPos[1], u);
    cz = THREE.MathUtils.lerp(3.15, finalPos[2], u);
    tx = finalTgt[0];
    ty = finalTgt[1];
    tz = finalTgt[2];
  }

  camera.position.set(cx, cy, cz);
  controls.target.set(tx, ty, tz);
  controls.update();

  if (p >= 1) {
    stopArcadeIntroFlyIn(false);
    camera.position.set(...finalPos);
    controls.target.set(...finalTgt);
    controls.update();
  }
  return true;
}

camera.position.set(...CAMERA_PRESETS.side.pos);
controls.target.set(...CAMERA_PRESETS.side.target);
controls.update();

controls.addEventListener('start', () => {
  camLerpGoal = null;
  stopArcadeIntroFlyIn(false);
  markUserActivity();
});

function applyViewMode() {
  const isMobile = state.viewMode === 'mobile' || (state.viewMode === 'auto' && window.innerWidth <= 768);
  document.body.classList.toggle('mobile-mode', isMobile);
  if (!isMobile) {
    const drawer = document.getElementById('mobile-quick-drawer');
    if (drawer) drawer.classList.add('hidden');
    const optBtn = document.getElementById('btn-mobile-options');
    if (optBtn) optBtn.classList.remove('active');
  }
  resizeRenderer();
}

function setViewMode(mode) {
  state.viewMode = mode;
  try {
    const url = new URL(window.location.href);
    if (mode === 'auto') url.searchParams.delete('mode');
    else url.searchParams.set('mode', mode);
    window.history.replaceState({}, '', url.toString());
  } catch { /* ignore history restrictions on file:// */ }
  applyViewMode();
}

function resizeRenderer() {
  const rect = container.getBoundingClientRect();
  const w = Math.max(200, rect.width);
  const h = Math.max(200, rect.height);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.85
    ? Math.min(60, 42 + (0.85 - camera.aspect) * 40)
    : 42;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', () => {
  if (state.viewMode === 'auto') applyViewMode();
  else resizeRenderer();
});
new ResizeObserver(resizeRenderer).observe(container);

// =========================================================================
// HELPERS FOR CURRENT COMBO & MATCHUP PHYSICS
// =========================================================================
function t() {
  return TRANSLATIONS[state.lang];
}

function getCurrentCombo() {
  return state.filteredCombos[state.comboIndex] || COMBINATIONS[0];
}

function getPhysicsMetrics() {
  const heightDiffCm = attacker.config.heightCm - defender.config.heightCm;
  const weightRatio = attacker.metrics.massKg / defender.metrics.massKg;
  return { heightDiffCm, weightRatio };
}

function getIntensityDescriptor(val) {
  const tr = t();
  if (val <= 0.30) return tr.intensityLight;
  if (val <= 0.60) return tr.intensityMedium;
  if (val <= 0.85) return tr.intensityHard;
  return tr.intensityKo;
}

// =========================================================================
// UI RENDERING & LOCALIZATION
// =========================================================================
function syncAimSpotsToggleUI() {
  const tr = t();
  document.getElementById('btn-aim-spots').classList.toggle('active-yellow', state.aimSpotsEnabled);
  document.getElementById('lbl-aim-spots').textContent = state.aimSpotsEnabled ? tr.aimSpotsOn : tr.aimSpotsOff;
  document.getElementById('chk-aim-spots').checked = state.aimSpotsEnabled;
  document.getElementById('lbl-chk-aim-spots').textContent = tr.aimSpotsLabel;
  const mChk = document.getElementById('m-chk-aim-spots');
  if (mChk) mChk.checked = state.aimSpotsEnabled;
  const mLbl = document.getElementById('lbl-m-aim-spots');
  if (mLbl) mLbl.textContent = tr.aimSpotsLabel;
}

function syncGhostArmsToggleUI() {
  const tr = t();
  const on = state.defenderGhostArms;
  document.getElementById('btn-ghost-arms').classList.toggle('active-cyan', on);
  document.getElementById('lbl-ghost-arms').textContent = on ? tr.ghostArmsOn : tr.ghostArmsOff;
  document.getElementById('chk-ghost-arms').checked = on;
  document.getElementById('lbl-chk-ghost-arms').textContent = tr.ghostArmsLabel;
  const mChk = document.getElementById('m-chk-ghost-arms');
  if (mChk) mChk.checked = on;
  const mLbl = document.getElementById('lbl-m-ghost-arms');
  if (mLbl) mLbl.textContent = tr.ghostArmsOn;
}

function syncBoringModeToggleUI() {
  const tr = t();
  const on = state.boringModeEnabled;
  const btn = document.getElementById('btn-boring-mode');
  if (btn) btn.classList.toggle('active-purple', on);
  if (btn) btn.classList.toggle('active', false);
  const lbl = document.getElementById('lbl-boring-mode');
  if (lbl) lbl.textContent = on ? tr.boringModeOn : tr.boringModeOff;
  const chk = document.getElementById('chk-boring-mode');
  if (chk) chk.checked = on;
  const chkLbl = document.getElementById('lbl-chk-boring-mode');
  if (chkLbl) chkLbl.textContent = tr.boringModeLabel;
  const mChk = document.getElementById('m-chk-boring-mode');
  if (mChk) mChk.checked = on;
  const mLbl = document.getElementById('lbl-m-boring-mode');
  if (mLbl) mLbl.textContent = tr.boringModeShort;
}

function applyLanguage() {
  const tr = t();
  document.documentElement.lang = state.lang;

  document.getElementById('brand-subtitle').textContent = tr.appSubtitle;
  document.getElementById('tab-dojo').textContent = tr.tabDojo;
  document.getElementById('tab-fighters').textContent = tr.tabFighters;
  document.getElementById('lbl-mirror').textContent = state.mirrorMode ? tr.mirrorActive : tr.mirrorMode;
  document.getElementById('lbl-trails').textContent = state.trailsEnabled ? tr.trailsOn : tr.trailsOff;
  document.getElementById('lbl-sfx').textContent = state.sfxEnabled ? tr.soundOn : tr.soundOff;
  document.getElementById('btn-lang-toggle').textContent = state.lang === 'nl' ? '🇳🇱 NL' : '🇺🇸 EN';
  syncAimSpotsToggleUI();
  syncGhostArmsToggleUI();
  syncBoringModeToggleUI();

  const pcLbl = document.getElementById('lbl-pc-link');
  if (pcLbl) pcLbl.textContent = tr.mobilePcLink;
  const mobLbl = document.getElementById('lbl-mobile-link');
  if (mobLbl) mobLbl.textContent = tr.mobileModeLink;
  const mSpeedLbl = document.getElementById('lbl-m-speed');
  if (mSpeedLbl) mSpeedLbl.textContent = tr.speedLabel;
  const mDelayLbl = document.getElementById('lbl-m-delay');
  if (mDelayLbl) mDelayLbl.textContent = tr.strikeDelayLabel;

  document.getElementById('cam-side').textContent = tr.camSide;
  document.getElementById('cam-shoulder').textContent = tr.camShoulder;
  document.getElementById('cam-mirror').textContent = tr.camMirror;
  document.getElementById('cam-low').textContent = tr.camLow;
  document.getElementById('cam-reset').textContent = tr.camReset;
  document.getElementById('mirror-banner').textContent = tr.mirrorHint;
  document.getElementById('hud-orbit-hint').textContent = tr.dragOrbitHint;

  document.getElementById('lbl-combo-select').textContent = tr.comboSelectLabel;
  document.querySelector('[data-disc="all"]').textContent = tr.filterAll;
  document.querySelector('[data-disc="kickboxing"]').textContent = tr.filterKickboxing;
  document.querySelector('[data-disc="boxing"]').textContent = tr.filterBoxing;

  document.querySelector('[data-diff="all"]').textContent = tr.diffAll;
  document.querySelector('[data-diff="basic"]').textContent = tr.diffBasic;
  document.querySelector('[data-diff="intermediate"]').textContent = tr.diffIntermediate;
  document.querySelector('[data-diff="pro"]').textContent = tr.diffPro;

  document.getElementById('lbl-play').textContent = state.isPlaying ? tr.pause : tr.play;
  const mPlayLbl = document.getElementById('lbl-mobile-play');
  if (mPlayLbl) mPlayLbl.textContent = state.isPlaying ? tr.pause : tr.play;
  document.getElementById('lbl-loop').textContent = tr.loop;
  document.getElementById('lbl-steps-title').textContent = tr.stepSequence;
  document.getElementById('lbl-intensity').textContent = tr.intensityLabel;
  document.getElementById('lbl-speed').textContent = tr.speedLabel;
  document.getElementById('lbl-strike-delay').textContent = tr.strikeDelayLabel;
  document.getElementById('lbl-stance-quick').textContent = tr.stanceAttacker;
  document.getElementById('btn-stance-ortho').textContent = tr.orthodox;
  document.getElementById('btn-stance-south').textContent = tr.southpaw;

  document.getElementById('lbl-theory-title').textContent = tr.theoryTitle;
  document.getElementById('lbl-why-works').textContent = tr.whyItWorks;
  document.getElementById('lbl-def-react').textContent = tr.defenderReactionTitle;
  document.getElementById('lbl-famous-fighter').textContent = tr.famousFighter;
  document.getElementById('lbl-source').textContent = tr.sourceLabel;
  document.getElementById('lbl-physics-title').textContent = tr.matchupPhysics;

  // Fighters Tab strings
  document.getElementById('lbl-fighters-title').textContent = tr.fightersPageTitle;
  document.getElementById('lbl-fighters-desc').textContent = tr.fightersPageDesc;
  document.getElementById('lbl-back-dojo').textContent = tr.backToDojo;
  document.getElementById('edit-attacker-btn').textContent = `🥊 ${tr.attackerRole}`;
  document.getElementById('edit-defender-btn').textContent = `🛡️ ${tr.defenderRole}`;
  document.getElementById('lbl-f-avatar').textContent = tr.avatarLabel;
  document.getElementById('lbl-f-name').textContent = tr.nameLabel;
  document.getElementById('lbl-f-preset').textContent = tr.presetLabel;
  document.getElementById('lbl-f-gender').textContent = tr.genderLabel;
  document.getElementById('f-gender-male').textContent = tr.male;
  document.getElementById('f-gender-female').textContent = tr.female;
  document.getElementById('lbl-f-stance').textContent = tr.stanceLabel;
  document.getElementById('lbl-f-height').textContent = tr.heightLabel;
  document.getElementById('lbl-f-weight').textContent = tr.weightClassLabel;
  document.getElementById('lbl-f-hairstyle').textContent = tr.hairStyleLabel;
  document.getElementById('lbl-f-haircolor').textContent = tr.hairColorLabel;
  document.getElementById('lbl-f-skin').textContent = tr.skinToneLabel;
  document.getElementById('lbl-f-gloves').textContent = tr.gloveColorLabel;
  document.getElementById('lbl-f-shorts').textContent = tr.shortsColorLabel;
  document.getElementById('lbl-f-physics').textContent = tr.matchupPhysics;

  const presetSel = document.getElementById('f-preset');
  presetSel.options[1].textContent = tr.presetBalanced;
  presetSel.options[2].textContent = tr.presetHeavy;
  presetSel.options[3].textContent = tr.presetLight;
  presetSel.options[4].textContent = tr.presetFemale;

  populateWeightAndHairOptions();
  refreshComboDropdown();
  renderCurrentComboDetails();
  updateSliderDisplays();
  syncFighterEditorUI();
  updatePhysicsReadouts();
}

function populateWeightAndHairOptions() {
  const aSel = document.getElementById('f-avatar');
  if (aSel) {
    aSel.innerHTML = '';
    // Hide legacy procedural & cargo-pants models from the visible UI dropdown (kept intact in code!)
    AVATAR_CATALOG.filter((av) => !av.hiddenInUI).forEach((av) => {
      const opt = document.createElement('option');
      opt.value = av.id;
      opt.textContent = av[state.lang];
      aSel.appendChild(opt);
    });
  }

  const wSel = document.getElementById('f-weight');
  const hSel = document.getElementById('f-hairstyle');
  wSel.innerHTML = '';
  WEIGHT_CLASSES.forEach((wc) => {
    const opt = document.createElement('option');
    opt.value = wc.id;
    opt.textContent = wc[state.lang];
    wSel.appendChild(opt);
  });

  hSel.innerHTML = '';
  HAIR_STYLES.forEach((hs) => {
    const opt = document.createElement('option');
    opt.value = hs.id;
    opt.textContent = hs[state.lang];
    hSel.appendChild(opt);
  });
}

function refreshComboDropdown() {
  state.filteredCombos = COMBINATIONS.filter((c) => {
    const dOk = state.disciplineFilter === 'all' || c.discipline === state.disciplineFilter;
    const lvOk = state.difficultyFilter === 'all' || c.difficulty === state.difficultyFilter;
    return dOk && lvOk;
  });

  if (state.filteredCombos.length === 0) state.filteredCombos = [...COMBINATIONS];
  if (state.comboIndex >= state.filteredCombos.length) state.comboIndex = 0;

  const fillSelect = (sel) => {
    if (!sel) return;
    sel.innerHTML = '';
    state.filteredCombos.forEach((c, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      const badge = c.discipline === 'kickboxing' ? '[KB]' : '[BOX]';
      opt.textContent = `${badge} ${c.name[state.lang]}`;
      sel.appendChild(opt);
    });
    sel.value = String(state.comboIndex);
  };

  fillSelect(document.getElementById('combo-select'));
  fillSelect(document.getElementById('mobile-combo-select'));
  document.getElementById('lbl-combo-count').textContent = t().combosCount(state.filteredCombos.length);
}

function renderCurrentComboDetails() {
  const combo = getCurrentCombo();
  document.getElementById('theory-body').textContent = combo.theory[state.lang];
  document.getElementById('theory-reaction').textContent = combo.reactionSummary[state.lang];
  document.getElementById('theory-fighter').textContent = combo.fighter;
  document.getElementById('theory-source').textContent = combo.source[state.lang];

  const tl = document.getElementById('steps-timeline');
  tl.innerHTML = '';
  combo.steps.forEach((step, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'step-pill';
    btn.dataset.step = String(idx);
    btn.innerHTML = `<span class="step-num">${idx + 1}</span><span>${step.label[state.lang]}</span>`;
    btn.addEventListener('click', () => playSingleStep(idx));
    btn.addEventListener('mouseenter', () => { state.hoveredStepIndex = idx; });
    btn.addEventListener('mouseleave', () => { state.hoveredStepIndex = -1; });
    tl.appendChild(btn);
  });

  updateStepHighlight(-1);
  if (!state.isPlaying) {
    document.getElementById('hud-strike-name').textContent = combo.name[state.lang];
    document.getElementById('hud-reaction-line').textContent = combo.notation;
    document.getElementById('hud-target-line').textContent = '';
  }
}

function updateStepHighlight(activeIdx) {
  document.querySelectorAll('.step-pill').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.step) === activeIdx);
  });
}

function updateSliderDisplays() {
  const pct = Math.round(state.intensity * 100);
  document.getElementById('val-intensity').textContent = `${pct}% — ${getIntensityDescriptor(state.intensity)}`;

  const speedPct = Math.round(state.speed * 100);
  document.getElementById('val-speed').textContent = `${speedPct}% (${state.speed.toFixed(2)}×)`;
  document.getElementById('slider-speed').value = String(state.speed);
  const mSpeedSlider = document.getElementById('m-slider-speed');
  if (mSpeedSlider) mSpeedSlider.value = String(state.speed);
  const mSpeedVal = document.getElementById('val-m-speed');
  if (mSpeedVal) mSpeedVal.textContent = `${speedPct}%`;

  document.querySelectorAll('.speed-preset-btn').forEach((btn) => {
    const v = Number(btn.dataset.speed);
    btn.classList.toggle('active', Math.abs(v - state.speed) < 0.01);
  });

  const delayTxt = state.strikeDelaySec <= 0.005
    ? `0.00 s (${t().strikeDelayInstant})`
    : `${state.strikeDelaySec.toFixed(2)} s`;
  document.getElementById('val-strike-delay').textContent = delayTxt;
  document.getElementById('slider-strike-delay').value = String(state.strikeDelaySec);
  const mDelaySlider = document.getElementById('m-slider-delay');
  if (mDelaySlider) mDelaySlider.value = String(state.strikeDelaySec);
  const mDelayVal = document.getElementById('val-m-delay');
  if (mDelayVal) mDelayVal.textContent = `${state.strikeDelaySec.toFixed(2)}s`;

  document.querySelectorAll('.delay-preset-btn').forEach((btn) => {
    const v = Number(btn.dataset.delay);
    btn.classList.toggle('active', Math.abs(v - state.strikeDelaySec) < 0.01);
  });
}

function updatePhysicsReadouts() {
  const { heightDiffCm, weightRatio } = getPhysicsMetrics();
  const text = t().physicsSummary(heightDiffCm, weightRatio);
  document.getElementById('physics-summary').textContent = text;
  document.getElementById('fighters-physics-summary').textContent = text;
}

// =========================================================================
// PLAYBACK CONTROLS
// =========================================================================
function setPlaying(playing) {
  state.isPlaying = playing;
  const playBtn = document.getElementById('btn-play');
  playBtn.classList.toggle('playing', playing);
  playBtn.innerHTML = playing
    ? `⏸ <span id="lbl-play">${t().pause}</span>`
    : `▶ <span id="lbl-play">${t().play}</span>`;

  const mPlayBtn = document.getElementById('btn-mobile-play');
  if (mPlayBtn) {
    mPlayBtn.classList.toggle('playing', playing);
    mPlayBtn.innerHTML = playing
      ? `⏸ <span id="lbl-mobile-play">${t().pause}</span>`
      : `▶ <span id="lbl-mobile-play">${t().play}</span>`;
  }
  if (!playing) vfx.clearTrail();
}

function resetStepTriggers() {
  state.whooshFiredForStep = -1;
  state.impactFiredForStep = -1;
  state.collisionU = null;
  state.collisionZone = null;
  state.impactFlash = 0;
}

function resetFightersToStance() {
  attacker.stopMocapClip(0.08);
  defender.stopMocapClip(0.08);
  attacker.ragdoll.reset();
  defender.ragdoll.reset();
  positionFightersByReach();
  const nowSec = performance.now() / 1000;
  attacker.applyPose(computeIdlePose(nowSec, 0));
  defender.applyPose(computeIdlePose(nowSec, 1.8));
  solveGroundContact(attacker, false, 0);
  solveGroundContact(defender, false, 0);
}

function startComboPlayback() {
  stopArcadeIntroFlyIn(true);
  exitBoringMode(false);
  state.inactivitySec = 0;
  preloadComboClips(getCurrentCombo());
  state.singleStepMode = false;
  state.stepIndex = 0;
  state.stepProgress = 0;
  state.loopPauseTimer = 0;
  state.interStrikeTimer = 0;
  resetStepTriggers();
  resetFightersToStance();
  setPlaying(true);
}

function playSingleStep(idx) {
  stopArcadeIntroFlyIn(true);
  exitBoringMode(false);
  state.inactivitySec = 0;
  const combo = getCurrentCombo();
  preloadComboClips(combo);
  const clamped = Math.max(0, Math.min(combo.steps.length - 1, idx));
  state.singleStepMode = true;
  state.stepIndex = clamped;
  state.stepProgress = 0;
  state.loopPauseTimer = 0;
  state.interStrikeTimer = 0;
  resetStepTriggers();
  resetFightersToStance();
  setPlaying(true);
}

function resetPlayback() {
  setPlaying(false);
  state.singleStepMode = false;
  state.stepIndex = 0;
  state.stepProgress = 0;
  state.loopPauseTimer = 0;
  state.interStrikeTimer = 0;
  resetStepTriggers();
  resetFightersToStance();
  vfx.clearTrail();
  defender.setActiveAimSpot(null);
  updateStepHighlight(-1);
  const combo = getCurrentCombo();
  document.getElementById('hud-strike-name').textContent = combo.name[state.lang];
  document.getElementById('hud-reaction-line').textContent = combo.notation;
  document.getElementById('hud-target-line').textContent = '';
}

// =========================================================================
// FIGHTERS CUSTOMIZATION SHEET LOGIC
// =========================================================================
function buildSwatches(containerId, colors, onPick) {
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = '';
  colors.forEach((hex) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch-btn';
    b.style.background = hex;
    b.dataset.color = hex;
    b.addEventListener('click', () => onPick(hex));
    wrap.appendChild(b);
  });
}

function getEditedFighter() {
  return state.editingFighter === 'attacker' ? attacker : defender;
}

function updateEditedFighter(partial) {
  getEditedFighter().updateConfig(partial);
  positionFightersByReach();
  syncFighterEditorUI();
  syncQuickStanceUI();
  updatePhysicsReadouts();
}

function syncQuickStanceUI() {
  const isOrtho = attacker.config.stance === 'orthodox';
  document.getElementById('btn-stance-ortho').classList.toggle('active-amber', isOrtho);
  document.getElementById('btn-stance-south').classList.toggle('active-amber', !isOrtho);
}

function syncFighterEditorUI() {
  const cfg = getEditedFighter().config;

  document.getElementById('edit-attacker-btn').className =
    `fighter-subtab ${state.editingFighter === 'attacker' ? 'active-red' : ''}`;
  document.getElementById('edit-defender-btn').className =
    `fighter-subtab ${state.editingFighter === 'defender' ? 'active-blue' : ''}`;

  const aSel = document.getElementById('f-avatar');
  if (aSel) aSel.value = cfg.avatarId || 'procedural';
  document.getElementById('f-name').value = cfg.name;
  document.getElementById('f-height').value = String(cfg.heightCm);
  document.getElementById('val-f-height').textContent = state.lang === 'en'
    ? `${cfg.heightCm} cm (${cmToFeetInches(cfg.heightCm)})`
    : `${cfg.heightCm} cm`;

  document.getElementById('f-weight').value = cfg.weightClass;
  document.getElementById('f-hairstyle').value = cfg.hairStyle;

  document.getElementById('f-gender-male').classList.toggle('active', cfg.gender === 'male');
  document.getElementById('f-gender-female').classList.toggle('active', cfg.gender === 'female');
  document.getElementById('f-stance-ortho').classList.toggle('active-amber', cfg.stance === 'orthodox');
  document.getElementById('f-stance-south').classList.toggle('active-amber', cfg.stance === 'southpaw');

  const markSwatch = (id, activeHex) => {
    document.querySelectorAll(`#${id} .swatch-btn`).forEach((b) => {
      b.classList.toggle('active', b.dataset.color.toLowerCase() === activeHex.toLowerCase());
    });
  };
  markSwatch('swatches-hair', cfg.hairColor);
  markSwatch('swatches-skin', cfg.skinTone);
  markSwatch('swatches-gloves', cfg.gloveColor);
  markSwatch('swatches-shorts', cfg.shortsColor);
}

buildSwatches('swatches-hair', HAIR_COLORS, (c) => updateEditedFighter({ hairColor: c }));
buildSwatches('swatches-skin', SKIN_TONES, (c) => updateEditedFighter({ skinTone: c }));
buildSwatches('swatches-gloves', GLOVE_COLORS, (c) => updateEditedFighter({ gloveColor: c }));
buildSwatches('swatches-shorts', SHORTS_COLORS, (c) => updateEditedFighter({ shortsColor: c }));

// =========================================================================
// WIRE UP ALL UI EVENTS
// =========================================================================
function switchTab(tab) {
  state.activeTab = tab;
  const isDojo = tab === 'dojo';
  document.getElementById('tab-dojo').classList.toggle('active', isDojo);
  document.getElementById('tab-fighters').classList.toggle('active', !isDojo);
  document.getElementById('dojo-panel').classList.toggle('hidden', !isDojo);
  document.getElementById('fighters-panel').classList.toggle('hidden', isDojo);
  document.getElementById('workspace').classList.toggle('fighters-mode', !isDojo);
  setTimeout(resizeRenderer, 20);
}

document.getElementById('tab-dojo').addEventListener('click', () => switchTab('dojo'));
document.getElementById('tab-fighters').addEventListener('click', () => switchTab('fighters'));
document.getElementById('btn-back-dojo').addEventListener('click', () => switchTab('dojo'));

document.getElementById('btn-brand-home').addEventListener('click', () => {
  resetPlayback();
  splashEl.classList.remove('hidden');
  requestAnimationFrame(() => splashEl.classList.remove('fade-out'));
});

function setAimSpotsEnabled(enabled) {
  state.aimSpotsEnabled = enabled;
  if (!enabled) defender.setActiveAimSpot(null);
  syncAimSpotsToggleUI();
}

function setDefenderGhostArms(enabled) {
  state.defenderGhostArms = enabled;
  defender.setArmsOpacity(enabled ? 0.20 : 1.0);
  syncGhostArmsToggleUI();
}

function exitBoringMode(restoreHud = true) {
  if (state.boringStage === 'none') return;
  state.boringStage = 'none';
  state.boringEventTimer = 0;
  state.boringActionLeft = 0;
  state.boringHasDanced = false;
  if (!state.isPlaying && !state.introFlyIn?.active) {
    attacker.stopMocapClip(0.28);
    defender.stopMocapClip(0.28);
    if (restoreHud) {
      const combo = getCurrentCombo();
      document.getElementById('hud-strike-name').textContent = combo.name[state.lang];
      document.getElementById('hud-reaction-line').textContent = combo.notation;
    }
  }
}

function setBoringModeEnabled(enabled) {
  state.boringModeEnabled = enabled;
  if (!enabled) {
    exitBoringMode(true);
    state.inactivitySec = 0;
  }
  syncBoringModeToggleUI();
}

function markUserActivity() {
  state.inactivitySec = 0;
  if (state.boringStage !== 'none') {
    exitBoringMode(true);
  }
}

function playBoredIdlePair() {
  const atkId = resolveClipId({ category: 'bored', gender: attacker.config.gender, index: 0 }) || 'idle_bored_m';
  const defId = resolveClipId({ category: 'bored', gender: defender.config.gender, index: 1 }) || 'warming_up';
  loadMocapClip(atkId).then((clip) => {
    if (clip && state.boringStage === 'idle' && !state.isPlaying) {
      attacker.playMocapClip(clip, { loop: true, timeScale: 0.92, fadeIn: 0.45 });
    }
  });
  loadMocapClip(defId).then((clip) => {
    if (clip && state.boringStage === 'idle' && !state.isPlaying) {
      defender.playMocapClip(clip, { loop: true, timeScale: 0.90, fadeIn: 0.45, startTime: 0.5 });
    }
  });
  const tr = t();
  document.getElementById('hud-reaction-line').textContent = tr.boringStatusIdle;
}

function triggerBoringTaunt() {
  state.boringStage = 'taunt';
  state.boringCycleCount++;
  const actor = (state.boringCycleCount % 2 === 1) ? attacker : defender;
  const clipId = resolveClipId({ category: 'taunt', gender: actor.config.gender }) || 'taunt_m';
  loadMocapClip(clipId).then((clip) => {
    if (!clip || state.boringStage !== 'taunt' || state.isPlaying) return;
    actor.playMocapClip(clip, { loop: false, timeScale: 1.0, fadeIn: 0.25 });
    state.boringActionLeft = Math.max(1.8, clip.duration + 0.30);
  });
  state.boringActionLeft = 2.6;
  document.getElementById('hud-reaction-line').textContent = t().boringStatusTaunt;
}

function triggerBoringDance() {
  state.boringStage = 'dance';
  state.boringHasDanced = true;
  state.boringCycleCount++;
  const danceBoth = (state.boringCycleCount % 2 === 0);
  const targets = danceBoth ? [attacker, defender] : [(state.boringCycleCount % 2 === 1 ? attacker : defender)];
  let longest = 5.0;
  targets.forEach((f, idx) => {
    const clipId = resolveClipId({ category: 'dance', gender: f.config.gender }) || 'dance_m';
    loadMocapClip(clipId).then((clip) => {
      if (!clip || state.boringStage !== 'dance' || state.isPlaying) return;
      f.playMocapClip(clip, { loop: false, timeScale: 1.0, fadeIn: 0.30, startTime: idx * 0.2 });
      if (clip.duration + 0.35 > longest) {
        longest = clip.duration + 0.35;
        state.boringActionLeft = longest;
      }
    });
  });
  state.boringActionLeft = longest;
  document.getElementById('hud-reaction-line').textContent = t().boringStatusDance;
}

function updateBoringMode(dt) {
  if (!state.boringModeEnabled) return;
  // Don't tick Boring Mode on splash screen, during active playback, during intro fly-in, or on Fighters tab
  if (!splashEl.classList.contains('hidden') || state.isPlaying || state.introFlyIn?.active || state.activeTab !== 'dojo') {
    return;
  }

  state.inactivitySec += dt * boringTimeScale;

  // Thresholds: 60s (1 min) -> bored idle + occasional taunts; 120s (2 min) -> occasional spontaneous dances!
  if (state.inactivitySec < 60) {
    return;
  }

  if (state.boringStage === 'none') {
    state.boringStage = 'idle';
    state.boringEventTimer = 8.0 / boringTimeScale;
    playBoredIdlePair();
    return;
  }

  if (state.boringStage === 'taunt' || state.boringStage === 'dance') {
    state.boringActionLeft -= dt;
    if (state.boringActionLeft <= 0) {
      state.boringStage = 'idle';
      state.boringEventTimer = (8.0 + Math.random() * 5.0) / boringTimeScale;
      playBoredIdlePair();
    }
    return;
  }

  // Currently in bored idle -> wait for next spontaneous taunt (1m+) or dance (2m+)
  state.boringEventTimer -= dt;
  if (state.boringEventTimer <= 0) {
    if (state.inactivitySec >= 120 && (!state.boringHasDanced || Math.random() < 0.70)) {
      triggerBoringDance();
    } else {
      triggerBoringTaunt();
    }
  }
}

function preloadComboClips(combo) {
  if (!combo) return;
  if (combo.bakedComboId) {
    loadPairedCombo(combo.bakedComboId).then((loaded) => {
      if (loaded) positionFightersByReach();
    });
  }
  loadAnimationManifest().then(() => {
    for (const st of combo.steps) {
      const aId = resolveClipId({ strike: st.strike, gender: attacker.config.gender });
      if (aId) loadMocapClip(aId);
      const dId = resolveClipId({ reaction: st.reaction, gender: defender.config.gender });
      if (dId) loadMocapClip(dId);
    }
  });
}

// Reset Boring Mode inactivity on any real user interaction
for (const evtName of ['pointerdown', 'keydown', 'touchstart', 'wheel']) {
  window.addEventListener(evtName, (e) => {
    if (!splashEl.classList.contains('hidden')) return;
    if (e.target && e.target.closest && (e.target.closest('#btn-boring-mode') || e.target.closest('#chk-boring-mode') || e.target.closest('#m-chk-boring-mode'))) {
      return;
    }
    markUserActivity();
  }, { passive: true });
}

document.getElementById('btn-aim-spots').addEventListener('click', () => setAimSpotsEnabled(!state.aimSpotsEnabled));
document.getElementById('chk-aim-spots').addEventListener('change', (e) => setAimSpotsEnabled(e.target.checked));
document.getElementById('m-chk-aim-spots')?.addEventListener('change', (e) => setAimSpotsEnabled(e.target.checked));

document.getElementById('btn-ghost-arms').addEventListener('click', () => setDefenderGhostArms(!state.defenderGhostArms));
document.getElementById('chk-ghost-arms').addEventListener('change', (e) => setDefenderGhostArms(e.target.checked));
document.getElementById('m-chk-ghost-arms')?.addEventListener('change', (e) => setDefenderGhostArms(e.target.checked));

document.getElementById('btn-boring-mode')?.addEventListener('click', () => setBoringModeEnabled(!state.boringModeEnabled));
document.getElementById('chk-boring-mode')?.addEventListener('change', (e) => setBoringModeEnabled(e.target.checked));
document.getElementById('m-chk-boring-mode')?.addEventListener('change', (e) => setBoringModeEnabled(e.target.checked));

// Mobile / PC view mode links (work both as URLs ?mode=pc / ?mode=mobile and instant SPA toggles!)
document.getElementById('link-pc-version')?.addEventListener('click', (e) => {
  e.preventDefault();
  setViewMode('pc');
});
document.getElementById('link-mobile-version')?.addEventListener('click', (e) => {
  e.preventDefault();
  setViewMode('mobile');
});

document.getElementById('btn-mobile-options')?.addEventListener('click', () => {
  const drawer = document.getElementById('mobile-quick-drawer');
  const btn = document.getElementById('btn-mobile-options');
  if (!drawer) return;
  const open = drawer.classList.toggle('hidden');
  btn?.classList.toggle('active', !open);
  setTimeout(resizeRenderer, 15);
});

document.getElementById('btn-mirror').addEventListener('click', () => {
  state.mirrorMode = !state.mirrorMode;
  container.classList.toggle('mirrored', state.mirrorMode);
  document.getElementById('btn-mirror').classList.toggle('active', state.mirrorMode);
  document.getElementById('mirror-banner').classList.toggle('hidden', !state.mirrorMode);
  document.getElementById('lbl-mirror').textContent = state.mirrorMode ? t().mirrorActive : t().mirrorMode;
  if (state.mirrorMode) setCameraPreset('mirror');
});

document.getElementById('btn-trails').addEventListener('click', () => {
  state.trailsEnabled = !state.trailsEnabled;
  vfx.enabled = state.trailsEnabled;
  if (!state.trailsEnabled) vfx.clearTrail();
  document.getElementById('btn-trails').classList.toggle('active', state.trailsEnabled);
  document.getElementById('lbl-trails').textContent = state.trailsEnabled ? t().trailsOn : t().trailsOff;
});

document.getElementById('btn-sfx').addEventListener('click', () => {
  state.sfxEnabled = !state.sfxEnabled;
  sound.sfxEnabled = state.sfxEnabled;
  document.getElementById('btn-sfx').classList.toggle('active', state.sfxEnabled);
  document.getElementById('lbl-sfx').textContent = state.sfxEnabled ? t().soundOn : t().soundOff;
});

document.getElementById('btn-lang-toggle').addEventListener('click', () => {
  state.lang = state.lang === 'nl' ? 'en' : 'nl';
  applyLanguage();
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam));
});

document.querySelectorAll('#discipline-filters .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.disciplineFilter = btn.dataset.disc;
    document.querySelectorAll('#discipline-filters .pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
    state.comboIndex = 0;
    refreshComboDropdown();
    resetPlayback();
    renderCurrentComboDetails();
  });
});

document.querySelectorAll('#difficulty-filters .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.difficultyFilter = btn.dataset.diff;
    document.querySelectorAll('#difficulty-filters .pill-btn').forEach((b) => b.classList.toggle('active-amber', b === btn));
    state.comboIndex = 0;
    refreshComboDropdown();
    resetPlayback();
    renderCurrentComboDetails();
  });
});

function selectComboIndex(idx) {
  state.comboIndex = idx;
  const sel = document.getElementById('combo-select');
  const mSel = document.getElementById('mobile-combo-select');
  if (sel) sel.value = String(idx);
  if (mSel) mSel.value = String(idx);
  resetPlayback();
  renderCurrentComboDetails();
}

document.getElementById('combo-select').addEventListener('change', (e) => {
  selectComboIndex(Number(e.target.value));
});
document.getElementById('mobile-combo-select')?.addEventListener('change', (e) => {
  selectComboIndex(Number(e.target.value));
});

document.getElementById('btn-prev-combo').addEventListener('click', () => {
  selectComboIndex((state.comboIndex - 1 + state.filteredCombos.length) % state.filteredCombos.length);
});

document.getElementById('btn-next-combo').addEventListener('click', () => {
  selectComboIndex((state.comboIndex + 1) % state.filteredCombos.length);
});

function togglePlayPause() {
  if (state.isPlaying) {
    setPlaying(false);
  } else if (state.stepProgress > 0 && state.stepProgress < 1) {
    setPlaying(true);
  } else {
    startComboPlayback();
  }
}

document.getElementById('btn-play').addEventListener('click', togglePlayPause);
document.getElementById('btn-mobile-play')?.addEventListener('click', togglePlayPause);

document.getElementById('btn-loop').addEventListener('click', () => {
  state.loopEnabled = !state.loopEnabled;
  document.getElementById('btn-loop').classList.toggle('active', state.loopEnabled);
});

document.getElementById('btn-step-prev').addEventListener('click', () => {
  const combo = getCurrentCombo();
  const nextIdx = (state.stepIndex - 1 + combo.steps.length) % combo.steps.length;
  playSingleStep(nextIdx);
});

document.getElementById('btn-step-next').addEventListener('click', () => {
  const combo = getCurrentCombo();
  const nextIdx = state.isPlaying || state.stepProgress > 0
    ? (state.stepIndex + 1) % combo.steps.length
    : 0;
  playSingleStep(nextIdx);
});

document.getElementById('btn-reset-pose').addEventListener('click', resetPlayback);

document.getElementById('slider-intensity').addEventListener('input', (e) => {
  state.intensity = Number(e.target.value) / 100;
  updateSliderDisplays();
});

document.getElementById('slider-speed').addEventListener('input', (e) => {
  state.speed = Number(e.target.value);
  updateSliderDisplays();
});
document.getElementById('m-slider-speed')?.addEventListener('input', (e) => {
  state.speed = Number(e.target.value);
  updateSliderDisplays();
});

document.querySelectorAll('.speed-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.speed = Number(btn.dataset.speed);
    updateSliderDisplays();
  });
});

document.getElementById('slider-strike-delay').addEventListener('input', (e) => {
  state.strikeDelaySec = Number(e.target.value);
  updateSliderDisplays();
});
document.getElementById('m-slider-delay')?.addEventListener('input', (e) => {
  state.strikeDelaySec = Number(e.target.value);
  updateSliderDisplays();
});

document.querySelectorAll('.delay-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.strikeDelaySec = Number(btn.dataset.delay);
    updateSliderDisplays();
  });
});

document.getElementById('btn-stance-ortho').addEventListener('click', () => {
  attacker.updateConfig({ stance: 'orthodox' });
  syncQuickStanceUI();
  syncFighterEditorUI();
});

document.getElementById('btn-stance-south').addEventListener('click', () => {
  attacker.updateConfig({ stance: 'southpaw' });
  syncQuickStanceUI();
  syncFighterEditorUI();
});

document.getElementById('edit-attacker-btn').addEventListener('click', () => {
  state.editingFighter = 'attacker';
  syncFighterEditorUI();
});
document.getElementById('edit-defender-btn').addEventListener('click', () => {
  state.editingFighter = 'defender';
  syncFighterEditorUI();
});

document.getElementById('f-avatar').addEventListener('change', (e) => {
  const id = e.target.value;
  const meta = AVATAR_CATALOG.find((a) => a.id === id);
  const partial = { avatarId: id };
  if (meta && id !== 'procedural') {
    partial.gender = meta.defaultGender;
    partial.heightCm = meta.defaultHeightCm || STANDARD_HEIGHT_CM;
  }
  updateEditedFighter(partial);
});

document.getElementById('f-name').addEventListener('input', (e) => {
  getEditedFighter().config.name = e.target.value;
});

document.getElementById('f-preset').addEventListener('change', (e) => {
  const p = FIGHTER_PRESETS[e.target.value];
  if (p) {
    updateEditedFighter(p);
    e.target.value = '';
  }
});

function setEditedGender(targetGender) {
  const cfg = getEditedFighter().config;
  const partial = { gender: targetGender };
  const meta = AVATAR_CATALOG.find((a) => a.id === cfg.avatarId);
  if (meta && meta.id !== 'procedural' && meta.defaultGender !== targetGender && meta.counterpart) {
    partial.avatarId = meta.counterpart;
  }
  updateEditedFighter(partial);
}

document.getElementById('f-gender-male').addEventListener('click', () => setEditedGender('male'));
document.getElementById('f-gender-female').addEventListener('click', () => setEditedGender('female'));
document.getElementById('f-stance-ortho').addEventListener('click', () => updateEditedFighter({ stance: 'orthodox' }));
document.getElementById('f-stance-south').addEventListener('click', () => updateEditedFighter({ stance: 'southpaw' }));

document.getElementById('f-height').addEventListener('input', (e) => {
  updateEditedFighter({ heightCm: Number(e.target.value) });
});
document.getElementById('f-weight').addEventListener('change', (e) => {
  updateEditedFighter({ weightClass: e.target.value });
});
document.getElementById('f-hairstyle').addEventListener('change', (e) => {
  updateEditedFighter({ hairStyle: e.target.value });
});

window.addEventListener('keydown', (e) => {
  if (!splashEl.classList.contains('hidden')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlayPause();
  } else if (e.code === 'ArrowRight') {
    document.getElementById('btn-step-next').click();
  } else if (e.code === 'ArrowLeft') {
    document.getElementById('btn-step-prev').click();
  }
});

// =========================================================================
// MAIN 3D PHYSICS, IK AIMING & ANIMATION LOOP
// =========================================================================
let lastTime = performance.now();
const _aimTarget = new THREE.Vector3();
const _attackerShoulderPos = new THREE.Vector3();
const _aimBackOff = new THREE.Vector3();

function updateHudForStep(step, showImpactBadge, detectedZone = null) {
  const tr = t();
  const { weightRatio } = getPhysicsMetrics();
  const effectivePower = state.intensity * weightRatio;
  let badgeHtml = '';

  if (showImpactBadge) {
    const isBlocked = !state.defenderGhostArms && (detectedZone === 'guard' || step.impact === 'block');
    if (isBlocked) {
      badgeHtml = `<span class="impact-badge block">${tr.impactBlocked}</span>`;
    } else if (step.impact === 'evade') {
      badgeHtml = `<span class="impact-badge evade">${tr.impactEvade}</span>`;
    } else if (effectivePower >= 0.85) {
      badgeHtml = `<span class="impact-badge heavy">${tr.impactHeavy}</span>`;
    } else {
      badgeHtml = `<span class="impact-badge clean">${tr.impactClean}</span>`;
    }
  }

  document.getElementById('hud-strike-name').innerHTML = `${step.label[state.lang]}${badgeHtml}`;
  document.getElementById('hud-reaction-line').textContent =
    tr.reactionLabels[step.reaction] || tr.reactionLabels.none;

  const targetName = tr.targetNames[step.target] || step.target;
  if (step.impact === 'evade') {
    document.getElementById('hud-target-line').textContent = '';
  } else if (detectedZone && tr.collisionZones[detectedZone]) {
    document.getElementById('hud-target-line').textContent =
      `🎯 ${tr.aimTargetPrefix}: ${targetName}  •  ${tr.collisionPrefix}: ${tr.collisionZones[detectedZone]}`;
  } else {
    document.getElementById('hud-target-line').textContent = `🎯 ${tr.aimTargetPrefix}: ${targetName}`;
  }
}

/**
 * Applies physical IK aiming + swept-sphere guard/body stop + post-IK glove depenetration.
 * When `state.defenderGhostArms` is enabled, defender arms/gloves are ignored so punches pass right through!
 */
function applyPhysicalStrikeAndDepenetration(step, meta, ikWeight) {
  const colOpts = { ignoreDefenderArms: state.defenderGhostArms };
  let leadPole = 'straight';
  let rearPole = 'straight';

  if (ikWeight > 0.01 && step.impact !== 'evade') {
    if (meta.useArmIK) {
      const { targetPos } = resolvePhysicalStrikeTarget(attacker, defender, step, colOpts);
      attacker.solveArmIK(step.limb, targetPos, ikWeight, meta.poleHint);
      if (step.limb === 'leadGlove') leadPole = meta.poleHint;
      else rearPole = meta.poleHint;
    } else if (meta.isKick) {
      const kickAim = defender.getWorldMarker(step.target);
      attacker.adjustKickElevation(step.limb, kickAim, ikWeight);
    }
  }

  // Enforce depenetration (skips defender guard gloves & forearms when ghost arms pass-through is ON!)
  resolveGloveDepenetration(attacker, defender, leadPole, rearPole, colOpts);
}

const _prevWeaponPos = new THREE.Vector3();
const _currWeaponPos = new THREE.Vector3();
const _strikeVelDir = new THREE.Vector3(1, 0, 0);
let _hasPrevWeaponPos = false;

function smoothstep01(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

/**
 * Applies scrubbed 60 FPS Blender-retargeted Mixamo/MotionSmith MoCap clip onto Orthodox attacker
 * (and defender reactions) with silky cubic ease-in/ease-out synchronized to the actual step end,
 * eliminating any 1-frame snap and seamlessly falling back to procedural for remaining kicks/Southpaw!
 */
function applyCombatMocapIfAvailable(step, u, meta) {
  const atkClipId = attacker.config.stance === 'orthodox'
    ? resolveClipId({ strike: step.strike, gender: attacker.config.gender })
    : null;
  const atkClip = atkClipId ? getCachedMocapClip(atkClipId) : null;
  if (atkClipId && !atkClip) loadMocapClip(atkClipId);

  if (atkClip) {
    const hitGuard = state.collisionZone === 'guard';
    const retractWin = hitGuard ? 0.25 : (meta?.isKick ? 0.48 : 0.36);
    const expectedEndU = meta?.isKick ? 0.92 : 0.82;
    const effectiveEndU = (state.collisionU !== null && step.impact !== 'evade')
      ? Math.min(1.0, state.collisionU + retractWin)
      : expectedEndU;

    // Continuous piecewise-linear clip progress [0..0.995] — ZERO jump when collisionU triggers!
    let clipU;
    if (state.collisionU !== null && step.impact !== 'evade' && u >= state.collisionU) {
      const clipAtHit = Math.min(0.82, state.collisionU / expectedEndU);
      const postFrac = Math.min(1, (u - state.collisionU) / Math.max(0.12, effectiveEndU - state.collisionU));
      clipU = clipAtHit + postFrac * (0.995 - clipAtHit);
    } else {
      clipU = Math.min(0.995, u / expectedEndU);
    }

    let blend = 1.0;
    if (u < 0.13) {
      blend = smoothstep01(u / 0.13);
    }
    // Smoothly dissolve back to fighting guard over the last 0.18 before the step actually ends!
    const fadeStartU = Math.max(0.25, effectiveEndU - (hitGuard ? 0.20 : 0.18));
    if (u > fadeStartU) {
      blend *= 1.0 - smoothstep01((u - fadeStartU) / Math.max(0.08, effectiveEndU - fadeStartU));
    }

    attacker.setScrubbedMocapClip(atkClip, clipU, blend);
  } else {
    attacker.stopMocapClip(0.18);
  }

  // Defender MoCap hit/block reaction clip on Orthodox defender when real contact occurs
  const defClipId = (defender.config.stance === 'orthodox' && state.collisionU !== null && step.impact !== 'evade')
    ? resolveClipId({ reaction: step.reaction, gender: defender.config.gender })
    : null;
  const defClip = defClipId ? getCachedMocapClip(defClipId) : null;
  if (defClipId && !defClip) loadMocapClip(defClipId);

  if (defClip && state.collisionU !== null && u >= state.collisionU) {
    const reactDur = 0.34;
    const tR = Math.min(1, (u - state.collisionU) / reactDur);
    let blend = 1.0;
    if (tR < 0.18) blend = smoothstep01(tR / 0.18);
    else if (tR > 0.65) blend = 1.0 - smoothstep01((tR - 0.65) / 0.35);
    const isSetup = (step.impact === 'block') || (step.strike === 'jab' || step.strike === 'body_jab');
    defender.setScrubbedMocapClip(defClip, tR * 0.78, blend * (isSetup ? 0.55 : 0.90));
  } else {
    defender.stopMocapClip(0.18);
  }
}

function getPairedContactWorldPos(step) {
  const b = defender.skinnedAvatar?.bones;
  if (b) {
    const out = new THREE.Vector3();
    if (step.target === 'leadThigh' && b['Bip01 L Thigh'] && b['Bip01 L Calf']) {
      const p1 = b['Bip01 L Thigh'].getWorldPosition(new THREE.Vector3());
      const p2 = b['Bip01 L Calf'].getWorldPosition(new THREE.Vector3());
      return out.addVectors(p1, p2).multiplyScalar(0.5);
    }
    if ((step.target === 'head' || step.target === 'jawRight' || step.target === 'jawLeft') && b['Bip01 Head']) {
      return b['Bip01 Head'].getWorldPosition(out);
    }
    if (b['Bip01 Spine2']) return b['Bip01 Spine2'].getWorldPosition(out);
  }
  return defender.getWorldMarker(step.target);
}

/**
 * Drives BOTH 180cm fighters through a single 85%-Cross calibrated, no-clipping 60 FPS paired 3D combo!
 * Supports 10%..100% slow-mo, step-by-step buttons (1-2-3-4), pause, inter-strike pause, and seamless looping.
 */
function runPairedComboFrame(paired, combo, dt, timeSec, weightRatio) {
  const meta = paired.meta;
  const dur = Math.max(0.01, meta.durationSec);
  const bSteps = meta.steps || [];

  // Keep underlying procedural rig in clean neutral guard so yellow aim-spot discs track accurately
  attacker.applyPose(computeIdlePose(timeSec, 0));
  defender.applyPose(computeIdlePose(timeSec, 1.8));
  solveGroundContact(attacker, false, 0);
  solveGroundContact(defender, false, 0);

  if (state.isPlaying) {
    if (state.loopPauseTimer > 0) {
      state.loopPauseTimer -= dt;
      attacker.setScrubbedMocapClip(paired.attackerClip, 0, 1.0);
      defender.setScrubbedMocapClip(paired.defenderClip, 0, 1.0);
      defender.setActiveAimSpot(null);
      vfx.clearTrail();
      if (state.loopPauseTimer <= 0) {
        positionFightersByReach();
        state.stepIndex = 0;
        state.stepProgress = 0;
        state.interStrikeTimer = 0;
        resetStepTriggers();
        sound.playBellTick(true);
      }
      return;
    }

    if (state.interStrikeTimer > 0) {
      state.interStrikeTimer = Math.max(0, state.interStrikeTimer - dt);
      const bNext = bSteps[state.stepIndex] || bSteps[0];
      const holdNorm = Math.min(0.995, (bNext?.windowStartSec || 0) / dur);
      attacker.setScrubbedMocapClip(paired.attackerClip, holdNorm, 1.0);
      defender.setScrubbedMocapClip(paired.defenderClip, holdNorm, 1.0);
      vfx.clearTrail();
      const nextStep = combo.steps[state.stepIndex];
      if (state.aimSpotsEnabled && nextStep && nextStep.impact !== 'evade') {
        defender.setActiveAimSpot(nextStep.target, timeSec, 0);
      } else {
        defender.setActiveAimSpot(null);
      }
      return;
    }

    const step = combo.steps[state.stepIndex];
    const bStep = bSteps[state.stepIndex] || bSteps[bSteps.length - 1];
    const winStart = bStep ? bStep.windowStartSec : 0;
    const winEnd = bStep ? bStep.windowEndSec : dur;
    const winDur = Math.max(0.18, winEnd - winStart);
    const stepDuration = winDur / Math.max(0.05, state.speed);

    state.stepProgress += dt / stepDuration;
    const u = Math.min(1, state.stepProgress);
    const clipSec = winStart + u * winDur;
    const normT = Math.min(0.998, Math.max(0, clipSec / dur));

    // Synchronized 60 FPS dual-fighter scrub (ZERO clipping, ZERO snap, ZERO foot slide!)
    attacker.setScrubbedMocapClip(paired.attackerClip, normT, 1.0);
    defender.setScrubbedMocapClip(paired.defenderClip, normT, 1.0);

    updateStepHighlight(state.stepIndex);
    const isKick = step.limb === 'rearShin' || step.limb === 'leadShin' || step.limb === 'rearKnee' || step.limb === 'leadFoot';

    // Aim spot visibility
    if (state.aimSpotsEnabled && step.impact !== 'evade' && u < 0.88) {
      defender.setActiveAimSpot(step.target, timeSec, state.impactFlash);
    } else {
      defender.setActiveAimSpot(null);
    }

    // Whoosh sound slightly before impact
    const impactSec = bStep ? bStep.impactSec : (winStart + winDur * 0.45);
    if (clipSec >= Math.max(winStart + 0.04, impactSec - 0.14) && state.whooshFiredForStep !== state.stepIndex) {
      state.whooshFiredForStep = state.stepIndex;
      const isSetup = step.impact === 'block';
      sound.playWhoosh(isKick, isSetup ? state.intensity * 0.65 : state.intensity, attacker.metrics.massKg);
      updateHudForStep(step, false, null);
    }

    // Exact calibrated 3D surface-contact impact trigger!
    if (clipSec >= impactSec && state.impactFiredForStep !== state.stepIndex) {
      state.impactFiredForStep = state.stepIndex;
      state.collisionU = u;
      const isBlock = !state.defenderGhostArms && step.impact === 'block';
      state.collisionZone = isBlock ? 'guard' : (step.target === 'leadThigh' ? 'leadThigh' : 'head');
      state.impactFlash = step.impact === 'evade' ? 0 : (isBlock ? 0.65 : 1.0);
      const soundKind = (state.defenderGhostArms && step.impact === 'block') ? 'punch_head' : step.impact;
      sound.playImpact(soundKind, isBlock ? state.intensity * 0.6 : state.intensity, attacker.metrics.massKg);
      const contactPos = getPairedContactWorldPos(step);
      vfx.spawnImpact(contactPos, soundKind, state.intensity, weightRatio);
      updateHudForStep(step, true, state.collisionZone);
    }

    // Advance cleanly to next step (0.0s delay = 100% seamless continuous movie!)
    if (state.stepProgress >= 1) {
      vfx.clearTrail();
      if (state.singleStepMode) {
        setPlaying(false);
        state.stepProgress = 0;
      } else if (state.stepIndex < combo.steps.length - 1) {
        state.stepIndex++;
        state.stepProgress = 0;
        state.collisionU = null;
        state.collisionZone = null;
        state.interStrikeTimer = state.strikeDelaySec;
      } else if (state.loopEnabled) {
        state.loopPauseTimer = Math.max(0.45, state.strikeDelaySec + 0.45);
        updateStepHighlight(-1);
        document.getElementById('hud-reaction-line').textContent = t().loopCountdown;
        sound.playBellTick(false);
      } else {
        setPlaying(false);
        state.stepIndex = 0;
        state.stepProgress = 0;
        updateStepHighlight(-1);
      }
    }
  } else if (state.stepProgress > 0 && state.stepProgress < 1) {
    // Paused mid-strike: hold exact paired 60 FPS frame!
    const step = combo.steps[state.stepIndex];
    const bStep = bSteps[state.stepIndex] || bSteps[0];
    const clipSec = bStep.windowStartSec + state.stepProgress * (bStep.windowEndSec - bStep.windowStartSec);
    const normT = Math.min(0.998, Math.max(0, clipSec / dur));
    attacker.setScrubbedMocapClip(paired.attackerClip, normT, 1.0);
    defender.setScrubbedMocapClip(paired.defenderClip, normT, 1.0);
    if (state.aimSpotsEnabled && step && step.impact !== 'evade') {
      defender.setActiveAimSpot(step.target, timeSec, 0);
    } else {
      defender.setActiveAimSpot(null);
    }
  } else {
    // Idle in calibrated orthodox guard (frame 0) so pressing Play starts with ZERO jump!
    attacker.setScrubbedMocapClip(paired.attackerClip, 0, 1.0);
    defender.setScrubbedMocapClip(paired.defenderClip, 0, 1.0);
    if (state.aimSpotsEnabled && state.activeTab === 'dojo' && state.boringStage === 'none' && !state.introFlyIn?.active) {
      const previewIdx = state.hoveredStepIndex >= 0 ? state.hoveredStepIndex : 0;
      const previewStep = combo.steps[previewIdx];
      if (previewStep && previewStep.impact !== 'evade') {
        defender.setActiveAimSpot(previewStep.target, timeSec, 0);
      } else {
        defender.setActiveAimSpot(null);
      }
    } else {
      defender.setActiveAimSpot(null);
    }
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  if (state.impactFlash > 0) {
    state.impactFlash = Math.max(0, state.impactFlash - dt * 3.5);
  }

  // Subtle background heavy bag sway
  dojo.bagGroup.rotation.z = Math.sin(timeSec * 1.1) * 0.03;
  dojo.bag2.rotation.z = Math.cos(timeSec * 0.9) * 0.025;

  // Arcade 360° camera fly-in intro takes priority over preset lerp
  const inFlyIn = updateArcadeIntroFlyIn(dt);
  if (!inFlyIn && camLerpGoal) {
    camera.position.lerp(camLerpGoal.pos, Math.min(1, dt * 6));
    controls.target.lerp(camLerpGoal.target, Math.min(1, dt * 6));
    if (camera.position.distanceTo(camLerpGoal.pos) < 0.015) camLerpGoal = null;
  }

  // Tick Boring Mode inactivity timer (1 min -> bored idle/taunts, 2 min -> spontaneous dances!)
  updateBoringMode(dt);

  const combo = getCurrentCombo();
  const { weightRatio } = getPhysicsMetrics();
  const colOpts = { ignoreDefenderArms: state.defenderGhostArms };
  // Time-scale Verlet physics smoothly with slow-motion playback so hair & whiplash look cinematic!
  const verletDt = state.isPlaying ? dt * Math.max(0.22, Math.min(1.25, state.speed)) : dt;

  // Check if this combo uses our Offline-Calibrated Paired 3D Combo Pipeline (Zero Clipping, 60 FPS!)
  const paired = getActivePairedCombo(combo);
  const usePairedMode = Boolean(paired && state.activeTab === 'dojo' && state.boringStage === 'none' && !inFlyIn);

  if (usePairedMode) {
    runPairedComboFrame(paired, combo, dt, timeSec, weightRatio);
  } else if (state.isPlaying) {
    if (state.loopPauseTimer > 0) {
      state.loopPauseTimer -= dt;
      _hasPrevWeaponPos = false;
      attacker.stopMocapClip(0.14);
      defender.stopMocapClip(0.14);
      attacker.applyPose(computeIdlePose(timeSec, 0));
      defender.applyPose(computeIdlePose(timeSec, 1.8));
      attacker.applyActiveRagdollOffsets();
      defender.applyActiveRagdollOffsets();
      solveGroundContact(attacker, false, dt);
      solveGroundContact(defender, false, dt);
      resolveBodySeparation(attacker, defender);
      resolveGloveDepenetration(attacker, defender, 'straight', 'straight', colOpts);
      defender.setActiveAimSpot(null);
      vfx.clearTrail();

      if (state.loopPauseTimer <= 0) {
        // Every loop starts completely fresh, identical to pressing the Reset button!
        resetFightersToStance();
        state.stepIndex = 0;
        state.stepProgress = 0;
        state.interStrikeTimer = 0;
        resetStepTriggers();
        vfx.clearTrail();
        defender.setActiveAimSpot(null);
        sound.playBellTick(true);
      }
    } else if (state.interStrikeTimer > 0) {
      // User-controlled real-time pause between consecutive strikes (independent of slow-mo speed!)
      state.interStrikeTimer = Math.max(0, state.interStrikeTimer - dt);
      _hasPrevWeaponPos = false;
      attacker.stopMocapClip(0.12);
      defender.stopMocapClip(0.12);
      attacker.applyPose(computeIdlePose(timeSec, 0));
      defender.applyPose(computeIdlePose(timeSec, 1.8));
      attacker.applyActiveRagdollOffsets();
      defender.applyActiveRagdollOffsets();
      solveGroundContact(attacker, false, dt);
      solveGroundContact(defender, false, dt);
      resolveBodySeparation(attacker, defender);
      resolveGloveDepenetration(attacker, defender, 'straight', 'straight', colOpts);
      vfx.clearTrail();
      const nextStep = combo.steps[state.stepIndex];
      if (state.aimSpotsEnabled && nextStep && nextStep.impact !== 'evade') {
        defender.setActiveAimSpot(nextStep.target, timeSec, 0);
      } else {
        defender.setActiveAimSpot(null);
      }
    } else {
      const step = combo.steps[state.stepIndex];
      const fighterSpeedMul = attacker.metrics.speedMul || 1.0;
      const stepDuration = Math.max(0.24, step.duration / (state.speed * fighterSpeedMul));

      state.stepProgress += dt / stepDuration;
      const u = Math.min(1, state.stepProgress);

      // Tactical setup/distraction strikes (jabs or mid-combo setup shots) use snappier, lighter recoil
      const isSetupStrike = (step.impact === 'block') ||
        ((step.strike === 'jab' || step.strike === 'body_jab') && state.stepIndex < combo.steps.length - 1);

      // Natural step-in boost so even shorter-armed fighters genuinely reach & physically touch the target!
      const reachDeficit = Math.max(0, (defender.metrics.reachM || 0.72) - (attacker.metrics.reachM || 0.72));
      const reachBoostZ = Math.min(0.24, 0.06 + reachDeficit * 0.95);

      // 1. Evaluate base keyframe poses (3-phase kinetic chain + guard bounce-back / clean follow-through!)
      const { attackerPose, defenderPose, meta, ikWeight } = evaluateStepPoses(step, u, timeSec, {
        intensity: state.intensity,
        weightRatio,
        collisionU: state.collisionU,
        collisionZone: state.collisionZone,
        isSetupStrike,
        reachBoostZ
      });

      attacker.applyPose(attackerPose);
      defender.applyPose(defenderPose);

      // 2. Layer live Verlet Active Ragdoll directional whiplash & per-arm guard recoil!
      attacker.applyActiveRagdollOffsets();
      defender.applyActiveRagdollOffsets();

      // 3. Body-to-Body Torso Collision Separation
      resolveBodySeparation(attacker, defender);

      // 4. 2-Point Ball+Heel Grounding & Anti-Moonwalk Leg IK Solver!
      const isAirborneLeap = meta.allowAirborne && u > 0.30 && u < 0.68;
      solveGroundContact(attacker, isAirborneLeap, dt);
      solveGroundContact(defender, false, dt);

      // 5. Swept-Sphere Physical IK Aiming + True Physical Contact Stop (or Ghost Pass-Through!)
      applyPhysicalStrikeAndDepenetration(step, meta, ikWeight);

      // 5b. Hybrid Mixamo/MotionSmith MoCap clip overlay when available (auto-falls back to procedural for remaining kicks/southpaw!)
      applyCombatMocapIfAvailable(step, u, meta);

      // Track live 3D weapon velocity direction so Verlet Active Ragdoll impulses match exact strike angle!
      _currWeaponPos.copy(attacker.getWorldMarker(step.limb));
      if (_hasPrevWeaponPos && _currWeaponPos.distanceToSquared(_prevWeaponPos) > 1e-7) {
        _strikeVelDir.subVectors(_currWeaponPos, _prevWeaponPos).normalize();
      } else {
        _strikeVelDir.set(1, 0, 0);
      }
      _prevWeaponPos.copy(_currWeaponPos);
      _hasPrevWeaponPos = true;

      updateStepHighlight(state.stepIndex);

      // 6. Show glowing yellow aim spot ("gele vlek") on defender's intended target
      if (state.aimSpotsEnabled && step.impact !== 'evade' && u < 0.85) {
        defender.setActiveAimSpot(step.target, timeSec, state.impactFlash);
      } else {
        defender.setActiveAimSpot(null);
      }

      // 7. Motion trail during forward extension (clears immediately once retracting after contact!)
      const isRetractingAfterHit = state.collisionU !== null && u > state.collisionU + (state.collisionZone === 'guard' ? 0.01 : 0.06);
      if (u >= 0.24 && u <= 0.68 && !isRetractingAfterHit && step.impact !== 'evade') {
        vfx.pushTrailPoint(_currWeaponPos, meta.isKick);
      } else {
        vfx.clearTrail();
      }

      // 8. Strike whoosh sound (fires as arm whip begins in Phase 3)
      if (u >= 0.25 && state.whooshFiredForStep !== state.stepIndex) {
        state.whooshFiredForStep = state.stepIndex;
        sound.playWhoosh(meta.isKick, isSetupStrike ? state.intensity * 0.65 : state.intensity, attacker.metrics.massKg);
        updateHudForStep(step, false, null);
      }

      // 9. Strict Real-Time 3D Physical Collision Detection (NO phantom air-hits!)
      if (state.impactFiredForStep !== state.stepIndex && u >= 0.22 && u <= 0.66) {
        const col = detectStrikeCollision(attacker, defender, step, colOpts);
        const triggerByContact = col.hit;
        const triggerEvade = step.impact === 'evade' && u >= 0.48;

        if (triggerByContact || triggerEvade) {
          state.impactFiredForStep = state.stepIndex;
          state.collisionU = u;
          state.collisionZone = col.hit ? col.zone : null;
          state.impactFlash = step.impact === 'evade' ? 0 : (isSetupStrike ? 0.65 : 1.0);

          const hitGuardPhysically = !state.defenderGhostArms && col.hit && col.zone === 'guard';
          const strikeIntensity = isSetupStrike ? state.intensity * 0.50 : state.intensity;
          const setupPowerScale = isSetupStrike ? 0.45 : 1.0;
          const effectivePower = (0.45 + state.intensity * 0.90) * Math.pow(weightRatio, 0.72) * setupPowerScale;

          // Inject directional Verlet Active Ragdoll impulse ONLY on genuine physical contact!
          if (step.impact !== 'evade') {
            const verletZone = hitGuardPhysically
              ? (col.guardSide === 'R' ? 'guardR' : 'guardL')
              : (col.zone || (step.target === 'jawRight' || step.target === 'jawLeft' ? 'head' : step.target));
            defender.applyVerletImpact(verletZone, _strikeVelDir, effectivePower);
          }

          let soundKind = hitGuardPhysically ? 'block' : step.impact;
          if (state.defenderGhostArms && soundKind === 'block') {
            soundKind = (step.target === 'liver' || step.target === 'body') ? 'punch_body' : 'punch_head';
          }
          sound.playImpact(soundKind, strikeIntensity, attacker.metrics.massKg);

          const contactPos = col.contactPoint || defender.getWorldMarker(step.target);
          vfx.spawnImpact(contactPos, soundKind, strikeIntensity, weightRatio);
          updateHudForStep(step, true, state.collisionZone);
        }
      }

      // 10. Advance step once strike + retraction completes (guard hits snap straight back immediately!)
      const hitGuardDone = state.collisionZone === 'guard';
      const retractDoneWindow = hitGuardDone ? 0.25 : (meta.isKick ? 0.48 : 0.36);
      const doneAfterRetract = state.collisionU !== null && step.impact !== 'evade' && u >= Math.min(1.0, state.collisionU + retractDoneWindow);
      if (state.stepProgress >= 1 || doneAfterRetract) {
        vfx.clearTrail();
        _hasPrevWeaponPos = false;
        attacker.stopMocapClip(0.12);
        defender.stopMocapClip(0.12);
        if (state.singleStepMode) {
          setPlaying(false);
          state.stepProgress = 0;
        } else if (state.stepIndex < combo.steps.length - 1) {
          state.stepIndex++;
          state.stepProgress = 0;
          state.collisionU = null;
          state.collisionZone = null;
          // After a kick/low-kick, guarantee at least 0.20s guard settle so hips & feet square up before the next punch
          state.interStrikeTimer = meta.isKick ? Math.max(state.strikeDelaySec, 0.20) : state.strikeDelaySec;
        } else if (state.loopEnabled) {
          state.loopPauseTimer = Math.max(0.45, state.strikeDelaySec + 0.45);
          updateStepHighlight(-1);
          document.getElementById('hud-reaction-line').textContent = t().loopCountdown;
          sound.playBellTick(false);
        } else {
          setPlaying(false);
          state.stepIndex = 0;
          state.stepProgress = 0;
          updateStepHighlight(-1);
        }
      }
    }
  } else {
    _hasPrevWeaponPos = false;
    // Idle or Paused in mid-strike
    if (state.stepProgress > 0 && state.stepProgress < 1) {
      const step = combo.steps[state.stepIndex];
      const u = state.stepProgress;
      const isSetupStrike = (step.impact === 'block') ||
        ((step.strike === 'jab' || step.strike === 'body_jab') && state.stepIndex < combo.steps.length - 1);
      const reachDeficit = Math.max(0, (defender.metrics.reachM || 0.72) - (attacker.metrics.reachM || 0.72));
      const reachBoostZ = Math.min(0.24, 0.06 + reachDeficit * 0.95);
      const { attackerPose, defenderPose, meta, ikWeight } = evaluateStepPoses(step, u, timeSec, {
        intensity: state.intensity,
        weightRatio,
        collisionU: state.collisionU,
        collisionZone: state.collisionZone,
        isSetupStrike,
        reachBoostZ
      });
      attacker.applyPose(attackerPose);
      defender.applyPose(defenderPose);
      attacker.applyActiveRagdollOffsets();
      defender.applyActiveRagdollOffsets();
      resolveBodySeparation(attacker, defender);
      solveGroundContact(attacker, meta.allowAirborne && u > 0.30 && u < 0.68, 0);
      solveGroundContact(defender, false, 0);
      applyPhysicalStrikeAndDepenetration(step, meta, ikWeight);
      applyCombatMocapIfAvailable(step, u, meta);
      if (state.aimSpotsEnabled && step.impact !== 'evade') {
        defender.setActiveAimSpot(step.target, timeSec, 0);
      } else {
        defender.setActiveAimSpot(null);
      }
    } else {
      attacker.applyPose(computeIdlePose(timeSec, 0));
      defender.applyPose(computeIdlePose(timeSec, 1.8));
      attacker.applyActiveRagdollOffsets();
      defender.applyActiveRagdollOffsets();
      resolveBodySeparation(attacker, defender);
      solveGroundContact(attacker, false, dt);
      solveGroundContact(defender, false, dt);
      resolveGloveDepenetration(attacker, defender, 'straight', 'straight', colOpts);

      if (state.aimSpotsEnabled && state.activeTab === 'dojo' && state.boringStage === 'none' && !state.introFlyIn?.active) {
        const previewIdx = state.hoveredStepIndex >= 0 ? state.hoveredStepIndex : 0;
        const previewStep = combo.steps[previewIdx];
        if (previewStep && previewStep.impact !== 'evade') {
          defender.setActiveAimSpot(previewStep.target, timeSec, 0);
        } else {
          defender.setActiveAimSpot(null);
        }
      } else {
        defender.setActiveAimSpot(null);
      }
    }
  }

  // Step Verlet Active Ragdoll springs & real-time AnimationMixer (Intro / Boring Mode)!
  const isPausedMidStrike = !state.isPlaying && state.stepProgress > 0 && state.stepProgress < 1;
  if (!isPausedMidStrike) {
    attacker.updateVerlet(verletDt);
    defender.updateVerlet(verletDt);
    attacker.updateMocap(dt);
    defender.updateMocap(dt);
  }

  // Retarget realistic Rocketbox SkinnedMesh bones from our solved IK/physics/Verlet/MoCap skeleton!
  attacker.syncSkinnedAvatar();
  defender.syncSkinnedAvatar();

  const shakeVec = vfx.update(dt, camera);
  if (!inFlyIn) controls.update();

  if (shakeVec) {
    camera.position.add(shakeVec);
    renderer.render(scene, camera);
    camera.position.sub(shakeVec);
  } else {
    renderer.render(scene, camera);
  }
}

// Initial bootstrap
setDefenderGhostArms(state.defenderGhostArms);
setBoringModeEnabled(state.boringModeEnabled);
applyLanguage();
syncQuickStanceUI();
applyViewMode();
preloadEssentialClips().then(() => preloadComboClips(getCurrentCombo()));
requestAnimationFrame(animate);
