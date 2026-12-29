# tall 720x1280 takes for phone status. python vert.py name [t] ; restarts itself through vert.sh
from cshots import *
C={'wrist':(34,46,lambda i:.25+i/33*.6),'heartloop':(16,37,lambda i:i/16),'opening':(48,41,lambda i:i/47),'flowright':(44,52,lambda i:i/52),'flowleft':(40,52,lambda i:i/52),'fullbody':(40,84,lambda i:.08+i/39*.8)}
n=sys.argv[1]; k,lens,T=C[n]; one=len(sys.argv)>2; reset(720,1280,6); f=globals()[n](); s=bpy.context.scene; done=0
for i in ([int(sys.argv[2])] if one else range(k)):
    p=(HERE+'tmp/v-%s-%s.png'%(n,sys.argv[2])) if one else HERE+f'vout/{n}-{i:03d}.png'
    if not one and os.path.exists(p): continue
    f(T(i)); c=s.camera; c.data.lens=lens
    if n=='heartloop': c.location=(-.3,-14.2,1.4); aim(c,(.15,0,.5))
    if n=='wrist': c.data.shift_x=0
    shoot(p); done+=1
    if done>=26 and not one: sys.exit(3)
