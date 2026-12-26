/**
 * Lightweight Web Audio API sound engine for Ice Circuit.
 * Synthesizes engine hum, icy drift/sliding hiss, and collision thuds.
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.slideGain = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Continuous engine hum (lowpass-filtered triangle wave)
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "triangle";
    this.engineOsc.frequency.value = 65;

    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();

    // Continuous ice sliding / drift hiss (bandpass-filtered white noise)
    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const slideFilter = this.ctx.createBiquadFilter();
    slideFilter.type = "bandpass";
    slideFilter.frequency.value = 1400;
    slideFilter.Q.value = 1.4;

    this.slideGain = this.ctx.createGain();
    this.slideGain.gain.value = 0;

    noiseSrc.connect(slideFilter);
    slideFilter.connect(this.slideGain);
    this.slideGain.connect(this.ctx.destination);
    noiseSrc.start();
  }

  update(speed, isDrifting, isPlaying) {
    if (!this.ctx || !this.engineGain || !this.slideGain) return;
    const now = this.ctx.currentTime;

    if (!isPlaying || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.slideGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const speedRatio = Math.min(1, speed / CONFIG.PLAYER.MAX_SPEED);
    const targetFreq = 62 + speedRatio * 140;
    const targetEngineVol = 0.035 + speedRatio * 0.065;
    const targetSlideVol = isDrifting ? Math.min(0.08, 0.025 + speedRatio * 0.055) : 0;

    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(targetEngineVol, now, 0.08);
    this.slideGain.gain.setTargetAtTime(targetSlideVol, now, 0.07);
  }

  playCollision(intensity = 1) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    const vol = Math.min(0.22, 0.1 * intensity);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}
