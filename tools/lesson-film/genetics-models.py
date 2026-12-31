"""3D pictures for the Grade 12 genetics series. Every model is made here from curves and simple shapes; all are simplified teaching models."""
import sys; from gene import *; import gene; from mathutils import Matrix,Euler
OUT=HERE+('g2sq/' if SQ else 'g2fr/')
TEAL,TE2,CORAL,CO2='#3aa5c9','#2b8fb5','#e0766a','#cc6056'
BC={'A':'#b9d421','T':'#ff9a2e','C':'#53c7f5','G':'#ff6fa8','U':'#ffe14a'}; PAIR=dict(A='T',T='A',C='G',G='C')
BG=dict(cobs=('#6b5a1c','#0d0a04'),field=('#5f8a3a','#0c1406'),swap=('#12506a','#040b12'),assort=('#12506a','#040b12'),helix=('#14406e','#040916'),unzip=('#14406e','#040916'),mrna=('#14406e','#040916'),spot=('#14406e','#040916'),flowers=('#2f6b4a','#06100b'),groups=('#6a1a2a','#10040a'),xy=('#4a2f7a','#0a0616'),sickle=('#6a1a2a','#10040a'),plasmid=('#0f5a5a','#031010'),bact=('#0f5a5a','#031010'))
def cool(k=1,at=(0,0,0)):
    light((-5,-7,7),900*k,5,'#fff6ea',at); light((7,-5,1),380*k,4,'#cfe4ff',at); light((0,7,4),950*k,6,'#dfeaff',at); light((-7,3,-3),280*k,5,'#a8d8ff',at)
def motes(n,col,box=(7,5,4),seed=5,back=1.5):
    g=R(seed); m=film('mote',col,'#ffffff',clear=.85,glow=.3); return [(blob('d',(0,0,0),g.uniform(.025,.08),m,sub=2),V((g.uniform(-box[0],box[0]),g.uniform(back,back+box[1]),g.uniform(-box[2],box[2]))),g.uniform(0,6)) for _ in range(n)]
def drift(M,t):
    for o,p,h in M: o.location=p+V((.12*math.cos(h+t*3),0,.28*math.sin(h+t*4)))
def norm(v): return v/(np.linalg.norm(v)+1e-9)
def tubev(P,r,m=14):
    P=np.asarray(P,float); d=np.gradient(P,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; u=np.array([0,1.,.02]); a=np.cross(d,u); a/=np.linalg.norm(a,axis=1)[:,None]+1e-9; b=np.cross(a,d); w=np.linspace(0,2*pi,m)
    r=np.broadcast_to(r,(len(P),)); return P[:,None,:]+r[:,None,None]*(a[:,None,:]*np.cos(w)[None,:,None]+b[:,None,:]*np.sin(w)[None,:,None])
class Tube:
    def __init__(s,n,mat,m=14): s.m=m; s.o=grid('tube',np.zeros((n,m,3)),mat)
    def __call__(s,P,r): move(s.o,tubev(P,r,s.m))
class Rod:
    """A stick between two points, its ends rounded."""
    me={}
    def __init__(s,mat,r=.1):
        s.r=r; s.o=blob('rod',(0,0,0),1,mat,sub=3); v=np.array([x.co for x in s.o.data.vertices]); v[:,2]=np.sign(v[:,2])*np.abs(v[:,2])**.35; k=np.maximum(1e-6,np.linalg.norm(v[:,:2],axis=1)); q=np.minimum(1,k/.72); v[:,:2]*=(np.minimum(1,q**.5)/k)[:,None]*np.minimum(1,k/.05)[:,None]; move(s.o,v)
    def __call__(s,a,b,k=1):
        a,b=V(a),V(b); d=b-a; L=d.length; s.o.hide_render=k<.02 or L<1e-4
        if s.o.hide_render: return
        s.o.matrix_world=Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Diagonal((s.r*k,s.r*k,L/2,1))
# ---------- DNA. Bases point inwards; `open_` says how far each pair has come apart.
SEQ='ATGCGTACCATGATTCGCAAGTTC'
class DNA:
    def __init__(s,seq=SEQ,R_=1.0,rise=.40,extra=False):
        s.q=seq; s.n=len(seq); s.R=R_; s.rise=rise; s.back=[solid('ba','#8fb7ff',.3,coat=.7,sss=.2),solid('bb','#c9d6ea',.3,coat=.7,sss=.2)]; s.new=solid('bn','#ffd76a',.3,coat=.7,sss=.2); s.M={k:solid('b'+k,c,.3,coat=.6,emit=.10) for k,c in BC.items()}
        s.T=[Tube(s.n*8,s.back[i],16) for i in(0,1)]; s.B=[[Rod(s.M[c],.115),Rod(s.M[PAIR[c]],.115)] for c in seq]; s.N=None
        if extra: s.NT=[Tube(s.n*8,s.new,16) for _ in(0,1)]; s.N=[[Rod(s.M[PAIR[c]],.115),Rod(s.M[c],.115)] for c in seq]
    def lay(s,ph,open_,sep=1.7,tw=.62,fill=None,x0=0):
        n=s.n; F=np.linspace(-.5,n-.5,n*8); o=np.array([open_(i) for i in F]); th=ph+np.r_[0,np.cumsum(tw*(1-o[1:])*np.diff(F))]; x=(F-(n-1)/2)*s.rise+x0; z=np.array([0,0,1.]); PA=[];DI=[]
        for k,sg in((0,1),(1,-1)):
            d=np.stack([0*th,np.sin(th),np.cos(th)],1)*sg; d=d*(1-o)[:,None]+z*sg*o[:,None]; d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; p=np.stack([x,0*x,0*x],1)+d*s.R+z*sg*(o*sep)[:,None]; PA.append(p); DI.append(d); s.T[k](p,.17)
        at=lambda A,i:np.array([np.interp(i,F,A[:,j]) for j in range(3)])
        for i in range(n):
            for k in(0,1): p=at(PA[k],i); d=at(DI[k],i); s.B[i][k](p-d*.08,p-d*s.R*.985)
        s.at=lambda k,i:(at(PA[k],i),at(DI[k],i)); s.F=F; s.PA=PA; s.DI=DI
    def copy(s,f):
        """New partners arrive on each old strand; f(i) runs from 0, far away, to 1, in place."""
        for k,sg in((0,1),(1,-1)):
            K=np.array([cl(f(i)) for i in s.F]); s.NT[k](s.PA[k]-s.DI[k]*2*s.R,.17*np.clip((K-.96)/.04,0,1)+.0001)
            for i in range(s.n):
                p,d=s.at(k,i); q=cl(f(i)); e=V(-d)*(2.4*(1-q)) + V((.6*(1-q),-.9*(1-q),0)); s.N[i][k](V(p-d*s.R*1.015)+e,V(p-d*s.R*1.92)+e,ease(q*6))
def helix():
    cool(1.2); D=DNA(SEQ+SEQ[:14]); M=motes(24,'#9fc4ff'); c=camera((0,-9,0),(0,0,0),50,f=4)
    def at(t): D.lay(t*3.6,lambda i:0); drift(M,t); q=ease(t); T=mix((-2.6,0,0),(0,0,0),q); c.location=mix((-4.4,-4.6,1.5),(.6,-11.4,1.0),q); aim(c,T); c.data.dof.focus_distance=(c.location-V(T)).length-.8
    return at
def unzip():
    cool(1.2); D=DNA(extra=True); M=motes(16,'#9fc4ff'); c=camera((0,-12,0),(0,0,0),50)
    def at(t):
        e=seg(t,.02,.42)*36-6; D.lay(.6+t*.8,lambda i:ease((e-i)/6),sep=1.55); g=seg(t,.30,.86)*34; D.copy(lambda i:(g-i)/8); drift(M,t); orbit(c,(0,0,0),14.6,-.06,.06,.6,.3,t)
    return at
def mrna():
    cool(1.2); D=DNA(); M=motes(16,'#9fc4ff'); r=solid('rna','#ffd76a',.3,coat=.7,emit=.1); T=Tube(200,r,16); idx=list(range(5,19)); B=[Rod(D.M[{'A':'U','T':'A','C':'G','G':'C'}[PAIR[D.q[i]]]],.115) for i in idx]; c=camera((0,-12,0),(0,0,0),50)
    def at(t):
        o=seg(t,.0,.2); D.lay(.2,lambda i:o*(ease((i-2.5)/2.5)*ease((20.5-i)/2.5)),sep=1.35); g=seg(t,.2,.72)*len(idx); up=seg(t,.80,1)*1.0; P=[]
        for j,i in enumerate(idx):
            p,d=D.at(1,i); k=cl(g-j); s0=V(p-d*D.R*1.02)+V((0,-1.5*up,.15*up)); e0=V(p-d*D.R*1.95)+V((0,-1.5*up,.15*up)); B[j](s0,e0,k); P.append((np.array(e0),k))
        F=np.linspace(0,len(idx)-1,200); X=np.array([[np.interp(f,range(len(idx)),[q[0][a] for q in P]) for a in range(3)] for f in F]); T(X,.17*np.array([ease((g-f)*2) for f in F])+.0001); drift(M,t); orbit(c,(0,0,0),12.2,-.05,.07,.6,.5,t)
    return at
def spot():
    """One base pair changes."""
    cool(1.1); D=DNA(); M=motes(20,'#9fc4ff'); j=12; w=[Rod(solid('hot%d'%k,'#ff3b52',.3,coat=.7,emit=.35),.17) for k in(0,1)]; c=camera((0,-9,0),(0,0,0),50,f=4)
    def at(t):
        D.lay(-1.2+t*.9,lambda i:0); drift(M,t); k=seg(t,.38,.5)
        for q in(0,1): p,d=D.at(q,j); D.B[j][q](p-d*.08,p-d*.985,1-k); w[q](p-d*.08,p-d*.985,k*(1+.12*math.sin(t*40)))
        z=ease(t); T=V((.2*D.rise,0,0)); c.location=mix((-2.2,-9.5,1.6),(.8,-5.6,.9),z); aim(c,T); c.data.dof.focus_distance=(c.location-T).length-.7
    return at
# ---------- chromosomes as two joined chromatids
class XC:
    def __init__(s,col,col2,L=3.2,r=.24,cen=.5,tips=None,band=None,mir=1):
        s.e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(s.e); m=solid('xc',col,.36,sss=.3,bump=.25,scale=10,coat=.45,color2=col2); s.t=[]
        for k in(1,-1):
            f=lambda q,k=k:np.array([k*(.13+1.55*abs(q-cen)**1.35*.62),-.04*k,(q-cen)*L]); rad=lambda q:r*max(0.0,1-abs(2*q-1)**12)**.5*(1-.30*math.exp(-((q-cen)/.05)**2))*(1+.03*math.sin(q*66)); cut=.76 if tips and k==tips[0] else 1.0
            o=sweep('x',lambda q:f(q*cut),lambda q:rad(q*cut),m,110,30); o.parent=s.e
            if cut<1:
                g=lambda q:f(cut+(1-cut)*q); c0=V(g(.5)); o=sweep('tip',lambda q:g(q)-np.array(c0),lambda q:rad(cut+(1-cut)*q),m,40,30,True); s.t.append((o,c0))
            if band: q0,mat=band; o=sweep('bd',lambda q:f(q0+.08*q),lambda q:rad(q0+.08*q)+.03*math.sin(pi*q)**.4,mat,20,30); o.parent=s.e
    def __call__(s,loc,rot=(0,0,0),k=1): s.e.location=loc; s.e.rotation_euler=rot; s.e.scale=(max(k,1e-4),)*3; s.mx=Matrix.Translation(V(loc))@Euler(rot).to_matrix().to_4x4()@Matrix.Scale(max(k,1e-4),4)
def swap():
    """Crossing over: the inner chromatids of a pair swap their tips."""
    cool(1.1); A=XC(TEAL,TE2,tips=(1,)); B=XC(CORAL,CO2,tips=(-1,)); M=motes(22,'#9fdcff'); c=camera((0,-9,0),(0,0,0),50); (a,ca),(b,cb)=A.t[0],B.t[0]
    def at(t):
        near=seg(t,.05,.28); far=seg(t,.72,.95); x=1.75-.70*near+.75*far; A((-x,0,0),(0,0,.05*math.sin(t*6))); B((x,0,0),(0,0,-.05*math.sin(t*6))); k=seg(t,.34,.64); pa,pb=A.mx@ca,B.mx@cb; ra,rb=A.mx@cb.copy(),B.mx@ca.copy(); up=math.sin(pi*k)
        a.location=pa.lerp(V((B.mx@V((cb.x,cb.y,cb.z)))),k)+V((0,-1.0*up,.12*up)); b.location=pb.lerp(V((A.mx@V((ca.x,ca.y,ca.z)))),k)+V((0,.9*up,.30*up)); a.rotation_euler=(0,0,pi*k); b.rotation_euler=(0,0,-pi*k); drift(M,t); orbit(c,(0,0,.1),8.8,-.10,.10,.5,.2,t)
    return at
def assort():
    """Two ways that two pairs can line up."""
    cool(1.1); m=film('cell','#8fd0ea','#eaf8ff',clear=.9,glow=.16,rough=.12,edge=.3); W=2.55; C=[]
    for sx in(-1,1):
        blob('c',(sx*W,0,0),(2.05,1.7,2.05),m,wob=.03,sub=5)
        for j,(L,z) in enumerate([(1.5,.82),(.95,-.82)]):
            for side in(-1,1): mum=(side<0) if (j==0 or sx<0) else (side>0); C.append((XC(*( (TEAL,TE2) if mum else (CORAL,CO2)),L=L,r=.15),sx,side,z,j))
    c=camera((0,-12,0),(0,0,0),50)
    def at(t):
        for o,sx,side,z,j in C:
            k=seg(t,.04+.08*j+(.28 if sx>0 else 0),.26+.08*j+(.28 if sx>0 else 0)); p=V((sx*W+side*(.52+.55*(1-k)),0,z+(1-k)*.5*side)); o(p,(0,side*.7*(1-k),.1*math.sin(t*5+z)),.92)
        orbit(c,(0,0,0),13.9-.6*ease(t),-.05,.05,.7,.4,t)
    return at
def xy():
    cool(1.1); g=solid('gx','#ffc93c',.28,coat=.7,emit=.7); X=XC('#b77cf0','#a066dd',L=3.9,r=.27,cen=.42,band=(.80,g)); Y=XC('#4fb7d9','#3a9fc4',L=1.65,r=.24,cen=.30); M=motes(24,'#d9c2ff'); c=camera((0,-9,0),(0,0,0),50)
    def at(t): X((-1.55,0,-.1),(0,0,-.35+t*.7)); Y((1.65,0,-.35),(0,0,.35-t*.8)); drift(M,t); orbit(c,(0,0,0),12.8-.8*ease(t),-.10,.10,.5,.2,t)
    return at
# ---------- red blood cells
def disc(mat,n=30,m=56):
    v=[];F=[]; h=lambda r:.5*math.sqrt(max(0,1-r*r))*(.81+7.83*r*r-4.39*r**4)/3.91
    for sg in(1,-1):
        for i in range(n+1):
            r=math.sin(i/n*pi/2)
            for j in range(m): a=2*pi*j/m; v.append((r*math.cos(a),r*math.sin(a),sg*h(r)))
    for s_ in(0,1):
        b=s_*(n+1)*m
        for i in range(n):
            for j in range(m): q=(b+i*m+j,b+(i+1)*m+j,b+(i+1)*m+(j+1)%m,b+i*m+(j+1)%m); F.append(q if s_==0 else q[::-1])
    return mesh('rbc',v,F,mat),h
RED=lambda:solid('red','#d42436',.32,sss=.25,coat=.55,color2='#b8182c',scale=3,emit=.04)
def groups():
    """The four ABO groups: which antigens sit on the red blood cell."""
    cool(1.2); m=RED(); ga=solid('ga','#ffc93c',.25,coat=.8,emit=.35); gb=solid('gb','#53c7f5',.25,coat=.8,emit=.35); G=[]; g=R(3); o0,h=disc(m)
    for i,(k,x) in enumerate(zip(('A','B','AB','O'),(-3.75,-1.25,1.25,3.75))):
        e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); o=o0 if i==0 else copy(o0,(0,0,0)); o.parent=e
        for j in range(0 if k=='O' else 34):
            a=j*2.39996; r=math.sqrt((j+.5)/34)*.97; z=h(r); w=k if len(k)==1 else 'AB'[j%2]; p=(r*math.cos(a),r*math.sin(a),z+.05); q=blob('ag',p,.075,ga,sub=2) if w=='A' else rod3(p,gb); q.parent=e
        G.append((e,x,i))
    c=camera((0,-14,0),(0,0,0),50)
    def at(t):
        for e,x,i in G: k=seg(t,.02+.09*i,.14+.09*i); e.location=(x,0,.25+.08*math.sin(t*6+i)); e.rotation_euler=(1.22,.12*math.sin(t*4+i),.42*math.sin(t*5+i*1.7)); e.scale=(1.10*k+.001,)*3
        orbit(c,(0,0,0),13.6,-.03,.03,1.2,.9,t)
    return at
def rod3(p,mat):
    bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.10,radius2=.02,depth=.17,location=(p[0],p[1],p[2]+.05)); o=bpy.context.object; o.data.materials.append(mat); return o
def sickle():
    """Round red cells; then some of them bend into sickles."""
    cool(1.2); m=RED(); g=R(9); C=[]
    for i in range(16):
        o,_=disc(m); C.append((o,np.array([v.co for v in o.data.vertices]),V((g.uniform(-6.4,6.4),g.uniform(-.8,4.5),g.uniform(-3.0,3.0))) if i>2 else V([(-2.5,-1.4,.5),(.3,-1.8,-.5),(2.9,-1.2,.55)][i]),g.uniform(0,6),(i%3!=1) if i>2 else True,g.uniform(.66,.95) if i>2 else 1.12))
    c=camera((0,-11,0),(0,0,0),50,f=4)
    def at(t):
        for i,(o,v,p,h,bad,s) in enumerate(C):
            k=seg(t,.36+.02*(i%5),.62+.02*(i%5)) if bad else 0; w=v.copy(); x,y,z=v[:,0],v[:,1],v[:,2]; tx=x*1.38; ty=y*(.40*np.sqrt(np.clip(1.04-x*x,0,1))+.03)-.80*x*x+.36; tz=z*1.0*np.sqrt(np.clip(1.05-x*x,0,1)); w[:,0]=x*(1-k)+tx*k; w[:,1]=y*(1-k)+ty*k; w[:,2]=z*(1-k)+tz*k; move(o,w)
            o.location=p+V((-.9+1.8*t,0,.14*math.sin(h+t*5))); o.rotation_euler=(1.05+.3*math.sin(h+t*2),.35*math.sin(h*2+t*2),h+t*.7) if i>2 else (1.15+.15*math.sin(t*3+i),.25*math.sin(t*2+i),[.4,2.2,-.5][i]+t*.5); o.scale=(s,)*3
        orbit(c,(0,0,0),10.6-.9*ease(t),-.05,.05,.5,.2,t); c.data.dof.focus_distance=c.location.length-1.4
    return at
# ---------- flowers
def bloom(col,throat,ss=.3):
    n,m=36,120; P=np.zeros((n,m,3)); mt=solid('pt',col,.5,sss=ss,bump=.15,scale=9,coat=.1,color2=throat)
    for i in range(n):
        q=i/(n-1)
        for j in range(m): a=2*pi*j/(m-1); lob=1+.13*math.cos(5*a)*q**3-.05*abs(math.cos(2.5*a))**12*q**3; r=.10+(.24*q if q<.35 else .084+1.0*((q-.35)/.65)**1.15*lob*1.02); z=-1.25*(1-q)**1.6+.10*math.sin(5*a+.6)*q**4-.16*max(0,q-.8)*3; P[i,j]=(r*math.cos(a),r*math.sin(a),z)
    o=grid('petal',P,mt); mod(o,'SOLIDIFY',thickness=.018); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); o.parent=e; st=solid('st','#ffd84a',.4,emit=.25); fl=solid('fl',col,.5)
    for i in range(5):
        a=i*2*pi/5+.4; s_=sweep('fil',spline([(.03*math.cos(a),.03*math.sin(a),-.5),(.10*math.cos(a),.10*math.sin(a),.15),(.26*math.cos(a),.26*math.sin(a),.50)]),lambda q:.017,fl,18,8,True); s_.parent=e; b=blob('an',(.27*math.cos(a),.27*math.sin(a),.53),.062,st,sub=2); b.parent=e
    gr=solid('gr','#5f9a34',.5,sss=.2); s_=sweep('cx',lambda q:np.array([0,0,-1.25-.55*q]),lambda q:.17*math.sin(pi*min(1,q+.22))**.5+.02,gr,16,16,True); s_.parent=e
    return e
def flowers():
    """Red crossed with white: every offspring is pink."""
    cool(1.25); r=bloom('#a80010','#8c000c',0); w=bloom('#f7f3ee','#e8eed6'); F=[(bloom('#ee5f8c','#e34f7e',.15),(-3.45+2.3*i,0,-1.6),i) for i in range(4)]; c=camera((0,-13,0),(0,0,0),50)
    def put(e,p,k,a): e.location=p; e.scale=(max(k,1e-4),)*3; e.rotation_euler=(1.22+.08*math.sin(a),.0,.38*math.sin(a*2))
    def at(t):
        put(r,(-2.2,0,1.45),1.18*seg(t,0,.08),t*.8); put(w,(2.2,0,1.45),1.18*seg(t,.08,.16),-t*.8)
        for e,p,i in F: k=seg(t,.34+.05*i,.48+.05*i); put(e,V((0,0,.4)).lerp(V(p),k),.86*k,i+t*.7); [setattr(ch,'hide_render',k<.01) for ch in e.children]
        orbit(c,(0,0,-.1),14.6-.5*ease(t),-.04,.04,1.6,1.2,t)
    return at
# ---------- maize
def cob(x,cols,seed,L=5.0,tilt=0):
    g=R(seed); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); k0=[]
    for i,c in enumerate(cols): b=blob('k%d'%i,(0,0,-900),1,solid('kn%d%d'%(seed,i),c,.28,sss=.35,coat=.6),sub=3); v=np.array([p.co for p in b.data.vertices]); v=np.sign(v)*np.abs(v)**.8; move(b,v); k0.append(b)
    core=sweep('core',lambda q:np.array([0,0,(q-.5)*L]),lambda q:.50*(1-q**5*.8),solid('core','#d9c48a',.7),30,20,True); core.parent=e
    for j in range(31):
        q=j/30; z=(q-.5)*L*.97; r=.62*(1-max(0,(q-.55)/.45)**2.4*.62)*(1-max(0,(.08-q)/.08)*.15)
        for i in range(14): a=2*pi*(i+.5*0)/14+.03*math.sin(j*.7); o=copy(k0[g.randrange(len(k0))],((r+.03)*math.cos(a),(r+.03)*math.sin(a),z),(.17,.135*r/.62,.088),(0,0,a)); o.parent=e
    hm=solid('husk','#8fb84a',.55,sss=.3,bump=.2,scale=6,color2='#a9c96a')
    for i in range(6):
        a=i*2*pi/6+.3; P=np.zeros((26,9,3))
        for u in range(26):
            q=u/25; r=.62+.25+1.0*q**2.4; z=-L*.5-.35+q*L*(.62-.10*(i%2)); wd=.62*math.sin(pi*min(1,q*.86+.14))**.7
            for w in range(9): b=(w/4-1); P[u,w]=(r*math.cos(a)-b*wd*math.sin(a),r*math.sin(a)+b*wd*math.cos(a),z-.10*abs(b)*0)-np.array([.12*b*b*math.cos(a),.12*b*b*math.sin(a),0])
        if math.sin(a)>-.35: o=grid('husk',P,hm); mod(o,'SOLIDIFY',thickness=.03); o.parent=e
    s_=sweep('stk',lambda q:np.array([0,0,-L*.5-.2-q*.9]),lambda q:.24,hm,10,18,True); s_.parent=e; e.location=(x,0,.25); return e,tilt
def cobs():
    cool(1.4); E=[cob(-3.6,['#f3c02c','#f7cf4a'],1,tilt=-.22),cob(-1.2,['#f6efdc','#efe4c4'],2,tilt=-.07),cob(1.2,['#5a1d55','#7a2a63','#401440'],3,tilt=.07),cob(3.6,['#f3c02c','#f6efdc','#6a2458','#c8452a'],4,tilt=.22)]; c=camera((0,-12,0),(0,0,0),50,f=5)
    def at(t):
        for i,(e,a) in enumerate(E): e.rotation_euler=(0,a,t*1.5+i)
        q=ease(t); T=mix((-2.4,0,.6),(0,0,.1),q); c.location=mix((-4.2,-7.2,1.6),(.3,-12.6,.9),q); aim(c,T); c.data.dof.focus_distance=(c.location-V(T)).length-.6
    return at
def field():
    """A disease passes through a varied field: most plants wilt, the resistant ones stand."""
    light((-8,-8,14),2600,8,'#fff0d0'); light((8,6,8),1500,8,'#e6f2ff'); light((0,-10,3),500,6,'#ffffff'); g=R(6); ok=solid('ok','#5fa32c',.5,sss=.3,bump=.15,scale=5,color2='#4c8f22'); bad=solid('bad','#5fa32c',.55,sss=.3,bump=.15,scale=5,color2='#4c8f22'); bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(solid('soil','#4a3018',.95,bump=.8,scale=3,color2='#38230f'))
    pb=[n for n in bad.node_tree.nodes if n.type in('BSDF_PRINCIPLED','VALTORGB','MIX','MIX_RGB')]
    def plant(m):
        e=[]; e.append(sweep('st',spline([(0,0,0),(.03,0,1.2),(-.02,0,2.4),(.01,0,3.1)]),lambda q:.085*(1-.9*q),m,24,10,True)); [e.append(sweep('ts',spline([(0,0,3.0),(.10*math.cos(j*1.3),.10*math.sin(j*1.3),3.3),(.26*math.cos(j*1.3),.26*math.sin(j*1.3),3.48)]),lambda q:.020,m,10,6,True)) for j in range(5)]
        for i in range(8):
            a=i*2.6; z=.45+i*.31; n=18; P=np.zeros((n,5,3)); Ln=1.35-.06*abs(i-4)
            for u in range(n):
                q=u/(n-1); r=Ln*q*(1-.12*q); h=z+.75*q-1.15*q*q; wd=.115*math.sin(pi*min(1,q*.92+.08))**.6
                for w in range(5): b=w/2-1; P[u,w]=(r*math.cos(a)-b*wd*math.sin(a),r*math.sin(a)+b*wd*math.cos(a),h+.05*b*b)
            e.append(grid('lf',P,m))
        for o in e: o.select_set(True)
        bpy.context.view_layer.objects.active=e[0]; bpy.ops.object.join(); o=bpy.context.object; o.select_set(False); return o
    A,B=plant(ok),plant(bad); A.location=B.location=(0,0,-900); P=[]
    for y in range(9):
        for x in range(-6,7): r=g.random()<.24; o=copy(A if r else B,(0,0,0)); P.append((o,V((x*1.15+(y%2)*.5+g.uniform(-.15,.15),y*1.5-1,0)),g.uniform(.80,1.15),g.uniform(0,6),r,g.uniform(0,.12)))
    c=camera((0,-9,4),(0,0,0),45); from kit import rgb; G0,G1=[np.array(rgb(h)[:3]) for h in('#5fa32c','#8a6a34')]; pr=[n for n in bad.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
    for l in list(pr.inputs['Base Color'].links): bad.node_tree.links.remove(l)
    def at(t):
        k=seg(t,.36,.66); pr.inputs['Base Color'].default_value=(*(G0+(G1-G0)*k),1)
        for o,p,s,h,r,d in P:
            w=0 if r else seg(t,.38+d,.72+d); o.location=p; o.scale=(s*(1-.12*w),s*(1-.12*w),s*(1-.42*w)); o.rotation_euler=(.03*math.sin(h+t*6)+.34*w*math.sin(h),.03*math.cos(h+t*5)+.34*w*math.cos(h),h)
        q=ease(t); c.location=mix((-3.2,-7.0,3.0),(1.2,-7.6,5.2),q); aim(c,mix((-.4,3,1.2),(.2,3.4,.9),q))
    return at
# ---------- plasmid and bacteria
def ringpts(n,gap,R_=1.9,c=(0,0,0),tilt=1.0,mid=pi/2): a=np.linspace(mid+gap,mid+2*pi-gap,n); return np.stack([R_*np.cos(a)+c[0],R_*np.sin(a)*math.cos(tilt)*0+c[1]+.35*np.sin(a),R_*np.sin(a)+c[2]],1)
def plasmid():
    """Cut a ring of bacterial DNA, then join in the human insulin gene."""
    cool(1.2); a=solid('pl','#53c7f5',.3,coat=.7,color2='#3aaee0'); b=solid('gn','#ffc93c',.28,coat=.8,emit=.35); T=[Tube(300,a,14) for _ in(0,1)]; H=[Tube(90,b,14) for _ in(0,1)]; M=motes(22,'#a8fff0'); c=camera((0,-10,0),(0,0,0),50); rg=lambda X,ph,n:(np.stack([0*X,.17*np.cos(X*n+ph),0*X],1),np.sin(X*n+ph)*.17)
    def dbl(ts,P,n,r=.095):
        d=np.gradient(P,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; nrm=np.stack([-d[:,2],0*d[:,0],d[:,0]],1); y=np.array([0,1.,0]); u=np.linspace(0,1,len(P))*n
        for t_,ph in zip(ts,(0,pi)): t_(P+nrm*(np.sin(u+ph)*.17)[:,None]+y*(np.cos(u+ph)*.17)[:,None],r)
    def at(t):
        o=seg(t,.16,.32); g=.02+.36*o; s=seg(t,.44,.70); dbl(T,ringpts(300,g,c=(0,0,-.35)),62); w=np.linspace(pi/2+.36,pi/2-.36,90); y=2.5*(1-s); P=np.stack([1.9*np.cos(w)*1.0+(1-s)*2.6,.35*np.sin(w),1.9*np.sin(w)-.35+y*.55+.4*(1-s)],1); dbl(H,P,12.6,.10*ease((t-.24)/.10)+.0001); drift(M,t); orbit(c,(0,0,.1),12.4-.7*ease(t),-.10,.10,.4,.2,t)
    return at
def bact():
    """Bacteria that carry the gene multiply and make insulin."""
    cool(1.25); sh=film('mem','#7fe0b0','#eafff4',clear=.82,glow=.20,rough=.12,bump=.1,scale=6,edge=.35); a=solid('pl','#53c7f5',.3,coat=.7); b=solid('gn','#ffc93c',.28,coat=.8,emit=.5); nu=solid('nu','#7f9fd0',.4,coat=.4,sss=.3); ins=solid('ins','#ffb347',.3,coat=.7,emit=.4); g=R(5)
    P0=[(0,0,0),(-3.3,1.2,1.5),(3.3,1.0,1.4),(-3.4,.6,-1.6),(3.4,.8,-1.5),(0,2.2,2.5),(.2,1.8,-2.6)]; B=[]
    kn=spline([(g.uniform(-1.0,.35),g.uniform(-.22,.3),g.uniform(-.26,.26)) for _ in range(26)])
    for i,p in enumerate(P0):
        e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); o=blob('bc',(0,0,0),1,sh,sub=5); v=np.array([q.co for q in o.data.vertices]); v=np.stack([np.sign(v[:,0])*np.maximum(0,np.abs(v[:,0]))*.62+np.sign(v[:,0])*.95*np.minimum(1,np.abs(v[:,0])/.15),v[:,1]*.62,v[:,2]*.62],1); move(o,v); N=[o,sweep('nu',kn,lambda q:.035,nu,320,8,True),sweep('pr',lambda q:np.array([.95+.30*math.cos(q*5.1+1.2),-.05,.30*math.sin(q*5.1+1.2)]),lambda q:.055,a,60,10,True),sweep('pg',lambda q:np.array([.95+.30*math.cos(q*1.2-.02),-.05,.30*math.sin(q*1.2-.02)]),lambda q:.075,b,24,12,True)]
        N.append(sweep('fl',lambda q:np.array([-1.5-q*1.6,.10*math.sin(q*15),.12*math.cos(q*15)]),lambda q:.022,sh,60,6,True))
        for x in N: x.parent=e
        B.append((e,V(p),i,g.uniform(-.4,.4)))
    I=[(blob('in',(0,0,0),.075,ins,sub=2),g.randrange(7),g.uniform(0,2*pi),g.uniform(-1,1),g.uniform(0,1)) for _ in range(90)]; c=camera((0,-10,0),(0,0,0),50)
    def at(t):
        for e,p,i,r in B: k=1 if i==0 else seg(t,.30+.035*i,.46+.035*i); e.location=p*k+V((.05*math.sin(t*5+i),0,.06*math.sin(t*4+i))); e.scale=(max(1e-3,1.12*k),)*3; e.rotation_euler=(0,r,.12*math.sin(t*3+i))
        for o,j,a_,x,d in I: k=seg(t,.52+.3*d,.62+.3*d); p=P0[j]; r=.85+1.0*cl((t-.52-.3*d)/.5); o.location=(p[0]+x*1.3,p[1]+r*math.sin(a_)*.8-.2,p[2]+r*math.cos(a_)); o.scale=(max(1e-4,.085*k),)*3; o.hide_render=k<.01
        orbit(c,(0,.3,0),6.0+7.2*seg(t,.15,.6),-.06,.06,.5,.6,t)
    return at
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); w,spp=int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None; done=0
    for job in sys.argv[1].split(','):
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w if SQ else w*9//16,spp,BG[n]); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.cycles.max_bounces=5; f=globals()[n](); T=time.time()
        if SQ: s.camera.data.lens*=float(SQ)
        fr=[float(x) for x in test.split(',')] if test else [i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/{"q2" if SQ else "p2"}-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); done+=1
                if done>=60 and not test: sys.exit(3)
        print(n,len(fr),round(time.time()-T,1),flush=True)
