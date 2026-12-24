"""A small Blender studio for making one real object, or a small scene, for a page.

Setup (no Blender window needed):  pip install bpy pillow     # needs the Python version bpy was built for
Or run inside an installed Blender: blender -b -P my_object.py

    import sys; sys.path.insert(0, "<skill>/scripts/blender")
    from studio import *

    start(unit="dm")                                         # 1 is 10 cm in this script
    glaze = surface("ceramic", "#e9e4d8")
    cup = lathe("cup", [(0, .05), (.2, .04), (.22, 0), (.25, .05), (.36, .3), (.4, .8), (.37, .8), (.33, .3), (0, .12)], glaze)
    table(surface("wood", "#a8763f"))
    wall(1.5, False, mat=surface("plaster", "#b9c4b4"))
    light("blinds")
    scout("views.jpg", [cup], turn=20, rise=10)              # nine tiny views: choose one
    frame([cup], turn=20, rise=10, lens=85, margin=1.4, aspect=4/3)
    still("cup.webp", 1600, 1200, transparent=False, draft=True)   # then without draft
    glb("cup.glb")                                           # the same shape for the browser, with plain colours

For a cut-out on any page colour leave out table() and wall() and keep transparent=True: it gets a soft contact shadow.

How to work: real sizes first, then the outline, then light, then surfaces, then small details. When a picture looks wrong,
look at still(..., clay="main"), then clay=True, then the real surfaces, and repair the first one that is wrong.
Open pictures large: a small one hides faults and shows wrong colours.

Time on four processor cores: 640x480 with 32 samples about 15 seconds, 1600x1200 with 96 samples several minutes. still() prints
the time, so multiply before you order twenty frames. Z is up. Written and tested with bpy 5.3.
"""
import math
import os
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

MM = 0.01  # one real millimetre in scene units, set by start()
_state = {}


def start(unit="dm", film="soft"):
    """Empty scene. Call it first. unit is what 1 means in your script: "mm", "cm", "dm" (10 cm) or "m".
    It must be true, because grain, brush lines, paint and blur are drawn at their real size."""
    global MM
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MM = {"mm": 1.0, "cm": 0.1, "dm": 0.01, "m": 0.001}[unit]
    _state.clear()
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.world = bpy.data.worlds.new("world")
    _state["film"] = film
    return s


# ---------------------------------------------------------------- surfaces

def _linear(hex_colour):
    h = hex_colour.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


class _V:
    """A value inside a shader. Add and multiply it like a number."""

    def __init__(self, shader, out):
        self.shader, self.out = shader, out

    def __add__(self, o): return self.shader.math("ADD", self, o)
    def __sub__(self, o): return self.shader.math("SUBTRACT", self, o)
    def __rsub__(self, o): return self.shader.math("SUBTRACT", o, self)
    def __mul__(self, o): return self.shader.math("MULTIPLY", self, o)
    __radd__, __rmul__ = __add__, __mul__

    def between(self, lo, hi):
        """0 below lo, 1 above hi, soft in the middle. Swap them to turn it round."""
        return _V(self.shader, self.shader.node("ShaderNodeMapRange", self, lo, hi, 0.0, 1.0, interpolation_type="SMOOTHSTEP").outputs[0])


class _Shader:
    """Shader nodes in short form. Every size is in real millimetres."""

    def __init__(self, name, mat=None):
        self.mat = mat or bpy.data.materials.new(name)
        if not self.mat.node_tree:  # Blender before version 5
            self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.main = next(n for n in self.tree.nodes if n.type == "BSDF_PRINCIPLED")
        self.end = next(n for n in self.tree.nodes if n.type == "OUTPUT_MATERIAL")
        self.here = self.vector("SCALE", _V(self, self.node("ShaderNodeTexCoord").outputs["Object"]), scale=1 / MM)
        luck = _V(self, self.node("ShaderNodeObjectInfo").outputs["Random"])  # so that no two parts carry the same pattern
        self.at = self.vector("ADD", self.here, self.join(luck * 913, luck * 371, luck * 517))

    def plug(self, value, socket):
        if isinstance(value, _V):
            self.tree.links.new(value.out, socket)
        elif isinstance(value, str):
            socket.default_value = _linear(value)
        elif value is not None:
            socket.default_value = value

    def node(self, kind, *inputs, **props):
        n = self.tree.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for v, socket in zip(inputs, n.inputs):
            self.plug(v, socket)
        return n

    def math(self, how, *values):
        return _V(self, self.node("ShaderNodeMath", *values, operation=how).outputs[0])

    def vector(self, how, *values, scale=None):
        n = self.node("ShaderNodeVectorMath", *values, operation=how)
        if scale is not None:
            self.plug(scale, n.inputs["Scale"])
        return _V(self, n.outputs["Value" if how in ("DOT_PRODUCT", "LENGTH") else "Vector"])

    def join(self, x, y, z):
        return _V(self, self.node("ShaderNodeCombineXYZ", x, y, z).outputs[0])

    def split(self, v):
        return [_V(self, o) for o in self.node("ShaderNodeSeparateXYZ", v).outputs]

    def prop(self, name):
        """A direction that the object carries, such as the direction of its grain."""
        return _V(self, self.node("ShaderNodeAttribute", attribute_type="OBJECT", attribute_name=name).outputs["Vector"])

    def noise(self, size, detail=2.0, at=None, rough=0.5, twist=0.0, vector=False):
        n = self.node("ShaderNodeTexNoise")
        self.plug(at or self.at, n.inputs["Vector"])
        for k, v in (("Scale", 1 / size), ("Detail", detail), ("Roughness", rough), ("Distortion", twist)):
            n.inputs[k].default_value = v
        return _V(self, n.outputs[int(vector)])

    def cells(self, size, feature="F1", at=None):
        n = self.node("ShaderNodeTexVoronoi", feature=feature)
        self.plug(at or self.at, n.inputs["Vector"])
        n.inputs["Scale"].default_value = 1 / size
        return _V(self, n.outputs["Distance"])

    def mix(self, a, b, t, kind="RGBA"):
        """a, turning into b as t goes from 0 to 1. Colours, or kind="VECTOR"/"FLOAT"."""
        n = self.node("ShaderNodeMix", data_type=kind)
        first = {"FLOAT": 2, "VECTOR": 4, "RGBA": 6}[kind]
        for v, i in ((t, 0), (a, first), (b, first + 1)):
            self.plug(v, n.inputs[i])
        return _V(self, n.outputs[first // 2 - 1])

    def shade(self, colour, factor):
        """The same colour, darker or lighter."""
        return self.vector("SCALE", colour if isinstance(colour, _V) else _linear(colour)[:3], scale=factor)

    def bump(self, height, mm, coat=True):
        """Raise the surface by up to mm real millimetres where height is 1."""
        n = self.node("ShaderNodeBump")
        n.inputs["Distance"].default_value = mm * MM
        self.plug(height, n.inputs["Height"])
        for name in ("Normal", "Coat Normal")[:1 + coat]:
            old = self.main.inputs[name].links
            if old:
                self.tree.links.new(old[0].from_socket, n.inputs["Normal"])
            self.tree.links.new(n.outputs[0], self.main.inputs[name])

    def edge(self, mm):
        """1 on corners that stick out, where hands rub things bare."""
        n = self.node("ShaderNodeAmbientOcclusion", inside=True, only_local=True, samples=8)
        n.inputs["Distance"].default_value = mm * MM
        return 1 - _V(self, n.outputs["AO"])

    def top(self):
        """1 where the surface looks up. Dust and flour lie there."""
        return self.split(_V(self, self.node("ShaderNodeNewGeometry").outputs["Normal"]))[2]

    def along(self, stretch):
        """Position squeezed along the grain of the part, so that noise becomes long fibres."""
        g = self.prop("grain")
        return self.vector("SUBTRACT", self.at, self.vector("SCALE", g, scale=self.vector("DOT_PRODUCT", self.at, g) * (1 - 1 / stretch)))

    def smudge(self, amount):
        """Where hands have been. Nobody should notice it, but everybody sees when it is missing."""
        return self.noise(45, 3, rough=0.65, twist=0.6).between(0.42, 0.72) * amount

    def set(self, **values):
        for k, v in values.items():
            self.plug(v, self.main.inputs[k.replace("_", " ").title().replace("Ior", "IOR")])


class _Nodes(_Shader):
    """The same short form for the nodes of a lamp or the room."""

    def __init__(self, tree):
        self.tree = tree


def material(name, colour, rough=0.5, metal=0.0, coat=0.0, glass=0.0, glow=0.0, bump=0.0, bump_scale=40.0, sheen=0.0):
    """A plain material from numbers. For real things take surface() first: a flat value looks like plastic."""
    g = _Shader(name)
    g.set(base_color=colour, roughness=rough, metallic=metal, coat_weight=coat, sheen_weight=sheen, transmission_weight=glass)
    if glow:
        g.set(emission_color=colour, emission_strength=glow)
    if bump:
        n = g.node("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = bump_scale, 6
        g.bump(_V(g, n.outputs[0]), bump * 2)
    g.mat["drawn"] = 1
    return g.mat


def _brushed(g):
    """Where the lines of a tool run: along the part, or round it when it was turned on a lathe."""
    axis, turned = g.prop("grain"), g.split(g.prop("turned"))[0]
    high = g.vector("DOT_PRODUCT", g.at, axis)
    flat = g.vector("SUBTRACT", g.here, g.vector("SCALE", axis, scale=g.vector("DOT_PRODUCT", g.here, axis)))
    lines = g.mix(g.along(400), g.join(g.vector("LENGTH", flat), high, 0.0), turned, "VECTOR")
    way = g.mix(axis, g.vector("CROSS_PRODUCT", axis, g.here), turned, "VECTOR")
    turn = g.node("ShaderNodeVectorTransform", way, vector_type="VECTOR", convert_from="OBJECT", convert_to="WORLD")
    return lines, _V(g, turn.outputs[0])


def _painted(g, c, rough, worn, marks):
    s = g.smudge(marks)
    g.set(base_color=g.shade(c, .96 + .08 * g.noise(80, 2)), roughness=rough + .2, coat_weight=1.0, coat_roughness=rough * .35 + .1 * s)
    g.bump(g.noise(1.9, 1), .010)
    if worn:
        bare = (g.edge(1.2) + .35 * g.noise(3, 5, rough=.7) - .18).between(.62 - .3 * worn, .66 - .3 * worn)
        g.set(base_color=g.mix(g.shade(c, .97), "#a7a59f", bare), metallic=bare, coat_weight=1 - bare)
        g.bump(1 - bare, .05)


def _aluminium(g, c, rough, worn, marks):
    grain = g.noise(.35, 3, rough=.7)
    g.set(base_color=g.shade(c, .9 + .14 * g.noise(25, 4) + .06 * grain), metallic=1.0, roughness=rough + .12 * (g.noise(9, 4) - .5) + .1 * g.smudge(marks))
    g.bump(grain, .02)


def _brush(g, c, rough, worn, marks):
    lines, way = _brushed(g)
    fine, broad = g.noise(.12, 3, lines, .7), g.noise(1.1, 4, lines, .7)
    g.set(base_color=g.shade(c, .80 + .22 * fine + .16 * broad), metallic=1.0, roughness=rough + .22 * (broad - .5) + .1 * g.smudge(marks),
          anisotropic=.75, anisotropic_rotation=.25, tangent=way)
    g.bump(fine, .003)


def _steel(g, c, rough, worn, marks):
    g.set(base_color=g.shade(c, .95 + .08 * g.noise(30, 3)), metallic=1.0, roughness=rough + .16 * g.smudge(marks) + .05 * g.noise(2.5, 5, rough=.8))
    g.bump(g.noise(22, 2), .02)


def _brass(g, c, rough, worn, marks):
    old = (g.noise(18, 6, rough=.65, twist=.8) + .25 * g.noise(1.2, 3)).between(.72 - .35 * worn, 1.0 - .2 * worn)
    g.set(base_color=g.mix(c, g.shade(c, .28), old * .85), metallic=1.0, roughness=rough + .3 * old + .12 * g.smudge(marks))
    g.bump(g.noise(14, 3), .02)


def _ceramic(g, c, rough, worn, marks):
    glaze = g.shade(c, .94 + .1 * g.noise(14, 5, rough=.6))
    if worn:  # the glaze is thin on the rim and lets the clay through
        glaze = g.mix(glaze, "#8a5a3a", g.edge(2.2).between(.25, .8) * worn)
    g.set(base_color=glaze, roughness=.35, coat_weight=1.0, coat_roughness=rough + .06 * g.smudge(marks), subsurface_weight=.12,
          subsurface_radius=(1, .7, .5), subsurface_scale=2 * MM)
    g.bump(g.noise(9, 2) + .12 * g.noise(1.1, 2), .05)


def _clay(g, c, rough, worn, marks):
    tone, grit = g.noise(28, 5, rough=.6), g.noise(.6, 4, rough=.75)
    g.set(base_color=g.mix(g.shade(c, .78 + .34 * tone + .12 * grit), "#e9d9c4", g.noise(.8, 2).between(.7, .78) * .35), roughness=rough, specular_ior_level=.3)
    g.bump(grit + 1.5 * g.noise(6, 3), .07)


def _plastic(g, c, rough, worn, marks):
    g.set(base_color=c, roughness=rough - .1 * g.smudge(marks), subsurface_weight=.05, subsurface_scale=1 * MM)
    g.bump(g.cells(.55, "SMOOTH_F1") + .5 * g.noise(.3, 2), .018)


def _rubber(g, c, rough, worn, marks):
    dust = g.top().between(.2, 1) * g.noise(8, 6, rough=.7).between(.35, .8) * marks
    g.set(base_color=g.mix(c, "#8d877c", dust * .22), roughness=rough + .12 * g.noise(5, 4), specular_ior_level=.4)
    g.bump(g.noise(.5, 3, rough=.7), .03)


def _leather(g, c, rough, worn, marks):
    bent = g.vector("ADD", g.at, g.vector("SCALE", g.noise(5, 3, vector=True), scale=2.6))
    grain = g.cells(1.3, "DISTANCE_TO_EDGE", bent).between(0, .22) + .4 * g.cells(.55, "DISTANCE_TO_EDGE", bent).between(0, .3)
    tone = g.noise(30, 5, rough=.6)
    g.set(base_color=g.shade(c, (.78 + .16 * grain) * (.72 + .5 * tone)), roughness=rough + .1 * (1 - grain) - .12 * tone, specular_ior_level=.45)
    g.bump(grain + 2.2 * g.noise(9, 4, rough=.6), .05)


def _wood(g, c, rough, worn, marks):
    axis, slow = g.prop("grain"), g.along(14)
    # year rings round a heart that lies outside the board, bent slowly along its length
    p = g.vector("ADD", g.at, g.vector("SCALE", g.noise(75, 2, slow, vector=True), scale=34.0))
    p = g.vector("SUBTRACT", p, g.vector("SCALE", axis, scale=g.vector("DOT_PRODUCT", p, axis)))
    ring = g.math("FRACT", g.vector("LENGTH", g.vector("ADD", p, (41.0, 57.0, 38.0))) * (1 / 5.5) + .5 * g.noise(9, 3, slow))
    late = ring.between(.2, .95) * ring.between(1.0, .93)
    fibre = g.noise(.45, 5, g.along(70), .75)
    pore = g.noise(.4, 1, g.along(26)).between(.66, .76) * (1 - .65 * late)
    t = .30 + .30 * late * g.noise(30, 2).between(.2, .7) + .42 * (fibre - .5) + .6 * (g.noise(40, 2, slow) - .5)
    g.set(base_color=g.mix(g.mix(g.shade(c, 1.2), g.shade(c, .5), t), g.shade(c, .28), pore * .6),
          roughness=rough + .16 * fibre - .1 * late + .2 * pore + .08 * g.smudge(marks), specular_ior_level=.45)
    g.bump(.5 * fibre - pore - .25 * late, .06)


def _paper(g, c, rough, worn, marks):
    f = g.noise(.5, 5, rough=.75, twist=1.0)
    g.set(base_color=g.shade(c, .95 + .07 * f + .05 * (g.noise(25, 3) - .5)), roughness=rough, specular_ior_level=.25)
    g.bump(f + .6 * g.noise(12, 3), .03)


def _card(g, c, rough, worn, marks):
    f, speck = g.noise(.7, 6, g.along(5), .75, 1.5), g.noise(.35, 2, g.along(4)).between(.68, .78)
    g.set(base_color=g.mix(g.shade(c, .82 + .3 * f + .1 * (g.noise(30, 3) - .5)), g.shade(c, .3), speck * .5), roughness=rough, specular_ior_level=.2)
    g.bump(f, .05)


def _plaster(g, c, rough, worn, marks):
    trowel, sand = g.noise(90, 6, rough=.5, twist=1.2), g.noise(1.1, 4, rough=.7)
    g.set(base_color=g.shade(c, .9 + .14 * trowel + .05 * sand), roughness=rough + .1 * trowel, specular_ior_level=.3)
    g.bump(trowel * 6 + .22 * sand, .25)


def _concrete(g, c, rough, worn, marks):
    cloud, sand = g.noise(70, 7, rough=.62, twist=.5), g.noise(.9, 4, rough=.75)
    pit = g.cells(6, at=g.vector("ADD", g.at, g.vector("SCALE", g.noise(2, 2, vector=True), scale=1.5))).between(.16, .08) * g.noise(9, 2).between(.55, .62)
    g.set(base_color=g.mix(g.shade(c, .55 + .75 * cloud + .16 * sand), g.shade(c, .3), pit * .6), roughness=rough - .15 * cloud, specular_ior_level=.35)
    g.bump(.4 * sand + 1.2 * cloud - 2 * pit, .2)


def _glass(g, c, rough, worn, marks):
    g.set(base_color=c, roughness=rough + .03 * g.smudge(marks), transmission_weight=1.0, ior=1.47)
    g.bump(g.noise(18, 1), .03)
    ray = g.node("ShaderNodeLightPath")  # without this, clear glass throws a black shadow
    thin = g.node("ShaderNodeMixShader", _V(g, ray.outputs["Is Shadow Ray"]) * .92)
    g.tree.links.new(g.main.outputs[0], thin.inputs[1])
    g.tree.links.new(g.node("ShaderNodeBsdfTransparent", c).outputs[0], thin.inputs[2])
    g.tree.links.new(thin.outputs[0], g.end.inputs[0])


def _opal(g, c, rough, worn, marks, glow=0.0):
    g.set(base_color=c, roughness=.4, subsurface_weight=.6, subsurface_radius=(1, .85, .7), subsurface_scale=8 * MM, coat_weight=1.0, coat_roughness=rough + .06 * g.smudge(marks))
    if glow:  # the eye sees an even, slightly darker rim; the room gets the full power
        facing = _V(g, g.node("ShaderNodeLayerWeight", .35).outputs["Facing"])
        seen = _V(g, g.node("ShaderNodeLightPath").outputs["Is Camera Ray"])
        g.set(emission_color=c, emission_strength=(1 - .4 * facing) * (seen * (1.3 - glow) + glow))


def _cloth(g, c, rough, worn, marks):
    # threads over and under, on whichever side of the thing we look at
    n = [g.math("ABSOLUTE", v) for v in g.split(_V(g, g.node("ShaderNodeTexCoord").outputs["Normal"]))]
    x, y, z = g.split(g.vector("ADD", g.here, g.vector("SCALE", g.noise(9, 3, vector=True), scale=.8)))
    up, side = n[2].between(.55, .62), n[0].between(.68, .74)
    u, v = g.mix(x, y, side * (1 - up), "FLOAT"), g.mix(z, y, up, "FLOAT")
    a, b = u * (math.pi / .75), v * (math.pi / .75)
    over = (g.math("SINE", a) * g.math("SINE", b)).between(-.15, .15)
    warp, weft = g.math("ABSOLUTE", g.math("SINE", a)), g.math("ABSOLUTE", g.math("SINE", b))
    thread = over * warp + (1 - over) * weft
    slub = g.noise(2.2, 3, g.join(u * .12, v, 0.0)) * over + g.noise(2.2, 3, g.join(u, v * .12, 7.0)) * (1 - over)
    g.set(base_color=g.shade(c, .55 + .35 * thread + .35 * (slub - .3) + .1 * g.noise(40, 2)), roughness=rough, sheen_weight=.25, sheen_roughness=.5, specular_ior_level=.15)
    g.bump(thread + .5 * slub, .22)


def _stone(g, c, rough, worn, marks):
    vein, grit = g.noise(30, 8, rough=.62, twist=1.0), g.noise(.9, 4, rough=.8)
    g.set(base_color=g.mix(g.shade(c, .55 + .8 * vein), g.shade(c, .35), g.noise(1.3, 3).between(.6, .72) * .5), roughness=rough + .1 * grit, specular_ior_level=.4)
    g.bump(grit + 3 * vein, .12)


_SURFACES = {  # what it is: recipe, colour, roughness
    "painted": (_painted, "#2e4a3f", .22), "aluminium": (_aluminium, "#d3d4d6", .38), "brushed": (_brush, "#cfd1d3", .30),
    "steel": (_steel, "#c3c4c5", .14), "brass": (_brass, "#dcb765", .20), "ceramic": (_ceramic, "#e9e4d8", .04), "clay": (_clay, "#b5613f", .80),
    "plastic": (_plastic, "#d8d3c6", .42), "rubber": (_rubber, "#1c1c1e", .62), "leather": (_leather, "#7a4a2b", .45), "wood": (_wood, "#b98a58", .42),
    "paper": (_paper, "#f1ece0", .90), "card": (_card, "#b58d60", .85), "plaster": (_plaster, "#e4ded2", .85), "concrete": (_concrete, "#a3a09a", .78),
    "glass": (_glass, "#ffffff", 0.0), "opal": (_opal, "#fff3df", .06), "cloth": (_cloth, "#8a8f86", .90),
    "stone": (_stone, "#8f8b84", .65),
}


def surface(kind, colour=None, rough=None, worn=0.0, marks=0.5, name=None, **more):
    """A surface that holds up close by: painted, aluminium, brushed, steel, brass, ceramic, clay, plastic, rubber, leather,
    wood, paper, card, plaster, concrete, stone, glass, opal, cloth.
    worn 0 to 1: bare edges on paint, tarnish on brass, thin glaze on ceramic. marks 0 to 1: finger marks and dust.
    opal takes glow=: how much light it gives to the room."""
    recipe, c, r = _SURFACES[kind]
    g = _Shader(name or kind)
    recipe(g, colour or c, r if rough is None else rough, worn, marks, **more)
    g.main.inputs["Base Color"].default_value, g.main.inputs["Roughness"].default_value = _linear(colour or c), r if rough is None else rough
    g.mat["drawn"] = 1  # glb() sends the plain values
    return g.mat


def _grain():
    """Tell each part which way its grain runs: along its longest side. lathe() and others have said so already."""
    for o in bpy.data.objects:
        if o.type in ("MESH", "CURVE", "FONT"):
            if "grain" not in o:
                size = [d / (k or 1) for d, k in zip(o.dimensions, o.scale)]
                o["grain"] = [float(i == size.index(max(size))) for i in range(3)]
            if "turned" not in o:
                o["turned"] = [0.0, 0.0, 0.0]


# ---------------------------------------------------------------- shapes

def _add(name, data, mat=None, place=False):
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        o.data.materials.append(mat)
    if place:
        o["place"] = 1  # part of the room, not of the subject
    return o


def lathe(name, profile, mat, steps=128, smooth=3, axis="Z"):
    """Turned things (cups, knobs, bottles, wheels): profile is [(radius, height), ...] from bottom to top.
    Go up the outside and come back down the inside to give it a wall. smooth rounds the corners; 0 keeps them sharp.
    axis="X" or "Y" lays it down, for wheels, knobs on a front, rollers. steps=8 gives an eight-sided body."""
    pts = [Vector((r, z)) for r, z in profile]
    on_axis = [p.x < 1e-5 for p in (pts[0], pts[-1])]
    for _ in range(smooth):  # corner cutting, end points stay
        cut = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            cut += [a.lerp(b, 0.2), a.lerp(b, 0.8)]
        pts = cut + [pts[-1]]
    if smooth and on_axis[0]:  # a round dome, not a cone with a point
        pts[0].y = pts[1].y + (pts[0].y - pts[1].y) * .4
    if smooth and on_axis[1]:
        pts[-1].y = pts[-2].y + (pts[-1].y - pts[-2].y) * .4
    verts, faces, rings = [], [], []
    for p in pts:
        if p.x < 1e-5:
            rings.append([len(verts)])
            verts.append((0, 0, p.y))
        else:
            rings.append(list(range(len(verts), len(verts) + steps)))
            verts += [(p.x * math.cos(2 * math.pi * i / steps), p.x * math.sin(2 * math.pi * i / steps), p.y) for i in range(steps)]
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            if len(a) == 1 and len(b) == 1:
                break
            if len(a) == 1:
                faces.append((a[0], b[j], b[i]))
            elif len(b) == 1:
                faces.append((a[i], a[j], b[0]))
            else:
                faces.append((a[i], a[j], b[j], b[i]))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if axis == "X":
        me.transform(Matrix.Rotation(math.radians(90), 4, "Y"))
    elif axis == "Y":
        me.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
    me.shade_smooth()
    o = _tidy(_add(name, me, mat))
    if steps < 32:
        soften(o, min(p.x for p in pts if p.x > 1e-5) * .05, 3)
    o["grain"], o["turned"] = [float(k == axis) for k in "XYZ"], [1.0, 1.0, 1.0]
    return o


def block(name, size, mat, at=(0, 0, 0), bevel=None, turn=(0, 0, 0)):
    """A box with softened edges. A perfectly sharp edge catches no light and reads as fake. `at` is its centre."""
    x, y, z = (s / 2 for s in size)
    v = [(a * x, b * y, c * z) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    o = _add(name, me, mat)
    o.location, o.rotation_euler = at, [math.radians(t) for t in turn]
    return soften(o, min(2.5 * MM, .12 * min(size)) if bevel is None else bevel)


def soften(o, width=0.02, segments=4):
    if width:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = width, segments, "ANGLE"
        w = o.modifiers.new("normals", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        o.data.shade_smooth()
    return o


def tube(name, points, radius, mat, closed=False):
    """Cables, handles, wire, rails: a smooth pipe through the points. radius can be a list, one for each point.
    Keep bends wider than three times the radius, or the inside of the bend swells like a belly."""
    c = bpy.data.curves.new(name, "CURVE")
    radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(points)
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = "3D", 1.0, 8, 24, True
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    s.use_cyclic_u = closed
    for bp, p, r in zip(s.bezier_points, points, radii):
        bp.co, bp.radius = p, r
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    return _add(name, c, mat)


def _round_corners(pts, r, n=8):
    out = []
    for i, p in enumerate(pts):
        a, b, p = Vector(pts[i - 1]), Vector(pts[(i + 1) % len(pts)]), Vector(p)
        k = min(r, (a - p).length * .5, (b - p).length * .5)
        a, b = p + (a - p).normalized() * k, p + (b - p).normalized() * k
        out += [tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * p + t * t * b) for t in np.linspace(0, 1, n)] if r else [tuple(p)]
    return out


def plate(name, outline, thick, mat, corner=0.0, holes=(), at=(0, 0, 0), turn=(0, 0, 0), bevel=None):
    """Anything cut out of a flat sheet: a tag, a bracket, a gear, a key. outline is [(x, y), ...] and lies on the ground;
    corner rounds its corners; a hole is (x, y, radius) or another outline. turn=(90, 0, 0) makes it stand up."""
    c = bpy.data.curves.new(name, "CURVE")
    b = min(.3 * thick, 1 * MM) if bevel is None else bevel
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = "2D", "BOTH", thick / 2 - b, b, 2, -b
    rings = [_round_corners(outline, corner)]
    for h in holes:
        rings.append([(h[0] + h[2] * math.cos(a), h[1] + h[2] * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 49)[:-1]] if np.ndim(h[0]) == 0 else list(h))
    for ring in rings:
        s = c.splines.new("POLY")
        s.points.add(len(ring) - 1)
        s.points.foreach_set("co", [v for x, y in ring for v in (x, y, 0, 1)])
        s.use_cyclic_u = True
    o = _solid(_add(name, c, mat))
    o.data.transform(Matrix.Translation((0, 0, thick / 2)))
    o.location, o.rotation_euler = at, [math.radians(t) for t in turn]
    return o


def _solid(o):
    """Turn a curve, letters or modifiers into a plain mesh. Returns the object, with the same name."""
    if o.type == "MESH" and not o.modifiers:
        return o
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    if o.type == "MESH":
        o.modifiers.clear()
        o.data = me
        return o
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(32))
    new = bpy.data.objects.new("x", me)
    for k in o.keys():
        new[k] = o[k]
    new.matrix_world = o.matrix_world
    bpy.context.scene.collection.objects.link(new)
    name = o.name
    bpy.data.objects.remove(o)
    new.name = me.name = name
    return new


def _tidy(o):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


# ---------------------------------------------------------------- size of things

def _things():
    return [o for o in bpy.data.objects if o.type in ("MESH", "CURVE", "FONT") and "place" not in o]


def _points(objects):
    """All corner points of the objects as they will be rendered."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    out = [np.zeros((0, 3))]
    for o in objects:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        a = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", a)
        m = np.array(e.matrix_world)
        out.append(a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
        e.to_mesh_clear()
    return np.concatenate(out)


def _middle(objects=None):
    """Centre and radius of the subject."""
    p = _points(objects or _things())
    if not len(p):
        return Vector((0, 0, .8)), 1.2
    lo, hi = p.min(0), p.max(0)
    return Vector((lo + hi) / 2), float(np.linalg.norm(hi - lo) / 2)


def _from(turn, rise):
    """The direction from the subject to somebody who stands at this turn (0 is the front) and rise."""
    a, r = math.radians(turn), math.radians(rise)
    return Vector((math.sin(a) * math.cos(r), -math.cos(a) * math.cos(r), math.sin(r)))


# ---------------------------------------------------------------- light

def _picture(name, pixels):
    """numpy (height, width, 3), first row at the top, in linear light -> Blender image"""
    h, w = pixels.shape[:2]
    full = np.ones((h, w, 4), np.float32)
    full[..., :3] = pixels[::-1]
    im = bpy.data.images.new(name, w, h, float_buffer=True)
    im.pixels.foreach_set(full.ravel())
    im.update()
    return im


def _lamp(kind, name, at, look, power, colour, picture=None, **settings):
    """One lamp of a set-up. picture is what it looks like when metal reflects it: nothing in the world is an even white square."""
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = power, _linear(colour)[:3]
    for k, v in settings.items():
        setattr(d, k, v)
    o = bpy.data.objects.new(name, d)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    o["rig"] = 1
    bpy.context.scene.collection.objects.link(o)
    if not d.node_tree:
        d.use_nodes = True
    if picture is not None:
        g = _Nodes(d.node_tree)
        if kind == "AREA":
            where = _V(g, g.node("ShaderNodeNewGeometry").outputs["Parametric"])
        else:  # a projector: the picture spreads with the light
            x, y, z = g.split(_V(g, g.node("ShaderNodeTexCoord").outputs["Normal"]))
            z = g.math("ABSOLUTE", z)
            where = g.join(g.math("DIVIDE", x, z) * 1.55 + .5, g.math("DIVIDE", y, z) * 1.55 + .5, 0.0)
        im = g.node("ShaderNodeTexImage", where, image=_picture(name, np.repeat(picture[..., None], 3, 2)), extension="CLIP")
        g.tree.links.new(im.outputs[0], next(n for n in g.tree.nodes if n.type == "EMISSION").inputs[0])
    return o


def _pattern(kind, seed=3):
    """The face of a lamp, or what stands between the sun and the scene: 1 is open, 0 is closed."""
    n = 512 if kind in ("blinds", "panes", "leaves") else 128
    y, x = np.mgrid[0:n, 0:n] / n
    soft = lambda d, w: np.clip(d / w + .5, 0, 1)
    edge = np.maximum(np.abs(x - .5), np.abs(y - .5))
    if kind == "cloth":  # a lamp behind cloth: bright in the middle
        return 1.75 * np.exp(-((x - .5) ** 2 + (y - .5) ** 2) * 5.5) * soft(.47 - edge, .06)
    if kind == "window":  # sky above, darker houses and trees below, bars between the panes
        bars = soft(np.abs(x - .5) - .018, .012) * soft(np.minimum(np.abs(y - .34), np.abs(y - .67)) - .012, .01) * soft(.49 - edge, .01)
        return bars * (1.45 - .5 * y - .75 * soft(y - .72 + .05 * np.sin(x * 11), .10))
    if kind == "blinds":
        slat = np.abs((y * 13 + .06 * np.sin(x * 9)) % 1 - .5)
        return soft(.27 - slat, .10) * soft(.44 - np.abs(x - .5), .012) * soft(.46 - np.abs(y - .5), .012) * (1 - soft(.006 - np.abs(x - .30), .006)) * (1 - soft(.006 - np.abs(x - .72), .006))
    if kind == "panes":
        px, py = np.abs((x - .26) / .48 * 2 % 1 - .5), np.abs((y - .2) / .6 * 3 % 1 - .5)
        inside = (np.abs(x - .5) < .24) & (np.abs(y - .5) < .30)
        return soft(.455 - px, .02) * soft(.462 - py, .02) * inside
    out = np.ones((n, n))  # leaves
    rng = np.random.default_rng(seed)
    for layer, (count, size, blur) in enumerate(((26, .10, .010), (30, .075, .025), (34, .06, .05))):
        shade = np.zeros((n, n))
        for _ in range(count):
            cx, cy, a = rng.uniform(-.05, 1.05), rng.uniform(-.05, 1.05), rng.normal(.6, .7)
            u, v = (x - cx) * math.cos(a) + (y - cy) * math.sin(a), -(x - cx) * math.sin(a) + (y - cy) * math.cos(a)
            u = u / (size * rng.uniform(.7, 1.3))
            w = .34 * size * np.sqrt(np.clip(1 - u * u, 0, 1)) * (1 - .45 * u)
            shade = np.maximum(shade, soft(w - np.abs(v), blur) * (np.abs(u) < 1))
        out *= 1 - .9 * shade
    return out


_ROOMS = {  # main light (turn from the camera, rise), then how bright the room is: above, around, below, and towards the main light
    "window": (-62, 30, .30, .20, .05, .9), "overhead": (165, 64, .30, .14, .05, .3), "overcast": (-40, 60, 1.6, .60, .12, .3), "noon": (-52, 48, .34, .40, .10, .2),
    "low": (-80, 12, .20, .26, .05, .8), "blinds": (-62, 27, .13, .10, .04, .6), "leaves": (-58, 36, .18, .14, .05, .5), "panes": (-64, 27, .12, .09, .04, .6),
    "edge": (145, 40, .06, .045, .012, .3), "strip": (-84, 18, .010, .006, .002, .5), "flash": (0, 0, .05, .035, .01, 0), "two": (0, 0, .02, .012, .004, 0),
    "night": (0, 40, .03, .02, .006, 0),
}


def light(kind="window", strength=1.0, warm="#fff3e4", cool="#e2eaff", turn=None, rise=None, colours=None, seed=3):
    """Lights and a room to reflect. The set-up grows and shrinks with your objects, so make those first. Call again to replace it.

    window    one big window from the side: for most things            overhead  a large soft light above and behind: food, flat lays
    overcast  no direction, quiet                                      noon      small hard sun, for outdoor and playful things
    low       last sun of the day, long shadows                        edge      from behind, for dark and shiny things
    blinds, leaves, panes   sun through something: the pattern falls on the object and on the wall behind it
    strip     black room, one long lamp: draws the outline of metal and glass
    flash     on the camera: hard, close, a black shadow               two       one colour from each side, colours=(left, right)
    night     almost dark: for things that give light. Add a glowing surface or a lamp(), a floor(False) and a wall(y, False)

    turn moves the whole set-up: it is where the main light stands, in the same degrees as the camera (0 is the front, -90 the
    left, 180 behind). Without it the light takes its best angle to the first camera that frame() sets, and stays there.
    rise is how high it stands. A path to a black and white picture instead of a kind throws that picture, like a slide."""
    if kind == "two" and not colours:
        raise ValueError('light("two") needs your own colours: colours=("#......", "#......") for left and right')
    if kind not in _ROOMS and not os.path.exists(kind):
        raise ValueError(f"light: no kind and no picture called {kind!r}. Kinds: {', '.join(_ROOMS)}")
    _state["light"] = lambda: _light(kind, strength, warm, cool, turn, rise, colours, seed)
    _state["light"]()
    if turn is not None or "shot" in _state:
        _state.pop("light")


def _light(kind, strength, warm, cool, turn, rise, colours, seed):
    s = bpy.context.scene
    _state.pop("flash", None)
    for o in [o for o in bpy.data.objects if "rig" in o]:
        bpy.data.objects.remove(o)
    room = _ROOMS.get(kind, _ROOMS["panes"])
    ahead = _state.get("shot", {}).get("turn", 0)
    turn, rise = room[0] + ahead if turn is None else turn, room[1] if rise is None else rise
    mid, radius = _middle()
    k = radius / 1.2  # the set-ups are built for a thing of about 2 units
    to = _from(turn, rise)
    p = k * k * strength

    # the room: a soft picture all round, so that metal and glass have something to show
    v, u = np.mgrid[0:64, 0:128]
    a, up = (.5 - (u + .5) / 128) * 2 * np.pi, (.5 - (v + .5) / 64) * np.pi
    d = np.stack([np.cos(a) * np.cos(up), np.sin(a) * np.cos(up), np.sin(up)], -1)
    above, around, below, towards = room[2:]
    z = d[..., 2]
    grey = np.where(z > 0, around + (above - around) * np.abs(z) ** .8, below + (around - below) * np.clip(1 + z * 6, 0, 1))
    blots = sum(np.cos(d @ np.array(w) + i) for i, w in enumerate(((3, 1, 4), (-2, 5, 1), (6, -3, 2), (1, 2, -7)))) / 4
    grey = grey * (1 + towards * 2 * np.clip(d @ np.array(to), 0, 1) ** 2) * (1 + .35 * blots) * strength
    one, other, side = (colours[0], colours[1], d[..., 0]) if kind == "two" else (cool, cool if kind == "overcast" else warm, d @ np.array(to))
    side = np.clip(side * .5 + .5, 0, 1)[..., None]
    if not s.world.node_tree:
        s.world.use_nodes = True
    g = _Nodes(s.world.node_tree)
    sky = g.node("ShaderNodeTexEnvironment", image=_picture("room", grey[..., None] * (np.array(_linear(one)[:3]) * (1 - side) + np.array(_linear(other)[:3]) * side)))
    g.tree.links.new(sky.outputs[0], next(n for n in g.tree.nodes if n.type == "BACKGROUND").inputs[0])

    def box(name, turn, rise, width, height, power, colour, far=5.0, look="cloth"):
        _lamp("AREA", name, mid + _from(turn, rise) * far * k, mid, power * p, colour, _pattern(look), shape="RECTANGLE", size=width * k, size_y=height * k)

    def sun(power, angle, colour):
        _lamp("SUN", "sun", mid + to * 8 * k, mid, power * strength, colour, angle=math.radians(angle))

    if kind == "window":
        box("window", turn, rise, 3.4, 4.2, 640, warm, look="window")
        box("kiss", turn + 165, 22, .6, 4, 45, cool)
    elif kind == "overhead":
        box("above", turn, rise, 4.5, 3.4, 900, warm, 4)
        box("front", turn + 180, 25, 3, 2, 60, cool, 6)
    elif kind == "noon":
        sun(4.4, 1.0, warm)
    elif kind == "low":
        sun(6.5, 1.4, warm if warm != "#fff3e4" else "#ffb877")
    elif kind == "edge":
        box("back", turn, rise, 3, 3, 1100, cool, 6)
        box("strip", turn + 145, 18, .5, 4, 200, warm)
    elif kind == "strip":
        box("strip", turn, rise, .32, 6, 330, warm)
    elif kind == "two":
        box("left", ahead - 80, 20, 1.6, 4, 650, colours[0])
        box("right", ahead + 80, 20, 1.6, 4, 650, colours[1])
    elif kind == "flash":
        _state["flash"] = strength
        if s.camera:
            _flash()
    elif kind not in ("night", "overcast"):
        gobo = _pattern(kind, seed) if kind in _ROOMS else _read(kind)[..., 0]
        _lamp("SPOT", "sun", mid + to * 11 * k, mid, 26000 * p, warm, gobo, spot_size=math.radians(60), spot_blend=0.0, shadow_soft_size=.05 * k)


def _flash():
    """The flash sits on the camera, a little up and to the left, so it moves when frame() moves the camera."""
    for o in [o for o in bpy.data.objects if o.name.startswith("flash")]:
        bpy.data.objects.remove(o)
    cam, (mid, radius) = bpy.context.scene.camera, _middle()
    far = (cam.location - mid).length
    at = cam.location + cam.rotation_euler.to_matrix() @ Vector((-.06, .10, 0)) * far
    _lamp("AREA", "flash", at, mid, 38 * far * far * _state["flash"], "#fff8ee", shape="RECTANGLE", size=.03 * far, size_y=.02 * far)


def lamp(at, power=60, colour="#ffd9a0", radius=0.1):
    """A small round light source, for bulbs, candles and screens. Glowing materials alone rarely light the room."""
    d = bpy.data.lights.new("lamp", "POINT")
    d.energy, d.shadow_soft_size, d.color = power * (.01 / MM) ** -2, radius, _linear(colour)[:3]
    o = bpy.data.objects.new("lamp", d)
    o.location = at
    bpy.context.scene.collection.objects.link(o)
    return o


# ---------------------------------------------------------------- place

def floor(shadow_only=True, colour="#ffffff", rough=0.8, mat=None):
    """shadow_only keeps just the contact shadow, so the picture sits on any page colour. Give it the colour of the page
    all the same: the ground throws its colour back onto the object."""
    me = bpy.data.meshes.new("floor")
    far = 40 * _middle()[1]
    me.from_pydata([(-far, -far, 0), (far, -far, 0), (far, far, 0), (-far, far, 0)], [], [(0, 1, 2, 3)])
    o = _add("floor", me, mat or material("floor", colour, rough=rough), True)
    o.is_shadow_catcher = shadow_only
    return o


def wall(y=1.0, shadow_only=True, colour="#ffffff", rough=0.8, mat=None):
    """An upright plane behind the object (larger y is further back), for things that lean or hang, and for shadows to fall on."""
    o = floor(shadow_only, colour, rough, mat)
    o.name = "wall"
    o.rotation_euler, o.location, o.visible_shadow = (math.radians(90), 0, 0), (0, y, 0), False  # lights may stand behind it
    return o


def sweep(mat=None, back=1.0):
    """The paper roll of a photo studio: the ground curves up into a wall, with no line behind the object.
    back moves the curve further away. It turns with the camera."""
    mid, r = _middle()
    y, bend = 2.0 * r * back, 1.8 * r
    prof = [(-16 * r, 0)] + [(y + bend * math.sin(a), bend - bend * math.cos(a)) for a in np.linspace(0, math.pi / 2, 24)] + [(y + bend, 16 * r)]
    v = [(x, y, z) for x in (-20 * r, 20 * r) for y, z in prof]
    n = len(prof)
    me = bpy.data.meshes.new("sweep")
    me.from_pydata(v, [], [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)])
    me.shade_smooth()
    o = _add("sweep", me, mat or surface("paper", "#d9d4ca"), True)
    o.location, o["faces_camera"], o.visible_shadow = (mid.x, mid.y, 0), 1, False
    return o


def table(mat, front=.45, thick=None, width=9.0):
    """A table top at height 0 with its front edge in the picture. front is how far the edge lies before the object, in object sizes."""
    mid, r = _middle()
    p = _points(_things())
    y0 = (p[:, 1].min() if len(p) else -1) - front * r
    thick = thick or 32 * MM
    o = block("table", (width * r, 5 * r, thick), mat, (mid.x, y0 + 2.5 * r, -thick / 2))
    o["place"] = 1
    return o


# ---------------------------------------------------------------- camera

def frame(objects, turn=30, rise=15, lens=85, margin=1.12, aspect=None, shift=(0, 0), flat=False, fstop=None, focus=None):
    """Point a camera at the objects and fit them. margin under 1 crops in, which is often the better picture.
    shift moves the subject inside the frame, for example (0.2, 0) leaves room for words.
    flat=True gives a view without perspective, for side views and drawings to scale (use turn=0, rise=0).
    fstop=5.6 blurs what is before and behind (real numbers: 2.8 is a lot, 11 is little). focus is an object or a point;
    without it the nearest third of the subject is sharp."""
    s = bpy.context.scene
    pts = _points(objects)
    lo, hi = pts.min(0), pts.max(0)
    mid = Vector((lo + hi) / 2)
    cam = s.camera
    if not cam:
        cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        s.collection.objects.link(cam)
        s.camera = cam
    cam.data.lens = lens
    view = _from(turn, rise)
    cam.rotation_euler = (-view).to_track_quat("-Z", "Y").to_euler()
    q = cam.rotation_euler.to_matrix()
    right, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    asp = aspect or s.render.resolution_x / s.render.resolution_y
    half = (36 / 2) / lens
    hx, hy = (half, half / asp) if asp >= 1 else (half * asp, half)
    d = pts - np.array(mid)
    across, high, near = np.abs(d @ np.array(right)), np.abs(d @ np.array(up)), d @ np.array(view)
    dist = float(max((across * margin / hx + near).max(), (high * margin / hy + near).max()))  # nearest distance at which every point is inside
    cam.data.type = "PERSP"
    if flat:
        w, h = across.max() * 2 * margin, high.max() * 2 * margin
        cam.data.type, cam.data.ortho_scale = "ORTHO", max(w, h * asp) if asp >= 1 else max(w / asp, h)
        dist = max(float(np.linalg.norm(hi - lo)) * 2, dist)
    cam.location = mid + view * dist
    cam.data.shift_x, cam.data.shift_y = -shift[0], -shift[1]
    cam.data.clip_start, cam.data.clip_end = dist * .02, dist * 50
    lens_data = cam.data.dof
    lens_data.use_dof = bool(fstop)
    if fstop:
        far = dist - near.max() * .6
        if focus is not None:
            far = (cam.location - (_middle([focus])[0] if hasattr(focus, "data") else Vector(focus))).dot(view)
        lens_data.focus_distance, lens_data.aperture_fstop = far, fstop * MM  # Blender takes one unit for a metre
    for o in bpy.data.objects:
        if "faces_camera" in o:
            o.rotation_euler.z = math.radians(turn)
    _state["shot"] = dict(see=[o.name for o in objects], turn=turn, rise=rise, lens=lens, margin=margin, shift=list(shift), aspect=round(asp, 4), flat=flat)
    if "light" in _state:  # it waited for the camera
        _state.pop("light")()
    if "flash" in _state:
        _flash()
    if not _state.get("quiet"):
        if flat:
            half = cam.data.ortho_scale / 2
            hx, hy = (half, half / asp) if asp >= 1 else (half * asp, half)
        print(_seen(objects, pts, cam, hx, hy, flat))
    return cam


def _seen(objects, pts, cam, hx, hy, flat, n=48):
    """What the picture will show, found with a few thousand rays instead of a render."""
    s = bpy.context.scene
    bpy.context.view_layer.update()
    dg, m = bpy.context.evaluated_depsgraph_get(), cam.matrix_world
    local = (pts - np.array(m.translation)) @ np.array(m.to_3x3())
    at = local[:, :2] / (1 if flat else -local[:, 2:3])
    lo, hi, big = at.min(0), at.max(0), 2 * max(hx, hy)
    mine, first, hiders, inside, hits = {o.name for o in objects}, set(), {}, 0, 0
    for x in np.linspace(lo[0], hi[0], n):
        for y in np.linspace(lo[1], hi[1], n):
            start = m @ Vector((x, y, 0)) if flat else m.translation.copy()
            way = (m.to_3x3() @ Vector((0, 0, -1) if flat else (x, y, -1))).normalized()
            before = None
            for _ in range(8):
                hit, where, _, _, o, _ = s.ray_cast(dg, start, way)
                if not hit:
                    break
                if o.name in mine:
                    hits += 1
                    inside += bool(abs(x - cam.data.shift_x * big) <= hx and abs(y - cam.data.shift_y * big) <= hy)
                    if before:
                        hiders[before] = hiders.get(before, 0) + 1
                    else:
                        first.add(o.name)
                    break
                before, start = before or o.name, where + way * 1e-4 * (where - m.translation).length
    hits = max(hits, 1)
    fill = inside * (hi[0] - lo[0]) * (hi[1] - lo[1]) / (n - 1) ** 2 / (4 * hx * hy)
    lost = [o.name for o in objects if o.name not in first]
    return (f"frame: the subject fills {min(fill, 1):.0%} of the picture, {inside / hits:.0%} of it is inside"
            + "".join(f", {c / hits:.0%} hidden behind {k}" for k, c in sorted(hiders.items(), key=lambda h: -h[1])[:3] if c / hits > .01)
            + (f", hidden or tiny: {', '.join(lost[:4])}" if lost else ""))


def scout(path, objects, turn=30, rise=15, lens=85, aspect=4 / 3, **more):
    """Nine quick views round the one you plan, on one sheet with their numbers: choose by eye before the real render.
    In the middle is your view; to the sides turn changes, up and down rise changes, and the corners change the lens as well."""
    from PIL import Image, ImageDraw
    was, _state["quiet"] = _state.get("quiet"), True
    frame(objects, turn, rise, lens, aspect=aspect, **more)  # the light takes its place from the planned view
    w, h = (400, round(400 / aspect)) if aspect >= 1 else (round(400 * aspect), 400)
    page = Image.new("RGB", (w * 3, h * 3))
    pen = ImageDraw.Draw(page)
    for row, (up, k) in enumerate(((12, 1.6), (0, 1), (-9, .5))):
        for col, side in enumerate((-22, 0, 22)):
            v = dict(turn=turn + side, rise=max(rise + up, 1), lens=round(lens * (k if side else 1)))
            frame(objects, aspect=aspect, **v, **more)
            small = Image.fromarray((_render(w * 3 // 4, h * 3 // 4, 6, False).clip(0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
            page.paste(small, (col * w, row * h))
            pen.text((col * w + 8, row * h + 6), "  ".join(f"{a} {b}" for a, b in v.items()) + ("   your plan" if not side and not up else ""), fill="white", stroke_width=2, stroke_fill="black", font_size=16)
    frame(objects, turn, rise, lens, aspect=aspect, **more)
    page.save(path)
    _state["quiet"] = was
    print(f"scout {path}: open it and take the numbers of the best view into frame()")


# ---------------------------------------------------------------- pictures

def _read(path):
    """Any picture file as numpy, 0 to 1, first row at the top, untouched by colour management."""
    im = bpy.data.images.load(os.path.abspath(path))
    im.colorspace_settings.name, im.alpha_mode = "Non-Color", "CHANNEL_PACKED"
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1].copy()


def _render(width, height, samples, transparent, exposure=0.0):
    """Render with few bounces where they do not matter. Returns numpy, 0 to 1."""
    s, c = bpy.context.scene, bpy.context.scene.cycles
    _grain()
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = width, height, 100
    c.samples, c.use_denoising, c.adaptive_threshold = samples, True, .02
    c.caustics_reflective = c.caustics_refractive = False
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 8, 3, 4, 8
    film = {"soft": ("AgX", "AgX - Medium High Contrast"), "true": ("Khronos PBR Neutral", "None"), "flat": ("Standard", "None")}[_state.get("film", "soft")]
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = *film, exposure
    s.render.film_transparent = transparent
    if transparent and not any(o.is_shadow_catcher for o in bpy.data.objects):
        floor(True)
    f = s.render.image_settings
    f.file_format, f.color_mode, f.color_depth = "PNG", "RGBA" if transparent else "RGB", "16"
    s.render.filepath = os.path.join(bpy.app.tempdir, f"studio-{os.getpid()}.png")
    bpy.ops.render.render(write_still=True)
    a = _read(s.render.filepath)
    return _clear_haze(a) if transparent else a[..., :3]


def still(path, width=1600, height=1200, samples=96, transparent=True, exposure=0.0, draft=False, clay=False):
    """Call frame() again if you change the proportions, or pass aspect=width/height to it.
    draft=True takes seconds and is good enough to judge the composition. exposure is in stops: 1 is twice as bright.
    clay=True shows everything in grey, to judge shape and light alone; clay="main" with the main light only."""
    layer = bpy.context.view_layer
    if draft:
        k = min(1, 560 / max(width, height))
        width, height, samples = round(width * k), round(height * k), 10
    lamps = [o for o in bpy.data.objects if "rig" in o][1:] if clay == "main" else []
    layer.material_override = material("grey clay", "#9a9a98", rough=.8) if clay else None
    for o in lamps:
        o.hide_render = True
    t = time.time()
    a = _render(width, height, samples, transparent, exposure)
    layer.material_override = None
    for o in lamps:
        o.hide_render = False
    _save(a, path, 2 if draft else 1)
    print(f"still {path} {width}x{height} {os.path.getsize(path) // 1024} KB {time.time() - t:.0f} s")
    return path


def _clear_haze(a, cut=.05):
    """The ground leaves a faint grey veil up to the edge of the picture, which would show as a box on a coloured page."""
    veil = (a[..., :3].max(-1) < .04) & (a[..., 3] < .97)
    a[..., 3] = np.where(veil, np.clip((a[..., 3] - cut) / (1 - cut), 0, 1), a[..., 3])
    return a


def _save(a, path, enlarge=1):
    a = np.clip(a * 255 + np.random.default_rng(1).random(a.shape[:2])[..., None], 0, 255.99).astype(np.uint8)  # a trace of noise hides steps in soft shadows
    kind = os.path.splitext(path)[1].lower()
    try:
        from PIL import Image
    except ImportError:  # inside an installed Blender: let Blender write the file
        h, w = a.shape[:2]
        full = np.full((h, w, 4), 255, np.uint8)
        full[..., :a.shape[2]] = a
        im = bpy.data.images.new("out", w, h, alpha=True)
        im.pixels.foreach_set((full[::-1] / 255).astype(np.float32).ravel())
        im.filepath_raw, im.file_format = os.path.abspath(path), {".webp": "WEBP", ".jpg": "JPEG", ".jpeg": "JPEG"}.get(kind, "PNG")
        im.save()
        return
    im = Image.fromarray(a[..., :3] if kind in (".jpg", ".jpeg") else a)
    if enlarge > 1:  # small pictures are hard to judge
        im = im.resize((im.width * enlarge, im.height * enlarge), Image.LANCZOS)
    im.save(path, **({} if kind == ".png" else {"quality": 88}))


def glb(path, objects=None):
    """One GLB with +Y up and modifiers applied. A browser cannot read the drawn surfaces, so it gets their plain colour,
    roughness and metal. Then compress it:
    npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp"""
    keep = objects or [o for o in bpy.data.objects if o.type in ("MESH", "CURVE", "EMPTY") and "place" not in o]
    was = []
    for m in {k.material for o in keep for k in o.material_slots if k.material and "drawn" in k.material}:
        t = m.node_tree
        main, end = (next(n for n in t.nodes if n.type == k) for k in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"))
        links = [x for n in (main, end) for i in n.inputs for x in i.links]
        was.append((t, [(x.from_socket, x.to_socket) for x in links]))
        for x in links:
            t.links.remove(x)
        t.links.new(main.outputs[0], end.inputs[0])
    for o in bpy.data.objects:
        o.select_set(o in keep)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path), use_selection=True, export_apply=True, export_yup=True)
    for t, links in was:
        for a, b in links:
            t.links.new(a, b)
    print("glb", path, os.path.getsize(path) // 1024, "KB")
