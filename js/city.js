// The town itself: buildings, streets, props, traffic, sky and weather.
import { THREE, add, box, cyl, ball, mat, glow, noInk, group, canvasTex, sign, text, DISPLAY } from './engine.js';
import { S, equipped } from './state.js';

export const BOUNDS = { x0: -47, x1: 47, z0: -33, z1: 43 };
export const ROADS = [-14, 6, 26]; // east-west streets (centre z)
export const AVENUES = [-27, -9, 9, 27];

// Each venue has its own silhouette and paint.
export const VENUES = {
  slots: { name: 'The Paramount', wall: '#b23a48', trim: '#f4e3b5', h: 7, roof: 'step', sign: '#b23a48' },
  wheel: { name: 'Pennywhistle Fair', wall: '#2e7d8c', trim: '#ffd9a0', h: 5, roof: 'tent', sign: '#d9482b' },
  roulette: { name: 'Hotel Belvedere', wall: '#e8d5ae', trim: '#7a2e3a', h: 7.5, roof: 'dome', sign: '#7a2e3a' },
  crash: { name: 'Kite Hill Balloons', wall: '#7aa6c2', trim: '#f7f1e1', h: 5.5, roof: 'gable', sign: '#2d4a68' },
  derby: { name: 'Dockside Raceway', wall: '#c8793a', trim: '#2f3442', h: 5, roof: 'flags', sign: '#2f3442' },
  videopoker: { name: "Rosie's Diner", wall: '#d9d4c7', trim: '#d9482b', h: 4.5, roof: 'flat', sign: '#d9482b' },
  blackjack: { name: 'The Brass Lantern', wall: '#3f5941', trim: '#d8a84e', h: 6, roof: 'gable', sign: '#3f5941' },
  baccarat: { name: 'The Velvet Room', wall: '#5b2a4a', trim: '#e3bd7a', h: 6.5, roof: 'step', sign: '#5b2a4a' },
  sicbo: { name: 'Jade Teahouse', wall: '#efe3c6', trim: '#1f7a5c', h: 4.8, roof: 'pagoda', sign: '#1f7a5c' },
  keno: { name: 'Corner Bodega', wall: '#a8553a', trim: '#f4ead5', h: 5, roof: 'flat', sign: '#2b5c8a' },
  plinko: { name: "Tinker's Workshop", wall: '#8a6d4b', trim: '#e9a825', h: 5.2, roof: 'saw', sign: '#6b4a2b' },
  mines: { name: 'Quarry & Co.', wall: '#7d7f86', trim: '#e9a825', h: 5, roof: 'saw', sign: '#3c3f47' },
  claw: { name: 'Gumball Arcade', wall: '#e58fa3', trim: '#4fb3bf', h: 5.4, roof: 'ball', sign: '#a83f63' },
  shop: { name: 'Odds & Ends', wall: '#5f8f6a', trim: '#f4ead5', h: 4.6, roof: 'flat', sign: '#2f5d3a' },
  bar: { name: 'The Soda Fountain', wall: '#f0b9a0', trim: '#1f7a73', h: 4.4, roof: 'gable', sign: '#1f7a73' },
  trophies: { name: 'Town Museum', wall: '#d8cfc0', trim: '#8c8270', h: 5.6, roof: 'temple', sign: '#5e564a' },
  post: { name: 'Post Office', wall: '#2f5f7a', trim: '#f4ead5', h: 5.6, roof: 'clock', sign: '#c1432a' },
};

/* ---------- facades: painted on canvas, reused for the map thumbnails ---------- */
export function drawFacade(c, v, W, H, lit = false) {
  const ground = H * 0.62;
  c.fillStyle = lit ? '#000' : v.wall;
  c.fillRect(0, 0, W, H);
  if (!lit) { // brick courses, slightly uneven
    c.strokeStyle = '#00000018'; c.lineWidth = Math.max(1, H / 200);
    for (let y = H / 18, i = 0; y < H; y += H / 18, i++) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + (i % 2 ? 1.5 : -1.5)); c.stroke();
      for (let x = (i % 2) * (W / 24); x < W; x += W / 12) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - H / 18); c.stroke(); }
    }
  }
  const pane = (x, y, w, h, arched) => {
    c.beginPath();
    if (arched) { c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); }
    else c.rect(x, y, w, h);
  };
  const windows = (y, h, n, arched) => {
    for (let i = 0; i < n; i++) {
      const w = W / (n * 1.9), x = (W / n) * (i + 0.5) - w / 2;
      if (!lit) { c.fillStyle = v.trim; pane(x - 5, y - 5, w + 10, h + 10, arched); c.fill(); }
      c.fillStyle = lit ? ((i * 7 + Math.round(y)) % 5 ? '#ffcf6b' : '#1a1206') : '#33465c';
      pane(x, y, w, h, arched); c.fill();
      if (!lit) { c.fillStyle = v.trim; c.fillRect(x + w / 2 - 1.5, y, 3, h); c.fillRect(x, y + h * 0.55, w, 3); c.fillRect(x - 8, y + h + 4, w + 16, 6); }
    }
  };
  const tall = v.h > 5.2;
  windows(H * (tall ? 0.07 : 0.1), H * 0.15, 5, v.roof === 'dome' || v.roof === 'temple');
  if (tall) windows(H * 0.29, H * 0.12, 5, false);
  // name board
  const by = H * 0.45, bh = H * 0.13;
  c.fillStyle = lit ? '#3a2c12' : '#f4ead5';
  c.fillRect(W * 0.08, by, W * 0.84, bh);
  if (!lit) { c.strokeStyle = v.sign; c.lineWidth = H / 90; c.strokeRect(W * 0.09, by + bh * 0.1, W * 0.82, bh * 0.8); }
  let size = bh * 0.62;
  c.font = `${size}px ${DISPLAY}`;
  while (c.measureText(v.name).width > W * 0.76) c.font = `${--size}px ${DISPLAY}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = lit ? '#ffe6a8' : v.sign;
  c.fillText(v.name, W / 2, by + bh * 0.54);
  // shop front
  for (const x of [0.08, 0.63]) {
    if (!lit) { c.fillStyle = v.trim; c.fillRect(W * x - 6, ground + H * 0.05 - 6, W * 0.29 + 12, H * 0.25 + 12); }
    c.fillStyle = lit ? '#ffb84d' : '#2b3b4f';
    c.fillRect(W * x, ground + H * 0.05, W * 0.29, H * 0.25);
  }
  if (!lit) {
    c.fillStyle = v.trim; c.fillRect(W * 0.42, ground + H * 0.04, W * 0.16, H);
    c.fillStyle = v.sign; c.fillRect(W * 0.435, ground + H * 0.06, W * 0.13, H);
    c.fillStyle = '#e9a825'; c.beginPath(); c.arc(W * 0.54, H * 0.84, H / 70, 0, 7); c.fill();
  }
}

function prism(parent, w, h, d, m, x, y, z) {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return add(parent, geo, m, x, y, z);
}

export function createVenue(scene, id, x, z, glowing) {
  const v = VENUES[id];
  const g = group(scene, x, 0, z - 4.4);
  const W = 10, D = 2.8, H = v.h;
  const wall = mat(v.wall), trim = mat(v.trim);
  box(g, W, H, D, wall, 0, H / 2, 0);
  const map = canvasTex(640, Math.round(H * 64), (c, w, h) => drawFacade(c, v, w, h));
  const night = canvasTex(640, Math.round(H * 64), (c, w, h) => drawFacade(c, v, w, h, true));
  const front = noInk(new THREE.MeshToonMaterial({ map, emissive: 0xffffff, emissiveMap: night, emissiveIntensity: 0 }));
  glowing.push(front);
  add(g, new THREE.PlaneGeometry(W, H), front, 0, H / 2, D / 2 + 0.02);
  box(g, W + 0.3, 0.25, D + 0.3, trim, 0, H, 0);
  // striped awning over the shop front
  for (let i = 0; i < 16; i++) {
    const s = box(g, W / 16, 0.08, 0.9, mat(i % 2 ? '#f4ead5' : v.sign), -W / 2 + (i + 0.5) * (W / 16), H * 0.37, D / 2 + 0.4);
    s.rotation.x = 0.35;
  }
  if (v.roof === 'gable') prism(g, W + 0.4, 1.8, D + 0.2, mat('#7a3f34'), 0, H + 0.1, 0);
  if (v.roof === 'step') [[7, 0.7], [4.4, 1.4], [2, 2.1]].forEach(([w, y]) => box(g, w, 0.7, D * 0.8, y > 1 ? trim : wall, 0, H + y - 0.3, 0));
  if (v.roof === 'dome') {
    add(g, new THREE.SphereGeometry(1.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#3f7f7a'), 0, H, 0);
    cyl(g, 0.06, 0.06, 1.4, mat('#e9a825'), 0, H + 2.3, 0, 8);
    ball(g, 0.22, mat('#e9a825'), 0, H + 3, 0);
  }
  if (v.roof === 'tent') for (let i = -1; i <= 1; i++) add(g, new THREE.ConeGeometry(1.9, i ? 1.7 : 2.6, 8), mat(i ? '#f4ead5' : '#d9482b'), i * 3.2, H + (i ? 0.95 : 1.4), 0);
  if (v.roof === 'pagoda') [[6.2, 0.5], [3.8, 1.9]].forEach(([r, y]) => {
    const roof = add(g, new THREE.ConeGeometry(r, 1.1, 4), mat('#1f7a5c'), 0, H + y, 0);
    roof.rotation.y = Math.PI / 4; roof.scale.z = 0.4;
    box(g, r * 0.9, 0.5, D * 0.6, trim, 0, H + y + 0.7, 0);
  });
  if (v.roof === 'saw') for (const i of [-1, 0, 1]) prism(g, 3.1, 1.3, D, mat('#4b4f5c'), i * 3.2, H + 0.1, 0);
  if (v.roof === 'flags') for (const i of [-4, -2, 0, 2, 4]) {
    cyl(g, 0.04, 0.04, 1.6, mat('#e8e2d0'), i, H + 0.9, 0, 6);
    box(g, 0.7, 0.45, 0.03, mat(i % 4 ? '#d9482b' : '#e9a825'), i + 0.38, H + 1.45, 0);
  }
  if (v.roof === 'ball') { cyl(g, 0.9, 1.1, 0.5, trim, 0, H + 0.3, 0); ball(g, 1.2, mat('#d9482b'), 0, H + 1.6, 0); }
  if (v.roof === 'temple') {
    for (const i of [-4.4, -2.6, 2.6, 4.4]) cyl(g, 0.28, 0.32, H, mat('#eee7d8'), i, H / 2, D / 2 + 0.35, 14);
    prism(g, W + 0.4, 1.7, D + 1, mat('#cfc4ae'), 0, H + 0.1, 0.3);
  }
  if (v.roof === 'clock') {
    box(g, 2.4, 2.4, 2, wall, 0, H + 1.2, 0);
    const face = canvasTex(128, 128, (c) => {
      c.fillStyle = '#f4ead5'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill();
      c.strokeStyle = '#22202a'; c.lineWidth = 7; c.stroke();
      c.beginPath(); c.moveTo(64, 24); c.lineTo(64, 64); c.lineTo(94, 76); c.stroke();
    });
    add(g, new THREE.CircleGeometry(0.85, 32), noInk(new THREE.MeshBasicMaterial({ map: face, transparent: true })), 0, H + 1.3, 1.02);
    prism(g, 2.8, 0.9, 2.2, mat('#7a3f34'), 0, H + 2.4, 0);
  }
  if (v.roof === 'flat') { cyl(g, 0.7, 0.7, 1, mat('#8a6d4b'), 3, H + 0.9, -0.3, 12); add(g, new THREE.ConeGeometry(0.85, 0.6, 12), mat('#5b4a3a'), 3, H + 1.7, -0.3); }
  // forecourt paving in front of the door
  const court = add(scene, new THREE.PlaneGeometry(10, 7.4), noInk(new THREE.MeshToonMaterial({ color: '#cdbb9a' })), x, 0.015, z + 0.7);
  court.rotation.x = -Math.PI / 2;
  return { id, group: g, box: new THREE.Box3(new THREE.Vector3(x - 5.2, 0, z - 6), new THREE.Vector3(x + 5.2, H + 2.6, z - 2.9)), rect: { x0: x - 5, x1: x + 5, z0: z - 5.8, z1: z - 3 } };
}

/* ---------- sky, streets, props, traffic ---------- */
const SKY = [ // time of day, sky colour, daylight strength
  [0, '#f6c7a0', 0.75], [0.2, '#9fd0e8', 1], [0.45, '#9fd0e8', 1], [0.58, '#f29b6c', 0.7],
  [0.68, '#2b2d55', 0.15], [0.92, '#1c2040', 0.1], [1, '#f6c7a0', 0.75],
];
const DAY_SECONDS = 420;

export function createCity(scene) {
  const hemi = new THREE.HemisphereLight(0xfff4de, 0x6b5a48, 1.5);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(8, 16, 10);
  scene.add(hemi, sun);
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0xffffff, 55, 150);
  const glowing = []; // materials that light up after dark

  const flat = (w, d, color, x, y, z) => {
    const m = add(scene, new THREE.PlaneGeometry(w, d), noInk(new THREE.MeshToonMaterial({ color })), x, y, z);
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  const ground = flat(240, 220, '#8fae6b', 0, 0, 0);
  for (const z of ROADS) {
    flat(130, 7.4, '#d9ccb0', 0, 0.03, z); // sidewalks
    flat(130, 5, '#4a4a55', 0, 0.05, z);
    for (let x = -62; x < 64; x += 4) flat(2, 0.18, '#f4ead5', x, 0.07, z);
  }
  for (const x of AVENUES) {
    flat(4.6, 92, '#4a4a55', x, 0.04, 5);
    for (let z = -38; z < 50; z += 4) flat(0.18, 2, '#f4ead5', x, 0.06, z);
    for (const z of ROADS) for (let i = -2; i <= 2; i++) flat(0.45, 4.6, '#f4ead5', x + i * 0.9 , 0.08, z); // crossings
  }
  // plaza
  const plaza = add(scene, new THREE.CircleGeometry(7, 40), noInk(new THREE.MeshToonMaterial({ color: '#c9a27a' })), 0, 0.09, -4);
  plaza.rotation.x = -Math.PI / 2;
  const fountain = group(scene, 0, 0, -4);
  cyl(fountain, 2.2, 2.4, 0.6, mat('#d8cfc0'), 0, 0.3, 0);
  cyl(fountain, 1.95, 1.95, 0.08, mat('#5fb3c9'), 0, 0.62, 0);
  cyl(fountain, 0.3, 0.45, 1.6, mat('#d8cfc0'), 0, 1.3, 0);
  cyl(fountain, 1, 0.5, 0.3, mat('#d8cfc0'), 0, 2.1, 0);
  const flower = group(fountain, 0, 2.75, 0); // the town's marigold
  ball(flower, 0.3, mat('#b8620f'), 0, 0, 0);
  for (let i = 0; i < 10; i++) ball(flower, 0.26, mat(i % 2 ? '#f2a71b' : '#f7c23c'), Math.cos(i * 0.628) * 0.45, 0, Math.sin(i * 0.628) * 0.45);
  const drops = Array.from({ length: 28 }, () => ball(fountain, 0.06, mat('#cdeef5'), 0, 2, 0));

  // street lamps and trees
  const lampGlass = noInk(new THREE.MeshBasicMaterial({ color: '#fff1b8' }));
  for (const z of ROADS) for (let x = -45; x <= 45; x += 18) {
    cyl(scene, 0.08, 0.14, 3.4, mat('#2f3442'), x + 4.5, 1.7, z - 3.2, 8);
    ball(scene, 0.26, lampGlass, x + 4.5, 3.55, z - 3.2);
    add(scene, new THREE.ConeGeometry(0.34, 0.25, 8), mat('#2f3442'), x + 4.5, 3.85, z - 3.2);
  }
  const tree = (x, z, s = 1) => {
    const t = group(scene, x, 0, z);
    cyl(t, 0.16, 0.24, 1.4, mat('#7a5230'), 0, 0.7, 0, 8);
    const leaf = mat(['#4f8a4b', '#6a9e45', '#c9852f'][Math.abs(Math.round(x + z)) % 3]);
    ball(t, 0.95, leaf, 0, 2, 0); ball(t, 0.65, leaf, 0.55, 1.65, 0.2); ball(t, 0.6, leaf, -0.5, 1.75, -0.2);
    t.scale.setScalar(s);
    return t;
  };
  const trees = [];
  for (const x of [-45, -42.5, 42.5, 45]) for (let z = -28; z <= 40; z += 9) if (!ROADS.some((r) => Math.abs(r - z) < 5)) trees.push(tree(x, z, 0.9 + ((x * z) % 3 + 3) % 3 * 0.12));
  for (const [x, z] of [[-6, -9], [6, -9], [-6, 1], [6, 1], [-36, 33], [36, 33]]) trees.push(tree(x, z, 0.85));
  for (const [x, z, r] of [[-4.6, -4, 1.57], [4.6, -4, -1.57]]) {
    const b = group(scene, x, 0, z); b.rotation.y = r;
    box(b, 2, 0.14, 0.6, mat('#8a5a32'), 0, 0.55, 0); box(b, 2, 0.6, 0.12, mat('#8a5a32'), 0, 0.95, -0.3);
    for (const s of [-0.8, 0.8]) box(b, 0.12, 0.55, 0.5, mat('#2f3442'), s, 0.27, 0);
  }

  // skyline around the edge of town
  const skyTex = canvasTex(128, 256, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, 128, 256);
    for (let y = 12; y < 240; y += 22) for (let x = 10; x < 120; x += 22) if ((x * 7 + y * 3) % 5 < 3) { c.fillStyle = '#ffd27a'; c.fillRect(x, y, 11, 13); }
  });
  const skyline = ['#8d7b8f', '#a77f74', '#6f8494', '#b59a7a'].map((color) => {
    const m = noInk(new THREE.MeshToonMaterial({ color, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0 }));
    glowing.push(m);
    return m;
  });
  for (let i = 0, x = -66; x <= 66; x += 7.5, i++) box(scene, 6, 9 + ((i * 37) % 13), 5, skyline[i % 4], x, (9 + ((i * 37) % 13)) / 2, -48 - (i % 3) * 4);
  for (let i = 0, z = -38; z <= 52; z += 9, i++) for (const x of [-60, 60]) box(scene, 6, 6 + ((i * 29) % 9), 7, skyline[(i + 1) % 4], x, (6 + ((i * 29) % 9)) / 2, z);

  // traffic
  const cars = ROADS.flatMap((z, r) => [-1, 1].map((dir, k) => {
    const g = group(scene, -50 + ((r * 2 + k) * 31) % 100, 0, z + dir * 1.2);
    const paint = mat(['#d9482b', '#e9a825', '#1f7a73', '#f4ead5', '#2b5c8a', '#5b2a4a'][r * 2 + k]);
    box(g, 2.6, 0.55, 1.25, paint, 0, 0.6, 0);
    box(g, 1.4, 0.55, 1.15, paint, -0.15, 1.1, 0);
    box(g, 1.42, 0.34, 1.17, mat('#33465c'), -0.15, 1.14, 0);
    for (const x of [-0.85, 0.85]) for (const s of [-0.62, 0.62]) cyl(g, 0.3, 0.3, 0.2, mat('#22202a'), x, 0.32, s, 14).rotation.x = Math.PI / 2;
    for (const s of [-0.4, 0.4]) ball(g, 0.11, lampGlass, 1.32, 0.66, s);
    g.rotation.y = dir > 0 ? 0 : Math.PI;
    return { g, dir, speed: 4 + ((r + k) % 3) };
  }));

  // rain or snow, depending on the chosen weather
  const drift = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) drift.set([(Math.random() - 0.5) * 50, Math.random() * 18, (Math.random() - 0.5) * 40], i * 3);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(drift, 3));
  const flake = canvasTex(32, 32, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 13, 0, 7); c.fill(); });
  const streak = canvasTex(32, 32, (c) => { c.fillStyle = '#fff'; c.fillRect(14, 1, 3, 30); });
  const weather = new THREE.Points(rainGeo, new THREE.PointsMaterial({ map: flake, color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
  scene.add(weather);

  const a = new THREE.Color(), b = new THREE.Color();
  let clock = DAY_SECONDS * 0.5, time = 0;
  function update(dt, focus) {
    time += dt;
    const theme = equipped('theme');
    if (theme.at === undefined) clock = (clock + dt) % DAY_SECONDS;
    const t = theme.at ?? clock / DAY_SECONDS;
    const i = SKY.findIndex((k) => k[0] > t);
    const [t0, c0, l0] = SKY[i - 1], [t1, c1, l1] = SKY[i];
    const k = (t - t0) / (t1 - t0), light = l0 + (l1 - l0) * k, dark = Math.min(1, Math.max(0, (0.75 - light) * 1.8));
    scene.background.copy(a.set(c0)).lerp(b.set(c1), k);
    if (theme.weather) scene.background.lerp(b.set('#6b7687'), theme.weather === 'rain' ? 0.55 : 0.3);
    scene.fog.color.copy(scene.background);
    hemi.intensity = 0.75 + light * 0.95;
    sun.intensity = 0.2 + light * 1.3;
    for (const m of glowing) m.emissiveIntensity = dark * 0.95;
    lampGlass.color.set('#8d8a7a').lerp(a.set('#fff1b8'), dark);
    ground.material.color.set(theme.weather === 'snow' ? '#e9eef2' : '#8fae6b');

    weather.visible = !!theme.weather && S.settings.motion;
    if (weather.visible) {
      const fall = theme.weather === 'rain' ? 20 : 2.2;
      for (let n = 0; n < 600; n++) {
        drift[n * 3 + 1] -= fall * dt;
        if (theme.weather === 'snow') drift[n * 3] += Math.sin(time + n) * dt * 0.4;
        if (drift[n * 3 + 1] < 0) drift[n * 3 + 1] += 18;
      }
      rainGeo.attributes.position.needsUpdate = true;
      weather.position.set(focus.x, 0, focus.z);
      const wet = theme.weather === 'rain';
      weather.material.map = wet ? streak : flake;
      weather.material.size = wet ? 0.7 : 0.22;
      weather.material.color.set(wet ? '#b8d4f2' : '#ffffff');
    }
    for (const car of cars) {
      const ahead = (focus.x - car.g.position.x) * car.dir;
      if (ahead > 0 && ahead < 3.6 && Math.abs(focus.z - car.g.position.z) < 1.5) continue; // drivers stop for you
      car.g.position.x += car.dir * car.speed * dt;
      if (Math.abs(car.g.position.x) > 62) car.g.position.x = -62 * car.dir;
    }
    if (!S.settings.motion) return;
    flower.rotation.y = time * 0.4;
    drops.forEach((d, n) => {
      const p = (time * 0.7 + n / drops.length) % 1, ang = (n / drops.length) * 6.283;
      d.position.set(Math.cos(ang) * (0.3 + p * 1.5), 2.3 + Math.sin(p * Math.PI) * 0.6 - p * 1.6, Math.sin(ang) * (0.3 + p * 1.5));
    });
    trees.forEach((tr, n) => (tr.rotation.z = Math.sin(time * 1.3 + n) * 0.02));
  }

  return { ground, glowing, update };
}
