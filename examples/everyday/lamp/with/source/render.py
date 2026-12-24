import sys, math, time
sys.path.insert(0,"../../../../../skills/no-two-alike/scripts/blender")
sys.dont_write_bytecode=True
from studio import *
from mathutils import Matrix, Vector, Euler

FIN={"alu":("#c4c4c0",0.34,1.0),"green":("#21463a",0.36,0.35),"brick":("#a4402a",0.42,0.25)}
a=sys.argv[1:]
finish=a[0]; angles=[int(x) for x in a[1].split(",")]; W,H,SPP=int(a[2]),int(a[3]),int(a[4]); mode=a[5] if len(a)>5 else "night"; out=a[6] if len(a)>6 else "."

s=start()
col,rough,metal=FIN[finish]
body=material("body",col,rough=rough,metal=metal,bump=0.05 if finish=="alu" else 0.03,bump_scale=120)
alu=material("alu","#c4c4c0",rough=0.3,metal=1.0)
dark=material("dark","#141312",rough=0.6)

def lamp(body,x=0.0,tilt=0.0,az=-20,glow=1.0,lightpow=1.0):
    objs=[]
    def L(n,p,m,**k):
        o=lathe(n,p,m,**k); objs.append(o); return o
    base=[L("felt",[(0,0),(0.52,0),(0.52,0.025),(0,0.025)],dark,smooth=0),
          L("base",[(0,0.022),(0.50,0.022),(0.55,0.05),(0.55,0.25),(0.50,0.29),(0.33,0.292),(0,0.292)],body,smooth=3),
          L("ring",[(0.30,0.288),(0.31,0.297),(0.325,0.297),(0.335,0.288)],alu,smooth=1),
          L("foot",[(0.0,0.29),(0.13,0.29),(0.12,0.34),(0.082,0.36),(0,0.36)],body,smooth=2),
          L("stem",[(0,0.34),(0.07,0.34),(0.07,1.62),(0,1.62)],alu,smooth=0),
          L("cup",[(0,1.55),(0.085,1.55),(0.125,1.68),(0.128,1.73),(0.112,1.735),(0,1.69)],body,smooth=2)]
    usb=block("usb",(0.13,0.03,0.045),dark,at=(0.25,-0.488,0.14),bevel=0.02,turn=(0,0,27)); base.append(usb); objs.append(usb)
    for o in base: o.location.x+=x
    piv=bpy.data.objects.new("pivot",None); s.collection.objects.link(piv)
    piv.location=(x,0,1.75)
    ball=L("ball",[(0,-0.11)]+[(0.11*math.cos(t),0.11*math.sin(t)) for t in [math.radians(d) for d in range(-80,81,10)]]+[(0,0.11)],alu,smooth=0)
    neck=L("neck",[(0,0.08),(0.065,0.08),(0.065,0.17),(0.14,0.2),(0,0.2)],body,smooth=1)
    dish=L("dish",[(0,0.18),(0.30,0.185),(0.50,0.23),(0.595,0.31),(0.60,0.375),(0.565,0.38),(0.55,0.34),(0,0.34)],body,smooth=3)
    gm=material("opal%d"%len(bpy.data.materials),"#f4e6d0",rough=0.22,coat=0.5)
    p=next(n for n in gm.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    nt=gm.node_tree
    if glow:
        # brighter in the middle, warmer and dimmer at the rim, as opal glass is
        lw=nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value=0.35
        mr=nt.nodes.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value=2.6*glow; mr.inputs["To Max"].default_value=0.75*glow
        nt.links.new(lw.outputs["Facing"],mr.inputs["Value"])
        nt.links.new(mr.outputs[0],p.inputs["Emission Strength"])
        p.inputs["Emission Color"].default_value=(1.0,0.58,0.27,1)
        p.inputs["Base Color"].default_value=(0.25,0.2,0.15,1)
    R,h=0.555,0.35
    prof=[(0,0.34)]+[(R*math.cos(math.radians(d)),0.37+h*math.sin(math.radians(d))) for d in range(0,90,6)]+[(0,0.37+h)]
    glass=L("glass",prof,gm,smooth=0)
    if glow: glass.visible_diffuse=False; glass.visible_shadow=False
    for o in (ball,neck,dish,glass): o.parent=piv
    piv.rotation_euler=Euler((0,math.radians(tilt),math.radians(az)),"XYZ")
    def lamp_light(name,kind,z,power,**k):
        d=bpy.data.lights.new(name,kind); d.color=(1.0,0.55,0.24); d.energy=power
        for kk,v in k.items(): setattr(d,kk,v)
        o=bpy.data.objects.new(name,d); s.collection.objects.link(o); o.parent=piv; o.location=(0,0,z)
        o.visible_camera=False; o.visible_glossy=False
        return o
    if lightpow:
        q=lamp_light("beam","AREA",0.75,330*lightpow,shape="DISK",size=0.85,spread=math.radians(125))
        q.rotation_euler=(math.pi,0,0)
        lamp_light("spill","POINT",1.0,34*lightpow,shadow_soft_size=0.4)
    return objs+[usb]

world=s.world; world.use_nodes=True
bg=next(n for n in world.node_tree.nodes if n.type=="BACKGROUND")
def area(name,at,size,power,colour,to=(0,0,1)):
    d=bpy.data.lights.new(name,"AREA"); d.shape,d.size,d.energy,d.color="DISK",size,power,colour
    o=bpy.data.objects.new(name,d); s.collection.objects.link(o); o.location=at
    o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat("-Z","Y").to_euler(); o.visible_camera=False
    return o
cam=bpy.data.objects.new("cam",bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera=cam
def aim(target,width,rise,lens=70):
    cam.data.lens=lens; dist=width*lens/36
    r=math.radians(rise); v=Vector((0,-math.cos(r),math.sin(r)))
    cam.location=Vector(target)+v*dist; cam.rotation_euler=(-v).to_track_quat("-Z","Y").to_euler()

s.render.resolution_x,s.render.resolution_y=W,H
s.cycles.samples=SPP; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=0.02
s.render.use_persistent_data=True
s.render.image_settings.file_format="WEBP"; s.render.image_settings.quality=84
s.view_settings.look="AgX - Medium High Contrast"

if mode=="night":
    bg.inputs[0].default_value=(0.16,0.22,0.36,1); bg.inputs[1].default_value=0.22
    wall(1.35,False,"#a9a298",0.92)
    floor(False,"#6d5440",0.5)
    area("moon",(-5,-5,4),2.5,330,(0.55,0.68,1.0))
    aim((0.9,0,1.0),6.4,11)
for t in angles:
    for o in list(bpy.data.objects):
        if o.type!="CAMERA" and o.name not in ("floor","wall","moon"): bpy.data.objects.remove(o)
    if mode=="night":
        lamp(body,0,t)
        path=f"{out}/{finish}-{t:02d}.webp"
    s.render.filepath=path; t0=time.time(); bpy.ops.render.render(write_still=True); print("DONE",path,round(time.time()-t0),"s",flush=True)
