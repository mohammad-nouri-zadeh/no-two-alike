import sys
exec(open("render.py").read().split('if mode=="night":\n    bg')[0])
bg.inputs[0].default_value=(0.82,0.84,0.86,1); bg.inputs[1].default_value=0.55
s.view_settings.view_transform="Standard"; s.view_settings.look="None"
floor(True)
area("key",(-4,-3,5),3,300,(1.0,0.95,0.88))
s.render.film_transparent=True
s.render.image_settings.color_mode="RGBA"
lamp(body,0,int(a[1]),az=-20,glow=0,lightpow=0)
aim((0.08,0,1.2),3.15,12,85)
s.render.filepath=f"{out}/day-{finish}.webp"; bpy.ops.render.render(write_still=True)
from PIL import Image
im=Image.open(f"{out}/day-{finish}.webp").convert("RGBA")
im.putalpha(im.getchannel("A").point(lambda v:0 if v<=12 else round((v-12)*255/243)))
im.save(f"{out}/day-{finish}.webp",quality=88)
