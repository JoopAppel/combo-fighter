/**
 * Pure Web Audio API engine for Combo Fighter v4:
 * 1) Fast 80s Hair Metal Guitar Theme (~165 BPM):
 *    - Overdriven dual-oscillator electric power chords (E5-G5-A5-C5-D5) with palm-muted 16th chugs
 *    - Screaming Marshall-EQ lead guitar shred riff with vibrato
 *    - Galloping rock bassline + arena kick, huge 80s gated snare & crash/hi-hat
 * 2) Dynamic martial arts SFX scaled by Intensity (0..1) and Attacker Weight (massKg).
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = false; // Silent splash screen by default!
    this.musicPlaying = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.noiseBuffer = null;
    this.distortionCurve = null;
    this.guitarBus = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
      this.buildGuitarAmpBus();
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

  /**
   * Builds a classic 80s Hair Metal Marshall-style high-gain guitar amp bus:
   * WaveShaper overdrive -> cabinet bandpass/mid-boost -> master gain.
   */
  buildGuitarAmpBus() {
    const ctx = this.ctx;
    const samples = 1024;
    const curve = new Float32Array(samples);
    const drive = 42;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + drive) * x * 20 * (Math.PI / 180)) / (Math.PI + drive * Math.abs(x));
    }
    this.distortionCurve = curve;

    const shaper = ctx.createWaveShaper();
    shaper.curve = curve;
    shaper.oversample = '2x';

    // Classic 80s hair-metal guitar cabinet EQ (tight low cut, screaming 2.2kHz presence, warm rolloff)
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 115;

    const midPeak = ctx.createBiquadFilter();
    midPeak.type = 'peaking';
    midPeak.frequency.value = 2250;
    midPeak.Q.value = 1.6;
    midPeak.gain.value = 5.5;

    const cabLowpass = ctx.createBiquadFilter();
    cabLowpass.type = 'lowpass';
    cabLowpass.frequency.value = 4600;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.20;

    shaper.connect(highpass);
    highpass.connect(midPeak);
    midPeak.connect(cabLowpass);
    cabLowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.guitarBus = shaper;
  }

  midiToFreq(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  // =========================================================================
  // FAST 80s HAIR METAL GUITAR ANTHEM (~166 BPM, 16th-note = 90ms)
  // =========================================================================
  startTitleMusic() {
    if (!this.musicEnabled) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (this.musicPlaying) return true;

    this.musicPlaying = true;
    this.musicStep = 0;

    // 64-step 80s Hair Metal progression in E minor (E5 -> C5 -> D5 -> G5/A5/B5)
    // Rhythm power chord roots (MIDI notes; negative = palm-muted fast chug!)
    const rhythm = [
      40, -40, -40, 40, -40, 40, -40, -40,   43, -43, 45, -45, 43, -43, 40, -40,
      48, -48, -48, 48, -48, 48, -48, -48,   50, -50, -50, 50, -50, 50, 47, 45,
      40, -40, -40, 40, -40, 40, -40, -40,   43, -43, 45, 45, 47, -47, 45, 43,
      48, -48, 48, -48, 50, -50, 50, -50,    52, 0, 50, 47, 45, 43, 42, 47
    ];

    // Fast 80s Hair Metal Lead Guitar Shred Melody (E minor pentatonic + Van Halen/Dokken runs!)
    const lead = [
      76, 0, 79, 81, 83, 0, 81, 79,   76, 79, 81, 79, 76, 74, 76, 0,
      79, 0, 81, 83, 86, 0, 84, 83,   81, 79, 76, 79, 81, 0, 79, 0,
      88, 0, 86, 84, 83, 0, 81, 79,   83, 81, 79, 76, 79, 81, 83, 0,
      84, 83, 81, 79, 86, 84, 83, 81, 88, 86, 84, 83, 81, 79, 76, 0
    ];

    const stepMs = 90; // ~166 BPM driving 80s hair metal energy!

    const tick = () => {
      if (!this.musicPlaying || !this.ctx || !this.musicEnabled) return;
      if (this.ctx.state === 'suspended') return;

      const now = this.ctx.currentTime + 0.01;
      const i = this.musicStep % 64;

      // 1. Overdriven Rhythm Electric Guitar Power Chords & Palm Mutes
      const rNote = rhythm[i];
      if (rNote !== 0) {
        const isPalmMute = rNote < 0;
        const rootMidi = Math.abs(rNote);
        this.playPowerChord(rootMidi, now, isPalmMute ? 0.068 : 0.165, isPalmMute ? 0.22 : 0.34, isPalmMute);
      }

      // 2. Screaming Lead Shred Guitar (enters cleanly on every bar)
      const lNote = lead[i];
      if (lNote > 0) {
        const isSustain = lead[(i + 1) % 64] === 0;
        this.playLeadGuitar(lNote, now, isSustain ? 0.24 : 0.095, 0.24);
      }

      // 3. Galloping Rock Electric Bass
      const bassMidi = rNote !== 0 ? Math.abs(rNote) - 12 : 28;
      if (i % 2 === 0 || i % 8 === 3) {
        this.playRockBass(bassMidi, now, 0.11, 0.16);
      }

      // 4. Big 80s Arena Rock Drums (double kick, huge gated snare on 4 & 12, crisp hats/crash)
      if (i % 8 === 0 || i % 8 === 3 || i % 16 === 10 || i % 16 === 14) {
        this.playArenaKick(now, 0.20);
      }
      if (i % 8 === 4) {
        this.playGatedSnare(now, 0.14);
      }
      if (i % 16 === 0) {
        this.playCrashCymbal(now, 0.07);
      } else if (i % 2 === 0) {
        this.playRetroHat(now, 0.032);
      }

      this.musicStep++;
    };

    tick();
    this.musicTimer = setInterval(tick, stepMs);
    return ctx.state === 'running';
  }

  stopTitleMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playPowerChord(rootMidi, startTime, duration, volume, palmMute = false) {
    if (!this.guitarBus) return;
    const ctx = this.ctx;
    // Root + Perfect 5th (+7 semitones) + Octave (+12) for thick hair-metal wall of guitar!
    const intervals = palmMute ? [0, 7] : [0, 7, 12];
    const chordGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(palmMute ? 820 : 3800, startTime);
    filter.frequency.exponentialRampToValueAtTime(palmMute ? 320 : 1800, startTime + duration);

    chordGain.gain.setValueAtTime(0.0001, startTime);
    chordGain.gain.linearRampToValueAtTime(volume, startTime + 0.006);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    filter.connect(chordGain);
    chordGain.connect(this.guitarBus);

    intervals.forEach((semi, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      // Slight chorus detune between strings for authentic 80s stereo rack-guitar sheen
      osc.frequency.setValueAtTime(this.midiToFreq(rootMidi + semi) * (1 + (idx - 1) * 0.0028), startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    });
  }

  playLeadGuitar(midiNote, startTime, duration, volume) {
    if (!this.guitarBus) return;
    const ctx = this.ctx;
    const baseFreq = this.midiToFreq(midiNote);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, startTime);

    // Classic 80s rock vibrato on held notes
    if (duration > 0.14) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 6.2;
      lfoGain.gain.value = baseFreq * 0.014;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(startTime + 0.04);
      lfo.stop(startTime + duration + 0.02);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.guitarBus);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  playRockBass(midiNote, startTime, duration, volume) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.midiToFreq(midiNote), startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, startTime);
    filter.frequency.exponentialRampToValueAtTime(160, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  playArenaKick(startTime, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, startTime);
    osc.frequency.exponentialRampToValueAtTime(44, startTime + 0.075);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.10);
  }

  playGatedSnare(startTime, vol) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    // Snare body tone
    const tone = ctx.createOscillator();
    const tGain = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(210, startTime);
    tone.frequency.exponentialRampToValueAtTime(115, startTime + 0.07);
    tGain.gain.setValueAtTime(vol * 0.75, startTime);
    tGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);
    tone.connect(tGain);
    tGain.connect(ctx.destination);
    tone.start(startTime);
    tone.stop(startTime + 0.09);

    // Classic 80s big gated-reverb snare crack (holds loud briefly, then cuts hard!)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 1850;
    filt.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.setValueAtTime(vol * 0.72, startTime + 0.10);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.15);
  }

  playCrashCymbal(startTime, vol) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 4600;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.42);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.44);
  }

  playRetroHat(startTime, vol) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 6800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.032);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.04);
  }

  playEnterDojoChime() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp 80s rock power-chord finish sting!
    this.playPowerChord(52, now, 0.34, 0.28, false);
    this.playCrashCymbal(now, 0.08);
  }

  // =========================================================================
  // COMBAT SOUND EFFECTS (Intensity + Weight-Class Dynamic Scaling)
  // =========================================================================
  playWhoosh(isKick = false, intensity = 0.7, massKg = 77) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const weightFactor = 77 / Math.max(50, massKg);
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

  playImpact(kind = 'punch_head', intensity = 0.7, attackerMassKg = 77) {
    if (!this.sfxEnabled || kind === 'evade') return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const massFactor = Math.min(1.4, Math.max(0.7, attackerMassKg / 77));
    const power = Math.min(1.35, (0.35 + intensity * 0.85) * Math.sqrt(massFactor));

    if (kind === 'block') {
      this.impactThump(now, 115 / Math.sqrt(massFactor), 42, 0.10, 0.24 * power);
      this.impactSlap(now, 750, 0.06, 0.16 * power, 'lowpass');
      return;
    }
    if (kind === 'punch_body' || kind === 'knee') {
      this.impactThump(now, 95 / Math.sqrt(massFactor), 30, 0.22, 0.52 * power);
      this.impactSlap(now, 520, 0.09, 0.25 * power, 'bandpass');
      return;
    }
    if (kind === 'kick_low' || kind === 'kick_body') {
      this.impactThump(now, 128 / Math.sqrt(massFactor), 36, 0.20, 0.48 * power);
      this.impactSlap(now, 1650, 0.085, 0.42 * power, 'bandpass');
      return;
    }
    if (kind === 'kick_high') {
      this.impactThump(now, 150 / Math.sqrt(massFactor), 42, 0.18, 0.44 * power);
      this.impactSlap(now, 2400, 0.10, 0.48 * power, 'bandpass');
      return;
    }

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
