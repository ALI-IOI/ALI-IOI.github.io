"""Builds the brass dial (assets/dial.glb). Run:
   blender --background --factory-startup --python scene/dial.py -- assets/dial.glb
Structure after 16th-century volvelles and astrolabes: a fixed limb, an openwork rete that turns on it, a rule, a pin.
Each moving part is its own node so the page can turn it. Dial faces +Z here; the exporter makes that +Y up, so the page tips it."""
import bpy, bmesh, math, sys
from mathutils import Matrix, Vector
OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau

def mat(name, rgb, metal, rough, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    return m
BRASS = mat("Brass", (.62, .40, .10), 1, .32)
GOLD = mat("Gold", (1, .70, .12), 1, .2)
ENAMEL = mat("Enamel", (.02, .016, .014), .2, .5)
BLOOD = mat("Blood", (.16, .006, .006), .1, .25)

def ring(bm, r0, r1, z0, z1, n=96, cx=0, cy=0, bevel=.012):
    prof = [(r0, z0), (r1, z0), (r1, z1 - bevel), (r1 - bevel, z1), (r0 + bevel, z1), (r0, z1 - bevel)]
    vs = [[bm.verts.new((cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n), z)) for r, z in prof] for i in range(n)]
    for i in range(n):
        a, b = vs[i], vs[(i + 1) % n]
        for k in range(len(prof)):
            j = (k + 1) % len(prof)
            bm.faces.new((a[k], b[k], b[j], a[j]))

def plate(bm, pts, z0, z1, M=Matrix()):
    lo = [bm.verts.new(M @ Vector((x, y, z0))) for x, y in pts]; hi = [bm.verts.new(M @ Vector((x, y, z1))) for x, y in pts]
    bm.faces.new(hi); n = len(pts)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

def bar(bm, x0, y0, x1, y1, w, z0, z1, M):
    d = Vector((x1 - x0, y1 - y0)).normalized(); n = Vector((-d.y, d.x)) * w / 2
    plate(bm, [(x0 + n.x, y0 + n.y), (x0 - n.x, y0 - n.y), (x1 - n.x, y1 - n.y), (x1 + n.x, y1 + n.y)], z0, z1, M)

def disc(bm, r, z0, z1, n, M=Matrix()):
    plate(bm, [(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n)) for i in range(n)], z0, z1, M)

def make(name, material, build):
    bm = bmesh.new(); build(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(material)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o

def group(name, *kids):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e)
    for k in kids: k.parent = e

at = lambda r, a: Matrix.Rotation(-a, 4, 'Z') @ Matrix.Translation((0, r, 0))   # a = clockwise from 12

# --- limb: outer ring, enamel channel, inner ring, ticks, numerals
ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
W = {"I": .085, "V": .17, "X": .17}
def numerals(bm):
    H, z0, z1 = .25, .05, .085
    for h, s in enumerate(ROMAN):
        M = at(2.66, TAU * h / 12); x = -sum(W[c] for c in s) / 2
        for c in s:
            w = W[c]; l, r = x + .02, x + w - .02; m = x + w / 2
            if c == "I": bar(bm, m, -H/2, m, H/2, .034, z0, z1, M)
            if c == "V": bar(bm, l, H/2, m, -H/2, .036, z0, z1, M); bar(bm, r, H/2, m, -H/2, .02, z0, z1, M)
            if c == "X": bar(bm, l, H/2, r, -H/2, .036, z0, z1, M); bar(bm, r, H/2, l, -H/2, .02, z0, z1, M)
            for y in (-H/2, H/2):
                if c == "V" and y < 0: continue
                bar(bm, x + .008, y, x + w - .008, y, .016, z0, z1, M)
            x += w
def ticks(bm):
    for i in range(60):
        L = .13 if i % 5 == 0 else .06
        bar(bm, 0, -L, 0, 0, .026 if i % 5 == 0 else .012, .05, .075, at(3.03, TAU * i / 60))
group("Limb",
  make("LimbRings", BRASS, lambda bm: (ring(bm, 3.05, 3.24, -.05, .13, 96, bevel=.03), ring(bm, 2.36, 2.46, -.05, .12, 84, bevel=.02))),
  make("LimbField", ENAMEL, lambda bm: ring(bm, 2.44, 3.07, -.03, .05, 84, bevel=.001)),
  make("LimbMarks", GOLD, lambda bm: (numerals(bm), ticks(bm),
      [disc(bm, .04, .12, .16, 10, at(3.145, TAU * i / 24)) for i in range(24)])))

# --- rete: an off-centre circle (the ecliptic) held by curved ribs, with flame-shaped star pointers
def flame(bm, M, s=1):
    c = [(-.05, 0), (-.085, .10), (-.05, .19), (-.075, .27), (.0, .44), (.035, .27), (.02, .19), (.075, .10), (.05, 0)]
    plate(bm, [(x * s, y * s) for x, y in c], .15, .185, M)
def rib(bm, a0, a1, r0, r1, w, n=12, z=.15):
    P = [Vector((math.sin(a0 + (a1 - a0) * t) * (r0 + (r1 - r0) * t), math.cos(a0 + (a1 - a0) * t) * (r0 + (r1 - r0) * t))) for t in (i / n for i in range(n + 1))]
    L, R = [], []
    for i, p in enumerate(P):
        d = (P[min(i + 1, n)] - P[max(i - 1, 0)]).normalized(); q = Vector((-d.y, d.x)) * w * (1 - .45 * i / n) / 2
        L.append(p + q); R.append(p - q)
    for i in range(n): plate(bm, [tuple(L[i]), tuple(R[i]), tuple(R[i + 1]), tuple(L[i + 1])], z, z + .035)
def rete(bm):
    ring(bm, 2.20, 2.32, .14, .20, 84)
    ring(bm, 1.36, 1.47, .14, .20, 80, 0, .78)
    ring(bm, 1.20, 1.24, .14, .185, 72, 0, .78)
    ring(bm, .30, .44, .14, .22, 40)
    for k in range(6): rib(bm, TAU * k / 6, TAU * k / 6 + 1.15, .4, 2.22, .10, z=.146 + .0015 * k)
    for k in range(30): bar(bm, 0, 0, 0, .13, .014, .15, .185, Matrix.Translation((0, .78, 0)) @ at(1.235, TAU * k / 30))
    for k in range(9):                              # pointers grow out of the off-centre circle ...
        a = math.radians(100 + 20 * k); flame(bm, Matrix.Translation((0, .78, 0)) @ at(1.45, a), .62 if k % 2 else .85)
    for k, a in enumerate((.75, 1.55, 2.6, 3.7, 4.75, 5.5)):  # ... and inwards from the rim
        flame(bm, at(2.215, a) @ Matrix.Rotation(math.pi, 4, 'Z'), .6 + .15 * (k % 2))
def gears(bm):
    n = 48; pts = []
    for i in range(n * 4): pts.append((lambda r, a: (r * math.cos(a), r * math.sin(a)))(1.02 if i % 4 in (1, 2) else .94, TAU * i / (n * 4)))
    N = len(pts); lo = []; hi = []; li = []; hi2 = []
    for x, y in pts:
        k = .8 / math.hypot(x, y)
        lo.append(bm.verts.new((x, y, .0))); hi.append(bm.verts.new((x, y, .06))); li.append(bm.verts.new((x * k, y * k, .0))); hi2.append(bm.verts.new((x * k, y * k, .06)))
    for i in range(N):
        j = (i + 1) % N
        bm.faces.new((lo[i], lo[j], hi[j], hi[i])); bm.faces.new((hi[i], hi[j], hi2[j], hi2[i])); bm.faces.new((hi2[i], hi2[j], li[j], li[i]))
    ring(bm, .22, .34, 0, .07, 36)
    for k in range(5): bar(bm, 0, .3, 0, .84, .07, 0, .055, at(0, TAU * k / 5))
group("Rete", make("ReteBody", BRASS, rete))
group("Gear", make("GearBody", BRASS, gears))

# --- rule (one long hand) and pin
def hand(bm):
    plate(bm, [(-.05, -.75), (-.09, -.45), (-.035, -.2), (-.055, .4), (-.03, 1.7), (-.085, 1.95), (0, 2.42), (.085, 1.95), (.03, 1.7), (.055, .4), (.035, -.2), (.09, -.45), (.05, -.75)], .24, .275)
    ring(bm, .10, .20, .23, .30, 32)
group("Hand", make("HandBody", GOLD, hand))
def gem(bm):
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=10, radius=.13, matrix=Matrix.Translation((0, 0, .29)) @ Matrix.Diagonal((1, 1, .6, 1)))
group("Pin", make("PinGem", BLOOD, gem))

# --- equator: thin graduated hoop that circles the leaves
def hoop(bm):
    ring(bm, 2.02, 2.10, -.05, .05, 84, bevel=.015)
    for i in range(72): bar(bm, 0, 0, 0, .09 if i % 6 else .16, .014, -.012, .012, at(2.09, TAU * i / 72))
group("Hoop", make("HoopBody", GOLD, hoop))

bpy.ops.object.select_all(action='SELECT')
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.shade_smooth_by_angle(angle=math.radians(32)) if hasattr(o.data, "shade_smooth_by_angle") else None
        bpy.context.view_layer.objects.active = o
        try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32))
        except Exception: pass
print("VERTS", sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_texcoords=False, export_animations=False)
