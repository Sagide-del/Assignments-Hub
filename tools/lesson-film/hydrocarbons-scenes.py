"""3D pictures for the hydrocarbons lesson. Molecules are ball-and-stick models with real bond lengths and angles (1 unit = 1 angstrom)."""
import sys; from cycle import *
SQ=os.environ.get('SQ'); OUT=HERE+('csq/' if SQ else 'cf2/'); R=random.Random; V=Vector
BACK=('#17506b','#040a12'); RC,RH,RB=.40,.27,.50; ST=.085; LIME='#b9d421'
def lamps(k=1,at=(0,0,0)):
    light((-5,-7,7),900*k,5,'#fff3e2',at); light((7,-4,1),420*k,4,'#8fd8ff',at); light((0,7,4),1100*k,6,'#bfeaff',at); light((-7,3,-3),420*k,5,'#c8ff7a',at)
class Mats:
    def __init__(s):
        s.C=solid('C','#30363f',.22,coat=1); s.H=solid('H','#f2f6fa',.25,coat=.8,sss=.1); s.B=solid('B','#a3260f',.22,coat=1,emit=.12); s.s=solid('st','#c3ccd4',.28,metal=.35,coat=.5); s.m=solid('mu',LIME,.3,coat=.6,emit=.55)
def ball(r,m): return blob('at',(0,0,0),r,m,sub=5)
def stick(m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=28,radius=1,depth=1); o=bpy.context.object; o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth',[len(p.vertices)==4 for p in o.data.polygons]); return o
def lay(o,a,b,r):
    d=b-a; o.location=(a+b)/2; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y') if d.length>1e-6 else (1,0,0,0); o.scale=(max(r,.0001),max(r,.0001),max(d.length,.0001))
u_=lambda v:v.normalized(); TA=math.radians(54.75)
def zig(n,cc=1.54): return [V((1.277*(i-(n-1)/2)*cc/1.54,0,(.43 if i%2 else -.43)*(cc/1.54 if n>2 else 0))) for i in range(n)]
def mol(n,dbl=None,tri=None):
    """Carbon count, and which carbon-carbon bond (from 0) is double or triple. Gives atoms and bonds."""
    if n==1: C=[V((0,0,0))]
    elif tri is not None: C=[V((-.60,0,0)),V((.60,0,0))]
    elif n==2: L=1.34 if dbl==0 else 1.54; C=[V((-L/2,0,0)),V((L/2,0,0))]
    else:                       # walk along the chain: 112 degrees, or 124 beside a double bond
        C=[V((0,0,0))]; a=0; sg=1
        for i in range(n-1):
            L=1.34 if i==dbl else 1.50 if dbl is not None and abs(i-dbl)==1 else 1.54
            if i==0: a=math.radians(34 if dbl is None else 30)
            C.append(C[-1]+V((math.cos(a),0,math.sin(a)))*L); nx=124 if dbl is not None and i+1 in(dbl,dbl+1) else 112; sg=-sg; a=(1 if a<0 else -1)*(math.radians(180-nx)-abs(a)) 
        c=sum(C,V())/n; C=[p-c for p in C]
    A=[('C',p) for p in C]; B=[(i,i+1,2 if i==dbl else 3 if i==tri else 1) for i in range(n-1)]
    def H(i,d): A.append(('H',C[i]+u_(d)*1.09)); B.append((i,len(A)-1,1))
    for i,c in enumerate(C):
        nb=[C[j] for j in(i-1,i+1) if 0<=j<n]; sp2=dbl is not None and i in(dbl,dbl+1); sp=tri is not None and i in(tri,tri+1)
        if n==1: [H(0,V(d)) for d in((0,0,1),(.943,0,-.333),(-.471,.816,-.333),(-.471,-.816,-.333))]
        elif len(nb)==1:
            w=u_(c-nb[0]); up=V((0,1,0)).cross(w)
            if n>2: k=C[2] if i==0 else C[n-3]; up=u_((nb[0]-k)-w*(nb[0]-k).dot(w))
            up=u_(up)
            if sp: H(i,w)
            elif sp2: [H(i,w*.5+up*q*.866) for q in(1,-1)]
            else:
                for q in(0,120,240): z=math.radians(q+(60 if n==2 and i else 0)); H(i,w*.333+(up*math.cos(z)+V((0,1,0))*math.sin(z))*.943)
        else:
            a,b=u_(nb[0]-c),u_(nb[1]-c); bi=u_(-(a+b))
            if sp2: H(i,bi)
            else: [H(i,bi*math.cos(TA)+V((0,1,0))*q*math.sin(TA)) for q in(1,-1)]
    return A,B
class Mol:
    def __init__(s,spec,M,hot=True):
        s.A,s.B=spec; s.o=[ball({'C':RC,'H':RH,'B':RB}[e],getattr(M,e)) for e,_ in s.A]; s.b=[(i,j,k,[stick(M.m if k>1 and hot else M.s) for _ in range(k)]) for i,j,k in s.B]; s.r={'C':RC,'H':RH,'B':RB}; s.par={j:i for i,j,_ in s.B}
    def __call__(s,at=(0,0,0),rot=(0,0,0),k=1,grow=1,pos=None):
        """grow from 0 to 1 brings the atoms in one after another, along the chain."""
        from mathutils import Euler; E=Euler(rot).to_matrix(); at=V(at); P=[]; n=len(s.A); x0=min(p.x for _,p in s.A); x1=max(p.x for _,p in s.A)
        for i,(e,p) in enumerate(s.A):
            g=1 if grow>=1 else ease(cl((grow*1.5-((p.x-x0)/max(.1,x1-x0))*(1 if n>5 else .3)*(1)-(.12 if e=='H' else 0))/.35)); p=(pos[i] if pos else p); q=s.par.get(i); p=p if q is None or g>=1 else s.A[q][1].lerp(p,g); P.append((at+E@(p*k),g)); s.o[i].location=P[i][0]; s.o[i].scale=(max(.0001,s.r[e]*k*g),)*3
        s.P=[p for p,_ in P]
        for i,j,m,S in s.b:
            a,ga=P[i]; b,gb=P[j]; g=min(ga,gb); off=E@V((0,0,1)) if abs((b-a).normalized().dot(E@V((0,0,1))))<.8 else E@V((1,0,0)); off=u_(off-(b-a).normalized()*off.dot((b-a).normalized()))
            for q,o in enumerate(S): d=off*k*(q-(m-1)/2)*(.30 if m==2 else .24); lay(o,a+d,a+d+(b-a)*g,ST*k*(1 if m==1 else .92)*(g>.02))
        return s.P
def orbit(c,at,r,a0,a1,h0,h1,t): q=ease(t); a=a0+(a1-a0)*q; at=V(at); c.location=at+V((r*math.sin(a),-r*math.cos(a),h0+(h1-h0)*q)); aim(c,at)
# ---------- things made from hydrocarbons
def lathe(n,P,m,k=90):
    f=spline(P); T=np.array([f(q) for q in np.linspace(0,1,70)]); a=np.linspace(0,2*pi,k+1); return grid(n,np.stack([T[:,0][:,None]*np.cos(a),T[:,0][:,None]*np.sin(a),np.repeat(T[:,1][:,None],k+1,1)],2),m)
def things():
    light((-5,-7,7),900,5,'#fff3e2',(0,0,1)); light((7,-5,3),380,4,'#8fd8ff',(0,0,1)); light((-6,2,4),320,4,'#c8ff7a',(0,0,1)); light((5,3,5),380,3,'#bfeaff',(0,0,1)); fl=bpy.data.materials.new('fl'); fl.use_nodes=True; T=fl.node_tree; T.nodes.clear(); N=T.nodes.new; Lk=T.links.new; ou=N('ShaderNodeOutputMaterial'); mx=N('ShaderNodeMixShader'); tr=N('ShaderNodeBsdfTransparent'); pr=N('ShaderNodeBsdfPrincipled'); pr.inputs['Base Color'].default_value=rgb('#0b3a4d'); pr.inputs['Roughness'].default_value=.32; pr.inputs['Specular IOR Level'].default_value=.35
    tc=N('ShaderNodeTexCoord'); ln=N('ShaderNodeVectorMath'); ln.operation='LENGTH'; mr=N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=2.6; mr.inputs['From Max'].default_value=5.6; mr.inputs['To Min'].default_value=1; mr.inputs['To Max'].default_value=0; Lk(tc.outputs['Object'],ln.inputs[0]); Lk(ln.outputs['Value'],mr.inputs[0]); Lk(mr.outputs[0],mx.inputs[0]); Lk(tr.outputs[0],mx.inputs[1]); Lk(pr.outputs[0],mx.inputs[2]); Lk(mx.outputs[0],ou.inputs[0]); bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(fl)
    blue=solid('cy','#1470b8',.32,coat=.8,bump=.02,scale=30); met=solid('me','#b9c0c6',.25,metal=1); G=[lathe('cy',[(0,.05),(.86,.05),(1.0,.22),(1.02,.8),(1.02,1.6),(.98,1.95),(.72,2.22),(.30,2.34),(0,2.36)],blue)]
    G.append(lathe('ft',[(.80,.0),(.84,.0),(.84,.14),(.80,.14)],solid('ft','#0d4b7d',.4))); G.append(lathe('vl',[(0,2.30),(.16,2.32),(.16,2.55),(.11,2.60),(.11,2.72),(.22,2.75),(.22,2.86),(0,2.88)],met))
    for z in(2.62,2.90): G.append(sweep('hr',lambda q,z=z:np.array([.56*math.cos(2*pi*q),.56*math.sin(2*pi*q),z]),lambda q:.05,blue,80,14))
    for i in range(3): a=i*2*pi/3+.5; s=stick(blue); lay(s,V((.62*math.cos(a),.62*math.sin(a),2.2)),V((.56*math.cos(a),.56*math.sin(a),2.9)),.05); G.append(s)
    for o in G: o.location+=V((-2.35,.35,0))
    ba=solid('ba','#e8571c',.3,coat=.5,sss=.15); b=lathe('ba',[(0,.06),(.80,.06),(.92,.12),(1.12,.62),(1.28,1.05),(1.42,1.08),(1.42,1.02),(1.32,.99),(1.17,.60),(.97,.16),(.8,.12),(0,.12)],ba); b.location=(2.35,.25,0); b.rotation_euler=(0,0,0)
    wx=solid('wx','#f6ecd2',.4,sss=.6,coat=.2); w=lathe('wx',[(0,.02),(.34,.02),(.36,.06),(.36,1.42),(.33,1.50),(.22,1.46),(0,1.42)],wx); w.location=(0,-.55,0); s=stick(solid('wi','#1b1410',.8)); lay(s,V((0,-.55,1.40)),V((.02,-.55,1.62)),.022)
    f1=solid('f1','#ffb02e',.5,emit=9); f2=solid('f2','#fff0b8',.5,emit=26); prof=[(0,0),(.09,.05),(.13,.18),(.10,.34),(.045,.52),(0,.66)]; F=lathe('fo',prof,f1,40); I=lathe('fi',[(a*.55,b*.6) for a,b in prof],f2,40); pl=bpy.data.lights.new('p','POINT'); pl.color=rgb('#ffb45e')[:3]; pl.shadow_soft_size=.12; po=bpy.data.objects.new('p',pl); po.location=(0,-.75,1.95); bpy.context.collection.objects.link(po)
    c=camera((0,-9,3),(0,0,1.2),50)
    def at(t):
        k=1+.05*math.sin(t*61)+.03*math.sin(t*97+1); F.location=(0,-.55,1.55); I.location=(0,-.575,1.57); F.scale=(1,1,k); I.scale=(1,1,k); F.rotation_euler=I.rotation_euler=(.03*math.sin(t*40),.05*math.sin(t*33),0); pl.energy=75*k
        c.location=mix((-1.8,-12.2,3.1),(1.0,-10.9,2.5),ease(t)); aim(c,(0,0,1.22))
    return anchors_(at,gas=(-2.35,-.7,1.3),wax=(0,-.95,.8),basin=(2.35,-1.05,.7))
def many():
    lamps(1.3); M=Mats(); g=R(6); X=[]
    for i,(s,p) in enumerate([(mol(3),(-3.4,1.2,1.5)),(mol(1),(-.6,-.6,1.55)),(mol(4),(2.9,.8,1.1)),(mol(2,0),(-3.1,-.8,-1.3)),(mol(5),(.5,2.2,-.25)),(mol(2,None,0),(3.4,-1.2,-1.5)),(mol(1),(5.1,3,2.6)),(mol(6),(-1.0,6,3.4)),(mol(3,0),(.4,-1.0,-1.9)),(mol(2),(-6.0,3.4,-.2)),(mol(4,1),(6.4,4,-.6))]): X.append((Mol(s,M),V(p),g.uniform(0,6) if i!=4 else .35,g.uniform(-1,1) if i!=4 else .3))
    c=camera((0,-10,0),(0,0,0),50,f=2.2)
    def at(t):
        for m,p,h,w in X: m(p+V((.2*math.sin(h+t*2),0,.18*math.cos(h+t*2.4))),(h+t*w*1.4,.3*math.sin(h),h*.6+t*1.2*w),.66)
        q=ease(t); c.location=mix((-1.1,-11.0,.7),(.9,-9.4,-.1),q); aim(c,(0,0,0)); c.data.dof.focus_distance=10
    return at
def carbon():
    lamps(); M=Mats(); A,B=mol(1); C=ball(RC*1.15,M.C); H=[ball(.0001,M.H) for _ in range(4)]; S=[stick(M.s) for _ in range(4)]; E=[ball(.0001,M.m) for _ in range(4)]; c=camera((0,-6,0),(0,0,0),50); D=[p for e,p in A[1:]]
    from mathutils import Euler
    def at(t):
        E3=Euler((.12,0,-.35+t*1.5)).to_matrix(); C.scale=(RC*1.25*(.6+.4*seg(t,0,.08)),)*3; f.P=[]
        for i,d in enumerate(D):
            d=E3@d; g=seg(t,.16+.045*i,.28+.045*i); a=seg(t,.56+.045*i,.76+.045*i); lay(S[i],V((0,0,0)),d*(.001+.80*g+.2*a),.095*(g>.01)); E[i].location=d*.82*g; E[i].scale=(.13*g*(1-seg(a,.7,1))+.0001,)*3; H[i].location=d*(1+3.2*(1-a))+V((0,0,.5*(1-a))); H[i].scale=(RH*1.1*seg(a,0,.25)+.0001,)*3
        orbit(c,(0,0,.05),7.9-.6*ease(t),-.2,.15,.9,.5,t)
    return anchors_(at,c=(0,-.45,.05))
def grow():
    lamps(1.2); M=Mats(); m=Mol(mol(10),M); c=camera((0,-8,0),(0,0,0),50,f=4)
    def at(t):
        m((0,0,0),(.18,0,.06),1,.05+1.25*cl(t/.72)); q=ease(t); c.location=mix((-4.6,-6.2,1.0),(.6,-14.2,1.6),q); aim(c,mix((-4.6,0,.1),(0,0,0),q)); c.data.dof.focus_distance=(c.location-V((c.location.x*.6,0,0))).length
    return at
XS=[-5.4,-3.1,-.05,3.95]
def row():
    lamps(1.5); M=Mats(); X=[Mol(mol(n),M) for n in(1,2,3,4)]; c=camera((0,-16,0),(0,0,0),50)
    def at(t):
        for i,m in enumerate(X): g=seg(t,.03+.10*i,.16+.10*i); m((XS[i],0,.15*math.sin(t*5+i)),(.28,.0,.30*math.sin(t*3+i*1.3)),.0001+.64*g)
        orbit(c,(0,0,-.1),18.6-1.0*ease(t),-.10,.10,1.2,.6,t)
    return anchors_(at,m1=(XS[0],0,-1.55),m2=(XS[1],0,-1.55),m3=(XS[2],0,-1.55),m4=(XS[3],0,-1.55))
def single():
    """Butane, close: every carbon-carbon bond is a single bond."""
    lamps(1.1); M=Mats(); s2=solid('s2','#ff9a0a',.3,coat=.6,emit=.0); m=Mol(mol(4),M); p=next(n for n in s2.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for i,j,k,S in m.b:
        if m.A[i][0]==m.A[j][0]=='C': S[0].data=S[0].data.copy(); S[0].data.materials[0]=s2
    c=camera((0,-8,0),(0,0,0),50)
    def at(t): m((0,0,0),(.22,0,-.25+.5*t)); p.inputs['Emission Strength'].default_value=.05+.25*seg(t,.12,.3); orbit(c,(0,0,0),11.6-.8*ease(t),-.22,.12,.9,.4,t)
    return at
def pent():
    lamps(1.2); M=Mats(); m=Mol(mol(5),M); c=camera((0,-8,0),(0,0,0),50)
    def at(t): m((0,0,0),(.24+.1*math.sin(t*4),0,-.35+.8*t),1,.2+1.1*cl(t/.35)); orbit(c,(0,0,-1.0),14.0-.8*ease(t),.12,-.1,.6,.9,t)
    return at
AZ=lambda x,a,s,ca=.333:V((x*ca,-math.cos(math.radians(a))*0+math.cos(math.radians(a))*s,math.sin(math.radians(a))*s))
class Pair:
    """Two carbons that go from a single, to a double, to a triple bond while hydrogens leave in pairs."""
    def __init__(s):
        M=s.M=Mats(); s.C=[ball(RC,M.C) for _ in(0,1)]; s.H=[ball(RH,M.H) for _ in range(6)]; s.S=[stick(M.s) for _ in range(6)]; s.hh=[stick(M.s) for _ in(0,1)]; s.mm=M.m.copy(); s.B=[stick(s.mm) for _ in range(3)]; s.p=next(n for n in s.mm.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    def __call__(s,e,y,rot,out1=0,out2=0):
        from mathutils import Euler; E=Euler(rot).to_matrix(); L=1.54-.20*e-.14*y; c=[V((-L/2,0,0)),V((L/2,0,0))]; lp=lambda a,b,q:a+(b-a)*q
        for i in(0,1): s.C[i].location=E@c[i]; s.C[i].scale=(RC,)*3
        # azimuth 90 is up, 180 faces the viewer. (carbon, start, alkene position, role)
        HS=[(0,90,90,'k'),(0,330,270,'y'),(0,210,210,'e'),(1,270,270,'k'),(1,30,90,'y'),(1,150,150,'e')]; pos=[]
        for i,(k,a0,a1,r) in enumerate(HS):
            x=-1 if k==0 else 1; th=lp(math.radians(70.5),math.radians(59),e); a=lp(a0,a1,e)
            if r=='k': th=lp(th,0,y)
            d=V((x*math.cos(th),math.cos(math.radians(a))*math.sin(th),math.sin(math.radians(a))*math.sin(th))); p=E@(c[k]+d*1.09); g=out1 if r=='e' else out2 if r=='y' else 0
            if g>0:
                T=(V((x*.37,-1.6,2.6)) if r=='e' else V((x*.37,-1.2,-2.3)))+V((3.4,0,0))*max(0,g-1)*3; q=ease(cl(g)); p=p.lerp(T,q)+V((0,-.5*math.sin(pi*q),0))
            pos.append(p); s.H[i].location=p; z=RH*(1-cl((g-1)*4)); s.H[i].scale=(max(z,.0001),)*3; w=1-seg(g,.0,.22); lay(s.S[i],E@c[k],(E@c[k]).lerp(p,1) if w>.99 else E@(c[k]+d*1.09*w),ST*(w>.02)*1)
        for q,(i,j,g) in enumerate([(2,5,out1),(1,4,out2)]): lay(s.hh[q],pos[i],pos[j],ST*seg(g,.8,1)*(g<1.2))
        o=lp(lp(0,.15,e),.24,y)
        for q,(z,r) in enumerate([(o,1),(-o,1 if e>.01 else 0),(0,y)]): d=E@V((0,0,z)); lay(s.B[q],E@c[0]+d,E@c[1]+d,ST*r)
        lime=np.array(rgb(LIME)); gr=np.array(rgb('#c3ccd4')); s.p.inputs['Base Color'].default_value=tuple(gr+(lime-gr)*e); s.p.inputs['Emission Color'].default_value=tuple(lime); s.p.inputs['Emission Strength'].default_value=.6*e; s.pos=pos
def toene():
    lamps(1.05); P=Pair(); c=camera((0,-7,0),(0,0,0),50)
    def at(t): P(seg(t,.42,.62),0,(.10,0,-.42+.36*ease(t/.7)),1.35*cl((t-.30)/.42)); orbit(c,(0,0,-.05),9.0-.9*ease(t),-.12,.06,.7,.25,t)
    return anchors_(at,bond=(0,-.1,.17),c=(-.67,-.4,0))
def toyne():
    lamps(1.05); P=Pair(); c=camera((0,-7,0),(0,0,0),50)
    def at(t): P(1,seg(t,.34,.54),(.10,0,-.06+.1*t),2,1.35*cl((t-.22)/.42)); orbit(c,(0,0,-.05),8.1-.3*ease(t),.06,-.1,.25,.5,t)
    return anchors_(at,bond=(0,-.1,.24))
def ene():
    lamps(1.05); P=Pair(); c=camera((0,-7,0),(0,0,0),50)
    def at(t): P(1,0,(.10+.1*math.sin(t*3),0,-.06-.45*math.sin(t*3)),2); orbit(c,(0,0,-.05),8.1,.06,.0,.25,.6,t)
    return at
def yne():
    lamps(1.05); P=Pair(); c=camera((0,-7,0),(0,0,0),50)
    def at(t): P(1,1,(.10+.05*math.sin(t*3),0,.04-.35*math.sin(t*3)),2,2); orbit(c,(0,0,-.05),7.4,-.1,.1,.5,.3,t)
    return at
def prop():
    lamps(1.1); M=Mats(); m=Mol(mol(3,0),M); c=camera((0,-7,0),(0,0,0),50)
    def at(t): m((0,0,0),(.16,0,-.3+.6*t),1,.25+1.1*cl(t/.4)); orbit(c,(0,0,-.15),11.4-.5*ease(t),-.1,.1,.6,.3,t)
    return anchors_(at,c1=tuple(m.A[0][1]+V((0,-.4,0))),c2=tuple(m.A[1][1]+V((0,-.4,0))),c3=tuple(m.A[2][1]+V((0,-.4,0))))
def iso():
    lamps(1.3); M=Mats(); a,b=Mol(mol(4,0),M),Mol(mol(4,1),M); k=1 if not SQ else .8; X=(V((-3.05,0,.2)),V((3.05,0,.2))) if not SQ else (V((0,0,1.7)),V((0,0,-1.6))); c=camera((0,-12,0),(0,0,0),50)
    def at(t): a(X[0],(.12,0,.12*math.sin(t*4)),.0001+k*seg(t,.0,.12)); b(X[1],(.12,0,.12*math.sin(t*4+1)),.0001+k*seg(t,.64,.76)); orbit(c,(0,0,-.1),18.6-.7*ease(t),-.03,.03,.5,.3,t)
    return anchors_(at,**{f'a{i+1}':tuple(X[0]+p*k+V((0,-.4,0))) for i,(e,p) in enumerate(a.A[:4])},**{f'b{i+1}':tuple(X[1]+p*k+V((0,-.4,0))) for i,(e,p) in enumerate(b.A[:4])})
# ---------- bromine water
def tubes():
    lamps(1.2,(0,0,0)); light((0,5,1),160,4,'#fff4e0'); gl=film('gl','#bfe6f2','#ffffff',clear=.93,glow=.10,rough=.05,edge=.28); X=(-1.45,1.45) if not SQ else (-1.15,1.15); g=R(5); Q=[]; bz=film('bz','#eefaff','#ffffff',clear=.94,glow=.30,rough=.05,edge=.22); rub=solid('ru','#2a2f36',.6); wd=solid('wd','#b7834e',.5,bump=.15,scale=6,color2='#a06f3e',coat=.2)
    for x in X:
        o=lathe('tb',[(0,-1.9),(.22,-1.86),(.42,-1.70),(.52,-1.45),(.52,-.5),(.52,1.72),(.58,1.80),(.62,1.80)],gl,64); o.location=(x,0,0)
        m=bpy.data.materials.new('lq'); m.use_nodes=True; T=m.node_tree; T.nodes.clear(); N=T.nodes.new; Lk=T.links.new; ou=N('ShaderNodeOutputMaterial'); mx=N('ShaderNodeMixShader'); tr=N('ShaderNodeBsdfTransparent'); pr=N('ShaderNodeBsdfPrincipled'); lw=N('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; mr=N('ShaderNodeMapRange'); Lk(lw.outputs['Facing'],mr.inputs[0]); Lk(mr.outputs[0],mx.inputs[0]); Lk(tr.outputs[0],mx.inputs[1]); Lk(pr.outputs[0],mx.inputs[2]); Lk(mx.outputs[0],ou.inputs[0]); pr.inputs['Roughness'].default_value=.12; pr.inputs['Coat Weight'].default_value=.5
        l=lathe('lq',[(0,-1.84),(.20,-1.80),(.38,-1.66),(.475,-1.43),(.475,-.5),(.475,.50),(.45,.505),(0,.49)],m,64); l.location=(x,0,0)
        dt=sweep('dt',spline([(x+.05,0,-1.35),(x+.05,0,0),(x+.05,0,2.1),(x+.02,.1,2.5),(x-.25,.5,2.8),(x-.8,1.6,2.9),(x-1.4,3.2,2.9)]),lambda q:.075,gl,80,20)
        B=[(blob('bu',(0,0,0),.0001,bz,sub=3),g.random(),g.uniform(0,6),g.uniform(.035,.075)) for _ in range(34)]; Q.append((x,mr,pr,tr,B))
    for z in(1.15,-1.05):               # a wooden rack behind the tubes
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,.86,z)); o=bpy.context.object; o.scale=(abs(X[0])*2+2.2,.34,.24); o.data.materials.append(wd); mod(o,'BEVEL',width=.05,segments=3)
    c=camera((0,-9,0),(0,0,0),50); OR=np.array(rgb('#f58a00')); CL=np.array(rgb('#dff3fa'))
    def at(t):
        for i,(x,mr,pr,tr,B) in enumerate(Q):
            k=seg(t,.64,.92) if i else 0; col=OR+(CL-OR)*k; pr.inputs['Base Color'].default_value=tuple(col); pr.inputs['Emission Color'].default_value=tuple(col); pr.inputs['Emission Strength'].default_value=.16*(1-k)+.03*k; tr.inputs[0].default_value=tuple(np.array(rgb('#ffa21e'))*(1-k)+np.array([1,1,1,1])*k); mr.inputs['To Min'].default_value=.50*(1-k)+.04*k; mr.inputs['To Max'].default_value=.92*(1-k)+.35*k
            on=seg(t,.14,.22)
            for o,a,h,r in B: u=(a+t*3.2)%1; z=-1.35+1.8*u; w=.10+.24*u; o.location=(x+.05+w*math.cos(h+u*4),-.05+w*math.sin(h+u*4),z); q=r*(.6+.5*u)*on*cl((1-u)/.06); o.scale=(max(q,.0001),)*3
        orbit(c,(0,0,.42),13.9-.7*ease(t),-.10,.08,.9,.4,t)
    return anchors_(at,a=(X[0],-.5,-.6),b=(X[1],-.5,-.6),da=(X[0]-.4,.8,2.85),db=(X[1]-.4,.8,2.85))
def add():
    """Ethene and bromine: the double bond opens and one bromine atom joins each carbon."""
    lamps(1.15); P=Pair(); M=P.M; B=[ball(RB,M.B) for _ in(0,1)]; S=[stick(M.s) for _ in(0,1)]; bb=stick(M.s); c=camera((0,-8,0),(0,0,0),50); from mathutils import Euler
    def at(t):
        q=seg(t,.34,.56); e=1-q; r=(.12,0,-.2+.5*ease(t)); E=Euler(r).to_matrix(); P(e,0,r,2); L=1.54-.20*e
        # hydrogens fold down as the new bonds form
        for i,(k,s) in enumerate([(0,1),(0,-1),(1,1),(1,-1)]):
            x=-1 if k==0 else 1; d0=V((x*.5,0,s*.866)); d1=V((x*.36,s*.88,-.36)); d=u_(d0.lerp(d1,q)); C=E@V((x*L/2,0,0)); p=C+E@d*1.09; P.H[i].location=p; P.H[i].scale=(RH,)*3; lay(P.S[i],C,p,ST)
        for i in(4,5): P.H[i].scale=(.0001,)*3; P.S[i].scale=(.0001,)*3
        for i,x in enumerate((-1,1)):
            C=E@V((x*L/2,0,0)); T=C+E@u_(V((x*.36,0,.94)))*1.94; st=V((x*1.14,-.4,3.6-1.0*seg(t,.0,.30))); g=seg(t,.30,.56); B[i].location=st.lerp(T,g); B[i].scale=(RB,)*3; lay(S[i],C,B[i].location,ST*seg(t,.48,.56))
        lay(bb,B[0].location,B[1].location,ST*(1-seg(t,.28,.36))); orbit(c,(0,0,.85),13.4-.9*ease(t),-.12,.14,.6,.4,t)
    return anchors_(at,br=(-1.14,-.4,2.6))
def four():
    """The question picture: four molecules, four corners."""
    lamps(1.8); M=Mats(); X=[(Mol(mol(2),M,0),(-3.3,0,1.85)),(Mol(mol(3,0),M,0),(3.3,0,1.8)),(Mol(mol(3),M,0),(-3.3,0,-1.75)),(Mol(mol(2,None,0),M,0),(3.3,0,-1.85))]; c=camera((0,-15.5,0),(0,0,0),50)
    def at(t):
        for m,p in X: m(p,(.16,0,.12),1.0)
        c.location=(0,-19.5,0); aim(c,(0,0,0))
    return at
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); w,spp=int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None; done=0
    for job in sys.argv[1].split(','):
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w if SQ else w*9//16,spp,BACK); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.cycles.max_bounces=5; f=globals()[n](); T=time.time()
        if SQ: s.camera.data.lens*=float(SQ)
        if test=='track':
            r={}
            for i in range(41):
                f(i/40); bpy.context.view_layer.update()
                for a,p in getattr(f,'anchors',{}).items(): v=wcv(s,s.camera,Vector(p)); W,H=(1080,1080) if SQ else (1280,720); r.setdefault(a,[]).append([round(v[0]*W,1),round(H-v[1]*H,1)])
            json.dump(r,open(HERE+('u' if SQ else 'k')+'track-'+n+'.json','w')); continue
        fr=[float(x) for x in test.split(',')] if test else [i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/{"q" if SQ else "k"}-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); done+=1
                if done>=60 and not test: sys.exit(3)
        print(n,len(fr),round(time.time()-T,1),flush=True)
