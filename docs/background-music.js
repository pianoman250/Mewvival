"use strict";

const BackgroundMusic = (() => {
  const sampleRate = 44100, fadeSeconds = .65;
  const beat = 60 / BGM_SCORE.bpm;
  const loopFrames = Math.round(BGM_SCORE.bars * BGM_SCORE.beatsPerBar * beat * sampleRate);
  const loopLength = loopFrames / sampleRate;
  let context, volume, buffer, rendering, voice, fade, state = "idle", offset = 0, level = 0;

  // Music Studio v0.1.1 voice synthesis. Track mixer and score are used as supplied.
  function note(ac, output, track, event, when, noise) {
    let duration = event.duration * beat;
    let end = when + duration + .12;
    const loudness = event.velocity * track.volume * .18;
    const envelope = ac.createGain();
    envelope.connect(output);
    let source;
    if (track.instrument === "drums" && event.pitch !== 36) {
      source = ac.createBufferSource();
      source.buffer = noise;
      const filter = ac.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = event.pitch === 42 ? 6500 : 900;
      source.connect(filter).connect(envelope);
    } else {
      source = ac.createOscillator();
      source.type = track.instrument === "bass" || track.instrument === "synth" ? "triangle" : "sine";
      if (track.instrument === "drums") {
        source.frequency.setValueAtTime(125, when);
        source.frequency.exponentialRampToValueAtTime(45, when + .12);
      } else source.frequency.value = 440 * 2 ** ((event.pitch - 69) / 12);
      source.connect(envelope);
    }
    if (track.instrument === "drums") { duration = .12; end = when + .18; }
    const gain = envelope.gain;
    gain.setValueAtTime(.0001, when);
    gain.linearRampToValueAtTime(Math.max(.0001, loudness), when + .008);
    if (["marimba", "piano", "drums"].includes(track.instrument)) {
      gain.exponentialRampToValueAtTime(Math.max(.0001, loudness * .08), when + Math.max(.02, duration));
    } else gain.setValueAtTime(Math.max(.0001, loudness * .7), when + Math.max(.01, duration));
    gain.exponentialRampToValueAtTime(.0001, end);
    source.start(when);
    source.stop(end);
  }

  async function renderLoop() {
    const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineContext) return;
    const ac = new OfflineContext(2, loopFrames * 2, sampleRate);
    const noise = ac.createBuffer(1, Math.ceil(sampleRate * .18), sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const hasSolo = BGM_SCORE.tracks.some(track => track.solo);
    for (const track of BGM_SCORE.tracks) {
      if (track.mute || (hasSolo && !track.solo)) continue;
      const pan = ac.createStereoPanner();
      pan.pan.value = track.pan;
      pan.connect(ac.destination);
      for (const event of track.notes) {
        const when = event.start * beat;
        note(ac, pan, track, event, when, noise);
        note(ac, pan, track, event, when + loopLength, noise);
      }
    }
    const rendered = await ac.startRendering();
    const result = context.createBuffer(2, loopFrames, sampleRate);
    // The second pass includes the notes ringing out from the end of the loop.
    for (let channel = 0; channel < 2; channel++) {
      result.copyToChannel(rendered.getChannelData(channel).subarray(loopFrames), channel);
    }
    return result;
  }

  function prepare(audioContext) {
    if (!audioContext || (!window.OfflineAudioContext && !window.webkitOfflineAudioContext)) return;
    if (!context) {
      context = audioContext;
      volume = context.createGain();
      volume.gain.value = level;
      volume.connect(context.destination);
      context.addEventListener("statechange", start);
    }
    if (rendering || buffer) return;
    rendering = renderLoop().then(result => { buffer = result; start(); }).catch(error => {
      console.warn("Background music rendering:", error);
    });
  }

  function start() {
    if (voice || !buffer || state !== "playing" || context.state !== "running") return;
    const source = context.createBufferSource();
    const envelope = context.createGain();
    const startedAt = context.currentTime;
    source.buffer = buffer;
    source.loop = true;
    source.connect(envelope).connect(volume);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
      if (fade?.source === source) fade = null;
    };
    source.start(startedAt, offset);
    voice = { source, envelope, startedAt };
  }

  function halt(current) { current?.source.stop(); }
  function reset() {
    halt(voice);
    halt(fade);
    voice = fade = null;
    offset = 0;
    state = "idle";
  }

  function sync(next) {
    if (state === next) return;
    state = next;
    if (next === "playing") start();
    else if (voice) {
      const now = context.currentTime;
      if (next === "ended") {
        fade = voice;
        fade.envelope.gain.setValueAtTime(1, now);
        fade.envelope.gain.linearRampToValueAtTime(0, now + fadeSeconds);
        fade.source.stop(now + fadeSeconds);
      } else {
        offset = (offset + Math.max(0, now - voice.startedAt)) % loopLength;
        halt(voice);
      }
      voice = null;
    }
  }

  function applySettings() {
    level = Settings.mutes.master || Settings.mutes.music || (Settings.backgroundMute && document.hidden)
      ? 0 : Settings.master * Settings.music / 10000;
    if (volume) volume.gain.setTargetAtTime(level, context.currentTime, .01);
  }
  return { prepare, sync, reset, applySettings };
})();
