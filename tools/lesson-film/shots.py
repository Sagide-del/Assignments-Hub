import sys,time,json; sys.path.insert(0,'/tmp/claude-0/s/840284116895/scratchpad/look3d'); from kit import *; from cells import *
from bpy_extras.object_utils import world_to_camera_view as wcv
OUT='/tmp/claude-0/s/840284116895/scratchpad/look3d/out/'
ease=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x)))
mix=lambda a,b,t:tuple(x+(y-x)*t for x,y in zip(a,b))
def orbit(cam,a,b,at,at2=None): return lambda t:(setattr(cam,'location',mix(a,b,ease(t))),aim(cam,mix(at,at2 or at,ease(t))),cam.data.dof.__setattr__('focus_distance',(cam.location-Vector(mix(at,at2 or at,ease(t)))).length))
# ---------- opening
def cellproto(seed,col='#f0986f',rim='#ffe2d0'):
    b=blob('c',(0,0,-99),1,film('cb%d'%seed,col,rim,clear=.72,glow=.18,bump=.25,scale=2.5),wob=.16,seed=seed,sub=5); n=blob('n',(0,0,-99),.36,solid('cn%d'%seed,'#7a35b5',.35,sss=.3,bump=.4,scale=3,emit=.12,coat=.5),wob=.08,seed=seed,sub=4); return b,n
def put(p,loc,k,rot=(0,0,0)): copy(p[0],loc,k,rot); copy(p[1],(loc[0]+.12*k,loc[1],loc[2]+.05*k),k*.36,rot)
def drift():
    studio(1.3); rng=random.Random(5); P=[cellproto(i) for i in range(3)]; put(P[0],(1.7,0,0),1.35); put(P[1],(-2.6,2.2,.9),1.1); put(P[2],(-1.6,-1.6,-1.3),.75)
    for _ in range(46): put(rng.choice(P),(rng.uniform(-15,15),rng.uniform(5,26),rng.uniform(-8,8)),rng.uniform(.7,1.4),(rng.random()*6,rng.random()*6,0))
    c=camera((0,-9,0),(0,0,0),45,f=1.1); return orbit(c,(-1.3,-10.5,-.4),(1.1,-7.2,.5),(.1,0,0))
def divide():
    studio(1.2); light((0,3,-4),500,4,'#ffb27a'); d=bpy.data.metaballs.new('m'); d.resolution=d.render_resolution=.055; d.threshold=.35; o=bpy.data.objects.new('m',d); bpy.context.collection.objects.link(o); d.materials.append(film('egg','#f0935f','#ffe6d2',clear=.7,glow=.22,bump=.12,scale=2)); E=[d.elements.new() for _ in range(8)]
    n=solid('en','#7a35b5',.35,sss=.3,bump=.4,scale=3,emit=.15,coat=.5); N=[blob('n',(0,0,0),.3,n,wob=.08,seed=i,sub=4) for i in range(8)]
    bg=[cellproto(9)]; rng=random.Random(2)
    for _ in range(14): put(bg[0],(rng.uniform(-14,14),rng.uniform(9,22),rng.uniform(-7,7)),rng.uniform(.6,1.2))
    c=camera((0,-8.6,2.2),(0,0,0),50,f=1.6)
    def at(t):
        a,b,q=ease((t-.12)/.24),ease((t-.42)/.22),ease((t-.70)/.22); r=1.5*(1-.2*a)*(1-.2*b)*(1-.18*q)
        for i in range(8):
            p=((1 if i&1 else -1)*.98*a*(1-.2*b)*(1-.14*q),(1 if i&4 else -1)*.72*q,(1 if i&2 else -1)*.8*b*(1-.1*q)); E[i].co=p; E[i].radius=r*1.28; E[i].stiffness=[2,2,2][0]/ (1+3*((1-a)*.9+(1-b)*.9+(1-q)*.9)); N[i].location=p; N[i].scale=(.44*r/1.5*1.05,)*3
        c.location=(math.sin(t*.5-.25)*8.8,-math.cos(t*.5-.25)*8.8,2+t*.6); aim(c,(0,0,0)); c.data.dof.focus_distance=8.6; bpy.context.view_layer.update()
    return at
def person():
    studio(1.5); light((0,-9,1),900,7,'#ffd9b8'); rng=random.Random(4); caps=[((0,0,3.1),(0,0,3.25),.62),((0,0,2.2),(0,0,2.6),.27),((-.62,0,1.75),(.62,0,1.75),.42),((0,0,1.5),(0,0,.1),.78),((-.95,0,1.75),(-1.45,-.1,.5),.27),((-1.45,-.1,.5),(-1.6,-.45,-.6),.22),((.95,0,1.75),(1.45,-.1,.5),.27),((1.45,-.1,.5),(1.6,-.45,-.6),.22),((-.4,0,-.3),(-.5,0,-2),.38),((-.5,0,-2),(-.52,.05,-3.6),.27),((.4,0,-.3),(.5,0,-2),.38),((.5,0,-2),(.52,.05,-3.6),.27)]
    def inside(p):
        for a,b,r in caps:
            A,B=Vector(a),Vector(b); ab=B-A; k=max(0,min(1,(p-A).dot(ab)/ab.length_squared)); d=(p-A-ab*k); d.y*=1.5
            if d.length<r: return r-d.length
        return 0
    P=[cellproto(i,c,'#ffe9d8') for i,c in enumerate(['#ee8d60','#e9754f','#f3a679'])]; pts=[]; tries=0
    while len(pts)<2100 and tries<90000:
        tries+=1; p=Vector((rng.uniform(-2,2),rng.uniform(-.8,.8),rng.uniform(-4,4))); h=inside(p)
        if h and h<.24 and all((p-q).length>.125 for q in pts): pts.append(p)
    for p in pts: put(P[rng.randrange(3)],p,rng.uniform(.085,.115),(rng.random()*6,)*3)
    c=camera((0,-10,0),(0,0,0),50,f=2); return orbit(c,(.15,-2.0,2.0),(3,-22.5,.6),(0,0,1.8),(0,0,-.02))
# ---------- leaf
def leafmat(name,base='#3f8f22',hi='#86c440'):
    m=solid(name,base,.36,sss=.2,coat=.35); t=m.node_tree; N=t.nodes.new; L=t.links.new; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); uv=N('ShaderNodeTexCoord'); w=N('ShaderNodeTexWave'); w.inputs['Scale'].default_value=9; w.inputs['Distortion'].default_value=.25; w.bands_direction='Y'; L(uv.outputs['UV'],w.inputs[0]); r=N('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=rgb(base); r.color_ramp.elements[1].color=rgb(hi); r.color_ramp.elements[0].position=.35; L(w.outputs['Fac'],r.inputs[0]); sx=N('ShaderNodeSeparateXYZ'); L(uv.outputs['UV'],sx.inputs[0]); s=N('ShaderNodeMath'); s.operation='SUBTRACT'; s.inputs[1].default_value=.5; L(sx.outputs[1],s.inputs[0]); ab=N('ShaderNodeMath'); ab.operation='ABSOLUTE'; L(s.outputs[0],ab.inputs[0]); mr=N('ShaderNodeMapRange'); mr.inputs[1].default_value=.03; mr.inputs[2].default_value=.055; mr.inputs[3].default_value=1; mr.inputs[4].default_value=0; L(ab.outputs[0],mr.inputs[0]); mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(mr.outputs[0],mx.inputs[0]); L(r.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=rgb('#d9eda0'); L(mx.outputs[2],p.inputs['Base Color']); b=N('ShaderNodeBump'); b.inputs['Strength'].default_value=.35; b.inputs['Distance'].default_value=.05; L(w.outputs['Fac'],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); return m
def leafmesh(mat,length=9,width=.95,arch=1.6,droop=1.8,name='leaf',wave=.12):
    n,m=140,16; v=[];f=[];uv=[]
    for i in range(n+1):
        u=i/n; w=width*(min(1,u*7+.25))*(1-u**3.2)**.9; x=length*u*(1-.12*u); z=arch*math.sin(u*2.2)-droop*u**3
        for j in range(m+1):
            q=j/m*2-1; v.append((x,q*w,z+.32*w*abs(q)**1.3-.05*(1-abs(q))+wave*abs(q)*math.sin(u*22+q*2))); uv.append((u*4,j/m))
    for i in range(n):
        for j in range(m): a=i*(m+1)+j; f.append((a,a+m+1,a+m+2,a+1))
    o=mesh(name,v,f,mat); l=o.data.uv_layers.new(); 
    for lp in o.data.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    return o
def leaf():
    s=bpy.context.scene; light((-3,-3,8),1100,3,'#fff0c8'); light((6,5,5),900,5,'#d8ff9c'); light((3,-6,1),200,4,'#9fe3ff'); m=leafmat('lm'); o=leafmesh(m); o.location=(-4.4,0,-.4); rng=random.Random(3)
    dg=bpy.context.evaluated_depsgraph_get(); w=film('dew','#e8fbff','#ffffff',clear=.9,glow=.05,rough=.02,edge=.5)
    for _ in range(46):
        u=o.data.vertices[rng.randrange(17*18,17*110)].co; k=rng.uniform(.03,.085); blob('dew',(u.x-4.4,u.y,u.z-.4+k*.35),(k,k,k*.7),w,sub=3)
    for y,z,r in[(5,-1.6,.5),(6.5,.6,-.4),(8,-.4,2.6),(4.5,-2.7,-.15),(9,1.8,.2)]: c=copy(o,(-5 if abs(r)<2 else 6,y,z),1.1,(rng.uniform(-.4,.4),rng.uniform(-.3,.2),r))
    c=camera((0,-7,3),(0,0,.4),50,f=1.4); return orbit(c,(-.6,-8.2,3.6),(.7,-2.0,2.35),(.2,0,.35),(.45,.05,.95))
def tissue():
    studio(1.2); rng=random.Random(8); a,b=1.5,.8; O=outline(a,b,7,64,.03); I=outline(a-.13,b-.13,7,64,.03); wall=solid('wall','#5f9a2c',.55,sss=.25,bump=.4,scale=5,color2='#86bf45'); parts=[ring('w',O,I,-.7,.35,wall,.05),plate('cy',I,-.7,.12,film('cy','#cfe58a','#eefabf',clear=.4,glow=.12,bump=.25,scale=4),.04)]; parts.append(blob('v',(0,0,.1),(.72,.34,.26),film('vv','#4fb4ee','#c9f0ff',clear=.5,glow=.2,rough=.04),wob=.15,sub=4)); parts.append(blob('nu',(-.95,.1,.18),.2,solid('nn','#7a35b5',.35,sss=.3,emit=.1,coat=.5),sub=4)); cg=solid('cg','#3f9f2a',.35,sss=.25,coat=.5,color2='#6cc343',scale=4)
    for i in range(11):
        t=i/11*6.283+.2; parts.append(blob('ch',(1.13*math.cos(t),.5*math.sin(t),.2),(.17,.1,.09),cg,rot=(0,0,t+1.57),sub=3))
    L=[p.location.copy() for p in parts]
    for r in range(-6,9):
        for q in range(-4,5):
            if r==0 and q==0: continue
            fl=rng.choice([1,-1])
            for p,l in zip(parts,L): c=copy(p,(l.x*fl+q*3.02+(r%2)*1.51,l.y+r*1.62,l.z)); c.scale=(p.scale.x*fl,p.scale.y,p.scale.z)
    c=camera((0,-5,6),(0,0,0),45,f=2.2); return orbit(c,(-.6,-3.6,4.4),(.9,-6.6,7.6),(0,.4,0))
def skin():
    studio(1.2); rng=random.Random(6); n=[]; mats=[film('sk%d'%i,c,'#ffe9dc',clear=.3,glow=.12,rough=.3,bump=.35,scale=3) for i,c in enumerate(['#efa07c','#f0ab88','#ea9470'])]; mm=solid('skm','#ee8442',.35,sss=.4,emit=.1,coat=.4); nn=solid('skn','#7a35b5',.35,sss=.3,emit=.1,bump=.4,scale=3,coat=.5)
    for r in range(-5,8):
        for q in range(-5,6):
            x,y=q*2.0+(r%2)*1.0+rng.uniform(-.1,.1),r*1.72+rng.uniform(-.1,.1); sd=rng.random()*50; O=[(x+px,y+py) for px,py in outline(.98,.86,2.7,48,.05,sd)]; I=[(x+(px-x)*.93,y+(py-y)*.93) for px,py in O]; ring('m',O,I,-.3,.16,mm,.05); plate('c',I,-.3,.08,rng.choice(mats),.06); blob('n',(x+rng.uniform(-.15,.15),y+rng.uniform(-.15,.15),.1),(.33,.31,.2),nn,wob=.08,seed=sd,sub=4)
    c=camera((0,-5,6),(0,0,0),45,f=2.4); return orbit(c,(0,-3.6,5),(0,-4.8,6.6),(0,0,0))
def amoeba():
    studio(1.2); d=bpy.data.metaballs.new('m'); d.resolution=d.render_resolution=.06; d.threshold=.3; o=bpy.data.objects.new('m',d); o.scale=(1,1,.55); bpy.context.collection.objects.link(o); d.materials.append(film('am','#3fb2c4','#d5fbff',clear=.62,glow=.2,bump=.35,scale=3)); rng=random.Random(3)
    def pod(a,n,k):
        for i in range(n): e=d.elements.new(); q=1+i*.62; e.co=(q*math.cos(a+i*.12),q*math.sin(a+i*.12)*.85,0); e.radius=k*(1.15-.13*i)
    e=d.elements.new(); e.radius=2.3
    for a,n,k in[(.3,4,1.15),(1.4,2,1.2),(2.3,4,1.05),(3.4,3,1.2),(4.3,4,1),(5.4,3,1.15)]: pod(a,n,k)
    nucleus((.1,.05,.1),.5); g=blob('g',(0,0,-9),.03,solid('gd','#d6fff2',.4,emit=.1),sub=2)
    for _ in range(150): a=rng.random()*6.28; q=rng.uniform(.65,1.75); copy(g,(q*math.cos(a),q*math.sin(a)*.85,rng.uniform(.1,.35)),rng.uniform(.02,.05))
    fv=film('fv','#8fd36a','#e9ffd2',clear=.5,glow=.2)
    for p,r in[((-1.1,.55,.2),.24),((1.15,-.6,.2),.2)]: blob('fv',p,r,fv,sub=4)
    c=camera((0,-5,6.6),(0,0,0),45,f=2.5); return orbit(c,(-.5,-6,8.4),(.5,-6.4,9),(0,-.1,0))

# ---------- laboratory
def box(name,loc,size,mat,rot=(0,0,0),bev=.06):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.name=name; o.scale=size; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(mat); return mod(o,'BEVEL',width=bev,segments=5)
def cyl(name,a,b,r,mat,bev=.03,r2=None,n=72):
    a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=(b-a).length,location=(a+b)/2); o=bpy.context.object; o.name=name; o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); o.data.materials.append(mat); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return mod(o,'BEVEL',width=bev,segments=4,limit_method='ANGLE')
def scopebody(turn=0):
    W=solid('enamel','#e9edf0',.28,coat=.7); D=solid('dark','#12181d',.38,coat=.3); C=solid('chrome','#c9d2d8',.16,metal=1); G=film('lens','#3a8fc4','#d8f4ff',clear=.5,glow=.3,rough=.02); glow=solid('lamp','#ffe2a0',.3,emit=5)
    pts=outline(1.35,1.75,4); o=plate('base',pts,0,.42,W,.14); cyl('lamp',(0,-.35,.42),(0,-.35,.72),.46,D); cyl('lampglass',(0,-.35,.7),(0,-.35,.78),.33,glow)
    # curved arm, swept from the base to the head
    path=[(1.32,.35,.75),(1.5,1.1,.72),(1.55,2.0,.66),(1.42,2.9,.6),(1.05,3.6,.58),(.5,3.95,.56)]; v=[];f=[]
    n=len(path)
    from mathutils import geometry
    P=[]
    for i in range(41):
        t=i/40*(n-1); k=min(n-2,int(t)); u=t-k; p0=path[max(0,k-1)];p1=path[k];p2=path[k+1];p3=path[min(n-1,k+2)]
        P.append(tuple(.5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3) for a,b,c,d in zip(p0,p1,p2,p3)))
    for i,(y,z,w) in enumerate(P):
        q=P[min(40,i+1)] ; q0=P[max(0,i-1)]; ty,tz=q[0]-q0[0],q[1]-q0[1]; l=math.hypot(ty,tz) or 1; ny,nz=-tz/l,ty/l
        for a in range(20): c,s=math.cos(a/20*6.283),math.sin(a/20*6.283); v.append((.36*math.copysign(abs(c)**.6,c),y+ny*w*.62*math.copysign(abs(s)**.6,s),z+nz*w*.62*math.copysign(abs(s)**.6,s)))
    for i in range(40):
        for a in range(20): f.append((i*20+a,i*20+(a+1)%20,(i+1)*20+(a+1)%20,(i+1)*20+a))
    mesh('arm',v,f,W)
    box('stage',(0,-.35,1.62),(2.1,1.9,.14),D,bev=.05); box('stagearm',(0,.75,1.55),(.7,.9,.2),D); cyl('cond',(0,-.35,1.1),(0,-.35,1.55),.36,D)
    glass=film('sg','#5fb4d8','#a8def2',clear=.82,glow=.08,rough=.03,edge=.15); box('slide',(0,-.35,1.73),(1.7,.55,.05),glass,bev=.015); blob('spec',(0,-.35,1.765),(.2,.16,.012),solid('sp','#e0953a',.4,emit=.4),sub=3)
    for x in(-.62,.62): box('clip',(x,-.1,1.775),(.09,.75,.03),C,bev=.012)
    ax=Vector((0,-.35,3.1)); cyl('nose',(0,-.35,3.0),(0,-.2,3.35),.52,C,.06); box('head',(0,.0,3.72),(.95,1.25,.75),W,bev=.18)
    cols=['#c62f2f','#e2b21c','#2f7bd0']; L=[.72,.86,1.0]
    for i in range(3):
        a=math.radians(-90+(i-1+turn)*68); tilt=0 if i==1-turn else .5; d=Vector((math.sin(math.radians((i-1+turn)*68))*.62,-abs(math.sin(math.radians((i-1+turn)*68)))*-.35,-1)).normalized(); s0=Vector((math.sin(math.radians((i-1+turn)*68))*.3,-.35+.12*abs(i-1+turn),3.06)); e=s0+d*L[i]; cyl('obj%d'%i,s0,s0+d*L[i]*.72,.185,C,.02); cyl('band%d'%i,s0+d*L[i]*.42,s0+d*L[i]*.52,.192,solid('b%d'%i,cols[i],.3,coat=.5),.01); cyl('tip%d'%i,s0+d*L[i]*.72,e,.17,C,.02,r2=.09)
    t0=Vector((0,-.25,3.95)); td=Vector((0,-.62,.78)).normalized(); cyl('tube',t0,t0+td*1.35,.27,D,.03); cyl('eye',t0+td*1.3,t0+td*1.85,.33,D,.06); cyl('eyering',t0+td*1.28,t0+td*1.34,.345,C,.01); cyl('eyeglass',t0+td*1.84,t0+td*1.87,.22,G,.01)
    for sx in(-1,1): cyl('knob',(sx*.36,1.45,1.15),(sx*.78,1.45,1.15),.42,D,.05); cyl('knob2',(sx*.78,1.45,1.15),(sx*.98,1.45,1.15),.24,C,.04)
    return {'eyepiece':tuple(t0+td*1.6),'objective':(0,-.5,2.6),'slide':(-.7,-.6,1.76),'light':(0,-.7,.75)}
def table(c='#0f2a33'):
    bpy.ops.mesh.primitive_plane_add(size=60); o=bpy.context.object; o.data.materials.append(solid('table',c,.62)); return o
def scope(turn=0):
    light((-6,-5,9),1300,5,'#fff1dc',(0,0,2)); light((7,-2,5),700,4,'#9fe3ff',(0,0,2)); light((-3,7,6),900,5,'#c8ff9a',(0,0,3)); table(); A=scopebody(turn); c=camera((6,-9,5),(0,0,2.6),45,f=5); f=orbit(c,(8.6,-8.0,4.6),(7.0,-11.0,5.2),(.2,.1,2.7)); f.anchors=A; return f
def nose(turn=0):
    light((-6,-5,9),1300,5,'#fff1dc',(0,0,2)); light((7,-2,5),700,4,'#9fe3ff',(0,0,2)); light((-3,7,6),900,5,'#c8ff9a',(0,0,3)); table(); A=scopebody(turn); c=camera((3,-5,3),(0,-.3,2.5),50,f=3); f=orbit(c,(3.0,-5.6,3.2),(2.2,-6.4,3.5),(0,-.2,2.75)); f.anchors=A; return f
def nose40(): return nose(-1)
def onion():
    light((-5,-5,8),1100,4,'#fff1dc'); light((6,-1,4),500,4,'#bfe9ff'); light((0,6,5),900,4,'#ffc7e0'); table('#143038')
    prof=[(0,1.62),(.05,1.5),(.1,1.28),(.22,1.08),(.55,.86),(.95,.5),(1.16,.05),(1.12,-.42),(.85,-.82),(.42,-1.02),(.12,-1.1),(0,-1.1)]
    def sm(P,n=60):
        r=[]; k=len(P)-1
        for i in range(n+1):
            t=i/n*k; a=min(k-1,int(t)); u=t-a; q=[P[max(0,a-1)],P[a],P[a+1],P[min(k,a+2)]]; r.append(tuple(.5*(2*q[1][j]+(q[2][j]-q[0][j])*u+(2*q[0][j]-5*q[1][j]+4*q[2][j]-q[3][j])*u*u+(-q[0][j]+3*q[1][j]-3*q[2][j]+q[3][j])*u**3) for j in(0,1)))
        return r
    S=sm(prof); skinm=solid('os','#8c1f4f',.25,bump=.15,scale=3,coat=.6,color2='#b8467a',sss=.15)
    def half(name,k,m,flip=1):
        v=[];f=[]; n=len(S)
        for a in range(33):
            t=math.pi*a/32
            for x,z in S: v.append((max(0,x)*k*math.cos(t),max(0,x)*k*math.sin(t)*flip,z*k if z<0 else z*(k if k>.97 else k**1.6)))
        for a in range(32):
            for i in range(n-1): p=a*n+i; f.append((p,p+1,p+n+1,p+n))
        return mesh(name,v,f,m)
    def face(k,y,m):
        pts=[(max(0,x)*k,y,z*k if z<0 else z*(k if k>.97 else k**1.6)) for x,z in S]; pts+= [(-x,y,z) for x,y,z in pts[::-1]]; return mesh('f',pts,[tuple(range(len(pts)))],m,False)
    parts=[half('shell',1,skinm)]; white=solid('ow','#f7eef0',.3,sss=.5,coat=.5); line=solid('ol','#c05a8c',.35,sss=.4,coat=.3); q=1.0; i=0
    while q>.12: parts.append(face(q,-.004*i,line)); parts.append(face(q-.022,-.004*i-.002,white if i%2 else solid('ow2','#efe0e6',.3,sss=.5,coat=.5))); q-=.115; i+=1
    e=bpy.data.objects.new('onion',None); bpy.context.collection.objects.link(e)
    for p in parts: p.parent=e
    e.location=(-1.3,0,1.12); e.rotation_euler=(-.1,0,.5); whole=[]
    # the thin skin being lifted away
    n=30; v=[];f=[]
    for i in range(n+1):
        for j in range(n+1): u,w=i/n*2-1,j/n*2-1; v.append((u*.85*(1-.1*w*w),.35*u*u+.12*math.sin(w*3+u*2),w*.7*(1-.12*u*u)+.1*math.sin(u*3)))
    for i in range(n):
        for j in range(n): a=i*(n+1)+j; f.append((a,a+1,a+n+2,a+n+1))
    pe=mesh('peel',v,f,film('pf','#f3dbe6','#ffffff',clear=.7,glow=.25,rough=.1,bump=.4,scale=9)); mod(pe,'SOLIDIFY',thickness=.012); C=solid('st','#c9d2d8',.16,metal=1)
    tw=[box('tw',(0,0,0),(.05,.1,3),C,bev=.02) for _ in range(2)]
    c=camera((0,-7.4,2.5),(.2,0,1.2),50,f=2.8)
    def at(t):
        k=ease(t*1.15); p=Vector(mix((-1.05,-.3,1.15),(1.75,-.55,1.55),k)); pe.location=p; pe.rotation_euler=(.1*k,.15*k,.3-.45*k)
        for s,o in zip((-1,1),tw): o.location=p+Vector((.70+1.0,-.03+s*.05,.50+1.05)); o.rotation_euler=(s*.03,.76,0)
        c.location=mix((-.5,-7.6,2.4),(.5,-7.0,2.7),ease(t)); aim(c,(.35,0,1.25)); c.data.dof.focus_distance=7
    at.anchors={'onion':(-1.3,-.2,.2),'layer':(1.75,-.5,1.2)}; return at
def bench():
    light((-5,-4,8),1100,4,'#fff1dc'); light((6,2,5),700,4,'#9fe3ff'); light((0,7,7),500,6,'#d6f3ff'); table('#0d2630'); g=film('gl','#4a9dbd','#8fd3ec',clear=.86,glow=.05,rough=.04,edge=.16); box('slide',(0,0,.12),(5.2,1.75,.1),g,bev=.03)
    n=26;v=[];f=[]
    for i in range(n+1):
        for j in range(n+1): u,w=i/n*2-1,j/n*2-1; v.append((u*.55*(1-.1*w*w),w*.42*(1-.1*u*u),.2+.012*math.sin(u*9)*math.cos(w*7)))
    for i in range(n):
        for j in range(n): a=i*(n+1)+j; f.append((a,a+n+1,a+n+2,a+1))
    o=mesh('peel',v,f,film('pf','#f3e6ea','#ffffff',clear=.45,glow=.2,rough=.2,bump=.5,scale=10)); return o
def drop(col,rim,k=1,clear=.6): return blob('drop',(0,0,.17),(.95*k,.68*k,.16),film('dr',col,rim,clear=clear,glow=.12,rough=.01,edge=.45),wob=.08,sub=5)
def water():
    p=bench(); d=drop('#7ccdf0','#f0fcff',clear=.78); C=solid('st','#c9d2d8',.16,metal=1); tw=[box('tw',(0,0,0),(.05,.1,3.4),C,bev=.02) for _ in range(2)]; c=camera((0,-6,3),(0,0,.2),50,f=2.6)
    def at(t):
        k=ease(t*1.35); h=1.7*(1-k); up=1.4*ease((t-.78)/.22); p.location=(.0,0,h); p.rotation_euler=(.25*(1-k),-.2*(1-k),0)
        for s,o in zip((-1,1),tw): o.location=(.55+1.15,s*(.05+.04*up),.22+h+1.15+up); o.rotation_euler=(s*.03,.78,0)
        c.location=mix((-1.3,-6.6,3.3),(.6,-5.6,3.0),ease(t)); aim(c,(.1,0,.35)); c.data.dof.focus_distance=6.2
    return at
def iodine():
    bench(); a=drop('#7ccdf0','#f0fcff',clear=.78); b=drop('#b8560a','#ffb75a',1.0,.2); g=film('gl2','#7fc4dd','#d8f5ff',clear=.88,glow=.05,rough=.03,edge=.3); br=film('io','#8a3d08','#d9801f',clear=.15,glow=.1); rub=solid('rub','#a52a2a',.4,coat=.3); ob=[cyl('gls',(0,0,1.5),(0,0,3.6),.2,g),cyl('gt',(0,0,.95),(0,0,1.5),.055,g,r2=.2),cyl('liq',(0,0,1.25),(0,0,2.7),.15,br),blob('bulb',(0,0,4.0),(.3,.3,.6),rub,sub=4)]; dr=blob('dd',(0,0,1),(.09,.09,.13),br,sub=4); c=camera((0,-6,3),(0,0,.2),50,f=2.8); L=[o.location.copy() for o in ob]
    def at(t):
        q=(t*2.2)%1 if t<.91 else 1; dr.location=(0,0,.92-.72*q*q); dr.hide_render=t>.91; k=ease((t-.25)/.6); b.scale=(.95*max(.12,k)*1.02,.68*max(.12,k)*1.02,.2); b.hide_render=k<=0
        up=.9*ease((t-.86)/.14)
        for o,l in zip(ob,L): o.location=l+Vector((0,0,up))
        c.location=mix((1.0,-6.0,2.6),(-.9,-6.6,3.0),ease(t)); aim(c,(0,0,.95)); c.data.dof.focus_distance=6.3
    return at
def cover():
    bench(); drop('#c56a12','#ffd08a',1.02,.4); g=film('gl3','#62b9da','#c4efff',clear=.84,glow=.1,rough=.03,edge=.14); o=box('cov',(0,0,0),(2.1,1.5,.03),g,bev=.01); c=camera((0,-6,3),(0,0,.2),50,f=2.8); C=solid('st','#c9d2d8',.16,metal=1); nd=cyl('needle',(0,0,0),(0,0,3),.035,C,r2=.05)
    def at(t):
        a=.72*(1-ease(t*1.1)); o.location=(-1.05+1.05*math.cos(a),0,.33+1.05*math.sin(a)); o.rotation_euler=(0,-a,0); tip=Vector((-1.05+2.05*math.cos(a),0,.3+2.05*math.sin(a))); nd.location=tip+Vector((1.1,0,1.0)); nd.rotation_euler=(0,.83,0); nd.location+=Vector((0,0,1.8*ease((t-.92)/.08)))
        c.location=mix((-.6,-6.4,2.3),(.6,-6.0,2.9),ease(t)); aim(c,(.15,0,.5)); c.data.dof.focus_distance=6.1
    return at
def stained(scale=28):
    s=bpy.context.scene; s.render.resolution_x=2560; s.render.resolution_y=1440; W=s.world; light((0,0,12),2600,10,'#fff3d6'); rng=random.Random(12); wl=solid('sw','#9a5a14',.5,sss=.3,emit=.12); cy=[film('sc%d'%i,c,'#fff0c4',clear=.25,glow=.55,rough=.5,bump=.5,scale=5) for i,c in enumerate(['#f3cf85','#efc474','#f6d998'])]; nu=solid('snu','#7a3a08',.5,bump=.5,scale=6)
    bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,-.5)); bpy.context.object.data.materials.append(solid('sb','#f3cf8a',.6,emit=.35))
    for r in range(-13,14):
        x=-24+rng.uniform(-2,0)
        while x<24:
            w=rng.uniform(3.1,4.6); cx=x+w/2; y=r*1.24; sd=rng.random()*90; O=[(cx+a,y+b) for a,b in outline(w/2+.02,.63,5,72,.03,sd)]; I=[(cx+(a-cx)*(1-.09/(w/2)),y+(b-y)*.87) for a,b in O]; ring('w',O,I,-.25,.12,wl,.03); plate('c',I,-.25,.0,rng.choice(cy),.04); nx=cx+rng.uniform(-w*.3,w*.3); blob('n',(nx,y+rng.uniform(-.2,.2),.02),(.2,.17,.07),nu,wob=.1,seed=sd,sub=3); x+=w
    c=camera((0,0,20),(0,0,0),50); c.data.type='ORTHO'; c.data.ortho_scale=scale; c.rotation_euler=(0,0,0); return lambda t:None
def stained4(): return stained(7)
# ---------- cells
def plantshot():
    studio(); plant(); c=camera((0,-6.4,9.6),(0,-.12,0),50,f=4); f=orbit(c,(-3.6,-5.4,5.6),(0,-6.6,9.9),(-.6,0,0),(0,-.1,0)); a,b=PLANT; f.anchors={'wall':(-a+.15,.9,.62),'membrane':(-a+.42,-.85,.74),'cytoplasm':(-.55,-.72,.25),'nucleus':(-1.62,.12,.6),'vacuole':(1.0,.1,.6),'chloroplast':(1.42,1.3,.5)}; return f
def animalshot():
    studio(); animal(); c=camera((0,-6,9),(0,-.1,0),50,f=4); f=orbit(c,(3.4,-5.2,5.4),(0,-6.0,9.0),(.4,0,0),(0,-.1,0)); f.anchors={'membrane':(-1.75,1.35,.36),'nucleus':(.05,.08,.8),'cytoplasm':(1.1,.15,.25),'vacuole':(1.35,-.85,.4)}; return f
def alpha(f): bpy.context.scene.render.film_transparent=True; return f
def plantcut(): return alpha(plantshot())
def animalcut():
    f=alpha(animalshot()); bpy.context.scene.camera.data.lens=44; return f
def root():
    light((-5,-4,8),900,5,'#fff1dc'); light((6,3,5),700,4,'#9fe3ff'); w=solid('rw','#e9d8ac',.45,sss=.5,bump=.3,scale=5,color2='#d9bd84'); cy=film('rc','#efe0b0','#fff9e0',clear=.45,glow=.15,bump=.2); m=film('rv','#4fb4ee','#c9f0ff',clear=.5,glow=.2,rough=.03); nn=solid('rn','#7a35b5',.35,sss=.3,emit=.1,coat=.5)
    def cellr(y,hair):
        H=[]; n=140
        base=outline(.62,.98,6,n)
        if hair:
            top=[p for p in base if p[0]>.3 and p[1]>.24]; low=[p for p in base if p[0]>.3 and p[1]<-.24]; rest=[p for p in base if p[0]<=.3]
            hw=lambda x:.17+.13*max(0,1-(x-.6)/.5)**2; E=3.9; xs=[.62+i/22*(E-.62) for i in range(23)]; up=[(x,hw(x)+.03*math.sin(x*2)) for x in xs]; dn=[(x,-hw(x)+.03*math.sin(x*2)) for x in xs]; tip=[(E+.17*math.cos(q),.17*math.sin(q)+.03*math.sin(E*2)) for q in [(-1+2*i/12)*1.45 for i in range(13)]]
            side=lambda P:sorted(P,key=lambda p:math.atan2(p[1],p[0])); base=dn+tip+up[::-1]+side(top)+[p for p in outline(.62,.98,6,n) if p[0]<=.3]+side(low)
        for px,py in base: H.append((px-2.2,py+y))
        n=len(H)
        cx,cy0=-2.2,y; I=[]
        for i,(px,py) in enumerate(H):
            a=H[i-1]; b=H[(i+1)%n]; tx,ty=b[0]-a[0],b[1]-a[1]; l=math.hypot(tx,ty) or 1; I.append((px-ty/l*.085,py+tx/l*.085))
        ring('rw',H,I,-.45,.3,w,.04); plate('rc',I,-.45,.12,cy,.02); blob('rv',(-2.25,y,.12),(.34,.62,.24),m,wob=.1,sub=4)
        if hair: blob('rv2',(-.5,y,.1),(1.5,.11,.16),m,sub=4); blob('rn',(-1.2,y+.02,.2),(.17,.12,.13),nn,sub=4)
        else: blob('rn',(-2.4,y+.7,.2),.16,nn,sub=4)
    for r in range(-3,4): cellr(r*2.0,r==0)
    soil=[solid('s%d'%i,c,.8,bump=.9,scale=4) for i,c in enumerate(['#5a3a22','#6e4a2c','#432a18'])]; rng=random.Random(9); W=film('wd','#4fc0f5','#e6faff',clear=.6,glow=.25,rough=.01)
    for _ in range(120):
        x,y=rng.uniform(-1.0,6),rng.uniform(-6,6)
        k=rng.uniform(.18,.6)
        if abs(y)<.62+k and x<3.1+k: continue
        blob('soil',(x,y,rng.uniform(-.7,-.2)),(k,k*.9,k*.7),rng.choice(soil),wob=.5,freq=1.8,seed=rng.random()*90,sub=3)
    D=[(blob('wd',(0,0,0),(.1,.1,.09),W,sub=3),rng.uniform(-1.0,1.7),rng.choice((-1,1)),rng.random()) for _ in range(34)]; c=camera((0,-5,8),(.2,0,0),45,f=3)
    def at(t):
        for o,x,s,p in D: q=(p+t*1.0)%1; o.location=(x+.5*(1-q),s*(.16+1.0*(1-q)),.28); k=min(1,q*5)*min(1,(1-q)*5); o.scale=(.1*k,.1*k,.09*k)
        c.location=mix((-1.2,-5.6,7.6),(.9,-5.2,8),ease(t)); aim(c,(-.1,0,0)); c.data.dof.focus_distance=9.3
    return at
def blood():
    light((-4,-6,5),900,5,'#ffe0d0'); light((5,2,4),700,4,'#ffb0a0'); light((0,14,0),1500,6,'#ff6a5a'); r=solid('rbc','#c4141a',.32,sss=.35,coat=.6,bump=.08,scale=2); n,m=64,22; v=[];f=[]
    for i in range(m+1):
        a=i/m*math.pi; s=math.sin(a); 
        for j in range(n): b=j/n*6.283; h=.5*(1-s*s)**.5*(.207+2.003*s*s-1.123*s**4)*1.05*(1 if a<math.pi/2 else -1); v.append((s*math.cos(b),s*math.sin(b),h))
    for i in range(m):
        for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    o=mesh('rbc',v,f,r); mod(o,'SUBSURF',levels=1,render_levels=1); o.location=(0,0,-90)
    bpy.ops.mesh.primitive_cylinder_add(radius=6,depth=70,vertices=96,rotation=(math.pi/2,0,0),location=(0,25,0)); ves=bpy.context.object; ves.data.materials.append(solid('ves','#7a1016',.5,bump=.7,scale=.8,sss=.2,color2='#a32026')); ves.data.polygons.foreach_set('use_smooth',[True]*len(ves.data.polygons)); rng=random.Random(11); C=[]
    for i in range(120): C.append((copy(o,(0,0,0),rng.uniform(.62,.78),(rng.random()*6,rng.random()*6,rng.random()*6)),rng.uniform(.8,4.8),rng.random()*6.283,rng.uniform(-6,34),(rng.uniform(-1,1),rng.uniform(-1,1))))
    c=camera((0,-9,0),(0,0,0),35,f=1.4,focus=8.5)
    def at(t):
        for x,q,a,y,w in C: x.location=(q*math.cos(a),y-t*4.5+ (0 if y-t*4.5>-6.5 else 41),q*math.sin(a)); 
        for x,q,a,y,w in C: x.delta_rotation_euler=(w[0]*t*.8,w[1]*t*.8,0)
    return at
def sunleaf():
    studio(.8); light((-6,6,7),2600,1.6,'#ffe9a0'); plant(); c=camera((0,-6,5),(0,0,0),50,f=2.2); return orbit(c,(2.6,-6.4,5.0),(-1.8,-6.0,5.8),(.5,0,.1))
PARTS=['wall','membrane','cytoplasm','nucleus','vacuole','chloro']
def masks(name,w):
    s=bpy.context.scene; mk=lambda v:(lambda m:(m.node_tree.nodes.clear(),(lambda o,e:(e.inputs[0].__setattr__('default_value',(v,v,v,1)),m.node_tree.links.new(e.outputs[0],o.inputs[0])))(m.node_tree.nodes.new('ShaderNodeOutputMaterial'),m.node_tree.nodes.new('ShaderNodeEmission')),m)[-1])((lambda m:(m.__setattr__('use_nodes',True),m)[1])(bpy.data.materials.new('mk')))
    W,K=mk(1),mk(0); s.world=None; s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.cycles.samples=16; s.cycles.use_denoising=False; s.camera.data.dof.use_dof=False
    for l in [o for o in bpy.data.objects if o.type=='LIGHT']: bpy.data.objects.remove(l)
    for p in PARTS:
        hit=False
        for o in bpy.data.objects:
            if o.type!='MESH': continue
            on=o.name.startswith(p); hit|=on
            if not o.data.materials: continue
            for sl in o.material_slots: sl.link='OBJECT'; sl.material=W if on else K
        if hit: shoot(f'{OUT}{name}-mask-{p}.png')
def anchors(name,f):
    s=bpy.context.scene; bpy.context.view_layer.update(); d={k:[round(v[0],4),round(1-v[1],4)] for k,v in((k,wcv(s,s.camera,Vector(p))) for k,p in getattr(f,'anchors',{}).items())}
    if d: json.dump(d,open(f'{OUT}{name}.json','w'))
if __name__=='__main__':
    names,w,spp=sys.argv[1].split(','),int(sys.argv[2]),int(sys.argv[3])
    for job in names:
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w*9//16,spp); f=globals()[n](); T=time.time()
        fr=[i/(k-1) for i in range(k)] if k>1 else [float(x) for x in(sys.argv[4] if len(sys.argv)>4 else '1').split(',')]
        for i,q in enumerate(fr):
            p=f'{OUT}{n}-{i:03d}.png'
            f(q)
            if len(sys.argv)>4 or not __import__('os').path.exists(p): shoot(p)
        anchors(n,f)
        if n in('plantshot','animalshot') and k: masks(n,w)
        print(n,len(fr),'frames',round(time.time()-T),'s',flush=True)
