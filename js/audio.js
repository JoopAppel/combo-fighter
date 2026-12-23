/**
 * Pure Web Audio API engine for Combo Fighter:
 * 1) 80s Arcade / Dojo MIDI Synth title jingle (square lead + pulse bass + arpeggio + retro drums)
 * 2) Dynamic martial arts SFX (whoosh, glove snap, heavy liver/body thud, low kick crack, guard block, bell)
 *    scaled by Intensity (0..1) and Attacker Weight (massKg).
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicPlaying = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  buildNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 1.2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  midiToFreq(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  // =========================================================================
  // 80s ARCADE / DOJO MIDI SYNTH TITLE JINGLE (128 BPM)
  // =========================================================================
  startTitleMusic() {
    const ctx = this.ensureContext();
    if (!ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;

    // 32-step heroic 80s karate/boxing training montage melody (D minor / F major vibe)
    // MIDI note numbers (0 = rest)
    const lead = [
      74, 0, 77, 0, 81, 0, 79, 77,
      74, 0, 72, 74, 77, 0, 0, 0,
      79, 0, 81, 0, 84, 0, 81, 79,
      77, 76, 74, 0, 72, 74, 0, 0
    ];
    const bass = [
      50, 50, 62, 50, 50, 50, 62, 50,
      46, 46, 58, 46, 48, 48, 60, 48,
      43, 43, 55, 43, 45, 45, 57, 45,
      46, 46, 48, 48, 50, 50, 50, 0
    ];
    const arp = [
      62, 65, 69, 65, 62, 65, 69, 74,
      58, 62, 65, 62, 60, 64, 67, 72,
      55, 58, 62, 58, 57, 61, 64, 69,
      58, 62, 60, 64, 62, 65, 69, 74
    ];

    const stepMs = 120; // crisp ~125 BPM 16th-note pulse
    const tick = () => {
      if (!this.musicPlaying || !this.ctx) return;
      const now = this.ctx.currentTime + 0.01;
      const i = this.musicStep % 32;

      // Retro 80s square lead
      if (lead[i] > 0) {
        this.playSynthNote(this.midiToFreq(lead[i]), 'square', now, 0.16, 0.085, 2400);
      }
      // Punchy sawtooth synth bass
      if (bass[i] > 0) {
        this.playSynthNote(this.midiToFreq(bass[i]), 'sawtooth', now, 0.11, 0.095, 720);
      }
      // Shimmering triangle arpeggio
      if (arp[i] > 0) {
        this.playSynthNote(this.midiToFreq(arp[i]), 'triangle', now, 0.09, 0.045, 3200);
      }
      // 80s drum machine: kick on 0, 4, 8, 12... snare on 4, 12, 20, 28
      if (i % 4 === 0) {
        this.playRetroKick(now, 0.11);
      }
      if (i % 8 === 4) {
        this.playRetroSnare(now, 0.075);
      } else if (i % 2 === 1) {
        this.playRetroHat(now, 0.025);
      }

      this.musicStep++;
    };

    tick();
    this.musicTimer = setInterval(tick, stepMs);
  }

  stopTitleMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playSynthNote(freq, type, startTime, duration, volume, filterFreq) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, filterFreq * 0.35), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  playRetroKick(startTime, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.09);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.12);
  }

  playRetroSnare(startTime, vol) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 1100;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.12);
  }

  playRetroHat(startTime, vol) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 6500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.035);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.04);
  }

  playEnterDojoChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp 80s arcade start arpeggio + subtle boxing bell
    [62, 69, 74, 81].forEach((n, idx) => {
      this.playSynthNote(this.midiToFreq(n), 'square', now + idx * 0.055, 0.18, 0.08, 3000);
    });
  }

  // =========================================================================
  // COMBAT SOUND EFFECTS (Intensity + Weight-Class Dynamic Scaling)
  // =========================================================================
  playWhoosh(isKick = false, intensity = 0.7, massKg = 77) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const weightFactor = 77 / Math.max(50, massKg); // lighter = higher pitch
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = isKick ? 2.4 : 3.2;
    const baseFreq = (isKick ? 320 : 520) * weightFactor;
    filter.frequency.setValueAtTime(baseFreq * 0.6, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + (isKick ? 0.11 : 0.075));
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, now + (isKick ? 0.20 : 0.14));

    const gain = ctx.createGain();
    const vol = (0.08 + intensity * 0.14) * (isKick ? 1.25 : 0.9);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isKick ? 0.21 : 0.15));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.24);
  }

  /**
   * Plays a tailored impact sound:
   * kind: 'punch_head' | 'punch_body' | 'kick_low' | 'kick_body' | 'kick_high' | 'knee' | 'block' | 'evade'
   */
  playImpact(kind = 'punch_head', intensity = 0.7, attackerMassKg = 77) {
    if (!this.sfxEnabled || kind === 'evade') return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const massFactor = Math.min(1.4, Math.max(0.7, attackerMassKg / 77));
    const power = Math.min(1.35, (0.35 + intensity * 0.85) * Math.sqrt(massFactor));

    if (kind === 'block') {
      // Muffled leather-on-leather thud
      this.impactThump(now, 115 / Math.sqrt(massFactor), 42, 0.10, 0.24 * power);
      this.impactSlap(now, 750, 0.06, 0.16 * power, 'lowpass');
      return;
    }

    if (kind === 'punch_body' || kind === 'knee') {
      // Deep, heavy hollow liver/rib thud
      this.impactThump(now, 95 / Math.sqrt(massFactor), 30, 0.22, 0.52 * power);
      this.impactSlap(now, 520, 0.09, 0.25 * power, 'bandpass');
      return;
    }

    if (kind === 'kick_low' || kind === 'kick_body') {
      // Sharp meaty shin slap + deep resonant leg/rib thump
      this.impactThump(now, 128 / Math.sqrt(massFactor), 36, 0.20, 0.48 * power);
      this.impactSlap(now, 1650, 0.085, 0.42 * power, 'bandpass');
      return;
    }

    if (kind === 'kick_high') {
      // Explosive whip-crack head kick
      this.impactThump(now, 150 / Math.sqrt(massFactor), 42, 0.18, 0.44 * power);
      this.impactSlap(now, 2400, 0.10, 0.48 * power, 'bandpass');
      return;
    }

    // Default: crisp glove-on-head punch snap
    this.impactThump(now, 138 / Math.sqrt(massFactor), 44, 0.14, 0.36 * power);
    this.impactSlap(now, 1400, 0.065, 0.30 * power, 'bandpass');
  }

  impactThump(now, fStart, fEnd, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);

    gain.gain.setValueAtTime(Math.min(0.85, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  impactSlap(now, centerFreq, dur, vol, filterType) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(centerFreq, now);
    if (filterType === 'bandpass') filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.75, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playBellTick(isGo = false) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isGo ? 1180 : 680, now);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.25 : 0.08));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }
}
