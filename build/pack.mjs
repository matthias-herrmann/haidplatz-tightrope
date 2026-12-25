// Simplifies the collected meshes and writes them as meshopt-compressed glTF for the game.
import fs from 'node:fs'; import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'; import { Document, NodeIO } from '@gltf-transform/core'; import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
await MeshoptSimplifier.ready; await MeshoptEncoder.ready
const meta = JSON.parse(fs.readFileSync('tmp/meta.json')), W = 13
const rd = (n, e, T) => { const b = fs.readFileSync(`tmp/${n}.${e}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const TARGET = { waag_main: .22, south_main: .36, north_main: .26, palace_main: .36, fountain_main: .10, iron_main: .26, city_main: .34 }
const ERR = { waag_main: 1, south_main: 1, north_main: 1, palace_main: 1, iron_main: 3, city_main: .5 }
// Flat facets need no stored normal (the shader derives it), so neighbouring facets can share vertices. Only carved stone keeps smooth normals.
const SMOOTH = new Set([2, 9, 10, 12])
function piece(name) {
  const V = rd(name, 'v', Float32Array), I = rd(name, 'i', Uint32Array), n = V.length / W, map = new Map(), rm = new Uint32Array(n); let m = 0; const src = [], carved = name === 'fountain_main'
  for (let k = 0; k < n; k++) { const o = k * W, l = V[o + 11]; if (!(carved && SMOOTH.has(l)) && l !== 12) V[o + 3] = V[o + 4] = V[o + 5] = 0; if (l < 4 || l === 15) V[o + 6] = V[o + 7] = 0 } // plain walls and stone are mapped from world position in the shader
  for (let k = 0; k < n; k++) { const o = k * W, s = [0, 1, 2].map(i => Math.round(V[o + i] * 1000)) + ',' + [3, 4, 5].map(i => Math.round(V[o + i] * 7)) + ',' + [6, 7].map(i => Math.round(V[o + i] * 500)) + ',' + [8, 9, 10].map(i => Math.round(V[o + i] * 30)) + ',' + V[o + 11] + ',' + V[o + 12]; let q = map.get(s); if (q === undefined) { q = m++; map.set(s, q); src.push(k) } rm[k] = q }
  let idx = I.map(i => rm[i]); const pos = new Float32Array(m * 3), at = new Float32Array(m * 8)
  src.forEach((k, q) => { const o = k * W; for (let i = 0; i < 3; i++) { pos[q * 3 + i] = V[o + i]; at[q * 8 + i] = V[o + 3 + i]; at[q * 8 + 5 + i] = V[o + 8 + i] } at[q * 8 + 3] = V[o + 6]; at[q * 8 + 4] = V[o + 7] })
  const t = TARGET[name]
  if (t && carved) { const [r] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 8, [.04, .04, .04, .02, .02, .2, .2, .2], null, Math.floor(idx.length * t / 3) * 3, meta[name].err * 3, ['ErrorAbsolute', 'Prune', 'Permissive']); idx = r }
  else if (t) {   // each material and colour on its own, so no triangle can ever stretch from a roof onto a wall
    const groups = new Map(); for (let k = 0; k < idx.length; k += 3) { const o = src[idx[k]] * W, key = V[o + 11] + ',' + [8, 9, 10, 12].map(i => Math.round(V[o + i] * 24)); let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(idx[k], idx[k + 1], idx[k + 2]) }
    const out = []; for (const g of groups.values()) { const [r] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(g), pos, 3, at, 8, [0, 0, 0, .02, .02, .1, .1, .1], null, 0, meta[name].err * ERR[name], ['ErrorAbsolute', 'Sparse']); for (const v of r) out.push(v) }
    idx = Uint32Array.from(out) }
  if (t) console.log(name, I.length / 3 | 0, '->', idx.length / 3 | 0)
  // drop unused vertices
  const [re, cnt] = MeshoptEncoder.reorderMesh(idx, true, true); const out = new Float32Array(cnt * W); for (let q = 0; q < m; q++) if (re[q] !== 0xffffffff) out.set(V.subarray(src[q] * W, src[q] * W + W), re[q] * W)
  return { V: out, I: idx, n: cnt }
}
function write(file, names) {
  const doc = new Document(), buf = doc.createBuffer(), sc = doc.createScene(); let tris = 0, verts = 0
  doc.createExtension(KHRMeshQuantization).setRequired(true); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  for (const nm of names) {
    const { V, I, n } = piece(nm), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], V[k * W + i]); hi[i] = Math.max(hi[i], V[k * W + i]) }
    const c = lo.map((l, i) => (l + hi[i]) / 2), s = Math.max(...lo.map((l, i) => (hi[i] - l) / 2)), P = new Int16Array(n * 3), N = new Int8Array(n * 3), U = new Float32Array(n * 2), T = new Uint8Array(n * 4), L = new Uint8Array(n * 4)
    for (let k = 0; k < n; k++) { const o = k * W; for (let i = 0; i < 3; i++) { P[k * 3 + i] = Math.round((V[o + i] - c[i]) / s * 32767); N[k * 3 + i] = Math.round(Math.max(-1, Math.min(1, V[o + 3 + i])) * 127); T[k * 4 + i] = Math.round(Math.sqrt(Math.min(1, V[o + 8 + i] / 1.6)) * 255) } U[k * 2] = Math.round(V[o + 6] * 512) / 512; U[k * 2 + 1] = Math.round(V[o + 7] * 512) / 512; T[k * 4 + 3] = Math.round(V[o + 12] / 4 * 255); L[k * 4] = V[o + 11] }
    const A = (a, t, nz = false) => doc.createAccessor().setArray(a).setType(t).setNormalized(nz).setBuffer(buf)
    const pr = doc.createPrimitive().setIndices(A(n < 65535 ? new Uint16Array(I) : new Uint32Array(I), 'SCALAR')).setAttribute('POSITION', A(P, 'VEC3', true)).setAttribute('NORMAL', A(N, 'VEC3', true)).setAttribute('TEXCOORD_0', A(U, 'VEC2')).setAttribute('_TINT', A(T, 'VEC4', true)).setAttribute('_LAYER', A(L, 'VEC4'))
    sc.addChild(doc.createNode(nm.replace('_main', '').replace(/^i_/, '')).setMesh(doc.createMesh(nm).addPrimitive(pr)).setTranslation(c).setScale([s, s, s])); tris += I.length / 3; verts += n
  }
  return new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(file, doc).then(() => console.log(file, 'triangles', tris | 0, 'vertices', verts, (fs.statSync(file).size / 1e6).toFixed(2), 'MB'))
}
const k = Object.keys(meta); await write('public/assets/city.glb', k.filter(n => !n.startsWith('i_'))); await write('public/assets/props.glb', k.filter(n => n.startsWith('i_')))

