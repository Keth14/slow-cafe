'use strict';
/* The soundbox: a YouTube link or a song from the phone. */
const Juke = (() => {
  const el = id => document.getElementById(id);
  let frame = null, audio = null, url = null, an = null, data = null, ctx = null, muted = false;
  // returns the 11-character video id from any usual YouTube link, or null
  function videoId(text) {
    let u; try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : 'https://' + text.trim()); } catch { return null; }
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    const id = host === 'youtu.be' ? u.pathname.slice(1).split('/')[0]
      : host === 'youtube.com' || host === 'youtube-nocookie.com' ? u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/) || [])[1]
      : null;
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  }
  const tell = func => frame && frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: [] }), 'https://www.youtube-nocookie.com');
  function stop() {
    if (frame) { frame.remove(); frame = null; }
    if (audio) { audio.pause(); audio = null; }
    if (url) { URL.revokeObjectURL(url); url = null; }
    an = null; el('player').hidden = true; Sound.duck(false);
  }
  function show(title) { el('player').hidden = false; el('screen').hidden = !frame; el('now').textContent = title; Sound.duck(true); el('juke').close(); }
  function playVideo(id) {
    stop();
    frame = document.createElement('iframe'); frame.title = 'Song player'; frame.allow = 'autoplay; encrypted-media'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1`;
    frame.addEventListener('load', () => { if (muted) setTimeout(() => tell('mute'), 600); });
    el('screen').append(frame); show('Playing on the soundbox');
  }
  function playFile(file) {
    stop();
    url = URL.createObjectURL(file); audio = new Audio(url); audio.muted = muted; audio.onended = stop;
    audio.onerror = () => { stop(); say('That file would not play.'); };
    try { // listen to it, so the cones move with the song
      const AC = window.AudioContext || window.webkitAudioContext; ctx = ctx || new AC(); ctx.resume();
      const song = audio; song.addEventListener('playing', () => { if (song !== audio) return; // the song plays by itself; this only taps it for the cones
        const stream = (song.captureStream || song.mozCaptureStream || (() => null)).call(song); if (!stream) return;
        an = ctx.createAnalyser(); an.fftSize = 512; data = new Uint8Array(an.frequencyBinCount); ctx.createMediaStreamSource(stream).connect(an); }, { once: true });
    } catch (e) { console.warn(e); }
    audio.play().catch(() => say('Tap Change and pick the song again.'));
    show(file.name.replace(/\.[^.]+$/, ''));
  }
  function open() { go('music'); el('bad').textContent = ''; el('file').value = ''; if (!el('juke').open) el('juke').showModal(); }
  function play() { const id = videoId(el('link').value); if (!id) { el('bad').textContent = 'That isn’t a YouTube video link.'; return; } playVideo(id); }
  el('play').addEventListener('click', play);
  let ear = false;
  for (const b of document.querySelectorAll('.ear')) b.addEventListener('click', () => { ear = !ear; Sound.earphone(ear); for (const x of document.querySelectorAll('.ear')) { x.setAttribute('aria-pressed', ear); x.textContent = ear ? '🎧 Earphones on' : '🎧 Earphones off'; } });
  el('link').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); play(); } });
  el('file').addEventListener('change', e => { if (e.target.files[0]) playFile(e.target.files[0]); });
  el('song').addEventListener('click', open); el('change').addEventListener('click', open); el('stop').addEventListener('click', stop);
  return {
    open, videoId,
    mute(m) { muted = m; if (audio) audio.muted = m; tell(m ? 'mute' : 'unMute'); },
    level(t) { // 0 when silent
      if (an) { if (audio.paused) return 0; an.getByteFrequencyData(data); let s = 0; for (let i = 0; i < 14; i++) s += data[i]; return Math.min(1, Math.max(.02, (s / 14 / 255 - .35) * 1.8)); }
      return frame ? .15 + Math.pow(Math.max(0, Math.sin(t * 9.4)), 3) * .5 : 0; // YouTube doesn't share its sound, so keep a steady beat
    }
  };
})();
