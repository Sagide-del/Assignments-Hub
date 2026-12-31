"""3D pictures for the genetics lesson: round and wrinkled peas, a pod, a chromosome pair and gametes. All models are Assignment Hub's own."""
import sys; from cycle import *
SQ=os.environ.get('SQ'); OUT=HERE+('gsq/' if SQ else 'gfr/'); R=random.Random; V=Vector
BACK=('#3f6b2a','#070d07'); GOLD='#ffc21a'; VIO='#b06bff'
def lamps(k=1,at=(0,0,0)):
    light((-5,-7,7),900*k,5,'#fff0d6',at); light((7,-4,1),360*k,4,'#cfe8ff',at); light((0,7,4),1000*k,6,'#f3ffd0',at); light((-7,3,-3),300*k,5,'#c8ff7a',at)
def orbit(c,at,r,a0,a1,h0,h1,t): q=ease(t); a=a0+(a1-a0)*q; at=V(at); c.location=at+V((r*math.sin(a),-r*math.cos(a),h0+(h1-h0)*q)); aim(c,at)
class Peas:
    def __init__(s):
        s.m=solid('pea','#a9c93c',.30,sss=.35,bump=.06,scale=16,coat=.45,color2='#98bb30'); s.w=solid('wpea','#b3bd45',.42,sss=.3,bump=.12,scale=11,coat=.2,color2='#98a536'); s.h=solid('hil','#5d6a22',.6); s.M={}
        for i in range(3): s.M['R%d'%i]=s.make(0,i)
        for i in range(4): s.M['r%d'%i]=s.make(1,i)
    def make(s,w,seed):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6,radius=1); o=bpy.context.object; S=V((seed*5.1+3,seed*2.7,seed*9.2))
        for v in o.data.vertices:
            p=v.co.copy()
            if w:
                q=p*1.05+S; q+=V((noise.noise(q*1.3),noise.noise(q*1.3+V((9,0,0))),noise.noise(q*1.3+V((0,9,0)))))*.35
                a=1-abs(noise.noise(q)*2.1); b=1-abs(noise.noise(q*2.1+V((4,4,4)))*2.1); k=.98-.13*max(0,a)**3-.03*max(0,b)**3+.10*noise.noise(p*1.1+S); v.co=V((p.x*1.0,p.y*.93,p.z*.90))*k
            else: v.co=p*(1+.018*noise.noise(p*1.3+S))
            d=(p-V((.18,-.72,.67)).normalized()).length
            if d<.16: v.co*=1-.05*(1-(d/.16)**2)
        o.data.materials.append(s.w if w else s.m); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); me=o.data; bpy.data.objects.remove(o); return me
    def __call__(s,kind,loc,r=1,rot=(0,0,0)):
        o=bpy.data.objects.new('p',s.M[kind]); bpy.context.collection.objects.link(o); o.location=loc; o.scale=(r,)*3; o.rotation_euler=rot; return o
# ---------- an open pod
def podshell(L=5.4,W=1.05,D=.92):
    n,m=90,34; out=solid('podo','#6fa22c',.42,sss=.25,bump=.12,scale=7,coat=.3,color2='#5d9124'); inn=solid('podi','#b6d56a',.45,sss=.4,bump=.08,scale=9,coat=.2,color2='#a5c858')
    f=lambda q:(max(0,1-abs(2*q-1)**3.2))**.62; ax=lambda q:V(((q-.5)*2*L,0,-.55*(1-(2*q-1)**2)+.35)); O=np.zeros((n,m,3)); I=np.zeros((n,m,3))
    for i in range(n):
        q=i/(n-1); a=ax(q); k=f(q)
        for j in range(m):
            w=pi*(j/(m-1)); c=math.cos(w); s_=math.sin(w); wav=1+.02*math.sin(q*40)*s_; O[i,j]=(a.x,a.y-D*k*s_*0+W*k*c*wav,a.z-D*k*s_*wav); I[i,j]=(a.x,a.y+W*.92*k*c,a.z-D*.90*k*s_+.0)
    grid('po',O,out); grid('pi',I,inn)
    for e in(0,m-1): sweep('rim',lambda q,e=e:(O[min(n-1,int(q*(n-1)))][e]+I[min(n-1,int(q*(n-1)))][e])/2,lambda q:.055*max(.15,f(q)),out,88,10)
    st=ax(0); sweep('stem',spline([(st.x+.05,0,st.z),(st.x-.5,0,st.z+.12),(st.x-1.2,.1,st.z+.55),(st.x-1.9,.3,st.z+1.3)]),lambda q:.13-.04*q,out,40,14,True); tp=ax(1); sweep('tip',spline([(tp.x-.05,0,tp.z),(tp.x+.25,0,tp.z+.1),(tp.x+.45,0,tp.z+.32)]),lambda q:.07*(1-q)+.012,out,24,10,True)
    lf=solid('cal','#7fb238',.45,sss=.3,coat=.2)
    for i in range(5):
        a=i*2*pi/5+.3; P=[]
        for q in np.linspace(0,1,14):
            for u in np.linspace(-1,1,7): wd=.26*math.sin(pi*min(1,q*.9+.1))**.8; x=st.x-.12+q*1.0; r=.22+.55*q**1.4*.9; P.append((x,r*math.cos(a)-u*wd*math.sin(a),st.z+r*math.sin(a)+u*wd*math.cos(a)))
        o=grid('cal',np.array(P).reshape(14,7,3),lf); mod(o,'SOLIDIFY',thickness=.03)
    return ax
KIND=['R0','R1','r0','R2','R0','R1','r1','R2','R1']
def pod():
    lamps(1.5); ax=podshell(); P=Peas(); X=[]; g=R(4); Q=np.linspace(.13,.87,9)
    for i,q in enumerate(Q): r=.60*(1-abs(2*q-1)**3*.45); a=ax(q); X.append((P(KIND[i],(a.x,-.02,a.z-.10),r,(g.uniform(-.4,.4),g.uniform(-.5,.5),g.uniform(0,6))),a,r))
    c=camera((0,-9,6),(0,0,0),50,f=5)
    def at(t):
        q=ease(t); c.location=mix((-4.6,-9.4,6.1),(.4,-12.0,8.6),q); T=mix((-2.4,0,-.1),(-.3,0,.1),q); aim(c,T); c.data.dof.focus_distance=(c.location-V(T)).length-.6
    return anchors_(at,w1=(ax(Q[2]).x,-.2,ax(Q[2]).z+.4),w2=(ax(Q[6]).x,-.2,ax(Q[6]).z+.4))
def duo():
    lamps(1.1); P=Peas(); x=1.55 if not SQ else 1.25; a=P('R0',(-x,0,0),1.05); b=P('r0',(x,0,0),1.12); c=camera((0,-8,1),(0,0,0),50)
    def at(t): a.rotation_euler=(.1,.1,-.5+t*1.3); b.rotation_euler=(.25,.1,.2+t*1.9); k=seg(t,.0,.10); a.scale=(1.05*k+.001,)*3; k=seg(t,.12,.24); b.scale=(1.12*k+.001,)*3; orbit(c,(0,0,0),8.6-.7*ease(t),-.08,.08,1.3,.7,t)
    return anchors_(at,a=(-x,-.9,-.3),b=(x,-.9,-.3))
# ---------- chromosomes: one gene, two alleles
class Chrom:
    def __init__(s,col,col2,band,bend=1,L=3.4,r=.30):
        f=spline([(0,0,-L/2),(.16*bend,0,-L*.25),(-.05*bend,0,0),(.13*bend,0,L*.25),(.02*bend,0,L/2)]); s.e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(s.e)
        rad=lambda q:r*(max(0,1-abs(2*q-1)**14))**.5*(1-.42*math.exp(-((q-.40)/.045)**2))*(1+.035*math.sin(q*70))
        m=solid('ch',col,.38,sss=.35,bump=.25,scale=10,coat=.4,color2=col2); s.mb=solid('gb',band,.28,coat=.7,emit=.9); s.p=next(n for n in s.mb.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        o=sweep('ch',f,rad,m,150,36); b=sweep('gb',lambda q:f(.69+.10*q),lambda q:rad(.69+.10*q)*1.0+.035*math.sin(pi*q)**.4,s.mb,24,36); s.g=V(f(.74))
        for x in(o,b): x.parent=s.e
    def __call__(s,loc,rot=(0,0,0),k=1,glow=.9): s.e.location=loc; s.e.rotation_euler=rot; s.e.scale=(max(k,.0001),)*3; s.p.inputs['Emission Strength'].default_value=glow; from mathutils import Euler; return V(loc)+Euler(rot).to_matrix()@(s.g*k)
def pair():
    lamps(1.1); A=Chrom('#3aa5c9','#2b8fb5',GOLD,1); B=Chrom('#e0766a','#cc6056',VIO,-1); c=camera((0,-8,0),(0,0,0),50); g=R(8); D=[(blob('d',(0,0,0),g.uniform(.03,.09),film('d%d'%i,'#d9f0b0','#ffffff',clear=.85,glow=.2),sub=3),V((g.uniform(-6,6),g.uniform(1,6),g.uniform(-3.5,3.5))),g.uniform(0,6)) for i in range(26)]
    def at(t):
        s=.10*math.sin(t*5); u=seg(t,.18,.34); a=A((-.72,0,.05*math.sin(t*6)),(0,.06,-.5+t*1.0),1,.15+1.0*u); b=B((.72,0,.05*math.sin(t*6+1)),(0,-.06,.5-t*1.0),1,.15+1.0*u)
        for o,p,h in D: o.location=p+V((0,0,.25*math.sin(h+t*4)))
        orbit(c,(0,0,.0),11.6-.8*ease(t),-.14,.12,.4,.2,t)
    return anchors_(at,a=(-.66,-.30,.83),b=(.66,-.30,.83))
# ---------- one cell, two gametes
def seg_():
    lamps(1.1); mb=bpy.data.metaballs.new('mb'); mo=bpy.data.objects.new('mb',mb); bpy.context.collection.objects.link(mo); mb.resolution=.09; mb.render_resolution=.07; mb.threshold=.35; E=[mb.elements.new() for _ in(0,1)]; mb.materials.append(film('cell','#b9e07a','#f4ffd8',clear=.88,glow=.20,rough=.12,bump=.05,scale=3,edge=.30))
    for e in E: e.radius=2.15
    A=Chrom('#3aa5c9','#2b8fb5',GOLD,1,1.9,.19); B=Chrom('#e0766a','#cc6056',VIO,-1,1.9,.19); c=camera((0,-10,0),(0,0,0),50); W=2.05 if not SQ else 1.75
    def at(t):
        d=seg(t,.24,.62); x=.02+W*d
        for e,k in zip(E,(-1,1)): e.co=(k*x,0,0); e.radius=1.95+.10*math.sin(t*9+k)-.15*d
        A((-.36*(1-d)-x*d,-.05,.06*math.sin(t*7)),(.0,.10*math.sin(t*4),.3+t),1,1.0); B((.36*(1-d)+x*d,-.05,.06*math.sin(t*7+1)),(0,-.10*math.sin(t*4),-.3-t),1,1.0); orbit(c,(0,0,0),(10.4 if not SQ else 10.4)-.8*ease(t),-.10,.10,.9,.4,t)
    return anchors_(at,a=(-W-.02,-.4,0),b=(W+.02,-.4,0))
def first():
    """Round crossed with wrinkled: every pea in the F1 is round."""
    lamps(1.2); P=Peas(); a=P('R0',(-2.1,0,1.35),1); b=P('r0',(2.1,0,1.35),1); F=[(P('R%d'%(i%3),(0,0,0),.72),(-3.3+2.2*i,0,-1.55),i) for i in range(4)]; c=camera((0,-13,0),(0,0,0),50)
    def at(t):
        a.rotation_euler=(.1,.1,-.4+t*1.2); b.rotation_euler=(.2,.1,.3+t*1.6); k=seg(t,0,.06); a.scale=(1.02*k+.001,)*3; k=seg(t,.10,.16); b.scale=(1.08*k+.001,)*3
        for o,p,i in F: k=seg(t,.44+.05*i,.56+.05*i); o.location=V((0,0,.5)).lerp(V(p),k); o.scale=(max(.0001,.74*k),)*3; o.hide_render=k<.01; o.rotation_euler=(.1,i,t*1.5+i)
        orbit(c,(0,0,-.1),13.4-.6*ease(t),-.05,.05,1.0,.6,t)
    return anchors_(at,a=(-2.1,-.9,.9),b=(2.1,-.9,.9),**{f'f{i}':(p[0],-.7,p[2]-.3) for _,p,i in F})
def heap():
    """Hundreds of peas; one in four is wrinkled."""
    lamps(1.7); P=Peas(); g=R(12); K=(['R']*3+['r'])*75; g.shuffle(K); i=0
    for y in range(-8,11):
        for x in range(-11,12):
            if i>=len(K)*2: break
            k=K[i%len(K)]; i+=1; r=.50*g.uniform(.94,1.05); P(k+str(g.randrange(3)),(x*.98+(y%2)*.49+g.uniform(-.06,.06),y*.86+g.uniform(-.05,.05),g.uniform(-.10,.12)),r,(g.uniform(0,6),g.uniform(0,6),g.uniform(0,6)))
    bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.45)); bpy.context.object.data.materials.append(solid('gr','#33421a',.8))
    c=camera((0,-8,7),(0,0,0),50,f=3.5)
    def at(t): q=ease(t); T=mix((-1.4,-.6,0),(1.0,.6,0),q); c.location=mix((-2.4,-5.6,5.0),(1.6,-4.9,6.4),q); aim(c,T); c.data.dof.focus_distance=(c.location-V(T)).length-.4
    return at
def sprite():
    """Peas on a clear background, for the Punnett square and the charts."""
    bpy.context.scene.render.film_transparent=True; lamps(.95); P=Peas(); o=[P('R0',(0,0,0),1,(.1,.1,-.2)),P('r0',(0,0,0),1.06,(.25,.1,.5)),P('R1',(0,0,0),1,(.3,.2,.6)),P('r1',(0,0,0),1.06,(.1,.3,1.8))]; c=camera((0,-7.4,1.2),(0,0,0),100)
    def at(t):
        k=min(3,int(t*4))
        for i,x in enumerate(o): x.hide_render=i!=k
    return at
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); w,spp=int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None; done=0
    for job in sys.argv[1].split(','):
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w if SQ or n=='sprite' else w*9//16,spp,BACK); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.cycles.max_bounces=5; f=globals()[{'seg':'seg_'}.get(n,n)](); T=time.time()
        if SQ: s.camera.data.lens*=float(SQ)
        if test=='track':
            r={}
            for i in range(41):
                f(i/40); bpy.context.view_layer.update()
                for a,p in getattr(f,'anchors',{}).items(): v=wcv(s,s.camera,Vector(p)); W,H=(1080,1080) if SQ else (1280,720); r.setdefault(a,[]).append([round(v[0]*W,1),round(H-v[1]*H,1)])
            json.dump(r,open(HERE+('v' if SQ else 'g')+'track-'+n+'.json','w')); continue
        fr=[float(x) for x in test.split(',')] if test else [i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/{"gq" if SQ else "g"}-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); done+=1
                if done>=60 and not test: sys.exit(3)
        print(n,len(fr),round(time.time()-T,1),flush=True)
