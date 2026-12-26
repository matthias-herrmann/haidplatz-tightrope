// The Haidplatz for the browser: loads the generated buildings and draws them with two small shaders
// (walls + paving). Light does not cost anything at run time: visible sky and lamp glow come from a baked 3D map.
import * as T from '../vendor/three.min.js'

const FILES = { city: ['city.glb', 3129], props: ['props.glb', 18], tex: ['tex.jpg', 838], light: ['light.png', 322], cobC: ['cobble_c.jpg', 319], cobN: ['cobble_n.jpg', 315], slabC: ['slab_c.jpg', 286], slabN: ['slab_n.jpg', 247], walls: ['walls.png', 208], traces: ['traces.jpg', 206], man: ['manhole.png', 179], square: ['square.json', 108] }

export const U = {                                        // shared by every material
  uTime: { value: 0 }, uTex: { value: null }, uLight: { value: null }, uNoise: { value: null }, uWalls: { value: null }, uTraces: { value: null },
  uSnow: { value: .95 }, uExposure: { value: .84 }, uFog: { value: .0074 }, uLamp: { value: 1 }, uSkyRot: { value: 0 }
}

const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform sampler3D uLight; uniform sampler2D uNoise; uniform float uTime, uSnow, uExposure, uFog, uLamp;
float n2(vec2 p) { return texture(uNoise, (p + .5) / 256.).r; }
const vec3 ZEN = vec3(.235, .290, .375), HOR = vec3(.455, .520, .610), SNOW = vec3(.68, .735, .82);
vec3 sky(vec3 d) {
  float h = clamp(d.y, 0., 1.); vec2 q = d.xz / (h + .22); float c = n2(q * 9. + uTime * .06) * .5 + n2(q * 21. - uTime * .05) * .3 + n2(q * 47.) * .2;
  return mix(HOR, mix(ZEN, HOR * 1.03, smoothstep(.30, .74, c) * .75), smoothstep(-.02, .42, d.y));
}
vec2 baked(vec3 P, vec3 N) {                               // x = share of open sky, y = lamp light
  vec3 q = (P + N * .55 - vec3(-56., -1., -36.)) / vec3(96., 36., 64.5); vec3 e = min(q, 1. - q); float inb = smoothstep(0., .02, min(min(e.x, e.z), 1.));
  vec2 v = texture(uLight, clamp(q, .004, .996)).rg; v.y *= v.y * 3.; float far = mix(.55, 1., smoothstep(1., 15., P.y)); return mix(vec2(far, 0.), v, inb * step(q.y, 1.2));
}
vec3 lit(vec3 alb, vec3 N, vec2 b) {
  float v = b.x; vec3 up = mix(HOR * .92, ZEN * 1.5 + .06, .5), dn = SNOW * .40; vec3 amb = mix(dn * (.35 + .65 * v), up * (.13 + .95 * v), N.y * .5 + .5);
  amb += vec3(.30, .33, .37) * max(dot(N, normalize(vec3(-.55, .62, .35))), 0.) * v * v * .55;
  return alb * (amb + vec3(1., .56, .23) * b.y * 1.25 * uLamp);
}
vec3 finish(vec3 c, vec3 P) {
  vec3 d = P - cameraPosition; float l = length(d); float f = 1. - exp(-pow(l * uFog, 1.45)); c = mix(c, mix(HOR, sky(d / l), .35), f * .97);
  c *= uExposure; c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.12); return pow(c, vec3(1. / 2.2)) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) - .5) / 255.;
}`

const cityV = /* glsl */`
in vec4 _tint; in vec4 _layer; out vec3 vP, vN; out vec2 vUv; out vec4 vT; flat out float vL, vS;
void main() {
  vec4 w = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
  w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
  #endif
  w = modelMatrix * w; vP = w.xyz; n = mat3(modelMatrix) * n; vN = dot(normal, normal) < .1 ? vec3(0.) : normalize(n); vUv = uv; vT = _tint; vL = _layer.x; vS = _layer.y; gl_Position = projectionMatrix * viewMatrix * w;
}`
const cityF = COMMON + /* glsl */`
in vec3 vP, vN; in vec2 vUv; in vec4 vT; flat in float vL, vS; out vec4 o;
void main() {
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec3 N = dot(vN, vN) < .1 ? normalize(cross(dx, dy)) : normalize(vN); float dist = length(vP - cameraPosition);
  vec3 tint = vT.rgb * vT.rgb * 1.6; float glow = vT.a * 4.; bool wall = vL > .5 && vL < 1.5 || vL > 14.5; vec2 uv = vUv; vec3 a = abs(N);
  if (vL < 3.5 || vL > 14.5) uv = (a.y > .7 ? vP.xz : a.x > a.z ? vec2(vP.z, -vP.y) : vec2(vP.x, -vP.y)) * (wall ? .40 : .62);
  vec3 t = texture(uTex, vec3(uv, vL)).rgb; vec3 alb = tint * t; vec2 b = baked(vP, N);
#ifdef GLASS
  float lead = vL > 12.5 && vL < 13.5 ? smoothstep(.25, .75, t.r) : 0.; vec3 V = normalize(cameraPosition - vP), R = reflect(-V, N); float fr = pow(1. - clamp(dot(N, V), 0., 1.), 4.);
  vec3 g = mix(sky(vec3(R.x, abs(R.y) * .6 + .1, R.z)) * (.05 + .34 * fr) * (.3 + .7 * b.x), vec3(.02), lead) + tint * glow; o = vec4(finish(g, vP), max(lead * .92, .26 + .4 * fr + step(.01, glow) * .3)); return;
#endif
  if (wall) {                                               // patina of old plaster: cloudy tone, rain streaks, darker foot; moderate wear
    vec2 h = a.x > a.z ? vP.zy : vP.xy; float m = n2(h * .55) * .55 + n2(h * 1.9 + 40.) * .3 + n2(h * 7.) * .15, s = n2(vec2(h.x * 4.2, h.y * .22 + 9.)); alb *= mix(.76, 1.20, m) * mix(1., .84, smoothstep(.55, .85, s) * .7);
    alb *= mix(vec3(.70, .70, .72), vec3(1.), smoothstep(-.1, 1.5, vP.y - .5 + m * .5));
    if (dist < 26.) { float bm = (t.r + m * .5) * .030; vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(bm) * r1 + dFdy(bm) * r2); N = normalize(mix(N, normalize(abs(det) * N - g), 1. - dist / 26.)); }
  }
  float fine = n2(vP.xz * 26.) * .6 + n2(vP.xz * 61.) * .4, big = n2(vP.xz * .5), mid = n2(vP.xz * 3.1); float up = smoothstep(.30, .62, N.y + (mid - .5) * .16 + (fine - .5) * .2);
  up *= mix(1., smoothstep(.18, .60, big * .55 + mid * .25 + fine * .42), smoothstep(.98, .70, N.y) * .85) * smoothstep(.16, .42, b.x) * uSnow * step(glow, .01) * (1. - vS);
  alb = mix(alb, SNOW * (.94 + .1 * fine), up); o = vec4(finish(lit(alb, N, b) + tint * t * glow * 1.15, vP), 1.);
}`

const groundV = `out vec3 vP; out vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`
const groundF = COMMON + /* glsl */`
uniform sampler2D cobC, cobN, slabC, slabN, uWalls, uTraces, uMan; in vec3 vP, vN; out vec4 o;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 P = vP.xz, p = P + (vec2(n2(P * .35), n2(P * .35 + 40.)) - .5) * .34, dx = dFdx(P), dy = dFdy(P); float dist = length(vP - cameraPosition);
  vec2 wuv = (P + vec2(56., 36.)) / vec2(96., 64.); bool on = all(greaterThan(wuv, vec2(.004))) && all(lessThan(wuv, vec2(.996))); vec3 wl = texture(uWalls, wuv).rgb; float sd = on ? wl.r * 5. - 1. : 4.; vec2 wN = on ? normalize(wl.gb * 2. - 1. + 1e-4) : vec2(0., 1.), wU = vec2(-wN.y, wN.x);
  if ((sd < -.10 || P.x > 36.) && P.x > 32.3 && P.x < 49. && P.y > (P.x > 39.8 ? -6.6 : -2.15) && P.y < (P.x > 39.8 ? 5.8 : 1.35)) discard;
  // laying pattern: ring round the fountain, slabs along the houses, panels divided by drainage courses, repaired patches
  vec2 aU = vec2(.979, .205), aV = vec2(-aU.y, aU.x), fc = p - vec2(-2.9, -5.5); float fr = length(fc), scale = 1., cell = .31, band = sd - .13; vec2 Ud = aU, V = aV, uv; bool slab = false, patch_ = false;
  if (fr < 6.05) { vec2 e = fc / fr; Ud = vec2(-e.y, e.x); V = e; float an = atan(fc.y, fc.x) / 6.28318; slab = fr > 5.62; uv = slab ? vec2(an * 9., (fr - 5.62) * .25 + .315) : vec2(an * 8., fr * .25 + .13); }
  else if (band < 2.5) { Ud = wU; V = wN; uv = vec2(dot(p, Ud), dot(p, V)) * .25; slab = true; cell = .77; }
  else {
    vec2 q = vec2(dot(p, aU), dot(p, aV)), gs = vec2(13.7, 8.3), gi = floor(q / gs), gf = q - gi * gs, ed = min(gf, gs - gf); cell = h2(gi + 3.);
    if (min(ed.x, ed.y) < .21) { bool al = ed.y < ed.x; if (!al) { Ud = aV; V = aU; } uv = al ? vec2(q.x, gf.y < 1. ? gf.y + .21 : gf.y - gs.y + .21) * .25 : vec2(q.y, gf.x < 1. ? gf.x + .21 : gf.x - gs.x + .21) * .25; uv.y += .1875; slab = true; }
    else {
      float a = (cell - .5) * .42 + (h2(gi + 9.) > .72 ? 1.5708 : 0.), c = cos(a), s = sin(a); Ud = aU * c + aV * s; V = vec2(-Ud.y, Ud.x); scale = mix(.86, 1.22, h2(gi + 21.)); slab = h2(gi + 14.) > .80;
      vec2 rs = vec2(3.1, 2.3), ri = floor((q + 31.) / rs), rf = fract((q + 31.) / rs);
      if (h2(ri + 50.) < .075 && min(min(rf.x, 1. - rf.x) * rs.x, min(rf.y, 1. - rf.y) * rs.y) > .10 + .12 * n2(p * 3.)) { vec2 t = Ud; Ud = V; V = -t; scale = .80; slab = false; patch_ = true; cell = h2(ri + 60.); }
      uv = vec2(dot(p, Ud), dot(p, V)) / (4. * scale) + vec2(cell * 7.3, cell * 3.1);
    }
  }
  float k = .25 / scale; vec2 gx = vec2(dot(dx, Ud), dot(dx, V)) * k, gy = vec2(dot(dy, Ud), dot(dy, V)) * k; float shade = 1.;
#ifdef DEPTH
  if (dist < 15. && sd > .12 && fr > 6.05) {                // look down into the joints (parallax)
    vec3 vd = normalize(cameraPosition - vP); vec2 vt = vec2(dot(vd.xz, Ud), dot(vd.xz, V)) / max(vd.y, .18) * .046 * (1. - smoothstep(8., 15., dist)) * k; float lod = max(0., log2(max(length(gx), length(gy)) * 1024.)), lay = 1., hh = 0., ph = 0.; vec2 q = uv;
    for (int i = 0; i < 10; i++) { hh = slab ? textureLod(slabN, q, lod).b : textureLod(cobN, q, lod).b; hh = min(hh * 1.1, 1.); if (hh >= lay) break; ph = hh; lay -= .1; q = uv - vt * (1. - lay); }
    float a = hh - lay, bb = lay + .1 - ph, w = clamp(a / max(a + bb, 1e-4), 0., 1.); uv -= vt * (1. - lay - .1 * w);
    float hq = slab ? textureLod(slabN, uv, lod + 3.5).b : textureLod(cobN, uv, lod + 3.5).b, h0 = slab ? textureLod(slabN, uv, lod).b : textureLod(cobN, uv, lod).b; shade = clamp(1. + (h0 - hq) * 1.1, .35, 1.15);
  }
#endif
  vec3 col = slab ? textureGrad(slabC, uv, gx, gy).rgb : textureGrad(cobC, uv, gx, gy).rgb, nh = slab ? textureGrad(slabN, uv, gx, gy).rgb : textureGrad(cobN, uv, gx, gy).rgb; vec2 nt = nh.rg * 2. - 1.; float h = nh.b * 1.06, mac = n2(p * .13), stone = smoothstep(.10, .30, h);
  col *= mix(vec3(.90, .95, 1.06), vec3(1.12, 1., .86), smoothstep(.3, .7, .6 * cell + .5 * mac)) * mix(.84, 1.14, h2(vec2(cell * 91., 4.))) * (patch_ ? .82 : 1.) * shade * mix(.55, 1., smoothstep(0., .5, h)); col *= 1. - .18 * smoothstep(.52, .78, n2(p * .55 + 7.));
  // manhole covers
  vec2 m1 = P - MAN1, m2 = P - MAN2; vec2 mm = dot(m1, m1) < dot(m2, m2) ? m1 : m2; float man = 0.; if (dot(mm, mm) < .2) { vec4 mt = texture(uMan, mm / .86 + .5); man = mt.a * step(length(mm), .42); col = mix(col, mt.rgb * mt.rgb * .8, man); }
  // thin mortar edge at the walls, stone floor indoors
  float edge = .13 + .1 * (n2(P * 5.) - .5), kerb = smoothstep(edge + .025, edge - .025, sd), inside = smoothstep(-.36, -.42, sd); vec2 fl = fract(vec2(dot(P, wU), sd) / .62); float fj = smoothstep(.02, .008, min(min(fl.x, 1. - fl.x), min(fl.y, 1. - fl.y)));
  col = mix(col, mix(vec3(.26, .25, .235) * (.7 + .5 * n2(P * 21.)), vec3(.13, .135, .14) * (1. - .4 * fj), inside), kerb); h = mix(h, .62, kerb);
  // snow: fills joints, drifts to walls and fountain, worn away on the paths; steps pack it grey
  vec2 tr = on ? texture(uTraces, wuv).rg : vec2(.25, 0.); float fine = n2(P * 55.) * .5 + n2(P * 23.) * .5, cover = .47 + .42 * n2(p * .42 + 13.) + .24 * n2(p * 1.7 + 3.) + .38 * smoothstep(1.7, 0., max(sd, 0.)) + .34 * smoothstep(5., 3.75, fr) - .5 * tr.r - .1; cover *= uSnow * (1. - inside) * 1.12;
  float pr = tr.g; cover *= 1. - .3 * pr; float sn = smoothstep(-.10, .12, cover - h * .86 + (fine - .5) * .09 + .04) * (1. - man * .85), pk = pr * smoothstep(.10, .34, cover) * (1. - .75 * tr.r) * .92; sn = max(sn, pk);
  vec2 g = nt * 1.3 * (1. - kerb); vec3 N = normalize(vec3(Ud.x, 0., Ud.y) * g.x - vec3(V.x, 0., V.y) * g.y + vec3(0., 1., 0.)); vec3 sw = normalize(vec3((n2(P * 9.) - .5) * .5, 1., (n2(P * 9. + 31.) - .5) * .5) + vec3(wN.x, 0., wN.y) * .9 * smoothstep(.3, 0., sd) + vec3(N.x, 0., N.z) * .6);
  N = normalize(mix(N, sw, sn)); col = mix(col, SNOW * (.92 + .12 * fine) * mix(vec3(1.), vec3(.66, .69, .74), tr.r * .35) * mix(vec3(1.), vec3(.40, .42, .46), pk), sn);
  vec2 b = baked(vP + vec3(0., .3, 0.), vec3(0., 1., 0.)); vec3 V3 = normalize(cameraPosition - vP); float spec = pow(clamp(1. - dot(N, V3), 0., 1.), 5.) * .16 * (1. - sn) * b.x;
  o = vec4(finish(lit(col, N, b) + sky(reflect(-V3, N)) * spec, vP), 1.);
}`

export const material = (glass = false) => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, vertexShader: cityV, fragmentShader: cityF, transparent: glass, depthWrite: !glass, defines: glass ? { GLASS: 1 } : {}, side: T.DoubleSide })
export const mat = material(), matGlass = material(true)


// Hemp rope: three twisted strands with fine yarns, dark grooves, loose snow on top. Pattern is fixed to the rope, not to the camera.
export const ropeMat = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uWear: { value: 0 } }, side: T.DoubleSide,
  vertexShader: `in vec2 along; out vec3 vP, vN; out vec2 vA; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vA = along; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: COMMON + `uniform float uWear; in vec3 vP, vN; in vec2 vA; out vec4 o;
  void main() {
    vec3 N = normalize(vN); float dist = length(vP - cameraPosition), t = vA.x * 3. + vA.y / .115, w = fwidth(t), near = 1. - smoothstep(.28, .75, w); float s = fract(t) * 2. - 1., id = floor(t), h = sqrt(max(0., 1. - s * s));
    N = normalize(N + near * s * .85 * normalize(dFdx(vP) * dFdx(t) + dFdy(vP) * dFdy(t) + 1e-7));
    float y = sin((s * 5.5 - vA.y * 95.) * 1.6) * .5 + .5, fade = 1. - smoothstep(1.5, 5., dist), g = n2(vec2(vA.x * 40., vA.y * 60.)), big = n2(vec2(vA.y * 1.3, 7.)), mid = n2(vec2(vA.x * 9., vA.y * 9.));
    vec3 c = mix(vec3(.105, .052, .018), vec3(.36, .215, .092), .25 + .55 * mix(.5, y, fade * near) * (.6 + .8 * g)) * mix(.72, 1.18, big); c *= mix(.72, mix(.22, 1.05, smoothstep(.0, .75, h)), near);
    c *= mix(.42, 1., smoothstep(-.8, .7, vN.y)); vec2 b = vec2(.92, 0.); b = max(baked(vP + vec3(0., .4, 0.), vec3(0., 1., 0.)), vec2(.55, 0.));
    float up = smoothstep(.62, .98, vN.y) * smoothstep(.62, .84, mid * .55 + big * .45 + (1. - h) * .28 * near) * uSnow; c = mix(c, SNOW * .80, up * .62);
    vec3 L = lit(c, N, b), P2 = cameraPosition + (vP - cameraPosition) * .42; o = vec4(finish(L, P2), 1.);     // less haze than the houses, so the rope always stands out
  }` })

export async function load(progress) {
  const total = Object.values(FILES).reduce((s, f) => s + f[1], 0) * 1024; let got = 0; const raw = {}
  await Promise.all(Object.entries(FILES).map(async ([k, [f]]) => {
    const r = await fetch('assets/' + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); const rd = r.body.getReader(), parts = []
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress(Math.min(.97, got / total)) }
    raw[k] = new Blob(parts, { type: f.endsWith('jpg') ? 'image/jpeg' : f.endsWith('png') ? 'image/png' : '' })
  }))
  const bmp = k => createImageBitmap(raw[k], { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const pixels = async k => { const b = await bmp(k), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x }
  const tex = async (k, srgb, wrap = true) => { const t = new T.Texture(await bmp(k)); t.flipY = false; t.wrapS = t.wrapT = wrap ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t }
  { const x = await pixels('tex'), n = 512, d = new Uint8Array(n * n * 4 * 16); for (let i = 0; i < 16; i++) d.set(x.getImageData(i % 4 * n, (i >> 2) * n, n, n).data, i * n * n * 4)
    const t = new T.DataArrayTexture(d, n, n, 16); t.format = T.RGBAFormat; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uTex.value = t }
  { const NX = 128, NY = 48, NZ = 86, a = (await pixels('light')).getImageData(0, 0, NX * 8, NZ * 6).data, d = new Uint8Array(NX * NY * NZ * 2)          // three wants x, then y, then z
    for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const s = (((y >> 3) * NZ + z) * NX * 8 + (y & 7) * NX + x) * 4, q = ((z * NY + y) * NX + x) * 2; d[q] = a[s]; d[q + 1] = a[s + 1] }
    const t = new T.Data3DTexture(d, NX, NY, NZ); t.format = T.RGFormat; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uLight.value = t }
  { const n = 256, d = new Uint8Array(n * n * 4); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s & 255 } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uNoise.value = t }
  const wp = (await pixels('walls')).getImageData(0, 0, 1200, 800).data, walls = await tex('walls', false, false); walls.generateMipmaps = false; walls.minFilter = T.LinearFilter
  const sq = JSON.parse(await raw.square.text()), G = sq.ground
  const height = (x, z) => { const u = Math.min(Math.max(x - sq.x0, 0), sq.nx - 1.001), v = Math.min(Math.max(z - sq.z0, 0), sq.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, g = (i, j) => G[j * sq.nx + i]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b }
  const wall = (x, z) => { const u = (x + 56) / 96 * 1200 - .5, v = (z + 36) / 64 * 800 - .5; if (u < 1 || v < 1 || u > 1197 || v > 797) return { d: -1, x: -x, z: -z }; const o = ((v | 0) * 1200 + (u | 0)) * 4; return { d: wp[o] / 51 - 1, x: wp[o + 1] / 127.5 - 1, z: wp[o + 2] / 127.5 - 1 } }

  const scene = new T.Scene(), ldr = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder), parse = async k => (await ldr.parseAsync(await raw[k].arrayBuffer(), '')).scene
  const city = await parse('city'), props = await parse('props'); city.traverse(m => { if (!m.isMesh) return; const g = m.name.endsWith('_glass') || m.parent.name.endsWith('_glass'); m.material = g ? matGlass : mat; m.renderOrder = g ? 2 : 0; m.matrixAutoUpdate = false; m.updateMatrix() }); scene.add(city)
  const prop = {}; props.traverse(m => { if (m.isMesh) { const g = m.geometry.clone(); m.updateWorldMatrix(true, false); prop[(m.parent.name && m.parent !== props ? m.parent.name : m.name).replace(/^i_|_main$/g, '')] = { g, m: m.matrixWorld.clone() } } })
  const spread = (k, list) => { const im = new T.InstancedMesh(prop[k].g, mat, list.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1); list.forEach((p, i) => { M.compose(new T.Vector3(p[0], p[1], p[2]), q.setFromAxisAngle(up, p[3]), one).multiply(prop[k].m); im.setMatrixAt(i, M) }); im.frustumCulled = false; scene.add(im) }
  spread('table', sq.tables); spread('chair', sq.chairs); spread('umbrella', sq.umbrellas); spread('tree', sq.trees)

  { const g = new T.BufferGeometry(), p = new Float32Array(sq.nx * sq.nz * 3), ix = []; for (let j = 0; j < sq.nz; j++) for (let i = 0; i < sq.nx; i++) { const o = j * sq.nx + i; p.set([sq.x0 + i, G[o], sq.z0 + j], o * 3); if (i < sq.nx - 1 && j < sq.nz - 1) ix.push(o, o + sq.nx, o + sq.nx + 1, o, o + sq.nx + 1, o + 1) } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals()
    const gm = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: groundV, fragmentShader: groundF, defines: { DEPTH: 1, MAN1: 'vec2(4.0, 7.0)', MAN2: 'vec2(21.0, -6.0)' }, uniforms: { ...U, cobC: { value: await tex('cobC', true) }, cobN: { value: await tex('cobN') }, slabC: { value: await tex('slabC', true) }, slabN: { value: await tex('slabN') }, uWalls: { value: walls }, uTraces: { value: await tex('traces', false, false) }, uMan: { value: await tex('man', false, false) } } })
    const m = new T.Mesh(g, gm); m.frustumCulled = false; m.renderOrder = 1; scene.add(m) }

  const dome = new T.Mesh(new T.SphereGeometry(400, 24, 16), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: 'out vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }', fragmentShader: COMMON + 'in vec3 vP; out vec4 o; void main() { vec3 c = sky(normalize(vP - cameraPosition)); c *= uExposure; c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.); o = vec4(pow(c, vec3(1. / 2.2)) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) - .5) / 255., 1.); }' })); dome.renderOrder = 1.5; dome.frustumCulled = false; scene.add(dome)

  const NF = 2600, fp = new Float32Array(NF * 3).map(() => Math.random()), fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); const wind = { value: new T.Vector3() }, px = { value: 1 }
  const flakes = new T.Points(fg, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uDrift: wind, uPx: px }, vertexShader: `uniform vec3 uDrift; uniform float uTime, uPx; out float a; void main() { vec3 B = vec3(26., 22., 26.), q = position; vec3 w = q * B + uDrift * (.8 + .4 * q.y) + vec3(sin(uTime * .9 + q.y * 40.) * .35, -uTime * (.8 + q.x * .7), cos(uTime * .7 + q.x * 40.) * .35); w = mod(w - cameraPosition, B) - B * .5 + cameraPosition; vec4 v = viewMatrix * vec4(w, 1.); float d = -v.z; gl_Position = projectionMatrix * v; gl_PointSize = clamp((.55 + q.z * .8) * uPx * 24. / max(d, .1), 1.2, uPx * 9.); a = smoothstep(.9, 2.6, d) * (1. - smoothstep(9., 13., d)) * .85; }`, fragmentShader: 'precision mediump float; in float a; out vec4 o; void main() { float r = length(gl_PointCoord - .5); o = vec4(.90, .93, .97, a * smoothstep(.5, .22, r)); }' })); flakes.frustumCulled = false; flakes.renderOrder = 3; scene.add(flakes)
  const galeWind = { value: new T.Vector3() }, gp = { value: 1 }, gale = new T.Points(fg, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uDrift: galeWind, uPx: gp, uK: { value: 0 } }, vertexShader: `uniform vec3 uDrift; uniform float uPx, uK; out float a; void main() { vec3 B = vec3(11., 9., 11.), q = position.yzx; vec3 w = q * B + uDrift * (.75 + .5 * q.x); w = mod(w - cameraPosition, B) - B * .5 + cameraPosition; vec4 v = viewMatrix * vec4(w, 1.); float d = -v.z; gl_Position = projectionMatrix * v; gl_PointSize = clamp((.5 + q.z) * uPx * 34. / max(d, .1), 1.5, uPx * 22.); a = smoothstep(.35, 1.2, d) * (1. - smoothstep(4., 5.5, d)) * uK; }`, fragmentShader: 'precision mediump float; in float a; out vec4 o; void main() { float r = length(gl_PointCoord - .5); o = vec4(.86, .89, .94, a * smoothstep(.5, .1, r)); }' })); gale.frustumCulled = false; gale.renderOrder = 5; gale.visible = false; scene.add(gale)
  progress(1); return { scene, height, wall, data: sq, dome, wind: wind.value, px, gale, galeWind: galeWind.value, galePx: gp }
}

// Simple parts for moving things, drawn with the same light as the houses.
export function part(geo, color, { layer = 0, glow = 0, smooth = false } = {}) {
  const n = geo.attributes.position.count, c = new T.Color(color), t = new Uint8Array(n * 4), l = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { t.set([c.r, c.g, c.b].map(v => Math.sqrt(Math.min(1, v / 1.6)) * 255), i * 4); t[i * 4 + 3] = glow / 4 * 255; l[i * 4] = layer; l[i * 4 + 1] = 1 }
  if (!smooth) geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('_tint', new T.BufferAttribute(t, 4, true)); geo.setAttribute('_layer', new T.BufferAttribute(l, 4)); return new T.Mesh(geo, mat)
}
export { T }
