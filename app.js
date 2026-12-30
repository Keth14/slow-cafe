'use strict';
const $ = s => document.querySelector(s);
const cv = $('#cafe'), V = (x, y, z) => new THREE.Vector3(x, y, z);
const say = (t, ms = 3800) => { $('#status').textContent = t; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { $('#status').textContent = ''; }, ms); };

// where you can sit: eye position, what you face, how far you can turn, how much rain and chatter you hear
const SEATS = {
  door: { name: 'Door', eye: V(1.1, 1.72, 5.2), look: V(.05, 1.1, -1.5), turn: 1.1, rain: .025, talk: .8 },
  window: { name: 'Window', eye: V(-3.2, 1.38, .75), look: V(-4.9, 1.22, -.35), turn: 2.0, rain: .1, talk: .45 },
  counter: { name: 'Counter', eye: V(.45, 1.52, -2.35), look: V(-.85, 1.32, -4.6), turn: 2.4, rain: .018, talk: 1 },
  armchair: { name: 'Armchair', eye: V(3.75, 1.34, 3.95), look: V(2.15, .45, .2), turn: 1.6, rain: .02, talk: .55 },
  lap: { hidden: true, eye: V(3.38, 1.24, 2.54), look: V(.6, .5, -.8), turn: 2.4, rain: .02, talk: .5 },
  music: { hidden: true, eye: V(1.45, 1.45, -.55), look: V(1.85, 1.12, -2.9), turn: 2.2, rain: .02, talk: .6 },
  wall: { name: 'Wall', eye: V(2.75, 1.66, -.7), look: V(4.5, 1.7, -.7), turn: 2.2, rain: .02, talk: .6 }
};
let renderer, camera, seat = 'door', yaw = 0, pitch = 0, wantYaw = 0, wantPitch = 0, walking = null, last = 0, entered = false;
const eye = SEATS.door.eye.clone(), look = SEATS.door.look.clone();

function fit() {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 52; // keep the room in view on a tall screen
  camera.updateProjectionMatrix();
}
function go(id) {
  if (id === seat && !walking) { wantYaw = wantPitch = 0; return; }
  Room.lap(id === 'lap');
  seat = id; const to = SEATS[id];
  walking = { from: eye.clone(), fromLook: look.clone(), t: 0, time: matchMedia('(prefers-reduced-motion: reduce)').matches ? .01 : 1.4 + eye.distanceTo(to.eye) * .28 };
  wantYaw = wantPitch = 0;
  for (const b of $('#seats').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  Sound.seat(to.rain, to.talk); wake();
}
const busy = []; // chairs with a customer on them
const taken = c => crowd && busy.includes(c.id);
function sitOn(c) {
  if (taken(c)) return say('Someone’s sitting there.');
  const id = 'chair' + c.id;
  if (!SEATS[id]) {
    let eyeAt, lookAt;
    if (c.stool) { eyeAt = V(c.x + .03, 1.4, c.z); lookAt = V(-6.5, .8, c.z - .15); }
    else { const dx = c.table[0] - c.x, dz = c.table[1] - c.z, n = Math.hypot(dx, dz); eyeAt = V(c.x + dx / n * .02, 1.24, c.z + dz / n * .02); lookAt = V(c.x + dx / n * 2.2, .72, c.z + dz / n * 2.2); }
    SEATS[id] = { hidden: true, eye: eyeAt, look: lookAt, turn: 2.6, rain: c.stool ? .09 : .025, talk: c.stool ? .45 : .75 };
  }
  go(id);
}
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; step(now / 1000, dt); requestAnimationFrame(frame);
}
function step(t, dt) {
  const to = SEATS[seat];
  if (walking) {
    walking.t = Math.min(1, walking.t + dt / walking.time);
    const k = walking.t ** 3 * (walking.t * (walking.t * 6 - 15) + 10); // ease away, ease down
    eye.lerpVectors(walking.from, to.eye, k); look.lerpVectors(walking.fromLook, to.look, k);
    eye.y += Math.sin(Math.PI * k) * .28 + Math.sin(walking.t * walking.time * 7.5) * .014 * Math.sin(Math.PI * k); // stand up, walk, sit
    if (walking.t === 1) walking = null;
  }
  yaw += (wantYaw - yaw) * Math.min(1, dt * 7); pitch += (wantPitch - pitch) * Math.min(1, dt * 7);
  const dir = look.clone().sub(eye), flat = Math.hypot(dir.x, dir.z);
  const a = Math.atan2(dir.x, dir.z) + yaw + (Writer.busy ? 0 : Math.sin(t * .21) * .006), b = Math.atan2(dir.y, flat) + pitch + Math.sin(t * .9) * .004;
  camera.position.copy(eye); camera.position.y += Math.sin(t * 1.25) * .006; // breathing
  camera.lookAt(camera.position.x + Math.sin(a) * Math.cos(b), camera.position.y + Math.sin(b), camera.position.z + Math.cos(a) * Math.cos(b));
  Room.tick(t, dt); Outside.tick(t, dt); People.tick(t, dt, Outside.scenery === 'street'); Room.beat(t, Juke.level(t)); Wall.tick(dt); Writer.tick(dt); Sound.tick();
  renderer.render(Room.scene, camera);
}

/* ---------- looking around, and reading a note ---------- */
let held = null;
cv.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch, moved: false }; cv.setPointerCapture(e.pointerId); wake(); });
cv.addEventListener('pointermove', e => {
  if (!held) return;
  const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 8) held.moved = true;
  if (Writer.busy) return;
  const max = SEATS[seat].turn;
  wantYaw = Math.max(-max, Math.min(max, held.yaw + dx * .004)); wantPitch = Math.max(-.55, Math.min(.6, held.pitch + dy * .003));
});
cv.addEventListener('pointerup', e => {
  if (!held) return; const tap = !held.moved; held = null;
  if (tap && entered) touch(e.clientX, e.clientY);
});
function ray(x, y) {
  const r = cv.getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), camera); return rc;
}
function touch(x, y) {
  for (const hit of ray(x, y).intersectObjects(Room.scene.children, true)) {
    let o = hit.object, tap = null, seen = true;
    for (let n = o; n; n = n.parent) { if (!n.visible) seen = false; tap = tap || n.userData.tap; }
    if (!seen || o.isSprite || o.isPoints) continue;
    if (!tap) { if (hit.distance < .3 || o.isSkinnedMesh || (o.material && o.material.transparent)) continue; return; } // something solid and plain is in the way
    if (tap.type === 'juke') return Juke.open();
    if (tap.type === 'window') return go('window');
    if (tap.type === 'counter') return go('counter');
    if (tap.type === 'armchair') return go('lap');
    if (tap.type === 'chair') return sitOn(Room.chairs[tap.id]);
    if (tap.type === 'table') { const free = Room.chairs.filter(c => c.table && c.table[0] === tap.x && c.table[1] === tap.z && !taken(c)); return free.length ? sitOn(free[0]) : say('That table is full.'); }
    if (tap.type === 'board') {
      if (seat !== 'wall') return go('wall');
      const n = o.userData.note; if (!n) return Writer.start();
      $('#note p').textContent = n.text; $('#note small').textContent = n.house ? 'from the café' : ''; $('#note').style.setProperty('--paper', Wall.COLORS[n.color % Wall.COLORS.length]); return $('#note').showModal();
    }
  }
}
cv.addEventListener('pointercancel', () => { held = null; });
cv.addEventListener('keydown', e => {
  const k = { ArrowLeft: [.25, 0], ArrowRight: [-.25, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15] }[e.key]; if (!k) return;
  e.preventDefault(); const max = SEATS[seat].turn; wantYaw = Math.max(-max, Math.min(max, wantYaw + k[0])); wantPitch = Math.max(-.55, Math.min(.6, wantPitch + k[1]));
});

/* ---------- the controls fade so you can just sit ---------- */
function wake() { document.body.classList.remove('still'); clearTimeout(wake.t); wake.t = setTimeout(() => { if (entered && !document.querySelector('dialog[open]')) document.body.classList.add('still'); }, 7000); }
addEventListener('pointerdown', wake); addEventListener('keydown', wake);

/* ---------- controls ---------- */
for (const [id, s] of Object.entries(SEATS)) {
  if (s.hidden) continue;
  const b = document.createElement('button'); b.textContent = s.name; b.dataset.id = id; b.setAttribute('aria-pressed', id === seat); b.addEventListener('click', () => go(id)); $('#seats').append(b);
}
const label = () => { $('#mute').textContent = $('#mute').getAttribute('aria-pressed') === 'true' ? 'Sound off' : Sound.silent() ? 'Tap for sound' : 'Sound on'; };
Sound.watch(label);
for (const type of ['click', 'touchend', 'keydown']) addEventListener(type, () => { if (entered) Sound.wake(); }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden && entered) { Sound.wake(); label(); } });
$('#mute').addEventListener('click', e => { if (Sound.silent()) return Sound.wake(); const m = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', m); Sound.mute(m); Juke.mute(m); label(); });
/* ---------- peel a sheet, write on it, press it onto the cork ---------- */
const Writer = (() => {
  let color = 0, ghost = null, aimAt = null, dragging = false;
  const bar = $('#writer'), paper = $('#words'), stage = () => bar.dataset.stage;
  const stageTo = s => { bar.dataset.stage = s; bar.hidden = !s; document.body.classList.toggle('writing', !!s); };
  function thud() { if (navigator.vibrate) navigator.vibrate(18); Sound.tap(); }
  function end() { if (ghost) { camera.remove(ghost); ghost = null; } aimAt = null; stageTo(''); wake(); }
  function place(x, y) { // where on the cork is the finger?
    const hit = ray(x, y - 34).intersectObject(Wall.cork)[0];
    if (!hit) { aimAt = null; return; }
    aimAt = Wall.group.worldToLocal(hit.point.clone());
    aimAt.x = Math.max(-1.5, Math.min(1.5, aimAt.x)); aimAt.y = Math.max(-.75, Math.min(.55, aimAt.y));
  }
  Wall.COLORS.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--paper', c); b.setAttribute('aria-label', `Peel a sheet, colour ${i + 1}`);
    b.addEventListener('click', () => { color = i; $('#sheet').style.setProperty('--paper', c); stageTo('write'); Sound.peel(); paper.focus(); });
    $('#pads').append(b);
  });
  $('#ready').addEventListener('click', () => {
    const text = paper.value.replace(/\s+/g, ' ').trim(); if (!text) return paper.focus();
    paper.blur(); stageTo('stick');
    ghost = new THREE.Mesh(new THREE.PlaneGeometry(.29, .29), new THREE.MeshBasicMaterial({ map: Wall.face({ text, color }), depthTest: false }));
    ghost.renderOrder = 9; ghost.userData.text = text; ghost.position.set(0, -.12, -.8); ghost.scale.setScalar(.75); camera.add(ghost);
  });
  async function stick() {
    const text = ghost.userData.text, at = aimAt.clone(); end(); paper.value = ''; thud();
    const how = await Wall.leave({ text: text.slice(0, 140), color }, at);
    say(how === 'sent' ? 'Pinned. Others will see it once the café reads it.' : how === 'failed' ? 'Pinned here, but it could not be sent.' : 'Pinned. For now only you can see it.');
  }
  for (const b of document.querySelectorAll('.nah')) b.addEventListener('click', end);
  cv.addEventListener('pointerdown', e => { if (stage() === 'stick') { dragging = true; place(e.clientX, e.clientY); } });
  cv.addEventListener('pointermove', e => { if (dragging) place(e.clientX, e.clientY); });
  cv.addEventListener('pointerup', () => { if (!dragging) return; dragging = false; if (aimAt && stage() === 'stick') stick(); });
  return {
    get busy() { return !!stage(); },
    start() { if (stage()) return; if (seat !== 'wall') go('wall'); wantYaw = wantPitch = 0; $('#ask').textContent = Wall.heading; stageTo('pick'); wake(); },
    end,
    tick(dt) { // the sheet in your fingers follows where you point
      if (!ghost) return;
      const want = new THREE.Vector3(0, -.12, -.8); let size = .75;
      if (aimAt) { camera.updateMatrixWorld(); const w = Wall.group.localToWorld(aimAt.clone()); w.x -= .06; camera.worldToLocal(w); want.copy(w); size = 1; }
      ghost.position.lerp(want, Math.min(1, dt * 16)); ghost.scale.setScalar(ghost.scale.x + (size - ghost.scale.x) * Math.min(1, dt * 12)); ghost.rotation.z = Math.sin(performance.now() / 600) * .03;
    }
  };
})();
$('#write').addEventListener('click', () => Writer.start());

/* ---------- the café panel: people, view, weather ---------- */
let crowd = true;
function choices(box, list, now, pick) {
  for (const [id, label] of list) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', id === now);
    b.addEventListener('click', () => { for (const x of box.children) x.setAttribute('aria-pressed', x === b); pick(id); });
    box.append(b);
  }
}
let scenery = 'city', weather = 'rain', outsideFolk = false;
const PASSERS = { day: '#ffffff', evening: '#e8b9a0', night: '#6a719a', rain: '#9a9cb8', snow: '#dfe6f5', fog: '#b9bec8' };
function view() {
  Outside.set(scenery, weather); Sound.weather(weather);
  if (scenery === 'street' && !outsideFolk) {
    outsideFolk = true; const g = Outside.views.street;
    const who = ['f4', 'm4', 'f1', 'm1'], places = [[-5.5, -4, 1, .75], [-6.3, 3, -1, .7], [-6.8, -9, 1, .9], [-5.9, 9, -1, .8]];
    Promise.all(who.map((k, i) => People.walk(k, g, ...places[i]))).then(() => People.tint(PASSERS[weather])).catch(e => console.warn(e));
  }
  People.tint(PASSERS[weather]);
}
choices($('#c-people'), [[true, 'With people'], [false, 'Empty']], true, v => { crowd = v; People.show(v); Sound.people(v); });
choices($('#c-scene'), Object.entries(Outside.SCENES), 'city', v => { scenery = v; view(); $('#cafemenu').close(); go('window'); });
choices($('#c-weather'), Object.entries(Outside.WEATHER).map(([k, w]) => [k, w.label]), 'rain', v => { weather = v; view(); $('#cafemenu').close(); go('window'); });
$('#options').addEventListener('click', () => $('#cafemenu').showModal());
async function populate() {
  await People.barista(Room.scene);
  const C = Room.chairs, seatAt = c => ({ x: c.x, z: c.z, h: c.h, face: c.stool ? -Math.PI / 2 : c.ry + Math.PI });
  for (const [who, i] of [['f2', 0], ['m3', 1], ['m1', 4]]) { const c = C[i]; if (!c) continue; busy.push(c.id); const p = await People.sit(who, Room.scene, seatAt(c)); p.holder.visible = crowd; }
  const stool = C.find(c => c.stool); busy.push(stool.id); const p = await People.sit('f1', Room.scene, seatAt(stool)); p.holder.visible = crowd;
}

$('#enter').addEventListener('click', () => { entered = true; Sound.start(); Sound.hello(); Sound.seat(SEATS.window.rain, SEATS.window.talk); setTimeout(label, 800); $('#welcome').classList.add('gone'); $('#dock').hidden = false; $('#top').hidden = false; go('window'); });

(async () => {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.36;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    camera = new THREE.PerspectiveCamera(68, 1, .05, 320);
    // the wall and menu are painted with these fonts
    await Promise.race([Promise.all([document.fonts.load('italic 40px BISerif'), document.fonts.load('30px BISans'), document.fonts.load('40px Hand')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    Room.build(); Outside.init(Room.scene); Room.scene.add(camera); Wall.board(Room.scene); Wall.load();
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // the furniture never moves
    fit(); addEventListener('resize', fit);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); say('The café flickered. Reload to come back.', 0); });
    requestAnimationFrame(t => { last = t; frame(t); });
    const people = populate().then(() => { // send their textures to the phone now, not mid-visit
      Room.scene.traverse(o => { const m = o.material; if (o.isMesh && m && !Array.isArray(m) && m.map) renderer.initTexture(m.map); }); renderer.compile(Room.scene, camera);
    }).catch(e => console.warn('people', e));
    await Promise.race([people, new Promise(r => setTimeout(r, 12000))]); // a slow connection shouldn't keep the door shut
    $('#enter').disabled = false; $('#enter').textContent = 'Come in';
  } catch (e) { console.error(e); $('#enter').textContent = 'This phone can’t open the café'; }
})();
