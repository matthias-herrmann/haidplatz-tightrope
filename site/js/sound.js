// All sounds are made in code: wind, rope creaks, bells, pigeon. Nothing is recorded.
export class Sound {
  constructor() { this.muted = false }
  start() {
    if (this.c) { this.c.resume(); return } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(), m = this.m = c.createGain(); m.gain.value = this.muted ? 0 : .9; const lim = c.createDynamicsCompressor(); m.connect(lim).connect(c.destination)
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = g; s.connect(b).connect(a).connect(m); s.start(); return { b, a } }
    this.low = loop('bandpass', 320, .7, .10); this.high = loop('bandpass', 1500, 1.6, .012); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .13; lg.gain.value = 120; l.connect(lg).connect(this.low.b.frequency); l.start(); this.heartT = 0
  }
  mute(v) { this.muted = v; if (this.c) this.m.gain.setTargetAtTime(v ? 0 : .9, this.c.currentTime, .05) }
  env(node, g, a, d) { const t = this.c.currentTime, e = this.c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d); node.connect(e).connect(this.m); node.start(t); node.stop(t + a + d + .05) }
  tone(f, g, a, d, type = 'sine', to) { if (!this.c) return; const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, this.c.currentTime); if (to) o.frequency.exponentialRampToValueAtTime(to, this.c.currentTime + a + d); this.env(o, g, a, d) }
  hiss(f, q, g, a, d, type = 'bandpass') { if (!this.c) return; const s = this.c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .9 + Math.random() * .2; const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); const w = { connect: x => b.connect(x), start: t => s.start(t, Math.random() * 2), stop: t => s.stop(t) }; this.env(w, g, a, d) }
  // snowstorm: the howl moves to the side you are tipping to
  storm(k, lean) { if (!this.c) return; const t = this.c.currentTime; if (!this.howl) { if (k < .01) return; const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain(), p = this.c.createStereoPanner ? this.c.createStereoPanner() : null; s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 2.4; g.gain.value = 0; s.connect(b).connect(g); if (p) g.connect(p).connect(this.m); else g.connect(this.m); s.start(); this.howl = { b, g, p } } const h = this.howl; h.g.gain.setTargetAtTime(k * (.16 + Math.abs(lean) * .55), t, .08); h.b.frequency.setTargetAtTime(520 + Math.abs(lean) * 1100, t, .08); h.p?.pan.setTargetAtTime(Math.max(-1, Math.min(1, lean * 2.4)), t, .06) }
  bonk() { this.tone(330, .30, .003, .10, 'triangle', 170); this.tone(720, .10, .002, .05, 'square', 420) }
  step(ice) { this.tone(150 + Math.random() * 40, .10, .01, .16, 'triangle', 95); this.hiss(ice ? 3800 : 700, 3, ice ? .07 : .05, .005, .09); if (Math.random() < .5) this.tone(420 + Math.random() * 90, .012, .03, .22, 'sawtooth', 330) }
  gust() { this.hiss(620, .8, .34, 1.1, 2.4); this.hiss(1900, 3, .05, 1.3, 1.8) }
  tension(k, w) { if (!this.c) return; const t = this.c.currentTime; this.low.a.gain.setTargetAtTime(.10 + w * .10, t, .2); this.high.a.gain.setTargetAtTime(.012 + w * .03 + k * .012, t, .2); if (k > .12 && t > this.heartT) { this.heartT = t + .95 - k * .45; this.tone(58, .32 * k + .08, .01, .13, 'sine', 42); setTimeout(() => this.tone(52, .22 * k + .05, .01, .12, 'sine', 40), 150) } }
  slip() { this.hiss(500, .7, .4, .05, 1.0); this.tone(300, .10, .01, .5, 'sawtooth', 70) }
  coo() { [0, 260, 620].forEach((t, i) => setTimeout(() => this.tone([310, 350, 330][i], .07, .06, .26, 'sine', [350, 320, 280][i]), t)) }
  flap() { for (let i = 0; i < 7; i++) setTimeout(() => this.hiss(900, 1, .10, .01, .06), i * 75) }
  bell(f = 196, g = .2) { [[.5, .5, 5], [1, 1, 4], [1.19, .6, 3], [1.5, .35, 2.4], [2, .5, 2], [2.66, .2, 1.1]].forEach(([r, a, d]) => this.tone(f * r, g * a * .5, .006, d)) }
  win() { this.bell(); setTimeout(() => this.bell(247, .17), 850); setTimeout(() => this.bell(294, .17), 1700) }
  star(n = 1) { const f = 660 * [1, 1.125, 1.26, 1.5, 1.68][Math.min(4, n - 1)]; this.tone(f, .09, .004, .35, 'triangle'); setTimeout(() => this.tone(f * 1.5, .08, .004, .5, 'triangle'), 70) }
  snap() { this.hiss(2600, 2, .22, .002, .07); this.tone(240, .22, .002, .14, 'sawtooth', 70) }
  whoosh() { this.hiss(1400, 2, .09, .25, .5) }
  splat() { this.hiss(900, .8, .38, .003, .16); this.tone(130, .22, .003, .12, 'triangle', 70) }
  clank() { this.tone(610, .13, .002, .4, 'square', 590); this.tone(1470, .07, .002, .5, 'triangle'); this.thud() }
  jerk() { this.tone(95, .5, .004, .4, 'triangle', 46); this.tone(900, .05, .004, .5, 'square', 860); this.hiss(700, 1, .2, .004, .2) }
  pull() { this.tone(210 + Math.random() * 60, .05, .05, .22, 'sawtooth', 150); this.hiss(500, 2, .06, .03, .2) }
  pop() { this.hiss(420, .6, .6, .02, .5, 'lowpass'); this.tone(80, .5, .01, .3, 'triangle', 50); setTimeout(() => this.hiss(900, .8, .16, .1, .9), 120) }
  beep(k = 1) { this.tone(880 * k, .10, .004, .12, 'square'); setTimeout(() => this.tone(880 * k, .10, .004, .12, 'square'), 170) }
  saw(d) { this.hiss(d ? 2500 : 1500, 2.6, d ? .16 : .10, .07, d ? .34 : .28); this.hiss(d ? 900 : 700, 4, .09, .05, .30); this.tone(d ? 250 : 190, .030, .06, .30, 'sawtooth', d ? 330 : 150) }
  laugh() { [0, 150, 300, 440].forEach((t, i) => setTimeout(() => this.tone(235 - i * 14, .06, .012, .10, 'sawtooth', 185 - i * 12), t)) }
  ouch() { this.tone(420, .10, .012, .30, 'sawtooth', 190) }
  crack() { this.tone(150, .5, .002, .35, 'square', 42); this.hiss(3200, 1, .5, .002, .25); setTimeout(() => this.hiss(900, .7, .4, .1, 1.1), 90) }
  updraft() { this.hiss(380, 1.1, .42, .35, 1.1); this.hiss(900, 2, .20, .55, .9); this.tone(150, .05, .3, .8, 'sine', 420) }
  boom() { const d = 60 + Math.random() * 160; setTimeout(() => { this.tone(75, .30, .004, .5, 'sine', 34); this.hiss(500, .5, .22, .004, .6, 'lowpass'); for (let i = 0; i < 6; i++) setTimeout(() => this.hiss(3500 + Math.random() * 2000, 4, .05, .002, .05), 300 + Math.random() * 700) }, d) }
  cheer(g = 1) { [[700, .10], [1100, .09], [1700, .05]].forEach(([f, a]) => this.hiss(f, 1.4, a * g, .35, 2.6)); for (let i = 0; i < 5; i++) setTimeout(() => this.tone(480 + Math.random() * 380, .022 * g, .08, .4, 'sawtooth', 640 + Math.random() * 300), Math.random() * 1300) }
  thud() { this.tone(110, .35, .004, .3, 'triangle', 60) }
  tap() { this.tone(520, .05, .004, .09, 'triangle', 380) }
}
