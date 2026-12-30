'use strict';
/* The café itself: everything is built and painted here. Units are metres. */
const Room = (() => {
  const T = THREE, R = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
  const scene = new T.Scene(), steam = [], lamps = [];
  scene.background = new T.Color('#140d0a');

  const paint = (w, h, fn, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return t;
  };
  const planks = (hue, sat, light) => (c, w, h) => {
    for (let x = 0; x < w; x += w / 6) {
      c.fillStyle = `hsl(${hue} ${sat}% ${light + R(-4, 4)}%)`; c.fillRect(x, 0, w / 6, h);
      for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(30,12,4,${R(.05, .25)})`; c.lineWidth = R(.5, 2.5); const px = x + R(3, w / 6 - 3), y = R(-100, h); c.beginPath(); c.moveTo(px, y); c.bezierCurveTo(px + R(-7, 7), y + 80, px + R(-7, 7), y + 160, px + R(-5, 5), y + R(120, 320)); c.stroke(); }
      c.fillStyle = 'rgba(15,6,2,.7)'; c.fillRect(x, 0, 2, h); c.fillRect(x, R(0, h), w / 6, 2);
    }
  };
  const speckle = (base, n) => (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '255,240,220' : '40,20,10'},${R(.02, .09)})`; c.beginPath(); c.arc(R(0, w), R(0, h), R(.5, 5), 0, 7); c.fill(); } };
  const brick = (c, w, h) => {
    c.fillStyle = '#9c8271'; c.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 32, row++) for (let x = row % 2 ? -32 : 0; x < w; x += 64) { c.fillStyle = `hsl(${R(14, 24)} ${R(22, 36)}% ${R(36, 50)}%)`; c.fillRect(x + 2, y + 2, 60, 28); }
    speckle('rgba(0,0,0,0)', 2500)(c, w, h);
  };
  const M = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: .8 }, o));
  const wood = paint(512, 512, planks(24, 45, 30)), dark = M('#7a5a48', { map: wood, roughness: .55 }), pale = M('#d9b48c', { map: wood, roughness: .6 });
  const metal = M('#2b2a2a', { roughness: .35, metalness: .7 }), brass = M('#b48a4a', { roughness: .3, metalness: .75 }), chrome = M('#cfd3d6', { roughness: .18, metalness: .85 });
  const china = M('#f4eee4', { roughness: .25 }), leaf = M('#46703f', { roughness: .7, side: T.DoubleSide }), clay = M('#a8603f');

  function add(mesh, x, y, z, parent = scene) { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; }
  // a box with softened edges
  function box(w, h, d, mat, x, y, z, parent, r = .025) {
    r = Math.min(r, w / 2.2, h / 2.2, d / 2.2);
    const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2);
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: 0, bevelThickness: r, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return add(new T.Mesh(g, mat), x, y, z, parent);
  }
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 28) => add(new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), mat), x, y, z, parent);
  const lathe = (pts, mat, x, y, z, parent) => add(new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 32), mat), x, y, z, parent);
  const soft = paint(128, 128, c => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffffff80'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  function halo(color, size, opacity, x, y, z) { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.scale.set(size, size, 1); s.position.set(x, y, z); scene.add(s); return s; }
  function shade(x, z, w, d, o = .55, y = .006) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: soft, color: '#000', transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(x, y, z); scene.add(m); }

  /* ---------- shell ---------- */
  function shell() {
    const floor = new T.Mesh(new T.PlaneGeometry(9, 11), M('#c79a74', { map: paint(512, 512, planks(26, 42, 34), 3, 3), roughness: .5 }));
    floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);
    const plaster = M('#d8bfa0', { map: paint(512, 512, speckle('#d8c3a8', 5000), 3, 1.5), roughness: .95 });
    const wall = (w, h, mat, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
    wall(9, 3.6, M('#c9b2a0', { map: paint(512, 256, brick, 3, 2) }), 0, 1.8, -5.5, 0);
    wall(11, 3.6, plaster, 4.5, 1.8, 0, -PI / 2);
    wall(9, 3.6, plaster, 0, 1.8, 5.5, PI);
    // left wall, around three tall windows
    wall(11, .75, plaster, -4.5, .375, 0, PI / 2); wall(11, .7, plaster, -4.5, 3.25, 0, PI / 2);
    for (const [z, w] of [[-4.6, 1.8], [-1.35, .3], [1.55, .3], [4.75, 1.5]]) wall(w, 2.15, plaster, -4.5, 1.825, z, PI / 2);
    for (const [a, b] of [[-3.7, -1.5], [-1.2, 1.4], [1.7, 4]]) {
      const z = (a + b) / 2, w = b - a;
      for (const y of [.75, 2.9]) box(.14, .09, w + .12, dark, -4.47, y, z);
      for (const zz of [a, z, b]) box(.08, 2.15, .06, dark, -4.47, 1.825, zz);
      box(.07, .05, w, dark, -4.47, 2.35, z);
    }
    const ceil = new T.Mesh(new T.PlaneGeometry(9, 11), M('#4a3428', { map: paint(512, 512, planks(22, 35, 20), 3, 3) })); ceil.rotation.x = PI / 2; ceil.position.y = 3.6; scene.add(ceil);
    for (let z = -4; z <= 4; z += 2) box(9, .14, .18, dark, 0, 3.53, z);
    for (const [x, z, w, d] of [[0, -5.47, 9, .04], [4.47, 0, .04, 11]]) box(w, .12, d, dark, x, .06, z);
  }

  /* ---------- outside: a wet street at dusk ---------- */
  let rainCtx, rainTex, drops;
  function outside() {
    const street = paint(1024, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2b55'); g.addColorStop(.45, '#5b4f82'); g.addColorStop(.62, '#c27c6e'); g.addColorStop(1, '#10121c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) { const bw = R(50, 130), bh = R(80, 260), x = R(-40, w); c.fillStyle = `hsl(${R(215, 260)} 22% ${R(11, 21)}%)`; c.fillRect(x, 330 - bh, bw, bh + 40); c.fillStyle = '#ffffff14'; c.fillRect(x - 3, 326 - bh, bw + 6, 6); if (i % 3 === 0) { c.beginPath(); c.moveTo(x, 326 - bh); c.lineTo(x + bw / 2, 296 - bh); c.lineTo(x + bw, 326 - bh); c.fillStyle = '#1a1830'; c.fill(); } for (let y = 340 - bh; y < 320; y += 22) for (let xx = x + 8; xx < x + bw - 12; xx += 18) if (Math.random() < .3) { c.fillStyle = `hsla(${R(28, 45)},90%,${R(55, 75)}%,${R(.4, .95)})`; c.fillRect(xx, y, 8, 11); } }
      c.fillStyle = '#0d0f18'; c.fillRect(0, 350, w, h); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) { const x = R(0, w), y = R(300, 380), r = R(8, 26), hue = [36, 30, 10, 200][i % 4], l = c.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `hsla(${hue},100%,75%,.95)`); l.addColorStop(1, `hsla(${hue},100%,50%,0)`); c.fillStyle = l; c.fillRect(x - r, y - r, r * 2, r * 2); c.fillStyle = `hsla(${hue},100%,60%,.16)`; for (let k = 0; k < 12; k++) c.fillRect(x - R(3, 10), 390 + k * 10, R(6, 22), 3); }
    });
    const view = new T.Mesh(new T.PlaneGeometry(16, 6), new T.MeshBasicMaterial({ map: street })); view.rotation.y = PI / 2; view.position.set(-7.2, 1.9, 0); scene.add(view);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; rainCtx = c.getContext('2d'); rainTex = new T.CanvasTexture(c);
    const pane = new T.Mesh(new T.PlaneGeometry(8, 2.2), new T.MeshBasicMaterial({ map: rainTex, transparent: true, depthWrite: false })); pane.rotation.y = PI / 2; pane.position.set(-4.56, 1.82, .15); scene.add(pane);
    drops = Array.from({ length: 170 }, () => ({ x: R(0, 1024), y: R(0, 256), v: R(260, 520) }));
  }
  function rain(dt) {
    rainCtx.clearRect(0, 0, 1024, 256); rainCtx.strokeStyle = 'rgba(210,225,255,.33)'; rainCtx.lineWidth = 1.1; rainCtx.beginPath();
    for (const d of drops) { d.y += d.v * dt; if (d.y > 270) { d.y = -20; d.x = R(0, 1024); } rainCtx.moveTo(d.x, d.y); rainCtx.lineTo(d.x - 1.5, d.y - 14); }
    rainCtx.stroke(); rainTex.needsUpdate = true;
  }

  /* ---------- things ---------- */
  function cup(x, y, z, parent, hot = true) {
    lathe([[0, 0], [.085, 0], [.1, .008], [.09, .014], [0, .016]], china, x, y, z, parent);
    lathe([[0, .016], [.03, .016], [.047, .08], [.042, .08], [.03, .03], [0, .03]], china, x, y, z, parent);
    const h = add(new T.Mesh(new T.TorusGeometry(.022, .006, 8, 20), china), x + .05, y + .052, z, parent); h.rotation.z = .1;
    cyl(.041, .041, .002, M('#5a3018', { roughness: .15 }), x, y + .072, z, parent);
    if (hot) for (let i = 0; i < 7; i++) { const s = halo('#fff4e6', .08, 0, x, y + .1, z); s.userData = { x, y: y + .09, z, k: i / 7 }; steam.push(s); }
  }
  function chair(x, z, ry, cushion = '#8a3f35') {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    box(.46, .05, .46, dark, 0, .45, 0, g, .02); box(.4, .05, .4, M(cushion, { roughness: .95 }), 0, .49, 0, g, .022);
    for (const [a, b] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) cyl(.022, .017, .45, dark, a, .225, b, g, 8);
    for (const a of [-.19, .19]) cyl(.022, .022, .46, dark, a, .7, .2, g, 8);
    box(.46, .16, .04, dark, 0, .87, .2, g, .02); box(.42, .04, .03, dark, 0, .68, .2, g);
    shade(x, z, .9, .9, .4);
  }
  function table(x, z, r = .42) {
    cyl(r, r, .045, pale, x, .74, z, scene, 48); cyl(.035, .035, .72, metal, x, .36, z); cyl(.22, .26, .035, metal, x, .018, z); shade(x, z, r * 3, r * 3, .5);
  }
  function lamp(x, y, z, power = .55) {
    cyl(.006, .006, 3.6 - y - .14, metal, x, (3.6 + y + .14) / 2, z, scene, 6).castShadow = false;
    const s = lathe([[.04, .17], [.07, .16], [.19, .01], [.2, 0], [.185, .005], [.06, .14], [.035, .15]], M('#2f3b37', { roughness: .4, metalness: .4, side: T.DoubleSide }), x, y, z); s.castShadow = false;
    const bulb = add(new T.Mesh(new T.SphereGeometry(.055, 16, 12), new T.MeshBasicMaterial({ color: '#ffe0ac' })), x, y + .045, z); bulb.castShadow = false;
    halo('#ffac52', .75, .55, x, y + .03, z);
    const l = new T.PointLight('#ffb466', power, 5.5, 2); l.position.set(x, y - .05, z); scene.add(l); lamps.push(l);
  }
  function plant(x, y, z, s = 1) {
    lathe([[0, 0], [.11, 0], [.16, .26], [.175, .27], [.15, .275], [0, .25]].map(p => [p[0] * s, p[1] * s]), clay, x, y, z);
    const shape = new T.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(.09, .12, 0, .32); shape.quadraticCurveTo(-.09, .12, 0, 0);
    const g = new T.ShapeGeometry(shape, 8);
    for (let i = 0; i < 46; i++) {
      const a = R(0, PI * 2), up = R(0, 1), m = add(new T.Mesh(g, leaf), x + Math.cos(a) * R(0, .11) * s, y + (.24 + up * .42) * s, z + Math.sin(a) * R(0, .11) * s);
      m.scale.setScalar(s * R(.55, 1.05)); m.rotation.set(Math.sin(a) * R(.3, 1.2), R(-1, 1), -Math.cos(a) * R(.3, 1.2)); m.castShadow = false;
    }
    shade(x, z, .6 * s, .6 * s, .45, y + .004);
  }
  function books(x, y, z, n, along = 'z') {
    let at = 0;
    for (let i = 0; i < n; i++) {
      const t = R(.03, .065), h = R(.2, .3), m = M(`hsl(${R(0, 360) | 0} ${R(18, 42) | 0}% ${R(22, 48) | 0}%)`);
      if (along === 'z') box(.19, h, t, m, x, y + h / 2, z + at, scene, .006); else box(t, h, .19, m, x + at, y + h / 2, z, scene, .006);
      at += t + .004;
    }
  }
  function cat(x, y, z) {
    const fur = M('#d9863c', { roughness: 1 }), white = M('#f1e6d6', { roughness: 1 }), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = -.6; scene.add(g);
    const ball = (r, m, px, py, pz, sx = 1, sy = 1, sz = 1) => { const b = add(new T.Mesh(new T.SphereGeometry(r, 24, 18), m), px, py, pz, g); b.scale.set(sx, sy, sz); return b; };
    const body = ball(.17, fur, 0, .1, 0, 1.25, .65, 1); ball(.1, white, .02, .07, .1, 1.3, .6, .8);
    ball(.095, fur, .17, .13, .09, 1, .85, .95); ball(.04, white, .2, .105, .16, 1.2, .7, .8);
    for (const s of [-1, 1]) { const e = add(new T.Mesh(new T.ConeGeometry(.033, .065, 4), fur), .17 + s * .05, .215, .085, g); e.rotation.z = -s * .25; const lid = add(new T.Mesh(new T.TorusGeometry(.015, .0028, 6, 12, PI), M('#3a2012')), .172 + s * .034, .14, .178, g); lid.rotation.z = PI; }
    const tail = add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-.19, .06, 0], [-.2, .04, .14], [-.05, .03, .2], [.1, .035, .19]].map(p => new T.Vector3(...p))), 24, .032, 10), fur), 0, 0, 0, g);
    return { body, tail };
  }

  /* ---------- the soundbox ---------- */
  const box3d = new T.Group(), cones = [], notes = []; let thump = 0;
  function soundbox() {
    box3d.position.set(1.85, 0, -2.9); box3d.rotation.y = -.22; scene.add(box3d);
    const wal = M('#8a5a38', { map: wood, roughness: .4 }), cloth = M('#c8a97a', { map: paint(128, 128, c => { c.fillStyle = '#c8a97a'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#00000030'; for (let i = 0; i < 128; i += 5) { c.fillRect(i, 0, 2, 128); c.fillRect(0, i, 128, 2); } }, 3, 3), roughness: 1 });
    box(1.0, 1.28, .5, wal, 0, .72, 0, box3d, .12);
    for (const x of [-.4, .4]) cyl(.035, .025, .09, brass, x, .045, .14, box3d, 12);
    box(.8, .68, .03, cloth, 0, .52, .252, box3d, .014);
    for (const [r, y] of [[.25, .48], [.09, .77]]) {
      const g = new T.Group(); g.position.set(0, y, .272); box3d.add(g); cones.push(g);
      add(new T.Mesh(new T.TorusGeometry(r, r * .11, 12, 48), brass), 0, 0, 0, g);
      const cone = cyl(r * .92, r * .35, r * .22, M('#241a14', { roughness: .65, side: T.DoubleSide }), 0, 0, 0, g, 40); cone.rotation.x = PI / 2;
      const cap = add(new T.Mesh(new T.SphereGeometry(r * .3, 24, 16), M('#3a2c22', { roughness: .3 })), 0, 0, .002, g); cap.scale.z = .5;
    }
    const sign = paint(512, 128, c => { c.fillStyle = '#2a1a10'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#ffd79a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 62px BISerif, serif'; c.fillText('♪ play a song ♪', 256, 68); });
    const s = new T.Mesh(new T.PlaneGeometry(.72, .18), new T.MeshBasicMaterial({ map: sign })); s.position.set(0, 1.1, .256); box3d.add(s);
    for (const x of [-.3, .3]) { const k = cyl(.04, .04, .045, brass, x, .93, .26, box3d, 20); k.rotation.x = PI / 2; }
    add(new T.Mesh(new T.SphereGeometry(.022, 12, 10), new T.MeshBasicMaterial({ color: '#ff8a3c' })), 0, .93, .262, box3d);
    halo('#ffb060', 1.7, .2, 1.8, .9, -2.6); shade(1.85, -2.88, 1.6, 1.1, .6);
    const note = ch => paint(64, 64, c => { c.fillStyle = '#ffe2b0'; c.font = '52px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 32, 34); });
    const maps = [note('♪'), note('♫')];
    for (let i = 0; i < 9; i++) { const n = new T.Sprite(new T.SpriteMaterial({ map: maps[i % 2], transparent: true, opacity: 0, depthWrite: false })); n.scale.set(.14, .14, 1); scene.add(n); notes.push(n); }
  }
  function beat(t, level) { // cones pump and notes drift up while a song plays
    thump += (level - thump) * .5;
    for (const g of cones) g.scale.setScalar(1 + thump * .09);
    notes.forEach((n, i) => { const k = (t * .28 + i / notes.length) % 1; n.position.set(1.8 + Math.sin(i * 2.4 + t) * .2 + (i % 3 - 1) * .28, 1.42 + k * 1.1, -2.55 + k * .2); n.material.opacity = level > .01 ? Math.sin(k * PI) * .9 : 0; });
  }

  function furnish() {
    // counter, machine, shelves
    box(4.4, 1.0, .7, M('#8b6a55', { map: paint(512, 256, planks(20, 30, 28), 3, 1) }), -.6, .5, -4.3); box(4.6, .07, .82, M('#e8ddce', { roughness: .2 }), -.6, 1.04, -4.3);
    shade(-.6, -4.3, 5.4, 1.6, .6);
    box(.82, .42, .46, M('#e9ddc4', { roughness: .22, metalness: .15 }), -1.6, 1.33, -4.4, scene, .1); box(.86, .05, .5, brass, -1.6, 1.565, -4.4); box(.84, .045, .48, chrome, -1.6, 1.1, -4.4);
    box(.6, .11, .02, chrome, -1.6, 1.3, -4.165); const dial = cyl(.055, .055, .025, brass, -1.6, 1.44, -4.165); dial.rotation.x = PI / 2; const glass = cyl(.043, .043, .03, china, -1.6, 1.44, -4.163); glass.rotation.x = PI / 2; box(.004, .032, .004, metal, -1.59, 1.452, -4.146).rotation.z = -.7;
    for (const x of [-1.82, -1.4]) { cyl(.055, .06, .07, chrome, x, 1.28, -4.13); box(.035, .025, .13, dark, x, 1.265, -4.05); cyl(.018, .018, .16, metal, x + .08, 1.26, -4.08).rotation.z = 1.2; cup(x, 1.075, -4.1, scene); }
    for (let i = 0; i < 5; i++) lathe([[.02, 0], [.045, .09], [.04, .09], [.018, .008]], china, -1.95 + i * .17, 1.6, -4.4);
    cyl(.17, .17, .02, pale, .25, 1.085, -4.2); const dome = add(new T.Mesh(new T.SphereGeometry(.16, 28, 14, 0, PI * 2, 0, PI / 2), M('#dff0ff', { transparent: true, opacity: .22, roughness: .05 })), .25, 1.095, -4.2); dome.castShadow = false;
    for (const [x, z] of [[.2, -4.23], [.31, -4.2], [.25, -4.13]]) { const b = add(new T.Mesh(new T.SphereGeometry(.055, 16, 12), M('#b8742f')), x, 1.125, z); b.scale.y = .65; }
    plant(1.3, 1.075, -4.35, .62);
    for (const y of [1.75, 2.3]) {
      box(3.6, .05, .28, dark, -1.1, y, -5.34);
      for (let x = -2.75; x < .6; x += R(.2, .3)) {
        const kind = Math.random(), base = y + .025;
        if (kind < .4) { // glass jar, part full of something
          const h = R(.17, .25), fill = h * R(.4, .8), stuff = M(['#4a2a18', '#7a4a22', '#c9a15c', '#6d7a3a', '#a8442f'][R(0, 5) | 0], { roughness: .9 });
          cyl(.064, .064, fill, stuff, x, base + fill / 2, -5.34);
          cyl(.072, .072, h, M('#e8f4f2', { transparent: true, opacity: .22, roughness: .05 }), x, base + h / 2, -5.34).castShadow = false;
          cyl(.052, .056, .03, pale, x, base + h + .015, -5.34);
        } else if (kind < .65) { const h = R(.14, .2); cyl(.065, .065, h, M(`hsl(${[8, 40, 150, 210][R(0, 4) | 0]} 34% 34%)`, { roughness: .35, metalness: .3 }), x, base + h / 2, -5.34); cyl(.067, .067, .02, brass, x, base + h + .01, -5.34); box(.08, .06, .004, china, x, base + h / 2, -5.273); }
        else for (let k = 0; k < 2; k++) lathe([[0, 0], [.035, 0], [.05, .075], [.044, .075], [.03, .012]], M(k ? '#f4eee4' : '#c9775a', { roughness: .25 }), x, base + k * .062, -5.34);
      }
    }
    const menu = paint(512, 640, (c, w, h) => { c.fillStyle = '#23302b'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1ead9'; c.textAlign = 'center'; c.font = 'italic 74px BISerif, serif'; c.fillText('slow café', w / 2, 100); c.font = '34px BISans, sans-serif'; [['filter coffee', 'take your time'], ['chai', 'two sugars'], ['hot chocolate', 'for bad days'], ['cake', 'ask nicely'], ['silence', 'free']].forEach(([a, b], i) => { c.textAlign = 'left'; c.fillStyle = '#f1ead9'; c.fillText(a, 46, 196 + i * 86); c.textAlign = 'right'; c.fillStyle = '#c9b48a'; c.font = 'italic 30px BISerif, serif'; c.fillText(b, w - 46, 196 + i * 86); c.font = '34px BISans, sans-serif'; }); });
    box(1.14, 1.4, .06, dark, 2.35, 2.05, -5.46); const mb = new T.Mesh(new T.PlaneGeometry(1.02, 1.28), M('#ffffff', { map: menu, emissive: '#ffffff', emissiveMap: menu, emissiveIntensity: .18 })); mb.position.set(2.35, 2.05, -5.42); scene.add(mb);
    for (const x of [-2.1, -.7, .7]) lamp(x, 2.35, -4.0, .5);

    // window bar with stools
    box(.46, .055, 5.4, pale, -4.22, 1.0, .2);
    for (const z of [-1.9, .2, 2.3]) box(.3, .05, .05, metal, -4.34, .94, z);
    for (const z of [-2.2, -.9, .4, 1.7]) { cyl(.17, .17, .06, M('#8a3f35', { roughness: .9 }), -3.75, .66, z); cyl(.025, .025, .62, metal, -3.75, .33, z); cyl(.18, .2, .025, metal, -3.75, .013, z); const ring = add(new T.Mesh(new T.TorusGeometry(.13, .012, 8, 28), brass), -3.75, .24, z); ring.rotation.x = PI / 2; shade(-3.75, z, .65, .65, .4); }
    cup(-4.22, 1.028, .15, scene); cup(-4.24, 1.028, -2.1, scene, false); books(-4.3, 1.028, .72, 3); plant(-4.24, 1.028, 2.55, .5);
    lamp(-3.8, 2.3, -.6, .4); lamp(-3.8, 2.3, 1.9, .4);

    // tables
    for (const [x, z] of [[-1.3, -1.4], [.9, .5], [-1.4, 2.3]]) { table(x, z); chair(x - .68, z, -PI / 2 + R(-.2, .2)); chair(x + .68, z, PI / 2 + R(-.2, .2)); cup(x + R(-.15, .15), .763, z + R(-.12, .12), scene, Math.random() < .7); lamp(x, 2.25, z, .45); }
    box(.2, .03, .27, M('#2f4f6f'), 1.02, .78, .34); box(.19, .028, .26, M('#e9dfcb'), 1.02, .81, .34);

    // armchair corner
    const rug = new T.Mesh(new T.CircleGeometry(1.35, 64), M('#ffffff', { map: paint(512, 512, c => { ['#7c342c', '#d8b98c', '#8f4436', '#c99f6e', '#6f2f2a', '#dcc49a', '#7c342c'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(256, 256, 256 - i * 36, 0, 7); c.fill(); }); speckle('rgba(0,0,0,0)', 4000)(c, 512, 512); }), roughness: 1 })); rug.rotation.x = -PI / 2; rug.position.set(2.7, .012, 3.2); rug.receiveShadow = true; scene.add(rug);
    const velvet = M('#3f6355', { roughness: 1 });
    const arm = new T.Group(); arm.position.set(3.35, 0, 2.5); arm.rotation.y = -.75; scene.add(arm);
    box(.9, .24, .8, velvet, 0, .27, 0, arm, .1); box(.66, .15, .64, velvet, 0, .45, .05, arm, .07); box(.9, .72, .22, velvet, 0, .72, -.34, arm, .11);
    for (const s of [-1, 1]) box(.2, .36, .8, velvet, s * .43, .52, 0, arm, .09);
    for (const [a, b] of [[-.38, -.32], [.38, -.32], [-.38, .32], [.38, .32]]) cyl(.035, .022, .16, dark, a, .08, b, arm, 8);
    shade(3.35, 2.5, 1.6, 1.6, .6);
    const sleeper = cat(3.37, .52, 2.54);
    table(2.3, 2.1, .27); cup(2.3, .763, 2.1, scene);
    // bookshelf
    for (const y of [.05, .55, 1.05, 1.55, 2.05]) box(.32, .045, 1.5, dark, 4.3, y, 4.2);
    for (const z of [3.45, 4.95]) box(.32, 2.05, .045, dark, 4.3, 1.05, z);
    for (const y of [.075, .575, 1.075, 1.575]) books(4.3, y, 3.52 + R(0, .1), 16 + (R(0, 6) | 0));
    plant(4.3, 2.07, 4.6, .55); plant(3.9, 0, 1.0, 1.35); plant(-3.9, 0, -3.3, 1.5); plant(4.1, 0, -3.6, 1.5);
    lamp(3.0, 2.15, 3.3, .6);
    // little framed pictures
    for (const [z, y, w, h, hue] of [[2.0, 1.95, .5, .65, 20], [2.75, 1.75, .45, .36, 200], [-3.4, 1.8, .6, .8, 40]]) {
      box(.04, h + .08, w + .08, dark, 4.47, y, z);
      const art = paint(128, 160, c => { c.fillStyle = `hsl(${hue} 30% 80%)`; c.fillRect(0, 0, 128, 160); for (let i = 0; i < 4; i++) { c.fillStyle = `hsl(${hue + i * 25} 40% ${60 - i * 11}%)`; c.beginPath(); c.moveTo(0, 160); c.lineTo(0, 80 + i * 20); c.bezierCurveTo(40, 40 + i * 25, 80, 130 + i * 6, 128, 70 + i * 24); c.lineTo(128, 160); c.fill(); } });
      const p = new T.Mesh(new T.PlaneGeometry(w, h), M('#fff', { map: art })); p.rotation.y = -PI / 2; p.position.set(4.445, y, z); scene.add(p);
    }
    return sleeper;
  }

  function lights() {
    scene.add(new T.HemisphereLight('#ffeeda', '#6a4a36', .62));
    const sun = new T.DirectionalLight('#ffd7ae', .34); sun.position.set(-1.5, 6, 2); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = -7; s.right = 7; s.top = 7; s.bottom = -7; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 4; scene.add(sun);
    const cool = new T.PointLight('#7c9cff', .35, 6, 2); cool.position.set(-4.1, 2, .2); scene.add(cool);
  }

  let sleeper;
  return {
    scene, box3d, beat,
    build() { shell(); outside(); lights(); sleeper = furnish(); soundbox(); },
    tick(t, dt) {
      rain(dt);
      for (const s of steam) { const d = s.userData, k = (d.k + t * .22) % 1; s.position.set(d.x + Math.sin(t * 1.4 + k * 6 + d.z) * .018 * k, d.y + k * .26, d.z + Math.cos(t + k * 5) * .012 * k); s.scale.setScalar(.04 + k * .1); s.material.opacity = Math.sin(k * PI) * .13; }
      if (sleeper) sleeper.body.scale.y = .65 * (1 + Math.sin(t * 1.7) * .035); // breathing
    }
  };
})();
