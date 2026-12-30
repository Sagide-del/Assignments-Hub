"""3D pictures for part 2 of the menstrual cycle lesson: the pituitary, the follicle and the corpus luteum."""
import sys; from cycle import *; import cycle
SQ=os.environ.get('SQ'); OUT=HERE+('hsq/' if SQ else 'hfr/'); R=random.Random
HC={'fsh':'#0092c8','lh':'#e8127c','oes':'#f57c00','pro':'#6a3df0','hcg':'#6fae00'}
def bead(n): return solid('h'+n,HC[n],.28,coat=.8,emit=.22)
PATHS=[]; BEADS=os.environ.get('BEADS')
def tracks(n,f):
    s=bpy.context.scene; W,H=(1080,1080) if SQ else (1280,720); r={}
    for i in range(41):
        f(i/40); bpy.context.view_layer.update()
        px=lambda p:(lambda v:[round(v[0]*W,1),round(H-v[1]*H,1)])(wcv(s,s.camera,Vector(p)))
        for k,p in getattr(f,'anchors',{}).items(): r.setdefault(k,[]).append(px(p))
        for k,p in PATHS: r.setdefault('~'+k,[]).append([px(p(q/8)) for q in range(9)])
    json.dump(r,open(HERE+('q' if SQ else 'h')+'track-'+n+'.json','w'))
class Flow:
    """Hormone beads that travel along a path, one after another."""
    def __init__(s,n,path,k=16,r=.055,wide=.12,seed=1,t0=0,t1=1,life=.45):
        s.B=[]; s.p=spline(path); s.life=life; PATHS.append((n+str(sum(p[0][:-1]==n for p in PATHS)),s.p))
        if not BEADS: return          # the film draws the beads itself, at the full frame rate
        g=R(seed); m=bead(n); s.p=spline(path); s.life=life; s.B=[(blob('b',(0,0,0),r*g.uniform(.8,1.2),m,sub=3),Vector((g.gauss(0,1),g.gauss(0,.5),g.gauss(0,1)))*wide*.6,t0+(t1-t0-life)*(i+g.random()*.6)/k) for i in range(k)]
        for b in s.B: b[0]['r']=b[0].scale.x
    def __call__(s,t):
        for o,d,a in s.B:
            q=(t-a)/s.life; k=cl(q/.12)*cl((1-q)/.12) if 0<q<1 else 0; o.scale=(max(.0001,o['r']*k),)*3; o.location=Vector(s.p(cl(q)))+d*(.35+.65*math.sin(pi*cl(q)))
# ---------- the brain, cut down the middle. Shapes: Z-Anatomy / BodyParts3D, CC BY-SA 4.0
def loadbrain():
    K=24.; import re
    with bpy.data.libraries.load(HERE+'brain.blend') as (s,t): t.objects=[n for n in s.objects if (n.endswith('.l') or n in('Corpus callosum','Hypothalamus','Adenohypophysis','Neurohypophysis','Septum pellucidum') or 'vermis' in n or n in('Culmen','Declive','Central lobule','Lingula of cerebellum')) and not re.search('ventricle|Lat_Fis|geniculate|pallidus|Putamen|Amyg|Nucleus|nuclei|fossa|plane|Optic tract',n)]
    cor=solid('cor','#d99a92',.45,sss=.4,bump=.25,scale=9,coat=.3,color2='#e8b3a6'); wh=solid('wh','#f0dccb',.5,sss=.4); ce=solid('ce','#c98579',.5,sss=.3,bump=.5,scale=14); st=solid('st','#e6c0a8',.45,sss=.4,coat=.2); pit=solid('pit','#ffd23f',.3,coat=.6,sss=.3,emit=.7); pp=next(n for n in pit.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for o in t.objects:
        bpy.context.collection.objects.link(o); n=o.name; me=o.data
        for v in me.vertices:
            if n=='Hypothalamus' and v.co.z<1.55: v.co.z=1.61
            v.co=Vector((v.co.x*K,(v.co.y-.012)*K,(v.co.z-1.62)*K))
        me.materials.clear(); hy=n.endswith('hypophysis'); me.materials.append(pit if hy else wh if n in('Corpus callosum','Septum pellucidum') else ce if re.search('lobul|vermis|Culmen|Declive|Tonsil|Floccul|flocculus|Lingula of',n) and 'parietal' not in n else st if re.search('Pons|Medulla|Midbrain|Thalam|Hypothal|colliculus|peduncle|body|chiasm|Olive|Pyramid|Habenula',n) else cor); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    blob('plug',(.72,-1.35,.62),(.60,.82,.80),cor,wob=.22,freq=3.2,sub=6); blob('plug2',(.36,.72,-.93),(.30,.34,.34),wh,sub=4)
    return pp,Vector((0,(-.0165-.012)*K,(1.6015-1.62)*K))
def blights():
    light((-9,-5,6),1100,6,'#ffe6d6'); light((-7,6,1),420,5,'#c9b6ff'); light((3,-7,3),700,5,'#ff9fc8'); light((0,3,9),500,5,'#ffd9c4')
def brain():
    blights(); pp,P=loadbrain(); c=camera((-12,0,1),(0,0,0),50); f=[Flow('fsh',[P,P+Vector((-.5,-.1,-.7)),P+Vector((-.8,.1,-1.9))],12,.07,.16,2,.45,1.1,.4),Flow('lh',[P,P+Vector((-.5,-.3,-.7)),P+Vector((-.8,-.6,-1.9))],12,.07,.16,3,.6,1.2,.4)]
    def at(t):
        q=ease(t); c.location=mix((-13.5,2.4,1.6),(-7.4,-1.5,.0),q); aim(c,mix((0,.3,-.1),(0,P.y+.35,P.z+.05),q)); pp.inputs['Emission Strength'].default_value=.55+.35*math.sin(t*14)
        for x in f: x(t)
    return anchors_(at,pit=tuple(P),fsh=tuple(P+Vector((-.7,.1,-1.0))),lh=tuple(P+Vector((-.7,-.6,-1.0))))
def surge():
    blights(); pp,P=loadbrain(); c=camera((-7,0,1),(0,0,0),50); f=Flow('lh',[P,P+Vector((-.6,-.15,-.6)),P+Vector((-1.1,.0,-2.2))],70,.075,.34,5,.12,1.15,.34); g=Flow('fsh',[P,P+Vector((-.6,.2,-.6)),P+Vector((-1.0,.5,-2.2))],14,.06,.2,6,.15,1.1,.4)
    def at(t): q=ease(t); f(t); g(t); pp.inputs['Emission Strength'].default_value=.5+1.6*seg(t,.05,.3); c.location=mix((-7.4,-1.5,.0),(-6.3,-.9,-.5),q); aim(c,mix((0,P.y+.35,P.z+.05),(0,P.y+.1,P.z-.45),q))
    return anchors_(at,pit=tuple(P))
# ---------- a slice of the ovary
ER,EZ=2.3,1.62
class Slice:
    def __init__(s):
        light((-5,-8,6),700,5,'#ffe6d6'); light((6,-6,1),380,4,'#ffc4dd'); light((0,6,5),700,5,'#ff9fc8'); light((-6,2,-3),220,4,'#9fb8ff')
        sk=solid('osk','#ecc7ad',.42,sss=.45,bump=.35,scale=3,coat=.35); stm=solid('stm','#dc9a8c',.5,sss=.35,bump=.45,scale=9,coat=.2,color2='#c97e76'); rim=solid('rim','#f3d8c0',.4,sss=.4,coat=.4)
        a=np.linspace(0,2*pi,121); w=lambda x:1+.035*math.sin(3*x+.5)+.02*math.sin(5*x); s.w=w; bz=np.linspace(0,1,26)
        grid('oback',np.array([[(ER*w(x)*math.cos(pi/2*b),1.25*math.sin(pi/2*b),EZ*w(x)*0+EZ*w(x)*math.sin(x)*math.cos(pi/2*b)) if 0 else (ER*w(x)*math.cos(x)*math.cos(pi/2*b),1.25*math.sin(pi/2*b),EZ*w(x)*math.sin(x)*math.cos(pi/2*b)) for x in a] for b in bz]),sk)
        g=R(4); grid('oface',np.array([[(ER*w(x)*q*math.cos(x),-.05*(1-q**6)+.018*noise.noise(Vector((q*math.cos(x)*6,q*math.sin(x)*6,1))),EZ*w(x)*q*math.sin(x)) for x in a] for q in np.linspace(0,1,40)]),stm)
        ed=spline([(ER*w(x)*math.cos(x),-.01,EZ*w(x)*math.sin(x)) for x in np.linspace(0,2*pi,61)]); sweep('orim',lambda q:ed(q%1.0000001),lambda q:.06,rim,140,12)
        # young follicles that rest near the edge
        fo=solid('fo0','#f2ab8c',.4,sss=.4,coat=.4); eg=solid('eg0','#ffc93c',.35,sss=.3,emit=.25)
        for i in range(17):
            x=2.0+i*.27+g.uniform(-.05,.05); q=.84+g.uniform(-.05,.03); r=g.uniform(.06,.11); p=(ER*w(x)*q*math.cos(x),-.07,EZ*w(x)*q*math.sin(x))
            if (Vector(p)-Vector((.75,0,.35))).length<1.15: continue
            blob('yf',p,(r,r*.6,r),fo,sub=3); blob('ye',(p[0],p[1]-r*.45,p[2]),r*.45,eg,sub=3)
        ves=solid('ves','#c2404a',.4,coat=.4)
        for k in range(5): sweep('ov',spline([(-2.25,-.05,-.25+.12*k),(-1.5,-.08,-.5+.22*k),(-.75-.1*k,-.07,-.75+.36*k)]),lambda q:.035*(1-.7*q),ves,30,10)
F0=Vector((.72,-.05,.38))
class Fol:
    """The follicle: a wall of cells, the fluid inside, and the egg on its small hill of cells."""
    def __init__(s):
        s.m=[solid('fw','#ef9d84',.4,sss=.3,bump=.5,scale=26,coat=.35),solid('fi','#d9705e',.45,sss=.4,bump=.6,scale=30),film('fl','#ffd9a0','#fff0d2',clear=.55,glow=.18,edge=.5),solid('fe','#ffc93c',.3,sss=.3,coat=.6,emit=.7),solid('fc','#f7b7a6',.45,sss=.5)]
        s.o=[blob('fw',(0,0,0),1,s.m[0],wob=.03,freq=2,sub=5),blob('fi',(0,0,0),1,s.m[1],wob=.03,freq=2,sub=5),blob('fl',(0,0,0),1,s.m[2],sub=5),blob('fe',(0,0,0),1,s.m[3],sub=4)]; s.c=[blob('fc',(0,0,0),1,s.m[4],sub=2) for _ in range(46)]
    def __call__(s,r,egg=1):
        a=cl((r-.18)/.35); P=F0; W,I,L,E=s.o; W.location=P; W.scale=(r,r*.34,r); I.location=P+Vector((0,-r*.10,0)); k=.80; I.scale=(r*k,r*.30,r*k); L.location=P+Vector((0,-r*.14,0)); L.scale=(r*.76,r*.31,r*.76)
        e=P+Vector((-r*.40*a,-r*.36,-r*.38*a)); er=.075+.075*a; E.location=e; E.scale=(max(.0001,er*egg),)*3; s.egg=e
        for i,c in enumerate(s.c): z=1-2*(i+.5)/46; g=i*2.39996; q=(1-z*z)**.5; d=Vector((q*math.cos(g),q*math.sin(g)*.7+.25,z)); c.location=e+d*er*1.45; c.scale=(max(.0001,er*.30*egg),)*3
VIN=[(-3.4,-.7,-.8),(-1.7,-.75,-.3),(-.2,-.55,.15)]; VOUT=[(1.2,-.5,.6),(2.2,-.8,1.0),(3.6,-1.1,1.5)]
def follicle():
    Slice(); f=Fol(); a=Flow('fsh',VIN,40,.06,.20,2,0,1.05,.30); b=Flow('oes',VOUT,40,.06,.18,3,.32,1.2,.30); c=camera((0,-9,0),(0,0,0),50)
    def at(t): f(.16+.66*seg(t,.02,.92)); a(t); b(t); c.location=mix((-.9,-8.6,.7),(.6,-6.9,.6),ease(t)); aim(c,mix((-.1,0,0),(.35,0,.12),ease(t)))
    return anchors_(at,fol=(F0.x+.35,-.3,F0.z-.45),egg=(F0.x-.30,-.4,F0.z-.28),fsh=(-1.7,-.75,-.3),oes=(2.2,-.8,1.0))
class Lut:
    def __init__(s): 
        s.m=solid('cl','#ffae00',.4,sss=.25,bump=.35,scale=7,coat=.4,color2='#ffc93a',emit=.14); s.d=solid('cd','#d1642e',.5,bump=.6,scale=14); s.w=solid('cw','#efe0d2',.55,bump=.6,scale=8,sss=.3); g=R(9); s.B=[]
        for i in range(30): a=i*2*pi/30+g.uniform(-.06,.06); q=.74+.10*(i%2); s.B.append((blob('cb',(0,0,0),1,s.m,wob=.22,freq=1.6,seed=i,sub=4),a,q,g.uniform(.9,1.15)))
        for i in range(16): a=i*2*pi/16+.1; s.B.append((blob('cb',(0,0,0),1,s.m,wob=.22,freq=1.6,seed=40+i,sub=4),a,.45,1.0))
        s.c=blob('cc',(0,0,0),1,s.d,wob=.25,freq=2,sub=4); s.W=blob('cw',(0,0,0),1,s.w,wob=.18,freq=2,sub=5)
    def __call__(s,r,pale=0):
        for o,a,q,k in s.B: o.location=F0+Vector((math.cos(a)*q*r,-.05-r*.12,math.sin(a)*q*r)); z=r*.22*k*(1-pale)+.0001; o.scale=(z,z*.9,z)
        s.c.location=F0+Vector((0,-.05,0)); s.c.scale=tuple(max(.0001,x*(1-pale)) for x in(r*.42,r*.22,r*.40)); s.W.location=F0; s.W.scale=(r*.62*pale+.0001,r*.20*pale+.0001,r*.55*pale+.0001)
PO=[(1.2,-.5,.4),(2.1,-.8,.2),(3.6,-1.1,-.3)]
def luteum():
    Slice(); f=Fol(); L=Lut(); a=Flow('lh',VIN,34,.06,.2,2,0,.6,.28); p=Flow('pro',PO,64,.062,.24,3,.38,1.2,.28); e=Flow('oes',VOUT,10,.055,.16,4,.45,1.2,.28); c=camera((0,-9,0),(0,0,0),50)
    def at(t): k=seg(t,.05,.42); f(max(.02,.52*(1-k)),0); L(.20+.58*k if t>.05 else .001); a(t); p(t); e(t); c.location=mix((-.6,-8.0,.6),(.8,-6.7,.5),ease(t)); aim(c,mix((.1,0,.05),(.45,0,.12),ease(t)))
    return anchors_(at,cl=(F0.x-.2,-.35,F0.z+.2),pro=(2.1,-.8,.2),oes=(2.2,-.8,1.0))
def fade():
    Slice(); L=Lut(); p=Flow('pro',PO,20,.06,.24,3,-.35,.75,.28); e=Flow('oes',VOUT,6,.055,.16,4,-.3,.6,.28); c=camera((0,-9,0),(0,0,0),50)
    def at(t): k=seg(t,.12,.95); L(.78-.30*k,k); p(t); e(t); c.location=mix((.8,-6.9,.5),(.3,-7.8,.5),ease(t)); aim(c,(.4,0,.1))
    return anchors_(at,cl=(F0.x-.1,-.3,F0.z+.05))
def rescue():
    Slice(); L=Lut(); a=Flow('hcg',VIN,44,.065,.22,2,-.2,1.1,.30); p=Flow('pro',PO,64,.062,.24,3,-.2,1.2,.28); c=camera((0,-9,0),(0,0,0),50)
    def at(t): L(.78+.05*math.sin(t*9)); a(t); p(t); c.location=mix((-.3,-7.6,.6),(.6,-6.7,.5),ease(t)); aim(c,(.3,0,.1))
    return anchors_(at,cl=(F0.x-.1,-.35,F0.z+.1),hcg=(-1.7,-.75,-.3),pro=(2.1,-.8,.2))
def vessel():
    """All four hormones carried in the blood."""
    light((-5,-7,6),800,5,'#ffe6d6'); light((6,-6,2),400,4,'#ffc4dd'); light((0,6,4),900,5,'#ff7fa0'); P=spline([(-7,1.5,-1.2),(-3,0,.1),(0,-.3,.25),(3,0,-.15),(7,1.5,.9)]); sweep('tub',P,lambda q:1.45,film('tub','#d4485a','#ffb3b0',clear=.72,glow=.18,rough=.55,bump=.12,scale=2,edge=.4),90,48)
    cell=solid('rc','#c8202c',.38,sss=.4,coat=.4); g=R(3); X=[]; prof=[(0,.05),(.35,.07),(.62,.155),(.85,.15),(1,.0)]; a=np.linspace(0,2*pi,25); pr=spline(prof); T=np.array([pr(q) for q in np.linspace(0,1,14)]); V=np.concatenate([T,T[::-1]*[1,-1]]); G=np.stack([V[:,0][:,None]*np.cos(a),V[:,0][:,None]*np.sin(a),np.repeat(V[:,1][:,None],25,1)],2)
    for i in range(62): o=grid('rc',G,cell); z=g.uniform(.23,.29); o.scale=(z,)*3; w=g.uniform(0,2*pi); r=1.12*g.random()**.5; X.append((o,g.random(),Vector((0,r*math.cos(w),r*math.sin(w))),g.uniform(0,6),g.uniform(.85,1.1)))
    for i in range(56): n=('fsh','lh','oes','pro')[i%4]; o=blob('hb',(0,0,0),.115,bpy.data.materials.get('h'+n) or bead(n),sub=4); w=g.uniform(0,2*pi); r=1.0*g.random()**.5; X.append((o,(i+g.random())/56,Vector((0,r*math.cos(w)-.15,r*math.sin(w))),0,1.0))
    c=camera((0,-7,0),(0,0,0),50)
    def at(t):
        for o,q,d,ph,sp in X:
            u=(q+t*.34*sp)%1; o.location=Vector(P(u))+d
            if ph: o.rotation_euler=(ph+t*2.2,ph*2+t*1.6,ph)
        c.location=mix((-1.6,-6.6,.9),(1.4,-5.9,.4),ease(t)); aim(c,mix((-.3,0,.05),(.3,0,.1),ease(t)))
    return at
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); w,spp=int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None; done=0
    for job in sys.argv[1].split(','):
        n,k=(job.split(':')+['0'])[:2]; k=int(k); PATHS.clear(); reset(w,w if SQ else w*9//16,spp,BACK); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.cycles.max_bounces=5; f=(globals().get(n) or getattr(cycle,n))(); T=time.time()
        if SQ: s.camera.data.lens*=float(SQ)
        if test=='track': tracks(n,f); continue
        fr=[float(x) for x in test.split(',')] if test else [i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/h-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); done+=1
                if done>=30 and not test: sys.exit(3)
        print(n,len(fr),round(time.time()-T),flush=True)
