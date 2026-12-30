'use strict';
/* Café noise made on the spot: murmur, cups, the machine, rain on the glass and a slow tune. */
const Sound = (() => {
  const R = (a, b) => a + Math.random() * (b - a);
  let ac, out, room, noise, rainGain, voiceGain, musicGain, machineAt = 14, clinkAt = 3, chordAt = 0, voiceAt = 0, chord = 0, muted = false, ducked = false;
  const env = (g, t, peak, a, d) => { g.gain.value = 0; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const node = (type, f, q) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; return n; };
  function hissing(t, dur, filter, peak, a, to) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = noise; s.loop = true; env(g, t, peak, a, dur); s.connect(filter).connect(g).connect(to); s.start(t, R(0, 1)); s.stop(t + a + dur + .1); }
  function start() {
    if (ac) return ac.resume();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .9; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    room = ac.createConvolver(); const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    room.buffer = ir; const wet = ac.createGain(); wet.gain.value = .45; room.connect(wet).connect(out);
    voiceGain = ac.createGain(); voiceGain.gain.value = .8; const muffle = node('lowpass', 1500); voiceGain.connect(muffle); muffle.connect(room); muffle.connect(out);
    musicGain = ac.createGain(); musicGain.gain.value = .5; musicGain.connect(out); musicGain.connect(room);
    const loop = (filter, gain) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const g = ac.createGain(); g.gain.value = gain; s.connect(filter).connect(g).connect(out); s.start(); return g; };
    rainGain = loop(node('lowpass', 2400), .035); loop(node('lowpass', 240), .06);
  }
  function syllable(t, pitch, pan) { // people talking, too far away to make out
    const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * R(.9, 1.15), t); o.frequency.linearRampToValueAtTime(pitch * R(.85, 1.1), t + .18);
    const f1 = node('bandpass', R(300, 800), 6), f2 = node('bandpass', R(900, 1900), 9); env(g, t, R(.012, .034), .04, R(.07, .2));
    if (p.pan) p.pan.value = pan; o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(p).connect(voiceGain); o.start(t); o.stop(t + .35);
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
  const voices = [[108, -.6], [190, .5], [135, .15], [220, -.25]].map(([pitch, pan]) => ({ pitch, pan, left: 0, next: 0 }));
  function tick() {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime;
    for (const v of voices) while (v.next < t + .3) {
      if (v.next < t) v.next = t;
      if (!v.left) { v.left = R(4, 16) | 0; v.next += R(1, 6); continue; }
      syllable(v.next, v.pitch, v.pan); v.left--; v.next += R(.13, .3);
    }
    if (t > clinkAt) { clink(t + .05); clinkAt = t + R(2.5, 9); }
    if (t > machineAt) { hissing(t, R(2, 3.4), node('highpass', 3200), .045, .5, out); hissing(t, 1.6, node('lowpass', 500), .09, .2, room); machineAt = t + R(35, 70); }
    if (!ducked && t > chordAt) { play(t + .05); chordAt = t + 4.2; }
  }
  return {
    start, tick,
    duck(d) { ducked = d; if (ac) { musicGain.gain.setTargetAtTime(d ? 0 : .5, ac.currentTime, .3); out.gain.setTargetAtTime(muted ? 0 : d ? .35 : .9, ac.currentTime, .4); } },
    // the rain is louder by the window, the voices and machine nearer the counter
    seat(rain, voices) { if (!ac) return; rainGain.gain.setTargetAtTime(rain, ac.currentTime, .8); voiceGain.gain.setTargetAtTime(voices, ac.currentTime, .8); },
    mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : ducked ? .35 : .9, ac.currentTime, .1); }
  };
})();
