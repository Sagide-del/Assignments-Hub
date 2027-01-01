"""3D pictures for the organic chemistry series (1 unit = 1 angstrom for molecules)."""
import sys; import chem; from chem import *; from gen2 import cool, motes, drift
from mathutils import Euler
SQ=os.environ.get('SQ'); OUT=HERE+('osq/' if SQ else 'ofr/')
BG=dict(tower=('#4a3413','#0b0703'),crack=('#4a3413','#0b0703'),branch=('#3b2a66','#0a0616'),lab=('#0f5563','#030c10'),flames=('#4b1f16','#0d0403'),subst=('#4b1f16','#0d0403'),purple=('#4b1f16','#0d0403'),ferment=('#4f4113','#0c0902'),etoh=('#4f4113','#0c0902'),dichro=('#4f4113','#0c0902'),etac=('#5b1d3a','#10040a'),fizz=('#5b1d3a','#10040a'),ester=('#5b1d3a','#10040a'),suds=('#0e5a80','#030c14'),micelle=('#0e5a80','#030c14'),poly=('#14564a','#030f0c'),goods=('#14564a','#030f0c'))
RR={'C':.40,'H':.27,'O':.38,'L':.46,'hO':.38,'hH':.27,'hC':.40}
def pal():
    M=Mats(); g=lambda n,c,e=.0:solid(n,c,.22,coat=1,emit=e)
    return {'C':M.C,'H':M.H,'O':g('O','#e0231c',.06),'L':g('L','#35b04a',.05),'s':M.s,'m':M.m}
class Re:
    """Atoms (element, start, end, delay) and bonds (i, j, order, 'both'|'before'|'after'). q from 0 to 1 carries out the change."""
    def __init__(s,A,B,lo=.34,hi=.62):
        s.M=pal(); s.A=[(a+(a[1],0))[:4] if len(a)==2 else (a+(0,))[:4] for a in A]; s.o=[ball(RR[a[0]],s.M[a[0]]) for a in s.A]; s.B=[(i,j,k,w,[stick(s.M['m' if k>1 else 's']) for _ in range(k)]) for i,j,k,w in B]; s.lo,s.hi=lo,hi
    def __call__(s,t,rot=(0,0,0),at=(0,0,0),k=1,arc=.5,inn=1):
        E=Euler(rot).to_matrix(); at=V(at); P=[]; Q=[]
        for (e,a,b,d),o in zip(s.A,s.o):
            q=seg(t,s.lo+d,s.hi+d); a,b=V(a),V(b); p=a.lerp(b,q)+V((0,-arc*math.sin(pi*q)*((b-a).length>1.2),0)); P.append(at+E@(p*k)); Q.append(q); o.location=P[-1]; o.scale=(max(.0001,RR[e]*k*inn),)*3
        for i,j,m,w,S in s.B:
            q=max(Q[i],Q[j]) if s.A[i][3]!=s.A[j][3] else Q[i]; g={'both':1,'before':1-cl(q/.35),'after':cl((min(Q[i],Q[j])-.65)/.35)}[w]; a,b=P[i],P[j]; d=(b-a).normalized(); u=E@V((0,0,1)); u=u if abs(d.dot(u))<.8 else E@V((1,0,0)); off=u_(u-d*d.dot(u))
            for n,o in enumerate(S): z=off*k*(n-(m-1)/2)*.30; lay(o,a+z,b+z,ST*k*inn*g)
        return P
def me(c,frm,n=3,turn=0,f=None):
    """Hydrogens on a carbon at c joined to frm (and to f when n is 2)."""
    c,frm=V(c),V(frm)
    if n==2: a,b=u_(frm-c),u_(V(f)-c); bi=u_(-(a+b)); y=u_(a.cross(b)); return [c+(bi*.58+y*q*.816)*1.09 for q in(1,-1)]
    w=u_(c-frm); up=u_(V((0,1,0)).cross(w)); return [c+(w*.333+(up*math.cos(z)+V((0,1,0))*math.sin(z))*.943)*1.09 for z in(math.radians(q+turn) for q in(0,120,240))]
def ETHENE(at=(0,0,0),a=0): E=Euler((0,a,0)).to_matrix(); return [V(at)+E@V(p) for p in((-.67,0,0),(.67,0,0),(-1.24,0,.93),(-1.24,0,-.93),(1.24,0,.93),(1.24,0,-.93))]
def film3(f,lo=-.10,hi=.10,r=12,h=(.6,.3),at=(0,0,0)):
    c=camera((0,-8,0),at,50); return lambda t:(f(t),orbit(c,at,r-.05*r*ease(t),lo,hi,h[0],h[1],t))
# ---------- molecules
def crack():
    lamps(1.3); n=6 if SQ else 10; a,b=mol(n); C=[p for e,p in a if e=='C']; Hs=[(p,next(i for i,j,_ in b if j==q)) for q,(e,p) in enumerate(a) if e=='H']; sh=V((-1.25,0,0)); X=C[-1]+V((1.35,0,.3)); N=ETHENE(X,-.5); A=[('C',p,p+sh) for p in C[:-2]]+[('C',C[-2],N[0]),('C',C[-1],N[1])]; B=[(i,i+1,1,'both') for i in range(n-3)]+[(n-3,n-2,1,'before'),(n-2,n-1,1,'before'),(n-2,n-1,2,'after')]; c9=[2,3]; c10=[4,5]
    for p,i in Hs:
        k=len(A)
        if i<n-2: A.append(('H',p,p+sh)); B.append((i,k,1,'both'))
        elif i==n-2: A.append(('H',p,N[c9.pop()])); B.append((i,k,1,'both'))
        elif c10: A.append(('H',p,N[c10.pop()])); B.append((i,k,1,'both'))
        else: A.append(('H',p,C[-3]+sh+u_(C[-2]-C[-3])*1.09)); B+=[(i,k,1,'before'),(n-3,k,1,'after')]
    m=Re(A,B,.40,.66)
    def f(t): s=seg(t,.08,.38)*(1-seg(t,.40,.46)); m(t,(.2+.05*s*math.sin(t*240),.02*s*math.sin(t*300),-.12+.24*t),(-.1,0,.03*s*math.sin(t*330)))
    return film3(f,-.10,.10,24.5 if not SQ else 17,(1.0,.5),(1.15,0,0))
def branch():
    lamps(1.3); a,b=mol(4); L=V((-3.1,0,0)) if not SQ else V((0,0,1.75)); D=V((3.1,0,-.25)) if not SQ else V((0,0,-1.9)); x=Re([(e,p) for e,p in a],[(i,j,1,'both') for i,j,_ in b]); T=[V((math.cos(z)*.943,math.sin(z)*.943,-.333))*1.54 for z in(math.radians(q) for q in(200,320,80))]; A=[('C',V((0,0,0)))]+[('C',p) for p in T]+[('H',V((0,0,1.09)))]; B=[(0,i,1,'both') for i in(1,2,3,4)]
    for i,p in enumerate(T):
        w=u_(p); up=u_(V((0,0,1))-w*w.z); y=w.cross(up)
        for q in(0,120,240): z=math.radians(q); B.append((i+1,len(A),1,'both')); A.append(('H',p+(w*.333+(up*math.cos(z)+y*math.sin(z))*.943)*1.09))
    y=Re(A,B); return film3(lambda t:(x(0,(.2,0,-.25+.5*t),L,inn=.0001+seg(t,0,.14)),y(0,(.28,0,-.3+.9*t),D,1.0,inn=.0001+seg(t,.34,.48))),-.05,.05,19 if not SQ else 14,(.7,.4))
def subst():
    lamps(1.2); d=[V(p) for p in((.943,0,.333),(-.471,.816,.333),(-.471,-.816,.333),(0,0,-1))]; d=[V((.943,0,-.333)),V((0,0,1)),V((-.471,.816,-.333)),V((-.471,-.816,-.333))]; o=V((-1.9,0,0)); o2=V((-2.3,0,0)); R_=V((3.0,0,.3))
    A=[('C',o,o2)]+[('H',o+d[0]*1.09,R_+V((-.65,0,-.1)))]+[('H',o+p*1.09,o2+p*1.09) for p in d[1:]]+[('L',V((2.0,0,.5)),o2+d[0]*1.77),('L',V((3.95,0,.9)),R_+V((.62,0,.1)))]
    m=Re(A,[(0,1,1,'before'),(0,2,1,'both'),(0,3,1,'both'),(0,4,1,'both'),(5,6,1,'before'),(0,5,1,'after'),(1,6,1,'after')],.36,.64); return film3(lambda t:m(t,(.14,0,-.10+.2*t),arc=1.5),-.08,.08,13.6 if not SQ else 14.5,(.6,.3),(.55,0,0))
def hotgroup(A,B,hot,at,r):
    """One molecule, with a soft lime halo round its functional group."""
    lamps(1.1); m=Re(A,B); h=blob('halo',(0,0,0),1,film('halo',LIME,'#f4ffb0',clear=.985,glow=.45,rough=.3,edge=.10),sub=5)
    def f(t): P=m(0,(.14,0,-.30+.6*t),at); c=sum((P[i] for i in hot),V())/len(hot); k=seg(t,.30,.45)*(1+.05*math.sin(t*30)); h.location=c; h.scale=((1.18 if len(hot)==2 else 1.75)*k+.0001,1.1*k+.0001,(1.0 if len(hot)==2 else 1.6)*k+.0001)
    return film3(f,-.10,.10,r,(.6,.3))
def etoh():
    C1,C2=V((-1.55,0,-.35)),V((-.25,0,.47)); O=V((.95,0,-.28)); A=[('C',C1),('C',C2),('O',O),('H',O+V((.78,0,.56)))]; B=[(0,1,1,'both'),(1,2,1,'both'),(2,3,1,'both')]
    for p in me(C1,C2): B.append((0,len(A),1,'both')); A.append(('H',p))
    for p in me(C2,C1,2,f=O): B.append((1,len(A),1,'both')); A.append(('H',p))
    return hotgroup(A,B,[2,3],(0,0,0),8.2)
def etac():
    C1,C2=V((-1.55,0,-.35)),V((-.15,0,.25)); O1=V((.05,0,1.45)); O2=V((.95,0,-.55)); A=[('C',C1),('C',C2),('O',O1),('O',O2),('H',O2+V((.83,0,.48)))]; B=[(0,1,1,'both'),(1,2,2,'both'),(1,3,1,'both'),(3,4,1,'both')]
    for p in me(C1,C2): B.append((0,len(A),1,'both')); A.append(('H',p))
    m=hotgroup(A,B,[1,2,3,4],(0,0,-.35),8.6); return m
def ester():
    lamps(1.3); Cm,Cc,O,Oh,Hh=map(V,((-3.0,0,-.35),(-1.62,0,.25),(-1.55,0,1.47),(-.45,0,-.45),(.38,0,.02))); O2,H2,Ca,Cb=map(V,((2.35,0,-.35),(1.62,0,.28),(3.62,0,.35),(4.85,0,-.5))); s=V((1.0,0,0)); e2=Oh+s; eA,eB=e2+V((1.25,0,.72)),e2+V((2.5,0,-.13)); w=V((.9,0,2.9)) if not SQ else V((0,0,3.0)); S=V((-.9,0,0)); z=lambda p:p+S
    A=[('C',z(Cm),z(Cm+s)),('C',z(Cc),z(Cc+s)),('O',z(O),z(O+s)),('O',z(Oh),z(w+V((.4,0,0)))),('H',z(Hh),z(w+V((1.18,0,-.55)))),('O',z(O2),z(e2)),('H',z(H2),z(w+V((-.38,0,-.55)))),('C',z(Ca),z(eA)),('C',z(Cb),z(eB))]; B=[(0,1,1,'both'),(1,2,2,'both'),(1,3,1,'before'),(3,4,1,'both'),(5,6,1,'before'),(5,7,1,'both'),(7,8,1,'both'),(1,5,1,'after'),(3,6,1,'after')]
    for p in me(Cm,Cc): B.append((0,len(A),1,'both')); A.append(('H',z(p),z(p+s)))
    for p,q in zip(me(Ca,O2,2,f=Cb),me(eA,e2,2,f=eB)): B.append((7,len(A),1,'both')); A.append(('H',z(p),z(q)))
    for p,q in zip(me(Cb,Ca),me(eB,eA)): B.append((8,len(A),1,'both')); A.append(('H',z(p),z(q)))
    m=Re(A,B,.38,.66); return film3(lambda t:m(t,(.10,0,-.08+.16*t),arc=1.0),-.06,.06,14.5 if not SQ else 14,(.6,.3),(0,0,.75))
def poly():
    lamps(1.5); n=4 if SQ else 6; a,b=mol(2*n); C=[p for e,p in a[:2*n]]; g=R(4); A=[];B=[]; W=C[-1].x-C[0].x
    for u in range(n):
        c0,c1=C[2*u],C[2*u+1]; mid=V(((u-(n-1)/2)*(W/n+1.35),g.uniform(-.5,.9),(1 if u%2 else -1)*(1.35 if not SQ else 1.7))); E0=ETHENE(mid,g.uniform(-.5,.5)); k=len(A); d=.055*u if not SQ else .08*u; A+=[('C',E0[0],c0,d),('C',E0[1],c1,d)]; B+=[(k,k+1,2,'before'),(k,k+1,1,'after')]
        for c,i,H0 in((c0,2*u,(2,3)),(c1,2*u+1,(4,5))):
            hs=[p for q,(e,p) in enumerate(a) if e=='H' and next(x for x,y,_ in b if y==q)==i][:2] if 0<i<2*n-1 else None
            if hs is None: nb=C[1] if i==0 else C[-2]; f=c+u_(c-nb)+V((0,0,-.4 if (c.z>0)==(i==0) else .4)); f=c+V((u_(c-nb).x,0,-u_(c-nb).z)); hs=me(c,nb,2,f=f)
            for q,p in zip(H0,hs): B.append((k+(i%2),len(A),1,'both')); A.append(('H',E0[q],p,d))
        if u: B.append((k-5,k,1,'after'))
    m=Re(A,B,.22,.42); return film3(lambda t:m(t,(.18,0,-.06+.12*t),arc=.3),-.10,.08,(25 if not SQ else 19.5),(1.2,.6))
# ---------- apparatus
GL=lambda:film('gl','#bfe6f2','#ffffff',clear=.94,glow=.10,rough=.05,edge=.28)
def liq(n,col,a=.45,b=.9,glow=.12):
    m=film(n,col,col,clear=1-a,glow=glow,rough=.12,edge=.35); return m
def paint(m,col):
    for x in m.node_tree.nodes:
        if x.type=='MIX': x.inputs[6].default_value=x.inputs[7].default_value=tuple(col)
LERP=lambda a,b,k:tuple(np.array(rgb(a))*(1-k)+np.array(rgb(b))*k)
def bubbles(n,seed=3,r=(.03,.07)): g=R(seed); m=film('bb','#eefaff','#ffffff',clear=.85,glow=.7,rough=.05,edge=.24); return [(blob('b',(0,0,0),.0001,m,sub=2),g.random(),g.uniform(0,6),g.uniform(*r)) for _ in range(n)]
def rise_(B,x,z0,z1,w0,w1,t,on=1,sp=3,y=0):
    for o,a,h,r in B: u=(a+t*sp)%1; w=w0+(w1-w0)*u; o.location=(x+w*math.cos(h+u*4),y+w*math.sin(h+u*4),z0+(z1-z0)*u); o.scale=(max(.0001,r*(.6+.5*u)*on*cl((1-u)/.07)*cl(u/.05)),)*3
def flame(x,y,z,k,outer,inner,e=(3,14)):
    p=[(.10,0),(.17,.12),(.22,.35),(.17,.75),(.07,1.15),(0,1.35)]; A=lathe('fo',[(a*k,b*k) for a,b in p],film('fo'+outer,outer,outer,clear=.35,glow=e[0],rough=.6,edge=.5),40); I=lathe('fi',[(a*k*.55,b*k*.52) for a,b in p],film('fi'+inner,inner,inner,clear=.15,glow=e[1],rough=.6,edge=.5),40)
    for o in(A,I): o.location=(x,y,z)
    def f(t,s=1):
        for o in(A,I): o.scale=(s,s,s*(1+.05*math.sin(t*61)+.035*math.sin(t*97+x))); o.rotation_euler=(.03*math.sin(t*40+x),.04*math.sin(t*33+x),0)
    return f
def burner(x,y,z):
    me_=solid('bm','#aeb7bf',.25,metal=1); ba=solid('bb_','#274a63',.35,coat=.6); a=lathe('bt',[(.10,.18),(.17,.20),(.17,1.5),(.20,1.52),(.20,1.68),(.13,1.68),(.12,.3)],me_,40); b=lathe('bb',[(0,0),(.62,0),(.62,.08),(.28,.2),(.17,.24),(0,.24)],ba,48); c=lathe('bc',[(.17,.36),(.25,.36),(.25,.6),(.17,.6)],ba,40)
    for o in(a,b,c): o.location=(x,y,z)
def floor(z,col='#0b2a33'):
    m=bpy.data.materials.new('fl'); m.use_nodes=True; T=m.node_tree; T.nodes.clear(); N=T.nodes.new; Lk=T.links.new; ou=N('ShaderNodeOutputMaterial'); mx=N('ShaderNodeMixShader'); tr=N('ShaderNodeBsdfTransparent'); pr=N('ShaderNodeBsdfPrincipled'); pr.inputs['Base Color'].default_value=rgb(col); pr.inputs['Roughness'].default_value=.35; tc=N('ShaderNodeTexCoord'); ln=N('ShaderNodeVectorMath'); ln.operation='LENGTH'; mr=N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=2.4; mr.inputs['From Max'].default_value=6.2; mr.inputs['To Min'].default_value=.9; mr.inputs['To Max'].default_value=0; Lk(tc.outputs['Object'],ln.inputs[0]); Lk(ln.outputs['Value'],mr.inputs[0]); Lk(mr.outputs[0],mx.inputs[0]); Lk(tr.outputs[0],mx.inputs[1]); Lk(pr.outputs[0],mx.inputs[2]); Lk(mx.outputs[0],ou.inputs[0]); bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,z)); bpy.context.object.data.materials.append(m)
def tower():
    cool(1.15); light((0,-2,-4.2),60,2,'#ff7a1e',(0,0,-2)); gl=film('sh','#cfdbe4','#ffffff',clear=.90,glow=.10,rough=.1,edge=.30); me_=solid('tr','#c4ccd3',.3,metal=.9); H=3.3; Z=[-2.35,-1.15,.05,1.25,2.45]; COL=['#3a2a1e','#a8571a','#e8a02c','#ffe06a','#a6e3ff']; RD=[.17,.145,.12,.10,.075]; fl=[solid('q%d'%i,c,.22,coat=1,emit=.10 if i else .02) for i,c in enumerate(COL)]
    lathe('col',[(0,-H),(1.2,-H),(1.35,-H+.12),(1.35,H-.5),(1.1,H-.1),(.35,H+.1),(0,H+.1)],gl,80); hot=lathe('hot',[(0,-H+.03),(1.15,-H+.03),(1.2,-H+.16),(0,-H+.2)],solid('hot','#ff6a1a',.5,emit=1.6),60)
    for z in Z:
        o=ring('t',[(1.33*math.cos(a),1.33*math.sin(a)) for a in np.linspace(0,2*pi,48,endpoint=False)],[(.62*math.cos(a),.62*math.sin(a)) for a in np.linspace(0,2*pi,48,endpoint=False)],z-.30,z-.25,me_,.01)
        sweep('p',lambda q,z=z:np.array([1.3+1.75*q,-.1,z-.08-.25*q*q]),lambda q:.20,gl,30,24)
    sweep('in',lambda q:np.array([-3.4+2.1*q,-.1,-2.75]),lambda q:.22,gl,20,24)
    for z in(-2.0,0,2.0): o=lathe('b',[(1.36,z-.05),(1.42,z-.05),(1.42,z+.05),(1.36,z+.05)],me_,70)
    g=R(7); P=[]
    for i in range(5):
        for _ in range([16,18,18,18,20][i]): P.append((ball(RD[i],fl[i]),i,g.random(),g.uniform(0,6),g.uniform(.15,.95)))
    c=camera((0,-9,0),(0,0,0),50)
    def at(t):
        for o,i,a,h,w in P:
            u=(a+t*1.35)%1; z1=Z[i]-.08; lift=.10+.13*i
            if u<.14: q=u/.14; p=V((-3.4+2.5*q,-.1,-2.75)); 
            elif u<.14+lift+.25: q=(u-.14)/(lift+.25); p=V((-.9+.9*ease(q)+w*math.cos(h+q*5)*q,w*math.sin(h+q*5)*.9*q-.1,-2.75+(z1+2.75)*q)); e=ease(cl((q-.82)/.18)); p=p.lerp(V((1.1,-.1,z1)),e)
            else: q=cl((u-.39-lift)/(.61-lift)); p=V((1.1+2.0*q,-.1,z1-.25*q*q))
            o.location=p; o.scale=(RD[i]*cl(u/.03)*cl((1-u)/.05)+.0001,)*3
        q=ease(t); S=1 if not SQ else 1.0; c.location=mix((.5,-11.5,-1.6),(.1,-21.5,.9),q); aim(c,mix((.2,0,-1.6),(.2,0,0),q))
    return at
def lab():
    cool(1.15); floor(-2.3,'#0c3a45'); gl=GL(); S=.72 if SQ else 1; x0,x1=(-2.7,2.3) if not SQ else (-1.75,1.55)
    fk=lathe('fk',[(0,-.95),(.5,-.82),(.9,-.35),(.98,.05),(.75,.55),(.36,.9),(.30,1.15),(.30,1.75),(.36,1.8)],gl,80); fk.location=(x0,0,.35); lq=lathe('lq',[(0,-.90),(.47,-.78),(.85,-.33),(.92,-.05),(0,-.05)],liq('lq','#f1c65a',.55),64); lq.location=(x0,0,.35); cork=lathe('ck',[(0,1.6),(.28,1.6),(.33,1.95),(0,1.95)],solid('ck','#b98a55',.7,bump=.2,scale=12),40); cork.location=(x0,0,.35)
    burner(x0,0,-2.3); fm=flame(x0,0,-.62,.62,'#2f7dff','#bfe6ff')
    tri=solid('tri','#8d979f',.35,metal=.9); rg=sweep('rg',lambda q:np.array([x0+.62*math.cos(2*pi*q),.62*math.sin(2*pi*q),-.42]),lambda q:.045,tri,60,12)
    for a in(.5,2.6,4.7): s=stick(tri); lay(s,V((x0+.62*math.cos(a),.62*math.sin(a),-.42)),V((x0+.98*math.cos(a),.98*math.sin(a),-2.3)),.04)
    wx=1.45 if not SQ else 1.15; wt=liq('wt','#4fb4e0',.34,glow=.10)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x1,0,-1.45)); o=bpy.context.object; o.scale=(wx*2,1.9,1.5); o.data.materials.append(wt); mod(o,'BEVEL',width=.05,segments=3); bpy.ops.mesh.primitive_cube_add(size=1,location=(x1,0,-1.3)); o=bpy.context.object; o.scale=(wx*2+.1,2.0,1.9); o.data.materials.append(gl); mod(o,'BEVEL',width=.05,segments=3)
    jx=x1+.35; lathe_j=lathe('jr',[(.56,-1.55),(.50,-1.5),(.50,1.2),(.44,1.32),(0,1.34)],gl,64); lathe_j.location=(jx,0,0); jw=lathe('jw',[(0,0),(.47,0),(.47,1),(0,1)],liq('jw','#4fb4e0',.5),64); jw.location=(jx,0,-1.5)
    dt=sweep('dt',spline([(x0,0,1.9),(x0,0,2.5),(x0+.25,0,2.85),(x0+.8,0,2.85),((x0+x1)/2-.1,0,2.1),(x1-wx-.05+.25,0,.1),(x1-wx+.35,0,-1.5),(x1-wx+.65,0,-1.95),(jx-.3,0,-1.98),(jx,0,-1.75)]),lambda q:.085,gl,120,20)
    B=bubbles(26,3,(.05,.09)); F=bubbles(30,8); c=camera((0,-9,0),(0,0,0),50)
    def at(t):
        fm(t); k=seg(t,.10,.95); h=2.75-2.05*k; jw.scale=(1,1,h); rise_(B,jx,-1.68,-1.5+h,.05,.28,t,seg(t,.05,.12),4); rise_(F,x0,-.45,.30,.15,.62,t,1,4)
        orbit(c,(-.15,0,.15),14.4 if not SQ else 12.6,-.16,.10,1.5,.7,t)
    return at
def flames():
    cool(.9); floor(-2.2,'#2a120c'); X=(-1.9,1.9) if not SQ else (-1.3,1.3); [burner(x,0,-2.2) for x in X]; a=flame(X[0],0,-.50,1.25,'#1f5cff','#6fd0ff',(1.6,5)); b=flame(X[1],0,-.50,1.55,'#ff8c00','#ffd23c',(1.1,2.6)); sm=film('sm','#15100e','#241b18',clear=.55,glow=0,rough=1,edge=.6); g=R(2); S=[(blob('s',(0,0,0),.0001,sm,wob=.25,seed=i,sub=3),g.random(),g.uniform(0,6)) for i in range(26)]; c=camera((0,-9,0),(0,0,0),50)
    def at(t):
        a(t); b(t*.8)
        for o,h,w in S: u=(h+t*1.5)%1; o.location=(X[1]+(.05+.45*u)*math.cos(w+u*3),.3*math.sin(w+u*3),1.25+2.6*u); o.scale=(.10+.42*u,)*3 if u<.97 else (.0001,)*3
        orbit(c,(0,0,.75),14.6,-.16,.14,.9,.3,t)
    return at
def ferment():
    cool(1.2); floor(-1.95,'#3a2c0c'); gl=GL(); x0,x1=(-1.5,2.0) if not SQ else (-.95,1.75); f=lathe('f',[(0,-1.9),(1.45,-1.9),(1.6,-1.75),(1.5,-1.4),(.52,.75),(.45,1.0),(.45,1.6),(.53,1.68)],gl,80); f.location=(x0,0,0); m=liq('mash','#d9b25a',.92,glow=.05); q=lathe('m',[(0,-1.84),(1.4,-1.84),(1.53,-1.73),(1.44,-1.4),(1.02,-.45),(0,-.45)],m,70); q.location=(x0,0,0)
    fo=solid('foam','#f6e6bd',.6,sss=.5,coat=.3); g=R(9); FO=[(blob('fo',(0,0,0),.1,fo,sub=3),g.uniform(0,6.28),math.sqrt(g.random())*.92,g.uniform(.07,.17),g.uniform(0,6)) for _ in range(60)]; ck=lathe('ck',[(0,1.45),(.43,1.45),(.50,1.85),(0,1.85)],solid('ck','#b98a55',.7,bump=.2,scale=12),40); ck.location=(x0,0,0)
    tb=lathe('tb',[(0,-1.9),(.25,-1.86),(.46,-1.65),(.52,-1.4),(.52,.9),(.58,.98)],gl,60); tb.location=(x1,0,0); lw=liq('lw','#cfeaf5',.30); L=lathe('l',[(0,-1.84),(.22,-1.80),(.42,-1.62),(.475,-1.38),(.475,-.1),(0,-.1)],lw,60); L.location=(x1,0,0); mr=next(n for n in lw.node_tree.nodes if n.type=='MAP_RANGE')
    sweep('d',spline([(x0,0,1.2),(x0,0,2.1),(x0+.3,0,2.45),(x0+.9,0,2.5),(x1-.45,0,2.4),(x1-.05,0,2.0),(x1,0,1.0),(x1,0,-1.5)]),lambda q:.08,gl,100,20); B=bubbles(40,5,(.035,.08)); D=bubbles(16,6,(.05,.08)); c=camera((0,-9,0),(0,0,0),50)
    def at(t):
        rise_(B,x0,-1.7,-.45,.9,.75,t,1,3); rise_(D,x1,-1.45,-.12,.05,.25,t,1,4); k=seg(t,.30,.85); paint(lw,LERP('#cfeaf5','#ffffff',k)); mr.inputs['To Min'].default_value=.25+.62*k
        for o,a,r,s,h in FO: o.location=(x0+r*math.cos(a+t*.4),r*math.sin(a+t*.4),-.42+.04*math.sin(h+t*12)); o.scale=(s*(1+.15*math.sin(h+t*16)),)*3
        orbit(c,(.15,0,.2),13.2 if not SQ else 12.6,-.16,.12,1.3,.5,t)
    return at
def tubex(c0,c1,stay=True,lo=.30,hi=.80,kind=None):
    lamps(1.2); gl=GL(); X=(-1.25,1.25); wd=solid('wd','#b7834e',.5,bump=.15,scale=6,color2='#a06f3e',coat=.2); Q=[]
    for i,x in enumerate(X):
        o=lathe('tb',[(0,-1.9),(.22,-1.86),(.42,-1.70),(.52,-1.45),(.52,-.5),(.52,1.72),(.58,1.80),(.62,1.80)],gl,64); o.location=(x,0,0); m=liq('q%d'%i,c0,.80 if not kind else .10); l=lathe('lq',[(0,-1.84),(.20,-1.80),(.38,-1.66),(.475,-1.43),(.475,.55),(0,.55)],m,64); l.location=(x,0,0); Q.append(m)
    for z in(1.15,-1.05): bpy.ops.mesh.primitive_cube_add(size=1,location=(0,.86,z)); o=bpy.context.object; o.scale=(4.6,.34,.24); o.data.materials.append(wd); mod(o,'BEVEL',width=.05,segments=3)
    BB=[]
    if kind:
        mg=solid('mg','#d5dade',.3,metal=.9); rb=sweep('rb',spline([(X[0]-.05,0,-1.6),(X[0]+.16,0,-1.2),(X[0]-.14,0,-.8),(X[0]+.12,0,-.4),(X[0]-.02,0,0)]),lambda q:.05,mg,60,10); ch=solid('ch','#f4efe2',.7,bump=.3,scale=9); g=R(3); [blob('c',(X[1]+g.uniform(-.22,.22),g.uniform(-.2,.2),-1.62+.17*i),g.uniform(.13,.19),ch,wob=.3,seed=i,sub=3) for i in range(6)]; BB=[bubbles(55,4,(.03,.065)),bubbles(60,7,(.035,.075))]
    c=camera((0,-9,0),(0,0,0),50); mr=[next(n for n in m.node_tree.nodes if n.type=='MAP_RANGE') for m in Q]
    def at(t):
        if not kind:
            k=seg(t,lo,hi); paint(Q[1],LERP(c0,c1,k)); mr[1].inputs['To Min'].default_value=.80-(.66*k if c1=='#eef7fa' else 0)
        for i,B in enumerate(BB): rise_(B,X[i],-1.5,.55,.22,.36,t,seg(t,.04,.12),5)
        orbit(c,(0,0,0),12.9 if not SQ else 11.8,-.14,.10,.9,.4,t)
    return at
purple=lambda:tubex('#8a1fa0','#eef7fa'); dichro=lambda:tubex('#f07a10','#2f9e5b'); fizz=lambda:tubex('#dcf0f8','#dcf0f8',kind=1)
def suds():
    light((-5,-7,7),900,5,'#fff6ea'); light((7,-5,1),420,4,'#cfe4ff'); light((0,7,4),950,6,'#dfeaff'); floor(-1.35,'#0c4562'); sp_=solid('sp','#a9dc8a',.35,sss=.5,coat=.7); n=outline(1.75,1.05,5,80); o=plate('bar',n,-1.3,-.35,sp_,.28); o.rotation_euler=(0,0,.25); ins=plate('in',outline(1.2,.62,5,80),-.36,-.33,solid('i','#8cc76d',.4,sss=.4,coat=.6),.02); ins.rotation_euler=(0,0,.25)
    g=R(11); M=[film('s%d'%i,a,b,clear=.965,glow=.30,rough=.03,edge=.20) for i,(a,b) in enumerate([('#ff9fd6','#9fe8ff'),('#9fd8ff','#ffe6a0'),('#b9ffcf','#ffb0e6')])]; Y=[(blob('y',(0,0,0),.1,M[i%3],sub=5),g.uniform(-4.6,4.6) if not SQ else g.uniform(-2.8,2.8),g.uniform(-1.6,3),g.random(),g.uniform(.14,.62),g.uniform(0,6)) for i in range(34)]; S=[blob('z',(1.9*math.cos(a)*q,1.3*math.sin(a)*q-.1,-1.22+.12*w),.10+.16*w,M[j%3],sub=4) for j,(a,q,w) in enumerate((g.uniform(0,6.28),g.uniform(.85,1.2),g.random()) for _ in range(60))]; c=camera((0,-9,0),(0,0,0),50,f=3.2)
    def at(t):
        for o,x,y,a,r,h in Y: u=(a+t*.42)%1; o.location=(x+.25*math.sin(h+t*5),y,-1.3+5.4*u); o.scale=(max(.0001,r*cl(u/.12)*cl((1-u)/.06)),)*3
        orbit(c,(0,0,.15),11.2,-.22,.18,2.1,1.2,t); c.data.dof.focus_distance=10.6
    return at
def micelle():
    cool(1.15); light((0,-4,7),260,3,'#ffffff'); cl_=solid('cloth','#4d8fc2',.85,bump=.9,scale=34,color2='#3b78aa'); N=90; G=np.zeros((N,N,3)); 
    for i in range(N):
        for j in range(N): x=(j/(N-1)-.5)*16; y=(i/(N-1)-.5)*13; G[i,j]=(x,y,-2.15+.05*math.sin(x*9)*math.sin(y*9)+.10*math.sin(x*.9+y*.5))
    grid('cl',G,cl_); gr=blob('gr',(0,0,0),1,film('gr','#e8a416','#ffd66a',clear=.42,glow=.18,rough=.2,edge=.4),wob=.05,sub=5); hd=solid('hd','#3fc3ff',.25,coat=1,emit=.12); tl_=solid('tl','#f4e7c4',.4,coat=.4); K=110 if not SQ else 90; g=R(5); X=[]; hb=ball(.15,hd); hb.location=(0,0,-99); w0=sweep('w',lambda q:np.array([.05*math.sin(q*18),0,-1.05*q]),lambda q:.038,tl_,26,8); w0.location=(0,0,-99)
    for i in range(K): z=1-2*(i+.5)/K; a=i*2.39996; r=math.sqrt(1-z*z); d=V((r*math.cos(a),r*math.sin(a),z)); X.append((copy(hb,(0,0,0)),copy(w0,(0,0,0)),d,g.uniform(0,.16),V((g.uniform(-4.5,4.5),g.uniform(-2.5,1.5),g.uniform(2.4,5))),g.uniform(0,6)))
    c=camera((0,-9,0),(0,0,0),50)
    def at(t):
        up=seg(t,.52,.92); rr=1.25; sq=1-.42*(1-up); ce=V((0,0,-1.55+2.0*up)); gr.location=ce; gr.scale=(rr*(1.18-.18*up),rr*(1.18-.18*up),rr*sq)
        for h,w,d,dl,s,ph in X:
            lowv=d.z<-.15; q=seg(t,.06+dl,.34+dl) if not lowv else seg(t,.54+dl,.72+dl); e=V((d.x*(1.18-.18*up),d.y*(1.18-.18*up),d.z*sq))*rr; n=u_(V((d.x,d.y,d.z/sq))); tg=ce+e+n*.40; st=s if not lowv else ce+e*1.9+V((0,0,.3)); p=st.lerp(tg,q)+V((.05*math.sin(ph+t*14),0,.05*math.cos(ph+t*12))); n=u_(u_(V((math.sin(ph),math.cos(ph),.6))).lerp(n,q)); k=1 if not lowv else cl(q*3); h.location=p; h.scale=(.15*k+.0001,)*3; w.location=p; w.rotation_mode='QUATERNION'; w.rotation_quaternion=n.to_track_quat('Z','Y'); w.scale=(k+.0001,)*3
        orbit(c,mix((0,0,-.55),(0,0,.1),ease(t)),11.0 if not SQ else 10.4,-.18,.16,2.4,1.0,t)
    return at
def goods():
    light((-5,-7,7),950,5,'#fff3e2',(0,0,1)); light((7,-5,3),400,4,'#8fd8ff',(0,0,1)); light((0,6,5),600,4,'#c8ff9a',(0,0,1)); floor(0,'#0d3b32'); ba=solid('ba','#e8571c',.3,coat=.5,sss=.15); b=lathe('ba',[(0,.06),(.80,.06),(.92,.12),(1.12,.62),(1.28,1.05),(1.42,1.08),(1.42,1.02),(1.32,.99),(1.17,.60),(.97,.16),(.8,.12),(0,.12)],ba); X=(2.5,-.2,0) if not SQ else (1.35,-.6,0); b.location=X
    bt=film('bt','#8fd6ff','#e6f8ff',clear=.72,glow=.10,rough=.08,edge=.35); o=lathe('bo',[(0,.05),(.42,.03),(.50,.12),(.50,.5),(.47,.56),(.50,.62),(.50,1.0),(.47,1.06),(.50,1.12),(.48,1.5),(.34,1.85),(.19,2.05),(.19,2.25)],bt); cap_=lathe('cp',[(0,2.18),(.23,2.18),(.23,2.44),(.20,2.47),(0,2.47)],solid('cp','#1f6fe0',.35,coat=.5)); 
    for q in(o,cap_): q.location=(.35,-.75,0) if not SQ else (-.15,-1.1,0)
    pv=solid('pv','#9aa4ab',.35,coat=.4); pts=lambda r:[(r*math.cos(a),r*math.sin(a)) for a in np.linspace(0,2*pi,56,endpoint=False)]
    for i,(x,h) in enumerate([(-.95,2.9),(-1.45,2.3),(-.55,1.9)]): r_=ring('pv',pts(.27),pts(.21),0,h,pv,.01); r_.location=(x if not SQ else x-.25,.75+.35*(i%2),0)
    ny=solid('ny','#f4c430',.5,bump=.6,scale=26,coat=.2); hx=-3.0 if not SQ else -1.55; hy=-.45 if not SQ else -1.0
    for i in range(6):
        bpy.ops.mesh.primitive_torus_add(major_radius=.88-.03*(i%2),minor_radius=.125,major_segments=90,minor_segments=18,location=(hx,hy,.14+.225*i),rotation=(.03*math.sin(i*2),.03*math.cos(i*3),0)); o=bpy.context.object; o.data.materials.append(ny); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
    c=camera((0,-9,3),(0,0,1),50)
    def at(t): c.location=mix((-2.4,-12.6,3.4),(.9,-11.4,2.6),ease(t)) if not SQ else mix((-1.2,-12.2,3.6),(.8,-11.2,3.0),ease(t)); aim(c,(0,0,1.15))
    return at
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); w,spp=int(sys.argv[2]),int(sys.argv[3]); test=sys.argv[4] if len(sys.argv)>4 else None; done=0
    for job in sys.argv[1].split(','):
        n,k=(job.split(':')+['0'])[:2]; k=int(k); reset(w,w if SQ else w*9//16,spp,BG[n]); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.cycles.max_bounces=5; f=globals()[n](); T=time.time()
        if SQ: s.camera.data.lens*=float(SQ)
        fr=[float(x) for x in test.split(',')] if test else [i/(k-1) for i in range(k)]
        for i,q in enumerate(fr):
            p=f'{HERE}tmp/{"oq" if SQ else "ow"}-{n}-{i}.png' if test else f'{OUT}{n}-{i:03d}.png'
            if test or not os.path.exists(p):
                f(q); shoot(p); done+=1
                if done>=60 and not test: sys.exit(3)
        print(n,len(fr),round(time.time()-T,1),flush=True)
