import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from stops import *
import film
which=sys.argv[1].split(',')
LV={'chicco':(1.3,2.0),'sit':(1.3,1.8),'lean':(1.5,2.4),'lie':(1.5,1.3),'dim':(.4,.6),'this':(1.0,2.2)}
for w in which:
    name,form=w.split(':')
    S,meta,heads=build(name,form)
    reg=CAM[(name,form)]; k=(8 if form=='wide' else 8.5); px=(round((reg[1]-reg[0])*k),round((reg[3]-reg[2])*k))
    camera(*reg,*px); setup(14,3)
    acc=0; lv=LV[name]
    only_lamp('day'); glass_on(heads,-1); acc=linear()*lv[1]
    for k in range(len(heads)):
        only_lamp(k); glass_on(heads,k); acc=acc+linear()*lv[0]*(1 if name!='this' else .8)
    film.save(acc,f'/srv/run3/scratch/lamp/r/d_{name}_{form}.png',exposure=1.6,contrast=1.3,sat=1.35)
    print('done',name,form,[round(v,1) for v in reg],json.dumps(meta['lamps']),flush=True)
