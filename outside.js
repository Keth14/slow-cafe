'use strict';
/* What's past the windows: four sceneries, six kinds of weather. The city painting is the original view. */
const Outside = (() => {
  const T = THREE, R = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
  const root = new T.Group(), views = {}, tinted = [], lit = [], movers = [], walkers = [];
  let scene, sky, skyTex, skyCtx, rainTex, rainCtx, drops = [], flakes, stars, name = 'city', weather = 'rain';
  const WEATHER = {
    rain: { label: 'Rain', sky: ['#1b2b55', '#5b4f82', '#c27c6e'], tint: '#8d8fae', lamps: 1, fog: '#4a476a', far: 120 },
    evening: { label: 'Sunset', sky: ['#35407a', '#c7708a', '#ffc078'], tint: '#e8b9a0', lamps: .8, fog: '#d79a86', far: 170 },
    day: { label: 'Sunny', sky: ['#4f93d8', '#9cc9ee', '#e3f0f8'], tint: '#ffffff', lamps: 0, fog: '#cfe2f0', far: 190 },
    night: { label: 'Night', sky: ['#040716', '#0d1533', '#26264c'], tint: '#4a527c', lamps: 1, fog: '#111530', far: 130, stars: true },
    snow: { label: 'Snow', sky: ['#6b758c', '#a5adbf', '#d4d8e2'], tint: '#dfe6f5', lamps: .7, fog: '#bfc6d6', far: 80 },
    fog: { label: 'Fog', sky: ['#8e96a3', '#aab0ba', '#c3c6cc'], tint: '#bfc3cc', lamps: .5, fog: '#b4b9c2', far: 38 }
  };
  const SCENES = { city: 'City', street: 'Street', rooftop: 'Rooftop', highway: 'Highway' };

  const canvasTex = (w, h, fn, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const grain = (base, n, a = .12) => (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${R(.02, a)})`; c.fillRect(R(0, w), R(0, h), R(1, 4), R(1, 4)); } };
  // outdoor surfaces are unlit and simply tinted by the weather
  function mat(color, o = {}) { const m = new T.MeshBasicMaterial(Object.assign({ color }, o)); m.userData.base = m.color.clone(); tinted.push(m); return m; }
  function glow(color, o = {}) { const m = new T.MeshBasicMaterial(Object.assign({ color, transparent: true }, o)); lit.push(m); return m; }
  const add = (g, geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const box = (g, w, h, d, m, x, y, z) => add(g, new T.BoxGeometry(w, h, d), m, x, y, z);
  const ground = (g, w, d, m, x, y, z) => { const o = add(g, new T.PlaneGeometry(w, d), m, x, y, z); o.rotation.x = -PI / 2; return o; };
  let soft;
  function spot(g, color, size, x, y, z, opacity = .9) { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); s.scale.set(size, size, 1); s.position.set(x, y, z); s.userData.o = opacity; g.add(s); lit.push(s.material); s.material.userData.o = opacity; return s; }

  // shade each face of a block differently so it reads as solid without lights
  function block(g, w, h, d, face, x, y, z, roof = '#3a3440') {
    const s = c => mat(c, { map: face });
    return add(g, new T.BoxGeometry(w, h, d), [s('#ffffff'), s('#9a98a8'), mat(roof), mat(roof), s('#b9b6c4'), s('#b9b6c4')], x, y, z);
  }
  function facade(base, cols, rows, shop) {
    const windows = [];
    const day = canvasTex(256, 384, (c, w, h) => {
      grain(base, 1400)(c, w, h); c.fillStyle = '#00000030'; for (let r = 0; r <= rows; r++) c.fillRect(0, r * h / rows - 3, w, 5);
      for (let r = 0; r < rows - (shop ? 1 : 0); r++) for (let k = 0; k < cols; k++) { const x = (k + .2) * w / cols, y = (r + .2) * h / rows, ww = .6 * w / cols, hh = .62 * h / rows; c.fillStyle = '#e9e2d4'; c.fillRect(x - 3, y - 3, ww + 6, hh + 6); c.fillStyle = '#27344a'; c.fillRect(x, y, ww, hh); c.fillStyle = '#ffffff22'; c.fillRect(x, y, ww / 2, hh); c.fillStyle = '#e9e2d4'; c.fillRect(x + ww / 2 - 1, y, 2, hh); if (Math.random() < .45) windows.push([x, y, ww, hh]); }
      if (shop) { const y = h * (rows - 1) / rows + 8; c.fillStyle = '#1d232e'; c.fillRect(14, y, w - 28, h - y); c.fillStyle = '#ffffff26'; c.fillRect(20, y + 6, w / 3, h - y - 6); windows.push([14, y, w - 28, h - y]); }
    });
    const night = canvasTex(256, 384, c => { for (const [x, y, ww, hh] of windows) { c.fillStyle = `hsla(${R(30, 46)},92%,${R(58, 76)}%,${R(.75, 1)})`; c.fillRect(x, y, ww, hh); c.fillStyle = '#00000055'; c.fillRect(x + ww / 2 - 1, y, 2, hh); } });
    return { day, night };
  }
  function building(g, x, z, w, h, d, f, base = 0) {
    block(g, w, h, d, f.day, x, base + h / 2, z);
    const l = add(g, new T.PlaneGeometry(d, h), glow('#ffffff', { map: f.night, depthWrite: false, blending: T.AdditiveBlending }), x + w / 2 + .02, base + h / 2, z); l.rotation.y = PI / 2;
    box(g, w + .25, .22, d + .25, mat('#57505c'), x, base + h + .1, z);
  }
  let leaves;
  function leafClump() { // a cloud of small separate leaves, not a ball
    return canvasTex(256, 256, c => { for (let i = 0; i < 1300; i++) { const a = R(0, 7), d = Math.sqrt(Math.random()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * .9; c.fillStyle = `hsl(${R(82, 125)}, ${R(28, 48)}%, ${R(16, 30) + (128 - y) * .09}%)`; c.beginPath(); c.ellipse(x, y, R(5, 9), R(2.5, 4), R(0, 3.1), 0, 7); c.fill(); } });
  }
  function tree(g, x, z, s = 1) {
    leaves = leaves || [leafClump(), leafClump(), leafClump()];
    const bark = mat('#4a3527'); add(g, new T.CylinderGeometry(.06 * s, .13 * s, 1.7 * s, 7), bark, x, .85 * s, z);
    for (const k of [-1, 1]) { const b = add(g, new T.CylinderGeometry(.025 * s, .05 * s, .9 * s, 5), bark, x, 1.7 * s, z + k * .22 * s); b.rotation.x = k * .6; }
    for (let i = 0; i < 11; i++) { const m = new T.SpriteMaterial({ map: leaves[i % 3], alphaTest: .4 }); m.userData.base = m.color.clone(); tinted.push(m); const sp = new T.Sprite(m); const w = R(.85, 1.35) * s; sp.scale.set(w, w, 1); sp.position.set(x + R(-.5, .5) * s, (2.15 + R(-.4, .75)) * s, z + R(-.65, .65) * s); g.add(sp); }
  }
  function lamppost(g, x, z) { add(g, new T.CylinderGeometry(.04, .06, 3.3, 8), mat('#23242b'), x, 1.65, z); box(g, .5, .06, .08, mat('#23242b'), x + .22, 3.3, z); add(g, new T.SphereGeometry(.1, 10, 8), glow('#ffdca0'), x + .45, 3.22, z); spot(g, '#ffb860', 1.6, x + .45, 3.2, z, .55); }
  function car(g, x, color, speed, z0, from, to) {
    const c = new T.Group(); c.position.set(x, 0, z0); g.add(c);
    const s = new T.Shape(); [[-1.9, .35], [-1.85, .8], [-1.2, .92], [-.65, 1.38], [.65, 1.38], [1.15, .95], [1.85, .85], [1.95, .35]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p));
    const geo = new T.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: .08, bevelThickness: .1, bevelSegments: 2 }); geo.translate(0, 0, -.75);
    const body = add(c, geo, [mat(new T.Color(color).multiplyScalar(.82).getStyle()), mat(new T.Color(color).multiplyScalar(.5).getStyle())], 0, 0, 0); body.rotation.y = speed > 0 ? -PI / 2 : PI / 2;
    const dir = Math.sign(speed);
    for (const zz of [-.3, .3]) box(c, 1.7, .3, .52, mat('#1b2536'), 0, 1.14, zz); box(c, 1.72, .05, 1.2, mat('#c9ced6'), 0, .93, 0); box(c, 1.6, .06, 1.2, mat(color), 0, 1.4, 0);
    for (const zz of [-1.25, 1.25]) for (const xx of [-.72, .72]) { const w = add(c, new T.CylinderGeometry(.34, .34, .2, 18), mat('#111114'), xx, .34, zz); w.rotation.z = PI / 2; const h = add(c, new T.CylinderGeometry(.16, .16, .22, 12), mat('#9aa0a8'), xx, .34, zz); h.rotation.z = PI / 2; }
    for (const xx of [-.55, .55]) { spot(c, '#fff0c0', .9, xx, .65, dir * 2.0); spot(c, '#ff3a28', .55, xx, .7, -dir * 2.0); }
    movers.push({ o: c, speed, from, to }); return c;
  }
  const paving = () => canvasTex(256, 256, (c, w, h) => { grain('#8d877f', 2600)(c, w, h); c.strokeStyle = '#00000040'; c.lineWidth = 3; for (let i = 0; i <= 256; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, 6, 40);
  const asphalt = () => canvasTex(256, 1024, (c, w, h) => { grain('#35363b', 7000)(c, w, h); c.fillStyle = '#d9d4c4'; c.fillRect(10, 0, 6, h); c.fillRect(w - 16, 0, 6, h); c.fillStyle = '#e6bd4a'; for (let y = 0; y < h; y += 128) c.fillRect(w / 2 - 4, y, 8, 64); }, 1, 14);

  const build = {
    city(g) {
      const street = canvasTex(1024, 512, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, 350); gr.addColorStop(0, '#0000'); gr.addColorStop(1, '#0000'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 24; i++) { const bw = R(50, 130), bh = R(80, 260), x = R(-40, w); c.fillStyle = `hsl(${R(215, 260)} 22% ${R(11, 21)}%)`; c.fillRect(x, 330 - bh, bw, bh + 40); c.fillStyle = '#ffffff14'; c.fillRect(x - 3, 326 - bh, bw + 6, 6); if (i % 3 === 0) { c.beginPath(); c.moveTo(x, 326 - bh); c.lineTo(x + bw / 2, 296 - bh); c.lineTo(x + bw, 326 - bh); c.fillStyle = '#1a1830'; c.fill(); } for (let y = 340 - bh; y < 320; y += 22) for (let xx = x + 8; xx < x + bw - 12; xx += 18) if (Math.random() < .3) { c.fillStyle = `hsla(${R(28, 45)},90%,${R(55, 75)}%,${R(.4, .95)})`; c.fillRect(xx, y, 8, 11); } }
        c.fillStyle = '#0d0f18'; c.fillRect(0, 350, w, h); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 46; i++) { const x = R(0, w), y = R(300, 380), r = R(8, 26), hue = [36, 30, 10, 200][i % 4], l = c.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `hsla(${hue},100%,75%,.95)`); l.addColorStop(1, `hsla(${hue},100%,50%,0)`); c.fillStyle = l; c.fillRect(x - r, y - r, r * 2, r * 2); c.fillStyle = `hsla(${hue},100%,60%,.16)`; for (let k = 0; k < 12; k++) c.fillRect(x - R(3, 10), 390 + k * 10, R(6, 22), 3); }
      });
      const v = add(g, new T.PlaneGeometry(16, 6), new T.MeshBasicMaterial({ map: street, transparent: true, fog: false }), -7.2, 1.9, 0); v.rotation.y = PI / 2; v.material.userData.base = v.material.color.clone(); v.material.userData.city = true; tinted.push(v.material);
    },
    street(g) {
      ground(g, 3.2, 90, mat('#ffffff', { map: paving() }), -6.1, -.02, 0);
      ground(g, 6.4, 90, mat('#ffffff', { map: asphalt() }), -10.9, -.06, 0);
      ground(g, 4, 90, mat('#b5b0a8', { map: paving() }), -16, -.02, 0);
      const faces = ['#a4614a', '#c2a27a', '#6f7f86', '#8c5a62', '#b8875a', '#5d6e58'].map(c => facade(c, 3, 4, true));
      const awn = ['#9c3b34', '#2f6a5c', '#c98a2e', '#3f4f86'];
      for (let z = -34, i = 0; z < 34; i++) { const w = R(3.4, 5.2), h = R(5.5, 9); building(g, -20.5, z + w / 2, 4, h, w - .1, faces[i % 6]); const a = box(g, 1.1, .1, w * .8, mat(awn[i % 4]), -18.1, 2.35, z + w / 2); a.rotation.z = -.28; z += w; }
      for (let z = -30; z <= 30; z += 7.5) { lamppost(g, -7.4, z + 2); tree(g, -15, z - 1.2, R(.9, 1.2)); }
      car(g, -9.4, '#b23b34', 6.5, -12, -40, 40); car(g, -12.4, '#d9d6cc', -5.2, 16, -40, 40); car(g, -12.4, '#3c5c8a', -5.2, -20, -40, 40);
    },
    rooftop(g) {
      ground(g, 140, 140, mat('#2c2b33'), -74, -16, 0);
      const faces = ['#8a6a5c', '#57607a', '#a08a70', '#4d5a66', '#77606e'].map(c => facade(c, 4, 6, false));
      for (let i = 0; i < 90; i++) { const x = R(-62, -13), z = R(-40, 40), near = x > -24, h = R(8, near ? 15 : 27); building(g, x, z, R(3, 6), h, R(3, 6), faces[i % 5], -16); if (i % 4 === 0) { add(g, new T.CylinderGeometry(.55, .55, 1, 12), mat('#6b5546'), x, -16 + h + .8, z); add(g, new T.ConeGeometry(.65, .4, 12), mat('#4a3a32'), x, -16 + h + 1.5, z); } }
      // our own terrace wall and a string of bulbs
      box(g, .25, .95, 12, mat('#8b5a48', { map: canvasTex(256, 256, grain('#b98a76', 3000), 8, 1) }), -5.9, .1, 0); box(g, .38, .1, 12, mat('#d8cdbd'), -5.9, .62, 0); ground(g, 1.7, 12, mat('#7a6658'), -5.1, -.05, 0);
      for (let z = -5.5; z <= 5.5; z += .42) { const y = 2.55 - Math.sin((z + 5.5) / 2.75 * PI) ** 2 * .22; add(g, new T.SphereGeometry(.02, 8, 6), glow('#ffd48a'), -5.75, y, z); spot(g, '#ffb050', .14, -5.75, y, z, .55); }
      for (const z of [-2.8, 2.9]) tree(g, -5.3, z, .55);
      for (let i = 0; i < 70; i++) spot(g, ['#ffc070', '#9fd0ff', '#ff8a70'][i % 3], R(.4, 1.1), R(-55, -12), R(-15.4, -13), R(-35, 35), .7);
    },
    highway(g) {
      ground(g, 260, 260, mat('#6f7a4a', { map: canvasTex(256, 256, grain('#c9c9b0', 9000, .3), 60, 60) }), -135, -.08, 0);
      // the road runs away from the window to the horizon
      const road = ground(g, 8, 200, mat('#ffffff', { map: asphalt() }), -90, -.03, -2); road.rotation.z = PI / 2 - .13;
      const cross = ground(g, 5, 200, mat('#ffffff', { map: asphalt() }), -12, -.02, 0);
      for (let i = 0; i < 46; i++) tree(g, R(-70, -17), (i % 2 ? 1 : -1) * R(7, 40), R(.8, 1.6));
      for (let z = -60; z <= 60; z += 12) { add(g, new T.CylinderGeometry(.08, .11, 6, 7), mat('#4a3b30'), -20, 3, z); box(g, .12, .1, 1.4, mat('#4a3b30'), -20, 5.8, z); }
      for (const y of [5.85, 5.6]) box(g, .015, .015, 130, mat('#222222'), -20, y, 0);
      for (let i = 0; i < 11; i++) { const h = R(3, 9), m = add(g, new T.SphereGeometry(1, 20, 12), mat(i % 2 ? '#4b5f54' : '#5c6e66'), R(-130, -95), -1, -110 + i * 22); m.scale.set(R(9, 18), h, R(16, 30)); }
      car(g, -12.9, '#c8c3b8', 11, -20, -60, 60); car(g, -11.1, '#8e2f2a', -9, 30, -60, 60);
      for (let z = -40; z <= 40; z += 8) lamppost(g, -15.4, z);
    }
  };

  function paintSky() {
    const [a, b, c] = WEATHER[weather].sky, g = skyCtx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, a); g.addColorStop(.36, b); g.addColorStop(.52, c); g.addColorStop(1, c); skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, 16, 256); skyTex.needsUpdate = true;
  }
  function apply() {
    const w = WEATHER[weather], tint = new T.Color(w.tint);
    paintSky(); scene.fog.color.set(w.fog); scene.fog.far = w.far; scene.fog.near = weather === 'fog' ? 9 : weather === 'day' || weather === 'evening' ? 50 : 18;
    for (const m of tinted) { m.color.copy(m.userData.base); if (!m.userData.city) m.color.multiply(tint); else m.color.set(weather === 'day' ? '#ffffff' : weather === 'fog' || weather === 'snow' ? '#c9cfdd' : '#ffffff'); }
    for (const m of lit) { m.opacity = (m.userData.o || 1) * w.lamps; m.visible = w.lamps > 0; }
    stars.visible = !!w.stars; flakes.visible = weather === 'snow'; rainCtx.clearRect(0, 0, 1024, 256); rainTex.needsUpdate = true;
  }
  function init(s) {
    scene = s; scene.add(root); scene.fog = new T.Fog('#4a476a', 14, 120);
    soft = canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffffff80'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
    const sc = document.createElement('canvas'); sc.width = 16; sc.height = 256; skyCtx = sc.getContext('2d'); skyTex = new T.CanvasTexture(sc); skyTex.encoding = T.sRGBEncoding;
    sky = add(root, new T.SphereGeometry(150, 32, 24), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false }), 0, 0, 0);
    const sp = []; for (let i = 0; i < 400; i++) { const a = R(PI * .65, PI * 1.35), e = R(.04, .8); sp.push(Math.cos(a) * Math.cos(e) * 140, Math.sin(e) * 140, Math.sin(a) * Math.cos(e) * 140); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); stars = new T.Points(sg, new T.PointsMaterial({ color: '#dfe6ff', size: 1.4, sizeAttenuation: false, fog: false })); root.add(stars);
    const fp = []; for (let i = 0; i < 1400; i++) fp.push(R(-16, -4.8), R(-2, 6), R(-10, 10));
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); flakes = new T.Points(fg, new T.PointsMaterial({ map: soft, color: '#ffffff', size: .09, transparent: true, depthWrite: false })); root.add(flakes);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; rainCtx = c.getContext('2d'); rainTex = new T.CanvasTexture(c);
    const pane = add(root, new T.PlaneGeometry(8, 2.2), new T.MeshBasicMaterial({ map: rainTex, transparent: true, depthWrite: false, fog: false }), -4.56, 1.82, .15); pane.rotation.y = PI / 2;
    drops = Array.from({ length: 170 }, () => ({ x: R(0, 1024), y: R(0, 256), v: R(260, 520) }));
    set('city', 'rain');
  }
  function set(scenery, sky_) {
    name = scenery; weather = sky_;
    if (!views[name]) { const g = views[name] = new T.Group(); root.add(g); build[name](g); }
    for (const [k, g] of Object.entries(views)) g.visible = k === name;
    apply();
  }
  function tick(t, dt) {
    if (weather === 'rain') {
      rainCtx.clearRect(0, 0, 1024, 256); rainCtx.strokeStyle = 'rgba(210,225,255,.33)'; rainCtx.lineWidth = 1.1; rainCtx.beginPath();
      for (const d of drops) { d.y += d.v * dt; if (d.y > 270) { d.y = -20; d.x = R(0, 1024); } rainCtx.moveTo(d.x, d.y); rainCtx.lineTo(d.x - 1.5, d.y - 14); }
      rainCtx.stroke(); rainTex.needsUpdate = true;
    }
    if (flakes.visible) { const p = flakes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (.35 + (i % 7) * .05); if (y < -2) y = 6; p.setY(i, y); p.setZ(i, p.getZ(i) + Math.sin(t * .8 + i) * dt * .15); } p.needsUpdate = true; }
    for (const m of movers) { m.o.position.z += m.speed * dt; if (m.o.position.z > m.to) m.o.position.z = m.from; if (m.o.position.z < m.from) m.o.position.z = m.to; }
  }
  return { init, set, tick, WEATHER, SCENES, views, get scenery() { return name; }, get weather() { return weather; } };
})();
