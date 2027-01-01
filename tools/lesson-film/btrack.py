# where each labelled part of the cut-open cell is on the screen through the shot
import sys,json; sys.argv=['bio.py','none']; import bio
from bio import *; from bpy_extras.object_utils import world_to_camera_view as w
bpy.ops.wm.read_factory_settings(use_empty=True); import inspect
import org
src=inspect.getsource(org); print([l for l in src.split('\n') if 'def setup' in l or 'def scene' in l or 'resolution' in l][:6])
f=bio.ecell(); c=[o for o in bpy.data.objects if o.type=='CAMERA'][0]; s=bpy.context.scene; s.render.resolution_x=1280; s.render.resolution_y=720; s.camera=c
P=dict(nucleus=(-.57,.33,.75),mito=(-.35,-1.35,.5),er=(.80,.45,.58),golgi=(1.25,-.82,.42),ribo=(-.92,-.60,.32),lyso=(.35,-.75,.48)); T={k:[] for k in P}
for i in range(25):
    f(i/24); bpy.context.view_layer.update()
    for k,p in P.items(): q=w(s,c,V(p)); T[k].append([round(q.x*1280,1),round((1-q.y)*720,1)])
json.dump(T,open('vtrack-ecell.json','w')); print({k:(v[0],v[-1]) for k,v in T.items()})
