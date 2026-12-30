'use strict';
let ac, an;
document.getElementById('beep').addEventListener('click', async () => {
  const out = document.getElementById('out');
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    await ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(); an = ac.createAnalyser();
    o.frequency.value = 660; g.gain.value = .6; o.connect(g).connect(an).connect(ac.destination); o.start(); o.stop(ac.currentTime + 1.5);
    setTimeout(() => {
      const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d);
      out.textContent = `state ${ac.state}, level ${Math.max(...d.map(Math.abs)).toFixed(2)}, rate ${ac.sampleRate}, ${navigator.userAgent}`;
    }, 700);
  } catch (e) { out.textContent = 'Failed: ' + e.message; }
});
