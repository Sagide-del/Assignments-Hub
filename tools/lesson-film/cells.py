from kit import *
PLANT=(3.1,2.05)
def chloroplast(shell,disc,loc,rot,k=1):
    e=blob('chloroplast',loc,(.46*k,.25*k,.2*k),shell,rot=rot,sub=4); bpy.ops.mesh.primitive_cylinder_add(radius=.5,depth=1,vertices=28); d0=bpy.context.object; d0.data.materials.append(disc); mod(d0,'BEVEL',width=.12,segments=2); d0.name='chloro-disc'
    for gx,gy,h in[(-.55,.1,3),(-.18,-.3,4),(-.12,.38,3),(.25,.05,4),(.6,-.05,3)]:
        for q in range(h):
            c=copy(d0,(gx,gy,(q-h/2+.5)*.36),(.27,.42,.28)); c.parent=e
    bpy.data.objects.remove(d0); return e
def plant(seed=1):
    rng=random.Random(seed); a,b=PLANT; O=outline(a,b,5,wob=.035); I=outline(a-.24,b-.24,5,wob=.035); M=outline(a-.27,b-.27,5,wob=.035); M2=outline(a-.35,b-.35,5,wob=.035)
    wall=solid('wall','#5f9a2c',.55,sss=.25,bump=.55,scale=5,color2='#86bf45'); ring('wall',O,I,-1.0,.62,wall,.06); plate('wall-floor',I,-1.0,-.86,wall)
    ring('membrane',M,M2,-.86,.74,solid('membrane','#f08a24',.3,sss=.3,coat=.6,emit=.12),.035)
    plate('cytoplasm',M2,-.86,.22,film('cyto','#dcea9a','#eef7bd',clear=.42,glow=.12,rough=.25,bump=.25,scale=4),.05)
    g=blob('cytoplasm-dot',(0,0,-9),.03,solid('dot','#e9d27a',.4,sss=.4),sub=2)
    for _ in range(330):
        x,y=rng.uniform(-a+.5,a-.5),rng.uniform(-b+.5,b-.5); copy(g,(x,y,rng.uniform(.17,.27)),rng.uniform(.018,.045))
    v=blob('vacuole',(.72,.03,.12),(1.45,1.0,.62),film('vac','#4fb4ee','#c9f0ff',clear=.5,glow=.22,rough=.04,bump=.1,scale=1.6,edge=.3),wob=.22,freq=1.1,seed=4)
    blob('vacuole-core',(.72,.03,.05),(1.25,.84,.46),film('vac2','#1f7fc4','#5cc3f2',clear=.45,glow=.18),wob=.2,freq=1.1,seed=4)
    nucleus((-1.62,.12,.22),.66)
    sh=film('chl','#4fae2e','#b9ec6c',clear=.6,glow=.12,rough=.1,edge=.4); di=solid('disc','#1f7a1c',.4,sss=.2,coat=.4,color2='#3fa52b',scale=3)
    for x,y,r in[(-1.9,1.28,.12),(-.85,1.33,-.08),(.25,1.36,.06),(1.42,1.3,-.14),(2.42,.72,1.35),(2.46,-.42,1.7),(1.75,-1.26,.2),(.6,-1.33,-.05),(-.55,-1.34,.08),(-1.75,-1.2,-.2)]: chloroplast(sh,di,(x,y,.36),(rng.uniform(-.15,.15),rng.uniform(-.1,.1),r))
def nucleus(loc,r):
    blob('nucleus',loc,r,film('nuc','#8b3fc0','#e0a8ff',clear=.42,glow=.2,rough=.15,bump=.5,scale=5,edge=.35),wob=.05,sub=5)
    blob('nucleus-in',loc,r*.9,film('nuc2','#4a1580','#7a3cb8',clear=.5,glow=.1,bump=.8,scale=5),sub=5)
    blob('nucleus-core',(loc[0]+r*.12,loc[1]-r*.1,loc[2]+r*.35),r*.38,solid('ncore','#2c0850',.45,sss=.2,bump=.5,scale=4,emit=.03),wob=.08)
def animal(seed=3,loc=(0,0,0),dots=420):
    rng=random.Random(seed); pts=[]
    for i in range(120):
        t=2*math.pi*i/120; c,s=math.cos(t),math.sin(t); k=1+.17*noise.noise(Vector((c*1.3,s*1.3,seed))); pts.append((2.5*k*c,2.1*k*s))
    body=blob('cytoplasm',(0,0,-.15),(2.42,2.03,.85),film('acyt','#f2a27c','#ffe0cc',clear=.38,glow=.12,rough=.3,bump=.35,scale=3),wob=0,sub=6)
    for v in body.data.vertices:
        t=math.atan2(v.co.y,v.co.x); k=1+.17*noise.noise(Vector((math.cos(t)*1.3,math.sin(t)*1.3,seed))); v.co.x*=k; v.co.y*=k; v.co.z=min(v.co.z,.42)
    s1=[(x*1.0,y*1.0) for x,y in pts]; s2=[(x*.955,y*.955) for x,y in pts]
    ring('membrane',s1,s2,-.62,.36,solid('amem','#ef7d2a',.28,sss=.4,coat=.6,emit=.12),.09)
    g=blob('cytoplasm-dot',(0,0,-9),.03,solid('adot','#ffd9a8',.4,sss=.4),sub=2)
    for _ in range(dots):
        t,q=rng.uniform(0,6.283),rng.uniform(.1,.88)**.5; copy(g,(2.4*q*math.cos(t)*.93,2.0*q*math.sin(t)*.93,rng.uniform(.17,.25)),rng.uniform(.016,.042))
    nucleus((.05,.08,.18),.82)
    vm=film('avac','#58b8ea','#d5f4ff',clear=.55,glow=.2,rough=.05)
    for x,y,r in[(-1.35,.75,.2),(1.35,-.85,.24),(1.2,1.0,.16)]: blob('vacuole',(x,y,.2),r,vm,sub=4)
