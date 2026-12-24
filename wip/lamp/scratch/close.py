import sys; sys.path.insert(0,'/srv/run3/scratch/lamp/blend')
from chicco import *
import film
fin=sys.argv[1]; t=float(sys.argv[2]); out=sys.argv[3]
start(unit="cm"); room(fin); lamp_object(fin,t); bulb(t); dusk(3.0)
camera(-8,13,-2.4,25.5,420,558)
setup(28,3); a=linear(); film.save(a,f'/srv/run3/scratch/lamp/r/{out}.png',exposure=1.6,contrast=1.3,sat=1.35); print('done',out,flush=True)
