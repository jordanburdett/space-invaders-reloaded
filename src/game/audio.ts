// AudioEngine — Web Audio synthesis, no external audio files.
// Stored via useState(() => new AudioEngine()) in GameCanvas.
// AudioContext is created lazily on first user interaction.

export class AudioEngine {
  muted = false
  private _ctx: AudioContext | null = null

  // Lazy AudioContext init — must be called after a user gesture.
  private getCtx(): AudioContext | null {
    if (this.muted) return null
    if (!this._ctx) {
      try {
        this._ctx = new AudioContext()
      } catch {
        return null
      }
    }
    // Resume if suspended (browser autoplay policy)
    if (this._ctx.state === 'suspended') {
      void this._ctx.resume()
    }
    return this._ctx
  }

  toggleMute(): void {
    this.muted = !this.muted
  }

  // Player shoot: 80ms, 800Hz square wave with fast decay
  playShoot(): void {
    const ctx = this.getCtx()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'square'
    osc.frequency.setValueAtTime(800, ctx.currentTime)
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.08)
  }

  // Alien death: 150ms noise burst
  playAlienDeath(): void {
    const ctx = this.getCtx()
    if (!ctx) return
    const bufSize = Math.floor(ctx.sampleRate * 0.15)
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.3
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const gain = ctx.createGain()
    src.connect(gain)
    gain.connect(ctx.destination)
    gain.gain.setValueAtTime(0.25, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
    src.start(ctx.currentTime)
    src.stop(ctx.currentTime + 0.15)
  }

  // Player death: 500ms descending sine (880→220Hz)
  playPlayerDeath(): void {
    const ctx = this.getCtx()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.5)
    gain.gain.setValueAtTime(0.3, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.5)
  }

  // UFO hit: 200ms rising-then-falling tone (200→600→200Hz)
  playUfoHit(): void {
    const ctx = this.getCtx()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'square'
    osc.frequency.setValueAtTime(200, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.1)
    osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.2)
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.2)
  }

  // Wave clear: 3-note ascending chime (C5→E5→G5, 80ms each)
  playWaveClear(): void {
    const ctx = this.getCtx()
    if (!ctx) return
    // C5=523.25, E5=659.25, G5=784.0
    const freqs = [523.25, 659.25, 784.0]
    freqs.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.1
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.25, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08)
      osc.start(t)
      osc.stop(t + 0.08)
    })
  }

  // Alien step: 100ms low thump at 100Hz (iconic march beat)
  playAlienStep(): void {
    const ctx = this.getCtx()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'square'
    osc.frequency.setValueAtTime(100, ctx.currentTime)
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.1)
  }
}
