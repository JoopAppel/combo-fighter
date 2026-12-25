import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Mixamo -> Rocketbox Bip01 MoCap Animation Clip Manager (v8).
 *
 * Loads Blender-retargeted Bip01 animation GLBs from `art/animations/`,
 * filters tracks strictly to the 22 core humanoid Bip01 body bones (preserving
 * curled glove fingers, facial bones, and gender-specific bone lengths),
 * and provides smooth gender-aware clip resolution with automatic fallback.
 */

const CORE_BONE_KEYS = new Set([
  'Bip01 Pelvis', 'Bip01_Pelvis',
  'Bip01 Spine', 'Bip01_Spine',
  'Bip01 Spine1', 'Bip01_Spine1',
  'Bip01 Spine2', 'Bip01_Spine2',
  'Bip01 Neck', 'Bip01_Neck',
  'Bip01 Head', 'Bip01_Head',
  'Bip01 L Clavicle', 'Bip01_L_Clavicle',
  'Bip01 L UpperArm', 'Bip01_L_UpperArm',
  'Bip01 L Forearm', 'Bip01_L_Forearm',
  'Bip01 L Hand', 'Bip01_L_Hand',
  'Bip01 R Clavicle', 'Bip01_R_Clavicle',
  'Bip01 R UpperArm', 'Bip01_R_UpperArm',
  'Bip01 R Forearm', 'Bip01_R_Forearm',
  'Bip01 R Hand', 'Bip01_R_Hand',
  'Bip01 L Thigh', 'Bip01_L_Thigh',
  'Bip01 L Calf', 'Bip01_L_Calf',
  'Bip01 L Foot', 'Bip01_L_Foot',
  'Bip01 L Toe0', 'Bip01_L_Toe0',
  'Bip01 R Thigh', 'Bip01_R_Thigh',
  'Bip01 R Calf', 'Bip01_R_Calf',
  'Bip01 R Foot', 'Bip01_R_Foot',
  'Bip01 R Toe0', 'Bip01_R_Toe0'
]);

const loader = new GLTFLoader();
let _manifestPromise = null;
let _manifestData = null;
const _clipPromises = new Map();
const _clipCache = new Map();

export function loadAnimationManifest() {
  if (!_manifestPromise) {
    _manifestPromise = fetch('./art/animations/manifest.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        _manifestData = data;
        return data;
      })
      .catch((err) => {
        console.warn('[Mocap] Could not load art/animations/manifest.json:', err);
        _manifestData = { clips: [], byStrike: {}, byReaction: {}, byCategory: {} };
        return _manifestData;
      });
  }
  return _manifestPromise;
}

export function getManifestSync() {
  return _manifestData;
}

/**
 * Resolves the best animation clip ID for a strike/reaction/category and fighter gender ('male' | 'female').
 */
export function resolveClipId({ strike = null, reaction = null, category = null, gender = 'male', index = 0 } = {}) {
  const m = _manifestData;
  if (!m) return null;

  if (strike && m.byStrike?.[strike]) {
    const entry = m.byStrike[strike];
    return entry[gender] || entry.any || entry.male || entry.female || null;
  }
  if (reaction && m.byReaction?.[reaction]) {
    const entry = m.byReaction[reaction];
    return entry[gender] || entry.any || entry.male || entry.female || null;
  }
  if (category) {
    const all = (m.clips || []).filter((c) => c.category === category);
    if (all.length === 0) return null;
    // Prefer exact gender match first, then gender-neutral ('any'), then any available clip
    const preferred = all.filter((c) => c.gender === gender || c.gender === 'any');
    const pool = preferred.length > 0 ? preferred : all;
    // Sort exact gender matches ahead of 'any' when index === 0
    const sorted = [...pool].sort((a, b) => (a.gender === gender ? 0 : 1) - (b.gender === gender ? 0 : 1));
    return sorted[Math.abs(index) % sorted.length]?.id || null;
  }
  return null;
}

/**
 * Filters a loaded glTF AnimationClip to ONLY the 22 core Bip01 bone rotations
 * (+ optional Bip01 Pelvis vertical translation) so curled boxing-glove fingers
 * and male/female bone lengths are never disturbed.
 */
function sanitizeBip01Clip(rawClip, clipId) {
  const cleanTracks = [];
  for (const track of rawClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx < 0) continue;
    const nodeName = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);
    if (!CORE_BONE_KEYS.has(nodeName)) continue;

    if (prop === 'quaternion') {
      cleanTracks.push(track.clone());
    } else if (prop === 'position' && (nodeName === 'Bip01 Pelvis' || nodeName === 'Bip01_Pelvis')) {
      cleanTracks.push(track.clone());
    }
  }
  return new THREE.AnimationClip(clipId, rawClip.duration, cleanTracks);
}

/**
 * Loads & caches a retargeted Bip01 THREE.AnimationClip by clip ID.
 */
export function loadMocapClip(clipId) {
  if (!clipId) return Promise.resolve(null);
  if (_clipCache.has(clipId)) return Promise.resolve(_clipCache.get(clipId));
  if (_clipPromises.has(clipId)) return _clipPromises.get(clipId);

  const p = loadAnimationManifest().then((m) => {
    const meta = (m.clips || []).find((c) => c.id === clipId);
    const url = meta ? `./${meta.file}` : `./art/animations/${clipId}.glb`;
    return loader.loadAsync(url).then((gltf) => {
      const anims = gltf.animations || [];
      if (anims.length === 0) return null;
      // Pick the exact retargeted action matching clipId (never a stray Mixamo source action!)
      const raw = anims.find((a) => a.name === clipId)
        || anims.find((a) => !a.name.toLowerCase().includes('mixamo'))
        || anims[anims.length - 1];
      const clip = sanitizeBip01Clip(raw, clipId);
      clip.userData = { meta };
      _clipCache.set(clipId, clip);
      return clip;
    });
  }).catch((err) => {
    console.warn(`[Mocap] Failed to load clip "${clipId}":`, err);
    return null;
  });

  _clipPromises.set(clipId, p);
  return p;
}

export function getCachedMocapClip(clipId) {
  return clipId ? (_clipCache.get(clipId) || null) : null;
}

/**
 * Preloads core intro & Boring Mode clips quietly in the background so transitions are instant!
 */
export function preloadEssentialClips() {
  return loadAnimationManifest().then((m) => {
    const priority = ['entry', 'warming_up', 'idle_bored_m', 'idle_bored_w', 'taunt_m', 'taunt_w', 'dance_m', 'dance_w', 'jab', 'cross', 'lead_hook', 'lead_hook_w', 'rear_low_kick', 'slip_left'];
    const available = new Set((m.clips || []).map((c) => c.id));
    priority.filter((id) => available.has(id)).forEach((id) => {
      loadMocapClip(id);
    });
    loadPairedCombo('kb-dutch-classic');
    return m;
  });
}

// ============================================================================
// Paired 3D Calibrated Combo Loader (Dual-Fighter 60 FPS Baked GLB + JSON)
// ============================================================================

const _pairedCache = new Map();
const _pairedPromises = new Map();

export function loadPairedCombo(comboId) {
  if (!comboId) return Promise.resolve(null);
  if (_pairedCache.has(comboId)) return Promise.resolve(_pairedCache.get(comboId));
  if (_pairedPromises.has(comboId)) return _pairedPromises.get(comboId);

  const p = fetch(`./art/combos/${comboId}.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((meta) => loader.loadAsync(`./${meta.glbFile}`).then((gltf) => {
      const anims = gltf.animations || [];
      const rawAtk = anims.find((a) => a.name === 'attacker') || anims[0];
      const rawDef = anims.find((a) => a.name === 'defender') || anims[1] || anims[0];
      if (!rawAtk || !rawDef) return null;
      // Precompute strictly contiguous step boundaries [tStart, tEnd] across the continuous timeline
      // so Step 1 -> 2 -> 3 -> 4 flows with ZERO overlap repeat and ZERO 1-frame snap!
      const steps = meta.steps || [];
      const bounds = steps.map((s, idx) => {
        const prev = steps[idx - 1];
        const next = steps[idx + 1];
        const tStart = idx === 0 ? 0 : 0.5 * (prev.endSec + s.startSec);
        const tEnd = idx === steps.length - 1 ? meta.durationSec : 0.5 * (s.endSec + next.startSec);
        return { ...s, windowStartSec: tStart, windowEndSec: tEnd };
      });
      const paired = {
        id: comboId,
        meta: { ...meta, steps: bounds },
        attackerClip: sanitizeBip01Clip(rawAtk, `${comboId}:attacker`),
        defenderClip: sanitizeBip01Clip(rawDef, `${comboId}:defender`)
      };
      _pairedCache.set(comboId, paired);
      return paired;
    }))
    .catch((err) => {
      console.warn(`[Mocap] Could not load paired 3D combo "${comboId}":`, err);
      return null;
    });

  _pairedPromises.set(comboId, p);
  return p;
}

export function getCachedPairedCombo(comboId) {
  return comboId ? (_pairedCache.get(comboId) || null) : null;
}

