import sys,time,json,os; sys.path.insert(0,'/tmp/claude-0/s/840284116895/scratchpad/look3d'); from circ import *; import re
from bpy_extras.object_utils import world_to_camera_view as wcv
OUT=HERE+'cout/'
ease=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x)))
mix=lambda a,b,t:tuple(x+(y-x)*t for x,y in zip(a,b))
def orbit(cam,a,b,at,at2=None):
    def f(t):
        q=mix(at,at2 or at,ease(t)); cam.location=mix(a,b,ease(t)); aim(cam,q); cam.data.dof.focus_distance=(cam.location-Vector(q)).length
    return f
def both(*F): return lambda t:[f(t) for f in F] and None
def rbc(mat):
    n,m=28,14; v=[];f=[]
    for i in range(m+1):
        a=i/m*math.pi; s=math.sin(a)
        for j in range(n): b=j/n*6.283; h=.5*max(0,1-s*s)**.5*(.207+2.003*s*s-1.123*s**4)*1.15*(1 if a<math.pi/2 else -1); v.append((s*math.cos(b),s*math.sin(b),h))
    for i in range(m):
        for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    o=mesh('rbc',v,f,mat); mod(o,'SUBSURF',levels=1,render_levels=1); o.location=(0,0,-900); return o
RB=lambda n='rb': solid(n,'#cf161c',.3,sss=.3,coat=.6,emit=.18)
BB=lambda n='bb': solid(n,'#2b5fe0',.3,sss=.3,coat=.6,emit=.22)
def spline(P):
    P=[np.array(p,float) for p in P]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; o=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for k in range(24): t=k/24; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-2]); o=np.array(o); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))]; return lambda q:np.array([np.interp(q*s[-1],s,o[:,k]) for k in range(3)])
def stream(P,wide,count,mat,size=.13,seed=1,turns=1):
    """Red cells moving along a path. One run of t is a whole number of steps, so the picture can repeat."""
    f=spline(P); rng=random.Random(seed); o=rbc(mat); C=[(copy(o,(0,0,0),size*rng.uniform(.85,1.1),(rng.random()*6,rng.random()*6,0)),i/count+rng.uniform(-.3,.3)/count,rng.random()*6.283,rng.random()**.5,rng.randint(-1,1),rng.randint(-1,1)) for i in range(count)]
    qs=np.linspace(0,1,len(wide))
    def at(t):
        for x,q0,a,r,w1,w2 in C:
            q=(q0+t*turns)%1; p=f(q); d=f(min(1,q+.01))-f(max(0,q-.01)); d=d/(np.linalg.norm(d)+1e-9); u=np.cross(d,[.3,.9,.2]); u/=np.linalg.norm(u); v=np.cross(d,u); R=np.interp(q,qs,wide)*r
            x.location=p+u*R*math.cos(a)+v*R*math.sin(a); k=min(1,q/.03,(1-q)/.03); s=size*max(.01,k); x.scale=(s,)*3; x.delta_rotation_euler=(w1*t*6.283,w2*t*6.283,0)
    return at
def veinish(n): return re.search(r'vein|vena|sinus|venous|venae|azyg',n,re.I)
def vessels(want=lambda n:True,glow=.22):
    with bpy.data.libraries.load(HERE+'vessels.blend',link=False) as(s,t): t.objects=[n for n in s.objects if want(n)]
    a,b=solid('a','#e01820',.3,coat=.6,emit=glow),solid('b','#2f62dd',.3,coat=.6,emit=glow); r=[]
    for o in t.objects:
        bpy.context.collection.objects.link(o); fit(o); paint(o,b if veinish(o.name) else a); r.append(o)
    return r,a,b
def glb(file,mat,want=lambda n:True):
    k=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=ATLAS+file); r=[]
    for o in list(set(bpy.data.objects)-k):
        if o.type!='MESH': continue
        if not want(o.name): bpy.data.objects.remove(o,do_unlink=True); continue
        o.data.transform(o.matrix_world); o.parent=None; o.matrix_world.identity(); fit(o); paint(o,mat); r.append(o)
    return r
BONE=lambda c=.86,g=.12: film('bone','#a9c6d2','#f2ffff',clear=c,glow=g,rough=.3,edge=.3)
def wave(m,axis,period):
    """A bright band that runs along the arteries, like the pulse. axis: a direction in space."""
    t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); N=t.nodes.new; tc=N('ShaderNodeTexCoord'); d=N('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; d.inputs[1].default_value=axis; s=N('ShaderNodeMath'); s.operation='SUBTRACT'; ab=N('ShaderNodeMath'); ab.operation='ABSOLUTE'; mr=N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=0; mr.inputs['From Max'].default_value=period; mr.inputs['To Min'].default_value=2.6; mr.inputs['To Max'].default_value=.18; mr.interpolation_type='SMOOTHSTEP'
    L=t.links.new; L(tc.outputs['Object'],d.inputs[0]); L(d.outputs['Value'],s.inputs[0]); L(s.outputs[0],ab.inputs[0]); L(ab.outputs[0],mr.inputs[0]); L(mr.outputs[0],p.inputs['Emission Strength']); return s.inputs[1]
# ---------- the body
def wrist():
    studio(3); arm=lambda o:max(v.co.x for v in o.data.vertices)<-5 and min(v.co.z for v in o.data.vertices)<-10
    r,a,b=vessels(lambda n:re.search(r'\.r$',n))
    keep=[o for o in r if sum(v.co.x for v in o.data.vertices)/len(o.data.vertices)<-6]; [bpy.data.objects.remove(o,do_unlink=True) for o in r if o not in keep]
    rad=[o for o in keep if o.name.startswith('Radial artery')][0]; P=np.array([v.co for v in rad.data.vertices]); top,bot=P[P[:,2].argmax()],P[P[:,2].argmin()]; print('radial',top,bot)
    bn=solid('bn','#d9cdb4',.5,sss=.3,bump=.25,scale=3,coat=.2); [paint(o,bn) for o in bring('bones.blend',lambda n:re.search(r'(Radius|Ulna|Humerus|carpal bone|(Scaphoid|Lunate|Capitate|Hamate|Pisiform|Trap\w+|Triq\w+)( bone)?|of hand)\.r$',n)).values()]
    m=solid('rad','#f0202a',.25,coat=.7,emit=.2); [paint(o,m) for o in keep if re.match('Radial|Superficial palmar|Princeps',o.name)]; ax=Vector(bot-top).normalized(); q=wave(m,ax,2.2); z0,z1=Vector(top).dot(ax),Vector(bot).dot(ax)
    w=Vector(bot)+(Vector(top)-Vector(bot))*.12; c=camera((0,0,0),(0,0,0),50,f=2.8); o=orbit(c,tuple(w+Vector((-6,-13,5))),tuple(w+Vector((-1.5,-9.5,1.5))),tuple(w+Vector((0,0,1.5))),tuple(w+Vector((.2,0,-.3)))); light(tuple(w+Vector((-5,-9,8))),2600,4,'#fff1dc'); light(tuple(w+Vector((8,3,4))),1800,4,'#9fe3ff')
    def at(t): q.default_value=z0-3+(z1-z0+8)*((t*6)%1); o(t); 
    f=at; f.anchors={'artery':tuple(w)}; return f
def wrist2():
    f=wrist(); c=bpy.context.scene.camera
    def at(t): f(t/6); w=Vector(f.anchors['artery']); c.location=w+Vector((-1.5,-10.5,1.2)); aim(c,tuple(w+Vector((1.6,0,-.2)))); c.data.dof.use_dof=False
    at.anchors=f.anchors; return at
def heartloop():
    H=heart(); B=Beat(list(H.values())); studio(1.1); camera((1.2,-14.2,1.4),(1.9,0,.45),50); return lambda t:B.at(t)
def fullbody():
    r,a,b=vessels(); glb('sports/skeleton-atlas-v1.glb',BONE(.88,.1)); [paint(o,BONE(.88,.1)) for o in bring('bones.blend',lambda n:not re.match('Scapula|Clavicle|Hip|Sacrum',n)).values()]; heart(); light((-60,-90,70),160000,40,'#fff1dc'); light((70,40,30),90000,40,'#9fe3ff'); light((0,70,40),70000,40,'#c8ff9a')
    c=camera((0,-150,-16),(0,0,-16),50); e=c.location
    def at(t):
        q=ease(t); d=178-132*ease((t-.45)/.55); an=-.55+.75*q; z=mix((0,0,-17),(0,0,3),ease((t-.45)/.5)); c.location=(d*math.sin(an),-d*math.cos(an),z[2]+6*(1-q)); aim(c,z)
    at.anchors={'heart':(.6,-1,0)}; return at
def chest():
    H=heart(); B=Beat([o for o in H.values()]); studio(2); light((-14,-22,14),4500,8,'#fff1dc'); light((20,10,6),6000,8,'#9fe3ff')
    lung=film('lung','#e08f96','#ffe2de',clear=.9,glow=.05,rough=.35,bump=.3,scale=1.2); L=bring('heart.blend',lambda n:'lung' in n and 'lobe of' in n); [paint(o,lung) for o in L.values()]; t=bring('heart.blend',lambda n:n in('Trachea','Right main bronchus','Left main bronchus')); [paint(o,solid('tr','#e9d3c0',.4,sss=.3)) for o in t.values()]
    glb('sports/thorax-atlas-v1.glb',BONE(.86,.04)); c=camera((0,-34,2),(0,0,0),50); o=orbit(c,(-13,-33,6),(3,-21,2.4),(0,0,0),(.3,0,.2))
    def at(t): B.at(t*5.4); o(t)
    at.anchors={'heart':(.6,-1.6,-.4),'lung':(-3.4,-2.2,.8),'bone':(0,-3.4,1.4)}; return at
def beating():
    H=heart(); B=Beat(list(H.values())); studio(1.1); c=camera((0,-14,1),(0,0,0),50,f=4); 
    def at(t): B.at(t*6); an=-.75+1.25*ease(t); c.location=(13.6*math.sin(an)+.2,-13.6*math.cos(an),1.6-.6*t); aim(c,(.2,0,.45)); c.data.dof.focus_distance=12.4
    at.anchors={'coronary':(.95,-1.66,.4)}; return at
CN,CO,CV=(.18,-.68,.7),-.42,Vector((.12,-.8,.62)).normalized()
def lamp(): n=Vector(CN).normalized(); studio(1); light(tuple(n*9),500,3)
def cutcam(d=14,at=(.3,0,.45)): return camera(CV*d+Vector(at),at,50)
def opening():
    """A clean slice travels through the heart and shows the chambers."""
    lamp(); c=cutcam(); keep=set(bpy.data.objects); a0=Vector((3.2,-13.4,1.2)); b0=CV*14+Vector((.3,0,.45))
    def at(t):
        for o in list(bpy.data.objects):
            if o not in keep: bpy.data.objects.remove(o,do_unlink=True)
        bpy.data.orphans_purge(do_recursive=True); q=ease((t-.12)/.8); off=2.9+(CO-2.9)*q
        if t<=.12: heart()
        else:
            H=open_heart(CN,off,ghost=False,trim=True); H['Thoracic aorta'].location.y=.75*q
        c.location=mix(a0,b0,ease(t/.9)); aim(c,(.3,0,.45))
    return at
CH={'ra':(-1.45,.2,.75),'la':(.0,1.1,1.05),'rv':(-.35,-.9,-1.0),'lv':(1.35,-.2,-.9),'valve1':(-.95,-.15,-.3),'valve2':(.75,.62,.0),'wall':(2.05,-.35,-.6),'svc':(-.7,.5,2.9),'septum':(.45,-.6,-.9)}
def chambers():
    H=open_heart(CN,CO,ghost=False,trim=True); caps=H.pop('caps'); B=Beat(list(H.values())+[c for c in caps.values() if c]); lamp(); cutcam()
    at=lambda t:B.at(t); at.anchors=CH; at.H=H; at.caps=caps; return at
def way(o,up=True,k=6,lo=0,hi=1):
    P=middle(o); P=P[np.argsort(P[:,2])] if up is not None and len(P)<4 else P
    if up is not None and (P[0][2]>P[-1][2])==up: P=P[::-1]
    P=P[int(lo*(len(P)-1)):int(hi*(len(P)-1))+1]; return [tuple(P[int(i*(len(P)-1)/(k-1))]) for i in range(k)]
def flowset(): H=open_heart(CN,CO); caps=H.pop('caps'); B=Beat(list(H.values())+[c for c in caps.values() if c]); lamp(); v=Vector((.1,-.86,.45)).normalized(); camera(v*18.5+Vector((.15,0,.95)),(.15,0,.95),50); return B,H
FL={'ra':(-1.45,.2,.75),'rv':(-.35,-.9,-1.0),'la':(.35,1.1,1.0),'lv':(1.35,-.2,-.9),'cava':(-.7,.3,2.9),'pulm':(.35,-1.2,1.9),'aorta':(-.35,-.3,3.3),'pveins':(1.25,1.4,1.1)}
RVP=[(-1.35,.1,.35),(-.95,-.25,-.35),(-.45,-.8,-1.05),(.0,-1.15,-.75),(.2,-1.15,.2)]
def flowright():
    B,H=flowset(); sv,iv=way(H['Superior vena cava'],False,4),way(H['Inferior vena cava (thoracic part)'],True,4); tr=np.array([v.co for v in H['Pulmonary trunk'].data.vertices]); lo,hi=tr[tr[:,2]<np.median(tr[:,2])].mean(0),tr[tr[:,2]>=np.median(tr[:,2])].mean(0); print('trunk',lo,hi)
    T=[tuple(lo),tuple(hi)]; pl=way(H['Left pulmonary artery'],None,6); pr=way(H['Right pulmonary artery'],None,5); near=lambda P:P if math.dist(P[0],hi)<math.dist(P[-1],hi) else P[::-1]; pl,pr=near(pl),near(pr); print('ends',pl[0],pl[-1],pr[0],pr[-1])
    F=[stream(sv+RVP+T,[.36,.36,.36,.36,.55,.42,.5,.45,.4,.36,.34],40,BB('b1'),seed=1),stream(iv+RVP+T,[.34,.34,.34,.34,.5,.42,.5,.45,.4,.36,.34],44,BB('b2'),seed=2),stream([T[1]]+pl,[.3]*4+[.2,.14,.1],24,BB('b3'),size=.115,seed=3),stream([T[1]]+pr,[.3,.28,.26,.24,.2,.18],18,BB('b4'),size=.115,seed=4)]
    def at(t): B.at(t*4); [f(t) for f in F]
    at.anchors=FL; return at
def flowleft():
    B,H=flowset(); [setattr(H[k],'hide_render',True) for k in H if re.search('pulmonary',k,re.I) and not re.search('vein',k,re.I)];aa,ar,de=way(H['Ascending aorta'],True,5),way(H['Aortic arch'],None,7),way(H['Thoracic aorta'],False,5); near=lambda P,q:P if math.dist(P[0],q)<math.dist(P[-1],q) else P[::-1]; ar=near(ar,aa[-1]); print('aorta',aa[0],aa[-1],ar[0],ar[-1],de[0],de[-1])
    LA=(.05,1.1,.85); S=[LA,(.45,.8,.2),(1.15,.0,-.6),(1.25,-.35,-1.1),(.8,-.25,-.2),(.1,.0,.6)]; pv=lambda n:near(way(H[n],None,4),LA)[::-1]
    out=S+aa+ar[1:]+de[1:]; F=[stream(out,[.5,.35,.5,.45,.45,.36]+[.34]*5+[.32]*6+[.26]*4,120,RB('r3'),seed=3)]+[stream(pv(n)+[LA],[.13,.13,.13,.15,.35],9,RB('r'+n),size=.1,seed=i) for i,n in enumerate(['Right superior pulmonary vein','Left superior pulmonary vein','Right inferior pulmonary vein','Left inferior pulmonary vein'])]
    def at(t): B.at(t*4); [f(t) for f in F]
    at.anchors=FL; return at
# ---------- lungs, vessels, blood
def tube(P,r,mat,name='tube',n=20,m=80,wob=0):
    f=spline(P); v=[];F=[]
    for i in range(m+1):
        q=i/m; p=f(q); d=f(min(1,q+.01))-f(max(0,q-.01)); d/=np.linalg.norm(d); u=np.cross(d,[.13,.21,.97]); u/=np.linalg.norm(u); w=np.cross(d,u)
        for j in range(n):
            a=j/n*6.283; R=r*(1+wob*noise.noise(Vector((q*7,math.cos(a),math.sin(a))))); v.append(tuple(p+u*R*math.cos(a)+w*R*math.sin(a)))
    for i in range(m):
        for j in range(n): F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    return mesh(name,v,F,mat)
def airsac():
    """An air sac of the lung with a capillary round it: blue cells come in, red cells go out."""
    studio(1.2); light((0,-9,2),500,6,'#ffe9e0'); sac=film('sac','#d9776e','#ffd9cf',clear=.8,glow=.1,bump=.2,scale=1.6); rng=random.Random(4)
    blob('sac',(0,0,.4),2.35,sac,wob=.12,seed=3,sub=5)
    for x,y,z,r in[(-3.1,2.4,2.2,1.9),(3.2,2.7,1.9,2.0),(-3.9,2.9,-1.3,1.9),(4.1,2.4,-1.5,1.8),(0,3.6,3.4,1.9),(.2,3.8,-2.6,1.9)]: blob('sac',(x,y,z),r,sac,wob=.12,seed=x,sub=4)
    P=[(-8,-1.6,-3.2),(-4.6,-1.9,-2.2),(-2.6,-1.6,-1.0),(-1.0,-2.2,-1.0),(.7,-2.3,-1.0),(2.4,-1.6,-.9),(4.4,-1.8,-1.8),(8,-1.6,-2.6)]
    wall=film('cap','#ff8a7c','#ffcabf',clear=.9,glow=.1,rough=.1); tube(P,.56,wall); f=spline(P); a,b=RB('ra'),BB('ba'); C=[(rbc(m),i/15) for m in(b,a) for i in range(15)]; ox=solid('ox','#f4fbff',.25,coat=.8,emit=.9); co=solid('co','#8b93a3',.4,coat=.5,emit=.15)
    O=[(blob('o',(0,0,-90),.075,ox,sub=2),rng.uniform(-.9,.9),rng.random(),rng.uniform(-.4,.4)) for _ in range(34)]; K=[(blob('k',(0,0,-90),.075,co,sub=2),rng.uniform(-1.0,.8),rng.random(),rng.uniform(-.4,.4)) for _ in range(20)]
    c=camera((0,-12,1),(0,0,0),50,f=3); cam=orbit(c,(-2.4,-12.4,1.6),(1.6,-11.2,.6),(-.2,0,-.3),(.2,0,-.2))
    def at(t):
        for i,(x,q0) in enumerate(C):
            q=(q0+t*3/15)%1; red=i>=15; on=(q>.5)==red; p=f(q); d=f(min(1,q+.01))-f(max(0,q-.01)); x.location=p if on else (0,0,-900); x.scale=(.45,)*3; x.rotation_euler=(math.pi/2+.25*math.sin(i*2.1),.5*math.sin(i*1.3),math.atan2(d[1],d[0])+.9)
        for x,u,q,s in O: k=(q+t*2)%1; e=np.array([u*1.1,-.4+s*.5,1.5]); g=f(.5+u*.16); x.location=tuple(e+(g-e)*k); x.scale=(.075*min(1,k*6,(1-k)*6)+.001,)*3
        for x,u,q,s in K: k=(q+t*2)%1; e=np.array([u*1.2,-.4+s*.5,1.6]); g=f(.46+u*.16); x.location=tuple(g+(e-g)*k); x.scale=(.075*min(1,k*6,(1-k)*6)+.001,)*3
        cam(t)
    at.anchors={'sac':(-.9,-1.6,1.9),'cap':(3.4,-2.2,-1.2)}; return at
def vessel(layers,half=3.2,open_=2.3):
    """A vessel lying along x, with a window cut in its front so the wall can be seen."""
    for i,(r0,r1,m) in enumerate(layers):
        n=72; v=[];F=[]; st=open_; X0,X1=-half-9,half-i*.95
        for x in(X0,X1):
            for r in(r0,r1):
                for j in range(n): a=j/n*6.283; v.append((x,r*math.cos(a),r*math.sin(a)))
        for j in range(n):
            k=(j+1)%n; A,B_,C_,D=0,n,2*n,3*n
            F+=[(B_+j,B_+k,D+k,D+j),(A+k,A+j,C_+j,C_+k),(C_+j,D+j,D+k,C_+k)]
        o=mesh('wall%d'%i,v,F,m); mod(o,'BEVEL',width=.03,segments=3,limit_method='ANGLE')
def inside_cells(R,count,mat,x0=-9,x1=5.2,speed=1,size=.3,seed=2):
    rng=random.Random(seed); o=rbc(mat); C=[(copy(o,(0,0,0),size*rng.uniform(.85,1.1),(rng.random()*6,rng.random()*6,0)),i/count,rng.random()*6.283,rng.random()**.5*R,rng.uniform(-1,1)) for i in range(count)]
    def at(t):
        for x,q,a,r,w in C: k=(q+t*speed)%1; x.location=(x0+(x1-x0)*k,r*math.cos(a),r*math.sin(a)-max(0,k-.8)*1.2); x.delta_rotation_euler=(w*t*4,t*3*w,0)
    return at
def vlook(): studio(1.1); light((4,-8,3),700,3,'#ffffff'); return camera((0,-11,3),(0,0,0),50,f=3.2)
def artery():
    c=vlook(); vessel([(.95,1.12,solid('l3','#f6c7bb',.3,sss=.4,coat=.5)),(1.12,1.72,flesh('l2','#a8241f','#c8443a',.35,scale=5)),(1.72,1.95,flesh('l1','#d99a84','#ecc0ab',.6,scale=4))]); s=inside_cells(.78,46,RB(),speed=.5); o=orbit(c,(5.6,-14.0,5.0),(8.4,-12.2,3.6),(.9,0,0),(1.3,0,0)); f=both(s,o); f.anchors={'wall':(2.2,-1.35,.95),'in':(3.7,0,.2)}; return f
def vein():
    """A vein with its front cut away, to show the thin wall and a valve."""
    c=vlook(); L=[(1.5,1.58,solid('l3','#d3c9ee',.3,sss=.4,coat=.5)),(1.58,1.74,flesh('l2','#6d5bb0','#8b7ac8',.35,scale=5)),(1.74,1.86,flesh('l1','#a995c8','#c9b9dc',.6,scale=4))]
    for i,(r0,r1,m) in enumerate(L):
        for X0,X1,a0,a1 in((-14,-2.6,0,6.2832),(-2.6,7,-1.72,1.35)):              # whole, then only the back half
            n=60; v=[(x,r*math.cos(a0+(a1-a0)*j/n),r*math.sin(a0+(a1-a0)*j/n)) for x in(X0,X1) for r in(r0,r1) for j in range(n+1)]; N=n+1; F=[]
            for j in range(n): F+=[(j+1,j,2*N+j,2*N+j+1),(N+j,N+j+1,3*N+j+1,3*N+j),(j,j+1,N+j+1,N+j),(2*N+j+1,2*N+j,3*N+j,3*N+j+1)]
            if X1>0: F+=[(0,N,3*N,2*N),(N-1,3*N-1,4*N-1,2*N-1)]
            o=mesh('wall',v,F,m)
    s=inside_cells(1.0,58,solid('dr','#8f1220',.3,sss=.3,coat=.6,emit=.08),x0=-9,x1=8.5,speed=.35,size=.27); lf=solid('leaf','#efe6fb',.35,sss=.5,coat=.5); Q=[]
    for sg in(1,-1):
        n,k=18,12; o=mesh('leaf',[(0,0,0)]*((n+1)*(k+1)),[(i*(n+1)+j,i*(n+1)+j+1,(i+1)*(n+1)+j+1,(i+1)*(n+1)+j) for i in range(k) for j in range(n)],lf); mod(o,'SOLIDIFY',thickness=.05); Q.append((o,sg))
    def flap(open_):
        for o,sg in Q:
            P=[]; n,k=18,12
            for i in range(k+1):
                q=i/k; g=1-(1-(.18+.6*open_))*math.sin(q*math.pi/2)
                for j in range(n+1): a=(j/n)*math.pi; P+=[.4+1.9*q-.5*q*(1-math.sin(a)),1.5*math.cos(a),sg*1.5*math.sin(a)*g]
            o.data.vertices.foreach_set('co',P); o.data.update()
    cam=orbit(c,(1.6,-12.6,5.0),(3.6,-11.0,3.4),(.4,0,0),(1.0,0,0))
    def at(t): flap(.5+.5*math.sin(t*12)); s(t); cam(t)
    at.anchors={'wall':(-2.3,-1.5,1.1),'valve':(1.4,-.2,.75)}; return at
def capillary():
    """One capillary between body cells. Oxygen goes out to the cells and carbon dioxide comes in."""
    studio(1.1); light((0,-9,3),500,5,'#fff1e6'); rng=random.Random(6); body=film('bc','#f0a878','#ffe6d2',clear=.6,glow=.14,bump=.2,scale=2.2); nu=solid('bn','#7a35b5',.35,sss=.3,emit=.12,coat=.5)
    for i in range(11):
        for s in(1,-1):
            x=-9+i*1.9+(.6 if s>0 else 0); blob('bc',(x,.4+rng.uniform(-.2,.3),s*2.35),(1.05,1.0,1.12),body,wob=.14,seed=i+s,sub=4); blob('bn',(x+rng.uniform(-.2,.2),-.1,s*2.4),.36,nu,sub=3)
    P=[(-11,0,.1),(-6,0,-.1),(-2,0,.08),(2,0,-.08),(6,0,.1),(11,0,0)]; tube(P,.95,film('cw','#ffab9c','#fff0ea',clear=.88,glow=.12,rough=.1),n=28,wob=.05); f=spline(P)
    en=film('en','#ff9b86','#ffd2c4',clear=.3,glow=.14)
    for i in range(12): blob('en',(-9.6+i*1.75,-.35 if i%2 else .3,.93*(1 if i%2 else -1)),(.42,.4,.12),en,sub=3)
    a,b=RB('ra'),solid('dk','#7d1a55',.3,sss=.3,coat=.6,emit=.15); C=[(rbc(m),i/12) for m in(a,b) for i in range(12)]; ox=solid('ox','#f4fbff',.25,coat=.8,emit=.9); co=solid('co','#79839a',.4,coat=.5,emit=.15)
    D=[(blob('d',(0,0,-90),.08,ox if i<44 else co,sub=2),i<44,rng.uniform(-6,6),rng.random(),rng.choice((1,-1)),rng.uniform(-.5,.1)) for i in range(70)]
    c=camera((0,-11,1.4),(0,0,0),50,f=3); cam=orbit(c,(-3.2,-11.6,2.2),(1.8,-10.2,1.0),(-.6,0,0),(.4,0,0))
    def at(t):
        for i,(x,q0) in enumerate(C):
            q=(q0+t*3/12)%1; on=(q>.55)==(i>=12); x.location=f(q) if on else(0,0,-900); x.scale=(.72,)*3; x.rotation_euler=(math.pi/2+.2*math.sin(i),.3*math.sin(i*1.7),1.0+.2*math.sin(i*2.3))
        for x,out,u,q,s,y in D: k=(q+t*2)%1; k2=k if out else 1-k; x.location=(u+k*.8,y-.35,s*(.35+k2*1.75)); x.scale=(.08*min(1,k*6,(1-k)*6)+.001,)*3
        cam(t)
    at.anchors={'wall':(1.2,-.75,.72),'cell':(-2.9,-.7,2.6)}; return at
def plasma():
    studio(1.0); light((0,-8,3),500,5); glass=film('gl','#a9d5e2','#ffffff',clear=.985,glow=.02,rough=.03,edge=.12)
    R=1.05; cyl=lambda z0,z1,r,m,n:(bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=z1-z0,vertices=96,location=(0,0,(z0+z1)/2)),setattr(bpy.context.object,'name',n),bpy.context.object.data.materials.append(m),mod(bpy.context.object,'BEVEL',width=.03,segments=3,limit_method='ANGLE'),[setattr(p,'use_smooth',len(p.vertices)<9) for p in bpy.context.object.data.polygons],bpy.context.object)[-1]
    red=flesh('rd','#8e0f16','#a5161c',.05,rough=.2); red.name='rd'; red_=cyl(-2.4,-.24,R,red,'red'); blob('red',(0,0,-2.4),(R,R,R),red,sub=5); cyl(-.23,-.17,R,solid('bf','#f3e6d8',.4,sss=.4),'buffy'); cyl(-.16,2.35,R,solid('pl','#e9b83c',.12,sss=.6,coat=.6,emit=.28),'plasma')
    cyl(-2.4,3.6,R+.09,glass,'glass'); blob('glass',(0,0,-2.4),R+.1,glass,sub=5); 0
    bpy.ops.mesh.primitive_torus_add(major_radius=R+.1,minor_radius=.09,location=(0,0,3.6),major_segments=96); bpy.context.object.data.materials.append(glass)
    c=camera((0,-13,1),(0,0,0),50); o=orbit(c,(-3.4,-17.4,2.4),(1.4,-15.4,1.4),(1.7,0,.2),(1.9,0,.1)); o.anchors={'plasma':(.75,-.8,1.2),'white':(.75,-.8,-.2),'red':(.75,-.8,-1.4)}; return o
def white():
    """A white blood cell reaches for germs."""
    light((-4,-6,5),1000,5,'#ffe9dc'); light((5,2,4),800,4,'#ffb0a0'); light((0,12,0),1300,6,'#ff6a5a'); w=film('wc','#b9a8e0','#f7f2ff',clear=.55,glow=.12,bump=.5,scale=4); rng=random.Random(8)
    o=blob('wc',(0,0,0),1,w,sub=7); D=np.array([v.co.normalized() for v in o.data.vertices]); rough=np.array([.10*noise.noise(Vector(v)*1.7+Vector((3,1,2)))+.055*abs(noise.noise(Vector(v)*5.5))+.02*noise.noise(Vector(v)*12) for v in D]); arms=[(np.array(Vector(q).normalized()),g_,k_) for q,g_,k_ in(((1,-.05,.12),.95,.10),((.8,-.2,.75),.6,.07),((.85,-.1,-.62),.65,.08),((-.4,-.3,.9),.18,.06),((-.5,-.4,-.8),.2,.06))]
    nu=solid('wn','#6a3fb0',.35,sss=.3,emit=.14,coat=.5,bump=.3,scale=4); N=[blob('n',(0,0,0),r,nu,wob=.1,seed=i,sub=4) for i,r in enumerate((.5,.46,.42))]
    g=solid('germ','#7fae1f',.35,sss=.3,emit=.2,coat=.6); G=[]
    for i in range(5):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=32,ring_count=16); x=bpy.context.object; x.scale=(.34,.13,.13); x.data.materials.append(g); x.data.polygons.foreach_set('use_smooth',[True]*len(x.data.polygons)); G.append((x,(2.9+rng.uniform(-.4,1.6),rng.uniform(-.8,.5),rng.uniform(-1.5,1.7)),rng.uniform(-1,1)))
    r=rbc(RB()); 
    for _ in range(34): copy(r,(rng.uniform(-13,13),rng.uniform(4,20),rng.uniform(-7,7)),rng.uniform(.8,1.0),(rng.random()*6,rng.random()*6,0))
    c=camera((0,-9,0),(0,0,0),45,f=1.8); cam=orbit(c,(-1.6,-10.4,.8),(1.4,-9.4,.2),(.9,0,0),(1.2,0,.1))
    def at(t):
        x0=-1.5+1.1*ease(t*1.1); R=1.72*(1+rough)+sum(g_*(.35+.65*ease(t*1.15))*np.exp((D@q-1)/k_*1.6) for q,g_,k_ in arms); o.data.vertices.foreach_set('co',(D*R[:,None]).ravel()); o.data.update(); o.location=(x0,0,0); o.rotation_euler=(0,.08*math.sin(t*5),0)
        for i,n in enumerate(N): n.location=(x0-.45+.42*i,-.15,.32*math.sin(i*2+.5))
        for x,p,s in G: x.location=(p[0]-.5*t,p[1],p[2]*(1-.25*t)); x.rotation_euler=(0,s+t*s,s*2)
        cam(t); bpy.context.view_layer.update()
    at.anchors={'germ':(2.6,-.3,1.0),'cell':(-.9,-1.2,1.2)}; return at
def platelets():
    """Platelets gather at a small cut and a net of threads holds them."""
    light((-4,-7,5),1100,5,'#ffe9dc'); light((5,-2,4),700,4,'#ffd0c0'); light((0,6,6),900,5,'#ff8a7a'); rng=random.Random(5); wall=flesh('w','#b63a34','#d4604f',.5,scale=2)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=160,y_subdivisions=160,size=22,location=(0,0,0)); o=bpy.context.object; o.data.materials.append(wall)
    for v in o.data.vertices:
        k=abs(v.co.y-.5*math.sin(v.co.x*.9)-.35*noise.noise(Vector((v.co.x*1.3,0,3)))); h=math.exp(-(v.co.x/3.6)**4); v.co.z=.35*noise.noise(v.co*.5)-1.7*h*math.exp(-(k/.62)**2)+.32*h*math.exp(-((k-1.05)/.4)**2)
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); pl=solid('pl','#f2c879',.35,sss=.35,coat=.5,emit=.1,bump=.4,scale=5); fb=solid('fb','#fff3dc',.4,sss=.4,emit=.12); r=rbc(RB()); P=[]
    pr=[blob('p',(0,0,-90),.3,pl,wob=.5,freq=2.2,seed=i,sub=4) for i in range(4)]
    for i in range(86):
        x=rng.uniform(-3.4,3.4); y=.5*math.sin(x*.9)+rng.gauss(0,.42); P.append((copy(rng.choice(pr),(0,0,0),(.27,.27,.17),(rng.random(),rng.random(),rng.random()*6)),(x,y,-.55+rng.random()*.85),(x+rng.uniform(-7,-3),y+rng.uniform(-3,3),rng.uniform(2.5,5)),i/86*.6))
    T=[]
    for i in range(64):
        x=rng.uniform(-3.7,3.7); g=rng.choice((-1,1))*rng.uniform(1.2,3.2); X=x+g; e=.5*math.sin(x*.9)-1.15+rng.uniform(-.2,.2); f=.5*math.sin(X*.9)+1.15+rng.uniform(-.2,.2); z=lambda:.34+rng.random()*.16
        T.append((tube([(x,e,.2),(x+g*.33,mix((e,),(f,),.33)[0]+rng.uniform(-.25,.25),z()),(x+g*.66,mix((e,),(f,),.66)[0]+rng.uniform(-.25,.25),z()),(X,f,.2)],rng.uniform(.012,.022),fb,n=7,m=24),i/64*.4+.45))
    R=[(copy(r,(0,0,0),.62,(rng.random()*6,rng.random()*6,0)),rng.uniform(-12,9),rng.uniform(-6,7),rng.uniform(1.7,4)) for _ in range(20)]
    c=camera((0,-9,7),(0,0,0),50,f=3); cam=orbit(c,(-2.6,-9.6,8.2),(1.0,-7.8,7.2),(0,.2,0))
    def at(t):
        for x,p,q,s in P: x.location=mix(q,p,ease((t-s)/.32))
        for x,s in T: x.hide_render=t<s
        for x,a,b,z in R: x.location=(a+t*5,b,z); x.delta_rotation_euler=(t*2,t,0)
        cam(t)
    at.anchors={'plate':(.8,.3,.4)}; return at
# ---------- care
def food():
    studio(1.1); light((0,-7,6),700,5,'#fff4e0'); rng=random.Random(3); t=solid('tb','#173f47',.75); bpy.ops.mesh.primitive_plane_add(size=90); bpy.context.object.data.materials.append(t)
    B=lambda n,l,r,m,**k:blob(n,l,r,m,**k); B('or',(-2.2,-.2,1.0),1.0,solid('or','#f58a12',.38,sss=.2,bump=.35,scale=26,coat=.3)); B('or2',(-3.7,1.1,.95),.95,bpy.data.materials['or'])
    ap=B('mg',(-.45,.7,1.05),(1.25,.95,1.05),solid('mg','#f3b21b',.32,sss=.25,coat=.5,color2='#d8452a',scale=.8),rot=(.2,.1,.5)); to=solid('to','#d81e18',.18,coat=.9,sss=.2)
    for l in((-1.0,-1.5,.62),(.25,-1.45,.6)):
        x=B('to',l,(.7,.7,.6),to); s=solid('st'+str(l[0]),'#3f7d24',.5)
        for i in range(5): a=i/5*6.283; mod(mesh('sp',[(0,0,0),(.12*math.cos(a+.5),.12*math.sin(a+.5),.02),(.38*math.cos(a),.38*math.sin(a),-.03),(.12*math.cos(a-.5),.12*math.sin(a-.5),.02)],[(0,1,2,3)],s),'SOLIDIFY',thickness=.03).location=(l[0],l[1],l[2]+.585)
    g=solid('lf','#2d7a28',.42,sss=.2,bump=.9,scale=5,coat=.25,color2='#4f9d35'); st=solid('stm','#b9d78c',.45,sss=.3)
    for i in range(9):                                 # a bunch of sukuma wiki leaves
        a=-1.0+i*.25; L=3.0+rng.random()*.6; n=26; v=[];F=[]
        for p in range(n+1):
            q=p/n; w=.95*math.sin(math.pi*min(1,q*1.02)**.7)*(1 if q>.1 else q*10)
            for s in range(-8,9): e=s/8; v.append((e*w,q*L,.45*math.sin(q*2.4)+.22*abs(e)**2*math.sin(q*30+i+e*3)+.12*abs(e)))
        for p in range(n):
            for s in range(16): k=p*17+s; F.append((k,k+1,k+18,k+17))
        o=mesh('leaf',v,F,g); mod(o,'SOLIDIFY',thickness=.03); o.rotation_euler=(.45+.1*(i%3),.1*(i%2),a-.25); o.location=(2.2,1.0-.05*i,.35+.06*i)
    
    for i in range(9): a=-1.0+i*.25; tube([(2.2+.35*math.sin(-a+.25),1.0+.35*math.cos(a),.5+.06*i),(2.15+.06*(i-4)*.3,0,.38+.05*(i%3)),(2.05+.09*(i-4)*.4,-1.2-.1*(i%2),.16+.1*(i%3))],.075,st,n=12); blob('se',(2.05+.09*(i-4)*.4,-1.2-.1*(i%2),.16+.1*(i%3)),.077,st,sub=2)
    gl=film('g','#d6f1fa','#ffffff',clear=.88,glow=.06,rough=.03); wa=film('wt','#8fd0ee','#e4f8ff',clear=.6,glow=.12,rough=.02)
    for r0,r1,h,z,m in((.72,.86,2.5,.02,gl),(.66,.77,1.9,.1,wa)): bpy.ops.mesh.primitive_cone_add(radius1=r0,radius2=r1,depth=h,vertices=96,location=(4.4,-.6,z+h/2)); o=bpy.context.object; o.data.materials.append(m); [setattr(p,'use_smooth',len(p.vertices)<9) for p in o.data.polygons]
    c=camera((0,-12,5),(0,0,1),50,f=4); return orbit(c,(-3.0,-15.4,6.4),(2.0,-14.6,5.6),(.5,0,.9),(.6,0,1.0))
def monitor():
    studio(1.0); light((0,-8,6),600,5); t=solid('tb','#173f47',.75); bpy.ops.mesh.primitive_plane_add(size=90); bpy.context.object.data.materials.append(t); w=solid('wh','#eef3f2',.35,coat=.4); k=solid('sc','#0b1a1f',.45); g=solid('dg','#c8ec5a',.4,emit=2.2)
    p=plate('box',outline(1.9,1.45,6),0,.9,w,.22); s=plate('scr',outline(1.45,.85,8),.88,.95,k,.05); s.location=(0,.3,0)
    for txt,y,z in(('118',.42,.72),('76',-.22,.6)): d=bpy.data.curves.new('t','FONT'); d.body=txt; d.size=z; d.align_x='CENTER'; d.extrude=.01; o=bpy.data.objects.new('t',d); o.location=(.1,y,.97); d.materials.append(g); bpy.context.collection.objects.link(o)
    for x in(-.5,.5): bpy.ops.mesh.primitive_cylinder_add(radius=.24,depth=.12,vertices=64,location=(x,-.98,.92)); bpy.context.object.data.materials.append(solid('bt%s'%x,'#b9d421' if x<0 else '#c9d3d5',.35,coat=.4)); mod(bpy.context.object,'BEVEL',width=.04,segments=3)
    cf=flesh('cf','#1d3f63','#28527d',.5,rough=.8,scale=30); n=72; v=[];F=[]
    for r in(1.05,1.25):
        for i in range(n+1): a=i/n*5.9; rr=r+.10*i/n; v+=[(rr*math.cos(a),-.95,rr*math.sin(a)),(rr*math.cos(a),.95,rr*math.sin(a))]
    N=2*(n+1)
    for i in range(n): a=2*i; F+=[(a,a+1,a+3,a+2),(N+a,N+a+2,N+a+3,N+a+1),(a,a+2,N+a+2,N+a),(a+1,N+a+1,N+a+3,a+3)]
    F+=[(0,N,N+1,1),(2*n,2*n+1,N+2*n+1,N+2*n)]; o=mesh('cuff',v,F,cf); mod(o,'BEVEL',width=.05,segments=3,limit_method='ANGLE'); o.location=(4.1,.6,1.3); o.rotation_euler=(0,0,.35)
    tube([(1.7,.6,.45),(2.3,-1.2,.12),(3.3,-1.7,.12),(4.0,-.9,.2),(4.1,-.3,.45)],.09,solid('tu','#20343b',.4,coat=.5),n=14); c=camera((0,-12,6),(0,0,0),50,f=4); return orbit(c,(-1.0,-12.0,9.2),(2.4,-11.6,8.0),(1.7,0,.4),(1.8,0,.5))
# ---------- run
def flat(v):
    m=bpy.data.materials.new('mk'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o,e=t.nodes.new('ShaderNodeOutputMaterial'),t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(v,v,v,1); t.links.new(e.outputs[0],o.inputs[0]); return m
def masks(f,fr):
    s=bpy.context.scene; W,K=flat(1),flat(0); s.world=None; s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.cycles.samples=8; s.cycles.use_denoising=False
    for l in [o for o in bpy.data.objects if o.type=='LIGHT']: bpy.data.objects.remove(l)
    H=f.H; lv=['Left ventricle','Posterior leaflet of left atrioventricular valve','Inferior papillary muscle of left ventricle']; rv=['Right ventricle']+[k for k in CORDS if 'right' in k]+['Septal leaflet of right atrioventricular valve','Inferior leaflet of right atrioventricular valve']; vent=f.caps['Left ventricle']
    cp=lambda q:[c for k,c in f.caps.items() if k in CORDS and c and q in k]; G={'ra':[H['Right atrium']],'la':[H['Left atrium']],'rv':[H[k] for k in rv]+cp('right'),'lv':[H[k] for k in lv]+cp('left'),'atria':[H['Right atrium'],H['Left atrium'],f.caps['Right atrium'],f.caps['Left atrium']],'ventricles':[H[k] for k in rv+lv]+[vent]+cp(''),'wall':[vent]+cp(''),'valves':[H[k] for k in VALVES[:3]]}
    for k,on in G.items():
        for o in bpy.data.objects:
            if o.type=='MESH' and o.data.materials:
                for sl in o.material_slots: sl.link='OBJECT'; sl.material=W if o in on else K
        for i,q in enumerate(fr if k in('atria','ventricles','wall','valves') else fr[:1]):
            p=f'{OUT}mask-{k}-{i:03d}.png'
            if not os.path.exists(p): f(q); shoot(p)
def anchors(name,f):
    s=bpy.context.scene; bpy.context.view_layer.update(); d={k:[round(v[0],4),round(1-v[1],4)] for k,v in((k,wcv(s,s.camera,Vector(p))) for k,p in getattr(f,'anchors',{}).items())}
    if d: json.dump(d,open(f'{OUT}{name}.json','w'))
LOOP={'chambers','wrist2','heartloop','flowright','flowleft'}
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); names,w,spp=sys.argv[1].split(','),int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None
    for job in names:
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w*9//16,spp); f=globals()[n](); T=time.time()
        if k==71:
            for i in range(36):
                p=f'{OUT}{n}-{i:03d}.png'
                if os.path.exists(p): os.rename(p,f'{OUT}half-{2*i:03d}.png')
            for i in range(36):
                if os.path.exists(f'{OUT}half-{2*i:03d}.png'): os.rename(f'{OUT}half-{2*i:03d}.png',f'{OUT}{n}-{2*i:03d}.png')
        fr=[float(x) for x in test.split(',')] if test else [i/k if n in LOOP else i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/s-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); DONE=globals().get('DONE',0)+1
                if DONE>=26 and not test: sys.exit(3)          # start fresh: a long run gets slower and slower
        if not test: f(fr[-1]); anchors(n,f)
        if n=='chambers' and not test: masks(f,fr)
        print(n,len(fr),'frames',round(time.time()-T),'s',flush=True)
