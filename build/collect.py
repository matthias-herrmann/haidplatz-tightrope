#!/usr/bin/env python3
"""Collects the generated glTF buildings of the Haidplatz for the web game:
  tmp/*.npy      geometry per piece (position, normal, uv, tint, layer, glow) for build/pack.mjs
  assets/tex.jpg surface textures (4 x 4 cells of 512 px = layers of one texture array), cobble/slab maps, wall and trace maps
  assets/light.png  baked 3D light map: R = visible sky, G = lamp light (0.75 m grid), ray traced with Embree
Run from the folder that holds nw/, sqout/, src/ and fg/ (see README)."""
import json, struct, sys, os, zlib, numpy as np, cv2
R = sys.argv[1] if len(sys.argv) > 1 else '..'; T = 'tmp'; O = 'public/assets'; lin = lambda c: np.where(np.asarray(c) > .04045, ((np.asarray(c, float) + .055) / 1.055) ** 2.4, np.asarray(c, float) / 12.92)
LAYERS = ['white', 'plaster', 'stone', 'sandstone', 'roofa', 'roofb', 'roofc', 'wood', 'ashlar', 'granite', 'panels', 'step', 'relief', 'lead', 'curtain', 'cream']; L = {n: i for i, n in enumerate(LAYERS)}
S = f'{R}/nw/out/tex/'; P = f'{R}/sqout/ptex/'
SRC = dict(plaster=S + 'plaster_neutral.jpg', stone=S + 'stone_color.jpg', sandstone=S + 'sandstone_color.jpg', roofa=S + 'roof_range_color.jpg', roofb=S + 'roof_tower_color.jpg', ashlar=P + 'ashlar_color.jpg', granite=P + 'granite_color.jpg', panels=P + 'panels_color.jpg', step=P + 'step_color.jpg', relief=S + 'relief_color.jpg', cream=P + 'cream_neutral.jpg')
city = open(f'{R}/fg/haidplatz.glb', 'rb').read(); n = struct.unpack('<I', city[12:16])[0]; CJ = json.loads(city[20:20 + n]); CB = city[28 + n:]
def cimg(name):
    i = [k for k in CJ['images'] if name in k['name']][0]; v = CJ['bufferViews'][i['bufferView']]; return cv2.imdecode(np.frombuffer(CB, np.uint8, v['byteLength'], v.get('byteOffset', 0)), 1)
grid = np.full((2048, 2048, 3), 255, np.uint8); MEAN = {}
for k, n in enumerate(LAYERS):
    if n in SRC: im = cv2.imread(SRC[n])
    elif n == 'roofc': im = cimg('RoofingTiles014B_4K-JPG_Color')
    elif n == 'wood': im = cimg('Planks023A_2K-JPG_Color')
    elif n == 'curtain': im = cimg('curtain_e304a8f3')
    elif n == 'lead': im = np.dstack([cv2.imread(S + 'glass_lead.png', -1)[..., 3]] * 3)
    else: continue
    im = cv2.resize(im, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32)
    if n in ('plaster', 'cream', 'curtain'): im = np.clip(im / im.mean((0, 1)) * 205, 0, 255)            # neutral: the colour comes from the building
    grid[k // 4 * 512:k // 4 * 512 + 512, k % 4 * 512:k % 4 * 512 + 512] = im
cv2.imwrite(f'{O}/tex.jpg', grid, [1, 86]); NEU = 1 / lin(205 / 255)
MAP = dict(plaster_front='plaster', plaster='plaster', stone='stone', ashlar='ashlar', sandstone='sandstone', roof_range='roofa', roof_tower='roofb', roof_dark='roofa', relief='relief', slabs='granite', granite='granite', step='step', panels='panels', lime='stone', wood='white', wood2='white',
           pl_base_A='plaster', pl_base_B='plaster', pl_base_C='plaster', pl_base_D='plaster', trim_sand='stone', trim_white='stone', trim_grey='stone', stone_red='sandstone', door='wood', frame_dark='wood', roof='roofc', roof_b='roofc', pl_ash='cream', curtain='curtain', curtain_lit='curtain')
GLOW = dict(lamp=3.6, room_lit=1.0, curtain_lit=1.15, room_shop=.30, court=.40, plaster_in=.22, lantern_glass=.55)
FIX = dict(plaster_front=(.36, .095, .060), plaster=(.36, .095, .060), pl_arch=(.60, .165, .042), pl_arch_low=(.56, .145, .036), pl_tall=(.60, .170, .044), pl_tall_low=(.56, .145, .036), glass=(.03, .035, .045), interior=(.05, .045, .04), frame_white=(.55, .53, .48), metal=(.10, .09, .08), iron_c=(.03, .03, .035), trim_white=(.95, .93, .88), trim_sand=(.88, .80, .66), trim_grey=(.70, .68, .64), water=(.012, .02, .02), court=(.80, .82, .85))
SKIPM = {'leaf', 'jet'}; GLASS = {'glass_lead', 'glass_dark', 'glass_shop', 'lantern_glass'}
def pieces(j, buf, skip=(), city=False, params=None):
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); sz = np.dtype(t).itemsize * c; st = v.get('byteStride', sz)
        if st != sz: return np.lib.stride_tricks.as_strided(np.frombuffer(buf, np.uint8, offset=o)[:st * (a['count'] - 1) + sz], (a['count'], sz), (st, 1)).copy().view(t).reshape(-1, c)
        r = np.frombuffer(buf, t, a['count'] * c, o).reshape(-1, c); return r / 255. if t == 'u1' and a.get('normalized') else r
    for nd in j['nodes']:
        nm = nd.get('name', '')
        if 'mesh' not in nd or nm.endswith(('-colonly', '-col')) or nm in skip: continue
        for p in j['meshes'][nd['mesh']]['primitives']:
            M = j['materials'][p['material']]; m = M['name'].replace('nw_', ''); f = M.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])
            if m in SKIPM or m.startswith('dec') or m == 'paving': continue
            I = acc(p['indices']).ravel(); a = p['attributes']; V = acc(a['POSITION']).astype(np.float32); N = acc(a['NORMAL']).astype(np.float32); U = acc(a['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in a else np.zeros((len(V), 2), np.float32); C = acc(a['COLOR_0'])[:, :3].astype(np.float32) if 'COLOR_0' in a and not city else np.ones((len(V), 3), np.float32)
            ly = MAP.get(m, 'plaster' if m.startswith('pl_') else 'white'); tint = np.array(FIX.get(m, f[:3]), float)
            if city: tint = np.array(lin(params[nm]['tint']) if m.startswith('pl_base') and nm in params else FIX.get({'iron': 'iron_c'}.get(m, m), (1, 1, 1)), float)
            if ly in ('plaster', 'cream', 'curtain'): tint = tint * (NEU * .86)
            if m == 'room_shop': tint = np.array([.86, .62, .38])
            if m == 'glass_lead': ly, tint = 'lead', np.array([.03, .036, .045])
            yield nm, m, V, N, U, np.clip(C * tint, 0, 1.6), L[ly], GLOW.get(m, 0), I
PAR = json.load(open(f'{R}/fg/building_params.json'))['buildings']; REPL = {'Haidplatz 1', 'Haidplatz 2', 'Haidplatz 3,4', 'Haidplatz 7', 'Haidplatz 7a', 'Haidplatz 8', 'ground-col', 'manholes'}
gl = lambda p: (json.load(open(p + '.gltf')), open(p + '.bin', 'rb').read()); occ = []; meta = {}
def save(name, it, err, occl=True):
    acc = {'main': [], 'glass': []}
    for nm, m, V, N, U, C, ly, g, I in it:
        k = 'glass' if m in GLASS else 'main'; acc[k].append((V, N, U, C, np.full(len(V), ly), np.full(len(V), g), I))
        if occl and k == 'main': occ.append(V[I].reshape(-1, 3, 3))
    for k, A in acc.items():
        if not A: continue
        o = np.cumsum([0] + [len(a[0]) for a in A[:-1]]); D = np.concatenate([np.concatenate([a[0], a[1], a[2], a[3], a[4][:, None], a[5][:, None]], 1) for a in A]).astype(np.float32); I = np.concatenate([a[6] + b for a, b in zip(A, o)]).astype(np.uint32)
        D.tofile(f'{T}/{name}_{k}.v'); I.tofile(f'{T}/{name}_{k}.i'); meta[f'{name}_{k}'] = dict(n=len(D), t=len(I) // 3, err=err)
near = lambda V: np.hypot(V[:, 0] + 8, V[:, 2] + 4).min()
def cityparts():
    for x in pieces(CJ, CB, REPL, True, PAR):
        nm, m, V = x[0], x[1], x[2]; d = near(V)
        if d > 105: continue
        if m in ('frame_white', 'curtain', 'metal', 'iron', 'frame_dark') and d > 34: continue
        if m in ('trim_white', 'trim_grey', 'trim_sand', 'stone', 'door') and d > 62: continue
        yield x
save('waag', pieces(*gl(f'{R}/nw/out/neue_waag')), .012); save('south', pieces(*gl(f'{R}/sqout/south/south')), .012); save('north', pieces(*gl(f'{R}/sqout/north/north')), .014); save('palace', pieces(*gl(f'{R}/sqout/palace/palace')), .012); save('fountain', pieces(*gl(f'{R}/sqout/square/fountain')), .006); save('iron', pieces(*gl(f'{R}/sqout/square/fountain_iron')), .004); save('city', cityparts(), .035)
for n, p in dict(chair='square/chair', table='square/table', umbrella='square/umbrella', tree='north/tree').items(): save('i_' + n, pieces(*gl(f'{R}/sqout/{p}')), .002, False)
json.dump(meta, open(f'{T}/meta.json', 'w')); print({k: v['t'] for k, v in meta.items()})
# ------------------------------------------------------------------ terrain, layout
ter = json.load(open(f'{R}/src/terrain.json')); Z = np.array(ter['z'], float).reshape(261, 261); lay = json.load(open(f'{R}/sqout/square/layout.json')); tr = json.load(open(f'{R}/sqout/north/trees.json'))['trees']
g = Z[130 - 60:130 + 61, 130 - 70:130 + 71][::-1]                                                          # rows from north (z = -60) to south, x -70..70
LG = [[round(l[0], 2), round(l[2], 2), round(-l[1], 2), int(l[3])] for f in (f'{R}/nw/out/neue_waag_lights.json', f'{R}/sqout/south/south_lights.json', f'{R}/sqout/north/north_lights.json', f'{R}/sqout/palace/palace_lights.json') for l in json.load(open(f))]
f = lambda A: [[round(p[0], 2), round(p[2], 3), round(-p[1], 2), round(p[3], 3)] for p in A]
json.dump(dict(x0=-70, z0=-60, nx=141, nz=121, ground=[round(float(v), 3) for v in g.ravel()], tables=f(lay['tables']), chairs=f(lay['chairs']), umbrellas=f(lay['umbrellas']), trees=[[round(p[0], 2), round(p[3], 3), round(-p[1], 2), round(.37 + (np.pi if p[2] > 3.1 else 0), 3)] for p in tr], lights=LG), open(f'{O}/square.json', 'w'), separators=(',', ':'))
# ------------------------------------------------------------------ paving: colour with per-stone rock tones baked in, normal + height, walls, traces
rs = lambda a, s: cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA)
for n in ('cobble', 'slab'):
    c = lin(cv2.imread(P + n + '_color.jpg')[..., ::-1].astype(np.float32) / 255); d = cv2.imread(P + n + '_data.png').astype(np.float32) / 255; h, idn = d[..., 2], d[..., 1]
    if n == 'cobble' and d[..., 2].std() < d[..., 0].std(): h = d[..., 0]
    s0 = c.shape[0]; h = cv2.resize(h, (s0, s0)); idn = cv2.resize(idn, (s0, s0), interpolation=cv2.INTER_NEAREST); st = np.clip((h * 1.06 - .10) / .2, 0, 1)[..., None]; fr = lambda k: np.modf(idn * k)[0]; t1 = fr(7.13); red = np.clip((t1 - .74) / .10, 0, 1)[..., None]; och = np.clip((.30 - t1) / .1, 0, 1)[..., None]
    tn = np.ones((s0, s0, 3)); mixv = lambda a, b, k: a * (1 - k) + a * np.array(b) * k
    tn = mixv(tn, (1.22, .86, .78), red * .75); tn = mixv(tn, (1.20, 1.03, .76), och * .75); tn = mixv(tn, (.80, .90, 1.06), (1 - red) * (1 - och) * .5); tn *= (.72 + .56 * fr(13.9))[..., None]; tn = np.where((fr(23.7) > .9)[..., None], tn * .55, tn); tn = np.where((fr(41.3) > .94)[..., None], tn * 1.35, tn)
    c = c * (1 + (tn - 1) * .66 * st) * np.array([1.36, 1.31, 1.25]); mor = 1 - np.clip((h * 1.06 - .16) / .24, 0, 1)[..., None]; c = c * (1 - mor * .78) + np.array([.30, .287, .266]) * mor * .78; c = rs(c.astype(np.float32), 1024); c8 = np.where(c > .0031308, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055, c * 12.92)
    cv2.imwrite(f'{O}/{n}_c.jpg', np.uint8(np.clip(c8, 0, 1) * 255)[..., ::-1], [1, 84]); nm = rs(cv2.imread(P + n + '_normal.jpg'), 1024); hh = rs((h * 255).astype(np.float32), 1024); cv2.imwrite(f'{O}/{n}_n.jpg', np.dstack([hh, nm[..., 1], nm[..., 2]]).astype(np.uint8), [1, 86])      # R,G = normal x,y  B = height
w = np.frombuffer(zlib.decompress(open(f'{R}/sqout/square/wall_map.bin', 'rb').read()), np.float16).reshape(800, 1200, 3).astype(np.float32); cv2.imwrite(f'{O}/walls.png', np.dstack([w[..., 2] * .5 + .5, w[..., 1] * .5 + .5, np.clip((w[..., 0] + 1) / 5, 0, 1)])[..., :3].__mul__(255).round().astype(np.uint8))
t = cv2.imread(f'{R}/sqout/square/trace_map.png'); cv2.imwrite(f'{O}/traces.jpg', cv2.resize(t, (2048, 1365), interpolation=cv2.INTER_AREA), [1, 80]); cv2.imwrite(f'{O}/manhole.png', cv2.resize(cv2.imread(P + 'manhole.png', -1), (256, 256), interpolation=cv2.INTER_AREA))
# ------------------------------------------------------------------ light volume
import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector
gx, gz = np.meshgrid(np.arange(-70, 71.), np.arange(-60, 61.)); GV = np.stack([gx, g, gz], -1).reshape(-1, 3); q = np.arange(121 * 141).reshape(121, 141); GI = np.concatenate([np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], -1).reshape(-1, 3), np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 3)]); occ.append(GV[GI].astype(np.float32))
A = np.concatenate(occ); print('occluders', len(A)); RM = RayMeshIntersector(trimesh.Trimesh(A.reshape(-1, 3), np.arange(len(A) * 3).reshape(-1, 3), process=False)); NX, NY, NZ, D = 128, 48, 86, .75; ax = [-56 + (np.arange(NX) + .5) * D, -1 + (np.arange(NY) + .5) * D, -36 + (np.arange(NZ) + .5) * D]
Y, ZZ, X = np.meshgrid(ax[1], ax[2], ax[0], indexing='ij'); PT = np.stack([X, Y, ZZ], -1).reshape(-1, 3).astype(np.float32); NP = len(PT); K = 40; k = np.arange(K) + .5; ph = k * 2.399963; ct = np.sqrt(1 - k / K); sn = np.sqrt(1 - ct ** 2); DR = np.stack([sn * np.cos(ph), ct, sn * np.sin(ph)], 1); vis = np.zeros(NP, np.float32)
for d in DR: vis += ~RM.intersects_any(PT, np.broadcast_to(d, PT.shape))
vis /= K; under = np.zeros(NP, bool); lamp = np.zeros(NP, np.float32)
for x, y, z, kind in LG:
    v = np.array([x, y, z]) - PT; r = np.linalg.norm(v, axis=1); R0 = 9.0 if kind == 1 else 6.0; s = np.where(r < R0)[0]; u = v[s] / r[s, None]; _, tri, loc = RM.intersects_id(PT[s], u, multiple_hits=False, return_locations=True)[:3] if False else (None, None, None); hit = RM.intersects_first(PT[s], u); far = np.ones(len(s), bool); h = hit >= 0
    if h.any(): c = A[hit[h]]; nrm = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); den = (nrm * u[h]).sum(1); tt = ((c[:, 0] - PT[s][h]) * nrm).sum(1) / np.where(np.abs(den) < 1e-9, 1e-9, den); far[h] = tt > r[s][h] - .55
    lamp[s] += far * (3.0 if kind == 1 else 2.0) / (r[s] ** 2 + 1.0) * np.clip(1 - (r[s] / R0) ** 2, 0, 1)
vis = vis.reshape(NY, NZ, NX); lamp = lamp.reshape(NY, NZ, NX); sol = vis < .001; import scipy.ndimage as nd                                             # points inside walls take the value of their open neighbours
for _ in range(3):
    ok = (~sol).astype(np.float32); k3 = np.ones((3, 3, 3)); wn = nd.convolve(ok, k3); f_ = lambda a: np.where(sol & (wn > 0), nd.convolve(a * ok, k3) / np.maximum(wn, 1), a); vis, lamp = f_(vis), f_(lamp); sol = sol & (wn == 0)
vis = nd.gaussian_filter(vis, .55); atlas = np.zeros((NZ * 6, NX * 8, 3), np.uint8)
for y in range(NY): a = atlas[y // 8 * NZ:y // 8 * NZ + NZ, y % 8 * NX:y % 8 * NX + NX]; a[..., 2] = np.clip(vis[y], 0, 1) * 255; a[..., 1] = np.clip(np.sqrt(lamp[y] / 3), 0, 1) * 255
cv2.imwrite(f'{O}/light.png', atlas); print('light', vis.mean(), lamp.max())
