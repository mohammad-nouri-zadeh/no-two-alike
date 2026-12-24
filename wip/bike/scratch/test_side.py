import sys; sys.path.insert(0, "/srv/run3/scratch/bike/blend")
from bike import *
start(unit="m")
kind = sys.argv[1]; opts = eval(sys.argv[2]) if len(sys.argv) > 2 else {}
m = materials(); objs, _ = bike(m, kind, **opts)
floor(False, "#8f8a82")
light("window", turn=-40, rise=40)
frame(objs, turn=float(sys.argv[4]) if len(sys.argv) > 4 else 0, rise=6, lens=100, margin=1.06, aspect=1.5)
still(sys.argv[3], 900, 600, samples=20, transparent=False)
