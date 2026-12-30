// Port Marigold: where the games, shops, people and collectibles live.
import { THREE, add, box, cyl, ball, mat, glow, GOLD, group, chipStack } from './engine.js';
import { S, commit, equipped, delivered } from './state.js';
import { createCity, createVenue, VENUES, BOUNDS } from './city.js';
import { createNav } from './nav.js';
import { makeCharacter, makeHat, SKINS, HAIRS } from './people.js';
import { blackjack, videopoker, baccarat } from './games/cards.js';
import { slots, roulette, wheel } from './games/wheels.js';
import { sicbo, plinko, keno } from './games/luck.js';
import { crash, mines, derby, claw, makePlush, PLUSHIES } from './games/arcade.js';

export const LAYOUT = [
  [slots, -36, -24], [wheel, -18, -24], [roulette, 0, -24], [crash, 18, -24], [derby, 36, -24],
  [videopoker, -36, -4], [blackjack, -18, -4], [baccarat, 18, -4], [sicbo, 36, -4],
  [keno, -36, 16], [plinko, -18, 16], [mines, 18, 16], [claw, 36, 16],
];
export const GAMES = LAYOUT.map((l) => l[0]);
export const PLACES = [
  { id: 'post', name: 'Delivery jobs', blurb: 'Earn chips on foot, no betting', x: 0, z: 16 },
  { id: 'shop', name: 'Gift shop', blurb: 'Suits, hats, pets, weather', x: -18, z: 36 },
  { id: 'bar', name: 'Soda fountain', blurb: 'Drinks and gossip', x: 0, z: 36 },
  { id: 'trophies', name: 'Museum', blurb: 'Your stamps and plushies', x: 18, z: 36 },
];
export const TOKEN_SPOTS = [[-44, -31], [44, -31], [-44, 41], [44, 41], [-9, -30], [27, -30], [-44, 0], [44, 1], [-27, 33], [9, 12]];

const LOCALS = [
  { name: 'Nana Orsolya', x: -7, z: -7, look: { suit: 0x9c4f6b, hair: 'bun', hairColor: HAIRS[5], skin: SKINS[1] },
    lines: ['Marigolds for luck, dear. They don’t change the odds, but they smell nice.', 'My late husband played one number for thirty years. Lovely man. Terrible at sums.', 'Those gold tokens? I saw one behind the fair, clear up in the far corner.'] },
  { name: 'Dex the busker', x: 7.5, z: 0.5, look: { suit: 0x2b5c8a, hair: 'curls', hairColor: HAIRS[1], skin: SKINS[3] },
    lines: ['Short on chips? The Post Office pays for deliveries. Beats my tip hat.', 'Hold Shift and you’ll run. I learned that from owing people money.', 'This next one’s called “Zero Again”.'] },
  { name: 'Officer Pruitt', x: -13, z: 10, look: { suit: 0x25406b, hair: 'short', hairColor: HAIRS[0], skin: SKINS[2] },
    lines: ['Drivers here stop for pedestrians. Mostly.', 'Set yourself a limit, then go for a walk. That’s my whole advice.', 'Rosie’s does Jacks or Better. Never break a paying hand.'] },
  { name: 'Yusuf', x: 23, z: 10.5, look: { suit: 0xd9d4c7, hair: 'bald', skin: SKINS[2] },
    lines: ['Pretzels! Imaginary ones, to match your imaginary chips.', 'The Brass Lantern dealer will give you a hint if you ask. No shame in it.', 'Cash out early at Kite Hill and you win often. Small, but often.'] },
  { name: 'June', x: -30, z: 30, look: { suit: 0xe9a825, hair: 'long', hairColor: HAIRS[2], skin: SKINS[0] },
    lines: ['I counted the claw machine. The middle of the plush is the best bit.', 'There are ten gold tokens. I found three. I’m not telling where.', 'The museum keeps everything you win.'] },
];

export function createWorld(scene) {
  const city = createCity(scene);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const stations = [], venues = [];
  const makeStation = (info, x, z, radius) => {
    venues.push(createVenue(scene, info.id, x, z, city.glowing));
    const g = group(scene, x, 0, z);
    const hit = box(g, 4, 3.4, 3, hitMat, 0, 1.7, 0);
    const st = { id: info.id, info, venue: VENUES[info.id].name, color: VENUES[info.id].wall, group: g, x, z, radius, hit, api: null };
    hit.userData.station = st;
    stations.push(st);
    return st;
  };
  for (const [game, x, z] of LAYOUT) {
    const st = makeStation(game, x, z, 2.2);
    st.game = game;
    st.api = game.setup(st.group);
  }
  const at = (id) => stations.find((s) => s.id === id);
  const dealers = ['blackjack', 'baccarat', 'roulette', 'sicbo'].map((id, i) => {
    const d = makeCharacter(at(id).group, { suit: 0x2f3442, bowtie: true, skin: SKINS[(i + 1) % 5], hair: ['short', 'bun', 'bald', 'long'][i], hairColor: HAIRS[i] });
    d.root.position.set(0, 0, id === 'roulette' ? -2.3 : -1.8);
    d.root.scale.setScalar(1.1);
    return d;
  });

  const [post, shop, bar, museum] = PLACES.map((p) => makeStation(p, p.x, p.z, 1.8));
  // post office: red letterbox and parcels
  cyl(post.group, 0.5, 0.5, 1.3, mat('#c1432a'), -0.9, 0.65, 0);
  ball(post.group, 0.5, mat('#c1432a'), -0.9, 1.3, 0);
  box(post.group, 0.5, 0.08, 0.1, mat('#22202a'), -0.9, 1.05, 0.48);
  [[0.5, 0.35, 0.7], [1.3, 0.25, 0.5], [0.8, 0.9, 0.45]].forEach(([x, y, s]) => box(post.group, s, s, s, mat('#c79a63'), x, y, 0));
  box(shop.group, 3, 1, 1, mat('#5f8f6a'), 0, 0.5, 0);
  ['#d9482b', '#2b5c8a', '#e9a825'].forEach((c, i) => box(shop.group, 0.5, 0.5, 0.5, mat(c), -0.9 + i * 0.9, 1.25, 0));
  box(bar.group, 3.2, 1.1, 0.9, mat('#1f7a73'), 0, 0.55, 0);
  for (let i = 0; i < 6; i++) cyl(bar.group, 0.1, 0.08, 0.35, mat(['#d9482b', '#f4ead5', '#e9a825'][i % 3]), -1.25 + i * 0.5, 1.28, 0, 10);
  box(museum.group, 3, 0.15, 0.9, GOLD(), 0, 1, 0);
  box(museum.group, 3, 0.15, 0.9, GOLD(), 0, 2.2, 0);
  for (const x of [-1.5, 1.5]) box(museum.group, 0.15, 3, 0.9, mat('#6b4a2b'), x, 1.5, 0);
  cyl(museum.group, 0.25, 0.12, 0.4, GOLD(), 0, 2.5, 0);
  chipStack(museum.group, 0.8, 2.3, 0, 0xd9482b, 8);
  const shelfToys = group(museum.group);
  const clerks = [[shop, { suit: 0x5f8f6a, hair: 'curls', skin: SKINS[2] }], [bar, { suit: 0xf4ead5, hair: 'long', hairColor: HAIRS[3], skin: SKINS[1] }]].map(([st, look]) => {
    const c = makeCharacter(st.group, look);
    c.root.position.z = -1;
    return c;
  });

  /* ---------- people ---------- */
  const player = makeCharacter(scene, { suit: 0xd9482b, hair: 'short', hairColor: HAIRS[1] });
  player.root.position.set(0, 0, 2.2);
  player.root.rotation.y = Math.PI;
  const pet = group(scene, 0, 2, 2);
  const petBody = ball(pet, 0.18, mat('#ffffff'), 0, 0, 0);
  const locals = LOCALS.map((l) => {
    const c = makeCharacter(scene, l.look);
    c.root.position.set(l.x, 0, l.z);
    const hit = box(c.root, 1.2, 2.2, 1.2, hitMat, 0, 1.1, 0);
    const local = { ...c, name: l.name, lines: l.lines, x: l.x, z: l.z, said: 0 };
    hit.userData.local = local;
    local.hit = hit;
    return local;
  });
  // Strollers pace the sidewalks.
  const strollers = Array.from({ length: 16 }, (_, i) => {
    const c = makeCharacter(scene, {
      suit: ['#3d6b8c', '#8c4a3d', '#4f7a4b', '#e9a825', '#7a5a8c', '#c9566b', '#4a4a55', '#1f7a73'][i % 8],
      skin: SKINS[(i * 3) % 5], hair: ['short', 'long', 'bun', 'curls', 'bald'][(i * 2) % 5], hairColor: HAIRS[i % 6],
    });
    c.root.position.set(-45 + ((i * 23) % 90), 0, [-14, 6, 26][i % 3] + (i % 2 ? 3.1 : -2.8));
    c.root.scale.setScalar(0.82 + (i % 4) * 0.06);
    const dir = i % 2 ? 1 : -1;
    return { ...c, dir, speed: 1 + (i % 3) * 0.3, phase: i };
  });

  /* ---------- hidden gold tokens ---------- */
  const tokens = TOKEN_SPOTS.map(([x, z], i) => {
    const c = group(scene, x, 0.9, z);
    cyl(c, 0.34, 0.34, 0.08, GOLD(), 0, 0, 0, 24).rotation.x = Math.PI / 2;
    ball(c, 0.11, mat('#d9482b'), 0, 0, 0.05); ball(c, 0.11, mat('#d9482b'), 0, 0, -0.05);
    c.visible = !S.comets.includes(i);
    return c;
  });

  /* ---------- delivery jobs ---------- */
  let job = null;
  const beacon = add(scene, new THREE.CylinderGeometry(1.4, 1.4, 14, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#f2a71b', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }), 0, 7, 0);
  beacon.material.userData.outlineParameters = { visible: false };
  beacon.visible = false;
  const parcel = box(player.root, 0.55, 0.45, 0.4, mat('#c79a63'), 0, 0.95, -0.45);
  parcel.visible = false;
  const jobs = {
    get active() { return job; },
    start() {
      const from = player.root.position;
      const far = stations.filter((s) => s.id !== 'post' && Math.hypot(s.x - from.x, s.z - from.z) > 18);
      const to = far[Math.floor(Math.random() * far.length)];
      const dist = Math.hypot(to.x - from.x, to.z - from.z);
      job = { to, left: dist / 4 + 9, pay: Math.round((40 + dist * 2) / 5) * 5 };
      beacon.position.set(to.x, 7, to.z + 2.8);
      beacon.visible = parcel.visible = true;
      return job;
    },
    cancel() { job = null; beacon.visible = parcel.visible = false; },
  };

  const nav = createNav(BOUNDS, [
    ...venues.map((v) => v.rect),
    ...stations.map((s) => ({ x: s.x, z: s.z, r: s.radius })),
    ...locals.map((l) => ({ x: l.x, z: l.z, r: 0.5 })),
    { x: 0, z: -4, r: 2.4 },
  ]);

  function applyCosmetics() {
    player.paint(equipped('suit').color);
    makeHat(player.hat, S.equipped.hat);
    const p = equipped('pet');
    if (p) petBody.material = glow(p.color);
    shelfToys.clear();
    PLUSHIES.filter((t) => S.plush[t.id]).forEach((t, i) => makePlush(shelfToys, t.color, -1.1 + (i % 4) * 0.55, i < 4 ? 1.25 : 2.45, 0));
  }
  applyCosmetics();

  // Passers-by and the pet would get between the camera and the table.
  let playing = false;
  function setPlaying(v) {
    playing = v;
    player.root.visible = !v;
    for (const p of [...strollers, ...locals]) p.root.visible = !v;
  }

  let time = 0;
  const sight = new THREE.Ray(), eye = new THREE.Vector3(), hitPoint = new THREE.Vector3();
  function update(dt, moving, camera, events, paused) {
    time += dt;
    const me = player.root.position;
    city.update(dt, playing ? camera.position : me);
    player.animate(time, moving);
    dealers.forEach((d, i) => d.animate(time + i, false));
    clerks.forEach((c, i) => c.animate(time + i, false));
    for (const l of locals) {
      const close = Math.hypot(l.x - me.x, l.z - me.z) < 6;
      l.root.rotation.y = close ? Math.atan2(me.x - l.x, me.z - l.z) : Math.sin(time * 0.3 + l.x) * 0.5;
      l.animate(time + l.x, false);
    }
    for (const s of strollers) {
      s.root.position.x += s.dir * s.speed * dt;
      if (Math.abs(s.root.position.x) > 47) s.dir *= -1;
      s.root.rotation.y = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      s.animate(time * s.speed * 0.6 + s.phase, true);
    }
    pet.visible = !!equipped('pet') && !playing;
    if (pet.visible) {
      const target = me.clone().add(new THREE.Vector3(Math.cos(time * 2) * 0.9, 1.9 + Math.sin(time * 4) * 0.15, Math.sin(time * 2) * 0.9));
      pet.position.lerp(target, Math.min(1, dt * 4));
    }
    tokens.forEach((c, i) => {
      if (!c.visible) return;
      c.rotation.y = time * 2;
      c.position.y = 0.9 + Math.sin(time * 3 + i) * 0.2;
      if (Math.hypot(c.position.x - me.x, c.position.z - me.z) < 1.1) {
        c.visible = false;
        S.comets.push(i);
        S.chips += 100;
        commit();
        events.token(S.comets.length);
      }
    });
    if (job && !paused) {
      job.left -= dt;
      beacon.rotation.y = time;
      if (Math.hypot(job.to.x - me.x, job.to.z + 2.8 - me.z) < 2.6) {
        const done = job;
        jobs.cancel();
        delivered(done.pay);
        events.delivered(done);
      } else if (job.left <= 0) { jobs.cancel(); events.late(); }
    }
    // Buildings between the camera and you (or your table) sink out of the way.
    eye.copy(playing ? camera.userData.look : me).setY(1.2);
    sight.origin.copy(eye);
    sight.direction.copy(camera.position).sub(eye);
    const reach = sight.direction.length();
    sight.direction.normalize();
    for (const v of venues) {
      const blocks = sight.intersectBox(v.box, hitPoint) && hitPoint.distanceTo(eye) < reach;
      v.group.scale.y += ((blocks ? 0.08 : 1) - v.group.scale.y) * Math.min(1, dt * 10);
    }
    for (const s of stations) s.game && s.api.update?.(dt * 1000);
  }

  return { stations, locals, venues, floor: city.ground, nav, jobs, player: player.root, update, applyCosmetics, setPlaying };
}
