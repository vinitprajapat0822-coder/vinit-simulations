// This engine creates synthetic, source-mapped sonification. It does not play laboratory recordings, photon audio or literal molecular sound.
export class ScientificSonifier {
  constructor() {
    this.context = null;
    this.master = null;
    this.compressor = null;
    this.active = [];
    this.volume = 0.22;
    this.spatial = false;
  }

  async unlock() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Web Audio is unavailable in this browser.");
    if (!this.context) {
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.compressor = this.context.createDynamicsCompressor();
      this.compressor.threshold.value = -20;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 2.8;
      this.compressor.attack.value = 0.006;
      this.compressor.release.value = 0.18;
      this.master.gain.value = this.volume;
      this.master.connect(this.compressor);
      this.compressor.connect(this.context.destination);
    }
    if (this.context.state === "suspended") await this.context.resume();
    return this.context;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(0.6, Number(value) || 0));
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.035);
    }
  }

  setSpatial(value) {
    this.spatial = Boolean(value);
  }

  stop() {
    this.active.forEach(node => {
      try { if (typeof node.stop === "function") node.stop(); } catch (error) {}
      try { node.disconnect?.(); } catch (error) {}
    });
    this.active = [];
  }

  async playTone(options = {}) {
    const context = await this.unlock();
    this.stop();
    const frequency = Math.max(50, Math.min(1800, Number(options.frequency) || 330));
    const duration = Math.max(0.12, Math.min(2.5, Number(options.duration) || 0.9));
    const intensity = Math.max(0.04, Math.min(1, Number(options.intensity) || 0.65));
    const pan = Math.max(-1, Math.min(1, Number(options.pan) || 0));
    const now = context.currentTime;
    const eventGain = context.createGain();
    const lowPass = context.createBiquadFilter();
    const highPass = context.createBiquadFilter();
    const panner = context.createPanner();
    panner.panningModel = this.spatial ? "HRTF" : "equalpower";
    panner.distanceModel = "inverse";
    panner.refDistance = 1;
    panner.maxDistance = 8;
    panner.rolloffFactor = 0.25;
    panner.positionX.setValueAtTime(pan * 2.2, now);
    panner.positionY.setValueAtTime(0, now);
    panner.positionZ.setValueAtTime(-1.2, now);
    lowPass.type = "lowpass";
    lowPass.frequency.setValueAtTime(Math.min(7000, frequency * 8), now);
    lowPass.Q.setValueAtTime(0.68, now);
    highPass.type = "highpass";
    highPass.frequency.setValueAtTime(42, now);
    highPass.Q.setValueAtTime(0.55, now);
    eventGain.gain.setValueAtTime(0.0001, now);
    eventGain.gain.exponentialRampToValueAtTime(0.56 * intensity, now + 0.045);
    eventGain.gain.exponentialRampToValueAtTime(0.36 * intensity, now + Math.min(0.24, duration * 0.3));
    eventGain.gain.setTargetAtTime(0.0001, now + Math.max(0.08, duration - 0.16), 0.08);
    highPass.connect(lowPass);
    lowPass.connect(eventGain);
    eventGain.connect(panner);
    panner.connect(this.master);
    const partials = [
      { ratio: 1, gain: 0.76, type: "sine", detune: 0 },
      { ratio: 2, gain: 0.16, type: "triangle", detune: 1.4 },
      { ratio: 3, gain: 0.055, type: "sine", detune: -1.8 },
      { ratio: 4.01, gain: 0.024, type: "triangle", detune: 2.2 },
      { ratio: 5.02, gain: 0.012, type: "sine", detune: -2.5 }
    ];
    const nodes = [eventGain, lowPass, highPass, panner];
    partials.forEach(partial => {
      const oscillator = context.createOscillator();
      const partialGain = context.createGain();
      oscillator.type = partial.type;
      oscillator.frequency.setValueAtTime(frequency * partial.ratio, now);
      oscillator.detune.setValueAtTime(partial.detune, now);
      partialGain.gain.setValueAtTime(partial.gain, now);
      oscillator.connect(partialGain);
      partialGain.connect(highPass);
      oscillator.start(now);
      oscillator.stop(now + duration);
      nodes.push(oscillator, partialGain);
    });
    this.active = nodes;
    return { frequency, duration, spatial: this.spatial };
  }

  close() {
    this.stop();
    if (this.context && this.context.state !== "closed") {
      this.context.close().catch(() => {});
    }
    this.context = null;
    this.master = null;
    this.compressor = null;
  }
}

export function mapWavenumberToAudiblePitch(wavenumberCm) {
  const value = Math.max(0, Number(wavenumberCm) || 0);
  return Math.max(85, Math.min(880, 95 * Math.pow(2, (value - 400) / 2200)));
}

export function mapWavelengthToAudiblePitch(wavelengthNm, minNm, maxNm) {
  const lo = Number(minNm), hi = Number(maxNm), wavelength = Number(wavelengthNm);
  if (!Number.isFinite(wavelength) || !Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return 330;
  const position = Math.max(0, Math.min(1, (hi - wavelength) / (hi - lo)));
  return 220 * Math.pow(2, position * 2);
}
