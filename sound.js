'use strict';
/* Café noise made on the spot: murmur, cups, the machine, rain on the glass and a slow tune. */
const Sound = (() => {
  const R = (a, b) => a + Math.random() * (b - a);
  let ac, out, room, noise, musicGain, machineAt = 14, clinkAt = 3, chordAt = 0, chord = 0, muted = false, ducked = false;
  const env = (g, t, peak, a, d) => { g.gain.value = 0; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const node = (type, f, q) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; return n; };
  function hissing(t, dur, filter, peak, a, to) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = noise; s.loop = true; env(g, t, peak, a, dur); s.connect(filter).connect(g).connect(to); s.start(t, R(0, 1)); s.stop(t + a + dur + .1); }
  let changed = () => {};
  /* ---------- recordings ---------- */
  let people = true, earphone = false, weather = 'rain', seatRain = .1, seatVoices = .7, rideAt = 0, beatNo = 0, jazzBus;
  // the long recordings play through ordinary media players: they keep going even while the phone is busy drawing
  const NAMES = ['cafe', 'rain-on-window', 'wind'], beds = {}, want = {};
  for (const n of NAMES) { const a = new Audio(); a.src = `audio/${n}.mp3`; a.loop = true; a.preload = 'auto'; a.volume = 0; beds[n] = a; want[n] = 0; }
  const stalled = () => NAMES.some(n => want[n] > 0 && beds[n].paused);
  const silent = () => !!ac && (ac.state !== 'running' || stalled());
  const run = a => { const p = a.play(); if (p) p.then(() => changed(), () => changed()); };
  function wake() { if (!ac) return; if (ac.state !== 'running') ac.resume().then(() => changed(), () => {}); for (const n of NAMES) if (want[n] > 0 && beds[n].paused) run(beds[n]); } // phones pause sound after a lock screen or a call
  function start() {
    if (ac) return wake();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC({ latencyHint: 'playback' }); ac.onstatechange = () => changed(); ac.resume(); out = ac.createGain(); out.gain.value = muted ? 0 : 1.6; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    room = ac.createConvolver(); const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    room.buffer = ir; const wet = ac.createGain(); wet.gain.value = .3; room.connect(wet).connect(out);
    musicGain = ac.createGain(); musicGain.gain.value = .5; musicGain.connect(out); musicGain.connect(room);
    jazzBus = ac.createGain(); jazzBus.gain.value = 0; jazzBus.connect(out); jazzBus.connect(room);
    const hum = ac.createBufferSource(), hg = ac.createGain(); hum.buffer = noise; hum.loop = true; hg.gain.value = .05; hum.connect(node('lowpass', 220)).connect(hg).connect(out); hum.start();
    levels();
    for (const n of NAMES) run(beds[n]); // started inside the tap, as phones require; levels() sets how loud
  }
  function clink(t) {
    const base = R(1900, 3300), vol = R(.012, .045);
    for (const [m, a] of [[1, 1], [2.32, .5], [3.9, .22]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = base * m; env(g, t, vol * a, .002, R(.14, .5)); o.connect(g); g.connect(out); g.connect(room); o.start(t); o.stop(t + .7); }
    if (Math.random() < .5) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = base * 1.07; env(g, t + .09, vol * .6, .002, .2); o.connect(g).connect(out); o.start(t + .09); o.stop(t + .4); }
  }
  const chords = [[48, 64, 67, 71], [45, 60, 64, 67], [50, 60, 65, 69], [43, 59, 62, 65]];
  function play(t) { // soft electric piano
    chords[chord++ % 4].forEach((n, i) => {
      for (const [m, a] of [[1, 1], [2, .22], [3, .06]]) {
        const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 440 * 2 ** ((n - 69) / 12) * m; env(g, t + i * .07 + R(0, .02), (i ? .032 : .055) * a, .02, 3.6); o.connect(g).connect(musicGain); o.start(t); o.stop(t + 4.6);
      }
    });
    if (Math.random() < .7) { const n = chords[(chord - 1) % 4][1 + (Math.random() * 3 | 0)] + 12, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 440 * 2 ** ((n - 69) / 12); env(g, t + R(1.4, 2.8), .022, .01, 1.4); o.connect(g).connect(musicGain); o.start(t); o.stop(t + 5); }
  }
  function levels() {
    if (!ac) return; const t = ac.currentTime, set = (g, v) => g && g.gain.setTargetAtTime(v, t, .6);
    const master = muted || (ducked && earphone) ? 0 : ducked ? .35 : 1, wet = weather === 'snow' || weather === 'fog';
    want.cafe = master * (people ? .55 + seatVoices * .45 : 0);
    want['rain-on-window'] = master * (weather === 'rain' ? Math.min(1, seatRain * 5) : 0);
    want.wind = master * (wet ? Math.min(1, .25 + seatRain * 2) : 0);
    set(musicGain, ducked || !people ? 0 : .7); set(jazzBus, ducked || people ? 0 : .9);
    set(out, muted || (ducked && earphone) ? 0 : ducked ? .55 : 1.6);
  }
  function fade() { // ease each recording towards how loud it should be
    for (const n of NAMES) {
      const a = beds[n], to = want[n];
      if (to > 0 && a.paused && !a.dataset.asked) { a.dataset.asked = 1; run(a); }
      a.volume = Math.max(0, Math.min(1, a.volume + (to - a.volume) * .06));
      if (to === 0 && a.volume < .02 && !a.paused) { a.pause(); delete a.dataset.asked; }
    }
  }
  /* ---------- quiet jazz for an empty café: walking bass, brushes, soft keys ---------- */
  const tune = [[50, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [48, [52, 55, 59, 62]], [45, [49, 55, 58, 61]]];
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(t, n, peak, a, d, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = hz(n); env(g, t, peak, a, d); o.connect(g).connect(jazzBus); o.start(t); o.stop(t + a + d + .1); }
  function jazz(t, i) { // one beat
    const bar = Math.floor(i / 4) % 4, beat = i % 4, [root, keys] = tune[bar], B = .7;
    const walk = [0, 4, 7, beat === 3 ? (tune[(bar + 1) % 4][0] - root) - 1 : 9][beat];
    tone(t, root - 12 + walk, .2, .015, .55, 'triangle');
    hissing(t, .09, node('highpass', 6500), .022, .004, jazzBus); if (beat % 2) { hissing(t + B * .66, .06, node('highpass', 7000), .016, .003, jazzBus); hissing(t, .22, node('bandpass', 2600, .8), .02, .05, jazzBus); }
    if (beat === 0 || (beat === 2 && Math.random() < .5)) keys.forEach((n, k) => { tone(t + (beat ? B * .66 : 0) + k * .012, n, .03, .012, 1.6); tone(t + (beat ? B * .66 : 0), n + 12, .006, .01, .5); });
    if (Math.random() < .35) tone(t + (Math.random() < .5 ? 0 : B * .66), keys[Math.random() * 4 | 0] + 12, .034, .02, R(.4, 1.1));
  }
  function tick() {
    if (!ac) return; fade();
    if (ac.state !== 'running') return;
    const t = ac.currentTime;
    if (!people && !ducked) { if (rideAt < t) rideAt = t + .05; while (rideAt < t + .4) { jazz(rideAt, beatNo++); rideAt += .7; } }
    if (t > clinkAt) { clink(t + .05); clinkAt = t + R(2.5, 9); }
    if (t > machineAt) { hissing(t, R(2, 3.4), node('highpass', 3200), .045, .5, out); hissing(t, 1.6, node('lowpass', 500), .09, .2, room); machineAt = t + R(35, 70); }
    if (!ducked && people && t > chordAt) { play(t + .05); chordAt = t + 4.2; }
  }
  return {
    start, tick, wake, silent,
    beds,
    watch(fn) { changed = fn; },
    hello() { if (ac) { clink(ac.currentTime + .25); clink(ac.currentTime + .5); } }, // two cups, so you know sound is on
    duck(d) { ducked = d; levels(); if (!d) wake(); },
    tap() { if (ac) { hissing(ac.currentTime, .09, node('lowpass', 700), .5, .002, out); clink(ac.currentTime + .02); } },
    peel() { if (ac) hissing(ac.currentTime, .28, node('bandpass', 3800, 1.4), .16, .06, out); },
    seat(rain, voices) { seatRain = rain; seatVoices = voices; levels(); },
    people(on) { people = on; levels(); },
    weather(w) { weather = w; levels(); },
    earphone(on) { earphone = on; levels(); if (!on) wake(); },
    mute(m) { muted = m; for (const n of NAMES) beds[n].muted = m; levels(); }
  };
})();
