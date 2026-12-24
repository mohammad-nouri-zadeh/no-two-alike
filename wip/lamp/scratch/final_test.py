import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from stops import *
import film
name,form,spp,thr=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4])
S,meta,heads=build(name,form)
reg=dict(chicco=(-30,34,-9.5,28.5))[name]; k=float(sys.argv[5]); px=(round((reg[1]-reg[0])*k),round((reg[3]-reg[2])*k))
camera(*reg,*px); setup(spp,3)
bpy.context.scene.cycles.adaptive_threshold=thr; bpy.context.scene.cycles.adaptive_min_samples=8
for p,_ in heads: p['cup'].visible_camera=False; p['glass'].visible_camera=False
t=time.time(); c=time.process_time()
only_lamp(0); a=linear(); print('lamp',px,'wall %.0f cpu %.0f'%(time.time()-t,time.process_time()-c),flush=True)
t=time.time(); c=time.process_time()
only_lamp('day'); b=linear(); print('day',px,'wall %.0f cpu %.0f'%(time.time()-t,time.process_time()-c),flush=True)
np.savez(f'/srv/run3/scratch/lamp/r/ft_{name}.npz',lamp=a,day=b)
film.save(a*1.3+b*2.0,f'/srv/run3/scratch/lamp/r/ft_{name}.png',exposure=1.6,contrast=1.3,sat=1.35)
