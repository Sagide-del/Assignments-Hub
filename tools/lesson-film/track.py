# where each labelled part is in every frame, without drawing anything
import sys; sys.argv=sys.argv[:1]+sys.argv[1:]; from cshots import *
for n in sys.argv[1].split(','):
    reset(1280,720,1); f=globals()[n](); s=bpy.context.scene; r={}
    for i in range(41):
        f(i/40); bpy.context.view_layer.update()
        for k,p in f.anchors.items(): v=wcv(s,s.camera,Vector(p)); r.setdefault(k,[]).append([round(v[0]*1280),round(720-v[1]*720)])
    json.dump(r,open(HERE+'ctrack-'+n+'.json','w')); print(n,{k:(v[0],v[-1]) for k,v in r.items()},flush=True)
