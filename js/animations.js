import * as THREE from 'three';

/**
 * Procedural Martial Arts Pose Library, Interpolation Engine & 3D VFX Manager.
 * All poses are authored in Orthodox canonical space (+Z forward, +Y up, +X left).
 * FighterRig.applyPose() automatically mirrors every joint when stance === 'southpaw'.
 */

export const GUARD_POSE = {
  pelvisPos: [0, -0.05, 0],
  pelvisRot: [0.04, -0.44, 0],
  spineRot: [0.08, -0.08, 0.02],
  headRot: [0.08, 0.44, 0], // eyes locked straight onto opponent

  // Lead arm (left): elbow tucked, glove held high near cheekbone/front
  leadShoulder: [-0.88, -0.25, 0.14],
  leadElbow: [-1.72, 0.18, 0.25],

  // Rear arm (right): tight on chin/temple, elbow guarding ribs
  rearShoulder: [-0.72, 0.28, -0.18],
  rearElbow: [-2.05, -0.22, -0.25],

  // Athletic kickboxing/boxing stance legs (lead foot forward, rear foot back)
  leadHip: [-0.36, 0.18, 0.08],
  leadKnee: [0.42, 0, 0],
  leadFoot: [-0.06, -0.14, 0],

  rearHip: [0.24, -0.22, -0.12],
  rearKnee: [0.34, 0, 0],
  rearFoot: [-0.42, 0.22, 0]
};

// Keyframe poses for every strike: { windup, peak, targetAimWeight }
const STRIKE_POSES = {
  jab: {
    aimWeight: 1.0,
    isKick: false,
    windup: {
      pelvisPos: [0, -0.06, 0.04],
      pelvisRot: [0.05, -0.46, 0],
      spineRot: [0.10, -0.14, 0.02],
      headRot: [0.10, 0.50, 0],
      leadShoulder: [-0.95, -0.22, 0.12],
      leadElbow: [-1.62, 0.15, 0.20]
    },
    peak: {
      pelvisPos: [0.02, -0.07, 0.16],
      pelvisRot: [0.06, -0.58, 0],
      spineRot: [0.12, -0.28, 0.05],
      headRot: [0.10, 0.72, 0],
      leadShoulder: [-1.54, -0.18, -0.04],
      leadElbow: [-0.12, 0.05, 0.02],
      rearShoulder: [-0.76, 0.34, -0.12],
      rearElbow: [-2.18, -0.28, -0.28],
      leadHip: [-0.52, 0.18, 0.08],
      leadKnee: [0.56, 0, 0],
      rearHip: [0.38, -0.22, -0.10],
      rearKnee: [0.24, 0, 0]
    }
  },
  body_jab: {
    aimWeight: 0.65,
    isKick: false,
    windup: {
      pelvisPos: [0, -0.18, 0.06],
      pelvisRot: [0.14, -0.46, 0],
      spineRot: [0.22, -0.14, 0.02],
      headRot: [-0.12, 0.50, 0],
      leadHip: [-0.72, 0.18, 0.10],
      leadKnee: [0.95, 0, 0],
      rearHip: [0.18, -0.20, -0.12],
      rearKnee: [0.85, 0, 0]
    },
    peak: {
      pelvisPos: [0.03, -0.24, 0.22],
      pelvisRot: [0.18, -0.56, 0],
      spineRot: [0.28, -0.26, 0.06],
      headRot: [-0.20, 0.70, 0],
      leadShoulder: [-1.32, -0.18, -0.04],
      leadElbow: [-0.14, 0.05, 0],
      rearShoulder: [-0.78, 0.32, -0.14],
      rearElbow: [-2.15, -0.26, -0.24],
      leadHip: [-0.88, 0.18, 0.10],
      leadKnee: [1.08, 0, 0],
      rearHip: [0.32, -0.20, -0.12],
      rearKnee: [0.76, 0, 0]
    }
  },
  cross: {
    aimWeight: 1.0,
    isKick: false,
    windup: {
      pelvisPos: [0, -0.06, 0.02],
      pelvisRot: [0.05, -0.56, 0],
      spineRot: [0.08, -0.24, 0],
      headRot: [0.08, 0.66, 0]
    },
    peak: {
      pelvisPos: [-0.02, -0.08, 0.22],
      pelvisRot: [0.08, 0.24, -0.04],
      spineRot: [0.14, 0.54, -0.06],
      headRot: [0.08, -0.68, 0],
      leadShoulder: [-0.76, -0.30, 0.16],
      leadElbow: [-2.16, 0.24, 0.28],
      rearShoulder: [-1.54, 0.16, 0.05],
      rearElbow: [-0.10, -0.05, 0],
      leadHip: [-0.52, 0.12, 0.06],
      leadKnee: [0.58, 0, 0],
      rearHip: [0.34, 0.18, -0.10],
      rearKnee: [0.38, 0, 0]
    }
  },
  overhand_right: {
    aimWeight: 0.9,
    isKick: false,
    windup: {
      pelvisPos: [0.04, -0.14, 0.05],
      pelvisRot: [0.10, -0.62, 0.06],
      spineRot: [0.18, -0.28, 0.12],
      headRot: [0.0, 0.72, 0],
      rearShoulder: [-0.95, 0.35, -0.65],
      rearElbow: [-1.75, -0.15, -0.35]
    },
    peak: {
      pelvisPos: [0.10, -0.14, 0.25],
      pelvisRot: [0.14, 0.36, 0.14],
      spineRot: [0.26, 0.58, 0.24],
      headRot: [-0.14, -0.78, -0.18],
      leadShoulder: [-0.68, -0.32, 0.18],
      leadElbow: [-2.12, 0.22, 0.30],
      rearShoulder: [-1.82, 0.26, -0.36],
      rearElbow: [-0.76, -0.35, 0.28],
      leadHip: [-0.66, 0.14, 0.08],
      leadKnee: [0.76, 0, 0],
      rearHip: [0.36, 0.22, -0.12],
      rearKnee: [0.46, 0, 0]
    }
  },
  lead_hook: {
    aimWeight: 0.9,
    isKick: false,
    windup: {
      pelvisPos: [0.02, -0.09, 0.08],
      pelvisRot: [0.06, -0.12, 0.04],
      spineRot: [0.10, 0.24, 0.05],
      headRot: [0.08, -0.12, 0],
      leadShoulder: [-1.12, -0.45, 0.78],
      leadElbow: [-1.52, 0.35, 0.32]
    },
    peak: {
      pelvisPos: [-0.03, -0.07, 0.18],
      pelvisRot: [0.06, -0.78, -0.05],
      spineRot: [0.12, -0.58, -0.08],
      headRot: [0.08, 1.12, 0.06],
      leadShoulder: [-1.36, 0.18, 0.72],
      leadElbow: [-1.42, 0.45, 0.52],
      rearShoulder: [-0.78, 0.32, -0.15],
      rearElbow: [-2.18, -0.25, -0.28],
      leadHip: [-0.46, -0.24, 0.08],
      leadKnee: [0.54, 0, 0],
      rearHip: [0.22, -0.26, -0.10],
      rearKnee: [0.38, 0, 0]
    }
  },
  liver_hook: {
    aimWeight: 0.55,
    isKick: false,
    windup: {
      pelvisPos: [0.06, -0.17, 0.10],
      pelvisRot: [0.14, -0.06, 0.08],
      spineRot: [0.22, 0.32, 0.14],
      headRot: [-0.08, -0.24, -0.08],
      leadShoulder: [-0.62, -0.35, 0.52],
      leadElbow: [-1.58, 0.30, 0.25],
      leadHip: [-0.68, 0.14, 0.10],
      leadKnee: [0.86, 0, 0]
    },
    peak: {
      pelvisPos: [0.02, -0.18, 0.22],
      pelvisRot: [0.14, -0.72, -0.08],
      spineRot: [0.22, -0.56, -0.14],
      headRot: [-0.10, 1.04, 0.10],
      leadShoulder: [-0.94, 0.26, 0.38],
      leadElbow: [-1.34, 0.48, 0.38],
      rearShoulder: [-0.78, 0.32, -0.14],
      rearElbow: [-2.18, -0.24, -0.28],
      leadHip: [-0.70, -0.22, 0.10],
      leadKnee: [0.84, 0, 0],
      rearHip: [0.26, -0.22, -0.12],
      rearKnee: [0.56, 0, 0]
    }
  },
  rear_body_hook: {
    aimWeight: 0.55,
    isKick: false,
    windup: {
      pelvisPos: [-0.04, -0.18, 0.10],
      pelvisRot: [0.14, -0.66, -0.08],
      spineRot: [0.24, -0.34, -0.12],
      headRot: [-0.10, 0.80, 0.08],
      rearShoulder: [-0.60, 0.32, -0.54],
      rearElbow: [-1.52, -0.28, -0.22],
      leadHip: [-0.72, 0.16, 0.10],
      leadKnee: [0.88, 0, 0]
    },
    peak: {
      pelvisPos: [0.02, -0.16, 0.24],
      pelvisRot: [0.14, 0.30, 0.08],
      spineRot: [0.22, 0.54, 0.12],
      headRot: [-0.10, -0.70, -0.10],
      leadShoulder: [-0.78, -0.30, 0.18],
      leadElbow: [-2.16, 0.24, 0.28],
      rearShoulder: [-0.96, -0.22, -0.44],
      rearElbow: [-1.32, -0.46, -0.36],
      leadHip: [-0.68, 0.14, 0.10],
      leadKnee: [0.82, 0, 0],
      rearHip: [0.34, 0.22, -0.10],
      rearKnee: [0.52, 0, 0]
    }
  },
  rear_uppercut: {
    aimWeight: 0.85,
    isKick: false,
    windup: {
      pelvisPos: [-0.03, -0.18, 0.12],
      pelvisRot: [0.14, -0.58, -0.10],
      spineRot: [0.24, -0.26, -0.16],
      headRot: [-0.10, 0.72, 0.12],
      rearShoulder: [-0.25, 0.18, -0.22],
      rearElbow: [-1.56, -0.12, -0.12],
      leadHip: [-0.72, 0.18, 0.08],
      leadKnee: [0.86, 0, 0]
    },
    peak: {
      pelvisPos: [0.0, -0.02, 0.22],
      pelvisRot: [-0.04, 0.28, 0.06],
      spineRot: [-0.10, 0.48, 0.10],
      headRot: [0.14, -0.66, -0.08],
      leadShoulder: [-0.78, -0.30, 0.16],
      leadElbow: [-2.16, 0.24, 0.28],
      rearShoulder: [-1.22, 0.10, -0.05],
      rearElbow: [-1.36, -0.18, -0.10],
      leadHip: [-0.30, 0.14, 0.06],
      leadKnee: [0.26, 0, 0],
      rearHip: [0.26, 0.22, -0.08],
      rearKnee: [0.22, 0, 0]
    }
  },
  gazelle_hook: {
    aimWeight: 0.85,
    isKick: false,
    windup: {
      pelvisPos: [0.05, -0.25, 0.02],
      pelvisRot: [0.18, -0.14, 0.08],
      spineRot: [0.28, 0.24, 0.14],
      headRot: [-0.18, -0.10, -0.08],
      leadShoulder: [-0.55, -0.25, 0.42],
      leadElbow: [-1.62, 0.28, 0.24],
      leadHip: [-0.88, 0.18, 0.10],
      leadKnee: [1.12, 0, 0],
      rearHip: [0.18, -0.22, -0.12],
      rearKnee: [0.92, 0, 0]
    },
    peak: {
      pelvisPos: [-0.02, 0.12, 0.34], // explosive upward leap forward!
      pelvisRot: [-0.06, -0.76, -0.06],
      spineRot: [-0.08, -0.56, -0.10],
      headRot: [0.12, 1.12, 0.08],
      leadShoulder: [-1.52, 0.18, 0.66],
      leadElbow: [-1.32, 0.44, 0.48],
      rearShoulder: [-0.78, 0.32, -0.15],
      rearElbow: [-2.18, -0.24, -0.28],
      leadHip: [-0.42, -0.12, 0.08],
      leadKnee: [0.46, 0, 0],
      rearHip: [0.44, -0.18, -0.10],
      rearKnee: [0.38, 0, 0]
    }
  },
  slip_left: {
    aimWeight: 0,
    isKick: false,
    windup: {
      pelvisPos: [0.08, -0.10, 0.05],
      pelvisRot: [0.08, -0.50, 0.10],
      spineRot: [0.16, -0.18, 0.20],
      headRot: [-0.04, 0.56, -0.12]
    },
    peak: {
      pelvisPos: [0.16, -0.18, 0.14],
      pelvisRot: [0.14, -0.58, 0.16],
      spineRot: [0.24, -0.28, 0.32],
      headRot: [-0.10, 0.70, -0.22],
      leadShoulder: [-0.95, -0.26, 0.12],
      leadElbow: [-2.10, 0.22, 0.25],
      rearShoulder: [-0.88, 0.30, -0.14],
      rearElbow: [-2.18, -0.25, -0.24],
      leadHip: [-0.66, 0.18, 0.12],
      leadKnee: [0.84, 0, 0],
      rearHip: [0.18, -0.22, -0.14],
      rearKnee: [0.68, 0, 0]
    }
  },
  pull_back: {
    aimWeight: 0,
    isKick: false,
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
      leadShoulder: [-0.55, -0.18, 0.18], // Philly shell lead shoulder protective roll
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
    aimWeight: 0.4,
    isKick: true,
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
      pelvisPos: [0, -0.02, 0.12],
      pelvisRot: [-0.22, -0.18, -0.08],
      spineRot: [-0.18, -0.10, -0.08],
      headRot: [0.28, 0.24, 0.08],
      leadShoulder: [-0.32, -0.10, 0.35], // whip arm down for balance
      leadElbow: [-0.92, 0.10, 0.10],
      rearShoulder: [-0.82, 0.32, -0.15],
      rearElbow: [-2.12, -0.24, -0.26],
      leadHip: [-1.52, 0.02, 0.04],
      leadKnee: [0.10, 0, 0],
      leadFoot: [-0.35, 0, 0],
      rearHip: [0.20, -0.14, -0.05],
      rearKnee: [0.14, 0, 0]
    }
  },
  rear_low_kick: {
    aimWeight: 0.2,
    isKick: true,
    windup: {
      pelvisPos: [0.06, -0.05, 0.10],
      pelvisRot: [0.04, 0.35, 0.14],
      spineRot: [0.06, 0.15, 0.08],
      headRot: [0.06, -0.35, -0.14],
      leadHip: [-0.18, 0.55, 0.06],
      leadKnee: [0.22, 0, 0],
      rearHip: [-0.35, 0.10, -0.58],
      rearKnee: [1.12, 0, 0]
    },
    peak: {
      pelvisPos: [0.08, -0.03, 0.16],
      pelvisRot: [0.04, 1.18, 0.24],
      spineRot: [0.04, 0.12, 0.08],
      headRot: [0.06, -1.16, -0.22],
      leadShoulder: [-0.88, -0.28, 0.16],
      leadElbow: [-2.08, 0.22, 0.26],
      rearShoulder: [-0.18, 0.12, -0.68], // classic Dutch right-arm counterbalance whip!
      rearElbow: [-0.45, -0.12, -0.15],
      leadHip: [-0.06, 0.65, -0.22],
      leadKnee: [0.12, 0, 0],
      rearHip: [-0.38, 0.12, -1.04],
      rearKnee: [0.14, 0, 0],
      rearFoot: [0.48, 0, 0]
    }
  },
  lead_low_kick: {
    aimWeight: 0.2,
    isKick: true,
    windup: {
      pelvisPos: [-0.04, -0.05, 0.08],
      pelvisRot: [0.04, -0.68, -0.12],
      spineRot: [0.05, -0.10, -0.06],
      headRot: [0.06, 0.66, 0.10],
      leadHip: [-0.45, -0.10, 0.48],
      leadKnee: [0.95, 0, 0]
    },
    peak: {
      pelvisPos: [-0.06, -0.03, 0.16],
      pelvisRot: [0.04, -1.06, -0.20],
      spineRot: [0.05, -0.10, -0.06],
      headRot: [0.06, 1.04, 0.18],
      leadShoulder: [-0.22, -0.12, 0.62],
      leadElbow: [-0.52, 0.12, 0.15],
      rearShoulder: [-0.88, 0.28, -0.16],
      rearElbow: [-2.08, -0.22, -0.26],
      leadHip: [-0.46, -0.12, 0.96],
      leadKnee: [0.12, 0, 0],
      leadFoot: [0.44, 0, 0],
      rearHip: [0.06, -0.45, 0.18],
      rearKnee: [0.14, 0, 0]
    }
  },
  rear_body_kick: {
    aimWeight: 0.35,
    isKick: true,
    windup: {
      pelvisPos: [0.06, -0.04, 0.08],
      pelvisRot: [0.02, 0.42, 0.22],
      spineRot: [0.02, 0.12, 0.10],
      headRot: [0.08, -0.42, -0.22],
      leadHip: [-0.14, 0.60, 0.05],
      leadKnee: [0.18, 0, 0],
      rearHip: [-0.42, 0.10, -0.95],
      rearKnee: [1.32, 0, 0]
    },
    peak: {
      pelvisPos: [0.10, -0.02, 0.14],
      pelvisRot: [0.02, 1.28, 0.38],
      spineRot: [-0.04, 0.10, 0.14],
      headRot: [0.08, -1.24, -0.36],
      leadShoulder: [-0.88, -0.28, 0.16],
      leadElbow: [-2.10, 0.24, 0.28],
      rearShoulder: [-0.15, 0.12, -0.78],
      rearElbow: [-0.42, -0.10, -0.12],
      leadHip: [-0.04, 0.65, -0.36],
      leadKnee: [0.08, 0, 0],
      rearHip: [-0.36, 0.16, -1.48],
      rearKnee: [0.10, 0, 0],
      rearFoot: [0.55, 0, 0]
    }
  },
  switch_body_kick: {
    aimWeight: 0.35,
    isKick: true,
    windup: {
      pelvisPos: [-0.06, -0.06, 0.04],
      pelvisRot: [0.04, -0.72, -0.20],
      spineRot: [0.02, -0.12, -0.08],
      headRot: [0.08, 0.72, 0.20],
      leadHip: [-0.45, -0.12, 0.92],
      leadKnee: [1.28, 0, 0],
      rearHip: [-0.12, -0.42, 0.12],
      rearKnee: [0.22, 0, 0]
    },
    peak: {
      pelvisPos: [-0.10, -0.02, 0.14],
      pelvisRot: [0.02, -1.26, -0.38],
      spineRot: [-0.04, -0.10, -0.14],
      headRot: [0.08, 1.24, 0.36],
      leadShoulder: [-0.15, -0.12, 0.78],
      leadElbow: [-0.42, 0.10, 0.12],
      rearShoulder: [-0.88, 0.28, -0.16],
      rearElbow: [-2.10, -0.24, -0.28],
      leadHip: [-0.36, -0.16, 1.48],
      leadKnee: [0.10, 0, 0],
      leadFoot: [0.55, 0, 0],
      rearHip: [-0.04, -0.60, 0.36],
      rearKnee: [0.08, 0, 0]
    }
  },
  rear_high_kick: {
    aimWeight: 0.45,
    isKick: true,
    windup: {
      pelvisPos: [0.08, -0.04, 0.06],
      pelvisRot: [0.0, 0.48, 0.34],
      spineRot: [-0.04, 0.12, 0.18],
      headRot: [0.08, -0.48, -0.36],
      leadHip: [-0.12, 0.65, -0.12],
      leadKnee: [0.16, 0, 0],
      rearHip: [-0.55, 0.15, -1.25],
      rearKnee: [1.45, 0, 0]
    },
    peak: {
      pelvisPos: [0.14, -0.04, 0.14],
      pelvisRot: [-0.02, 1.34, 0.62],
      spineRot: [-0.08, 0.08, 0.22],
      headRot: [0.10, -1.30, -0.58],
      leadShoulder: [-0.86, -0.28, 0.16],
      leadElbow: [-2.12, 0.24, 0.28],
      rearShoulder: [-0.10, 0.10, -0.88],
      rearElbow: [-0.35, -0.10, -0.10],
      leadHip: [-0.04, 0.72, -0.60],
      leadKnee: [0.08, 0, 0],
      rearHip: [-0.42, 0.18, -1.96],
      rearKnee: [0.08, 0, 0],
      rearFoot: [0.58, 0, 0]
    }
  },
  rear_knee: {
    aimWeight: 0.3,
    isKick: true,
    windup: {
      pelvisPos: [0, -0.06, 0.14],
      pelvisRot: [0.02, -0.24, 0],
      spineRot: [0.06, -0.08, 0],
      headRot: [0.04, 0.28, 0],
      rearHip: [-0.72, 0.06, -0.06],
      rearKnee: [1.62, 0, 0]
    },
    peak: {
      pelvisPos: [0, 0.04, 0.34],
      pelvisRot: [-0.26, 0.14, 0.06],
      spineRot: [-0.22, 0.12, 0.04],
      headRot: [0.34, -0.20, -0.06],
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

// Programmed Defender Reactions (scaled dynamically by Intensity & Weight Ratio!)
const REACTION_POSES = {
  none: {},
  guard_high: {
    // Tight high temple shell — noticeably lifts elbows & exposes liver/ribs!
    pelvisPos: [0, -0.07, -0.04],
    pelvisRot: [0.05, -0.36, 0],
    spineRot: [0.12, -0.04, 0],
    headRot: [0.18, 0.36, 0],
    leadShoulder: [-1.34, -0.18, 0.10],
    leadElbow: [-2.18, 0.32, 0.28],
    rearShoulder: [-1.32, 0.18, -0.10],
    rearElbow: [-2.22, -0.32, -0.28]
  },
  guard_center: {
    // Narrow center earmuff shell — protects nose, exposes sides for hooks
    pelvisPos: [0, -0.06, -0.05],
    pelvisRot: [0.05, -0.26, 0],
    spineRot: [0.14, 0, 0],
    headRot: [0.16, 0.24, 0],
    leadShoulder: [-1.18, -0.38, -0.14],
    leadElbow: [-2.12, 0.36, 0.36],
    rearShoulder: [-1.16, 0.38, 0.14],
    rearElbow: [-2.14, -0.36, -0.36]
  },
  guard_low: {
    // Hands & elbows drop to ribs — head/chin left visibly open!
    pelvisPos: [0, -0.09, -0.03],
    pelvisRot: [0.08, -0.40, 0],
    spineRot: [0.16, -0.06, 0],
    headRot: [0.06, 0.40, 0],
    leadShoulder: [-0.42, -0.18, 0.18],
    leadElbow: [-1.42, 0.18, 0.22],
    rearShoulder: [-0.36, 0.18, -0.18],
    rearElbow: [-1.48, -0.18, -0.22]
  },
  parry_jab: {
    pelvisPos: [0, -0.05, -0.04],
    pelvisRot: [0.04, -0.52, 0],
    spineRot: [0.08, -0.14, 0],
    headRot: [0.08, 0.56, 0],
    rearShoulder: [-1.22, 0.14, -0.08],
    rearElbow: [-0.96, -0.12, -0.12],
    leadShoulder: [-0.88, -0.24, 0.16],
    leadElbow: [-1.82, 0.20, 0.26]
  },
  overextend_jab: {
    // Defender throws a probing jab that misses the attacker's slip / pull-back!
    pelvisPos: [0.02, -0.08, 0.20],
    pelvisRot: [0.08, -0.60, 0],
    spineRot: [0.16, -0.30, 0.04],
    headRot: [0.08, 0.72, 0],
    leadShoulder: [-1.52, -0.15, -0.05],
    leadElbow: [-0.14, 0.04, 0],
    rearShoulder: [-0.62, 0.24, -0.22],
    rearElbow: [-1.88, -0.20, -0.22]
  },
  head_snap: {
    // Clean head hit: chin snaps back, torso rocks backward (scales strongly with intensity & weight ratio!)
    recoilAmplified: true,
    pelvisPos: [0, -0.05, -0.18],
    pelvisRot: [-0.14, -0.18, -0.08],
    spineRot: [-0.26, 0.28, -0.12],
    headRot: [-0.52, 0.44, -0.20],
    leadShoulder: [-0.74, -0.22, 0.42],
    leadElbow: [-1.52, 0.12, 0.14],
    rearShoulder: [-0.68, 0.22, -0.42],
    rearElbow: [-1.62, -0.12, -0.14],
    leadHip: [-0.22, 0.16, 0.08],
    rearHip: [0.36, -0.22, -0.12],
    rearKnee: [0.48, 0, 0]
  },
  body_crunch: {
    // Clean liver / body shot: folds forward & down, arms clamp tight onto ribs!
    recoilAmplified: true,
    pelvisPos: [0.04, -0.20, -0.14],
    pelvisRot: [0.22, -0.22, -0.12],
    spineRot: [0.46, 0.18, -0.18],
    headRot: [0.22, 0.10, 0.12],
    leadShoulder: [-0.48, -0.32, 0.05],
    leadElbow: [-1.65, 0.42, 0.42],
    rearShoulder: [-0.42, 0.32, -0.05],
    rearElbow: [-1.72, -0.42, -0.42],
    leadHip: [-0.72, 0.18, 0.10],
    leadKnee: [0.92, 0, 0],
    rearHip: [0.16, -0.20, -0.12],
    rearKnee: [0.76, 0, 0]
  },
  leg_buckle: {
    // Heavy low kick: lead thigh sweeps inward, hip drops & stumbles!
    recoilAmplified: true,
    pelvisPos: [-0.08, -0.16, -0.10],
    pelvisRot: [0.10, -0.04, -0.16],
    spineRot: [0.16, -0.12, 0.18],
    headRot: [0.06, 0.24, -0.12],
    leadShoulder: [-0.64, -0.18, 0.42],
    leadElbow: [-1.45, 0.15, 0.18],
    rearShoulder: [-0.66, 0.20, -0.34],
    rearElbow: [-1.68, -0.18, -0.20],
    leadHip: [-0.48, -0.52, -0.32], // lead leg whipped inward!
    leadKnee: [0.88, 0, 0],
    rearHip: [0.24, -0.20, -0.14],
    rearKnee: [0.56, 0, 0]
  },
  push_back: {
    // Teep pushback: propelled backward on heels with arms flaring for balance
    recoilAmplified: true,
    pelvisPos: [0, -0.04, -0.28],
    pelvisRot: [-0.18, -0.30, 0],
    spineRot: [-0.20, -0.08, 0],
    headRot: [0.26, 0.34, 0],
    leadShoulder: [-0.62, -0.18, 0.56],
    leadElbow: [-1.18, 0.12, 0.14],
    rearShoulder: [-0.58, 0.18, -0.56],
    rearElbow: [-1.22, -0.12, -0.14],
    leadHip: [-0.18, 0.14, 0.08],
    leadKnee: [0.24, 0, 0],
    rearHip: [0.42, -0.22, -0.12],
    rearKnee: [0.52, 0, 0]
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
    // Clamp extreme joint rotation amplification while allowing vivid recoil displacement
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

/**
 * Computes lively idle breathing + bouncing guard pose.
 */
export function computeIdlePose(timeSec, phaseOffset = 0) {
  const b = Math.sin(timeSec * 4.4 + phaseOffset);
  const sway = Math.sin(timeSec * 2.2 + phaseOffset);
  const breathe = Math.sin(timeSec * 2.8 + phaseOffset * 0.7);
  return {
    ...GUARD_POSE,
    pelvisPos: [sway * 0.014, GUARD_POSE.pelvisPos[1] + b * 0.018, Math.cos(timeSec * 2.2 + phaseOffset) * 0.015],
    pelvisRot: [GUARD_POSE.pelvisRot[0], GUARD_POSE.pelvisRot[1] + sway * 0.03, sway * 0.015],
    spineRot: [GUARD_POSE.spineRot[0] + breathe * 0.025, GUARD_POSE.spineRot[1] + sway * 0.025, GUARD_POSE.spineRot[2]],
    leadShoulder: [GUARD_POSE.leadShoulder[0] + b * 0.04, GUARD_POSE.leadShoulder[1], GUARD_POSE.leadShoulder[2]],
    rearShoulder: [GUARD_POSE.rearShoulder[0] - b * 0.03, GUARD_POSE.rearShoulder[1], GUARD_POSE.rearShoulder[2]],
    leadKnee: [GUARD_POSE.leadKnee[0] - b * 0.05, 0, 0],
    rearKnee: [GUARD_POSE.rearKnee[0] - b * 0.05, 0, 0]
  };
}

/**
 * Computes attacker & defender poses for a single step at normalized progress u in [0, 1].
 * Incorporates:
 * - Height difference aim pitch compensation
 * - Intensity (0.1..1.0) scaling snap speed, extension commitment, and defender recoil
 * - Weight ratio (attackerMass / defenderMass) scaling how hard the defender absorbs strikes!
 */
export function evaluateStepPoses(step, u, timeSec, opts) {
  const { intensity = 0.75, heightDiffM = 0, weightRatio = 1.0 } = opts;
  const spec = STRIKE_POSES[step.strike] || STRIKE_POSES.jab;
  const idleA = computeIdlePose(timeSec, 0);
  const idleD = computeIdlePose(timeSec, 1.8);

  // Commitment scales subtly with intensity (higher intensity = deeper rotation & forward step)
  const commit = 0.80 + intensity * 0.25;

  // Phase timings within step [0..1]:
  // 0.00 - 0.24 : Windup / Chamber
  // 0.24 - 0.48 : Explosive Snap to Impact Peak (at u = 0.48)
  // 0.48 - 0.60 : Impact Hold / Follow-through
  // 0.60 - 1.00 : Crisp Retraction back to Guard
  let attackerPose;
  const windPose = blendPoses(idleA, spec.windup, commit);
  const peakPose = blendPoses(idleA, spec.peak, commit);

  // Apply height-difference aiming pitch to attacker peak pose!
  // If defender is taller (heightDiffM > 0), attacker pitches striking limb UP (more negative X);
  // If defender is shorter (heightDiffM < 0), attacker pitches striking limb DOWN (more positive X).
  if (spec.aimWeight > 0 && Math.abs(heightDiffM) > 0.01) {
    const pitchAdj = Math.max(-0.34, Math.min(0.34, -heightDiffM * 0.72 * spec.aimWeight));
    if (!spec.isKick) {
      if (step.limb === 'leadGlove') {
        peakPose.leadShoulder = [peakPose.leadShoulder[0] + pitchAdj, peakPose.leadShoulder[1], peakPose.leadShoulder[2]];
      } else {
        peakPose.rearShoulder = [peakPose.rearShoulder[0] + pitchAdj, peakPose.rearShoulder[1], peakPose.rearShoulder[2]];
      }
      peakPose.spineRot = [peakPose.spineRot[0] + pitchAdj * 0.25, peakPose.spineRot[1], peakPose.spineRot[2]];
    }
  }

  if (u < 0.24) {
    attackerPose = blendPoses(idleA, windPose, easeInOutQuad(u / 0.24));
  } else if (u < 0.48) {
    attackerPose = blendPoses(windPose, peakPose, easeOutCubic((u - 0.24) / 0.24));
  } else if (u < 0.60) {
    attackerPose = peakPose;
  } else {
    attackerPose = blendPoses(peakPose, idleA, easeInOutQuad((u - 0.60) / 0.40));
  }

  // --- Defender Reaction ---
  const rawReact = REACTION_POSES[step.reaction] || REACTION_POSES.none;
  // Physics impact absorption factor: heavier attacker vs lighter defender = larger recoil;
  // lighter attacker vs heavyweight defender = defender absorbs it stably!
  const absorptionRecoil = (0.35 + intensity * 0.92) * Math.pow(weightRatio, 0.72);
  const scaledReact = scaleReactionOffset(rawReact, absorptionRecoil);

  let defenderPose = idleD;
  if (step.reaction === 'overextend_jab') {
    // Defender throws their jab right as attacker evades!
    if (u < 0.42) {
      defenderPose = blendPoses(idleD, scaledReact, easeOutCubic(u / 0.42));
    } else {
      defenderPose = blendPoses(scaledReact, idleD, easeInOutQuad((u - 0.42) / 0.58));
    }
  } else if (step.reaction === 'guard_high' || step.reaction === 'guard_center' || step.reaction === 'guard_low' || step.reaction === 'parry_jab') {
    // Defensive guard reactions engage slightly before impact and stay held briefly so the user clearly sees the opening!
    if (u < 0.34) {
      defenderPose = blendPoses(idleD, scaledReact, easeOutCubic(u / 0.34));
    } else if (u < 0.78) {
      defenderPose = scaledReact;
    } else {
      defenderPose = blendPoses(scaledReact, idleD, easeInOutQuad((u - 0.78) / 0.22));
    }
  } else if (step.reaction && step.reaction !== 'none') {
    // Impact reactions (head_snap, body_crunch, leg_buckle, push_back) fire right at contact u = 0.44!
    if (u < 0.42) {
      defenderPose = idleD;
    } else if (u < 0.60) {
      defenderPose = blendPoses(idleD, scaledReact, easeOutCubic((u - 0.42) / 0.18));
    } else if (u < 0.76) {
      defenderPose = scaledReact;
    } else {
      defenderPose = blendPoses(scaledReact, idleD, easeInOutQuad((u - 0.76) / 0.24));
    }
  }

  return { attackerPose, defenderPose, isKick: spec.isKick };
}

/**
 * 3D Visual Effects Manager:
 * - Motion trails behind active striking glove or shin
 * - Expanding impact shockwave rings + spark particles scaled by Intensity & Weight Ratio
 * - Subtle camera shake impulse
 */
export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.enabled = true;
    this.bursts = [];
    this.shakeAmount = 0;

    // Motion trail buffer (ribbon of glowing spheres/line segments)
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

    // Secondary glowing beads along the trail for unmistakable 3D readability
    this.trailBeads = [];
    const beadGeo = new THREE.SphereGeometry(0.032, 8, 8);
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
        bead.scale.setScalar(0.35 + ratio * 0.95);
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

    // Expanding shockwave ring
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
    // Face sideways/upward slightly so visible from all cameras
    ring.rotation.y = Math.PI * 0.15;

    // Spark particles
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
    this.bursts.push({
      ring,
      sparks,
      age: 0,
      maxAge: 0.36,
      power
    });

    // Camera micro-shake impulse on clean heavy shots
    if (!isBlock && intensity > 0.35) {
      this.shakeAmount = Math.min(0.085, 0.022 * power);
    }
  }

  update(dt, camera) {
    // Update shockwaves & sparks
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

    // Decay camera shake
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
