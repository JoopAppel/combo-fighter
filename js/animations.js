import * as THREE from 'three';

/**
 * Procedural Martial Arts Pose Library, IK Aim Metadata, Collision-Driven Recoil & 3D VFX Manager.
 * All poses are authored in Orthodox canonical space (+Z forward, +Y up, +X left).
 * FighterRig.applyPose() automatically mirrors every joint when stance === 'southpaw'.
 */

export const GUARD_POSE = {
  pelvisPos: [0, -0.05, 0],
  pelvisRot: [0.05, -0.38, 0],
  spineRot: [0.18, -0.08, 0.02],  // athletic slight forward lean
  headRot: [0.16, 0.42, 0],      // chin tucked & head slightly forward behind gloves

  // Lead arm (left): elbow hanging vertically protecting ribs, glove tight by cheekbone/brow
  leadShoulder: [-0.38, -0.18, 0.06],
  leadElbow: [-2.22, 0.22, 0.26],

  // Rear arm (right): elbow vertical by ribs, glove tucked inward/left tight by right cheek/chin
  rearShoulder: [-0.44, 0.42, 0.16],
  rearElbow: [-2.32, 0.12, 0.18],

  // Wide athletic shoulder-width stance (lead foot flat, rear foot planted wider to the right)
  leadHip: [-0.34, 0.16, 0.13],
  leadKnee: [0.36, 0, 0],
  leadFoot: [0.0, -0.10, 0],

  rearHip: [0.18, -0.24, -0.24],
  rearKnee: [0.32, 0, 0],
  rearFoot: [-0.12, 0.18, 0]
};

export const STRIKE_META = {
  jab: { isKick: false, useArmIK: true, poleHint: 'straight', allowAirborne: false },
  body_jab: { isKick: false, useArmIK: true, poleHint: 'straight', allowAirborne: false },
  cross: { isKick: false, useArmIK: true, poleHint: 'straight', allowAirborne: false },
  overhand_right: { isKick: false, useArmIK: true, poleHint: 'overhand', allowAirborne: false },
  lead_hook: { isKick: false, useArmIK: true, poleHint: 'hook', allowAirborne: false },
  liver_hook: { isKick: false, useArmIK: true, poleHint: 'body_hook', allowAirborne: false },
  rear_body_hook: { isKick: false, useArmIK: true, poleHint: 'body_hook', allowAirborne: false },
  rear_uppercut: { isKick: false, useArmIK: true, poleHint: 'uppercut', allowAirborne: false },
  gazelle_hook: { isKick: false, useArmIK: true, poleHint: 'hook', allowAirborne: true },
  slip_left: { isKick: false, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  pull_back: { isKick: false, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  teep: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  rear_low_kick: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  lead_low_kick: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  rear_body_kick: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  switch_body_kick: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  rear_high_kick: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false },
  rear_knee: { isKick: true, useArmIK: false, poleHint: 'straight', allowAirborne: false }
};

const STRIKE_POSES = {
  jab: {
    windup: {
      pelvisPos: [0, -0.06, 0.05],
      pelvisRot: [0.06, -0.36, 0],
      spineRot: [0.18, -0.10, 0.02],
      headRot: [0.14, 0.42, 0],
      leadShoulder: [-0.52, -0.18, 0.07],
      leadElbow: [-2.05, 0.20, 0.24]
    },
    peak: {
      pelvisPos: [0.02, -0.07, 0.25],
      pelvisRot: [0.07, -0.76, 0.03], // crisp hip snap driving the jab!
      spineRot: [0.18, -0.34, 0.05],
      headRot: [0.14, 0.94, 0],
      leadShoulder: [-1.55, -0.14, -0.04],
      leadElbow: [-0.10, 0.04, 0.02],
      rearShoulder: [-0.46, 0.44, 0.16],
      rearElbow: [-2.34, 0.14, 0.18],
      leadHip: [-0.48, 0.20, 0.12],
      leadKnee: [0.52, 0, 0],
      rearHip: [0.34, -0.26, -0.22],
      rearKnee: [0.20, 0, 0],
      rearFoot: [-0.28, 0.22, 0]
    }
  },
  body_jab: {
    windup: {
      pelvisPos: [0, -0.16, 0.07],
      pelvisRot: [0.12, -0.38, 0],
      spineRot: [0.24, -0.12, 0.02],
      headRot: [-0.04, 0.44, 0],
      leadHip: [-0.68, 0.18, 0.14],
      leadKnee: [0.90, 0, 0],
      rearHip: [0.18, -0.24, -0.24],
      rearKnee: [0.80, 0, 0]
    },
    peak: {
      pelvisPos: [0.02, -0.22, 0.26],
      pelvisRot: [0.16, -0.74, 0.03],
      spineRot: [0.26, -0.32, 0.05],
      headRot: [-0.10, 0.90, 0],
      leadShoulder: [-1.32, -0.16, -0.04],
      leadElbow: [-0.14, 0.05, 0],
      rearShoulder: [-0.46, 0.44, 0.16],
      rearElbow: [-2.34, 0.14, 0.18],
      leadHip: [-0.82, 0.22, 0.14],
      leadKnee: [1.02, 0, 0],
      rearHip: [0.34, -0.26, -0.24],
      rearKnee: [0.74, 0, 0]
    }
  },
  cross: {
    windup: {
      pelvisPos: [0, -0.06, 0.03],
      pelvisRot: [0.06, -0.66, -0.03], // deep hip coil before firing cross
      spineRot: [0.16, -0.30, 0],
      headRot: [0.14, 0.80, 0]
    },
    peak: {
      pelvisPos: [-0.02, -0.08, 0.24],
      pelvisRot: [0.10, 0.72, -0.06], // explosive hip drive & rear-heel pivot!
      spineRot: [0.20, 0.62, -0.06],
      headRot: [0.14, -1.16, 0],
      leadShoulder: [-0.38, -0.22, 0.08],
      leadElbow: [-2.34, 0.24, 0.28],
      rearShoulder: [-1.54, 0.16, 0.05],
      rearElbow: [-0.10, -0.05, 0],
      leadHip: [-0.50, -0.16, 0.06],
      leadKnee: [0.54, 0, 0],
      rearHip: [0.38, 0.46, -0.08],
      rearKnee: [0.42, 0, 0],
      rearFoot: [-0.48, 0.38, 0]
    }
  },
  overhand_right: {
    windup: {
      pelvisPos: [0.04, -0.14, 0.06],
      pelvisRot: [0.10, -0.70, 0.06],
      spineRot: [0.22, -0.32, 0.12],
      headRot: [0.06, 0.84, 0],
      rearShoulder: [-0.95, 0.35, -0.65],
      rearElbow: [-1.75, -0.15, -0.35]
    },
    peak: {
      pelvisPos: [0.08, -0.13, 0.26],
      pelvisRot: [0.14, 0.76, 0.14], // full hip torque over the top
      spineRot: [0.26, 0.64, 0.20],
      headRot: [-0.06, -1.20, -0.16],
      leadShoulder: [-0.36, -0.24, 0.10],
      leadElbow: [-2.32, 0.24, 0.28],
      rearShoulder: [-1.80, 0.24, -0.36],
      rearElbow: [-0.74, -0.35, 0.28],
      leadHip: [-0.60, -0.14, 0.08],
      leadKnee: [0.70, 0, 0],
      rearHip: [0.40, 0.48, -0.10],
      rearKnee: [0.48, 0, 0],
      rearFoot: [-0.52, 0.40, 0]
    }
  },
  lead_hook: {
    windup: {
      pelvisPos: [0.04, -0.09, 0.10],
      pelvisRot: [0.06, 0.28, 0.05], // deep hip pre-load onto lead leg for explosive torque!
      spineRot: [0.16, 0.38, 0.06],
      headRot: [0.14, -0.52, 0],
      leadShoulder: [-0.24, -0.25, 1.38],
      leadElbow: [-1.46, 0.0, 0.0]
    },
    peak: {
      pelvisPos: [-0.03, -0.07, 0.22],
      pelvisRot: [0.08, -1.32, -0.08], // full explosive hip & body turn driving the hook!
      spineRot: [0.18, -0.78, -0.08],
      headRot: [0.14, 1.78, 0.06],
      leadShoulder: [-0.22, -0.32, 1.44],
      leadElbow: [-1.54, 0.0, 0.0],
      rearShoulder: [-0.34, 0.26, -0.08],
      rearElbow: [-2.38, -0.26, -0.28],
      leadHip: [-0.46, -0.52, 0.08],
      leadKnee: [0.54, 0, 0],
      leadFoot: [-0.14, -0.44, 0],
      rearHip: [0.24, -0.38, -0.10],
      rearKnee: [0.36, 0, 0]
    }
  },
  liver_hook: {
    windup: {
      pelvisPos: [0.06, -0.17, 0.12],
      pelvisRot: [0.14, 0.30, 0.08], // deep coil on lead hip
      spineRot: [0.24, 0.40, 0.12],
      headRot: [-0.02, -0.56, -0.08],
      leadShoulder: [-0.28, -0.20, 1.24],
      leadElbow: [-1.42, 0.0, 0.0],
      leadHip: [-0.64, 0.18, 0.10],
      leadKnee: [0.82, 0, 0]
    },
    peak: {
      pelvisPos: [0.02, -0.16, 0.24],
      pelvisRot: [0.14, -1.26, -0.09], // full hip + shoulder whip into the liver!
      spineRot: [0.24, -0.74, -0.12],
      headRot: [-0.04, 1.68, 0.10],
      leadShoulder: [-0.34, -0.22, 1.28],
      leadElbow: [-1.48, 0.0, 0.0],
      rearShoulder: [-0.34, 0.26, -0.08],
      rearElbow: [-2.38, -0.26, -0.28],
      leadHip: [-0.66, -0.50, 0.10],
      leadKnee: [0.80, 0, 0],
      leadFoot: [-0.14, -0.42, 0],
      rearHip: [0.26, -0.34, -0.12],
      rearKnee: [0.54, 0, 0]
    }
  },
  rear_body_hook: {
    windup: {
      pelvisPos: [-0.04, -0.17, 0.12],
      pelvisRot: [0.14, -0.82, -0.08], // deep rear hip load
      spineRot: [0.24, -0.44, -0.12],
      headRot: [-0.04, 1.04, 0.08],
      rearShoulder: [-0.28, 0.22, -1.24],
      rearElbow: [-1.42, 0.0, 0.0],
      leadHip: [-0.68, 0.16, 0.10],
      leadKnee: [0.84, 0, 0]
    },
    peak: {
      pelvisPos: [0.02, -0.15, 0.25],
      pelvisRot: [0.14, 0.92, 0.09], // full rear hip & body whip through the ribs!
      spineRot: [0.24, 0.74, 0.12],
      headRot: [-0.04, -1.40, -0.10],
      leadShoulder: [-0.38, -0.22, 0.08],
      leadElbow: [-2.34, 0.24, 0.28],
      rearShoulder: [-0.34, 0.24, -1.30],
      rearElbow: [-1.48, 0.0, 0.0],
      leadHip: [-0.64, -0.12, 0.10],
      leadKnee: [0.78, 0, 0],
      rearHip: [0.38, 0.50, -0.08],
      rearKnee: [0.52, 0, 0],
      rearFoot: [-0.48, 0.42, 0]
    }
  },
  rear_uppercut: {
    windup: {
      pelvisPos: [-0.03, -0.18, 0.14],
      pelvisRot: [0.12, -0.72, -0.10],
      spineRot: [0.24, -0.34, -0.14],
      headRot: [-0.04, 0.90, 0.12],
      rearShoulder: [-0.25, 0.18, -0.22],
      rearElbow: [-1.56, -0.12, -0.12],
      leadHip: [-0.68, 0.18, 0.08],
      leadKnee: [0.84, 0, 0]
    },
    peak: {
      pelvisPos: [0.0, 0.01, 0.24],
      pelvisRot: [-0.06, 0.72, 0.08],
      spineRot: [-0.04, 0.60, 0.08],
      headRot: [0.14, -1.12, -0.08],
      leadShoulder: [-0.38, -0.22, 0.08],
      leadElbow: [-2.34, 0.24, 0.28],
      rearShoulder: [-1.22, 0.10, -0.05],
      rearElbow: [-1.36, -0.18, -0.10],
      leadHip: [-0.26, -0.10, 0.06],
      leadKnee: [0.22, 0, 0],
      rearHip: [0.32, 0.46, -0.08],
      rearKnee: [0.22, 0, 0],
      rearFoot: [-0.48, 0.38, 0]
    }
  },
  gazelle_hook: {
    windup: {
      pelvisPos: [0.05, -0.22, 0.04],
      pelvisRot: [0.16, 0.24, 0.08],
      spineRot: [0.28, 0.36, 0.12],
      headRot: [-0.10, -0.46, -0.08],
      leadShoulder: [-0.24, -0.22, 1.32],
      leadElbow: [-1.46, 0.0, 0.0],
      leadHip: [-0.82, 0.18, 0.10],
      leadKnee: [1.06, 0, 0],
      rearHip: [0.16, -0.22, -0.12],
      rearKnee: [0.88, 0, 0]
    },
    peak: {
      pelvisPos: [-0.02, 0.12, 0.34],
      pelvisRot: [-0.06, -1.30, -0.08], // explosive leaping hip & shoulder torque!
      spineRot: [-0.04, -0.76, -0.10],
      headRot: [0.14, 1.74, 0.08],
      leadShoulder: [-0.22, -0.30, 1.44],
      leadElbow: [-1.52, 0.0, 0.0],
      rearShoulder: [-0.34, 0.26, -0.08],
      rearElbow: [-2.38, -0.26, -0.28],
      leadHip: [-0.42, -0.44, 0.08],
      leadKnee: [0.46, 0, 0],
      rearHip: [0.44, -0.24, -0.10],
      rearKnee: [0.38, 0, 0]
    }
  },
  slip_left: {
    windup: {
      pelvisPos: [0.08, -0.10, 0.05],
      pelvisRot: [0.08, -0.50, 0.10],
      spineRot: [0.16, -0.18, 0.20],
      headRot: [-0.04, 0.56, -0.12]
    },
    peak: {
      pelvisPos: [0.16, -0.16, 0.14],
      pelvisRot: [0.14, -0.58, 0.16],
      spineRot: [0.24, -0.28, 0.32],
      headRot: [-0.10, 0.70, -0.22],
      leadShoulder: [-0.95, -0.26, 0.12],
      leadElbow: [-2.10, 0.22, 0.25],
      rearShoulder: [-0.88, 0.30, -0.14],
      rearElbow: [-2.18, -0.25, -0.24],
      leadHip: [-0.62, 0.18, 0.12],
      leadKnee: [0.80, 0, 0],
      rearHip: [0.18, -0.22, -0.14],
      rearKnee: [0.64, 0, 0]
    }
  },
  pull_back: {
    windup: {
      pelvisPos: [0, -0.05, -0.06],
      pelvisRot: [-0.06, -0.52, 0],
      spineRot: [-0.12, -0.18, 0],
      headRot: [0.12, 0.58, 0]
    },
    peak: {
      pelvisPos: [-0.04, -0.06, -0.16],
      pelvisRot: [-0.12, -0.62, -0.06],
      spineRot: [-0.26, -0.26, -0.08],
      headRot: [0.24, 0.72, 0.06],
      leadShoulder: [-0.55, -0.18, 0.18],
      leadElbow: [-1.52, 0.25, 0.38],
      rearShoulder: [-0.82, 0.32, -0.16],
      rearElbow: [-2.18, -0.24, -0.28],
      leadHip: [-0.12, 0.16, 0.06],
      leadKnee: [0.18, 0, 0],
      rearHip: [0.34, -0.24, -0.12],
      rearKnee: [0.56, 0, 0]
    }
  },
  teep: {
    windup: {
      pelvisPos: [0, -0.04, -0.04],
      pelvisRot: [-0.08, -0.28, -0.06],
      spineRot: [-0.10, -0.08, -0.06],
      headRot: [0.14, 0.32, 0.06],
      leadHip: [-1.62, 0.06, 0.06],
      leadKnee: [1.68, 0, 0],
      rearHip: [0.06, -0.15, -0.06],
      rearKnee: [0.16, 0, 0]
    },
    peak: {
      pelvisPos: [0, -0.02, 0.16],
      pelvisRot: [-0.22, -0.18, -0.08],
      spineRot: [-0.18, -0.10, -0.08],
      headRot: [0.28, 0.24, 0.08],
      leadShoulder: [-0.32, -0.10, 0.35],
      leadElbow: [-0.92, 0.10, 0.10],
      rearShoulder: [-0.82, 0.32, -0.15],
      rearElbow: [-2.12, -0.24, -0.26],
      leadHip: [-1.52, 0.02, 0.04],
      leadKnee: [0.10, 0, 0],
      leadFoot: [-0.35, 0, 0],
      rearHip: [0.18, -0.14, -0.05],
      rearKnee: [0.14, 0, 0]
    }
  },
  rear_low_kick: {
    windup: {
      pelvisPos: [0.05, -0.05, 0.14],
      pelvisRot: [0.04, 0.12, 0.08],
      spineRot: [0.10, 0.08, 0.06],
      headRot: [0.10, -0.18, -0.10],
      leadHip: [-0.22, 0.44, 0.14],
      leadKnee: [0.24, 0, 0],
      rearHip: [-0.26, 0.02, -0.74],
      rearKnee: [1.18, 0, 0]
    },
    peak: {
      pelvisPos: [0.08, -0.03, 0.28],
      pelvisRot: [0.04, 1.48, 0.28],  // full hip turn-over chopping into the thigh!
      spineRot: [0.08, 0.42, 0.10],   // strong upper-body counter/follow rotation for power!
      headRot: [0.08, -1.62, -0.24],
      leadShoulder: [-0.38, -0.22, 0.08],
      leadElbow: [-2.32, 0.24, 0.28],
      rearShoulder: [-0.18, 0.12, -0.74],
      rearElbow: [-0.45, -0.12, -0.15],
      leadHip: [-0.06, 0.72, -0.18],
      leadKnee: [0.12, 0, 0],
      rearHip: [-0.38, 0.14, -1.08],
      rearKnee: [0.12, 0, 0],
      rearFoot: [0.48, 0, 0]
    }
  },
  lead_low_kick: {
    windup: {
      pelvisPos: [-0.04, -0.05, 0.08],
      pelvisRot: [0.04, -0.72, -0.12],
      spineRot: [0.08, -0.18, -0.06],
      headRot: [0.08, 0.78, 0.10],
      leadHip: [-0.45, -0.10, 0.48],
      leadKnee: [0.95, 0, 0]
    },
    peak: {
      pelvisPos: [-0.06, -0.03, 0.20],
      pelvisRot: [0.04, -1.34, -0.24], // deep lead-hip turn-over!
      spineRot: [0.08, -0.38, -0.08],
      headRot: [0.08, 1.48, 0.20],
      leadShoulder: [-0.22, -0.12, 0.68],
      leadElbow: [-0.52, 0.12, 0.15],
      rearShoulder: [-0.34, 0.26, -0.08],
      rearElbow: [-2.36, -0.24, -0.28],
      leadHip: [-0.46, -0.14, 1.00],
      leadKnee: [0.12, 0, 0],
      leadFoot: [0.44, 0, 0],
      rearHip: [0.06, -0.52, 0.18],
      rearKnee: [0.14, 0, 0]
    }
  },
  rear_body_kick: {
    windup: {
      pelvisPos: [0.06, -0.04, 0.08],
      pelvisRot: [0.02, 0.48, 0.22],
      spineRot: [0.04, 0.22, 0.10],
      headRot: [0.10, -0.58, -0.22],
      leadHip: [-0.14, 0.60, 0.05],
      leadKnee: [0.18, 0, 0],
      rearHip: [-0.42, 0.10, -0.95],
      rearKnee: [1.32, 0, 0]
    },
    peak: {
      pelvisPos: [0.10, -0.02, 0.18],
      pelvisRot: [0.02, 1.56, 0.42],  // full Thai roundhouse hip turn-over!
      spineRot: [-0.02, 0.46, 0.14],
      headRot: [0.10, -1.72, -0.38],
      leadShoulder: [-0.38, -0.22, 0.08],
      leadElbow: [-2.34, 0.24, 0.28],
      rearShoulder: [-0.15, 0.12, -0.82],
      rearElbow: [-0.42, -0.10, -0.12],
      leadHip: [-0.04, 0.74, -0.36],
      leadKnee: [0.08, 0, 0],
      rearHip: [-0.36, 0.18, -1.52],
      rearKnee: [0.10, 0, 0],
      rearFoot: [0.55, 0, 0]
    }
  },
  switch_body_kick: {
    windup: {
      pelvisPos: [-0.06, -0.06, 0.04],
      pelvisRot: [0.04, -0.78, -0.20],
      spineRot: [0.04, -0.22, -0.08],
      headRot: [0.10, 0.86, 0.20],
      leadHip: [-0.45, -0.12, 0.92],
      leadKnee: [1.28, 0, 0],
      rearHip: [-0.12, -0.46, 0.12],
      rearKnee: [0.22, 0, 0]
    },
    peak: {
      pelvisPos: [-0.10, -0.02, 0.18],
      pelvisRot: [0.02, -1.54, -0.42], // full switch-kick hip turn-over!
      spineRot: [-0.02, -0.46, -0.14],
      headRot: [0.10, 1.70, 0.38],
      leadShoulder: [-0.15, -0.12, 0.82],
      leadElbow: [-0.42, 0.10, 0.12],
      rearShoulder: [-0.34, 0.26, -0.08],
      rearElbow: [-2.36, -0.24, -0.28],
      leadHip: [-0.36, -0.18, 1.52],
      leadKnee: [0.10, 0, 0],
      leadFoot: [0.55, 0, 0],
      rearHip: [-0.04, -0.68, 0.36],
      rearKnee: [0.08, 0, 0]
    }
  },
  rear_high_kick: {
    windup: {
      pelvisPos: [0.08, -0.04, 0.06],
      pelvisRot: [0.0, 0.56, 0.34],
      spineRot: [-0.02, 0.22, 0.18],
      headRot: [0.10, -0.64, -0.36],
      leadHip: [-0.12, 0.68, -0.12],
      leadKnee: [0.16, 0, 0],
      rearHip: [-0.55, 0.15, -1.25],
      rearKnee: [1.45, 0, 0]
    },
    peak: {
      pelvisPos: [0.14, -0.04, 0.18],
      pelvisRot: [-0.02, 1.62, 0.64], // full head-kick hip turn-over!
      spineRot: [-0.06, 0.44, 0.22],
      headRot: [0.12, -1.76, -0.58],
      leadShoulder: [-0.38, -0.22, 0.08],
      leadElbow: [-2.34, 0.24, 0.28],
      rearShoulder: [-0.10, 0.10, -0.92],
      rearElbow: [-0.35, -0.10, -0.10],
      leadHip: [-0.04, 0.80, -0.60],
      leadKnee: [0.08, 0, 0],
      rearHip: [-0.42, 0.20, -1.96],
      rearKnee: [0.08, 0, 0],
      rearFoot: [0.58, 0, 0]
    }
  },
  rear_knee: {
    windup: {
      pelvisPos: [0, -0.06, 0.14],
      pelvisRot: [0.02, -0.24, 0],
      spineRot: [0.10, -0.08, 0],
      headRot: [0.08, 0.28, 0],
      rearHip: [-0.72, 0.06, -0.06],
      rearKnee: [1.62, 0, 0]
    },
    peak: {
      pelvisPos: [0, 0.04, 0.34],
      pelvisRot: [-0.26, 0.18, 0.06],
      spineRot: [-0.20, 0.16, 0.04],
      headRot: [0.34, -0.26, -0.06],
      leadShoulder: [-1.25, -0.25, 0.16],
      leadElbow: [-1.52, 0.24, 0.25],
      rearShoulder: [-0.25, 0.15, -0.45],
      rearElbow: [-0.85, -0.12, -0.15],
      leadHip: [0.22, 0.10, 0.06],
      leadKnee: [0.12, 0, 0],
      rearHip: [-1.72, 0.04, -0.04],
      rearKnee: [2.15, 0, 0],
      rearFoot: [0.65, 0, 0]
    }
  }
};

const REACTION_POSES = {
  none: {},
  guard_high: {
    pelvisPos: [0, -0.07, -0.04],
    pelvisRot: [0.06, -0.36, 0],
    spineRot: [0.20, -0.04, 0],
    headRot: [0.20, 0.36, 0],
    leadShoulder: [-0.95, -0.16, 0.08],
    leadElbow: [-2.32, 0.28, 0.28],
    rearShoulder: [-0.92, 0.16, -0.08],
    rearElbow: [-2.36, -0.28, -0.28]
  },
  guard_center: {
    pelvisPos: [0, -0.06, -0.05],
    pelvisRot: [0.06, -0.26, 0],
    spineRot: [0.20, 0, 0],
    headRot: [0.20, 0.24, 0],
    leadShoulder: [-0.72, -0.34, -0.12],
    leadElbow: [-2.32, 0.34, 0.34],
    rearShoulder: [-0.70, 0.34, 0.12],
    rearElbow: [-2.34, -0.34, -0.34]
  },
  guard_low: {
    pelvisPos: [0, -0.08, -0.03],
    pelvisRot: [0.08, -0.40, 0],
    spineRot: [0.22, -0.06, 0],
    headRot: [0.10, 0.40, 0],
    leadShoulder: [-0.32, -0.18, 0.14],
    leadElbow: [-1.52, 0.18, 0.22],
    rearShoulder: [-0.28, 0.18, -0.14],
    rearElbow: [-1.58, -0.18, -0.22]
  },
  parry_jab: {
    pelvisPos: [0, -0.05, -0.04],
    pelvisRot: [0.05, -0.52, 0],
    spineRot: [0.18, -0.14, 0],
    headRot: [0.14, 0.56, 0],
    rearShoulder: [-0.88, 0.14, -0.08],
    rearElbow: [-1.12, -0.12, -0.12],
    leadShoulder: [-0.42, -0.20, 0.08],
    leadElbow: [-2.22, 0.22, 0.26]
  },
  overextend_jab: {
    pelvisPos: [0.02, -0.08, 0.20],
    pelvisRot: [0.08, -0.60, 0],
    spineRot: [0.20, -0.30, 0.04],
    headRot: [0.12, 0.72, 0],
    leadShoulder: [-1.52, -0.15, -0.05],
    leadElbow: [-0.14, 0.04, 0],
    rearShoulder: [-0.34, 0.22, -0.10],
    rearElbow: [-2.28, -0.22, -0.24]
  },
  head_snap: {
    recoilAmplified: true,
    pelvisPos: [0, -0.05, -0.16],
    pelvisRot: [-0.14, -0.18, -0.08],
    spineRot: [-0.22, 0.28, -0.12],
    headRot: [-0.48, 0.44, -0.20],
    leadShoulder: [-0.52, -0.20, 0.36],
    leadElbow: [-1.72, 0.14, 0.18],
    rearShoulder: [-0.46, 0.20, -0.36],
    rearElbow: [-1.82, -0.14, -0.18],
    leadHip: [-0.22, 0.16, 0.08],
    rearHip: [0.34, -0.22, -0.10],
    rearKnee: [0.46, 0, 0]
  },
  body_crunch: {
    recoilAmplified: true,
    pelvisPos: [0.04, -0.18, -0.12],
    pelvisRot: [0.22, -0.22, -0.12],
    spineRot: [0.46, 0.18, -0.18],
    headRot: [0.24, 0.10, 0.12],
    leadShoulder: [-0.36, -0.28, 0.05],
    leadElbow: [-1.85, 0.38, 0.38],
    rearShoulder: [-0.32, 0.28, -0.05],
    rearElbow: [-1.92, -0.38, -0.38],
    leadHip: [-0.64, 0.18, 0.10],
    leadKnee: [0.84, 0, 0],
    rearHip: [0.16, -0.20, -0.12],
    rearKnee: [0.70, 0, 0]
  },
  leg_buckle: {
    recoilAmplified: true,
    pelvisPos: [-0.06, -0.12, -0.08],
    pelvisRot: [0.10, -0.08, -0.14],
    spineRot: [0.18, -0.12, 0.16],
    headRot: [0.10, 0.24, -0.10],
    leadShoulder: [-0.46, -0.18, 0.34],
    leadElbow: [-1.72, 0.16, 0.20],
    rearShoulder: [-0.44, 0.20, -0.28],
    rearElbow: [-1.92, -0.18, -0.22],
    leadHip: [-0.42, -0.44, -0.26],
    leadKnee: [0.76, 0, 0],
    rearHip: [0.24, -0.20, -0.12],
    rearKnee: [0.50, 0, 0]
  },
  push_back: {
    recoilAmplified: true,
    pelvisPos: [0, -0.04, -0.24],
    pelvisRot: [-0.16, -0.30, 0],
    spineRot: [-0.14, -0.08, 0],
    headRot: [0.24, 0.34, 0],
    leadShoulder: [-0.46, -0.18, 0.44],
    leadElbow: [-1.42, 0.12, 0.16],
    rearShoulder: [-0.42, 0.18, -0.44],
    rearElbow: [-1.48, -0.12, -0.16],
    leadHip: [-0.18, 0.14, 0.08],
    leadKnee: [0.24, 0, 0],
    rearHip: [0.38, -0.22, -0.12],
    rearKnee: [0.48, 0, 0]
  }
};

function lerpVec3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  ];
}

function blendPoses(base, override, t) {
  const out = {};
  const keys = Object.keys(GUARD_POSE);
  for (const k of keys) {
    const a = base[k] || GUARD_POSE[k];
    const b = override && override[k] ? override[k] : a;
    out[k] = lerpVec3(a, b, t);
  }
  return out;
}

function scaleReactionOffset(reactionPose, factor) {
  if (!reactionPose) return GUARD_POSE;
  const out = {};
  for (const k of Object.keys(GUARD_POSE)) {
    const g = GUARD_POSE[k];
    const r = reactionPose[k];
    if (!r) {
      out[k] = g;
      continue;
    }
    const f = reactionPose.recoilAmplified ? factor : Math.min(1.15, 0.78 + factor * 0.28);
    const mul = k === 'pelvisPos' ? Math.min(2.15, f) : Math.min(1.48, f);
    out[k] = [
      g[0] + (r[0] - g[0]) * mul,
      g[1] + (r[1] - g[1]) * mul,
      g[2] + (r[2] - g[2]) * mul
    ];
  }
  return out;
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
}
function easeInOutQuad(x) {
  const c = Math.min(1, Math.max(0, x));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}
function easeInOutCubic(x) {
  const c = Math.min(1, Math.max(0, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function computeIdlePose(timeSec, phaseOffset = 0) {
  const b = Math.sin(timeSec * 4.4 + phaseOffset);
  const sway = Math.sin(timeSec * 2.2 + phaseOffset);
  const breathe = Math.sin(timeSec * 2.8 + phaseOffset * 0.7);
  return {
    ...GUARD_POSE,
    pelvisPos: [sway * 0.014, GUARD_POSE.pelvisPos[1] + b * 0.016, Math.cos(timeSec * 2.2 + phaseOffset) * 0.014],
    pelvisRot: [GUARD_POSE.pelvisRot[0], GUARD_POSE.pelvisRot[1] + sway * 0.03, sway * 0.015],
    spineRot: [GUARD_POSE.spineRot[0] + breathe * 0.025, GUARD_POSE.spineRot[1] + sway * 0.025, GUARD_POSE.spineRot[2]],
    leadShoulder: [GUARD_POSE.leadShoulder[0] + b * 0.035, GUARD_POSE.leadShoulder[1], GUARD_POSE.leadShoulder[2]],
    rearShoulder: [GUARD_POSE.rearShoulder[0] - b * 0.025, GUARD_POSE.rearShoulder[1], GUARD_POSE.rearShoulder[2]],
    leadKnee: [GUARD_POSE.leadKnee[0] - b * 0.04, 0, 0],
    rearKnee: [GUARD_POSE.rearKnee[0] - b * 0.04, 0, 0]
  };
}

/**
 * Computes smooth IK targeting weight (0..1) across a strike's progress u.
 * Starts AFTER the legs & torso have initiated their kinetic-chain rotation (u >= 0.25),
 * so punches visibly fire in real biomechanical order: legs -> hips/torso -> arm whip!
 */
export function computeStrikeIKWeight(u) {
  if (u < 0.25) return 0;
  if (u < 0.48) return easeOutCubic((u - 0.25) / 0.23) * 0.96;
  if (u < 0.62) return 0.96;
  if (u < 0.86) return (1 - easeInOutQuad((u - 0.62) / 0.24)) * 0.96;
  return 0;
}

const LEG_KEYS = new Set(['pelvisPos', 'leadHip', 'leadKnee', 'leadFoot', 'rearHip', 'rearKnee', 'rearFoot']);
const TORSO_KEYS = new Set(['pelvisRot', 'spineRot', 'headRot']);

/**
 * Evaluates a single joint group along a 3-segment kinetic curve:
 * idle -> windup [0..windEnd] -> peak [windEnd..driveEnd] -> hold [driveEnd..0.62] -> retract [0.62..1.0].
 */
function sampleChannelLerp(aVec, wVec, pVec, p, windEnd, driveEnd) {
  if (p < windEnd) {
    const t = easeInOutQuad(p / windEnd);
    return [
      aVec[0] + (wVec[0] - aVec[0]) * t,
      aVec[1] + (wVec[1] - aVec[1]) * t,
      aVec[2] + (wVec[2] - aVec[2]) * t
    ];
  }
  if (p < driveEnd) {
    const t = easeOutCubic((p - windEnd) / (driveEnd - windEnd));
    return [
      wVec[0] + (pVec[0] - wVec[0]) * t,
      wVec[1] + (pVec[1] - wVec[1]) * t,
      wVec[2] + (pVec[2] - wVec[2]) * t
    ];
  }
  if (p < 0.62) return pVec;
  const t = easeInOutQuad((p - 0.62) / 0.38);
  return [
    pVec[0] + (aVec[0] - pVec[0]) * t,
    pVec[1] + (aVec[1] - pVec[1]) * t,
    pVec[2] + (aVec[2] - pVec[2]) * t
  ];
}

/**
 * Computes attacker & defender base poses at normalized progress u in [0, 1].
 * - Punches follow authentic biomechanical kinetic chain: 1. Legs/feet -> 2. Hips/torso -> 3. Arms!
 * - Guard hits (`collisionZone === 'guard'`) immediately bounce back to fighting stance!
 * - Clean hits press briefly through contact before retracting so physical impact reads unmistakably!
 * - Setup/distraction jabs & mid-combo setup crosses use snappier, lighter defender recoil.
 */
export function evaluateStepPoses(step, u, timeSec, opts) {
  const {
    intensity = 0.75,
    weightRatio = 1.0,
    collisionU = null,
    collisionZone = null,
    isSetupStrike = false,
    reachBoostZ = 0
  } = opts;
  const spec = STRIKE_POSES[step.strike] || STRIKE_POSES.jab;
  const meta = STRIKE_META[step.strike] || STRIKE_META.jab;
  const idleA = computeIdlePose(timeSec, 0);
  const idleD = computeIdlePose(timeSec, 1.8);

  const commit = 0.84 + intensity * 0.22;
  const windPose = blendPoses(idleA, spec.windup, commit);
  const peakPose = blendPoses(idleA, spec.peak, commit);

  // Subtle extra forward step/weight-transfer when attacker has shorter arms than opponent distance
  if (reachBoostZ > 0.001 && step.impact !== 'evade') {
    peakPose.pelvisPos = [
      peakPose.pelvisPos[0],
      peakPose.pelvisPos[1],
      peakPose.pelvisPos[2] + reachBoostZ
    ];
  }

  const useKineticChain = !meta.isKick && step.impact !== 'evade';

  const sampleForwardPose = (p) => {
    if (!useKineticChain) {
      if (p < 0.24) return blendPoses(idleA, windPose, easeInOutQuad(p / 0.24));
      if (p < 0.48) return blendPoses(windPose, peakPose, easeInOutCubic((p - 0.24) / 0.24));
      if (p < 0.62) return peakPose;
      return blendPoses(peakPose, idleA, easeInOutQuad((p - 0.62) / 0.38));
    }
    // TRUE BIOMECHANICAL KINETIC CHAIN FOR PUNCHES:
    // 1) Legs & weight transfer initiate FIRST (windup 0..0.14, drive 0.14..0.37)
    // 2) Hips & torso rotation whip SECOND   (windup 0..0.21, drive 0.21..0.44)
    // 3) Shoulders & arms snap LAST          (windup 0..0.28, drive 0.28..0.51)
    const out = {};
    for (const k of Object.keys(GUARD_POSE)) {
      const aV = idleA[k] || GUARD_POSE[k];
      const wV = windPose[k] || aV;
      const pV = peakPose[k] || aV;
      if (LEG_KEYS.has(k)) {
        out[k] = sampleChannelLerp(aV, wV, pV, p, 0.14, 0.37);
      } else if (TORSO_KEYS.has(k)) {
        out[k] = sampleChannelLerp(aV, wV, pV, p, 0.21, 0.44);
      } else {
        out[k] = sampleChannelLerp(aV, wV, pV, p, 0.28, 0.51);
      }
    }
    return out;
  };

  let attackerPose;
  let ikWeight;
  const hitGuard = collisionZone === 'guard';
  // Guard hit -> ZERO follow-through, bounce straight back to fighting stance immediately!
  // Clean hit -> brief visible contact press-through before crisp retraction!
  const followThrough = hitGuard ? 0.0 : (meta.isKick ? 0.055 : 0.045);
  const retractWindow = hitGuard ? 0.24 : (meta.isKick ? 0.38 : 0.30);

  if (collisionU !== null && step.impact !== 'evade' && u > collisionU) {
    const retractStartU = collisionU + followThrough;
    if (u <= retractStartU) {
      // Brief physical contact follow-through against target
      const pressU = Math.min(0.54, u);
      attackerPose = sampleForwardPose(pressU);
      ikWeight = computeStrikeIKWeight(pressU);
    } else {
      const contactPose = sampleForwardPose(Math.min(retractStartU, 0.54));
      const retractT = Math.min(1, (u - retractStartU) / retractWindow);
      attackerPose = blendPoses(contactPose, idleA, easeInOutQuad(retractT));

      const contactIK = computeStrikeIKWeight(Math.min(retractStartU, 0.54));
      const ikReleaseDur = hitGuard ? 0.07 : 0.12;
      const ikRelease = Math.min(1, (u - retractStartU) / ikReleaseDur);
      ikWeight = contactIK * (1 - easeOutCubic(ikRelease));
    }
  } else {
    attackerPose = sampleForwardPose(u);
    ikWeight = computeStrikeIKWeight(u);
  }

  // --- Defender Reaction (only fires on REAL physical contact, lighter for setup/distraction jabs!) ---
  const rawReact = REACTION_POSES[step.reaction] || REACTION_POSES.none;
  const setupScale = isSetupStrike ? 0.42 : 1.0;
  const absorptionRecoil = (0.35 + intensity * 0.92) * Math.pow(weightRatio, 0.72) * setupScale;
  const scaledReact = scaleReactionOffset(rawReact, absorptionRecoil);

  let defenderPose = idleD;
  if (step.reaction === 'overextend_jab') {
    if (u < 0.42) {
      defenderPose = blendPoses(idleD, scaledReact, easeOutCubic(u / 0.42));
    } else {
      defenderPose = blendPoses(scaledReact, idleD, easeInOutQuad((u - 0.42) / 0.58));
    }
  } else if (step.reaction === 'guard_high' || step.reaction === 'guard_center' || step.reaction === 'guard_low' || step.reaction === 'parry_jab') {
    const recoverStart = collisionU !== null ? collisionU + 0.10 : 0.72;
    const recoverDur = 0.20;
    if (u < 0.28) {
      defenderPose = blendPoses(idleD, scaledReact, easeOutCubic(u / 0.28));
    } else if (u < recoverStart) {
      defenderPose = scaledReact;
    } else {
      defenderPose = blendPoses(scaledReact, idleD, easeInOutQuad(Math.min(1, (u - recoverStart) / recoverDur)));
    }
  } else if (step.reaction && step.reaction !== 'none') {
    const preImpactPose = (step.target === 'liver' || step.strike === 'liver_hook')
      ? blendPoses(idleD, REACTION_POSES.guard_high, u < 0.25 ? easeOutCubic(u / 0.25) : 1.0)
      : idleD;

    if (collisionU !== null && u >= collisionU) {
      const elapsed = u - collisionU;
      const peakEnd = isSetupStrike ? 0.09 : 0.13;
      const holdEnd = isSetupStrike ? 0.12 : (meta.isKick ? 0.20 : 0.17);
      const recoverEnd = isSetupStrike ? 0.24 : (meta.isKick ? 0.38 : 0.32);
      if (elapsed < peakEnd) {
        defenderPose = blendPoses(preImpactPose, scaledReact, easeOutCubic(elapsed / peakEnd));
      } else if (elapsed < holdEnd) {
        defenderPose = scaledReact;
      } else {
        defenderPose = blendPoses(scaledReact, idleD, easeInOutQuad(Math.min(1, (elapsed - holdEnd) / (recoverEnd - holdEnd))));
      }
    } else {
      defenderPose = preImpactPose;
    }
  }

  return {
    attackerPose,
    defenderPose,
    meta,
    ikWeight
  };
}

/**
 * 3D Visual Effects Manager:
 * - Motion trails behind active striking glove or shin
 * - Expanding impact shockwave rings + spark particles at exact 3D collision point
 * - Subtle camera shake impulse
 */
export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.enabled = true;
    this.bursts = [];
    this.shakeAmount = 0;

    this.maxTrailPts = 14;
    this.trailPoints = [];
    const trailGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.maxTrailPts * 3);
    trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0xffa93a,
      transparent: true,
      opacity: 0.85
    });
    this.trailLine = new THREE.Line(trailGeo, this.trailMat);
    this.trailLine.frustumCulled = false;
    this.scene.add(this.trailLine);

    this.trailBeads = [];
    const beadGeo = new THREE.SphereGeometry(0.030, 8, 8);
    for (let i = 0; i < this.maxTrailPts; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff9d2e,
        transparent: true,
        opacity: 0
      });
      const m = new THREE.Mesh(beadGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.trailBeads.push(m);
    }
  }

  clearTrail() {
    this.trailPoints = [];
    this.trailLine.visible = false;
    for (const b of this.trailBeads) b.visible = false;
  }

  pushTrailPoint(worldVec3, isKick = false) {
    if (!this.enabled) {
      this.clearTrail();
      return;
    }
    this.trailPoints.push(worldVec3.clone());
    if (this.trailPoints.length > this.maxTrailPts) {
      this.trailPoints.shift();
    }

    const color = isKick ? 0xff4b3a : 0xffb340;
    this.trailMat.color.setHex(color);

    const posArr = this.trailLine.geometry.attributes.position.array;
    const count = this.trailPoints.length;
    for (let i = 0; i < this.maxTrailPts; i++) {
      const pt = this.trailPoints[Math.min(i, count - 1)];
      posArr[i * 3] = pt.x;
      posArr[i * 3 + 1] = pt.y;
      posArr[i * 3 + 2] = pt.z;

      const bead = this.trailBeads[i];
      if (i < count) {
        const ratio = (i + 1) / count;
        bead.position.copy(pt);
        bead.scale.setScalar(0.35 + ratio * 0.92);
        bead.material.color.setHex(color);
        bead.material.opacity = ratio * 0.52;
        bead.visible = true;
      } else {
        bead.visible = false;
      }
    }
    this.trailLine.geometry.attributes.position.needsUpdate = true;
    this.trailLine.visible = count > 1;
  }

  spawnImpact(worldPos, kind, intensity = 0.75, weightRatio = 1.0) {
    if (!this.enabled || kind === 'evade') return;

    const power = Math.min(1.9, (0.45 + intensity * 0.85) * Math.sqrt(weightRatio));
    const isBlock = kind === 'block';
    const ringColor = isBlock ? 0x6ec3ff : (power > 1.15 ? 0xff3b2f : 0xffaa33);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.03, 0.075, 24),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95
      })
    );
    ring.position.copy(worldPos);

    const sparkCount = Math.round((isBlock ? 7 : 12) * power);
    const sparks = [];
    const sparkGeo = new THREE.SphereGeometry(0.018, 6, 6);
    for (let i = 0; i < sparkCount; i++) {
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? ringColor : 0xfff5d6, transparent: true, opacity: 1 })
      );
      m.position.copy(worldPos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2.6,
        (Math.random() - 0.25) * 2.4,
        (Math.random() - 0.5) * 2.6
      ).multiplyScalar(0.6 + power * 0.55);
      this.scene.add(m);
      sparks.push({ mesh: m, vel });
    }

    this.scene.add(ring);
    this.bursts.push({ ring, sparks, age: 0, maxAge: 0.36, power });

    if (!isBlock && intensity > 0.35) {
      this.shakeAmount = Math.min(0.085, 0.022 * power);
    }
  }

  update(dt, camera) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const p = b.age / b.maxAge;
      if (p >= 1) {
        this.scene.remove(b.ring);
        b.ring.geometry.dispose();
        b.ring.material.dispose();
        for (const s of b.sparks) {
          this.scene.remove(s.mesh);
          s.mesh.geometry.dispose();
          s.mesh.material.dispose();
        }
        this.bursts.splice(i, 1);
        continue;
      }

      const scale = 1 + p * 4.4 * b.power;
      b.ring.scale.setScalar(scale);
      b.ring.material.opacity = (1 - p) * 0.9;
      if (camera) b.ring.lookAt(camera.position);

      for (const s of b.sparks) {
        s.mesh.position.addScaledVector(s.vel, dt);
        s.vel.y -= 5.5 * dt;
        s.mesh.material.opacity = 1 - p;
        s.mesh.scale.setScalar(1 - p * 0.6);
      }
    }

    let shakeVec = null;
    if (this.shakeAmount > 0.001) {
      shakeVec = new THREE.Vector3(
        (Math.random() - 0.5) * this.shakeAmount,
        (Math.random() - 0.5) * this.shakeAmount,
        0
      );
      this.shakeAmount *= Math.pow(0.015, dt);
    } else {
      this.shakeAmount = 0;
    }
    return shakeVec;
  }
}
