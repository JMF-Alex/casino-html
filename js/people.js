// Townsfolk: one builder, many looks.
import { THREE, add, box, cyl, ball, mat, glow, GOLD, group } from './engine.js';

export const SKINS = [0xffdbb5, 0xf1c27d, 0xc68642, 0x8d5524, 0x5c3a21];
export const HAIRS = [0x2b1d14, 0x6b3f22, 0xd9a441, 0xb8432f, 0x1c1c22, 0xd8d8d8];

export function makeCharacter(parent, { suit = 0x3d6b8c, skin = SKINS[0], hair = 'short', hairColor = HAIRS[0], legs: trousers = 0x2f3442, bowtie = false } = {}) {
  const root = group(parent);
  const body = group(root);
  const legs = [-0.16, 0.16].map((x) => {
    const leg = group(body, x, 0.45, 0);
    cyl(leg, 0.11, 0.1, 0.45, mat(trousers), 0, -0.22, 0, 10);
    ball(leg, 0.13, mat(0x3a2418), 0, -0.42, 0.06).scale.set(1, 0.6, 1.4);
    return leg;
  });
  const torso = add(body, new THREE.CapsuleGeometry(0.33, 0.36, 6, 14), mat(suit), 0, 0.85, 0);
  const arms = [-0.42, 0.42].map((x) => {
    const arm = group(body, x, 1.07, 0);
    const limb = add(arm, new THREE.CapsuleGeometry(0.085, 0.34, 4, 8), torso.material, 0, -0.21, 0);
    ball(arm, 0.095, mat(skin), 0, -0.49, 0);
    arm.userData.limb = limb;
    return arm;
  });
  const head = group(body, 0, 1.58, 0);
  ball(head, 0.38, mat(skin), 0, 0, 0);
  for (const x of [-0.13, 0.13]) ball(head, 0.045, mat(0x1b1410), x, 0.03, 0.36);
  ball(head, 0.07, mat(skin), 0, -0.07, 0.38);
  box(head, 0.14, 0.03, 0.03, mat(0x7a3b30), 0, -0.18, 0.33);
  if (hair !== 'bald') {
    const cap = add(head, new THREE.SphereGeometry(0.405, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(hairColor), 0, 0.02, -0.02);
    cap.rotation.x = -0.25;
    if (hair === 'bun') ball(head, 0.17, mat(hairColor), 0, 0.36, -0.18);
    if (hair === 'long') add(head, new THREE.CapsuleGeometry(0.26, 0.3, 4, 12), mat(hairColor), 0, -0.14, -0.2);
    if (hair === 'curls') for (let i = 0; i < 9; i++) ball(head, 0.14, mat(hairColor), Math.cos(i * 0.7) * 0.3, 0.2 + (i % 3) * 0.08, Math.sin(i * 0.7) * 0.28 - 0.08);
  }
  if (bowtie) box(body, 0.2, 0.09, 0.07, mat(0xd9482b), 0, 1.14, 0.3);
  const hat = group(head, 0, 0.34, 0);
  const paint = (color) => { torso.material = mat(color); arms.forEach((a) => (a.userData.limb.material = torso.material)); };
  // Walk cycle with a little squash and stretch; idle characters breathe.
  const animate = (time, moving) => {
    const swing = moving ? Math.sin(time * 11) : 0;
    legs[0].rotation.x = swing * 0.8; legs[1].rotation.x = -swing * 0.8;
    arms[0].rotation.x = -swing * 0.7; arms[1].rotation.x = swing * 0.7;
    body.position.y = moving ? Math.abs(Math.cos(time * 11)) * 0.11 : 0;
    const s = moving ? Math.cos(time * 22) * 0.04 : Math.sin(time * 2.5) * 0.015;
    body.scale.set(1 - s / 2, 1 + s, 1 - s / 2);
  };
  return { root, hat, arms, paint, animate };
}

export function makeHat(parent, id) {
  parent.clear();
  if (id === 'hat-top') {
    cyl(parent, 0.43, 0.43, 0.05, mat(0x22202a), 0, 0, 0);
    cyl(parent, 0.26, 0.26, 0.42, mat(0x22202a), 0, 0.22, 0);
    cyl(parent, 0.27, 0.27, 0.08, mat(0xd9482b), 0, 0.08, 0);
  } else if (id === 'hat-party') {
    add(parent, new THREE.ConeGeometry(0.23, 0.5, 16), mat(0x1f7a73), 0, 0.27, 0);
    ball(parent, 0.08, mat(0xe9a825), 0, 0.55, 0);
  } else if (id === 'hat-halo') {
    add(parent, new THREE.TorusGeometry(0.28, 0.035, 8, 32), glow(0xffe066), 0, 0.3, 0).rotation.x = Math.PI / 2;
  } else if (id === 'hat-crown') {
    cyl(parent, 0.27, 0.24, 0.17, GOLD(), 0, 0.08, 0);
    for (let i = 0; i < 6; i++) add(parent, new THREE.ConeGeometry(0.07, 0.18, 8), GOLD(), Math.cos(i) * 0.23, 0.25, Math.sin(i) * 0.23);
  }
}
