import * as THREE from 'three';
import { getLeatherTextures } from './textures.js';

/**
 * Builds the 3D Boxing Ring / Martial Arts Dojo environment (v3 upgraded).
 * Includes raised canvas ring with custom center logo, ropes with corner turnbuckles,
 * corner pads, overhead arena spotlight truss with soft volumetric light cones,
 * warm wooden dojo floor, and leather heavy bags.
 */
export function buildDojoEnvironment(scene) {
  const dojoGroup = new THREE.Group();

  scene.background = new THREE.Color(0x0f1218);
  scene.fog = new THREE.FogExp2(0x0f1218, 0.038);

  // --- Arena Studio Lighting ---
  const hemiLight = new THREE.HemisphereLight(0xfff4e4, 0x1a2230, 0.62);
  hemiLight.position.set(0, 12, 0);
  dojoGroup.add(hemiLight);

  const mainSpot = new THREE.SpotLight(0xfff5e6, 68, 24, Math.PI * 0.34, 0.48, 1.35);
  mainSpot.position.set(0.4, 6.8, 1.9);
  mainSpot.target.position.set(0, 1.0, 0);
  mainSpot.castShadow = true;
  mainSpot.shadow.mapSize.set(2048, 2048);
  mainSpot.shadow.camera.near = 2.0;
  mainSpot.shadow.camera.far = 14;
  mainSpot.shadow.bias = -0.0004;
  dojoGroup.add(mainSpot);
  dojoGroup.add(mainSpot.target);

  // Dramatic red & blue corner rim lights to sculpt muscles and gloves
  const redRim = new THREE.DirectionalLight(0xff8a57, 0.95);
  redRim.position.set(-5.5, 4.2, -3.2);
  dojoGroup.add(redRim);

  const blueRim = new THREE.DirectionalLight(0x5faeff, 0.95);
  blueRim.position.set(5.5, 4.2, -3.2);
  dojoGroup.add(blueRim);

  // Crisp front key fill so facial expressions and guard geometry read clearly
  const frontFill = new THREE.DirectionalLight(0xf6eee4, 0.52);
  frontFill.position.set(0, 2.5, 5.8);
  dojoGroup.add(frontFill);

  // --- Ring Canvas Floor (Y = 0 is standing mat surface) ---
  const canvasTex = createRingCanvasTexture();
  const ringSize = 6.2;
  const ringHeight = 0.72;

  const matGeo = new THREE.BoxGeometry(ringSize, ringHeight, ringSize);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.78, metalness: 0.14 });
  const topMat = new THREE.MeshStandardMaterial({
    map: canvasTex,
    roughness: 0.88,
    metalness: 0.04
  });
  const ringMesh = new THREE.Mesh(matGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  ringMesh.position.y = -ringHeight / 2;
  ringMesh.receiveShadow = true;
  dojoGroup.add(ringMesh);

  // Ring apron trim
  const trimGeo = new THREE.BoxGeometry(ringSize + 0.06, 0.09, ringSize + 0.06);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.45, metalness: 0.18 });
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.y = -0.055;
  dojoGroup.add(trimMesh);

  // --- Dojo Gym Surround Floor ---
  const woodTex = createWoodFloorTexture();
  const gymFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.68, metalness: 0.06 })
  );
  gymFloor.rotation.x = -Math.PI / 2;
  gymFloor.position.y = -ringHeight;
  gymFloor.receiveShadow = true;
  dojoGroup.add(gymFloor);

  // --- Ring Corner Posts, Turnbuckles & Leather Corner Pads ---
  const leather = getLeatherTextures();
  const ropeHalf = ringSize / 2 - 0.34;
  const corners = [
    { x: -ropeHalf, z: ropeHalf, color: 0xc93b2b },
    { x: ropeHalf, z: -ropeHalf, color: 0x2467c4 },
    { x: -ropeHalf, z: -ropeHalf, color: 0xd8dce3 },
    { x: ropeHalf, z: ropeHalf, color: 0xd8dce3 }
  ];

  const postMat = new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.28, metalness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, roughness: 0.22, metalness: 0.92 });
  const ropeHeights = [0.46, 0.86, 1.26];

  corners.forEach(({ x, z, color }) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 1.50, 18), postMat);
    post.position.set(x, 0.75, z);
    post.castShadow = true;
    dojoGroup.add(post);

    const postCap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), chromeMat);
    postCap.position.set(x, 1.50, z);
    dojoGroup.add(postCap);

    const pad = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.092, 0.92, 8, 16),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.44,
        metalness: 0.08,
        bumpMap: leather.bumpMap,
        bumpScale: 0.004
      })
    );
    pad.position.set(x * 0.925, 0.86, z * 0.925);
    pad.castShadow = true;
    dojoGroup.add(pad);
  });

  // --- Ring Ropes ---
  const ropeColors = [0xd64133, 0xe8ebf0, 0x2b6ec7];
  const span = ropeHalf * 2;
  const ropeGeo = new THREE.CylinderGeometry(0.021, 0.021, span, 12);

  ropeHeights.forEach((h, idx) => {
    const rMat = new THREE.MeshStandardMaterial({
      color: ropeColors[idx],
      roughness: 0.56,
      metalness: 0.1
    });
    const edges = [
      { pos: [0, h, -ropeHalf], rot: [0, 0, Math.PI / 2] },
      { pos: [0, h, ropeHalf], rot: [0, 0, Math.PI / 2] },
      { pos: [-ropeHalf, h, 0], rot: [Math.PI / 2, 0, 0] },
      { pos: [ropeHalf, h, 0], rot: [Math.PI / 2, 0, 0] }
    ];
    edges.forEach((e) => {
      const rope = new THREE.Mesh(ropeGeo, rMat);
      rope.position.set(...e.pos);
      rope.rotation.set(...e.rot);
      dojoGroup.add(rope);
    });
  });

  // --- Overhead Arena Lighting Truss + Soft Volumetric Cones ---
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.35, metalness: 0.85 });
  const lampEmissive = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffefd0,
    transparent: true,
    opacity: 0.032,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const trussBar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.13, 0.18), trussMat);
  trussBar.position.set(0, 5.2, 0);
  dojoGroup.add(trussBar);

  [-1.55, 0, 1.55].forEach((lx) => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.23, 0.24, 16), trussMat);
    housing.position.set(lx, 5.05, 0);
    dojoGroup.add(housing);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), lampEmissive);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(lx, 4.925, 0);
    dojoGroup.add(bulb);

    // Soft downward spotlight haze cone
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.3, 20, 1, true), beamMat);
    beam.position.set(lx, 2.75, 0);
    dojoGroup.add(beam);
  });

  // --- Background Leather Heavy Bags ---
  const bagGroup = new THREE.Group();
  bagGroup.position.set(-4.6, 0, -4.4);
  const chain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 2.2, 8),
    chromeMat
  );
  chain.position.y = 3.2;
  bagGroup.add(chain);

  const bagBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.24, 1.15, 10, 20),
    new THREE.MeshStandardMaterial({
      color: 0x8f1f1c,
      roughness: 0.42,
      metalness: 0.1,
      bumpMap: leather.bumpMap,
      bumpScale: 0.006,
      roughnessMap: leather.roughnessMap
    })
  );
  bagBody.position.y = 1.45;
  bagBody.castShadow = true;
  bagGroup.add(bagBody);

  const bagStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.246, 0.246, 0.18, 20),
    new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55 })
  );
  bagStripe.position.y = 1.82;
  bagGroup.add(bagStripe);
  dojoGroup.add(bagGroup);

  const bag2 = bagGroup.clone();
  bag2.position.set(4.8, 0, -4.6);
  dojoGroup.add(bag2);

  // Back wall
  const wallBack = new THREE.Mesh(
    new THREE.BoxGeometry(22, 7.5, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.88 })
  );
  wallBack.position.set(0, 3.0, -7.2);
  dojoGroup.add(wallBack);

  // Dojo banner on back wall (cleanly below camera HUD)
  const bannerTex = createBannerTexture();
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.18),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.72 })
  );
  banner.position.set(0, 2.58, -7.02);
  dojoGroup.add(banner);

  scene.add(dojoGroup);
  return { dojoGroup, bagGroup, bag2 };
}

function createRingCanvasTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#272c36';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(0, i, size, 1);
    ctx.fillRect(i, 0, 1, size);
  }

  ctx.strokeStyle = '#c93b2b';
  ctx.lineWidth = 18;
  ctx.strokeRect(58, 58, size - 116, size - 116);

  ctx.strokeStyle = 'rgba(235, 240, 248, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(86, 86, size - 172, size - 172);

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 210, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(229, 152, 56, 0.55)';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 185, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size / 2 - 280, size / 2);
  ctx.lineTo(size / 2 + 280, size / 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = 'rgba(240, 242, 248, 0.16)';
  ctx.font = 'bold 54px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COMBO FIGHTER', 0, -14);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(235, 160, 62, 0.32)';
  ctx.fillText('3D STRIKING DOJO', 0, 34);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function createWoodFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241b15';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 32;
  for (let y = 0; y < 512; y += plankH) {
    const shade = 28 + ((y * 13) % 14);
    ctx.fillStyle = `rgb(${shade + 12}, ${shade + 2}, ${shade - 4})`;
    ctx.fillRect(0, y, 512, plankH - 2);
    ctx.fillStyle = '#150f0c';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#d4422f';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#f2f4f8';
  ctx.font = 'bold 84px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COMBO FIGHTER', 512, 108);

  ctx.fillStyle = '#e59a38';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('DUTCH KICKBOXING  •  CLASSIC BOXING  •  3D DOJO', 512, 186);

  return new THREE.CanvasTexture(c);
}
