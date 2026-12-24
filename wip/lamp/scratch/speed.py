import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from chicco import *
import resource
start(unit="cm")
fin='red'
room(fin); lam=lamp_object(fin,32); bulb(32,power=120000)
mat=paint('letters',FINISH[fin]['letters'],rough=.40)
L,sp=word('Ch','cco',mat); dusk(1.0)
x0,x1=sp[0][1],sp[-1][2]; w=(x1-x0)*1.10; mid=(x0+x1)/2; h=w*900/1440
camera(mid-w/2,mid+w/2,-0.235*h,0.765*h,720,450)
setup(32,3)
for k in ('lamp','day'):
    only(k); t=time.time(); c=time.process_time(); a=linear(); print(k,'wall %.0f s cpu %.0f s'%(time.time()-t,time.process_time()-c),flush=True)
