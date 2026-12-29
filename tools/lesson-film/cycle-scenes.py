"""3D pictures for the menstrual cycle lesson. The organs are simplified teaching models, made here from curves."""
import sys,os,json,time; sys.path.insert(0,'/tmp/claude-0/s/840284116895/scratchpad/look3d'); from kit import *; import numpy as np
from bpy_extras.object_utils import world_to_camera_view as wcv
HERE='/tmp/claude-0/s/840284116895/scratchpad/look3d/'; OUT=HERE+'yfr/'; pi=math.pi
cl=lambda x,a=0,b=1:min(b,max(a,x)); ease=lambda x:(lambda x:x*x*(3-2*x))(cl(x)); seg=lambda t,a,b:ease((t-a)/(b-a)); mix=lambda a,b,t:tuple(x+(y-x)*t for x,y in zip(a,b))
BACK=('#4a2440','#0c0510')
def spline(P,n=24):
    P=[np.array(p,float) for p in P]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; o=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for k in range(n): t=k/n; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-2]); o=np.array(o); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))]; return lambda q:np.array([np.interp(q*s[-1],s,o[:,k]) for k in range(o.shape[1])])
def sweep(name,f,rad,mat,n=60,m=28,cap=False):
    v=[];F=[];u=np.array([0,1.,0])
    for i in range(n+1):
        q=i/n; p=f(q); d=f(min(1,q+.01))-f(max(0,q-.01)); d/=np.linalg.norm(d); a=np.cross(d,u if abs(d[1])<.9 else np.array([1.,0,0])); a/=np.linalg.norm(a)+1e-9; b=np.cross(a,d); r=rad(q)
        for j in range(m): w=2*pi*j/m; v.append(tuple(p+r*(a*math.cos(w)+b*math.sin(w))))
    for i in range(n):
        for j in range(m): F.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
    if cap: F+= [tuple(range(m))[::-1],tuple(n*m+j for j in range(m))]
    return mesh(name,v,F,mat)
def grid(name,V,mat):
    r,c=V.shape[:2]; F=[(i*c+j,i*c+j+1,(i+1)*c+j+1,(i+1)*c+j) for i in range(r-1) for j in range(c-1)]; return mesh(name,[tuple(p) for p in V.reshape(-1,3)],F,mat)
def move(o,V): o.data.vertices.foreach_set('co',V.reshape(-1).astype('float32')); o.data.update()
# ---------- the organs
OUTER=spline([(.44,-1.72),(.54,-1.42),(.49,-1.0),(.55,-.55),(.82,.05),(1.13,.72),(1.27,1.25),(1.08,1.72),(.6,1.99),(0,2.06)]); WALL=spline([(.09,-1.72),(.13,-1.4),(.10,-1.0),(.17,-.55),(.39,.05),(.62,.72),(.80,1.2),(.64,1.42),(.33,1.5),(0,1.52)])
NS=90; Q=np.linspace(0,1,NS); O=np.array([OUTER(q) for q in Q]); W=np.array([WALL(q) for q in Q])
_t=np.gradient(W,axis=0); _n=np.stack([-_t[:,1],_t[:,0]],1); _n/=np.linalg.norm(_n,axis=1)[:,None]; _g=np.array([ease((z+.75)/.7) for z in W[:,1]])
rough=np.array([1+.16*math.sin(i*.9)+.12*math.sin(i*2.3+1) for i in range(NS)])
def cavity(th): I=W+_n*(th*_g*(rough*.35+.65))[:,None]; I[:,0]=np.maximum(I[:,0],.03*np.linspace(1,1,NS)); I[-1,0]=0; return I
DEP=.62
def back(C,m=40): a=np.linspace(0,pi,m); return np.stack([C[:,0][:,None]*np.cos(a),C[:,0][:,None]*np.sin(a)*DEP,np.repeat(C[:,1][:,None],m,1)],2)
def face(A,B,side,k=9,h=.09):
    u=np.linspace(0,1,k); P=A[:,None,:]*(1-u)[None,:,None]+B[:,None,:]*u[None,:,None]; y=-h*np.sin(pi*u)[None,:]*np.minimum(1,np.linalg.norm(A-B,axis=1)/.25)[:,None]; return np.stack([side*P[:,:,0],y,P[:,:,1]],2)
class Organs:
    def __init__(s,th=.05,eggs=True,seed=3):
        rng=random.Random(seed); wall=solid('wall','#c56a68',.42,sss=.35,bump=.35,scale=7,coat=.35,color2='#a94f52'); skin=solid('skin','#d98a80',.4,sss=.4,bump=.3,scale=4,coat=.4); s.lin=solid('lin','#a8162a',.38,sss=.35,bump=.55,scale=16,coat=.5,color2='#c8293a',emit=.05)
        s.out=grid('out',back(O),skin); s.cut=[grid('cut',face(O,W,k),wall) for k in(1,-1)]; I=cavity(th); s.inn=grid('inn',back(I),s.lin); s.lf=[grid('lf',face(W,I,k),s.lin) for k in(1,-1)]
        # the canal below the cervix
        vo=np.array([(.60,-1.25),(.64,-1.6),(.62,-2.2),(.64,-3.1)]); vi=np.array([(.50,-1.3),(.40,-1.75),(.30,-2.2),(.33,-3.1)]); fo,fi=spline(vo),spline(vi); A=np.array([fo(q) for q in np.linspace(0,1,40)]); B=np.array([fi(q) for q in np.linspace(0,1,40)]); vm=solid('vm','#b75f63',.45,sss=.3,bump=.3,scale=9,coat=.3); vl=solid('vl','#c97a78',.4,sss=.3,bump=.6,scale=12,coat=.4)
        grid('vo',back(A),vm); grid('vi',back(B),vl); [grid('vf',face(A,B,k),vm) for k in(1,-1)]
        tube=film('tube','#e58f8c','#ffd9cf',clear=.62,glow=.16,rough=.25,edge=.35); fim=solid('fim','#e39a92',.4,sss=.4,coat=.4); ov=film('ov','#f0c7a6','#fff0df',clear=.45,glow=.14,rough=.3,bump=.25,scale=5,edge=.4); egg=solid('egg','#ffd166',.35,sss=.3,coat=.4,emit=.35); lig=solid('lig','#cf8f84',.5,sss=.3)
        s.F={}; s.fing=[]; s.eggs=[]; s.ov={}
        for k in(1,-1):
            f=spline([(k*1.06,.05,1.42),(k*1.72,0,1.72),(k*2.5,0,1.70),(k*3.18,-.05,1.30),(k*3.34,-.12,.78)]); s.F[k]=f; sweep('tube',f,lambda q:np.interp(q,[0,.35,.7,.9,1],[.13,.15,.23,.27,.40]),tube)
            e=f(1); d=f(1)-f(.96); d/=np.linalg.norm(d); a=np.cross(d,[0,1,0]); a/=np.linalg.norm(a); b=np.cross(a,d)
            for j in range(24):          # a soft fringe in two layers
                w=2*pi*j/24+.1*math.sin(j*3.1); r=a*math.cos(w)+b*math.sin(w); tw=np.cross(d,r); inn=j%2; p0=e+r*(.36-.10*inn)-d*.10; ln=(.30+.10*math.sin(j*2.7))*(1.15 if inn else 1); sd=.09*math.sin(j*1.9); g=spline([p0,p0+d*ln*.45+r*(.13-.05*inn)+tw*sd,p0+d*ln*.8+r*(.17-.06*inn)-tw*sd*.6,p0+d*ln+r*(.10-.04*inn)+tw*sd]); o=sweep('fim',g,lambda q:.062*(1-q**5)**.5*(1+.22*math.sin(q*17))+.003,fim,22,12); s.fing.append((o,Vector(p0),j*1.3))
            o=blob('ov',(k*2.72,.05,.12),(.60,.42,.40),ov,wob=.10,freq=1.6,seed=5+k,rot=(0,k*.35,0)); s.ov[k]=Vector((k*2.72,.05,.12))
            for j in range(16):
                while True:
                    p=Vector((rng.uniform(-1,1),rng.uniform(-1,.6),rng.uniform(-1,1)))
                    if p.length<.82: break
                q=rng.uniform(.035,.075); E=blob('e',s.ov[k]+Vector((p.x*.5,p.y*.33,p.z*.31)),q,egg,sub=3); s.eggs.append(E)
            sweep('lig',spline([(k*1.05,.12,.95),(k*1.6,.12,.55),(k*2.25,.10,.25)]),lambda q:.055,lig,30,12)
        # fine blood vessels in the lining
        s.vm=solid('art','#e8483f',.35,coat=.5,emit=.12); s.V=[]
        for k in(1,-1):
            for i in range(30,87,3):
                c=bpy.data.curves.new('v','CURVE'); c.dimensions='3D'; c.bevel_depth=.011; p=c.splines.new('POLY'); p.points.add(17); o=bpy.data.objects.new('v',c); bpy.context.collection.objects.link(o); c.materials.append(s.vm); s.V.append((p,c,k,i,rng.random()*6))
        s.lining(th)
    def lining(s,th):
        s.th=th; I=cavity(th); move(s.inn,back(I))
        for o,k in zip(s.lf,(1,-1)): move(o,face(W,I,k))
        for p,c,k,i,ph in s.V:
            A,B=W[i],I[i]; L=np.linalg.norm(A-B); n=(B-A)/(L+1e-6); u=np.array([-n[1],n[0]]); 
            for j in range(18): q=j/17*.88; x=A+(B-A)*q+u*.018*math.sin(q*13+ph)*min(1,L/.2); y=-.09*math.sin(pi*q)*min(1,L/.25)-.012; p.points[j].co=(k*x[0],y,x[1],1)
            c.bevel_depth=.009*cl((L-.06)/.12)+.0001
    def sway(s,t):
        for o,p,ph in s.fing: a=.10*math.sin(t+ph); o.matrix_world=__import__('mathutils').Matrix.Translation(p)@__import__('mathutils').Euler((a,a*.6,0)).to_matrix().to_4x4()@__import__('mathutils').Matrix.Translation(-p)
def lights(at=(0,0,0),k=1):
    light((-5,-8,6),700*k,5,'#ffe6d6',at); light((6,-7,2),380*k,4,'#ffc4dd',at); light((0,5,6),650*k,5,'#ff9fc8',at); light((-6,3,-2),220*k,4,'#9fb8ff',at)
class Egg:
    def __init__(s,r=.085):
        s.o=blob('egg0',(0,0,0),r,solid('eg','#ffc93c',.3,sss=.3,coat=.5,emit=.9),sub=4); s.h=blob('halo',(0,0,0),r*1.7,film('hal','#ffe9a8','#fff6d8',clear=.85,glow=.5,edge=.3),sub=4); s.r=r
    def at(s,p,k=1):
        for o,z in((s.o,1),(s.h,1.7)): o.location=p; o.scale=(max(.0001,s.r*z*k),)*3
EGGP=lambda g:spline([(2.98,-.36,.26),(3.12,-.42,.42),(3.30,-.24,.66)]+[tuple(g.F[1](q)) for q in(.93,.8,.65,.5,.35,.2,.06)]+[(.80,-.02,1.30),(.45,-.06,1.12)])
CAM0=((0,-13.4,.9),(0,0,-.35))
def anchors_(f,**k): f.anchors=k; return f
def organs():
    lights(); g=Organs(.05); c=camera(*CAM0,50)
    def at(t): c.location=mix((-1.6,-14.2,1.7),(0,-12.2,.4),ease(t)); aim(c,(0,0,-.35)); g.sway(t*5)
    return anchors_(at,ovaryR=(2.72,-.3,.1),ovaryL=(-2.72,-.3,.1),tube=(2.2,-.2,1.74),uterus=(-.95,-.1,.9),lining=(.68,-.08,1.02),cervix=(.30,-.09,-1.35),vagina=(.47,-.05,-2.4))
def zoom():
    lights(); g=Organs(.26); c=camera(*CAM0,50)
    def at(t): c.location=mix((0,-12.2,.4),(.2,-6.8,.5),ease(t)); aim(c,mix((0,0,-.35),(0,0,.25),ease(t))); g.sway(3+t*4)
    return anchors_(at,lining=(.55,-.08,.95),wall=(-.95,-.1,.9),cervix=(.30,-.09,-1.35),vagina=(.47,-.05,-2.4))
def flecks(g,n,seed=1):
    rng=random.Random(seed); I=cavity(.26); R=[]; m=solid('fl','#b5142a',.25,sss=.3,coat=.7,emit=.1)
    for i in range(n):
        j=rng.randint(28,84); k=rng.choice((1,-1)); a=rng.uniform(0,.9); p=(k*I[j,0]*math.cos(a),I[j,0]*math.sin(a)*DEP-.05,I[j,1]); zz=p[2]
        f=spline([p,(p[0]*.55,-.02,zz-.35),(rng.uniform(-.05,.05),0,min(-.45,zz-.9)),(rng.uniform(-.03,.03),-.02,-1.2),(rng.uniform(-.12,.12),-.03,-2.0),(rng.uniform(-.2,.2),-.04,-3.5)]); r=rng.uniform(.03,.062); R.append((blob('fl',p,r,m,wob=.5,seed=i,sub=3),f,rng.uniform(0,.72),r,(r,r*.6,r*rng.uniform(.8,1.5))))
    def at(t):
        for o,f,t0,r,sc in R: q=cl((t-t0)/.30); o.location=f(q**1.25); z=cl(q/.08)*cl((1-q)/.05)+.0001; o.scale=tuple(x*z for x in sc); o.rotation_euler=(q*4+r*50,q*3,r*90)
    return at
def menses():
    lights(); g=Organs(.26); c=camera(*CAM0,50); fl=flecks(g,70)
    def at(t): g.lining(.26-.21*seg(t,.04,.92)); fl(t); g.sway(6+t*8); c.location=mix((.2,-6.8,.5),(0,-9.0,-.3),seg(t,.3,.8)); aim(c,mix((0,0,.25),(0,0,-.75),seg(t,.3,.8)))
    return anchors_(at,lining=(.62,-.08,1.0))
def build():
    lights(); g=Organs(.05); c=camera(*CAM0,50)
    def at(t): g.lining(.05+.21*seg(t,.05,.9)); g.sway(t*6); c.location=mix((-.4,-7.6,.6),(.35,-5.4,.95),ease(t)); aim(c,mix((0,0,.35),(.12,0,.75),ease(t)))
    return anchors_(at,lining=(.55,-.08,.95))
def follicle(g):
    m=film('fo','#ffe0a0','#fff3d6',clear=.7,glow=.3,edge=.35); o=blob('fol',(2.98,-.24,.24),.05,m,sub=4); return lambda k:setattr(o,'scale',(max(.0001,.27*k),)*3)
def ready():
    lights((2.5,0,.4)); g=Organs(.16); E=Egg(); F=follicle(g); c=camera((2.6,-6,.6),(2.6,0,.5),50)
    def at(t): F(.25+.75*seg(t,0,.95)); E.at((2.98,-.27,.25),.55+.45*seg(t,0,.9)); g.sway(t*6); c.location=mix((1.4,-6.4,.9),(2.7,-4.4,.7),ease(t)); aim(c,mix((2.1,0,.65),(2.75,0,.55),ease(t)))
    return anchors_(at,egg=(2.98,-.36,.25),ovary=(2.35,-.3,0))
def release():
    lights((2.5,0,.4)); g=Organs(.24); E=Egg(); F=follicle(g); P=EGGP(g); c=camera((2.7,-4.4,.7),(2.75,0,.55),50)
    def at(t): q=seg(t,.18,1); F(1-.8*seg(t,.18,.45)); E.at(tuple(P(q*.42)) if t>.18 else (2.98,-.30,.25)); g.sway(6+t*12); c.location=mix((2.7,-4.4,.7),(2.35,-5.6,1.1),ease(t)); aim(c,mix((2.75,0,.55),(2.5,0,.95),ease(t)))
    return anchors_(at,ovary=(2.35,-.3,0),tube=(2.5,-.2,1.75))
def travel():
    lights((1.2,0,.6)); g=Organs(.26); E=Egg(.10); P=EGGP(g); c=camera((2.35,-5.6,1.1),(2.5,0,.95),50)
    def at(t): E.at(tuple(P(.40+.60*seg(t,0,.96)))); g.sway(t*7); c.location=mix((2.35,-6.2,1.1),(.9,-6.4,.9),ease(t)); aim(c,mix((2.3,0,.95),(.75,0,.75),ease(t)))
    return anchors_(at,lining=(-.55,-.08,.95),tube=(2.0,-.2,1.75))
def again():
    lights(); g=Organs(.26); E=Egg(.10); P=EGGP(g); c=camera((.9,-6.4,.9),(.75,0,.75),50); fl=flecks(g,45,5); p=P(1)
    def at(t): k=1-seg(t,.08,.32); E.at((p[0],p[1],p[2]-.25*seg(t,.08,.32)),k); g.lining(.26-.21*seg(t,.42,1)); fl(cl((t-.40)/.6)*.95 if t>.40 else 0); g.sway(7+t*7); c.location=mix((.9,-6.4,.9),(0,-9.0,-.3),seg(t,.3,.85)); aim(c,mix((.75,0,.75),(0,0,-.75),seg(t,.3,.85)))
    return at
def settle():
    lights(); g=Organs(.28); m=solid('ce','#ffc27a',.35,sss=.5,coat=.4,emit=.45); rng=random.Random(2); I=cavity(.28); j=66; tgt=Vector((I[j,0]+.03,-.07,I[j,1])); st=Vector((.12,-.12,1.02)); B=[]
    for i in range(26): a=i*2.4; z=1-2*(i+.5)/26; r=(1-z*z)**.5; B.append((blob('c',(0,0,0),.05,m,sub=3),Vector((r*math.cos(a),r*math.sin(a),z))*.085))
    c=camera((0,-6,.8),(0,0,.8),50)
    def at(t):
        p=st.lerp(tgt,seg(t,0,.65)); 
        for o,d in B: o.location=p+d
        c.location=mix((-.5,-5.8,.9),(.25,-3.9,1.05),ease(t)); aim(c,mix((0,0,.7),(.25,0,.98),ease(t))); g.sway(t*5)
    return anchors_(at,cells=(tgt.x,-.15,tgt.z))
# ---------- days, people and useful things
COL=['#e0314b']*5+['#f59a3c']*8+['#b9d421']*2+['#8f7bea']*13
def tinted(name,color):
    m=solid(name,color,.3,coat=.7,emit=.01); p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); return m,p
def stagef():
    f=solid('floor','#1d0d1c',.35); bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,0)); bpy.context.object.data.materials.append(f)
    t=f.node_tree; N=t.nodes.new; L=t.links.new; o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); g=N('ShaderNodeNewGeometry'); sp=N('ShaderNodeSeparateXYZ'); mr=N('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs['From Min'].default_value=1; mr.inputs['From Max'].default_value=9; tr=N('ShaderNodeBsdfTransparent'); mx=N('ShaderNodeMixShader'); L(g.outputs['Position'],sp.inputs[0]); L(sp.outputs['Y'],mr.inputs[0]); L(mr.outputs[0],mx.inputs[0]); L(p.outputs[0],mx.inputs[1]); L(tr.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0])
    light((-5,-6,8),900,5,'#ffe6d6',(0,0,1)); light((6,-3,5),500,4,'#ffb3d6',(0,0,1)); light((0,7,5),700,4,'#a9b6ff',(0,0,1))
def ring28():
    stagef(); M=[tinted('d%d'%i,COL[i]) for i in range(28)]; B=[]
    for i in range(28): a=pi/2-2*pi*i/28; B.append(blob('b',(2.6*math.cos(a),2.6*math.sin(a),.3),.24 if i else .33,M[i][0],sub=4))
    c=camera((0,-7,5),(0,0,.2),45)
    def at(t):
        d=t*28
        for i,b in enumerate(B): k=cl(d-i); M[i][1].inputs['Emission Strength'].default_value=.04+1.1*k*(1.0 if d-i<1.6 else .5); b.location.z=.3+.35*math.sin(pi*cl((d-i)/1.6))
        a=-.55+.5*t; c.location=(8.2*math.sin(a),-8.2*math.cos(a),5.4); aim(c,(0,0,.15))
    return at
def eggcell():
    light((-4,-5,5),500,4,'#fff0d8'); light((5,-2,2),350,3,'#ff9fd0'); light((0,5,3),600,4,'#ffd9a0'); blob('cyt',(0,0,0),1.0,film('cyt','#ffcf73','#fff0c2',clear=.45,glow=.22,bump=.12,scale=6,edge=.4),sub=6); blob('zona',(0,0,0),1.24,film('zona','#ffe9c4','#ffffff',clear=.9,glow=.2,edge=.25),sub=6); blob('nu',(.22,-.1,.18),.34,solid('nu','#e8743a',.4,sss=.4,emit=.25),sub=5,wob=.05); rng=random.Random(4); m=solid('co','#f2a0b8',.45,sss=.5,emit=.08); gr=solid('gr','#f0a63c',.4,emit=.2)
    for i in range(210): z=1-2*(i+.5)/210; a=i*2.39996; r=(1-z*z)**.5; k=1.40+rng.uniform(0,.22); blob('co',(k*r*math.cos(a),k*r*math.sin(a),k*z),(rng.uniform(.09,.14),)*3,m,sub=3) if r*math.sin(a)>-.45 else None
    for i in range(60):
        p=Vector((rng.gauss(0,1),rng.gauss(0,1),rng.gauss(0,1))).normalized()*rng.uniform(.45,.88); blob('g',p,rng.uniform(.02,.05),gr,sub=2)
    c=camera((0,-6,1),(0,0,0),50); return lambda t:(setattr(c,'location',mix((-1.8,-10.4,1.8),(1.0,-8.2,.7),ease(t))),aim(c,(0,0,0))) and None
SKIN=['#5a3524','#7a4a30','#3f2519','#8a5a3c','#66402b','#4d2c1e']
def person(x,y,shirt,skin,h=1,hair=None):
    """A plain figure, like a game piece, so that it can be anyone."""
    prof=spline([(.40,0),(.42,.08),(.36,.5),(.30,.95),(.24,1.22),(.12,1.36),(.001,1.40)]); a=np.linspace(0,2*pi,41); P=np.array([prof(q) for q in np.linspace(0,1,50)])*h; V=np.stack([x+P[:,0][:,None]*np.cos(a),y+P[:,0][:,None]*np.sin(a),np.repeat(P[:,1][:,None],41,1)],2); o=grid('body',V,solid('sh',shirt,.45,coat=.4,sss=.1)); b=blob('head',(x,y,1.68*h),.29*h,solid('sk',skin,.45,sss=.2,coat=.2),sub=5); r=[o,b]
    k=solid('ha','#15100e',.7,bump=.6,scale=30); r.append(blob('hair',(x,y+.05,1.76*h),(.305*h,.30*h,.27*h),k,sub=4)); 
    if hair: r+=[blob('bun',(x+sx*.24*h,y+.06,1.98*h),.11*h,k,sub=4) for sx in((-1,1) if hair==2 else(0,))]
    return r
def people():
    stagef(); S=['#b9d421','#e0314b','#2aa7a0','#f59a3c','#8f7bea','#f2f0ea']; X=[(-2.6,.4,.95,0),(-1.6,-.25,1.0,2),(-.55,.3,1.05,0),(.55,-.3,.97,1),(1.6,.3,1.04,0),(2.6,-.1,.94,2)]
    for i,(x,y,h,ha) in enumerate(X): person(x,y,S[i],SKIN[i],h,ha)
    c=camera((0,-8,2.4),(0,0,1.05),45); return lambda t:(setattr(c,'location',mix((-2.4,-8.6,2.7),(1.2,-7.8,2.1),ease(t))),aim(c,(0,0,1.0))) and None
def kind():
    stagef(); person(-1.05,0,'#2aa7a0',SKIN[1],1.02,0); person(1.05,0,'#e0314b',SKIN[3],.98,2); pad=pads(solid('pw','#f3a8c8',.35,coat=.5)); 
    c=camera((0,-7,2),(0,0,1.1),48)
    def at(t): x=-.62+1.24*seg(t,.2,.85); pad.location=(x,-.62,1.02+.12*math.sin(pi*seg(t,.2,.85))); pad.rotation_euler=(1.15,0,.12); c.location=mix((-1.4,-7.4,2.3),(.5,-6.4,2.0),ease(t)); aim(c,(0,0,1.1))
    return at
def pads(m,s=1):
    o=plate('pad',outline(.36*s,.25*s,7),-.06*s,.06*s,m,.05*s); f=plate('flap',outline(.36*s,.10*s,7),.055*s,.078*s,solid('fl2','#ffffff',.4,coat=.4),.01); f.parent=o; f.location=(0,-.05*s,0); return o
def calendar():
    stagef(); w=solid('paper','#f6f1ea',.6); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); A=[plate('card',outline(2.35,1.75,9),-.06,.0,w,.03),plate('head',[(-2.2,1.12),(2.2,1.12),(2.2,1.62),(-2.2,1.62)],.0,.03,solid('hd','#a01c5e',.4,coat=.4),.02)]; sq=solid('sq','#e7dfe4',.6); red=solid('rd','#e0314b',.35,coat=.6,emit=.25); M=[]
    for i in range(35):
        x=-1.86+(i%7)*.62; y=.78-(i//7)*.52; A.append(plate('d',[(x-.26,y-.21),(x+.26,y-.21),(x+.26,y+.21),(x-.26,y+.21)],.0,.03,sq,.02))
        if i in(3,4,5,6,31,32,33): b=blob('m',(x,y,.09),(.17,.17,.07),red,sub=4); M.append((b,b.scale.copy())); A.append(b)
    ring=[blob('ri',(-1.8+i*.6,1.72,.03),(.05,.09,.16),solid('ri','#c9c3cc',.25,metal=.8),sub=3) for i in range(7)]
    for o in A+ring: o.parent=e
    e.rotation_euler=(1.16,0,0); e.location=(0,0,1.72); c=camera((0,-8,3),(0,0,1.7),50)
    def at(t):
        for i,(b,s) in enumerate(M): k=seg(t,.18+(i if i<4 else i+3)*.055,.26+(i if i<4 else i+3)*.055); b.scale=tuple(max(.0001,x*k*(1+.35*math.sin(pi*k))) for x in s)
        c.location=mix((-2.6,-8.6,3.4),(.6,-7.2,2.7),ease(t)); aim(c,(0,0,1.65))
    return at
def kit():
    stagef(); wood=solid('pch','#2aa7a0',.55,bump=.25,scale=60); lx=outline(1.35,.85,6); ring('pouch',lx,[(x*.93,y*.90) for x,y in lx],0,.72,wood,.06); plate('base',lx,0,.08,wood,.03); C=['#f3a8c8','#c9b6f2','#ffd9a0','#f3a8c8']
    for i,cc in enumerate(C): o=pads(solid('pc%d'%i,cc,.35,coat=.5),1.15); o.rotation_euler=(1.45,0,.05*(i-1)); o.location=(-.72+i*.46,.05*(i%2),.78)
    cloth=solid('cl','#f2f0ea',.75,bump=.2,scale=50); cl2=solid('cl2','#8f7bea',.75,bump=.2,scale=50); [plate('fold',outline(.62-.02*i,.42,6),.0+i*.13,.11+i*.13,cloth if i%2 else cl2,.05) for i in range(3)]
    for o in [x for x in bpy.data.objects if x.name.startswith('fold')]: o.location=(2.35,-.55,0); o.rotation_euler=(0,0,-.25)
    so=plate('soap',outline(.46,.30,5),.05,.27,solid('so','#bfe3f7',.25,sss=.5,coat=.6),.09); so.location=(-2.25,-.75,0); so.rotation_euler=(0,0,.35); di=plate('dish',outline(.6,.42,4),0,.06,solid('di','#f6f1ea',.3,coat=.6),.03); di.location=(-2.25,-.75,0); di.rotation_euler=(0,0,.35)
    c=camera((0,-7,3),(0,0,.5),50)
    def at(t): c.location=mix((-2.8,-7.6,3.6),(1.4,-6.7,2.8),ease(t)); aim(c,(0,-.1,.55))
    return anchors_(at,pads=(0,0,1.0),cloth=(2.35,-.7,.36),soap=(-2.25,-.85,.27))
def pillow(name,f,h,mat,n=140,m=16,p=2.4):
    """A soft shape: the outline, filled like a cushion on both sides."""
    P=np.array([f(i/n) for i in range(n)]); v=[];F=[]; ks=[math.cos(pi/2*i/m) for i in range(m)]
    for sgn in(1,-1):
        for k in ks: v+=[(x*k,y*k,sgn*h*(1-k**p)**(1/p)) for x,y in P]
    o1=len(ks)*n; v+=[(0,0,h),(0,0,-h)]
    for q in(0,1):
        for i in range(m-1): F+=[(q*o1+i*n+j,q*o1+i*n+(j+1)%n,q*o1+(i+1)*n+(j+1)%n,q*o1+(i+1)*n+j)[::1-2*q] for j in range(n)]
        F+=[(q*o1+(m-1)*n+j,q*o1+(m-1)*n+(j+1)%n,2*o1+q)[::1-2*q] for j in range(n)]
    o=mesh(name,v,F,mat); mod(o,'WELD',merge_threshold=.0005); return o
def warm():
    stagef(); m=solid('hb','#d8455c',.5,bump=.12,scale=40,coat=.25); oc=outline(.95,1.12,5,140); f=lambda q:oc[int(round(q*140))%140]; o=pillow('bottle',f,.30,m); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    nk=sweep('neck',spline([(0,.72,0),(0,1.05,0),(0,1.36,0),(0,1.52,0)]),lambda q:np.interp(q,[0,.42,.55,.8,1],[.20,.25,.20,.18,.25]),m,30,32); cp=solid('cp','#f6f1ea',.3,coat=.6); cap=sweep('cap',spline([(0,1.52,0),(0,1.62,0),(0,1.74,0)]),lambda q:np.interp(q,[0,.15,.85,1],[.13,.16,.16,.11]),cp,20,32,True)
    R=[]
    for y in(-.6,-.36,-.12,.12,.36,.6):
        h=lambda x,y:.30*(1-(max(abs(x)/.95,abs(y)/1.12))**2.4)**(1/2.4); R.append(sweep('rib',spline([(x,y,h(x,y)+.004) for x in(-.6,-.3,0,.3,.6)]),lambda q:.028*(1-abs(2*q-1)**6)**.5+.001,m,40,12))
    for x in[o,nk,cap]+R: x.parent=e
    pc=outline(2.1,1.0,4,140); pil=pillow('pil',lambda q:pc[int(round(q*140))%140],.55,solid('pi','#c9b6f2',.8,bump=.05,scale=30)); pil.rotation_euler=(1.25,0,0); pil.location=(0,1.0,1.05); bc=outline(4.6,2.6,7,140); bed=pillow('bed',lambda q:bc[int(round(q*140))%140],.22,solid('be','#e4d8ea',.85)); bed.location=(0,.3,.05)
    e.rotation_euler=(1.0,0,0); e.location=(0,-.1,1.14); e.scale=(.86,)*3; c=camera((0,-9,3),(0,0,1.1),50); return lambda t:(setattr(c,'location',mix((-2.6,-9.4,3.6),(1.2,-8.2,2.9),ease(t))),aim(c,(0,.1,1.15))) and None
def track(n,f):
    if not hasattr(f,'anchors'): return
    s=bpy.context.scene; r={}
    for i in range(41):
        f(i/40); bpy.context.view_layer.update()
        for k,p in f.anchors.items(): v=wcv(s,s.camera,Vector(p)); r.setdefault(k,[]).append([round(v[0]*1280),round(720-v[1]*720)])
    json.dump(r,open(HERE+'ytrack-'+n+'.json','w'))
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); w,spp=int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None; done=0
    for job in sys.argv[1].split(','):
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w*9//16,spp,BACK); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.cycles.max_bounces=5; f=globals()[n](); T=time.time()
        if test=='track': track(n,f); continue
        fr=[float(x) for x in test.split(',')] if test else [i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/y-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); done+=1
                if done>=30 and not test: sys.exit(3)
        print(n,len(fr),round(time.time()-T),flush=True)
