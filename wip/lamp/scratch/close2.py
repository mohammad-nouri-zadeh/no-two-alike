import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from chicco import *
import film
fin='red'; t=45
start(unit="cm"); room(fin); lamp_object(fin,t); bulb(t); 
mat=paint('letters',FINISH[fin]['letters'],rough=.40)
word('h','cc',mat,bevel=.15); dusk(1.0)
camera(-12,22,-3,33,380,402)
setup(24,3)
out={}
for k in ('lamp','day'):
    only(k); out[k]=linear()
    print(k,np.percentile(out[k],[50,90,99],axis=(0,1)).round(4).tolist(),flush=True)
np.savez('/srv/run3/scratch/lamp/r/close2.npz',**out)
