'use strict';
/* Real people: the barista behind the counter, customers at the tables, passers-by outside.
   Models and movements: Microsoft Rocketbox (MIT), see models/LICENSE.txt. */
const People = (() => {
  const T = THREE, R = (a, b) => a + Math.random() * (b - a), PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
  const cache = {}, all = [], seated = [], walkers = [];
  const load = key => cache[key] || (cache[key] = new Promise((ok, no) => new T.GLTFLoader().load(`models/${key}.glb`, ok, undefined, no)));

  async function person(key, parent, o = {}) {
    const g = await load(key), model = T.SkeletonUtils.clone(g.scene), holder = new T.Group(); holder.add(model); parent.add(holder);
    const bones = {}; model.traverse(n => { if (n.isBone) bones[n.name.replace(/^Bip01_?/, '')] = n; if (n.isMesh) { n.frustumCulled = false; n.castShadow = false; n.receiveShadow = false; const m = n.material; m.roughness = .85; if (/opacity/.test(m.name)) { m.transparent = false; m.alphaTest = .5; m.side = T.DoubleSide; } if (o.outdoor) n.material = new T.MeshBasicMaterial({ map: m.map, alphaTest: m.alphaTest, side: m.side }); } });
    const mixer = new T.AnimationMixer(model), clips = {};
    for (const c of g.animations) clips[c.name] = mixer.clipAction(c);
    const p = { holder, model, bones, mixer, clips, now: null, play(name, fade = .5) { if (this.now === name || !clips[name]) return; const a = clips[name].reset().play(); if (this.now) clips[this.now].crossFadeTo(a, fade, false); this.now = name; }, update(dt) {
      mixer.update(dt); // keep the hips over the spot: the walk clip would otherwise drift away
      model.position.set(0, 0, 0); holder.updateMatrixWorld(true); const h = holder.worldToLocal(bones.Pelvis.getWorldPosition(V(0, 0, 0))); model.position.set(-h.x, 0, -h.z); holder.updateMatrixWorld(true);
    } };
    all.push(p); return p;
  }

  /* ---------- customers ---------- */
  async function sit(key, scene, seat) {
    const p = await person(key, scene); p.play('sit'); p.mixer.setTime(R(0, 6));
    p.holder.position.set(seat.x, 0, seat.z); p.holder.rotation.y = seat.face; p.update(0);
    const hip = p.bones.Pelvis.getWorldPosition(V(0, 0, 0)); p.holder.position.y = seat.h + .12 - hip.y;
    p.next = R(8, 25); seated.push(p); return p;
  }

  /* ---------- the barista ---------- */
  let bar = null;
  const HAND = { q: new T.Quaternion(), pq: new T.Quaternion() };
  function aim(bone, child, target) { // turn a bone so its child points at the target
    const a = bone.getWorldPosition(V(0, 0, 0)), b = child.getWorldPosition(V(0, 0, 0));
    const d = new T.Quaternion().setFromUnitVectors(b.sub(a).normalize(), target.clone().sub(a).normalize());
    bone.getWorldQuaternion(HAND.q); bone.parent.getWorldQuaternion(HAND.pq);
    bone.quaternion.copy(HAND.pq.invert().multiply(d.multiply(HAND.q))); bone.updateMatrixWorld(true);
  }
  function reach(p, side, target, weight) { // two-bone arm
    if (weight <= 0) return;
    const up = p.bones[`${side}_UpperArm`], fore = p.bones[`${side}_Forearm`], hand = p.bones[`${side}_Hand`];
    const s = up.getWorldPosition(V(0, 0, 0)), e = fore.getWorldPosition(V(0, 0, 0)), h = hand.getWorldPosition(V(0, 0, 0));
    const goal = h.clone().lerp(target, weight), a = s.distanceTo(e), b = e.distanceTo(h);
    const to = goal.clone().sub(s), d = Math.min(a + b - .005, Math.max(Math.abs(a - b) + .005, to.length())); to.normalize();
    const out = V(side === 'R' ? -1 : 1, -.9, -.35).applyQuaternion(p.holder.quaternion).normalize(); // elbows down and out
    out.addScaledVector(to, -out.dot(to)).normalize();
    const cos = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
    aim(up, fore, s.clone().addScaledVector(to, a * cos).addScaledVector(out, a * Math.sqrt(1 - cos * cos)));
    aim(fore, hand, s.clone().addScaledVector(to, d));
  }
  const COUNTER_Z = -4.88, TOP = 1.11;
  function props(scene) {
    const M = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .4 }, o));
    const group = () => { const g = new T.Group(); g.visible = false; scene.add(g); return g; };
    const mesh = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    const jug = group(); mesh(jug, new T.CylinderGeometry(.045, .058, .14, 20), M('#cfd3d6', { metalness: .8, roughness: .2 })); mesh(jug, new T.TorusGeometry(.04, .008, 8, 16), M('#222'), .062, 0, 0); const spout = mesh(jug, new T.ConeGeometry(.018, .05, 10), M('#cfd3d6', { metalness: .8 }), -.06, .05, 0); spout.rotation.z = 1.2;
    const stream = group(); mesh(stream, new T.CylinderGeometry(.005, .004, 1, 6), M('#5a3018', { roughness: .15 }), 0, -.5, 0);
    const cup = group(); mesh(cup, new T.CylinderGeometry(.047, .034, .08, 20), M('#f4eee4', { roughness: .2 })); mesh(cup, new T.TorusGeometry(.022, .006, 8, 16), M('#f4eee4'), .052, 0, 0);
    const cloth = group(); mesh(cloth, new T.BoxGeometry(.17, .022, .13), M('#c9d6d0', { roughness: 1 }));
    const jar = group(); mesh(jar, new T.CylinderGeometry(.062, .062, .17, 20), M('#b8864e', { roughness: .5 })); mesh(jar, new T.CylinderGeometry(.052, .056, .03, 20), M('#7a5a48'), 0, .1, 0);
    return { jug, stream, cup, cloth, jar };
  }
  // each job: where to stand, which way to face, and what the hands do over time
  const JOBS = {
    pour: { x: -.55, face: 0, time: [9, 13], run(k, t, b) { const c = V(b.x - .07, TOP, -4.56); b.put('cup', c.x, TOP + .04, c.z); const tip = Math.min(1, Math.max(0, Math.min(k * 5 - .6, 4.4 - k * 5)));
      const j = V(c.x + .1 - .03 * tip, TOP + .13 + .1 * tip, c.z); b.put('jug', j.x, j.y, j.z).rotation.z = tip * .75;
      if (tip > .7) { const s = b.put('stream', c.x + .025, j.y + .03, c.z); s.scale.y = j.y + .03 - TOP - .07; }
      return { R: V(j.x - .0, j.y - .02, j.z - .05), L: V(c.x - .1, TOP + .03, c.z - .06) }; } },
    wipe: { x: -.42, face: 0, time: [8, 14], run(k, t, b) { const p = V(b.x + Math.sin(t * 2.6) * .19, TOP + .012, -4.52 + Math.cos(t * 2.6) * .08); b.put('cloth', p.x, p.y, p.z + .02).rotation.y = Math.sin(t * 2.6) * .3; return { R: V(p.x, p.y + .05, p.z - .03), L: V(b.x + .28, TOP + .03, -4.6) }; } },
    brew: { x: -1.6, face: 0, time: [10, 15], run(k, t, b) { const press = k > .3 && k < .45; return { R: V(-1.42, 1.32 - (press ? .04 : 0) + Math.sin(t * 5) * .006, -4.62), L: k < .6 ? V(-1.78, 1.5, -4.6) : V(-1.8, 1.2, -4.64) }; } },
    dry: { x: -.65, face: 0, time: [8, 12], run(k, t, b) { const c = V(b.x, 1.27 + Math.sin(t * 1.3) * .012, -4.7); b.put('cup', c.x, c.y, c.z).rotation.set(.4, t * 2.2, .25); b.put('cloth', c.x - .035, c.y - .02, c.z).rotation.set(.3, t * 2.2, 1.1); return { L: V(c.x + .07, c.y - .03, c.z - .05), R: V(c.x - .07 + Math.cos(t * 4) * .02, c.y + Math.sin(t * 4) * .025, c.z - .04) }; } },
    stock: { x: -.95, face: PI, time: [9, 13], run(k, t, b) { const up = Math.min(1, k * 2.5, (1 - k) * 4), slide = Math.sin(k * 9) * .08; const j = V(b.x + slide, 1.3 + up * .48, -5.12 - up * .14); b.put('jar', j.x, j.y, j.z); return { R: V(j.x + .075, j.y - .02, j.z + .05), L: V(j.x - .075, j.y - .02, j.z + .05) }; } },
    rest: { x: -.15, face: -.25, time: [6, 10], clip: 'look', run() { return {}; } }
  };
  async function barista(scene) {
    const p = await person('barista', scene); p.play('stand'); p.holder.position.set(-.55, 0, COUNTER_Z);
    const stuff = props(scene);
    bar = { p, stuff, job: 'pour', t: 0, len: 11, w: 0, x: -.55, put(n, x, y, z) { const o = stuff[n]; o.visible = true; o.position.set(x, y, z); return o; } };
    const apron = new T.Mesh(new T.CylinderGeometry(.19, .215, .62, 28, 4, true, -PI * .46, PI * .92), new T.MeshStandardMaterial({ color: '#24352f', roughness: .95, side: T.DoubleSide }));
    apron.scale.z = .86; scene.add(apron); bar.apron = apron;
  }
  function tickBarista(t, dt) {
    if (!bar) return; const b = bar, job = JOBS[b.job], gap = job.x - b.x;
    for (const o of Object.values(b.stuff)) o.visible = false;
    let turn = job.face, targets = {};
    if (Math.abs(gap) > .03) { // walk there first
      b.x += Math.sign(gap) * Math.min(Math.abs(gap), dt * .55); turn = Math.sign(gap) * PI / 2; b.p.play('walk', .35); b.w = Math.max(0, b.w - dt * 3);
    } else {
      b.p.play(job.clip || 'stand', .6); b.t += dt; b.w = Math.min(1, b.w + dt * 1.6);
      if (b.t > b.len) { const names = Object.keys(JOBS).filter(n => n !== b.job); b.job = names[Math.random() * names.length | 0]; b.t = 0; b.len = R(...JOBS[b.job].time); b.w = 0; }
    }
    const h = b.p.holder; h.position.x = b.x; let d = turn - h.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); h.rotation.y += d * Math.min(1, dt * 6);
    b.p.update(dt);
    const now = JOBS[b.job];
    if (b.w > 0 && Math.abs(now.x - b.x) <= .03) targets = now.run(b.t / b.len, t, b);
    for (const side of ['R', 'L']) if (targets[side]) reach(b.p, side, targets[side], b.w);
    const hip = b.p.bones.Pelvis.getWorldPosition(V(0, 0, 0)); b.apron.position.set(hip.x, hip.y - .14, hip.z); b.apron.rotation.y = h.rotation.y;
  }

  /* ---------- people passing by ---------- */
  async function walk(key, parent, x, z, dir, speed) {
    const p = await person(key, parent, { outdoor: true }); p.play('walk'); p.mixer.setTime(R(0, 2));
    p.holder.position.set(x, -.02, z); p.holder.rotation.y = dir > 0 ? 0 : PI; p.speed = speed * dir; walkers.push(p);
  }
  return {
    all, seated, walkers, barista, sit, walk, JOBS,
    get bar() { return bar; },
    show(on) { for (const p of seated) p.holder.visible = on; },
    tint(color) { for (const p of walkers) p.model.traverse(n => { if (n.isMesh) n.material.color.set(color); }); },
    tick(t, dt, outdoors) {
      tickBarista(t, dt);
      for (const p of seated) if (p.holder.visible) { p.next -= dt; if (p.next < 0) { const look = p.now === 'sit'; p.play(look ? 'look' : 'sit', 1); p.next = look ? R(5, 8) : R(10, 28); } p.update(dt); }
      if (outdoors) for (const p of walkers) { p.holder.position.z += p.speed * dt; if (p.holder.position.z > 16) p.holder.position.z = -16; if (p.holder.position.z < -16) p.holder.position.z = 16; p.update(dt); }
    }
  };
})();
