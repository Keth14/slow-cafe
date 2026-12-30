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
  if (id === seat && !walking) return;
  seat = id; const to = SEATS[id];
  walking = { from: eye.clone(), fromLook: look.clone(), t: 0, time: matchMedia('(prefers-reduced-motion: reduce)').matches ? .01 : 1.4 + eye.distanceTo(to.eye) * .28 };
  wantYaw = wantPitch = 0;
  for (const b of $('#seats').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  Sound.seat(to.rain, to.talk); wake();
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
  const a = Math.atan2(dir.x, dir.z) + yaw + Math.sin(t * .21) * .006, b = Math.atan2(dir.y, flat) + pitch + Math.sin(t * .9) * .004;
  camera.position.copy(eye); camera.position.y += Math.sin(t * 1.25) * .006; // breathing
  camera.lookAt(camera.position.x + Math.sin(a) * Math.cos(b), camera.position.y + Math.sin(b), camera.position.z + Math.cos(a) * Math.cos(b));
  Room.tick(t, dt); Room.beat(t, Juke.level(t)); Wall.tick(dt); Sound.tick();
  renderer.render(Room.scene, camera);
}

/* ---------- looking around, and reading a note ---------- */
let held = null;
cv.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch, moved: false }; cv.setPointerCapture(e.pointerId); wake(); });
cv.addEventListener('pointermove', e => {
  if (!held) return;
  const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 8) held.moved = true;
  const max = SEATS[seat].turn;
  wantYaw = Math.max(-max, Math.min(max, held.yaw + dx * .004)); wantPitch = Math.max(-.55, Math.min(.6, held.pitch + dy * .003));
});
cv.addEventListener('pointerup', e => {
  if (!held) return; const tap = !held.moved; held = null;
  if (!tap || !entered) return;
  const r = cv.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  if (ray.intersectObject(Room.box3d, true)[0]) return Juke.open();
  const hit = ray.intersectObjects(Wall.meshes, false)[0];
  if (!hit) return;
  if (seat !== 'wall') return go('wall');
  const n = hit.object.userData.note; $('#note p').textContent = n.text; $('#note').style.setProperty('--paper', Wall.COLORS[n.color % Wall.COLORS.length]); $('#note').showModal();
});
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
$('#mute').addEventListener('click', e => { const m = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', m); e.currentTarget.textContent = m ? 'Sound off' : 'Sound on'; Sound.mute(m); Juke.mute(m); });
let color = 0;
Wall.COLORS.forEach((c, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', `Paper colour ${i + 1}`); b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => { color = i; [...$('#colors').children].forEach(x => x.setAttribute('aria-pressed', x === b)); $('#words').style.background = c; });
  $('#colors').append(b);
});
$('#words').style.background = Wall.COLORS[0];
$('#write').addEventListener('click', () => { if (seat !== 'wall') go('wall'); $('#ask').textContent = Wall.heading; $('#pad').showModal(); });
$('#pad').addEventListener('close', async () => {
  const text = $('#words').value.replace(/\s+/g, ' ').trim();
  if ($('#pad').returnValue !== 'pin' || !text) return;
  $('#words').value = ''; go('wall'); wake();
  const how = await Wall.leave({ text: text.slice(0, 140), color });
  say(how === 'sent' ? 'Pinned. Others will see it once the café reads it.' : how === 'failed' ? 'Pinned here, but it could not be sent.' : 'Pinned. For now only you can see it.');
});
$('#enter').addEventListener('click', () => { entered = true; Sound.start(); Sound.seat(SEATS.window.rain, SEATS.window.talk); $('#welcome').classList.add('gone'); $('#dock').hidden = false; $('#top').hidden = false; go('window'); });

(async () => {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.36;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    camera = new THREE.PerspectiveCamera(68, 1, .05, 40);
    // the wall and menu are painted with these fonts
    await Promise.race([Promise.all([document.fonts.load('italic 40px BISerif'), document.fonts.load('30px BISans')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    Room.build(); Wall.board(Room.scene); Wall.load();
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // the furniture never moves
    fit(); addEventListener('resize', fit);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); say('The café flickered. Reload to come back.', 0); });
    requestAnimationFrame(t => { last = t; frame(t); });
    $('#enter').disabled = false; $('#enter').textContent = 'Come in';
  } catch (e) { console.error(e); $('#enter').textContent = 'This phone can’t open the café'; }
})();
