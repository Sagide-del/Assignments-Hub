"""3D pictures for the parents' guide to the STEM pathway."""
import sys; import org; from org import *; from mathutils import Matrix
OUT=HERE+('osq/' if SQ else 'ofr/')
BLUE,AMB,VIO='#4aa8ff','#ffb02e','#a97bff'
org.BG.update(compass=('#1b3f63','#050b14'),road=('#3a6f8f','#0a1a26'),kit=('#14564a','#030f0c'),bulb=('#5a4415','#0d0903'),phone=('#43307a','#0a0618'),hats=('#7a4a1c','#120903'),bags=('#1f4f6b','#050e16'))
def font(): return bpy.data.fonts.load(HERE+'film/osb.ttf')
def text(s,loc,size,mat,rot=(pi/2,0,0),depth=.012):
    d=bpy.data.curves.new('tx','FONT'); d.body=s; d.font=font(); d.size=size; d.align_x='CENTER'; d.align_y='CENTER'; d.extrude=depth; o=bpy.data.objects.new('tx',d); o.location=loc; o.rotation_euler=rot; d.materials.append(mat); bpy.context.collection.objects.link(o); return o
def box(w,d,h,mat,loc=(0,0,0),r=.08,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.data.transform(Matrix.Diagonal((w,d,h,1))); o.data.materials.append(mat); o.data.polygons.foreach_set('use_smooth',[True]*6); mod(o,'BEVEL',width=r,segments=5); mod(o,'WEIGHTED_NORMAL'); o.location=loc; o.rotation_euler=rot; return o
def tube(P,r,mat):
    d=bpy.data.curves.new('tb','CURVE'); d.dimensions='3D'; d.bevel_depth=r; d.bevel_resolution=6; d.resolution_u=12; s=d.splines.new('BEZIER'); s.bezier_points.add(len(P)-1)
    for b,p in zip(s.bezier_points,P): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    d.materials.append(mat); d.use_fill_caps=True; o=bpy.data.objects.new('tb',d); bpy.context.collection.objects.link(o); return o
def group(loc,objs,rot=(0,0,0)):
    e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent=e
    e.location=loc; e.rotation_euler=rot; return e
circ=lambda r,n=72:[(r*math.cos(a),r*math.sin(a)) for a in np.linspace(0,2*pi,n,endpoint=False)]
def gear(r,n,mat,h=.3,hole=.3):
    P=[]
    for i in range(n):
        for q,k in((-.32,.86),(-.20,1.05),(.20,1.05),(.32,.86)): a=2*pi*(i+q)/n; P.append((r*k*math.cos(a),r*k*math.sin(a)))
    a=ring('ge',P,[(r*hole*math.cos(math.atan2(y,x)),r*hole*math.sin(math.atan2(y,x))) for x,y in P],-h/2,h/2,mat,.03); b=ring('gr',circ(r*.72),circ(r*.58),-h/2-.04,h/2+.04,mat,.02); return [a,b]
def sun(at=(0,0,1)):
    light((-5,-7,7),950,5,'#fff3e2',at); light((7,-5,3),420,4,'#8fd8ff',at); light((0,6,5),650,4,'#ffe2a8',at)
def compass():
    sun((0,0,0)); br=solid('br','#d9a441',.22,metal=1,coat=.4); di=solid('di','#f4f1e6',.45); dk=solid('dk','#1b2733',.4); rd=solid('rd','#e0392f',.3,coat=.6); wh=solid('wh','#dfe6ea',.3,metal=.5); O=[]
    O+=[lathe('cc',[(0,-.35),(1.9,-.35),(2.25,-.2),(2.32,.05),(2.28,.22),(2.1,.26),(2.02,.16),(2.0,.02),(0,.02)],br),plate('dl',circ(2.0),.0,.035,di,.005)]
    for i,c in enumerate((LIME,BLUE,AMB)):
        a0=pi/2+(i-.5)*2*pi/3+.05; a=np.linspace(a0,a0+2*pi/3-.1,40); O.append(plate('se',[(1.86*math.cos(x),1.86*math.sin(x)) for x in a]+[(1.42*math.cos(x),1.42*math.sin(x)) for x in a[::-1]],.036,.075,solid('s%d'%i,c,.35,coat=.5),.01))
    for i in range(36):
        x=2*pi*i/36; L_=.20 if i%3==0 else .10; o=box(L_,.028,.02,dk,(1.27*math.cos(x),1.27*math.sin(x),.045),.004,(0,0,x)); O.append(o)
    nd=[plate('n1',[(0,1.5),(.17,0),(-.17,0)],.16,.21,rd,.012),plate('n2',[(0,-1.3),(-.17,0),(.17,0)],.16,.21,wh,.012),lathe('hb',[(0,.30),(.10,.29),(.15,.22),(.15,.10),(0,.10)],br,40)]; N=group((0,0,0),nd); O.append(N)
    O.append(lathe('gs',[(0,.42),(1.0,.40),(1.7,.33),(2.02,.22)],film('gs','#cfeaff','#ffffff',clear=.97,glow=.06,rough=.03,edge=.2)))
    O.append(ring('lp',circ(.42),circ(.28),-.07,.07,br,.04)); O[-1].location=(0,2.66,0); G=group((0,0,0),O,(math.radians(58),0,0)); M=motes(36,'#ffe2a8',(5,4,3)); c=camera((0,-9,1),(0,0,0),50)
    def f(t): N.rotation_euler=(0,0,2.6*math.exp(-3.2*t)*math.cos(17*t)+.04*math.sin(t*22)); G.rotation_euler=(math.radians(58),0,.10*math.sin(t*3)); drift(M,t); orbit(c,(0,0,.25),(12.2 if not SQ else 9.4)-.8*ease(t),-.22,.16,1.0,.5,t)
    return f
def road():
    light((-6,-8,9),1500,5,'#fff0d8',(0,0,1)); light((8,-4,5),600,5,'#9fdcff',(0,0,1)); light((0,9,7),900,7,'#ffe0a8',(0,4,1)); gr=solid('gr','#3f8f3a',.8,bump=.5,scale=14,color2='#5faf45'); rd=solid('rd','#48525c',.7,bump=.15,scale=40); ln=solid('ln','#f6f2df',.5); wd=solid('wd','#8a5a30',.6,bump=.4,scale=9,color2='#6f4522')
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=90,y_subdivisions=90,size=60); g=bpy.context.object; g.data.materials.append(gr)
    for v in g.data.vertices:
        x,y=v.co.x,v.co.y; v.co.z=-.06+cl((y-9)/16)*(2.2+1.6*noise.noise(V((x*.13,y*.13,2))))*1.2+.05*noise.noise(V((x*.5,y*.5,0)))
    g.data.polygons.foreach_set('use_smooth',[True]*len(g.data.polygons))
    def path(P,w,z):
        f=spline([(a,b) for a,b in P]); T=np.array([f(q) for q in np.linspace(0,1,60)]); d=np.gradient(T,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; n=np.stack([-d[:,1],d[:,0]],1); W=np.linspace(w[0],w[1],60)[:,None]; A,B=T+n*W,T-n*W; plate_=mesh('rd',[(*p,z) for p in A]+[(*p,z) for p in B],[(i,i+1,61+i,60+i) for i in range(59)],rd)
        for i in range(3 if len(P)==4 and P[0][1]<-5 else 27,57,6): m,e=T[i],T[i+2]; s=.05; k=n[i]*s; mesh('ln',[(*(m+k),z+.012),(*(e+k),z+.012),(*(e-k),z+.012),(*(m-k),z+.012)],[(3,2,1,0)],ln)
    x=1 if not SQ else .62; path([(0,-9),(0,-5),(0,-1.5),(0,.5)],(1.1,1.0),.0); path([(0,-1.2),(-.6*x,1.4),(-3.4*x,4.6),(-6.6*x,10)],(.9,.6),.004); path([(0,-1.2),(0,2),(.1,6),(0,11)],(.9,.6),.008); path([(0,-1.2),(.6*x,1.4),(3.4*x,4.6),(6.6*x,10)],(.9,.6),.006)
    px,py=(2.05,-1.6) if not SQ else (1.55,-1.2); lathe('po',[(0,0),(.13,0),(.13,3.9),(.10,4.0),(0,4.02)],wd,30).location=(px,py,0); S=[]
    for i,(s,c,z,r) in enumerate((('STEM',LIME,3.45,-.10),('Social Sciences',BLUE,2.72,.07),('Arts and Sports',AMB,1.99,-.04))):
        w,h=2.5,.56; L_=i==1; P=[(-w/2,-h/2),(w/2-.28,-h/2),(w/2,0),(w/2-.28,h/2),(-w/2,h/2)]; P=P if not L_ else [(-a,b) for a,b in P][::-1]; b=plate('bd',P,-.05,.05,solid('b%d'%i,c,.45,bump=.08,coat=.3),.025); b.rotation_euler=(pi/2,0,0); t=text(s,(.0 if not L_ else .06,-.055,0),.33 if s!='STEM' else .42,solid('tx','#101820',.5)); G=group((px+(.35 if not L_ else -.35),py-.20,z),[b,t],(0,0,r)); S.append((G,z))
    for i,(a,b,s) in enumerate(((-5.2,6.2,1.1),(-8,8.5,1.5),(6.4,7.4,1.25),(9.5,9.5,1.6),(-2.6,9.5,1.0),(3.1,10.2,1.1))):
        a*=x; lathe('tk',[(0,0),(.16*s,0),(.11*s,1.3*s),(0,1.35*s)],wd,20).location=(a,b,0)
        for j,(u,v,w) in enumerate(((0,0,1.9),(.55,.1,1.6),(-.5,-.1,1.55))): blob('tr',(a+u*s,b+v,w*s),(.8*s,.8*s,.62*s),gr,.35,2,i*3+j,4)
    c=camera((0,-10,3),(0,0,1),42 if not SQ else 40)
    def f(t):
        q=ease(t); c.location=V((-.5+.7*q,-11.6+1.0*q,2.6+.8*q)) if not SQ else V((-.4+.3*q,-11+1.2*q,2.6+.9*q)); aim(c,(.9 if not SQ else .5,0,1.95))
        for i,(G,z) in enumerate(S): k=seg(t,.06+.10*i,.22+.10*i); G.scale=(max(k,.0001),)*3; 
    return f
def kit():
    sun((0,0,1)); floor(0,'#0d3b32'); me_=solid('me','#c3ccd4',.25,metal=.9); go=solid('go','#e6a82e',.28,metal=.7,coat=.5); dk=solid('dk','#27323c',.35,coat=.4); po=solid('po','#c9623a',.6,bump=.1); so=solid('so','#3b2415',.9,bump=.8,scale=14); gr=solid('gr','#58b947',.45,coat=.3,sss=.1)
    # flask
    p=[(0,.03),(.72,.03),(.82,.12),(.78,.3),(.30,1.45),(.24,1.6),(.24,2.05),(.31,2.1)]; F=[lathe('fl',p,GL()),lathe('lq',[(0,.07),(.68,.07),(.76,.15),(.72,.3),(.50,.82),(0,.82)],liq('lq','#3aa5ff',.75,glow=.25))]; B=bubbles(16)
    fx_=(-2.75,-.3) if not SQ else (-1.5,-.9)
    for o in F: o.location=(*fx_,0)
    # laptop
    L_=[box(1.9,1.25,.09,me_,(0,0,.06),.04)]; sc=box(1.9,.07,1.25,dk,(0,.64,.72),.04,(-.18,0,0)); L_+=[sc]; scr=solid('sr','#0f2a3d',.3,emit=.5); s=box(1.74,.02,1.08,scr,(0,.595,.725),.01,(-.18,0,0)); L_.append(s)
    for i,(w,c) in enumerate(((.9,LIME),(.6,'#7cc8ff'),(1.1,'#ffffff'),(.5,AMB),(.8,LIME))): L_.append(box(w,.02,.06,solid('l%d'%i,c,.4,emit=1.6),(-.72+w/2,.57-.035*(i-2)*-1,1.06-.17*i),.008,(-.18,0,0)))
    for a in range(10):
        for b in range(4): L_.append(box(.13,.13,.03,dk,(-.72+.16*a,-.38+.16*b,.115),.012))
    G=group((-.55,.35,0) if not SQ else (.35,.9,0),L_,(0,0,.12)); G.scale=(1.15,)*3
    # gears
    g1=group((1.45,.1,1.02) if not SQ else (.15,-1.35,.62),gear(.82 if not SQ else .5,14,go,.26),(pi/2,0,0)); g2=group((2.42,.1,.55) if not SQ else (.77,-1.35,.38),gear(.45 if not SQ else .3,8,me_,.26),(pi/2,0,0))
    # seedling
    X=(3.35,-.45) if not SQ else (1.75,-.75); P=[lathe('pt',[(0,0),(.42,0),(.56,.7),(.64,.72),(.64,.88),(.55,.88),(.52,.74),(0,.74)],po),lathe('so',[(0,.80),(.3,.80),(.54,.76)],so)]; P.append(tube([(0,0,.75),(.04,0,1.2),(-.02,0,1.7)],.045,gr)); V_=[]
    for i,(z,a,l) in enumerate(((1.15,.3,.55),(1.3,3.3,.6),(1.6,1.0,.5),(1.68,3.9,.5),(1.72,5.4,.42))): o=blob('lf',(0,0,0),(l*.5,l*.24,.035),gr,sub=4); o.data.transform(Matrix.Translation((1,0,0))); o.location=(0,0,z); o.rotation_euler=(0,-.55,a); P.append(o); V_.append((o,a))
    S=group((*X,0),P); c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        rise_(B,fx_[0],.12,.78,.45,.3,t,y=fx_[1]); q=ease(t); g1.rotation_euler=(pi/2,1.8*t,0); g2.rotation_euler=(pi/2,-1.8*t*14/8+.2,0)
        for o,a in V_: o.rotation_euler=(.05*math.sin(t*9+a),-.55+.06*math.sin(t*7+a),a)
        c.location=mix((-2.4,-13.0,3.5),(1.0,-12.0,2.8),q) if not SQ else mix((-1.4,-11.0,3.7),(1.0,-10.0,3.1),q); aim(c,(.2 if SQ else .35,0,.95))
    return f
def bulb():
    light((-5,-7,7),420,5,'#fff3e2',(0,0,1)); light((7,-5,3),260,4,'#8fd8ff',(0,0,1)); light((0,6,5),420,4,'#ffd28a',(0,0,1)); floor(0,'#3a2c0c'); wd=solid('wd','#a8703c',.5,bump=.25,scale=5,color2='#8c5828',coat=.3); br=solid('br','#d9a441',.25,metal=1); dk=solid('dk','#20272e',.4,coat=.4); rd=solid('rd','#e0392f',.35,coat=.6); bk=solid('bk','#2b6fe0',.35,coat=.6); hx=(1.25 if not SQ else .75); 
    box(1.7,1.3,.22,wd,(hx,0,.11),.05); lathe('sk',[(0,.2),(.36,.2),(.36,.42),(.30,.5),(.30,.86),(0,.86)],br,50).location=(hx,0,0); g=lathe('gb',[(.26,.84),(.30,1.0),(.56,1.45),(.72,1.9),(.62,2.35),(.34,2.62),(0,2.7)],film('gb','#fff3cf','#ffffff',clear=.9,glow=.12,rough=.04,edge=.3)); g.location=(hx,0,0); fm=bpy.data.materials.new('fm'); fm.use_nodes=True; p=next(n for n in fm.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Emission Color'].default_value=rgb('#ffb648'); p.inputs['Base Color'].default_value=rgb('#8a6a3a')
    for a in(-1,1): tube([(hx+.10*a,0,.85),(hx+.14*a,0,1.3),(hx+.24*a,0,1.72)],.018,br)
    tube([(hx-.24+.06*i,0,1.72+.07*(i%2)) for i in range(9)],.026,fm); hal=blob('hal',(hx,0,1.8),.0001,film('hal','#ffcf6a','#ffcf6a',clear=.995,glow=.5,rough=.9,edge=.05),sub=5); d=bpy.data.lights.new('pt','POINT'); d.color=rgb('#ffc56a')[:3]; d.shadow_soft_size=.5; L_=bpy.data.objects.new('pt',d); L_.location=(hx,0,1.85); bpy.context.collection.objects.link(L_)
    X=-1.7 if not SQ else -1.25; B=[lathe('b1',[(0,-.85),(.36,-.85),(.38,-.8),(.38,.25),(.36,.25)],dk,60),lathe('b2',[(.36,.25),(.385,.26),(.385,.8),(.36,.85),(.14,.86),(.14,.98),(0,.98)],br,60)]; G=group((X,.1,.40),B,(0,pi/2,0)); box(1.9,.9,.12,wd,(X,.1,.06),.04)
    tube([(X+.98,.1,.42),(X+1.3,-.25,.75),((X+hx)/2+.1,-.5,.35),(hx-.75,-.25,.5),(hx-.34,0,.38)],.045,rd); w2=tube([(X-.86,.1,.42),(X-1.25,.5,.9),((X+hx)/2,1.5,.7),(hx+.8,.9,.6),(hx+.36,.1,.38)],.045,bk)
    # screwdriver
    sx=-.25 if not SQ else -.35; S=[lathe('s1',[(0,0),(.13,.03),(.17,.3),(.14,.75),(.10,.85),(0,.86)],rd,40),lathe('s2',[(.05,.8),(.05,1.75),(.07,1.85),(.02,1.98),(0,1.98)],solid('sm','#c3ccd4',.2,metal=1),30)]; group((sx-.9,-1.25,.17),S,(0,pi/2,.25)); 
    for i in range(3): o=lathe('sc',[(0,.14),(.08,.13),(.09,.09),(.04,.08),(.03,0),(0,0)],br,24); o.location=(1.0+.33*i if not SQ else .5+.3*i,-1.25+.12*(i%2),0)
    c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        k=seg(t,.30,.40)*(1 if t>.42 else .6+.4*math.sin(t*400)); p.inputs['Emission Strength'].default_value=.02+34*k; d.energy=.01+420*k; hal.scale=(.0001,)*3; q=ease(t); c.location=mix((-2.0,-10.4,3.1),(1.5,-9.4,2.4),q) if not SQ else mix((-1.2,-10.6,3.4),(.9,-9.8,2.9),q); aim(c,(0,0,1.2))
    return f
def phone():
    sun((0,0,0)); bd=solid('bd','#1a2029',.25,metal=.4,coat=1); sc=solid('sc','#1a2f6b',.25,emit=.9,coat=1); wh=solid('wh','#ffffff',.3,emit=.5); O=[]; o=plate('ph',outline(1.18,2.3,9,140),-.12,.12,bd,.05); s=plate('sc',outline(1.09,2.2,10,140),.121,.135,sc,.004); O+=[o,s,plate('no',outline(.26,.05,4,40),.136,.142,bd,.004)]
    vid=plate('vd',outline(.96,.72,8,90),.136,.16,solid('vd','#6a4cf0',.3,emit=.8,coat=.6),.01); vid.location=(0,1.05,0); pl=plate('pl',[(-.18,-.24),(.28,0),(-.18,.24)],.165,.2,wh,.02); pl.location=(0,1.05,0); O+=[vid,pl]
    for i in range(3): a=plate('rw',outline(.96,.34,7,70),.136,.155,solid('r%d'%i,('#2f7f5a','#9a5a1c','#2b6fa8')[i],.35,emit=.5),.01); a.location=(0,-.18-.78*i,0); O.append(a); b=plate('rx',outline(.5-.1*(i%2),.05,5,40),.157,.165,wh,.004); b.location=(.22,-.10-.78*i,0); b2=plate('ry',outline(.34,.04,5,40),.157,.165,solid('lg','#c9d6de',.4,emit=.3),.004); b2.location=(.08,-.28-.78*i,0); k=plate('rk',circ(.2,40),.157,.19,solid('k%d'%i,(LIME,AMB,'#7cc8ff')[i],.3,coat=.5,emit=.2),.02); k.location=(-.62,-.18-.78*i,0); O+=[b,b2,k]
    G=group((0,0,0),O,(pi/2,0,0)); T=[]
    hp=[(.032*16*math.sin(a)**3/1.1,.03*(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))) for a in np.linspace(0,2*pi,60,endpoint=False)]
    def tile(col,ic,x,z,y,s,d): b=plate('ti',outline(.52,.52,5,90),-.09,.09,solid('t'+col,col,.3,coat=.8),.05); I=ic(); E=group((0,0,0),[b]+I); T.append((E,V((x,y,z)),s,d))
    up=lambda o,z=.10:(setattr(o,'location',(o.location.x,o.location.y,z)),o)[1]
    sx=1 if not SQ else .66
    tile('#e0395f',lambda:[plate('he',hp,.09,.14,wh,.02)],-2.5*sx,1.35,-.3,1.0,0); tile(LIME,lambda:[up(o,.12) for o in gear(.30,9,solid('gd','#16303a',.3),.06)],2.55*sx,1.55,-.2,1.1,.06); tile('#2b8fe0',lambda:[plate('pa',[(-.16,-.24),(.28,0),(-.16,.24)],.09,.14,wh,.02)],-3.1*sx if not SQ else -2.15,-.55,.2,.92,.12)
    tile(AMB,lambda:[plate('fk',[(-.09,.32),(.09,.32),(.09,.08),(.30,-.26),(.24,-.32),(-.24,-.32),(-.30,-.26),(-.09,.08)],.09,.14,solid('fd','#3a2408',.35),.02)],3.05*sx if not SQ else 2.1,-.25,.1,1.0,.18); tile(VIO,lambda:[plate('st',[((.32 if i%2==0 else .14)*math.sin(i*pi/5),(.32 if i%2==0 else .14)*math.cos(i*pi/5)) for i in range(10)],.09,.14,wh,.015)],-1.95*sx,-1.9,-.5,.85,.24); tile('#1fae8f',lambda:[plate('pl',[(-.07,.28),(.07,.28),(.07,.07),(.28,.07),(.28,-.07),(.07,-.07),(.07,-.28),(-.07,-.28),(-.07,-.07),(-.28,-.07),(-.28,.07),(-.07,.07)],.09,.14,wh,.02)],2.0*sx,-1.85,-.4,.85,.30)
    M=motes(40,'#c9b8ff',(6,4,4)); c=camera((0,-12,0),(0,0,0),50)
    def f(t):
        G.rotation_euler=(pi/2,0,-.20+.34*ease(t)); drift(M,t); pl.scale=(1+.08*math.sin(t*26),)*2+(1,)
        for E,p,s,d in T:
            k=seg(t,.08+d,.26+d); E.location=V((p.x*k,p.y-.5+.5*k,p.z*k+.08*math.sin(t*12+p.x))); E.scale=(max(.0001,s*k),)*3; E.rotation_euler=(pi/2+.10*math.sin(t*9+p.z),0,.18*math.sin(t*7+p.x)-p.x*.05)
        orbit(c,(0,0,-.42 if not SQ else 0),14.6 if not SQ else 13.2,-.06,.08,.5,.2,t)
    return f
def hat(col,s,x,y,rz):
    m=solid('h'+col,col,.28,coat=.9); dk=solid('hd','#2b333b',.6); N=72; K=26; v=[];F=[]
    for i in range(K):
        p=pi/2*i/(K-1)
        for j in range(N): a=2*pi*j/N; r=math.sin(p)**.86; v.append((1.0*r*math.cos(a),1.22*r*math.sin(a),.30+.92*math.cos(p)**.9+.0))
    F=[(i*N+j,(i+1)*N+j,(i+1)*N+(j+1)%N,i*N+(j+1)%N) for i in range(K-1) for j in range(N)]; O=[mesh('dm',v,F,m)]; mod(O[0],'SOLIDIFY',thickness=.05)
    br=[]; 
    for j in range(N): a=2*pi*j/N; f=max(0,-math.sin(a)); br.append(((1.0+.13+.04*f)*math.cos(a),1.22*math.sin(a)*(1+.10)-.42*f**3))
    O.append(ring('bm',br,[(.97*math.cos(2*pi*j/N),1.18*math.sin(2*pi*j/N)) for j in range(N)],.24,.32,m,.03))
    for q in(-.30,0,.30): w=.13 if q==0 else .07; O.append(tube([(q*1.0,1.20*math.cos(z)*math.sqrt(1-q*q),.30+.95*math.sin(z)*math.sqrt(1-q*q*.8)) for z in np.linspace(.16,pi-.16,9)],w,m))
    G=group((x,y,0),O,(0,0,rz)); G.scale=(s,)*3; return G
def hats():
    sun((0,0,.8)); floor(0,'#4a2d10'); a=hat('#f5b81f',1.35,-1.35 if not SQ else -.95,.35,.28); b=hat(LIME,.82,1.75 if not SQ else 1.25,-.55 if not SQ else -1.0,-.30); pp=solid('pp','#eaf3ff',.6); ink=solid('ik','#2b6fe0',.5)
    bl=box(3.4,2.1,.02,solid('bp','#2a62b8',.7),(.5,-.35,.012),.005,(0,0,.12)) if not SQ else box(3.0,2.4,.02,solid('bp','#2a62b8',.7),(.2,-.7,.012),.005,(0,0,.12))
    for i in range(7): box(2.9 if not SQ else 2.6,.018,.004,pp,(.5 if not SQ else .2,-1.15+.27*i-(.35 if SQ else 0),.026),.001,(0,0,.12))
    for i in range(10): box(.018,1.75,.004,pp,(-.85+.3*i-(.3 if SQ else 0),-.5+.036*i-(.3 if SQ else 0),.027),.001,(0,0,.12))
    pc=[lathe('p1',[(0,0),(.02,.03),(.075,.26),(.075,1.7),(0,1.7)],solid('pw','#ffb02e',.4,coat=.5),6),lathe('p2',[(0,1.69),(.078,1.69),(.078,1.92),(0,1.92)],solid('pe','#e0656f',.5),20)]; group((.1 if not SQ else -.9,-1.45 if not SQ else -1.9,.10),pc,(0,pi/2,-.12)); c=camera((0,-9,3),(0,0,1),50)
    def f(t): q=ease(t); b.location.z=.35*abs(math.sin(cl((t-.12)/.3)*pi))*(1-cl((t-.12)/.5)); c.location=mix((-2.2,-9.8,2.9),(1.5,-8.9,2.4),q) if not SQ else mix((-1.3,-10.2,3.3),(.9,-9.4,2.8),q); aim(c,(.05,0,.75))
    return f
def bag(col,c2,s,x,y,rz):
    m=solid('g'+col,col,.55,bump=.12,scale=50,coat=.15); n=solid('n'+c2,c2,.55,bump=.12,scale=50); zp=solid('zp','#e8edf0',.3,metal=.7); dk=solid('dk','#222a31',.6); O=[]
    b=box(1.5,.78,1.95,m,(0,0,1.0),.36); O.append(b); O.append(box(1.18,.34,.86,n,(0,-.44,.58),.15)); O.append(box(1.02,.05,.045,zp,(0,-.615,.80),.02)); O.append(box(.05,.05,.17,dk,(.34,-.64,.72),.02)); O.append(tube([(-.70,-.10,.9),(-.70,-.18,1.55),(-.35,-.22,1.93),(.35,-.22,1.93),(.70,-.18,1.55),(.70,-.10,.9)],.028,zp)); O.append(tube([(-.22,.1,1.95),(-.17,.1,2.2),(.17,.1,2.2),(.22,.1,1.95)],.055,dk))
    for q in(-1,1): O.append(tube([(.45*q,.38,1.7),(.62*q,.66,1.3),(.55*q,.60,.6),(.55*q,.36,.2)],.07,dk)); O.append(box(.16,.5,.62,n,(.78*q,0,.48),.07))
    O.append(plate('bd',circ(.15,40),-.02,.03,solid('bd'+c2,'#ffffff',.3,coat=.6),.01)); O[-1].location=(0,-.40,1.42); O[-1].rotation_euler=(pi/2,0,0); G=group((x,y,0),O,(0,0,rz)); G.scale=(s,)*3; return G
def bags():
    sun((0,0,1)); floor(0,'#123246'); B=[bag('#e0503a','#a8321f',1.28,-3.0,.35,.12),bag('#f0a92a','#b87713',1.08,-.75,.1,.03),bag('#4fae3f','#2f7a28',.90,1.25,-.12,-.05),bag('#3f86e0','#2459a8',.72,2.95,-.35,-.14)]
    if SQ:
        for b,p,k in zip(B,((-1.55,.9),(.95,.75),(-.75,-1.1),(1.15,-1.15)),(1.1,.95,.85,.7)): b.location=(*p,0); b.scale=(k,)*3
    S=[b.scale[0] for b in B]; c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        for i,(b,s) in enumerate(zip(B,S)): k=seg(t,.02+.06*i,.16+.06*i); j=1+.09*math.sin(cl((t-.10-.06*i)/.2)*pi*2)*(1-cl((t-.10-.06*i)/.2)); b.scale=(s*max(.0001,k)/math.sqrt(j),s*max(.0001,k)/math.sqrt(j),s*max(.0001,k)*j)
        q=ease(t); c.location=mix((-2.4,-12.9,3.0),(1.4,-12.0,2.3),q) if not SQ else mix((-1.2,-11.8,4.3),(.9,-11.0,3.7),q); aim(c,(0,0,1.05 if not SQ else .9))
    return f
for n in('compass','road','kit','bulb','phone','hats','bags'): setattr(org,n,globals()[n])
org.OUT=OUT
if __name__=='__main__': src=open(HERE+'org.py').read().split("if __name__=='__main__':")[1]; exec(compile('if True:'+src,'run','exec'))
