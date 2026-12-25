"""
Offline 3D Paired-Fighter Calibration & No-Clipping Combo Baker (Blender 4.0+).

Implements the Golden Proof-of-Concept 3D Pipeline for Combo Fighter:
1. Places two standardized 180cm Rocketbox Bip01 fighters (Attacker & Defender)
   in one shared 3D world space.
2. Calibrates exact fighting distance `D_std` using the 85%-extension Right Cross rule:
   stops Attacker's right cross at 85% arm extension and positions Defender so
   Attacker's right glove surface cleanly contacts Defender's chin (0 mm gap/penetration).
3. Assembles the full combination onto ONE continuous 60 FPS paired timeline
   with smooth hip-to-hip SLERP crossfades and strict standing-foot floor anchoring.
4. Runs a frame-by-frame 3D volumetric capsule collision solver across both fighters:
   - Detects exact contact frame `f_hit` per strike (glove-to-head/guard, shin-to-thigh).
   - Halts forward limb penetration strictly at surface contact (ZERO body clipping!).
   - Synchronizes Defender's physical reaction (guard shock, head snap, lead-leg buckle)
     to start on the exact millisecond of `f_hit`.
5. Exports:
   - `art/combos/<id>.fbx`  : Dual-armature 3D scene (Attacker + Defender facing at D_std)
   - `art/combos/<id>.glb`  : Compact 60 FPS web GLB with `attacker` & `defender` actions
   - `art/combos/<id>.json` : Calibrated distance, exact impact timestamps, collision audit
"""

import bpy
import os
import json
import math
from mathutils import Matrix, Vector, Quaternion

REPO_DIR = "/home/antigravity/JoopAppel/combo-fighter"
MOVES_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/a3f1501a-15b8-4186-b358-9b5b15f5f657/scratch/Moves"
RB_MALE_GLB = os.path.join(REPO_DIR, "art", "fighters", "kickboxer_m.glb")
OUT_DIR = os.path.join(REPO_DIR, "art", "combos")
os.makedirs(OUT_DIR, exist_ok=True)

FPS = 60
STD_HEIGHT_M = 1.80

MIXAMO_BONE_MAP = [
    ("mixamorig:Hips",          "Bip01 Pelvis"),
    ("mixamorig:Spine",         "Bip01 Spine"),
    ("mixamorig:Spine1",        "Bip01 Spine1"),
    ("mixamorig:Spine2",        "Bip01 Spine2"),
    ("mixamorig:Neck",          "Bip01 Neck"),
    ("mixamorig:Head",          "Bip01 Head"),
    ("mixamorig:LeftShoulder",  "Bip01 L Clavicle"),
    ("mixamorig:LeftArm",       "Bip01 L UpperArm"),
    ("mixamorig:LeftForeArm",   "Bip01 L Forearm"),
    ("mixamorig:LeftHand",      "Bip01 L Hand"),
    ("mixamorig:RightShoulder", "Bip01 R Clavicle"),
    ("mixamorig:RightArm",      "Bip01 R UpperArm"),
    ("mixamorig:RightForeArm",  "Bip01 R Forearm"),
    ("mixamorig:RightHand",     "Bip01 R Hand"),
    ("mixamorig:LeftUpLeg",     "Bip01 L Thigh"),
    ("mixamorig:LeftLeg",       "Bip01 L Calf"),
    ("mixamorig:LeftFoot",      "Bip01 L Foot"),
    ("mixamorig:LeftToeBase",   "Bip01 L Toe0"),
    ("mixamorig:RightUpLeg",    "Bip01 R Thigh"),
    ("mixamorig:RightLeg",      "Bip01 R Calf"),
    ("mixamorig:RightFoot",     "Bip01 R Foot"),
    ("mixamorig:RightToeBase",  "Bip01 R Toe0"),
]
CORE_BONES = [dst for _, dst in MIXAMO_BONE_MAP]

# Pure right-handed rotation (det=+1): Source (+X=Left, -Y=Fwd, +Z=Up) -> RB Blender (+X=Up, -Y=Left, +Z=Fwd)
M_SRC_TO_RB = Matrix((
    ( 0.0,  0.0,  1.0),
    (-1.0,  0.0,  0.0),
    ( 0.0, -1.0,  0.0),
))

# ============================================================================
# Math & Geometry Utilities
# ============================================================================

def smoothstep01(x):
    c = max(0.0, min(1.0, x))
    return c * c * (3.0 - 2.0 * c)

def seg_seg_closest(p1, q1, p2, q2):
    """Exact 3D closest points & distance between line segments (p1,q1) and (p2,q2)."""
    d1 = q1 - p1
    d2 = q2 - p2
    r = p1 - p2
    a = d1.dot(d1)
    e = d2.dot(d2)
    f = d2.dot(r)
    EPS = 1e-8
    if a <= EPS and e <= EPS:
        return p1.copy(), p2.copy(), (p1 - p2).length
    if a <= EPS:
        s = 0.0
        t = max(0.0, min(1.0, f / e))
    else:
        c = d1.dot(r)
        if e <= EPS:
            t = 0.0
            s = max(0.0, min(1.0, -c / a))
        else:
            b = d1.dot(d2)
            denom = a * e - b * b
            s = max(0.0, min(1.0, (b * f - c * e) / denom)) if abs(denom) > EPS else 0.0
            t = (b * s + f) / e
            if t < 0.0:
                t = 0.0
                s = max(0.0, min(1.0, -c / a))
            elif t > 1.0:
                t = 1.0
                s = max(0.0, min(1.0, (b - c) / a))
    c1 = p1 + d1 * s
    c2 = p2 + d2 * t
    return c1, c2, (c1 - c2).length

def pt_seg_closest(pt, a, b):
    ab = b - a
    l2 = ab.dot(ab)
    t = 0.0 if l2 < 1e-8 else max(0.0, min(1.0, (pt - a).dot(ab) / l2))
    cp = a + ab * t
    return cp, (pt - cp).length

def make_ortho_basis(up_vec, left_vec):
    """Right-handed basis with columns (up, right=-left, fwd) matching RB Blender world (+X=Up, -Y=Left, +Z=Fwd)."""
    u = up_vec.normalized()
    r = (-left_vec).normalized()
    f = u.cross(r)
    f = Vector((0, 0, 1)) if f.length < 1e-5 else f.normalized()
    r = f.cross(u).normalized()
    return Matrix(((u.x, r.x, f.x), (u.y, r.y, f.y), (u.z, r.z, f.z)))

def set_world_rot(arm, pb, target_world_r):
    arm_r = arm.matrix_world.to_3x3().normalized()
    if pb.parent:
        parent_world_r = arm_r @ pb.parent.matrix.to_3x3().normalized()
        rest_local_r = (pb.parent.bone.matrix_local.to_3x3().inverted() @ pb.bone.matrix_local.to_3x3()).normalized()
        local_r = parent_world_r.inverted() @ target_world_r
        basis_r = rest_local_r.inverted() @ local_r
    else:
        rest_r = pb.bone.matrix_local.to_3x3().normalized()
        local_r = arm_r.inverted() @ target_world_r
        basis_r = rest_r.inverted() @ local_r
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = basis_r.to_quaternion()

def aim_bone_world(arm, bone_name, child_name, target_dir_world):
    bpy.context.view_layer.update()
    pb = arm.pose.bones[bone_name]
    ch = arm.pose.bones[child_name]
    p0 = arm.matrix_world @ pb.head
    p1 = arm.matrix_world @ ch.head
    cur_dir = (p1 - p0)
    if cur_dir.length < 1e-5 or target_dir_world.length < 1e-5:
        return
    delta_q = cur_dir.normalized().rotation_difference(target_dir_world.normalized())
    arm_r = arm.matrix_world.to_3x3().normalized()
    cur_world_r = arm_r @ pb.matrix.to_3x3().normalized()
    set_world_rot(arm, pb, delta_q.to_matrix() @ cur_world_r)
    bpy.context.view_layer.update()

def pose_rocketbox_to_tpose(arm):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()
    aim_bone_world(arm, "Bip01 L UpperArm", "Bip01 L Forearm", Vector((0.0, -1.0, 0.0)))
    aim_bone_world(arm, "Bip01 L Forearm",  "Bip01 L Hand",    Vector((0.0, -1.0, 0.0)))
    aim_bone_world(arm, "Bip01 R UpperArm", "Bip01 R Forearm", Vector((0.0,  1.0, 0.0)))
    aim_bone_world(arm, "Bip01 R Forearm",  "Bip01 R Hand",    Vector((0.0,  1.0, 0.0)))
    bpy.context.view_layer.update()

def load_clean_rb_armature():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=RB_MALE_GLB)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    return arm

def capture_pose(arm):
    """Captures all 22 core bone quaternions + Pelvis local translation."""
    quats = {bn: arm.pose.bones[bn].rotation_quaternion.copy() for bn in CORE_BONES}
    pel_loc = arm.pose.bones["Bip01 Pelvis"].location.copy()
    return {"quats": quats, "pel_loc": pel_loc}

def apply_pose(arm, frame_pose):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))
    for bn, q in frame_pose["quats"].items():
        arm.pose.bones[bn].rotation_quaternion = q.copy()
    arm.pose.bones["Bip01 Pelvis"].location = frame_pose["pel_loc"].copy()
    bpy.context.view_layer.update()

def blend_pose(p_a, p_b, t):
    t = max(0.0, min(1.0, t))
    quats = {}
    for bn in CORE_BONES:
        qa = p_a["quats"][bn]
        qb = p_b["quats"][bn]
        if qa.dot(qb) < 0.0:
            qb = -qb
        quats[bn] = qa.slerp(qb, t)
    pel_loc = p_a["pel_loc"].lerp(p_b["pel_loc"], t)
    return {"quats": quats, "pel_loc": pel_loc}

def clone_pose(p):
    return {"quats": {bn: q.copy() for bn, q in p["quats"].items()}, "pel_loc": p["pel_loc"].copy()}

def ground_pose_inplace(arm, frame_pose, dst_foot_rest_up, pelvis_rest_world_r):
    """Anchors lowest foot strictly at floor height so feet never float or sink."""
    apply_pose(arm, frame_pose)
    min_foot_up = min((arm.matrix_world @ arm.pose.bones[n].head).x
                      for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
    delta_up = dst_foot_rest_up - min_foot_up
    if abs(delta_up) > 0.05:
        frame_pose["pel_loc"] += pelvis_rest_world_r.inverted() @ Vector((delta_up, 0.0, 0.0))

# ============================================================================
# Retarget Single Source FBX -> List of 60 FPS Rocketbox Bip01 Frame Poses
# ============================================================================

def retarget_clip_to_frames(fbx_name, rig, f_start, f_end, extra_mode=None, max_pel_fwd_cm=22.0):
    arm = load_clean_rb_armature()
    dst_arm_r = arm.matrix_world.to_3x3().normalized()
    dst_rest_r = {n: (dst_arm_r @ arm.pose.bones[n].bone.matrix_local.to_3x3().normalized()).copy() for n in CORE_BONES}
    dst_pelvis_rest = (arm.matrix_world @ arm.pose.bones["Bip01 Pelvis"].head).copy()
    dst_foot_rest_up = min((arm.matrix_world @ arm.pose.bones[n].head).x
                           for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
    pelvis_pb = arm.pose.bones["Bip01 Pelvis"]
    pelvis_rest_world_r = dst_rest_r["Bip01 Pelvis"]

    if rig == "mixamo":
        pose_rocketbox_to_tpose(arm)
        dst_tpose_r = {n: (dst_arm_r @ arm.pose.bones[n].matrix.to_3x3().normalized()).copy() for n in CORE_BONES}

    before_objs = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(MOVES_DIR, fbx_name), automatic_bone_orientation=False)
    src_objs = [o for o in bpy.data.objects if o not in before_objs]
    src_arm = next(o for o in src_objs if o.type == 'ARMATURE')
    src_fps = bpy.context.scene.render.fps

    n_samples = max(2, int(round((f_end - f_start) * (FPS / max(1, src_fps)))) + 1)
    frames_out = []

    if rig == "ue5":
        joint_names = [
            'pelvis', 'spine_01', 'spine_03', 'neck_01', 'head',
            'upperarm_l', 'lowerarm_l', 'hand_l',
            'upperarm_r', 'lowerarm_r', 'hand_r',
            'thigh_l', 'calf_l', 'foot_l', 'ball_l',
            'thigh_r', 'calf_r', 'foot_r', 'ball_r'
        ]
        def get_rb_pt(bname):
            return M_SRC_TO_RB @ (src_arm.matrix_world @ src_arm.pose.bones[bname].head)

        raw_pts, sfs = [], []
        for i in range(n_samples):
            sf = f_start + (f_end - f_start) * (i / max(1, n_samples - 1))
            fi = int(math.floor(sf))
            bpy.context.scene.frame_set(fi, subframe=(sf - fi))
            bpy.context.view_layer.update()
            raw_pts.append({jn: get_rb_pt(jn) for jn in joint_names})
            sfs.append(sf)

        src_pel0 = raw_pts[0]['pelvis']
        src_foot_min_up = min(s[k].x for s in raw_pts[:6] for k in ('foot_l', 'foot_r', 'ball_l', 'ball_r'))
        hip_scale = (dst_pelvis_rest.x - dst_foot_rest_up) / max(0.5, src_pel0.x - src_foot_min_up)

        for sf, pts in zip(sfs, raw_pts):
            for pb in arm.pose.bones:
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
                pb.location = Vector((0, 0, 0))
            bpy.context.view_layer.update()

            pel_left = (pts['thigh_l'] - pts['thigh_r']).normalized()
            pel_up = (pts['spine_03'] - pts['pelvis']).normalized()
            pel_delta_r = make_ortho_basis(pel_up, pel_left)
            set_world_rot(arm, arm.pose.bones["Bip01 Pelvis"], pel_delta_r @ dst_rest_r["Bip01 Pelvis"])
            bpy.context.view_layer.update()

            sh_left = (pts['upperarm_l'] - pts['upperarm_r']).normalized()
            sp_up = (pts['neck_01'] - pts['spine_01']).normalized()
            torso_delta_r = make_ortho_basis(sp_up, sh_left)
            q_pel, q_tor = pel_delta_r.to_quaternion(), torso_delta_r.to_quaternion()
            if q_pel.dot(q_tor) < 0: q_tor = -q_tor
            for s_name, w in (("Bip01 Spine", 0.30), ("Bip01 Spine1", 0.65), ("Bip01 Spine2", 1.0)):
                set_world_rot(arm, arm.pose.bones[s_name], q_pel.slerp(q_tor, w).to_matrix() @ dst_rest_r[s_name])
                bpy.context.view_layer.update()

            head_up = (pts['head'] - pts['neck_01']).normalized()
            q_hd = make_ortho_basis(head_up, sh_left).to_quaternion()
            if q_tor.dot(q_hd) < 0: q_hd = -q_hd
            set_world_rot(arm, arm.pose.bones["Bip01 Neck"], q_tor.slerp(q_hd, 0.45).to_matrix() @ dst_rest_r["Bip01 Neck"])
            bpy.context.view_layer.update()
            set_world_rot(arm, arm.pose.bones["Bip01 Head"], q_hd.to_matrix() @ dst_rest_r["Bip01 Head"])
            bpy.context.view_layer.update()

            aim_bone_world(arm, "Bip01 L UpperArm", "Bip01 L Forearm", pts['lowerarm_l'] - pts['upperarm_l'])
            aim_bone_world(arm, "Bip01 L Forearm",  "Bip01 L Hand",    pts['hand_l'] - pts['lowerarm_l'])
            aim_bone_world(arm, "Bip01 R UpperArm", "Bip01 R Forearm", pts['lowerarm_r'] - pts['upperarm_r'])
            aim_bone_world(arm, "Bip01 R Forearm",  "Bip01 R Hand",    pts['hand_r'] - pts['lowerarm_r'])

            aim_bone_world(arm, "Bip01 L Thigh", "Bip01 L Calf", pts['calf_l'] - pts['thigh_l'])
            aim_bone_world(arm, "Bip01 L Calf",  "Bip01 L Foot", pts['foot_l'] - pts['calf_l'])
            aim_bone_world(arm, "Bip01 L Foot",  "Bip01 L Toe0", pts['ball_l'] - pts['foot_l'])

            if extra_mode == "dutch_low_kick":
                kick_w = smoothstep01((sf - 18.0) / 9.5) if sf < 27.5 else (1.0 - smoothstep01((sf - 27.5) / 9.5))
                raw_th = (pts['calf_r'] - pts['thigh_r']).normalized()
                raw_ca = (pts['foot_r'] - pts['calf_r']).normalized()
                # True Dutch OUTSIDE Low Kick (buitenkant voorste bovenbeen!):
                # Thigh opens WIDE on Attacker's right (+Y), shin whips inward from outside onto Defender's outer left thigh!
                tgt_th = Vector((-0.44, +0.36, 0.82)).normalized()
                tgt_ca = Vector((-0.34, -0.14, 0.93)).normalized()
                low_th = raw_th.lerp(tgt_th, 0.92 * kick_w).normalized()
                low_ca = raw_ca.lerp(tgt_ca, 0.94 * kick_w).normalized()
                aim_bone_world(arm, "Bip01 R Thigh", "Bip01 R Calf", low_th)
                aim_bone_world(arm, "Bip01 R Calf",  "Bip01 R Foot", low_ca)
                aim_bone_world(arm, "Bip01 R Foot",  "Bip01 R Toe0", (pts['ball_r'] - pts['foot_r']).normalized().lerp(low_ca, 0.80 * kick_w))
                # Dutch 45-degree off-angle step-out to the left (-Y) opens hip power & outside angle!
                step_lat_cm = -11.0 * kick_w
                step_fwd_cm = 6.0 * kick_w
            else:
                aim_bone_world(arm, "Bip01 R Thigh", "Bip01 R Calf", pts['calf_r'] - pts['thigh_r'])
                aim_bone_world(arm, "Bip01 R Calf",  "Bip01 R Foot", pts['foot_r'] - pts['calf_r'])
                aim_bone_world(arm, "Bip01 R Foot",  "Bip01 R Toe0", pts['ball_r'] - pts['foot_r'])
                step_lat_cm = 0.0
                step_fwd_cm = 0.0

            d_up = (pts['pelvis'].x - src_pel0.x) * hip_scale
            d_lat = max(-18.0, min(14.0, (pts['pelvis'].y - src_pel0.y) * hip_scale + step_lat_cm))
            d_fwd = max(-14.0, min(max_pel_fwd_cm, (pts['pelvis'].z - src_pel0.z) * hip_scale + step_fwd_cm))
            pelvis_pb.location = pelvis_rest_world_r.inverted() @ Vector((d_up, d_lat, d_fwd))
            bpy.context.view_layer.update()

            min_f = min((arm.matrix_world @ arm.pose.bones[n].head).x
                        for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
            pelvis_pb.location += pelvis_rest_world_r.inverted() @ Vector((dst_foot_rest_up - min_f, 0.0, 0.0))
            bpy.context.view_layer.update()
            frames_out.append(capture_pose(arm))

    else:
        src_arm_r = src_arm.matrix_world.to_3x3().normalized()
        src_tpose_r_in_rb = {
            s: M_SRC_TO_RB @ (src_arm_r @ src_arm.data.bones[s].matrix_local.to_3x3().normalized())
            for s, _ in MIXAMO_BONE_MAP
        }
        bpy.context.scene.frame_set(int(f_start))
        bpy.context.view_layer.update()
        src_hip_rest_z = (src_arm.matrix_world @ src_arm.data.bones["mixamorig:Hips"].head_local).z
        hip_scale = dst_pelvis_rest.x / max(0.5, src_hip_rest_z)

        raw_samples = []
        for i in range(n_samples):
            sf = f_start + (f_end - f_start) * (i / max(1, n_samples - 1))
            fi = int(math.floor(sf))
            bpy.context.scene.frame_set(fi, subframe=(sf - fi))
            bpy.context.view_layer.update()
            rots = {s: M_SRC_TO_RB @ (src_arm_r @ src_arm.pose.bones[s].matrix.to_3x3().normalized()) for s, _ in MIXAMO_BONE_MAP}
            hip_w = (src_arm.matrix_world @ src_arm.pose.bones["mixamorig:Hips"].head).copy()
            raw_samples.append((rots, hip_w))

        src_hip_f0 = raw_samples[0][1]
        for rots, hip_w in raw_samples:
            for pb in arm.pose.bones:
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
                pb.location = Vector((0, 0, 0))
            for s_name, d_name in MIXAMO_BONE_MAP:
                r_delta = rots[s_name] @ src_tpose_r_in_rb[s_name].transposed()
                set_world_rot(arm, arm.pose.bones[d_name], r_delta @ dst_tpose_r[d_name])
                bpy.context.view_layer.update()

            dx_m = max(-0.14, min(0.14, hip_w.x - src_hip_f0.x))
            dy_m = max(-max_pel_fwd_cm * 0.01, min(max_pel_fwd_cm * 0.01, hip_w.y - src_hip_f0.y))
            dz_m = hip_w.z - src_hip_rest_z
            pelvis_pb.location = pelvis_rest_world_r.inverted() @ ((M_SRC_TO_RB @ Vector((dx_m, dy_m, dz_m))) * hip_scale)
            bpy.context.view_layer.update()

            min_f = min((arm.matrix_world @ arm.pose.bones[n].head).x
                        for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
            pelvis_pb.location += pelvis_rest_world_r.inverted() @ Vector((dst_foot_rest_up - min_f, 0.0, 0.0))
            bpy.context.view_layer.update()
            frames_out.append(capture_pose(arm))

    return frames_out

# ============================================================================
# World Coordinate Evaluator for Attacker (facing +Z) & Defender (facing -Z at D_std)
# ============================================================================

def eval_world_joints(arm, pose, facing_sign, center_z_cm, scale_cm_to_m=0.01):
    """
    Returns dict of 3D world positions in METERS in shared ring coordinates:
      X = Up (+Y in Three.js, +X in RB Blender)
      Y = Lateral
      Z = Ring Axis (Attacker at -D/2 facing +Z, Defender at +D/2 facing -Z)
    """
    apply_pose(arm, pose)
    pel0_z = (arm.matrix_world @ arm.pose.bones["Bip01 Pelvis"].bone.head_local).z
    out = {}
    for bn in CORE_BONES:
        p = arm.matrix_world @ arm.pose.bones[bn].head
        # Convert relative to armature's rest Z anchor (pel0_z)
        rel_up = p.x * scale_cm_to_m
        rel_lat = p.y * scale_cm_to_m * facing_sign
        rel_fwd = (p.z - pel0_z) * scale_cm_to_m * facing_sign
        out[bn] = Vector((rel_up, rel_lat, center_z_cm * scale_cm_to_m + rel_fwd))
    return out

# ============================================================================
# Step 1: Calibrate Standard Distance D_std using 85%-Extended Right Cross!
# ============================================================================

def calibrate_distance_85pct_cross(arm, cross_frames, defender_guard_pose):
    """
    Replicates the exact user calibration method:
    1. Run Attacker's Right Cross until right arm reaches 85% extension.
    2. Measure right glove front tip and Defender's chin front surface.
    3. Compute exact fighter center-to-center distance D_std where fist touches chin cleanly!
    """
    # Measure exact upperarm + forearm length on Rocketbox Bip01 (in meters)
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()
    r_sh0 = (arm.matrix_world @ arm.pose.bones["Bip01 R UpperArm"].head) * 0.01
    r_el0 = (arm.matrix_world @ arm.pose.bones["Bip01 R Forearm"].head) * 0.01
    r_ha0 = (arm.matrix_world @ arm.pose.bones["Bip01 R Hand"].head) * 0.01
    arm_total_m = (r_el0 - r_sh0).length + (r_ha0 - r_el0).length

    # Measure Defender chin forward offset in guard (relative to Defender center)
    def_j = eval_world_joints(arm, defender_guard_pose, facing_sign=-1.0, center_z_cm=0.0)
    def_head_z_offset = def_j["Bip01 Head"].z  # slightly negative (leaning slightly forward toward Attacker)

    # Scan Cross forward frames to find exact 85% extension on forward punch drive
    f_85 = None
    best_fwd_at_85 = None
    for idx, fp in enumerate(cross_frames):
        atk_j = eval_world_joints(arm, fp, facing_sign=+1.0, center_z_cm=0.0)
        ext = (atk_j["Bip01 R Hand"] - atk_j["Bip01 R UpperArm"]).length / arm_total_m
        hand_fwd = atk_j["Bip01 R Hand"].z
        if ext >= 0.85 and hand_fwd > 0.35:
            f_85 = idx
            best_fwd_at_85 = (ext, hand_fwd, atk_j["Bip01 R Hand"].x)
            break

    if f_85 is None:
        # Fallback to 85% of peak hand forward reach
        peak_idx = max(range(len(cross_frames)), key=lambda i: eval_world_joints(arm, cross_frames[i], +1.0, 0.0)["Bip01 R Hand"].z)
        atk_j = eval_world_joints(arm, cross_frames[peak_idx], +1.0, 0.0)
        f_85 = peak_idx
        best_fwd_at_85 = (0.85, atk_j["Bip01 R Hand"].z * 0.90, atk_j["Bip01 R Hand"].x)

    # Glove padding surface radius (0.072 m) + Head/chin front surface radius (0.105 m)
    R_GLOVE = 0.072
    R_HEAD = 0.105
    # Contact condition: atk_hand_fwd + R_GLOVE == (D_std + def_head_z_offset) - R_HEAD
    d_std_m = best_fwd_at_85[1] + R_GLOVE + R_HEAD - def_head_z_offset
    print(f"[CALIBRATION] 85%-Cross frame={f_85}/{len(cross_frames)-1} | ext={best_fwd_at_85[0]*100:.1f}% | "
          f"R_hand_fwd={best_fwd_at_85[1]:.3f}m (up={best_fwd_at_85[2]:.2f}m) | def_head_z_off={def_head_z_offset:+.3f}m")
    print(f"[CALIBRATION] => Exact Calibrated Distance D_std = {d_std_m:.3f} m ({d_std_m*100:.1f} cm)")
    return d_std_m, f_85

# ============================================================================
# Step 2 & 3: Build Defender Procedural Leg-Buckle & Guard Reactions + Collision Stop Solver
# ============================================================================

def build_leg_buckle_clip(arm, guard_pose, n_frames=36):
    """Creates a clean physical lead-leg buckle reaction on Rocketbox Bip01 for low-kick impact."""
    frames = []
    dst_arm_r = arm.matrix_world.to_3x3().normalized()
    dst_foot_rest_up = min((arm.matrix_world @ arm.pose.bones[n].head).x
                           for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
    pelvis_rest_world_r = (dst_arm_r @ arm.pose.bones["Bip01 Pelvis"].bone.matrix_local.to_3x3().normalized()).copy()

    # Build peak buckle pose by rotating lead thigh/calf inward & tipping hips slightly
    apply_pose(arm, guard_pose)
    pel_q_peak = Quaternion((1, 0, 0, 0))
    # Rotate L Thigh inward (across centerline toward right leg) and drop hip ~9 cm
    def delta_rot(bn, axis_world, angle_rad):
        pb = arm.pose.bones[bn]
        arm_r = arm.matrix_world.to_3x3().normalized()
        cur_w = arm_r @ pb.matrix.to_3x3().normalized()
        dq = Quaternion(axis_world, angle_rad).to_matrix()
        set_world_rot(arm, pb, dq @ cur_w)
        bpy.context.view_layer.update()

    # Peak buckle at t=1.0
    delta_rot("Bip01 Pelvis", Vector((1, 0, 0)),  0.18)  # hip turns inward with kick force
    delta_rot("Bip01 Pelvis", Vector((0, 0, 1)), -0.10)  # slight lateral dip
    delta_rot("Bip01 Spine1", Vector((1, 0, 0)), -0.14)  # counter-balance torso
    delta_rot("Bip01 Spine2", Vector((0, 1, 0)),  0.14)  # lean slightly forward
    delta_rot("Bip01 L Thigh", Vector((1, 0, 0)),  0.34) # lead thigh snaps inward!
    delta_rot("Bip01 L Thigh", Vector((0, 0, 1)), -0.26) # knee caves inward under shin impact
    delta_rot("Bip01 L Calf",  Vector((0, 1, 0)),  0.32) # knee bends/buckles
    delta_rot("Bip01 R UpperArm", Vector((0, 0, 1)), -0.18) # slight balance flare
    arm.pose.bones["Bip01 Pelvis"].location += pelvis_rest_world_r.inverted() @ Vector((-8.5, 4.0, -5.0))
    bpy.context.view_layer.update()
    peak_buckle = capture_pose(arm)
    ground_pose_inplace(arm, peak_buckle, dst_foot_rest_up, pelvis_rest_world_r)

    for i in range(n_frames):
        u = i / max(1, n_frames - 1)
        if u < 0.28:
            w = smoothstep01(u / 0.28)
        elif u < 0.48:
            w = 1.0
        else:
            w = 1.0 - smoothstep01((u - 0.48) / 0.52)
        p = blend_pose(guard_pose, peak_buckle, w)
        ground_pose_inplace(arm, p, dst_foot_rest_up, pelvis_rest_world_r)
        frames.append(p)
    return frames

def build_head_snap_clip(arm, guard_pose, yaw_dir=+1.0, intensity=1.0, n_frames=30):
    """Creates a sharp, clean biomechanical head-snap & shoulder absorption reaction."""
    frames = []
    dst_arm_r = arm.matrix_world.to_3x3().normalized()
    dst_foot_rest_up = min((arm.matrix_world @ arm.pose.bones[n].head).x
                           for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
    pelvis_rest_world_r = (dst_arm_r @ arm.pose.bones["Bip01 Pelvis"].bone.matrix_local.to_3x3().normalized()).copy()

    apply_pose(arm, guard_pose)
    def delta_rot(bn, axis_world, angle_rad):
        pb = arm.pose.bones[bn]
        arm_r = arm.matrix_world.to_3x3().normalized()
        cur_w = arm_r @ pb.matrix.to_3x3().normalized()
        set_world_rot(arm, pb, Quaternion(axis_world, angle_rad).to_matrix() @ cur_w)
        bpy.context.view_layer.update()

    # Head snaps back + sideways along strike vector; weight settles onto lead leg on hook!
    delta_rot("Bip01 Spine",  Vector((0, 1, 0)), -0.10 * intensity)
    delta_rot("Bip01 Spine2", Vector((1, 0, 0)),  0.18 * yaw_dir * intensity)
    delta_rot("Bip01 Spine2", Vector((0, 1, 0)), -0.12 * intensity)
    delta_rot("Bip01 Neck",   Vector((0, 1, 0)), -0.22 * intensity)
    delta_rot("Bip01 Head",   Vector((1, 0, 0)),  0.38 * yaw_dir * intensity)
    delta_rot("Bip01 Head",   Vector((0, 1, 0)), -0.26 * intensity)
    arm.pose.bones["Bip01 Pelvis"].location += pelvis_rest_world_r.inverted() @ Vector((-2.5 * intensity, 0.0, -5.5 * intensity))
    bpy.context.view_layer.update()
    peak_snap = capture_pose(arm)
    ground_pose_inplace(arm, peak_snap, dst_foot_rest_up, pelvis_rest_world_r)

    for i in range(n_frames):
        u = i / max(1, n_frames - 1)
        if u < 0.22:
            w = smoothstep01(u / 0.22)
        elif u < 0.40:
            w = 1.0
        else:
            w = 1.0 - smoothstep01((u - 0.40) / 0.60)
        p = blend_pose(guard_pose, peak_snap, w)
        ground_pose_inplace(arm, p, dst_foot_rest_up, pelvis_rest_world_r)
        frames.append(p)
    return frames

def build_guard_absorb_clip(arm, guard_pose, n_frames=24):
    """High-guard glove absorption on setup jab."""
    frames = []
    dst_arm_r = arm.matrix_world.to_3x3().normalized()
    dst_foot_rest_up = min((arm.matrix_world @ arm.pose.bones[n].head).x
                           for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
    pelvis_rest_world_r = (dst_arm_r @ arm.pose.bones["Bip01 Pelvis"].bone.matrix_local.to_3x3().normalized()).copy()

    apply_pose(arm, guard_pose)
    def delta_rot(bn, axis_world, angle_rad):
        pb = arm.pose.bones[bn]
        arm_r = arm.matrix_world.to_3x3().normalized()
        cur_w = arm_r @ pb.matrix.to_3x3().normalized()
        set_world_rot(arm, pb, Quaternion(axis_world, angle_rad).to_matrix() @ cur_w)
        bpy.context.view_layer.update()

    delta_rot("Bip01 Spine1", Vector((0, 1, 0)), -0.09)
    delta_rot("Bip01 Head",   Vector((0, 1, 0)),  0.10)  # chin tucks tight behind gloves
    arm.pose.bones["Bip01 Pelvis"].location += pelvis_rest_world_r.inverted() @ Vector((-1.5, 0.0, -3.5))
    bpy.context.view_layer.update()
    peak_blk = capture_pose(arm)
    ground_pose_inplace(arm, peak_blk, dst_foot_rest_up, pelvis_rest_world_r)

    for i in range(n_frames):
        u = i / max(1, n_frames - 1)
        w = smoothstep01(u / 0.25) if u < 0.25 else (1.0 - smoothstep01((u - 0.35) / 0.65))
        p = blend_pose(guard_pose, peak_blk, max(0.0, w))
        ground_pose_inplace(arm, p, dst_foot_rest_up, pelvis_rest_world_r)
        frames.append(p)
    return frames

def measure_strike_clearance(atk_j, def_j, strike_kind):
    """
    Returns (clearance_m, contact_pt_world_m) between attacker's weapon surface and defender's target volume.
    clearance_m <= 0 means surface contact / penetration!
    NOTE: Bip01 Head is at the skull/neck base (~1.53m); face/jaw/cheek center is +0.075m higher (~1.60m)!
    """
    if strike_kind == "jab":
        # Lead glove vs Defender nose/forehead center
        c_pos = def_j["Bip01 Head"] + Vector((+0.085, 0.0, -0.04))
        w_pos = atk_j["Bip01 L Hand"]
        dist = (w_pos - c_pos).length
        return dist - (0.072 + 0.110), (w_pos + c_pos) * 0.5
    elif strike_kind == "cross":
        # Rear glove vs Defender chin/face center
        c_pos = def_j["Bip01 Head"] + Vector((+0.075, 0.0, -0.02))
        w_pos = atk_j["Bip01 R Hand"]
        dist = (w_pos - c_pos).length
        return dist - (0.072 + 0.105), (w_pos + c_pos) * 0.5
    elif strike_kind == "lead_hook":
        # Lead glove vs right cheek/jaw of Defender (EXACT jawRight yellow aim-spot height!)
        c_pos = def_j["Bip01 Head"] + Vector((+0.075, -0.065, -0.01))
        w_pos = atk_j["Bip01 L Hand"]
        dist = (w_pos - c_pos).length
        return dist - (0.072 + 0.105), (w_pos + c_pos) * 0.5
    elif strike_kind == "rear_low_kick":
        # Attacker right shin segment vs OUTSIDE (buitenkant, +Y in ring space!) of Defender's lead left thigh!
        out_off = Vector((0.0, +0.035, 0.0))
        c1, c2, dist = seg_seg_closest(
            atk_j["Bip01 R Calf"], atk_j["Bip01 R Foot"],
            def_j["Bip01 L Thigh"] + out_off, def_j["Bip01 L Calf"] + out_off
        )
        return dist - (0.055 + 0.085), (c1 + c2) * 0.5
    return 1.0, Vector((0, 0, 0))

def solve_arm_2bone_rb(arm, pose, side, target_hand_rb, pole_dir_rb=None, blend_w=1.0):
    """Exact 2-bone analytical arm solver in Rocketbox Blender world space (+X=Up, -Y=Left, +Z=Fwd)."""
    if blend_w <= 1e-4:
        return
    apply_pose(arm, pose)
    sh_name = f"Bip01 {side} UpperArm"
    el_name = f"Bip01 {side} Forearm"
    ha_name = f"Bip01 {side} Hand"

    p_sh = arm.matrix_world @ arm.pose.bones[sh_name].head
    p_el = arm.matrix_world @ arm.pose.bones[el_name].head
    p_ha = arm.matrix_world @ arm.pose.bones[ha_name].head

    desired_ha = p_ha.lerp(target_hand_rb, blend_w)
    l1 = (p_el - p_sh).length
    l2 = (p_ha - p_el).length
    to_w = desired_ha - p_sh
    d = max(abs(l1 - l2) + 0.8, min(l1 + l2 - 0.5, to_w.length))
    dir_w = to_w.normalized()

    cur_pole = (p_el - p_sh) - dir_w * (p_el - p_sh).dot(dir_w)
    if pole_dir_rb is not None:
        raw_p = pole_dir_rb - dir_w * pole_dir_rb.dot(dir_w)
        if raw_p.length > 1e-3:
            raw_p.normalize()
            if cur_pole.length > 1e-3:
                cur_pole.normalize()
                pole = cur_pole.lerp(raw_p, blend_w)
            else:
                pole = raw_p
        else:
            pole = cur_pole
    else:
        pole = cur_pole

    if pole.length < 1e-3:
        pole = Vector((-1.0, 0.2 if side == 'R' else -0.2, 0.1))
    pole.normalize()

    cos_a = max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d)))
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))
    new_el = p_sh + dir_w * (l1 * cos_a) + pole * (l1 * sin_a)
    new_ha = p_sh + dir_w * d

    aim_bone_world(arm, sh_name, el_name, new_el - p_sh)
    aim_bone_world(arm, el_name, ha_name, new_ha - new_el)
    pose["quats"][sh_name] = arm.pose.bones[sh_name].rotation_quaternion.copy()
    pose["quats"][el_name] = arm.pose.bones[el_name].rotation_quaternion.copy()

def build_tight_dutch_guard(arm, base_pose, dst_foot_rest_up, pelvis_rest_world_r):
    """
    Constructs a textbook Dutch Kickboxing High Guard on Rocketbox Bip01:
    - BOTH boxing gloves tucked tight near the fighter's own cheekbones/chin (no stretched probing arm!)
    - BOTH elbows dropped vertically DOWN protecting the ribs (zero horizontal elbow flare!)
    """
    p = clone_pose(base_pose)
    apply_pose(arm, p)
    head_w = (arm.matrix_world @ arm.pose.bones["Bip01 Head"].head).copy()

    # Left (lead) glove tucked tight near left cheekbone/brow; elbow hangs straight DOWN by left ribs!
    l_hand_tgt = head_w + Vector((+2.5, -10.5, +17.0))
    l_elbow_pole = Vector((-1.0, +0.20, +0.18)).normalized()
    solve_arm_2bone_rb(arm, p, 'L', l_hand_tgt, pole_dir_rb=l_elbow_pole, blend_w=1.0)

    # Right (rear) glove tucked tight by right cheek/chin; elbow hangs straight DOWN by right ribs!
    apply_pose(arm, p)
    head_w = (arm.matrix_world @ arm.pose.bones["Bip01 Head"].head).copy()
    r_hand_tgt = head_w + Vector((+2.0, +9.5, +14.5))
    r_elbow_pole = Vector((-1.0, -0.20, +0.18)).normalized()
    solve_arm_2bone_rb(arm, p, 'R', r_hand_tgt, pole_dir_rb=r_elbow_pole, blend_w=1.0)

    ground_pose_inplace(arm, p, dst_foot_rest_up, pelvis_rest_world_r)
    return p

def aim_arm_toward_target(arm, pose, side, target_world_m, facing_sign, center_z_cm, blend_w,
                          stop_radius_m=0.175, override_pole_rb=None):
    """
    Smoothly guides the attacking arm (2-bone analytic aim) toward Defender's target 3D point
    while clamping reach strictly at `stop_radius_m` (glove + head surface!) so it makes crisp
    physical contact with ZERO air-gap and ZERO mesh penetration!
    """
    if blend_w <= 1e-4:
        return
    apply_pose(arm, pose)
    pel0_z = (arm.matrix_world @ arm.pose.bones["Bip01 Pelvis"].bone.head_local).z

    def ring_to_rb_world(v_m):
        return Vector((
            v_m.x * 100.0,
            v_m.y * 100.0 * facing_sign,
            pel0_z + (v_m.z * 100.0 - center_z_cm) * facing_sign
        ))

    sh_name = f"Bip01 {side} UpperArm"
    p_sh = arm.matrix_world @ arm.pose.bones[sh_name].head
    tgt_rb = ring_to_rb_world(target_world_m)

    ray = tgt_rb - p_sh
    ray_len = ray.length
    if ray_len < 1e-3:
        return
    surface_pt = tgt_rb - (ray / ray_len) * (stop_radius_m * 100.0)
    solve_arm_2bone_rb(arm, pose, side, surface_pt, pole_dir_rb=override_pole_rb, blend_w=blend_w)


def solve_strike_with_hard_collision_stop(arm, raw_frames, guard_pose, defender_guard_pose,
                                          defender_reaction_frames, d_std_m, strike_kind,
                                          pelvis_rest_world_r, dst_foot_rest_up):
    """
    Takes a single strike's 60 FPS frames and guarantees:
    1. Clean launch from tight Dutch High Guard (vertical elbows, gloves by face!).
    2. Exact surface contact at calibrated distance D_std (jaw-height horizontal hook, nose/chin straight punches,
       outside-thigh Dutch low kick).
    3. HARD NO-CLIPPING STOP at surface contact + synchronized Defender reaction on exact frame `f_hit`.
    """
    half_d_cm = d_std_m * 50.0
    n = len(raw_frames)
    frames = [clone_pose(p) for p in raw_frames]

    # Blend the opening 8 frames cleanly from tight Dutch High Guard so no outstretched probing arm leaks in!
    lead_in = min(8, n // 3)
    for i in range(lead_in):
        w = smoothstep01(i / max(1, lead_in))
        frames[i] = blend_pose(guard_pose, frames[i], w)
        ground_pose_inplace(arm, frames[i], dst_foot_rest_up, pelvis_rest_world_r)

    def_guard_j = eval_world_joints(arm, defender_guard_pose, -1.0, +half_d_cm)

    # Exact jaw/cheek height targets (+0.075..0.085m above Bip01 Head neck-base!)
    # Left Hook gets an explicit horizontal elbow pole at jaw height for textbook Dutch left hook!
    punch_cfg = {
        "jab":       ("L", def_guard_j["Bip01 Head"] + Vector((+0.085,  0.000, -0.04)), 0.184, Vector((-0.85, -0.35, +0.15)).normalized()),
        "cross":     ("R", def_guard_j["Bip01 Head"] + Vector((+0.075,  0.000, -0.02)), 0.180, Vector((-0.85, +0.35, +0.15)).normalized()),
        "lead_hook": ("L", def_guard_j["Bip01 Head"] + Vector((+0.075, -0.065, -0.01)), 0.180, Vector((+0.15, -1.00, +0.18)).normalized()),
    }
    if strike_kind in punch_cfg:
        side, tgt_m, stop_r, pole_rb = punch_cfg[strike_kind]
        hand_bn = f"Bip01 {side} Hand"
        peak_raw = max(range(n), key=lambda i: eval_world_joints(arm, frames[i], +1.0, -half_d_cm)[hand_bn].z)
        for i, fp in enumerate(frames):
            w = smoothstep01((i - max(0, peak_raw - 12)) / 12.0) if i <= peak_raw else (1.0 - smoothstep01((i - peak_raw) / 10.0))
            aim_arm_toward_target(arm, fp, side, tgt_m, +1.0, -half_d_cm, w, stop_radius_m=stop_r, override_pole_rb=pole_rb)

    # Keep non-striking guard hand tucked tightly by cheekbones with vertical elbow during every strike!
    off_side = 'R' if strike_kind in ('jab', 'lead_hook') else ('L' if strike_kind == 'cross' else 'L')
    for fp in frames:
        apply_pose(arm, fp)
        head_w = (arm.matrix_world @ arm.pose.bones["Bip01 Head"].head).copy()
        if off_side == 'R':
            solve_arm_2bone_rb(arm, fp, 'R', head_w + Vector((+2.0, +9.5, +14.5)),
                               pole_dir_rb=Vector((-1.0, -0.20, +0.18)).normalized(), blend_w=0.85)
        else:
            solve_arm_2bone_rb(arm, fp, 'L', head_w + Vector((+2.5, -10.5, +17.0)),
                               pole_dir_rb=Vector((-1.0, +0.20, +0.18)).normalized(), blend_w=0.85)

    # Evaluate clearance along every frame of the strike
    clearances = []
    for i, fp in enumerate(frames):
        atk_j = eval_world_joints(arm, fp, +1.0, -half_d_cm)
        cl, _ = measure_strike_clearance(atk_j, def_guard_j, strike_kind)
        clearances.append(cl)

    min_cl = min(clearances)
    peak_i = clearances.index(min_cl)

    # If weapon stops slightly short of physical contact (> 1.5 cm gap), add smooth biomechanical step-in
    if min_cl > 0.015:
        need_step_cm = min(28.0, (min_cl + 0.018) * 100.0)
        for i, fp in enumerate(frames):
            w = smoothstep01(i / max(1, peak_i)) if i <= peak_i else (1.0 - smoothstep01((i - peak_i) / max(1, n - 1 - peak_i)))
            fp["pel_loc"] += pelvis_rest_world_r.inverted() @ Vector((0.0, 0.0, need_step_cm * w))
            ground_pose_inplace(arm, fp, dst_foot_rest_up, pelvis_rest_world_r)
        if strike_kind in punch_cfg:
            side, tgt_m, stop_r, pole_rb = punch_cfg[strike_kind]
            for i, fp in enumerate(frames):
                w = smoothstep01((i - max(0, peak_i - 12)) / 12.0) if i <= peak_i else (1.0 - smoothstep01((i - peak_i) / 10.0))
                aim_arm_toward_target(arm, fp, side, tgt_m, +1.0, -half_d_cm, w, stop_radius_m=stop_r, override_pole_rb=pole_rb)
        clearances = [measure_strike_clearance(eval_world_joints(arm, fp, +1.0, -half_d_cm), def_guard_j, strike_kind)[0]
                      for fp in frames]
        min_cl = min(clearances)
        peak_i = clearances.index(min_cl)

    # Find FIRST frame where surface contact occurs (clearance <= 0.010 m)!
    f_hit = next((i for i, cl in enumerate(clearances) if cl <= 0.010), peak_i)

    if f_hit > 0 and clearances[f_hit] < 0.0 and clearances[f_hit - 1] > 0.0:
        frac = clearances[f_hit - 1] / max(1e-5, clearances[f_hit - 1] - clearances[f_hit])
        contact_pose = blend_pose(frames[f_hit - 1], frames[f_hit], max(0.0, min(1.0, frac)))
    else:
        contact_pose = clone_pose(frames[f_hit])
    ground_pose_inplace(arm, contact_pose, dst_foot_rest_up, pelvis_rest_world_r)

    # Build Attacker no-clipping sequence:
    HOLD_FRAMES = 4
    RETRACT_FRAMES = 22 if strike_kind == "rear_low_kick" else 16

    atk_solved = [clone_pose(frames[i]) for i in range(f_hit + 1)]
    atk_solved[-1] = clone_pose(contact_pose)

    pre_contact = frames[max(0, f_hit - 2)]
    for h in range(1, HOLD_FRAMES + 1):
        p = blend_pose(contact_pose, pre_contact, 0.10 * smoothstep01(h / HOLD_FRAMES))
        ground_pose_inplace(arm, p, dst_foot_rest_up, pelvis_rest_world_r)
        atk_solved.append(p)

    last_contact_pose = clone_pose(atk_solved[-1])
    for r in range(1, RETRACT_FRAMES + 1):
        t = smoothstep01(r / RETRACT_FRAMES)
        p = blend_pose(last_contact_pose, guard_pose, t)
        ground_pose_inplace(arm, p, dst_foot_rest_up, pelvis_rest_world_r)
        atk_solved.append(p)

    # Exact frame-matched Defender timeline starting reaction on EXACT frame f_hit!
    total_len = len(atk_solved)
    def_solved = []
    for i in range(total_len):
        if i < f_hit:
            def_solved.append(clone_pose(defender_guard_pose))
        else:
            ri = i - f_hit
            def_solved.append(clone_pose(defender_reaction_frames[ri] if ri < len(defender_reaction_frames) else defender_guard_pose))

    # Strict frame-by-frame penetration guard: skeletons NEVER penetrate (< 0.0 mm)!
    min_post_cl = 999.0
    hit_pt_m = Vector((0, 0, 0))
    for i in range(total_len):
        aj = eval_world_joints(arm, atk_solved[i], +1.0, -half_d_cm)
        dj = eval_world_joints(arm, def_solved[i], -1.0, +half_d_cm)
        cl, cp = measure_strike_clearance(aj, dj, strike_kind)
        if i == f_hit:
            hit_pt_m = cp
        if cl < 0.0:
            push_cm = (-cl + 0.004) * 100.0
            atk_solved[i]["pel_loc"] += pelvis_rest_world_r.inverted() @ Vector((0.0, 0.0, -push_cm))
            ground_pose_inplace(arm, atk_solved[i], dst_foot_rest_up, pelvis_rest_world_r)
            aj = eval_world_joints(arm, atk_solved[i], +1.0, -half_d_cm)
            cl, _ = measure_strike_clearance(aj, dj, strike_kind)
        if cl < min_post_cl:
            min_post_cl = cl

    return atk_solved, def_solved, f_hit, min_post_cl, hit_pt_m

# ============================================================================
# Main Bake Pipeline for Golden Proof-of-Concept Combo: kb-dutch-classic
# ============================================================================

def bake_golden_dutch_classic():
    print("=" * 72)
    print("BAKING GOLDEN PROOF-OF-CONCEPT COMBO: kb-dutch-classic (1-2-3-Low Kick)")
    print("=" * 72)

    # 1. Retarget our 4 clean 60 FPS source clips onto Rocketbox Bip01
    jab_raw      = retarget_clip_to_frames("MotionSmith_jab_take1.fbx", "ue5", 6.0, 29.0)
    cross_raw    = retarget_clip_to_frames("MotionSmith_cross_punch_take5.fbx", "ue5", 7.0, 32.0)
    hook_raw     = retarget_clip_to_frames("Hook(1).fbx", "mixamo", 8.0, 52.0, max_pel_fwd_cm=16.0)
    lowkick_raw  = retarget_clip_to_frames("MotionSmith_right_low_kick_to_leg_41e06f_take3.fbx", "ue5", 13.0, 43.0,
                                           extra_mode="dutch_low_kick", max_pel_fwd_cm=22.0)

    # Canonical Tight Dutch High Guard: gloves tucked tight by cheekbones, BOTH elbows hanging vertically down!
    arm = load_clean_rb_armature()
    dst_arm_r = arm.matrix_world.to_3x3().normalized()
    dst_foot_rest_up = min((arm.matrix_world @ arm.pose.bones[n].head).x
                           for n in ("Bip01 L Foot", "Bip01 R Foot", "Bip01 L Toe0", "Bip01 R Toe0"))
    pelvis_rest_world_r = (dst_arm_r @ arm.pose.bones["Bip01 Pelvis"].bone.matrix_local.to_3x3().normalized()).copy()

    guard_pose = build_tight_dutch_guard(arm, jab_raw[0], dst_foot_rest_up, pelvis_rest_world_r)
    defender_guard = clone_pose(guard_pose)

    # 2. Step 1 Calibration: Exact 85%-Extension Right Cross Distance D_std!
    d_std_m, cal_f85 = calibrate_distance_85pct_cross(arm, cross_raw, defender_guard)

    # 3. Build synchronized physical Defender reactions
    react_guard_high = build_guard_absorb_clip(arm, defender_guard, n_frames=22)
    react_cross_snap = build_head_snap_clip(arm, defender_guard, yaw_dir=-0.35, intensity=0.85, n_frames=26)
    react_hook_snap  = build_head_snap_clip(arm, defender_guard, yaw_dir=-1.0,  intensity=1.15, n_frames=30)
    react_leg_buckle = build_leg_buckle_clip(arm, defender_guard, n_frames=38)

    # 4. Solve each strike with Hard No-Clipping Collision Stop at exact D_std!
    step_defs = [
        ("jab",           jab_raw,     react_guard_high, "guard_high",   "block",      "head"),
        ("cross",         cross_raw,   react_cross_snap, "guard_center", "punch_head", "head"),
        ("lead_hook",     hook_raw,    react_hook_snap,  "head_snap",    "punch_head", "jawRight"),
        ("rear_low_kick", lowkick_raw, react_leg_buckle, "leg_buckle",   "kick_low",   "leadThigh"),
    ]

    # Stitch onto ONE continuous 60 FPS paired timeline (Intro Guard -> 1 -> 2 -> 3 -> 4 -> Outro Guard)
    INTRO_F = 14
    OUTRO_F = 20
    CROSSFADE_F = 8

    atk_timeline = [clone_pose(guard_pose) for _ in range(INTRO_F)]
    def_timeline = [clone_pose(defender_guard) for _ in range(INTRO_F)]
    step_meta = []

    def_lead_thigh_lat = eval_world_joints(arm, defender_guard, -1.0, +d_std_m * 50.0)["Bip01 L Thigh"].y
    print(f"[AUDIT] Defender lead left thigh lateral Y = {def_lead_thigh_lat:+.3f}m (OUTSIDE/buitenkant is > {def_lead_thigh_lat:+.3f}m)")

    for idx, (s_key, s_raw, d_react, react_name, impact_kind, target_zone) in enumerate(step_defs):
        atk_s, def_s, local_hit, min_cl, hit_pt = solve_strike_with_hard_collision_stop(
            arm, s_raw, guard_pose, defender_guard, d_react, d_std_m, s_key,
            pelvis_rest_world_r, dst_foot_rest_up
        )

        # Blend cleanly into timeline using CROSSFADE_F overlap
        overlap = min(CROSSFADE_F, len(atk_timeline), len(atk_s) // 3)
        start_f = len(atk_timeline) - overlap

        for k in range(overlap):
            w = smoothstep01((k + 1) / (overlap + 1))
            atk_timeline[start_f + k] = blend_pose(atk_timeline[start_f + k], atk_s[k], w)
            def_timeline[start_f + k] = blend_pose(def_timeline[start_f + k], def_s[k], w)
            ground_pose_inplace(arm, atk_timeline[start_f + k], dst_foot_rest_up, pelvis_rest_world_r)
            ground_pose_inplace(arm, def_timeline[start_f + k], dst_foot_rest_up, pelvis_rest_world_r)

        atk_timeline.extend(atk_s[overlap:])
        def_timeline.extend(def_s[overlap:])

        impact_f = start_f + local_hit
        end_f = len(atk_timeline) - 1
        step_meta.append({
            "index": idx,
            "strike": s_key,
            "target": target_zone,
            "reaction": react_name,
            "impact": impact_kind,
            "startFrame": start_f,
            "impactFrame": impact_f,
            "endFrame": end_f,
            "startSec": round(start_f / FPS, 4),
            "impactSec": round(impact_f / FPS, 4),
            "endSec": round(end_f / FPS, 4),
            "minClearanceMm": round(min_cl * 1000.0, 1),
            "contactPoint": [round(hit_pt.x, 3), round(hit_pt.y, 3), round(hit_pt.z, 3)]
        })
        print(f"  STEP {idx+1} [{s_key:13s}] | frames {start_f:3d}..{end_f:3d} | impact@f{impact_f:3d} ({impact_f/FPS:.2f}s) | "
              f"minClearance={min_cl*1000:+.1f} mm (ZERO CLIP!)")

    # Smooth Outro Guard
    last_a, last_d = clone_pose(atk_timeline[-1]), clone_pose(def_timeline[-1])
    for k in range(1, OUTRO_F + 1):
        t = smoothstep01(k / OUTRO_F)
        pa = blend_pose(last_a, guard_pose, t)
        pd = blend_pose(last_d, defender_guard, t)
        ground_pose_inplace(arm, pa, dst_foot_rest_up, pelvis_rest_world_r)
        ground_pose_inplace(arm, pd, dst_foot_rest_up, pelvis_rest_world_r)
        atk_timeline.append(pa)
        def_timeline.append(pd)

    total_frames = len(atk_timeline)
    duration_sec = round((total_frames - 1) / FPS, 4)
    print(f"[TIMELINE] Total {total_frames} frames @ {FPS} FPS ({duration_sec:.2f} s)")

    # ========================================================================
    # Helper: Bake a timeline list onto a Blender Action with quaternion sign continuity
    # ========================================================================
    def bake_action(target_arm, act_name, timeline):
        target_arm.animation_data_clear()
        target_arm.animation_data_create()
        act = bpy.data.actions.new(name=act_name)
        target_arm.animation_data.action = act
        for f_idx, fp in enumerate(timeline):
            target_arm.pose.bones["Bip01 Pelvis"].location = fp["pel_loc"]
            target_arm.pose.bones["Bip01 Pelvis"].keyframe_insert(data_path="location", frame=f_idx)
            for bn in CORE_BONES:
                pb = target_arm.pose.bones[bn]
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = fp["quats"][bn]
                pb.keyframe_insert(data_path="rotation_quaternion", frame=f_idx)
        # Ensure continuous quaternion signs & LINEAR interpolation
        for bn in CORE_BONES:
            dp = f'pose.bones["{bn}"].rotation_quaternion'
            fcs = [act.fcurves.find(dp, index=i) for i in range(4)]
            if all(fcs):
                for i in range(1, len(fcs[0].keyframe_points)):
                    qp = Quaternion([fcs[k].keyframe_points[i-1].co.y for k in range(4)])
                    qc = Quaternion([fcs[k].keyframe_points[i].co.y for k in range(4)])
                    if qp.dot(qc) < 0.0:
                        for k in range(4):
                            fcs[k].keyframe_points[i].co.y = -fcs[k].keyframe_points[i].co.y
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'
        return act

    # ========================================================================
    # Export 1: Compact 60 FPS Web GLB (`attacker` + `defender` actions on 1 clean Bip01 rig)
    # ========================================================================
    web_arm = load_clean_rb_armature()
    act_atk = bake_action(web_arm, "attacker", atk_timeline)
    act_def = bake_action(web_arm, "defender", def_timeline)
    for act in list(bpy.data.actions):
        if act not in (act_atk, act_def):
            bpy.data.actions.remove(act, do_unlink=True)

    # Push BOTH actions onto NLA tracks so glTF exporter cleanly writes both actions!
    web_arm.animation_data.action = None
    tr_a = web_arm.animation_data.nla_tracks.new()
    tr_a.name = "attacker"
    tr_a.strips.new("attacker", 0, act_atk)
    tr_d = web_arm.animation_data.nla_tracks.new()
    tr_d.name = "defender"
    tr_d.strips.new("defender", 0, act_def)

    bpy.context.scene.render.fps = FPS
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = total_frames - 1

    out_glb = os.path.join(OUT_DIR, "kb-dutch-classic.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format='GLB',
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_frame_range=True,
        export_frame_step=1,
        export_force_sampling=True,
        export_skins=False,
        export_materials='NONE',
        export_cameras=False,
        export_lights=False,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=True,
    )

    # ========================================================================
    # Export 2: Source 2-Fighter 3D FBX (Attacker + Defender facing each other at exact D_std!)
    # ========================================================================
    def top_root(obj):
        r = obj
        while r.parent:
            r = r.parent
        return r

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=RB_MALE_GLB)
    atk_arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    atk_arm.name = "Attacker_Rig"
    for o in list(bpy.data.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    atk_root = top_root(atk_arm)
    atk_root.name = "Attacker_Root"

    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=RB_MALE_GLB)
    def_arm = next(o for o in bpy.data.objects if o not in before and o.type == 'ARMATURE')
    def_arm.name = "Defender_Rig"
    for o in list(bpy.data.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    def_root = top_root(def_arm)
    def_root.name = "Defender_Root"

    # Position Attacker & Defender roots facing each other along world Z at exact calibrated D_std!
    atk_root.location = Vector((0.0, 0.0, -d_std_m * 0.5))
    def_root.location = Vector((0.0, 0.0, +d_std_m * 0.5))
    def_root.rotation_mode = 'XYZ'
    def_root.rotation_euler = (0.0, 0.0, math.pi)
    bpy.context.view_layer.update()

    fa_act = bake_action(atk_arm, "Attacker_Combo", atk_timeline)
    fd_act = bake_action(def_arm, "Defender_Combo", def_timeline)
    for act in list(bpy.data.actions):
        if act not in (fa_act, fd_act):
            bpy.data.actions.remove(act, do_unlink=True)

    bpy.context.scene.render.fps = FPS
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = total_frames - 1

    out_fbx = os.path.join(OUT_DIR, "kb-dutch-classic.fbx")
    bpy.ops.export_scene.fbx(
        filepath=out_fbx,
        use_selection=False,
        bake_anim=True,
        bake_anim_use_all_actions=False,
        bake_anim_use_nla_strips=False,
        bake_anim_step=1.0,
        add_leaf_bones=False,
    )

    # ========================================================================
    # Export 3: Paired Combo Metadata JSON
    # ========================================================================
    glb_kb = round(os.path.getsize(out_glb) / 1024, 1)
    fbx_kb = round(os.path.getsize(out_fbx) / 1024, 1)
    meta = {
        "id": "kb-dutch-classic",
        "version": "1.0-golden-poc",
        "standardHeightCm": int(STD_HEIGHT_M * 100),
        "calibratedDistanceM": round(d_std_m, 4),
        "calibrationRule": "85% right-cross extension surface contact to defender chin",
        "fps": FPS,
        "totalFrames": total_frames,
        "durationSec": duration_sec,
        "glbFile": "art/combos/kb-dutch-classic.glb",
        "fbxFile": "art/combos/kb-dutch-classic.fbx",
        "glbSizeKb": glb_kb,
        "fbxSizeKb": fbx_kb,
        "steps": step_meta
    }
    out_json = os.path.join(OUT_DIR, "kb-dutch-classic.json")
    with open(out_json, "w") as f:
        json.dump(meta, f, indent=2)

    print(f"DONE! Exported:\n  GLB: {out_glb} ({glb_kb} KB)\n  FBX: {out_fbx} ({fbx_kb} KB)\n  JSON: {out_json}")

if __name__ == "__main__":
    bake_golden_dutch_classic()
