import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from chicco import *
import film
def move(objs, dx):
    for o in objs:
        if o.parent is None: o.location.x += dx
def go(name):
    setup(24,3); a=linear(); film.save(a,f'/srv/run3/scratch/lamp/r/{name}.png',exposure=1.6,contrast=1.3,sat=1.35); print(name,flush=True)
# B: three lamps in a row
start(unit="cm")
room('red')
for fin,t,x in (('red',0,-25),('green',45,-3),('alu',90,17)):
    l=lamp_object(fin,t); b=bulb(t,power=90000); b.name='b'+fin
    move(list(l.values())+[b],x)
dusk(3.0)
camera(-40,40,-11.5,38.5,576,360); go('roughB')
# C: very close, cut by two edges
start(unit="cm")
room('red'); lamp_object('red',45); bulb(45,power=120000); dusk(3.0)
camera(-24.5,11.5,-2.5,20.0,576,360); go('roughC')
