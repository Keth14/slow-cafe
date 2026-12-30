'use strict';
/* The sticky wall: notes people left, under today's heading. */
const Wall = (() => {
  const T = THREE, R = (a, b) => a + Math.random() * (b - a);
  const COLORS = ['#ffe27a', '#ffb3c1', '#b5e3a1', '#a9d8ff', '#ffc58f', '#e3c7ff'];
  const HEADINGS = ['Something you never said', 'The best part of today', 'A thing you are waiting for', 'To the person you miss', 'Advice you needed last year', 'Something small that made you smile', 'What is on your mind?'];
  const heading = HEADINGS[Math.floor((Date.now() + 19800000) / 86400000) % HEADINGS.length]; // changes at midnight in India
  // notes from the house itself, so an empty wall never pretends to be a crowd
  const HOUSE = ['Sit as long as you like.', 'Pin what you can’t say out loud.', 'No names needed here.', 'The cat is asleep. Whisper.', 'Your coffee can go cold. It’s fine.', 'Breathe out. Slowly.', 'You don’t have to reply to anyone right now.', 'Today can be a small day.', 'Rest is not a reward.', 'What would you tell last year’s you?', 'Look out of the window for one whole minute.', '♡', 'Unclench your jaw.', 'Some things take the time they take.', 'It’s okay to not know yet.', 'Drink some water too.', 'Who did you think of just now?', 'One thing at a time.', '☕ + 🌧 = stay', 'You made it to today.', 'Slow is also moving.', 'Leave something kind for the next person.', 'Nothing is due in here.', 'Hum along.'];
  const group = new T.Group(), meshes = [];
  const AT = { x: 4.44, y: 1.66, z: -.7, w: 3.3, h: 1.86 };
  let cork_ = null;
  const mine = () => { try { return JSON.parse(localStorage.getItem('slowcafe.notes') || '[]').filter(n => n && typeof n.text === 'string' && n.heading === heading).slice(-12); } catch { return []; } };

  function tex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function lines(c, text, max) {
    const out = []; let line = '';
    for (const word of text.split(/\s+/)) {
      let w = word; while (c.measureText(w).width > max) { let i = w.length; while (i > 1 && c.measureText(w.slice(0, i)).width > max) i--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, i)); w = w.slice(i); }
      const next = line ? line + ' ' + w : w;
      if (c.measureText(next).width > max) { out.push(line); line = w; } else line = next;
    }
    if (line) out.push(line); return out;
  }
  function face(note) {
    return tex(384, 384, c => {
      c.fillStyle = COLORS[note.color % COLORS.length] || COLORS[0]; c.fillRect(0, 0, 384, 384);
      const g = c.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, '#0000001c'); g.addColorStop(.16, '#0000'); g.addColorStop(1, '#ffffff22'); c.fillStyle = g; c.fillRect(0, 0, 384, 384);
      c.fillStyle = '#2c2119'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let size = 74, rows; do { c.font = `${size}px Hand, cursive`; rows = lines(c, note.text.slice(0, 140), 330); size -= 3; } while (rows.length * size * 1.14 > 300 && size > 22);
      rows.forEach((l, i) => c.fillText(l, 192, 200 + (i - (rows.length - 1) / 2) * size * 1.14));
      if (note.house) { c.font = '34px serif'; c.globalAlpha = .55; c.fillText('☕', 346, 348); c.globalAlpha = 1; } // the café's own
    });
  }
  function pin(parent) { const p = new T.Mesh(new T.SphereGeometry(.018, 12, 10), new T.MeshStandardMaterial({ color: `hsl(${R(0, 360) | 0} 60% 45%)`, roughness: .25 })); p.position.set(0, .1, .014); parent.add(p); }
  function sticky(note, i) {
    const g = new T.PlaneGeometry(.29, .29, 1, 6), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y < 0) p.setZ(k, (y / .145) ** 2 * R(.012, .03)); } // the bottom curls up
    g.computeVertexNormals();
    const map = face(note), m = new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: .9, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .16 }));
    // fill from the middle outwards on a loose grid
    const slot = order[i % order.length], col = slot % 9, row = slot / 9 | 0;
    m.position.set((col - 4) * .345 + R(-.035, .035), (1.45 - row) * .32 + R(-.03, .03), .012 + i * .0004); m.rotation.z = R(-.13, .13); m.castShadow = true; m.userData.note = note; pin(m); group.add(m); meshes.push(m); return m;
  }
  let order = Array.from({ length: 45 }, (_, i) => i).filter(i => i > 8 || i < 9).sort((a, b) => { const d = s => Math.hypot((s % 9 - 4) * .8, (s / 9 | 0) - 2.3); return d(a) - d(b) + R(-.6, .6); });
  let notes = [], fresh = null;
  function fill(shared) {
    for (const m of meshes) { group.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } meshes.length = 0;
    const own = mine(), real = [...shared, ...own.filter(o => !shared.some(s => s.text === o.text))].slice(-40);
    const houseN = Math.max(0, 24 - real.length);
    notes = [...HOUSE.slice(0, houseN).map((text, i) => ({ text, color: (i * 5 + 2) % 6, house: true })), ...real];
    notes.slice(0, 45).forEach(sticky);
  }
  function board(scene) {
    group.position.set(AT.x, AT.y, AT.z); group.rotation.y = -Math.PI / 2; scene.add(group);
    const cork = tex(1024, 576, c => { c.fillStyle = '#a9754a'; c.fillRect(0, 0, 1024, 576); for (let i = 0; i < 14000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '70,36,12' : '224,178,128'},${R(.15, .6)})`; c.fillRect(R(0, 1024), R(0, 576), R(1, 7), R(1, 5)); } });
    const b = new T.Mesh(new T.PlaneGeometry(AT.w, AT.h), new T.MeshStandardMaterial({ map: cork, roughness: 1 })); b.receiveShadow = true; group.add(b);
    const wood = new T.MeshStandardMaterial({ color: '#4a2d1d', roughness: .5 });
    for (const [w, h, x, y] of [[AT.w + .14, .08, 0, AT.h / 2], [AT.w + .14, .08, 0, -AT.h / 2], [.08, AT.h, -AT.w / 2 - .03, 0], [.08, AT.h, AT.w / 2 + .03, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, .06), wood); m.position.set(x, y, .02); group.add(m); }
    const title = tex(1400, 150, c => { c.fillStyle = '#f2e9d8'; c.fillRect(0, 0, 1400, 150); c.fillStyle = '#2c2119'; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 82; do { c.font = `italic ${s}px BISerif, Georgia, serif`; s -= 2; } while (c.measureText(heading).width > 1300); c.fillText(heading, 700, 80); });
    b.userData.cork = true; const t = new T.Mesh(new T.PlaneGeometry(1.12, .12), new T.MeshStandardMaterial({ map: title, roughness: .9, emissive: '#fff', emissiveMap: title, emissiveIntensity: .2 })); t.position.set(0, AT.h / 2 - .2, .012); group.add(t);
    for (const x of [-1, 1]) { const l = new T.PointLight('#ffcf94', .35, 3.2, 2); l.position.set(x, 1.25, .8); group.add(l); }
    cork_ = b; group.userData.tap = { type: 'board' }; fill([]);
  }
  async function load() {
    if (!WALL_URL) return;
    try {
      const r = await fetch(WALL_URL + '?heading=' + encodeURIComponent(heading), { credentials: 'omit' }), data = await r.json();
      fill(data.notes.filter(n => n && typeof n.text === 'string').map(n => ({ text: n.text.slice(0, 140), color: Math.abs(n.color | 0) })));
    } catch (e) { console.warn('wall', e); }
  }
  async function leave(note, at) {
    try { localStorage.setItem('slowcafe.notes', JSON.stringify([...mine(), { ...note, heading }])); } catch {}
    notes.push(note); fresh = sticky(note, meshes.length); if (at) { fresh.position.x = at.x; fresh.position.y = at.y; fresh.position.z = .03 + meshes.length * .0004; } fresh.userData.drop = 0; fresh.userData.z = fresh.position.z;
    if (!WALL_URL) return 'local';
    try { await fetch(WALL_URL, { method: 'POST', mode: 'no-cors', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ text: note.text, color: note.color, heading }) }); return 'sent'; }
    catch { return 'failed'; }
  }
  function tick(dt) { // a new note is pressed onto the cork
    if (!fresh) return; const d = fresh.userData; d.drop = Math.min(1, d.drop + dt * .9);
    const k = 1 - (1 - d.drop) ** 3; fresh.position.z = d.z + (1 - k) * .55; fresh.scale.setScalar(1 + (1 - k) * .5); if (d.drop === 1) fresh = null;
  }
  return { board, load, leave, tick, heading, COLORS, meshes, face, group, AT, get cork() { return cork_; } };
})();
