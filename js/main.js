import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { TRANSLATIONS, WEIGHT_CLASSES, HAIR_STYLES, cmToFeetInches } from './i18n.js';
import { COMBINATIONS } from './combos.js';
import { SoundEngine } from './audio.js';
import { startWavingFlags } from './flags.js';
import { buildDojoEnvironment } from './dojo.js';
import { FighterRig } from './fighter.js';
import { computeIdlePose, evaluateStepPoses, VfxManager } from './animations.js';

// =========================================================================
// PALETTES & FIGHTER PRESETS
// =========================================================================
const HAIR_COLORS = ['#191412', '#3d281a', '#7a4b25', '#c99b49', '#a63421', '#d8dde6', '#1c2b3b'];
const SKIN_TONES = ['#f5d0b5', '#e4b38f', '#c98e64', '#9c6340', '#693f26', '#4a2b1a'];
const GLOVE_COLORS = ['#c92a2a', '#2467c4', '#1c1f26', '#e09a26', '#218c54', '#e8ebf2'];
const SHORTS_COLORS = ['#1d222b', '#8c1d1d', '#1c407a', '#2e593e', '#d6d9e0', '#b8761c'];

const FIGHTER_PRESETS = {
  balanced: { gender: 'male', heightCm: 180, weightClass: 'welterweight', hairStyle: 'short', hairColor: '#241811', skinTone: '#e4b38f' },
  heavy: { gender: 'male', heightCm: 196, weightClass: 'heavyweight', hairStyle: 'buzz', hairColor: '#191412', skinTone: '#c98e64' },
  light: { gender: 'male', heightCm: 168, weightClass: 'featherweight', hairStyle: 'spiky', hairColor: '#3d281a', skinTone: '#e4b38f' },
  female: { gender: 'female', heightCm: 170, weightClass: 'featherweight', hairStyle: 'ponytail', hairColor: '#7a4b25', skinTone: '#f5d0b5' }
};

// =========================================================================
// APPLICATION STATE
// =========================================================================
const state = {
  lang: 'nl',
  activeTab: 'dojo', // 'dojo' | 'fighters'
  editingFighter: 'attacker', // 'attacker' | 'defender'
  disciplineFilter: 'all',
  difficultyFilter: 'all',
  filteredCombos: [...COMBINATIONS],
  comboIndex: 0,

  isPlaying: false,
  loopEnabled: true,
  loopPauseTimer: 0,
  stepIndex: 0,
  stepProgress: 0,
  singleStepMode: false,
  whooshFiredForStep: -1,
  impactFiredForStep: -1,

  intensity: 0.75,
  speed: 1.0,
  mirrorMode: false,
  trailsEnabled: true,
  sfxEnabled: true,
  activeCameraPreset: 'side'
};

// =========================================================================
// INIT AUDIO & SPLASH SCREEN WAVING FLAGS
// =========================================================================
const sound = new SoundEngine();
const splashEl = document.getElementById('splash-screen');
const btnSplashMusic = document.getElementById('btn-splash-music');
const splashMusicLabel = document.getElementById('splash-music-label');

const flagAnim = startWavingFlags(
  document.getElementById('flag-nl'),
  document.getElementById('flag-us')
);

function updateSplashMusicUI() {
  btnSplashMusic.classList.toggle('playing', sound.musicPlaying);
  splashMusicLabel.textContent = sound.musicPlaying
    ? '80s MIDI Synth ON  (Click to mute)'
    : 'Klik voor 80s MIDI geluid / Play 80s Synth';
}

btnSplashMusic.addEventListener('click', (e) => {
  e.stopPropagation();
  if (sound.musicPlaying) {
    sound.stopTitleMusic();
  } else {
    sound.startTitleMusic();
  }
  updateSplashMusicUI();
});

// Start 80s MIDI jingle on first interaction anywhere on splash background (respecting browser autoplay policy)
let splashAudioUnlocked = false;
splashEl.addEventListener('pointerdown', (e) => {
  if (splashAudioUnlocked) return;
  if (e.target.closest('#btn-splash-music') || e.target.closest('.flag-btn')) return;
  splashAudioUnlocked = true;
  sound.startTitleMusic();
  updateSplashMusicUI();
});

function enterDojo(lang) {
  state.lang = lang;
  sound.stopTitleMusic();
  sound.playEnterDojoChime();
  applyLanguage();
  splashEl.classList.add('fade-out');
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

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.6;
controls.maxDistance = 8.5;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 1.12, 0);

const dojo = buildDojoEnvironment(scene);
const vfx = new VfxManager(scene);

// Create Fighter 1 (Attacker - Red Corner) and Fighter 2 (Defender - Blue Corner)
const attacker = new FighterRig({
  name: 'Rico',
  gender: 'male',
  heightCm: 184,
  weightClass: 'middleweight',
  stance: 'orthodox',
  hairStyle: 'short',
  hairColor: '#3d281a',
  skinTone: '#e4b38f',
  gloveColor: '#c92a2a',
  shortsColor: '#1d222b'
});

const defender = new FighterRig({
  name: 'Sparring Partner',
  gender: 'male',
  heightCm: 180,
  weightClass: 'welterweight',
  stance: 'orthodox',
  hairStyle: 'buzz',
  hairColor: '#191412',
  skinTone: '#c98e64',
  gloveColor: '#2467c4',
  shortsColor: '#1c407a'
});

scene.add(attacker.root);
scene.add(defender.root);

// Position fighters facing each other along the X axis!
// Attacker stands on -X facing +X (rotation.y = +PI/2)
// Defender stands on +X facing -X (rotation.y = -PI/2)
function positionFightersByReach() {
  const avgReach = 0.5 * (attacker.metrics.reachM + defender.metrics.reachM);
  const halfDist = Math.max(0.54, Math.min(0.84, avgReach * 0.88));
  attacker.root.position.set(-halfDist, 0, 0);
  attacker.root.rotation.y = Math.PI / 2;
  defender.root.position.set(halfDist, 0, 0);
  defender.root.rotation.y = -Math.PI / 2;
}
positionFightersByReach();

// Camera Presets
const CAMERA_PRESETS = {
  side: { pos: [0.0, 1.65, 3.65], target: [0, 1.12, 0] },
  shoulder: { pos: [-2.35, 1.82, 0.95], target: [0.45, 1.22, 0] },
  mirror: { pos: [0.25, 1.52, 2.95], target: [-0.25, 1.15, 0] },
  low: { pos: [0.85, 0.72, 2.85], target: [0, 1.15, 0] }
};

let camLerpGoal = null;
function setCameraPreset(name) {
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

// Initial camera placement immediately without lerp
camera.position.set(...CAMERA_PRESETS.side.pos);
controls.target.set(...CAMERA_PRESETS.side.target);
controls.update();

// Stop camera preset lerp if user manually drags/zooms
controls.addEventListener('start', () => {
  camLerpGoal = null;
});

function resizeRenderer() {
  const rect = container.getBoundingClientRect();
  const w = Math.max(200, rect.width);
  const h = Math.max(200, rect.height);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resizeRenderer);
const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(container);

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
  const heightDiffM = (defender.config.heightCm - attacker.config.heightCm) / 100; // positive if defender is taller
  const weightRatio = attacker.metrics.massKg / defender.metrics.massKg;
  return { heightDiffCm, heightDiffM, weightRatio };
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
  document.getElementById('lbl-loop').textContent = tr.loop;
  document.getElementById('lbl-steps-title').textContent = tr.stepSequence;
  document.getElementById('lbl-intensity').textContent = tr.intensityLabel;
  document.getElementById('lbl-speed').textContent = tr.speedLabel;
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

  if (state.filteredCombos.length === 0) {
    state.filteredCombos = [...COMBINATIONS];
  }
  if (state.comboIndex >= state.filteredCombos.length) {
    state.comboIndex = 0;
  }

  const sel = document.getElementById('combo-select');
  sel.innerHTML = '';
  state.filteredCombos.forEach((c, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    const badge = c.discipline === 'kickboxing' ? '[KB]' : '[BOX]';
    opt.textContent = `${badge} ${c.name[state.lang]}`;
    sel.appendChild(opt);
  });
  sel.value = String(state.comboIndex);
  document.getElementById('lbl-combo-count').textContent = t().combosCount(state.filteredCombos.length);
}

function renderCurrentComboDetails() {
  const combo = getCurrentCombo();
  const tr = t();

  document.getElementById('theory-body').textContent = combo.theory[state.lang];
  document.getElementById('theory-reaction').textContent = combo.reactionSummary[state.lang];
  document.getElementById('theory-fighter').textContent = combo.fighter;
  document.getElementById('theory-source').textContent = combo.source[state.lang];

  // Build clickable step timeline pills
  const tl = document.getElementById('steps-timeline');
  tl.innerHTML = '';
  combo.steps.forEach((step, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'step-pill';
    btn.dataset.step = String(idx);
    btn.innerHTML = `<span class="step-num">${idx + 1}</span><span>${step.label[state.lang]}</span>`;
    btn.addEventListener('click', () => playSingleStep(idx));
    tl.appendChild(btn);
  });

  updateStepHighlight(-1);
  if (!state.isPlaying) {
    document.getElementById('hud-strike-name').textContent = combo.name[state.lang];
    document.getElementById('hud-reaction-line').textContent = combo.notation;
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
  document.getElementById('val-speed').textContent = `${state.speed.toFixed(2)}×`;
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
  if (!playing) {
    vfx.clearTrail();
  }
}

function startComboPlayback() {
  state.singleStepMode = false;
  state.stepIndex = 0;
  state.stepProgress = 0;
  state.loopPauseTimer = 0;
  state.whooshFiredForStep = -1;
  state.impactFiredForStep = -1;
  setPlaying(true);
}

function playSingleStep(idx) {
  const combo = getCurrentCombo();
  const clamped = Math.max(0, Math.min(combo.steps.length - 1, idx));
  state.singleStepMode = true;
  state.stepIndex = clamped;
  state.stepProgress = 0;
  state.loopPauseTimer = 0;
  state.whooshFiredForStep = -1;
  state.impactFiredForStep = -1;
  setPlaying(true);
}

function resetPlayback() {
  setPlaying(false);
  state.singleStepMode = false;
  state.stepIndex = 0;
  state.stepProgress = 0;
  state.loopPauseTimer = 0;
  vfx.clearTrail();
  updateStepHighlight(-1);
  const combo = getCurrentCombo();
  document.getElementById('hud-strike-name').textContent = combo.name[state.lang];
  document.getElementById('hud-reaction-line').textContent = combo.notation;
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
  const f = getEditedFighter();
  f.updateConfig(partial);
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
  const f = getEditedFighter();
  const cfg = f.config;

  document.getElementById('edit-attacker-btn').className =
    `fighter-subtab ${state.editingFighter === 'attacker' ? 'active-red' : ''}`;
  document.getElementById('edit-defender-btn').className =
    `fighter-subtab ${state.editingFighter === 'defender' ? 'active-blue' : ''}`;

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

document.getElementById('btn-mirror').addEventListener('click', () => {
  state.mirrorMode = !state.mirrorMode;
  container.classList.toggle('mirrored', state.mirrorMode);
  document.getElementById('btn-mirror').classList.toggle('active', state.mirrorMode);
  document.getElementById('mirror-banner').classList.toggle('hidden', !state.mirrorMode);
  document.getElementById('lbl-mirror').textContent = state.mirrorMode ? t().mirrorActive : t().mirrorMode;
  if (state.mirrorMode) {
    setCameraPreset('mirror');
  }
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

// Camera preset buttons
document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam));
});

// Discipline & Difficulty filter buttons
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

// Combo selector dropdown & prev/next
document.getElementById('combo-select').addEventListener('change', (e) => {
  state.comboIndex = Number(e.target.value);
  resetPlayback();
  renderCurrentComboDetails();
});

document.getElementById('btn-prev-combo').addEventListener('click', () => {
  state.comboIndex = (state.comboIndex - 1 + state.filteredCombos.length) % state.filteredCombos.length;
  document.getElementById('combo-select').value = String(state.comboIndex);
  resetPlayback();
  renderCurrentComboDetails();
});

document.getElementById('btn-next-combo').addEventListener('click', () => {
  state.comboIndex = (state.comboIndex + 1) % state.filteredCombos.length;
  document.getElementById('combo-select').value = String(state.comboIndex);
  resetPlayback();
  renderCurrentComboDetails();
});

// Playback buttons
document.getElementById('btn-play').addEventListener('click', () => {
  if (state.isPlaying) {
    setPlaying(false);
  } else if (state.stepProgress > 0 && state.stepProgress < 1) {
    setPlaying(true);
  } else {
    startComboPlayback();
  }
});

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

// Intensity & Speed Sliders
document.getElementById('slider-intensity').addEventListener('input', (e) => {
  state.intensity = Number(e.target.value) / 100;
  updateSliderDisplays();
});

document.getElementById('slider-speed').addEventListener('input', (e) => {
  state.speed = Number(e.target.value);
  updateSliderDisplays();
});

// Quick Attacker Stance toggle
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

// Fighter Customization Tab Events
document.getElementById('edit-attacker-btn').addEventListener('click', () => {
  state.editingFighter = 'attacker';
  syncFighterEditorUI();
});
document.getElementById('edit-defender-btn').addEventListener('click', () => {
  state.editingFighter = 'defender';
  syncFighterEditorUI();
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

document.getElementById('f-gender-male').addEventListener('click', () => updateEditedFighter({ gender: 'male' }));
document.getElementById('f-gender-female').addEventListener('click', () => updateEditedFighter({ gender: 'female' }));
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

// Keyboard shortcuts (Space = Play/Pause, Left/Right = Step)
window.addEventListener('keydown', (e) => {
  if (!splashEl.classList.contains('hidden')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    document.getElementById('btn-play').click();
  } else if (e.code === 'ArrowRight') {
    document.getElementById('btn-step-next').click();
  } else if (e.code === 'ArrowLeft') {
    document.getElementById('btn-step-prev').click();
  }
});

// =========================================================================
// MAIN 3D ANIMATION LOOP
// =========================================================================
let lastTime = performance.now();

function updateHudForStep(step, showImpactBadge) {
  const tr = t();
  const { weightRatio } = getPhysicsMetrics();
  const effectivePower = state.intensity * weightRatio;
  let badgeHtml = '';

  if (showImpactBadge) {
    if (step.impact === 'block') {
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
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  // Subtle background heavy bag sway for lively dojo ambiance
  dojo.bagGroup.rotation.z = Math.sin(timeSec * 1.1) * 0.03;
  dojo.bag2.rotation.z = Math.cos(timeSec * 0.9) * 0.025;

  // Smooth camera preset transitions
  if (camLerpGoal) {
    camera.position.lerp(camLerpGoal.pos, Math.min(1, dt * 6));
    controls.target.lerp(camLerpGoal.target, Math.min(1, dt * 6));
    if (camera.position.distanceTo(camLerpGoal.pos) < 0.015) {
      camLerpGoal = null;
    }
  }

  const combo = getCurrentCombo();
  const { heightDiffM, weightRatio } = getPhysicsMetrics();

  if (state.isPlaying) {
    if (state.loopPauseTimer > 0) {
      // Brief pause in fighting stance between loop repetitions
      state.loopPauseTimer -= dt;
      attacker.applyPose(computeIdlePose(timeSec, 0));
      defender.applyPose(computeIdlePose(timeSec, 1.8));
      vfx.clearTrail();

      if (state.loopPauseTimer <= 0) {
        state.stepIndex = 0;
        state.stepProgress = 0;
        state.whooshFiredForStep = -1;
        state.impactFiredForStep = -1;
        sound.playBellTick(true);
      }
    } else {
      const step = combo.steps[state.stepIndex];
      // Fighter weight class slightly modifies natural strike speed!
      const fighterSpeedMul = attacker.metrics.speedMul || 1.0;
      const stepDuration = Math.max(0.22, step.duration / (state.speed * fighterSpeedMul));

      state.stepProgress += dt / stepDuration;
      const u = Math.min(1, state.stepProgress);

      const { attackerPose, defenderPose, isKick } = evaluateStepPoses(step, u, timeSec, {
        intensity: state.intensity,
        heightDiffM,
        weightRatio
      });

      attacker.applyPose(attackerPose);
      defender.applyPose(defenderPose);
      updateStepHighlight(state.stepIndex);

      // Update active motion trail during extension window
      if (u >= 0.16 && u <= 0.68 && step.impact !== 'evade') {
        const limbWorld = attacker.getWorldMarker(step.limb);
        vfx.pushTrailPoint(limbWorld, isKick);
      } else {
        vfx.clearTrail();
      }

      // Trigger strike whoosh audio
      if (u >= 0.22 && state.whooshFiredForStep !== state.stepIndex) {
        state.whooshFiredForStep = state.stepIndex;
        sound.playWhoosh(isKick, state.intensity, attacker.metrics.massKg);
        updateHudForStep(step, false);
      }

      // Trigger impact VFX, SFX, and callout badge at contact peak
      if (u >= 0.46 && state.impactFiredForStep !== state.stepIndex) {
        state.impactFiredForStep = state.stepIndex;
        sound.playImpact(step.impact, state.intensity, attacker.metrics.massKg);
        const contactWorld = defender.getWorldMarker(step.target);
        vfx.spawnImpact(contactWorld, step.impact, state.intensity, weightRatio);
        updateHudForStep(step, true);
      }

      // Advance to next step or finish combo
      if (state.stepProgress >= 1) {
        vfx.clearTrail();
        if (state.singleStepMode) {
          setPlaying(false);
          state.stepProgress = 0;
        } else if (state.stepIndex < combo.steps.length - 1) {
          state.stepIndex++;
          state.stepProgress = 0;
        } else if (state.loopEnabled) {
          state.loopPauseTimer = 0.95;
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
    // Dynamic idle stance breathing & rhythmic guard bounce
    attacker.applyPose(computeIdlePose(timeSec, 0));
    defender.applyPose(computeIdlePose(timeSec, 1.8));
  }

  const shakeVec = vfx.update(dt, camera);
  controls.update();

  if (shakeVec) {
    camera.position.add(shakeVec);
    renderer.render(scene, camera);
    camera.position.sub(shakeVec);
  } else {
    renderer.render(scene, camera);
  }
}

// Initial bootstrap
applyLanguage();
syncQuickStanceUI();
resizeRenderer();
requestAnimationFrame(animate);
