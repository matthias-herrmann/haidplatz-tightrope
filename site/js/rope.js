// Tightrope from the tower of the Goldenes Kreuz (30 m) down to the Neue Waag. You only balance; the feet walk by themselves.
import { T, part } from './city.js'
import { walker, sawman, chute, pigeon, merge, crowd, Sparks } from './actor.js'

export const A = new T.Vector3(-22.0, 30.62, -21.75), B = new T.Vector3(30.75, 20.75, -17.5), LEN = A.distanceTo(B)
// saws = visits of the man with the saw, need = snowballs to chase him off, saw = share of the rope he cuts per second
// pull = how hard gravity tips you, wind = strength of gusts, twitch = small random jolts of each step, n = number of surprises on the way
export const LEVELS = {
  calm: { name: 'Calm', pull: 1.0, wind: .42, twitch: .040, n: 7, bag: 'wfslbc', saws: 2, need: 2, saw: 1 / 24 }, windy: { name: 'Windy', pull: 1.6, wind: .70, twitch: .060, n: 8, bag: 'wfslbciw', saws: 3, need: 2, saw: 1 / 18 }, storm: { name: 'Storm', pull: 2.3, wind: 1.0, twitch: .085, n: 11, bag: 'wfslbciwfs', saws: 3, need: 3, saw: 1 / 15 }
}
export const PUSH = 3.4, LIMIT = .56, SPEED = 1.12, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
const UP = new T.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), SNOW = [.95, .97, 1], GOLD = [1, .78, .30], PACKS = 3, LATE = 10.5, BEST = 16, RING = 2.0, RISK = .885   // RISK: from here on the rope tears; LATE/BEST: metres above ground where opening pays most; RING: radius of the target
const PEOPLE = [[-10, 2, 0], [-9, 2.5, .2], [-8.1, 1.9, -.2], [-11.2, 2.6, .3], [5, -9, 1.2], [5.6, -8.2, 1.0], [5.1, -7.3, .9], [13, 5, .2], [14, 5.6, 0], [15.1, 5.1, -.3], [12.1, 5.9, .4], [16, 6.1, -.2], [24, -9.5, 1.1], [24.5, -8.5, 1.3], [-15.5, -9, -1.0], [-16.2, -8.1, -.8], [18.5, 2.5, 0], [19.4, 2.1, -.3], [1.2, 3.8, .1], [2.2, 4.1, -.2]]
const CORNER = [-22.67, 22.4, -21.60]

export class Rope {
  constructor(world, sound, on) {
    Object.assign(this, { world, sound, on, air: [], sab: { on: false } }); const d = B.clone().sub(A); this.dir = d.clone().normalize(); this.flat = V(d.x, 0, d.z).normalize(); this.right = V(-this.flat.z, 0, this.flat.x); this.yaw = Math.atan2(-this.flat.x, -this.flat.z)
    this.group = new T.Group(); world.scene.add(this.group); this.build(); this.reset('calm')
  }
  build() {
    const g = this.group, wood = '#6b4a2e', N = 96                       // rope: a tube that is bent around the walker every frame
    this.tube = part(new T.CylinderGeometry(1, 1, 1, 7, N, true), '#c9a878'); this.tube.frustumCulled = false; this.tubeN = N; g.add(this.tube)
    { const t = this.tube.geometry.attributes, c = t._tint, p = t.position; for (let i = 0; i < p.count; i++) { const tw = Math.sin(p.getY(i) * 900 + Math.atan2(p.getX(i), p.getZ(i)) * 2); for (let k = 0; k < 3; k++) c.setComponent(i, k, c.getComponent(i, k) * (.86 + .14 * tw)) } }
    this.line = part(new T.CylinderGeometry(.011, .011, 1, 5, 1, true), '#30343a'); g.add(this.line); const la = A.clone().add(new T.Vector3(0, 3.5, 0)), lb = B.clone().add(new T.Vector3(0, 3.3, 0)); this.la = la; this.lb = lb; this.line.position.copy(la).lerp(lb, .5); this.line.scale.y = la.distanceTo(lb); this.line.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), lb.clone().sub(la).normalize())
    for (const [P, s] of [[A, -1], [B, 1]]) {                               // wooden platforms with railing posts and braces
      const h = new T.Group(); h.position.copy(P).addScaledVector(this.flat, s * .85); h.rotation.y = this.yaw; g.add(h); const box = (x, y, z, w, hh, d, c = wood) => { const m = part(new T.BoxGeometry(w, hh, d), c); m.position.set(x, y, z); h.add(m); return m }
      for (let i = 0; i < 9; i++) box(-.88 + i * .22, -.07, 0, .205, .05, 1.75, ['#7a5535', '#6b4a2e', '#80603f'][i % 3]); for (const x of [-.8, .8]) { box(x, -.17, 0, .12, .16, 1.75, '#57391f'); box(x, 1.75, s * -.72, .09, 3.75, .09, '#57391f'); const br = box(x, -.62, s * .35, .09, 1.35, .09, '#57391f'); br.rotation.x = s * .75 } box(0, 3.55, s * -.72, 1.75, .1, .1, '#57391f')
      const lamp = part(new T.SphereGeometry(.09, 10, 8), '#ffb45e', { glow: 3.4 }); lamp.position.set(.62, 3.3, s * -.72); h.add(lamp); const cloth = part(new T.PlaneGeometry(1.5, .62, 6, 1), s > 0 ? '#b3261e' : '#d8d2c4'); cloth.material = cloth.material.clone(); cloth.material.uniforms = this.tube.material.uniforms; cloth.material.side = T.DoubleSide; cloth.position.set(0, 3.16, s * -.72); h.add(cloth)
    }
    this.pole = new T.Group(); g.add(this.pole); const p = part(new T.CylinderGeometry(.017, .017, 5.6, 9, 1), '#a9814f'); p.rotation.z = Math.PI / 2; this.pole.add(p)
    for (const s of [-1, 1]) {                                               // mittens and sleeves
      const hand = new T.Group(); hand.position.x = s * .19; this.pole.add(hand); const palm = part(new T.SphereGeometry(.052, 14, 10), '#7d2018', { smooth: true }); palm.scale.set(1.0, .86, 1.1); hand.add(palm); const th = part(new T.SphereGeometry(.024, 10, 8), '#8b271d', { smooth: true }); th.scale.set(1.5, .9, .9); th.position.set(-s * .045, .028, .012); hand.add(th)
      for (let i = 0; i < 4; i++) { const f = part(new T.SphereGeometry(.0205, 8, 7), '#74190f', { smooth: true }); f.scale.set(.8, 1.5, 1); f.position.set((i - 1.5) * .026, -.012, -.044); hand.add(f) }
      const cuff = part(new T.CylinderGeometry(.047, .052, .07, 14), '#efe7d6', { smooth: true }), arm = part(new T.CylinderGeometry(.050, .074, .5, 16), '#26364c', { smooth: true }); cuff.rotation.x = arm.rotation.x = 1.25; cuff.position.set(s * .004, -.020, .062); arm.position.set(s * .030, -.098, .315); arm.rotation.z = s * .10; hand.add(cuff, arm)
    }
    this.boots = [-1, 1].map(s => { const b = new T.Group(); g.add(b); const m = (geo, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const q = part(geo, c, { smooth: true }); q.position.set(x, y, z); q.scale.set(sx, sy, sz); b.add(q) }; m(new T.SphereGeometry(.055, 14, 10), '#4a2c18', 0, .055, -.13, .95, .85, 1.35); m(new T.CylinderGeometry(.05, .056, .22, 12), '#54331d', 0, .06, -.02, 1, .5, 1.1); m(new T.CylinderGeometry(.062, .055, .24, 14), '#54331d', 0, .17, .06); m(new T.CylinderGeometry(.068, .066, .05, 14), '#d9cdb6', 0, .29, .06); m(new T.CylinderGeometry(.075, .062, .5, 12), '#2d3644', 0, .55, .07); return b })
    const add = (m, show = false) => { m.visible = show; g.add(m); return m }
    this.bird = add(pigeon()); this.flock = Array.from({ length: 9 }, () => add(pigeon())); this.man = add(walker()); this.chute = add(chute())
    this.bad = add(sawman()); this.blade = add(this.bad.saw); this.toss = Array.from({ length: 4 }, () => add(part(new T.SphereGeometry(.075, 10, 8), '#f4f7fa', { smooth: true })))
    const ball = () => { const m = part(new T.SphereGeometry(.10, 10, 8), '#eef2f6', { smooth: true }); return add(m) }; this.balls = Array.from({ length: 5 }, ball)
    { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28319 + Math.PI / 2, r = i % 2 ? .085 : .19; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) } const geo = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 1 }); geo.translate(0, 0, -.025)
      this.stars = Array.from({ length: 14 }, () => { const h = new T.Group(), m = part(geo.clone(), '#e8961e', { glow: .38 }); h.add(m); h.star = m; const c = part(new T.CylinderGeometry(.004, .004, 1, 4, 1, true), '#30343a'); h.cord = c; h.add(c); return add(h) }) }
    this.air = this.stars.slice(0, 12).map(h => { const m = h.star.clone(); m.scale.setScalar(1.7); return add(m) }); this.can = add(part(new T.CylinderGeometry(.05, .05, .22, 10), '#c7742a'))
    this.lamps = Array.from({ length: 4 }, () => { const h = new T.Group(), b = new T.Group(), put = (geo, c, y, o) => { const m = part(geo, c, o); m.position.y = y; b.add(m) }; put(new T.CylinderGeometry(.012, .012, 1.75, 5), '#30343a', -.87); put(new T.ConeGeometry(.24, .18, 6), '#24272c', -1.80); put(new T.CylinderGeometry(.19, .14, .36, 6), '#ffb45e', -2.06, { glow: 2.6 }); for (let i = 0; i < 6; i++) { const m = part(new T.BoxGeometry(.018, .38, .018), '#24272c'); m.position.set(Math.cos(i * 1.0472) * .175, -2.06, Math.sin(i * 1.0472) * .175); b.add(m) } put(new T.CylinderGeometry(.15, .17, .05, 6), '#24272c', -2.27); h.add(merge(b)); return add(h) })
    { const r = new T.Group(); for (const [a, c] of [[1.95, '#c2312a'], [1.25, '#f0ead9'], [.65, '#c2312a']]) { const m = part(new T.TorusGeometry(a, .07, 6, 48), c, { glow: .9 }); m.rotation.x = Math.PI / 2; r.add(m) } const m = part(new T.CylinderGeometry(.22, .22, .05, 20), '#c2312a', { glow: 1.2 }); r.add(m); this.ring = add(r) }
    { const st = part(new T.CylinderGeometry(.075, .075, 13.4, 8), '#f0e9d8', { layer: 1, smooth: true }); st.position.set(...CORNER); g.add(st) }                          // closes the open joint at the corner of the tower
    this.sparks = new Sparks(this.world); this.crowd = crowd(this.world, PEOPLE)
  }

  // ---------------------------------------------------------------- a new walk: hazards and stars are dealt fresh every time
  reset(level) {
    this.level = LEVELS[level]; this.levelKey = level
    Object.assign(this, { s: 0, th: 0, om: 0, u: 0, time: 0, clock: 0, falls: 0, state: 'ready', t: 0, gust: 0, gustT: 0, foot: 0, birdS: null, danger: 0, sway: 0, ice: 0, hold: 0, load: 1, third: 0, bellT: 0, flockT: -1, tear: 0, shots: [], score: 0, mult: 1, got: 0, scare: 0, shakeT: 0, cheerT: 0, tapped: 0, run: 0, bow: 0, packs: PACKS, last: false, land: null, open: -1, alt: 0, jumps: 0, prize: 1, kick: 0, cut: 0, broken: false, cutT: 0, ammo: 3, ammoT: 0, balls_: [], chased: 0, sab: { on: false, state: '', t: 0, x: 0, tx: 0, hits: 0 }, holdT: 0, stall: 0 })
    this.sparks.z.fill(0); this.sparks.az.needsUpdate = true; const bag = []; while (bag.length < this.level.n) { const b = [...this.level.bag].sort(() => Math.random() - .5); if (b[0] === bag[bag.length - 1]) b.push(b.shift()); bag.push(...b) } bag.length = this.level.n; if (!bag.includes('l')) bag[2] = 'l'
    this.plan = bag.map((k, i) => ({ k, s: .07 + (RISK - .10) * i / this.level.n + Math.random() * .012, side: Math.random() < .5 ? -1 : 1 })); for (let i = 0; i < this.level.saws; i++) this.plan.push({ k: 'x', s: (this.level.saws === 2 ? [.16, .55] : [.12, .40, .67])[i] + Math.random() * .04, side: 1 }); let li = 0; this.lamps.forEach(l => { l.visible = false; l.on = false })
    for (const e of this.plan) if (e.k === 'l') { if (li < this.lamps.length) { const l = this.lamps[li++]; Object.assign(l, { on: true, visible: true, s: e.s + .035, ph: Math.random() * 6, done: false, amp: .60, w: 1.75 + this.level.wind * .5 }); this.over(l.s, l.position) } }
    this.stars.forEach((h, i) => { const s = .055 + i * (.90 / 14) + Math.random() * .02, side = Math.random() < .5 ? -1 : 1; Object.assign(h, { s, side, got: 0, visible: true }); h.scale.setScalar(1); const W = this.over(s, V()), y = this.at(s, s, V()).y + 1.30; h.position.copy(W).addScaledVector(this.right, side * .72); h.position.y = y; h.cord.scale.y = W.y - y - .15; h.cord.position.y = (W.y - y) / 2 + .1; h.cord.visible = true })
    for (const m of [this.bird, this.man, this.chute, this.bad, this.blade, this.ring, this.can, ...this.toss, ...this.air, ...this.flock, ...this.balls]) m.visible = false; this.chute.visible = false; this.pole.visible = true
  }
  over(s, out) { return out.copy(this.la).lerp(this.lb, clamp(s, 0, 1)) }     // point on the steel wire above
  // height of the rope while the walker stands at share w
  at(q, w, out) { const weight = (.25 + 4.2 * w * (1 - w)) * this.load + this.bow, y = q < w ? (w ? -weight * q / w : 0) : (w < 1 ? -weight * (1 - q) / (1 - w) : 0); const lo = q < w ? 0 : w, hi = q < w ? w : 1, k = hi - lo ? (q - lo) / (hi - lo) : 0; return out.copy(A).lerp(B, q).addScaledVector(UP, (w <= 0 || w >= 1 ? -1.1 * q * (1 - q) * 4 * .3 : y) - (hi - lo) * .8 * k * (1 - k) * 2) }
  start() { this.state = 'walk'; this.t = 0 }
  award(n, text) { const p = n * this.mult; this.score += p; this.on.pop?.(`${text} +${p}`) }
  up() { this.mult = Math.min(5, this.mult + 1) }
  hit(side, k, what) { this.om += side * k; this.mult = 1; this.shakeT = .35; this.on.hit?.(what) }
  head() { return this.eye ? this.eye.clone() : this.at(this.s, this.s, V()).addScaledVector(UP, 1.6) }

  update(dt, inp) {
    const L = this.level; this.t += dt; this.clock += dt; this.shakeT = Math.max(0, this.shakeT - dt); const walk = this.state === 'walk'
    if (walk) {
      this.time += dt; const both = inp.left && inp.right; let want = both ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0); if (inp.tilt !== null && !inp.left && !inp.right) want = inp.tilt; this.hold += ((both ? 1 : 0) - this.hold) * Math.min(1, dt * 9)
      this.u += (want - this.u) * Math.min(1, dt * 9); this.plan = this.plan.filter(e => { if (this.s < e.s) return true; this.event(e); return false })
      if (this.gustT > 0) { this.gustT -= dt; const k = Math.sin(clamp((this.gustMax - .9 - this.gustT) / (this.gustMax - .9), 0, 1) * Math.PI); this.gust = this.gustT < this.gustMax - .9 ? this.gustSide * L.wind * k : 0; if (this.gustT <= 0) { this.gust = 0; this.on.wind(0); this.award(50, 'Gust ridden out') } }
      let ring = 0; if (this.bellT > 0) { const b = Math.floor(this.bellT / 1.31); this.bellT -= dt; ring = Math.sin(this.bellT * 4.8) * (.42 + L.wind * .45) * ease(0, .8, this.bellT); if (Math.floor(this.bellT / 1.31) !== b) this.sound.bell(98, .42); if (this.bellT <= 0) this.award(75, 'Bells survived') }
      const bird = this.birdS === 'sit' ? this.birdSide * .62 * (L.pull / 2.7) : 0; this.ice = Math.max(0, this.ice - dt); const grip = this.ice > 0 ? .72 : 1, kind = 1 - Math.min(.45, this.falls * .12)   // each slip makes the rope a little kinder
      this.om += (L.pull * kind * Math.sin(this.th) * (1 - .35 * this.hold) + this.u * PUSH * grip + this.gust + ring + bird + Math.sin(this.time * 1.7) * .10 * L.pull / 2.7 - this.om * (1.35 + (1 - kind) * 2 + 2.6 * this.hold)) * dt; this.th += this.om * dt
      // the last metres: strands snap, so run
      if (!this.tear && this.s > RISK) { this.tear = 1; this.snapT = .2; this.on.say('The sawn rope is tearing! Run!', 2600); this.crowd.cheer(1) } if (this.tear) { this.run += (1 - this.run) * Math.min(1, dt * 2); this.snapT -= dt; if (this.snapT <= 0) { this.snapT = .55 + Math.random() * .6; this.bow += .085; this.om += (Math.random() - .5) * (.34 + L.wind * .25); this.shakeT = .22; this.sound.snap(); const p = this.at(this.s, this.s, V()).addScaledVector(this.dir, -1.5 - Math.random() * 3); this.sparks.burst(p, 14, 2.2, [.82, .68, .46], .05, .9) } }
      const slow = (1 - this.hold) * (1 - .5 * ease(.16, .5, Math.abs(this.th))) * ease(0, .8, this.t), s0 = this.s; this.v = SPEED * slow * (this.ice > 0 ? .85 : 1) * (1 + this.run * .75); const f0 = Math.floor(this.foot); this.foot += this.v * dt / .56; this.s += this.v * dt / LEN; this.score += (this.s - s0) * 500 * this.mult
      if (Math.floor(this.foot) > f0) { this.om += (Math.random() - .5) * 2 * L.twitch; this.sound.step(this.ice > 0); this.on.step?.() }
      for (const h of this.stars) if (!h.got && this.s > h.s - .012) { if (this.th * h.side > .09) { h.got = .001; h.cord.visible = false; this.got++; this.award(100, 'Star'); this.up(); this.sound.star(this.mult); this.sparks.burst(h.position, 18, 1.6, GOLD, .05, .7, 2) } else if (this.s > h.s + .010) { h.got = -1 } }
      for (const l of this.lamps) if (l.on && !l.done) { const x = Math.sin(this.clock * l.w + l.ph) * l.amp * 2.1; if (Math.abs(this.s - l.s) * LEN < .42 && Math.abs(x) < .40 && this.hold < .45) { l.done = true; this.hit(Math.sign(Math.cos(this.clock * l.w + l.ph)) || 1, .85, 'lamp'); this.sound.clank() } else if (this.s > l.s + .012) { l.done = true; this.award(100, 'Lantern passed'); this.up() } }
      this.sabotage(dt); if (this.state !== 'walk') return
      this.danger = ease(.20, LIMIT, Math.abs(this.th)); this.sound.tension(this.danger, Math.abs(this.gust) / 1.4); if (this.danger > .72) this.scare = 1; if (this.scare && this.danger < .08) { this.scare = 0; this.award(75, 'Close call') }
      if (Math.abs(this.th) > LIMIT) this.slip(); else if (this.s >= 1) this.arrive()
    } else if (this.state === 'chute') this.chuteFall(dt, inp)
    else if (this.state === 'done') { this.th *= 1 - Math.min(1, dt * 3); this.om = 0; this.u *= 1 - Math.min(1, dt * 4); this.hold *= 1 - Math.min(1, dt * 4); if (this.last && this.t > 2.4 && (this.taps > this.tap1 || this.t > 7)) { this.leap(); return } if (this.t < 2.4) this.tap1 = this.taps; this.cheerT -= dt; if (this.cheerT < 0 && this.t < 14) { this.cheerT = .32 + Math.random() * .5; this.crowd.cheer(1); this.sparks.firework(A.clone().addScaledVector(this.flat, 8 + Math.random() * 34).addScaledVector(this.right, -8 + Math.random() * 34).addScaledVector(UP, 3 + Math.random() * 12), this.sound) } }
    this.load += (1 - this.load) * Math.min(1, dt * 3); if (this.broken) this.cutT += dt; this.moveBad(dt)
    this.moveBird(dt); this.moveFlock(dt); this.moveShots(dt); this.moveDecor(dt); this.sparks.update(dt); this.crowd.update(dt, this.clock); this.world.wind.addScaledVector(this.flat, -.6 * dt).addScaledVector(this.right, (this.gust * 9 + .25) * dt)
  }
  arrive() {
    this.s = 1; this.state = 'done'; this.t = 0; this.th *= .5; this.gust = this.bellT = 0; this.shots = []; this.on.wind(0); this.sound.tension(0, 0); this.sound.win(); this.sound.cheer(); this.score += 1000 + Math.max(0, 90 - this.time) * 10; this.last = true; this.on.say('You made it! Now jump for up to triple score.', 3600)
  }
  report(way) { const l = this.land; this.on.done({ way, time: this.time, falls: this.falls, level: this.levelKey, score: Math.round(this.score), got: this.got, of: this.stars.length, near: l ? l.near : null, share: this.s, prize: this.prize, packs: this.packs, chased: this.chased, snapped: this.broken }) }

  event(e) {
    const from = e.side < 0 ? 'left' : 'right', to = e.side < 0 ? 'right' : 'left'
    if (e.k === 'w') { this.gustSide = e.side; this.gustMax = this.gustT = 3.6; this.sound.gust(); this.on.wind(e.side) }
    if (e.k === 'i') { this.ice = 6.5; this.on.say('Ice on the rope. Lean gently.') }
    if (e.k === 'b' && !this.birdS) { this.birdS = 'come'; this.birdT = 0; this.birdSide = e.side; this.shake = 0; this.sound.coo() }
    if (e.k === 'c') { this.bellT = 6.2; this.sound.bell(98, .5); this.on.say('The cathedral bells shake the rope!') }
    if (e.k === 'x' && !this.sab.on) { this.sab = { on: true, state: 'in', t: 0, x: .4, tx: -.2, hits: 0, saw: 0, beat: 0, move: 2.5 }; this.on.say('He saws the rope! Lean to aim, then throw.', 3400); this.sound.laugh() }
    if (e.k === 'l') this.on.say('Swinging lantern! Wait, or duck under it.')
    if (e.k === 'f') { this.flockT = 0; this.sound.coo(); this.on.say('Pigeons! Hold both sides to duck!', 2600) }
    if (e.k === 's') { const n = this.levelKey === 'calm' ? 2 : this.levelKey === 'windy' ? 3 : 5; for (let i = 0; i < n; i++) this.shots.push({ side: e.side, wait: .5 + i * .95, t: 0, i }); this.on.say(`Snowballs from the ${from}! Lean ${to}.`, 2800) }
  }
  // ---------------------------------------------------------------- the man with the saw; your lean is your aim
  aim() { return clamp(this.th * 4.2, -1.6, 1.6) + Math.sin(this.clock * 1.7) * .05 }
  sabotage(dt) {
    const b = this.sab, L = this.level; if (this.ammo < 3) { this.ammoT += dt; if (this.ammoT > 1.25) { this.ammoT = 0; this.ammo++; this.sound.tap() } }
    this.balls_ = this.balls_.filter(q => { q.k += dt / .62; const to = B.clone().addScaledVector(this.flat, .30).addScaledVector(this.right, q.aim).addScaledVector(UP, .85); q.at.lerpVectors(q.p0, to, Math.min(1, q.k)); q.at.y += Math.sin(Math.min(1, q.k) * Math.PI) * 1.5; if (q.k < 1) return true
      if (b.on && b.state !== 'out' && b.state !== 'in' && Math.abs(q.aim - b.x) < .46) { b.hits++; b.state = 'stun'; b.t = 0; this.sound.splat(); this.sound.ouch(); this.sparks.burst(to, 60, 3.2, SNOW, .10, .9); const left = L.need - b.hits; this.award(150, 'Hit'); if (left <= 0) { b.state = 'out'; this.chased++; this.award(500, 'Chased off'); this.up(); this.crowd.cheer(1); this.sound.cheer(.6); this.on.say('He runs! The rope holds.', 2200) } else this.on.say(left === 1 ? 'One more hit!' : `${left} more hits!`, 1500) } else { this.sound.splat(); this.sparks.burst(to.addScaledVector(this.flat, .9), 26, 2, SNOW, .08, .7); if (b.on && b.state === 'saw') this.sound.laugh() } return false })
    if (!b.on) return; if (this.s > .85 && b.state !== 'out') { b.state = 'out'; b.t = 0; this.on.say('He runs from you!', 1800) }
    if (b.state === 'saw') { const c0 = this.cut; this.cut = Math.min(1, this.cut + L.saw * dt); b.saw += dt * 7.5; if (Math.floor(b.saw / 3.1416) !== b.beat) { b.beat = Math.floor(b.saw / 3.1416); this.sound.saw(b.beat % 2); this.om += (b.beat % 2 ? 1 : -1) * .018 * (1 + L.wind) } if (c0 < .7 && this.cut >= .7) { this.on.say('The rope is almost through!', 2000); this.sound.snap() } if (this.cut >= 1) this.snap() }
  }
  throw() {
    if (this.state !== 'walk' || !this.sab.on || this.ammo < 1 || this.sab.state === 'out') return false; this.ammo--; this.balls_.push({ k: 0, aim: this.aim(), p0: this.pole.position.clone().addScaledVector(UP, .35).addScaledVector(this.right, .22), at: V() }); this.om += (this.th > 0 ? 1 : -1) * .07; this.sound.whoosh(); return true   // every throw shakes you a little
  }
  moveBad(dt) {
    const b = this.sab, m = this.bad; this.toss.forEach((q, i) => { const t = this.balls_[i]; q.visible = !!t && this.state === 'walk'; if (t) q.position.copy(t.at) }); m.visible = b.on; if (!b.on) return; b.t += dt; const foot = B.clone().addScaledVector(this.flat, .36)
    if (b.state === 'in' && b.t > .9) { b.state = 'saw'; b.t = 0 } if (b.state === 'stun' && b.t > 1.9) { b.state = 'saw'; b.t = 0; b.tx = b.x > 0 ? -.35 - Math.random() * .4 : .35 + Math.random() * .4 } if (b.state === 'saw') { b.move -= dt; if (b.move < 0) { b.move = 2.4 + Math.random() * 1.8; b.tx = (Math.random() - .5) * 1.5 } } if (b.state !== 'stun') b.x += clamp(b.tx - b.x, -dt * 1.1, dt * 1.1)
    const walk = Math.abs(b.tx - b.x) > .03 ? Math.sin(b.t * 14) : 0, sw = Math.sin(b.saw), inn = b.state === 'in' ? 1 - ease(0, .9, b.t) : 0, out = b.state === 'out' ? b.t : 0; m.position.copy(foot).addScaledVector(this.right, b.x).addScaledVector(this.flat, inn * 1.3 + ease(.9, 1.9, out) * 1.5).addScaledVector(UP, .62 - .045); m.rotation.set(-.30, this.yaw + Math.PI, 0, 'YXZ'); m.scarf(this.clock, .15); const cutIn = this.cut * .06, sv = this.blade; sv.visible = true; if (b.state === 'saw' || b.state === 'in') { sv.position.copy(B).addScaledVector(this.flat, .06).addScaledVector(this.right, sw * .15).addScaledVector(UP, .09 - cutIn + inn * .5); sv.rotation.set(Math.sin(b.saw + 1) * .06, this.yaw + Math.PI / 2, 0, 'YXZ') } else { sv.position.lerp(B.clone().addScaledVector(this.flat, .30).addScaledVector(UP, -.02), Math.min(1, dt * 7)); sv.rotation.z += (1.45 - sv.rotation.z) * Math.min(1, dt * 7) }
    if (b.state === 'saw' || b.state === 'in') { const lean = b.x * .5; m.rotation.z = lean * .5; m.pose([[-.62, .16 - (sw * .15 - b.x) * .7, -.05], [-.62, .16 + (sw * .15 - b.x) * .7, -.05]], [[-1.35 + walk * .2, .16, 1.75], [-.55 - walk * .2, .16, 1.55]]) }
    else if (b.state === 'stun') { const k = Math.exp(-b.t * 1.4), q = Math.sin(b.t * 17) * k; m.rotation.x = .35 * k - .1; m.rotation.z = q * .12; m.position.y += .10; m.pose([[-2.2 - q * .4, .35, -1.35], [-2.2 + q * .4, .35, -1.35]], [[-.9, .2, 1.3], [-.6, .2, 1.3]]) }
    else { const up = ease(0, .3, out), q = Math.sin(out * 15); m.position.y += .33 * up; m.rotation.set(-.15, this.yaw + Math.PI * (1 - ease(.35, .8, out)), 0, 'YXZ'); m.pose([[-2.6 * up + q * .5, .5, -.4], [-2.6 * up - q * .5, .5, -.4]], [[-.2 + q * .7, .1, .6], [-.2 - q * .7, .1, .6]]); if (out > 1.9) { b.on = false; m.visible = false } }
    if (b.state === 'saw' && Math.random() < dt * 26) this.sparks.add(B.clone().addScaledVector(UP, .02), V((Math.random() - .5) * .8, .5 + Math.random() * .5, (Math.random() - .5) * .8), [.86, .70, .46], .035, .6, 7)
  }
  snap() {                                                                   // sawn through: the rope whips back to the tower and you drop
    this.broken = true; this.cutT = 0; this.sab.state = 'out'; this.sab.t = -1.2; this.th = (this.th < 0 ? -1 : 1) * .3; this.sound.snap(); this.sound.crack(); this.sparks.burst(B, 60, 5, [.82, .68, .46], .07, 1.1); this.slip(); this.on.say('He cut the rope!', 1600)
  }
  moveFlock(dt) {
    if (this.flockT < 0) { return } const D = 2.35, t0 = this.flockT; this.flockT += dt; const t = this.flockT, c = this.at(clamp(this.s, 0, 1), this.s, V()).addScaledVector(UP, 1.62), d = (D - t) * 9.5
    this.flock.forEach((b, i) => { b.visible = true; const r = i * 2.4, x = Math.sin(r) * .95, y = Math.cos(r * 1.7) * .26, z = (i % 3) * .55 + i * .12; b.position.copy(c).addScaledVector(this.flat, d + z).addScaledVector(this.right, x * (1 + Math.max(0, -d) * .12)).addScaledVector(UP, y + Math.max(0, -d) * .10 + Math.max(0, d) * .05); b.rotation.set(0, this.yaw + Math.PI, 0); b.flap(t * 34 + i * 1.7, 1) })
    if (t0 < D && t >= D && this.state === 'walk') { this.sound.flap(); if (this.hold > .5) { this.award(100, 'Ducked'); this.up() } else { this.hit(Math.random() < .5 ? -1 : 1, .80, 'birds'); this.sparks.burst(this.head().addScaledVector(this.flat, .8), 26, 1.8, [.75, .78, .84], .045, 1.3, 1.5, 2) } }
    if (t > D + 1.6) { this.flockT = -1; this.flock.forEach(b => b.visible = false) }
  }
  moveShots(dt) {
    this.balls.forEach(b => b.visible = false); const FLY = 1.25
    this.shots = this.shots.filter(q => {
      if (this.state !== 'walk') return false; q.wait -= dt; if (q.wait > 0) return true; const h = this.head(); if (!q.t) { q.p0 = h.clone().addScaledVector(this.right, q.side * 15).addScaledVector(this.flat, 7); q.p0.y = 1.6; if (q.side < 0) q.p0.y = h.y - 7; this.sound.whoosh() }
      q.t += dt; const k = q.t / FLY, b = this.balls[q.i % 5]; b.visible = true; b.position.copy(q.p0).lerp(h.addScaledVector(this.flat, .25), k); b.position.y += Math.sin(k * Math.PI) * 3.2; if (Math.random() < .5) this.sparks.add(b.position, V(), SNOW, .035, .35, 1)
      if (k < 1) return true; if (this.th * q.side < -.045 || this.hold > .5) { this.award(50, 'Dodged') } else { this.hit(-q.side, .52, 'snow'); this.sound.splat(); this.sparks.burst(b.position, 30, 2.6, SNOW, .06, .7) } return false
    })
  }
  moveDecor(dt) {
    for (const h of this.stars) { h.star.rotation.y = Math.sin(this.clock * 2.1 + h.s * 40) * .85; if (h.got > 0) { h.got += dt; const k = Math.min(1, h.got / .45); h.position.addScaledVector(UP, dt * 2.4); h.scale.setScalar(1.25 * (1 - k) + .01); if (k >= 1) h.visible = false } }
    for (const m of this.air) if (m.visible) { if (m.up) m.rotation.set(-1.15, 0, this.clock * 1.6, 'YXZ'); else m.rotation.set(0, this.head_ + Math.sin(this.clock * 2.4) * .8, 0) }
    for (const l of this.lamps) if (l.on) l.rotation.set(0, this.yaw, Math.sin(this.clock * l.w + l.ph) * l.amp, 'YXZ')
  }
  moveBird(dt) {
    const b = this.bird; b.visible = !!this.birdS; if (!this.birdS) return; this.birdT += dt; const seat = V(this.birdSide * .315, .020, 0).applyQuaternion(this.pole.quaternion).add(this.pole.position)
    if (this.birdS === 'come') { const k = ease(0, 2.2, this.birdT); b.position.copy(seat).addScaledVector(this.flat, (1 - k) * 9).addScaledVector(this.right, this.birdSide * (1 - k) * 3).addScaledVector(UP, Math.sin(k * Math.PI) * 1.2 + (1 - k) * 2); b.flap(this.birdT * 30, 1); b.rotation.set(0, this.yaw + Math.PI, 0); if (this.birdT > 2.2) { this.birdS = 'sit'; this.birdT = 0; this.om += this.birdSide * .10; this.sound.coo(); this.on.say(this.birdSide < 0 ? 'A pigeon! Lean right to shake it off.' : 'A pigeon! Lean left to shake it off.') } }
    else if (this.birdS === 'sit') { b.position.copy(seat); b.rotation.set(0, this.yaw + Math.PI + Math.sin(this.birdT * 1.3) * .35, this.pole.rotation.z); b.flap(0, Math.abs(this.th) > .22 ? .5 : 0, this.birdT * 24); if (this.th * this.birdSide < -.10) this.shake += dt; if (this.shake > .55 || this.birdT > 9) { if (this.shake > .55) { this.award(75, 'Shaken off'); this.up() } this.birdS = 'leave'; this.birdT = 0; this.sound.flap() } }
    else { b.position.addScaledVector(this.flat, -dt * 1.5).addScaledVector(this.right, this.birdSide * dt * 4.5).addScaledVector(UP, dt * 2.6); b.rotation.y = this.yaw - this.birdSide * 1.2; b.flap(this.birdT * 32, 1); if (this.birdT > 2.5) this.birdS = null }
  }

  // ---------------------------------------------------------------- falling, seen from outside
  slip() {
    this.side = Math.sign(this.th); this.falls++; this.mult = 1; this.t = 0; this.gustT = 0; this.gust = 0; this.bellT = 0; this.shots = []; this.on.wind(0); if (this.birdS) this.birdS = 'leave'; this.sound.slip(); this.on.slip(); this.crowd.cheer(.6)
    this.f0 = this.at(this.s, this.s, V()); this.p = this.f0.clone().addScaledVector(UP, .98).addScaledVector(this.right, this.side * .5); this.vel = this.right.clone().multiplyScalar(this.side * 1.7).addScaledVector(this.flat, .7); this.spin = this.yaw; this.pull = 0; this.poleP = this.pole.position.clone(); this.poleV = this.vel.clone().multiplyScalar(1.5).addScaledVector(UP, 1.2); this.poleR = 0; this.man.visible = true
    this.balls_ = []; this.packs--; this.dive()
  }
  taps = 0
  leap() {                                                                   // the way down from the Neue Waag
    this.side = -1; const f = this.at(1, 1, V()).addScaledVector(this.flat, -.6); this.p = f.clone().addScaledVector(UP, 1.0); this.vel = this.flat.clone().multiplyScalar(-3.2).addScaledVector(this.right, 1.6).addScaledVector(UP, 4.4); this.spin = this.yaw + Math.PI; this.poleP = V(0, -50, 0); this.poleV = V(); this.poleR = 0; this.t = 0; this.sound.whoosh(); this.on.leap?.(); this.dive()
  }
  dive() {                                                                   // sets the ring, the stars on the way down and the heading
    this.state = 'chute'; this.jumps++; this.open = -1; this.land = null; this.camOn = false; this.hold = this.u = 0; this.safe = this.clearSpot(this.p, 2.4); if (!this.last && this.world.wall(this.p.x, this.p.z).d < 2.2) { this.vel.x = (this.safe.x - this.p.x) * .75; this.vel.z = (this.safe.z - this.p.z) * .75 }
    const spot = this.landing(), h = this.world.height(spot[0], spot[1]); this.goal = V(spot[0], h + .06, spot[1]); this.ring.position.copy(this.goal); this.ring.visible = this.can.visible = true; this.can.position.copy(this.goal).addScaledVector(UP, .11); { const a = Math.random() * 6.28, q = .25 + this.level.wind * .5; this.breeze = V(Math.cos(a) * q, 0, Math.sin(a) * q) } this.holdT = this.stall = 0
    this.head_ = Math.atan2(-(this.goal.x - this.p.x), -(this.goal.z - this.p.z)); this.alt = this.p.y - .95 - h; const q = this.p.clone(), v = this.vel.clone(), side = this.across(); let n = 0, next = this.alt - 4.5; this.air.forEach(m => { m.visible = false; m.got = 1 })
    for (let i = 0; i < 400 && n < 5; i++) { this.drift(q, v, .02, 0); if (q.y - .95 - h < next) { const m = this.air[n]; m.position.copy(q).addScaledVector(side, (n % 2 ? -1 : 1) * Math.min(1.7, .5 + n * .4)); m.got = 0; m.visible = m.up = true; n++; next -= 3.1; if (next < BEST - 1) break } }
    this.gustAt = 1.5 + Math.random() * .8; this.gustDir = Math.random() < .5 ? -1 : 1; this.airGust = 0; this.warned = 0
  }
  landing() {                                                                // a free spot about 11 m away, clear of walls, fountain, tables and people
    const d = this.world.data, busy = [...d.tables, ...d.chairs, ...d.umbrellas, ...d.trees].map(p => [p[0], p[2]]).concat(PEOPLE), c = []; for (let q = 8.5; q <= 12.5; q += 1) for (let a = 0; a < 6.28; a += .16) { const x = this.safe.x + Math.cos(a) * q, z = this.safe.z + Math.sin(a) * q; if (x < -30 || x > 27 || this.world.wall(x, z).d < 3.9 || Math.hypot(x + 2.9, z + 5.5) < 8 || busy.some(b => Math.hypot(b[0] - x, b[1] - z) < 3.4)) continue; c.push([x, z]) } return c.length ? c[Math.random() * c.length | 0] : [9, .5]
  }
  across() { return V(Math.cos(this.head_), 0, -Math.sin(this.head_)) }
  drift(p, v, dt, steer) { const a = this.across(); const f = V(-Math.sin(this.head_), 0, -Math.cos(this.head_)); v.y = Math.max(v.y - 9.8 * dt, -15); v.addScaledVector(f, (3.6 - v.dot(f)) * Math.min(1, dt * 2)); v.addScaledVector(a, steer * 15 * dt); const k = Math.exp(-dt * 1.5), side = v.x * a.x + v.z * a.z; v.addScaledVector(a, side * (k - 1)); p.addScaledVector(v, dt); this.keepClear(p, 1.7, dt) }
  smoke(dt) { this.smokeT = (this.smokeT || 0) + dt; if (this.smokeT > .03 && this.breeze) { this.smokeT = 0; this.sparks.add(this.goal.clone().addScaledVector(UP, .3), this.breeze.clone().multiplyScalar(1.1).add(V((Math.random() - .5) * .35, 1.5 + Math.random() * .5, (Math.random() - .5) * .35)), [.95, .42, .13], .62 + Math.random() * .75, 3.4, 0, .12, .86) } }   // orange smoke shows where the wind goes
  chuteFall(dt0, inp) {
    this.smoke(dt0); this.danger = Math.max(0, this.danger - dt0 * 1.6); const w = this.world, p = this.p, v = this.vel, ground = () => w.height(clamp(p.x, -40, 38), clamp(p.z, -32, 24)), want = inp.tilt !== null && !inp.left && !inp.right ? inp.tilt : (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (this.land) return this.landed(dt0)
    if (this.open < 0) {                                                     // free fall: first in slow motion, then faster and faster
      const slow = this.t < .85 ? .34 : .34 + .36 * ease(.85, 1.5, this.t), dt = dt0 * slow; this.u += (want - this.u) * Math.min(1, dt0 * 8); this.drift(p, v, dt, this.t > .5 ? this.u : 0); this.alt = p.y - .95 - ground(); this.kick = clamp(-v.y / 18, 0, 1) * ease(.8, 1.6, this.t); this.sound.tension(0, .4 + this.kick * 2.6)
      if (this.kick > .1) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, q = 1.6 + Math.random() * 3.4; this.sparks.add(V(p.x + Math.cos(a) * q, p.y - 5 + Math.random() * 2, p.z + Math.sin(a) * q), V(0, 7 + this.kick * 10, 0), SNOW, .030, .7, 0, 0) }
      this.catch(1.05); if (!this.warned && this.alt < BEST + 1.5) { this.warned = 1; this.sound.beep() } if (this.warned === 1 && this.alt < LATE + 2) { this.warned = 2; this.sound.beep(1.5) }
      if (this.t > .7 && this.taps > this.tap0 || this.alt < LATE - 1) this.pop_(this.alt < LATE - .95); else if (this.t <= .7) this.tap0 = this.taps; return
    }
    const dt = dt0 * (.36 + .64 * ease(.55, 1.05, this.open)), both = inp.left && inp.right; this.open += dt0; const o = this.open, k = ease(.22, .74, o), wind = this.level.wind; if (o < .75) this.kick *= Math.exp(-dt * 5); if (!this.jolt && o > .62) { this.jolt = true; this.shakeT = .5; this.sound.pop(); this.on.caught?.(true) } else if (!this.jolt) this.kick = Math.max(this.kick, .3)
    this.u += ((both ? 0 : want) - this.u) * Math.min(1, dt * 4.5); this.head_ -= this.u * 1.55 * dt; this.hold += ((both ? 1 : 0) - this.hold) * Math.min(1, dt * 6)
    // brakes: a short pull flares, a long one stalls the wing
    if (both && o > 1) this.holdT += dt; else this.holdT = 0; if (this.stall > 0) { this.stall -= dt; this.holdT = 0 } else if (this.holdT > 4.4 && this.alt > 3) { this.stall = 1.0; this.shakeT = .4; this.sound.flap(); this.on.say('Stall! Let go of the brakes.', 1800); this.mult = 1 } const flare = this.holdT > 0 && this.holdT < 1.7 ? this.hold : 0, stalled = this.stall > 0 ? 1 : 0; this.flutter = stalled ? 1 : clamp((this.holdT - 3.2) / 1.2, 0, .6)
    if (o > this.gustAt && this.alt > 3.5 && !this.gusted) { this.gusted = true; this.gustEnd = o + 1.5; this.sound.gust(); this.on.wind(this.gustDir) } if (this.gusted && this.gustEnd) { const g = Math.sin(clamp(1 - (this.gustEnd - o) / 1.5, 0, 1) * Math.PI); this.airGust = this.gustDir * g * (.8 + wind * 1.5) * (1 - .55 * this.hold); if (o > this.gustEnd) { this.gustEnd = 0; this.airGust = 0; this.on.wind(0) } }
    const go = (3.9 - 3.45 * this.hold) * k * (1 - stalled), a = this.across(), gx = this.goal.x - p.x, gz = this.goal.z - p.z, gd = Math.hypot(gx, gz) || 1, help = gd < 3.4 ? this.hold * Math.min(.75, gd) / gd : 0 /* braking over the ring steadies you */, wx = -Math.sin(this.head_) * go + a.x * this.airGust + this.breeze.x + gx * help, wz = -Math.cos(this.head_) * go + a.z * this.airGust + this.breeze.z + gz * help; v.x += (wx - v.x) * Math.min(1, dt * 2.4); v.z += (wz - v.z) * Math.min(1, dt * 2.4); v.y += (-(2.9 - .7 * this.hold - 1.0 * flare + Math.abs(this.u) * 1.1 + stalled * 4.2) - v.y) * Math.min(1, dt * k * 8); if (k < 1) v.y -= 9.8 * dt * (1 - k) * .6
    p.addScaledVector(v, dt); this.keepClear(p, 1.5, dt); this.alt = p.y - .95 - ground(); this.sound.tension(0, .4 + Math.abs(this.airGust) * .3); this.catch(1.35); if (this.alt <= 0) this.touch(ground())
  }
  pop_(late) {                                                               // the later, the more it pays, but the less time to reach the ring
    this.open = 0; this.openAlt = this.alt; this.jolt = this.gusted = false; this.gustEnd = 0; this.sound.pull(); this.sound.whoosh(); if (late) { this.mult = 1; this.on.say('Reserve chute! That was close.', 2200) } else if (this.alt <= BEST) { this.award(400, 'Perfect opening'); this.up(); this.up() } else { this.award(Math.max(20, Math.round((28 - this.alt) * 10)), 'Opened early') }
    this.air.forEach(m => { m.got = 1; m.visible = false }); const f = V(-Math.sin(this.head_), 0, -Math.cos(this.head_)), a = this.across(), s0 = this.p.clone().addScaledVector(f, 1.5), y0 = this.p.y - Math.min(4.5, this.alt * .4), n = clamp(Math.floor((y0 - this.goal.y) / 1.7), 2, 9), bend = (Math.random() < .5 ? -1 : 1) * Math.min(3.2, (y0 - this.goal.y) * .3); for (let i = 0; i < n; i++) { const q = (i + .8) / (n + .6), m = this.air[i]; m.position.lerpVectors(s0, this.goal, q).addScaledVector(a, Math.sin(q * Math.PI) * bend); m.position.y = y0 + (this.goal.y + 1.5 - y0) * q; m.up = false; m.got = 0; m.visible = true }
  }
  catch(r) { for (const m of this.air) if (!m.got) { const d = Math.hypot(m.position.x - this.p.x, m.position.z - this.p.z), h = m.position.y - this.p.y; if (d < r && Math.abs(h) < 1.3) { m.got = 1; m.visible = false; this.award(100, 'Star'); this.up(); this.sound.star(this.mult); this.sparks.burst(m.position, 20, 2.2, GOLD, .06, .7, 2) } else if (h > 3) { m.got = 1; m.visible = false } } }
  touch(g) {
    const p = this.p; p.y = g + .95; const near = Math.hypot(p.x - this.goal.x, p.z - this.goal.z), soft = this.hold > .45 && !this.stall, hit = near < RING; this.land = { t: 0, near, y: g, soft, hit }; this.airGust = 0; this.on.wind(0); this.sound.thud(); this.sound.tension(0, 0); this.shakeT = soft ? .12 : .4; this.crowd.cheer(hit ? 2 : .5); this.sound.cheer(hit ? 1 : .4); this.sparks.burst(p.clone().addScaledVector(UP, -.9), soft ? 30 : 80, soft ? 2 : 3.6, SNOW, .07, .9)
    if (near < .65) this.award(1000, 'Bullseye'); else if (hit) this.award(500, 'In the ring'); if (soft && this.holdT < 1.7) this.award(300, 'Perfect flare'); else if (soft) this.award(100, 'On your feet'); this.air.forEach(m => { m.visible = false; m.got = 1 })
    if (hit) { this.sparks.burst(p, 70, 5.5, GOLD, .08, 1.4, 4); for (let i = 0; i < 4; i++) setTimeout(() => this.land && this.sparks.firework(p.clone().add(V((Math.random() - .5) * 18, 20 + Math.random() * 8, (Math.random() - .5) * 12)), this.sound), 200 + i * 420) }
    if (this.last) { this.prize = near < .65 ? 3 : hit ? 2 : 1; const s0 = this.score; this.score *= this.prize; this.on.say(this.prize > 1 ? `Score times ${this.prize}!` : 'Safe, but outside the ring.', 2600) } else this.on.say(hit ? this.packs > 0 ? 'In the ring! Back up to the rope.' : 'In the ring, but that was your last parachute.' : 'Missed the ring. The walk ends here.', 2600)
  }
  landed(dt) {
    const l = this.land; l.t += dt; this.kick = 0; const again = l.hit && !this.last && this.packs > 0; if (again) this.on.fade?.(ease(2.5, 3.0, l.t)); if (l.t < 3.05 || l.told) return; l.told = true
    if (!again) return this.report(this.last ? 'rope' : 'chute')
    this.state = 'walk'; this.t = 0; this.th = this.om = this.u = this.hold = 0; this.s = Math.max(0, this.s - .012); this.plan = this.plan.filter(e => e.s > this.s + .02); this.land = null; this.third = 0; this.camOn = false; this.load = 1; if (this.broken) { this.broken = false; this.cut = .45 } else this.cut = Math.max(0, this.cut - .15); this.sab.on = false; this.chute.visible = this.ring.visible = this.can.visible = false; this.pole.visible = true; this.sparks.z.fill(0); this.ammo = 3; this.on.again?.(this.packs)
  }
  clearSpot(p, m) { for (let q = 0; q < 14; q += .4) for (let a = 0; a < 6.28; a += .2) { const x = p.x + Math.cos(a) * q, z = p.z + Math.sin(a) * q; if (this.world.wall(x, z).d > m && Math.hypot(x + 2.9, z + 5.5) > 5.5) return V(x, 0, z) } return V(5, 0, -4) }
  keepClear(p, m, dt) {                                                      // walls of the houses and the fountain push you back over the square
    if (p.y < 24) { const w = this.world.wall(p.x, p.z); if (w.d < -.3 && this.safe) { const k = Math.min(1, dt * 3); p.x += (this.safe.x - p.x) * k; p.z += (this.safe.z - p.z) * k } else if (w.d < m) { const l = Math.hypot(w.x, w.z) || 1, k = Math.min(m - w.d, dt * 9); p.x += w.x / l * k; p.z += w.z / l * k } } const dx = p.x + 2.9, dz = p.z + 5.5, d = Math.hypot(dx, dz) || .1; if (p.y < 8 && d < 5) { const k = Math.min(5 - d, dt * 8); p.x += dx / d * k; p.z += dz / d * k }
  }

  // ---------------------------------------------------------------- picture
  pose(cam, dt) {
    const w = this.s, feet = this.at(w, w, V()), P = this.tube.geometry.attributes.position, N = this.tubeN, a = this.a ||= V(), ring = this.bellT > 0 ? .05 : 0
    for (let i = 0; i <= N; i++) { const f = i / N, q = f < .5 ? w * (1 - (1 - f * 2) ** 2) : w + (1 - w) * (f * 2 - 1) ** 2; this.at(q, w, a); if (this.broken) { const l = q * LEN, an = .19 + 1.38 * ease(0, 1.5, this.cutT), h = ease(0, .35, this.cutT), x = Math.cos(an) * l, y = Math.max(.12, A.y - Math.sin(an) * l + Math.sin(q * 9 - this.cutT * 11) * .5 * q * Math.exp(-this.cutT)); a.x += (A.x + this.flat.x * x - a.x) * h; a.z += (A.z + this.flat.z * x - a.z) * h; a.y += (y - a.y) * h } const wob = Math.sin(this.clock * 7 - q * 40) * .012 * this.danger + Math.sin(this.clock * 21 + q * 60) * (ring + this.tear * .025 + (this.sab.on && this.sab.state === 'saw' ? .016 : 0)) * (q === w ? 0 : 1), thin = .03 - .006 * this.tear; for (let k = 0; k <= 7; k++) { const an = k / 7 * 6.2832; P.setXYZ(i * 8 + k, a.x + this.right.x * (Math.cos(an) * thin + wob), a.y - .03 + Math.sin(an) * thin, a.z + this.right.z * (Math.cos(an) * thin + wob)) } } P.needsUpdate = true
    const th = this.th, fall = this.state === 'chute', shake = this.shakeT > 0 ? this.shakeT * .12 : 0; this.sway += (th * .22 - this.sway) * Math.min(1, dt * 3); feet.addScaledVector(this.right, -this.sway * .4); const lean = th, duck = this.hold * .62
    const stepB = Math.abs(Math.sin(this.foot * Math.PI)) * (.022 + this.run * .035), body = UP.clone().multiplyScalar(Math.cos(lean)).addScaledVector(this.right, Math.sin(lean)), eye = this.eye = feet.clone().addScaledVector(body, 1.64 + stepB - duck)
    const portrait = cam.aspect < 1, pitch = -(portrait ? .47 : .36) + this.hold * .06 + Math.sin(this.foot * Math.PI) * .004; cam.position.copy(eye); cam.rotation.set(pitch, this.yaw + Math.sin(this.time * .4) * .012, -lean * .80, 'YXZ')
    if (this.state === 'done') { const k = ease(.2, 2.6, this.t); cam.rotation.set(pitch * (1 - k) - .02 * k, this.yaw + k * Math.PI, 0, 'YXZ'); cam.position.y += .1 * k; cam.position.addScaledVector(this.flat, .9 * k) }
    const own = this.state !== 'done' && !fall && this.third < .12; this.pole.visible = this.state !== 'done' && (own || fall); this.boots.forEach(b => b.visible = own)
    if (own) {
      this.pole.children.forEach((c, i) => c.visible = true); this.pole.position.copy(feet).addScaledVector(body, 1.10 - duck * .95).addScaledVector(this.flat, .74); this.pole.rotation.set(0, this.yaw, -(lean * .55 + this.u * .20 + (this.birdS === 'sit' ? this.birdSide * .05 : 0)), 'YXZ')
      this.boots.forEach((b, i) => { const n = this.foot + i, st = Math.floor(n / 2) * 2, k = clamp(n - st - 1, 0, 1), x = (st - i + (k * k * (3 - 2 * k)) * 2 - this.foot + .15) * .56 * .5 + .10; b.position.copy(feet).addScaledVector(this.dir, x).addScaledVector(UP, Math.sin(k * Math.PI) * .05).addScaledVector(this.right, i ? .02 : -.02); b.rotation.set(-.18 * Math.sin(k * Math.PI), this.yaw, -lean * .5, 'YXZ') })
    }
    // outside view while falling; blends back into the walker's eyes afterwards
    this.third = fall ? Math.min(1, this.third + dt * (this.last || this.broken ? 9 : 4.5)) : Math.max(0, this.third - dt * 1.5); this.man.visible = fall || this.third > .30
    if (fall || this.third > 0) {
      const m = this.man, t = this.t, c = this.camP ||= V(), look = this.camL ||= V(); if (fall) { m.position.copy(this.p); m.rotation.set(0, this.spin, 0, 'YXZ') } else { m.position.copy(feet).addScaledVector(UP, .95); m.rotation.set(0, this.yaw, 0) }
      if (this.state === 'chute') this.poseChute(m, t); else m.pose([[-.7, .25, -.9], [-.7, .25, -.9]], [[.1, .02, .1], [-.1, .02, .1]])
      m.scarf(this.clock, this.state === 'chute' && !this.land ? (this.open < 0 ? ease(.1, .9, t) : .35) : .08)
      const goal = V(), aim = V(), high = portrait ? 1.25 : 1; let quick = 4.6; if (this.state === 'chute') {
        const h = this.land ? this.head_ + this.land.t * .35 : this.head_, f = V(-Math.sin(h), 0, -Math.cos(h))
        if (this.open < 0 && t < .8) { goal.copy(this.p).addScaledVector(this.right, 3.6).addScaledVector(this.flat, this.last ? -3.4 : 1.8).addScaledVector(UP, this.last ? .2 : -1.3); aim.copy(this.p).addScaledVector(UP, .2); quick = 9 }                       // from below: the rope shoots away
        else if (this.open < 0) { goal.copy(this.p).addScaledVector(f, -2.5).addScaledVector(UP, 4.3 * high); aim.copy(this.p).addScaledVector(f, 1.0).addScaledVector(UP, -2.6); quick = 6.5 }                                                                      // from above: the square rushes up
        else { const low = this.land ? ease(0, 1.2, this.land.t) : 0, fill = 1 - ease(.5, 1.3, this.open); goal.copy(this.p).addScaledVector(f, -6.4 * high + low * 2.2).addScaledVector(UP, 2.9 * high - low * 2.2 * high - fill * 2.6); aim.copy(this.p).addScaledVector(f, 1.6 * (1 - low)).addScaledVector(UP, .1 + low * .15 + fill * 1.9); quick = this.open < 1.3 ? 5 : 3.2 }
      }
      else { goal.copy(m.position).addScaledVector(this.right, 4).addScaledVector(this.flat, -4).addScaledVector(UP, 2.4); aim.copy(m.position) }
      if (fall && t < dt * 1.5 || !this.camOn) { c.copy(cam.position).addScaledVector(this.right, .8); look.copy(this.p || goal); this.camOn = true } const f = 1 - Math.exp(-dt * quick); c.lerp(goal, f); look.lerp(aim, 1 - Math.exp(-dt * 9)); if (this.state === 'chute') { const q = c.clone(); this.keepClear(q, .7, 1); c.copy(q); const gy = this.world.height(clamp(c.x, -40, 38), clamp(c.z, -32, 24)) + .5; if (c.y < gy) c.y = gy }
      if (this.state === 'chute') { const o = c.clone().sub(this.p), l = o.length() || 1; if (l < 3.6) c.addScaledVector(o, (3.6 - l) / l) }
      const q0 = cam.quaternion.clone(), p0 = cam.position.clone(), k = ease(0, 1, this.third); cam.position.copy(c); cam.up.set(0, 1, 0); cam.lookAt(look); cam.position.lerpVectors(p0, c, k); cam.quaternion.slerpQuaternions(q0, cam.quaternion.clone(), k); m.visible = m.visible && cam.position.distanceTo(m.position) > 1.9
      if (fall) { this.poleR += dt * 2.6; if (this.pole.position.y > .6 || !this.poleV) { this.poleV.y -= 9.8 * dt * (this.state === 'chute' && this.open < 0 ? .6 : 1); this.poleP.addScaledVector(this.poleV, dt * (this.state === 'chute' && this.open < 0 ? .6 : 1)); const y = this.world.height(clamp(this.poleP.x, -40, 38), clamp(this.poleP.z, -32, 24)) + .04; if (this.poleP.y < y) { this.poleP.y = y; this.poleR -= dt * 2.6; this.poleV.set(0, 0, 0) } } this.pole.position.copy(this.poleP); this.pole.rotation.set(this.poleR * .4, this.yaw + this.poleR * .5, this.poleP.y > 1 ? this.poleR : 0, 'YXZ'); this.pole.children.forEach((q, i) => q.visible = i === 0) }
    } else this.camOn = false
    { const base = cam.userData.fov || cam.fov, want = Math.min(104, base + this.kick * 17); if (Math.abs(cam.fov - want) > .05) { cam.fov += (want - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix() } if (this.kick > .3 && this.state === 'chute' && this.open < 0) { cam.rotateZ((Math.random() - .5) * .010 * this.kick); cam.rotateX((Math.random() - .5) * .008 * this.kick) } }
    if (shake) { cam.rotateZ((Math.random() - .5) * shake); cam.rotateX((Math.random() - .5) * shake) } if (this.tear && this.state === 'walk') cam.rotateZ(Math.sin(this.clock * 23) * .004)
  }
  poseChute(m, t) {
    if (this.land) {
      const l = this.land.t, L = this.land, soft = L.soft, roll = soft ? 0 : ease(.05, .95, l), d = soft ? Math.exp(-l * 3.2) * Math.min(1, l * 9) : Math.sin(clamp(l / 1.3, 0, 1) * Math.PI) ** .6, joy = L.hit || this.last ? ease(1.1, 1.6, l) : 0, sad = L.hit || this.last ? 0 : ease(1.2, 1.8, l), j = Math.abs(Math.sin(l * 6)) * .13 * joy, f = V(-Math.sin(this.head_), 0, -Math.cos(this.head_))
      m.position.copy(this.p).addScaledVector(f, soft ? 0 : 1.5 * ease(0, .95, l)); m.position.y = L.y + .95 - d * (soft ? .42 : .60) + j; m.rotation.set(soft ? -d * .5 : -roll * 6.283 - sad * .1, this.head_, 0, 'YXZ'); const tuck = soft ? 0 : d; m.pose([0, 1].map(i => [(-.4 - d * .6 - joy * 2.35) * (1 - tuck) - tuck * 1.2, .3 * (1 - sad * .5) + joy * .15, -.4 - d * .5 - tuck * 1.0]), [0, 1].map(i => [-d * 1.15 - tuck * .8 - .02, .08, d * 1.9 + tuck * .4 + .04]))
      this.chute.position.copy(this.p); this.chute.position.y = L.y + .9 - ease(.1, 1.5, l) * 1.0; this.chute.position.addScaledVector(f, ease(0, 1.5, l) * (soft ? 3.4 : 5.2)); this.chute.rotation.set(-ease(.1, 1.2, l) * .25, this.head_, 0, 'YXZ'); this.chute.land(this.clock, ease(.15, 1.5, l)); return
    }
    if (this.open < 0) {                                                     // tumbles over once, then lies flat on the wind
      const q = this.clock * 13, flat = ease(.75, 1.35, t), turn = this.last ? 0 : ease(.1, 1.0, t); m.rotation.set(-1.25 * flat - (1 - flat) * (this.last ? .2 : .5) - (this.last ? 0 : (turn - 1) * 0), this.spin + (((this.head_ - this.spin + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI) * flat, (this.last ? 0 : this.side * -6.2832 * turn) - this.u * .55 * flat, 'YXZ')
      const wave = (i, a) => Math.sin(q * a + i * 2.2); m.pose([0, 1].map(i => [-2.0 * flat - (1 - flat) * (1.4 + wave(i, .7) * .9) + wave(i, 1) * .10, .95 + wave(i, 1.3) * .09 + (i ? -1 : 1) * this.u * -.25, -.55 + wave(i, 1.1) * .12]), [0, 1].map(i => [.30 * flat - (1 - flat) * (.5 + wave(i, .6) * .7) + wave(i, .9) * .08, .30, .75 + wave(i, 1.2) * .10])); return
    }
    const o = this.open, k = ease(.3, .9, o), jerk = o > .62 ? Math.exp(-(o - .62) * 2.2) : 0, sw = Math.sin(o * 2.0) * .13 * Math.exp(-o * .3) - this.u * .46 - this.airGust * .10, back = -1.25 * (1 - k) + Math.sin((o - .62) * 5) * .55 * jerk + this.hold * -.14; m.rotation.set(back, this.head_, sw, 'YXZ')
    m.pose([0, 1].map(i => { const s = i ? 1 : -1, pull = clamp(this.u * s, 0, 1) * .8 + this.hold * .8; return [-2.65 * k - 2.0 * (1 - k) + pull * .5, .22 + (1 - k) * .7, -.45 - pull * 1.3] }), [0, 1].map(i => [-.30 * k + Math.sin(o * 2.2 + i * 1.7) * .13 - jerk * .75 - (1 - ease(.5, 2.2, this.alt)) * .45, .10, .45 + jerk * .5])); this.chute.position.copy(this.p); this.chute.rotation.set(back * .3 * k, this.head_, sw * 1.15, 'YXZ'); this.chute.fly(o, this.clock, clamp(clamp(-this.u, 0, 1) + this.hold, 0, 1), clamp(clamp(this.u, 0, 1) + this.hold, 0, 1), this.flutter)
  }
}
