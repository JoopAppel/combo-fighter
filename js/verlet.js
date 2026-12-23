import * as THREE from 'three';

/**
 * Verlet Integration & Position-Based Dynamics (PBD) Engine for Combo Fighter v5.
 * Inspired by the classic Jakobsen / Hitman "dots connected by strings" method:
 *
 * 1. VerletChain: Multi-point particle chain with gravity, inertia, distance constraints,
 *    and analytical sphere SDF collision push-out (used for dynamic 3D ponytail hair!).
 * 2. ActiveRagdollRig: Lightweight Verlet angular/linear spring-damper nodes for
 *    head, torso, lead/rear blocking arms, and lead leg — reacting physically to the
 *    exact 3D velocity vector of every strike, scaled by weight class & intensity!
 */

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();

/**
 * Classic Jakobsen Verlet particle chain ("dots connected by a string").
 * Point 0 is pinned to an anchor (e.g., back of fighter's head).
 * Points 1..N-1 swing freely with inertia, gravity, drag, distance constraints,
 * and spherical SDF collision so hair never clips through the skull or neck!
 */
export class VerletChain {
  constructor(numPoints, segmentLength, options = {}) {
    this.count = numPoints;
    this.segLen = segmentLength;
    this.gravity = options.gravity ?? -9.8;
    this.damping = options.damping ?? 0.94;
    this.iterations = options.iterations ?? 6;

    this.pos = [];
    this.prev = [];
    for (let i = 0; i < numPoints; i++) {
      this.pos.push(new THREE.Vector3(0, 1.5 - i * segmentLength, 0));
      this.prev.push(new THREE.Vector3(0, 1.5 - i * segmentLength, 0));
    }
    this.initialized = false;
  }

  resetToAnchor(anchorWorldPos, backDirWorld) {
    for (let i = 0; i < this.count; i++) {
      this.pos[i].copy(anchorWorldPos)
        .addScaledVector(backDirWorld, i * this.segLen * 0.45)
        .add(new THREE.Vector3(0, -i * this.segLen * 0.88, 0));
      this.prev[i].copy(this.pos[i]);
    }
    this.initialized = true;
  }

  /**
   * Advances Verlet integration by dt, enforces exact string lengths,
   * and pushes any particle with negative SDF distance out of collider spheres.
   */
  step(dt, anchorWorldPos, backDirWorld, sphereColliders = []) {
    if (!this.initialized) {
      this.resetToAnchor(anchorWorldPos, backDirWorld);
      return;
    }

    const clampedDt = Math.min(0.033, Math.max(0.001, dt));
    const dtSq = clampedDt * clampedDt;

    // 1. Pin point 0 to head anchor
    this.pos[0].copy(anchorWorldPos);
    this.prev[0].copy(anchorWorldPos);

    // 2. Verlet integration for free points 1..N-1
    //    Subtle backward/outward styling bias on point 1 keeps ponytail arching naturally off the tie!
    for (let i = 1; i < this.count; i++) {
      _tmpV1.subVectors(this.pos[i], this.prev[i]).multiplyScalar(this.damping);
      this.prev[i].copy(this.pos[i]);
      this.pos[i].add(_tmpV1);

      // Gravity + subtle natural outward arch on first hair segment
      this.pos[i].y += this.gravity * dtSq;
      if (i === 1 && backDirWorld) {
        this.pos[i].addScaledVector(backDirWorld, 4.2 * dtSq);
      }
    }

    // 3. Iterative PBD distance constraints ("shove dot back if too far from neighbor")
    //    + Analytical Sphere SDF push-out ("if distance is negative, push it out")
    for (let iter = 0; iter < this.iterations; iter++) {
      this.pos[0].copy(anchorWorldPos);

      for (let i = 0; i < this.count - 1; i++) {
        const a = this.pos[i];
        const b = this.pos[i + 1];
        _tmpV1.subVectors(b, a);
        const dist = _tmpV1.length();
        if (dist < 1e-6) continue;
        const diff = (dist - this.segLen) / dist;

        if (i === 0) {
          b.addScaledVector(_tmpV1, -diff);
        } else {
          a.addScaledVector(_tmpV1, diff * 0.5);
          b.addScaledVector(_tmpV1, -diff * 0.5);
        }
      }

      // Sphere SDF collision against head & upper torso so hair never clips inside the body
      for (let i = 1; i < this.count; i++) {
        const p = this.pos[i];
        for (let c = 0; c < sphereColliders.length; c++) {
          const col = sphereColliders[c];
          _tmpV2.subVectors(p, col.center);
          const d = _tmpV2.length();
          const minR = col.radius + 0.022;
          if (d < minR) {
            if (d < 1e-5) _tmpV2.set(0, 0, -1);
            else _tmpV2.divideScalar(d);
            p.copy(col.center).addScaledVector(_tmpV2, minR);
          }
        }
        // Floor SDF check (Y >= 0.02)
        if (p.y < 0.02) p.y = 0.02;
      }
    }
  }
}

/**
 * 3D Verlet Spring-Damper Node (tracks offset x, y, z with momentum, stiffness & damping).
 * Used for directional Active Ragdoll impulses on head, torso, individual arms, and legs!
 */
class VerletSpring3 {
  constructor(stiffness = 65, damping = 9.5, maxMag = 0.85) {
    this.val = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.stiffness = stiffness;
    this.damping = damping;
    this.maxMag = maxMag;
  }

  addImpulse(ix, iy, iz) {
    this.vel.x += ix;
    this.vel.y += iy;
    this.vel.z += iz;
  }

  step(dt) {
    const h = Math.min(0.033, Math.max(0.0005, dt));
    // Semi-implicit symplectic Euler (unconditionally crisp & stable for active ragdoll springs)
    const ax = -this.stiffness * this.val.x - this.damping * this.vel.x;
    const ay = -this.stiffness * this.val.y - this.damping * this.vel.y;
    const az = -this.stiffness * this.val.z - this.damping * this.vel.z;

    this.vel.x += ax * h;
    this.vel.y += ay * h;
    this.vel.z += az * h;

    this.val.x += this.vel.x * h;
    this.val.y += this.vel.y * h;
    this.val.z += this.vel.z * h;

    const mag = this.val.length();
    if (mag > this.maxMag) {
      this.val.multiplyScalar(this.maxMag / mag);
      this.vel.multiplyScalar(0.5);
    }
  }

  reset() {
    this.val.set(0, 0, 0);
    this.vel.set(0, 0, 0);
  }
}

/**
 * Active Ragdoll Impact Controller per Fighter:
 * Computes physically accurate directional whiplash for:
 * - Head (snaps sideways on hooks, back on jabs/crosses, up on uppercuts!)
 * - Torso / Spine (twists & crunches inward on liver/body shots!)
 * - Pelvis Stagger (pushes back linearly along exact strike direction!)
 * - Left & Right Blocking Arms independently (only the struck arm recoils!)
 * - Lead Leg (whips inward on low kicks!)
 */
export class ActiveRagdollBody {
  constructor() {
    this.headRot = new VerletSpring3(82, 9.2, 0.72);
    this.spineRot = new VerletSpring3(58, 8.2, 0.55);
    this.pelvisShift = new VerletSpring3(46, 7.6, 0.34);
    this.armRecoilL = new VerletSpring3(95, 11.0, 0.65);
    this.armRecoilR = new VerletSpring3(95, 11.0, 0.65);
    this.legBuckle = new VerletSpring3(68, 8.8, 0.68);
  }

  reset() {
    this.headRot.reset();
    this.spineRot.reset();
    this.pelvisShift.reset();
    this.armRecoilL.reset();
    this.armRecoilR.reset();
    this.legBuckle.reset();
  }

  /**
   * Injects a physically directional 3D strike impulse into the defender's Active Ragdoll springs!
   *
   * @param {string} zone - 'guardL' | 'guardR' | 'guard' | 'head' | 'liver' | 'body' | 'leadThigh' | 'torso'
   * @param {THREE.Vector3} localStrikeDir - Unit strike velocity vector transformed into defender's local space (+Z = forward, +X = defender left, +Y = up)
   * @param {number} power - Effective impact force scaled by intensity & (attackerMass / defenderMass)
   */
  applyHitImpulse(zone, localStrikeDir, power) {
    const p = Math.min(2.2, Math.max(0.25, power));
    // In defender local space: incoming strike from front moves toward -Z!
    const dirX = localStrikeDir.x; // sideways component (+ = toward defender's left, - = right)
    const dirY = localStrikeDir.y; // vertical component (+ = upward uppercut, - = downward)
    const dirZ = localStrikeDir.z; // depth component (negative = pushing defender backward)

    if (zone === 'guardL' || zone === 'guardR' || zone === 'guard') {
      // Only the SPECIFIC struck blocking arm recoils physically!
      const armSpring = zone === 'guardR' ? this.armRecoilR : this.armRecoilL;
      const sign = zone === 'guardR' ? -1 : 1;
      // Shoulder pushes back (-X pitch), elbow snaps tighter toward head, subtle side deflection
      armSpring.addImpulse(p * 3.4, dirX * p * 1.4, sign * p * 1.8);
      if (zone === 'guard') {
        this.armRecoilR.addImpulse(p * 2.2, dirX * p * 0.9, -p * 1.2);
      }
      // Subtle solid braced torso absorption
      this.spineRot.addImpulse(dirZ * p * 1.1, dirX * p * 0.8, 0);
      this.pelvisShift.addImpulse(0, 0, dirZ * p * 0.45);
      return;
    }

    if (zone === 'head') {
      // True 3D directional whiplash!
      // Backward hit (dirZ < 0) pitches head back (-X); upward uppercut (dirY > 0) pitches head sharply up (-X);
      // Sideways hook (dirX != 0) whips head yaw (Y) & roll (Z) cleanly in the strike's exact direction!
      const pitchImp = (dirZ * 4.2 - Math.max(0, dirY) * 4.8) * p;
      const yawImp = (dirX * 6.5) * p;
      const rollImp = (-dirX * 3.8) * p;
      this.headRot.addImpulse(pitchImp, yawImp, rollImp);
      this.spineRot.addImpulse(dirZ * 1.9 * p, dirX * 2.2 * p, -dirX * 1.2 * p);
      this.pelvisShift.addImpulse(dirX * 0.35 * p, 0, dirZ * 0.95 * p);
      return;
    }

    if (zone === 'liver' || zone === 'body' || zone === 'torso') {
      // Heavy body / liver crunch: torso folds forward (+X pitch) and wrenches sideways toward impact
      const isLiver = zone === 'liver';
      this.spineRot.addImpulse((isLiver ? 4.2 : 3.2) * p, dirX * 2.6 * p, (isLiver ? -2.4 : -dirX * 1.4) * p);
      this.headRot.addImpulse(1.6 * p, dirX * 1.2 * p, 0);
      this.pelvisShift.addImpulse(dirX * 0.28 * p, -0.55 * p, dirZ * 1.15 * p);
      return;
    }

    if (zone === 'leadThigh') {
      // Heavy low kick: lead leg whips inward + hip drops & torso counter-tilts!
      this.legBuckle.addImpulse(-2.2 * p, -4.6 * p, -3.2 * p);
      this.spineRot.addImpulse(1.2 * p, -1.4 * p, 2.2 * p);
      this.pelvisShift.addImpulse(-0.65 * p, -0.58 * p, dirZ * 0.65 * p);
    }
  }

  step(dt) {
    this.headRot.step(dt);
    this.spineRot.step(dt);
    this.pelvisShift.step(dt);
    this.armRecoilL.step(dt);
    this.armRecoilR.step(dt);
    this.legBuckle.step(dt);
  }
}
