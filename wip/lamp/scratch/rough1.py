import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from chicco import *
start(unit="cm")
fin='red'
room(fin)
lam=lamp_object(fin,32)
bulb(32,power=9000)
mat=paint('letters',FINISH[fin]['letters'],rough=.40)
L,sp=word('Ch','cco',mat)
print(sp)
dusk(1.0)
x0,x1=sp[0][1],sp[-1][2]; w=(x1-x0)*1.10; mid=(x0+x1)/2
h=w*900/1440
camera(mid-w/2,mid+w/2,-0.235*h,0.765*h,720,450)
setup(32)
quick('/srv/run3/scratch/lamp/r/rough1.png')
