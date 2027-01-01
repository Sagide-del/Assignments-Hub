"""3D pictures for Grade 10 Biology, strand 1. All are simplified teaching models, not to scale."""
import sys; import car; from car import *; import cells
OUT=HERE+('osq/' if SQ else 'ofr/')
org.BG.update(nerve=('#5a3415','#0f0804'),beetle=('#3d6b2f','#0a1407'),collect=('#2f6b5a','#06140f'),pitfall=('#4b7f9a','#0c1a22'),herb=('#5a4a2a','#0f0b05'),ecell=('#17506b','#040a12'),foods=('#6b4a1a','#120b04'),enz=('#3b2a66','#0a0616'),tests=('#17506b','#040a12'))
def leaf(l,w,mat,bend=.25,n=18,vein=None):
    """A leaf from the origin along +x, with a folded middle."""
    v=[];f=[]
    for i in range(n+1):
        u=i/n; h=w*math.sin(pi*u**.8)**.9*(1-.25*u); z=-bend*l*u*u
        for q in(-1,-.5,0,.5,1): v.append((l*u,h*q,z+abs(q)*h*.35))
    for i in range(n):
        for j in range(4): a=i*5+j; f.append((a,a+1,a+6,a+5))
    o=mesh('leaf',v,f,mat); mod(o,'SOLIDIFY',thickness=.012); mod(o,'SUBSURF',levels=1,render_levels=1); return o
def beetle_(col='#1f2d4a',c2='#3b5a8f',spots=None):
    """About 2 units long, head towards -x. Returns the group and its legs."""
    sh=solid('bs'+col,col,.18,coat=1,metal=.35,color2=c2,scale=1.5); bk=solid('bk','#14181d',.3,coat=.7); O=[]
    for s in(-1,1):
        o=blob('el',(0,0,0),(1,1,1),sh,sub=5)
        for v in o.data.vertices:
            x,y,z=v.co; y=abs(y)*s; v.co=(x*.86+.28,y*.56+.012*s,max(z,-.25)*.48+.44)
        O.append(o)
    O.append(blob('ab',(.26,0,.36),(.84,.50,.22),bk,sub=4)); O.append(blob('th',(-.72,0,.42),(.32,.44,.28),sh,sub=5)); O.append(blob('hd',(-1.10,0,.37),(.22,.26,.19),bk,sub=4))
    for s in(-1,1):
        O.append(blob('ey',(-1.17,.20*s,.43),.07,solid('ey','#3a2a12',.15,coat=1),sub=3)); O.append(tube([(-1.22,.10*s,.42),(-1.5,.28*s,.62),(-1.82,.46*s,.58)],.022,bk)); O.append(tube([(-1.27,.07*s,.33),(-1.42,.10*s,.31),(-1.46,.02*s,.30)],.03,bk))
        if spots: O+= [blob('sp',(x,.30*s if x<.8 else .2*s,z),(.13,.11,.05),solid('sp',spots,.25,coat=1),sub=3) for x,z in((-.15,.82),(.35,.85),(.80,.70))]
    Lg=[]
    for s in(-1,1):
        for i,(x,dx) in enumerate(((-.62,-.42),(-.05,.02),(.45,.5))): g=group((x,.36*s,.34),[tube([(0,0,0),(dx*.45,.34*s,.22),(dx*.8,.62*s,-.06),(dx*1.25,.80*s,-.33)],.038,bk)]); Lg.append((g,s,i)); O.append(g)
    return group((0,0,0),O),Lg
def walk(L_,t,sp=60):
    for g,s,i in L_: g.rotation_euler=(.05*math.cos(t*sp+i*2+(s>0)*pi),0,.17*math.sin(t*sp+i*2+(s>0)*pi))
def grass(n,box_,seed,h=(.5,1.1),col=('#4f9a36','#7fbf4a')):
    g=R(seed); M=[solid('gs%d'%i,c,.6,sss=.1) for i,c in enumerate(col)]
    for _ in range(n):
        x,y=g.uniform(box_[0],box_[1]),g.uniform(box_[2],box_[3]); k=g.uniform(*h); b=g.uniform(-.35,.35)*k; w=.05; mesh('gb',[(x-w,y,0),(x+w,y,0),(x+b*.4+w*.7,y,k*.6),(x+b*.4-w*.7,y,k*.6),(x+b,y+.05,k)],[(0,1,2,3),(3,2,4)],g.choice(M))
def beetle():
    sun((0,0,.5)); so=solid('so','#4a3220',.95,bump=1,scale=5,color2='#2f1f13'); floor(0,'#26331a'); lf=solid('lf','#4c9a2f',.45,sss=.2,coat=.4,bump=.2,color2='#6fbf45',scale=3); o=leaf(7.6,2.0,lf,.02,40); o.location=(-3.9,.1,-.05); tube([(-3.9,.1,.0),(0,.1,-.03),(3.6,.1,-.16)],.05,solid('ve','#b9dc8a',.5)); G,L_=beetle_('#c8201c','#e2452a',spots='#15181c'); G.scale=(.9,)*3; g=R(4)
    for i in range(7): x=-2.9+.9*i; s=1 if i%2 else -1; tube([(x,.1,.0),(x+.30,.1+.38*s,.10),(x+.52,.1+.72*s,.20)],.016,bpy.data.materials['ve'])
    D_=film('dw','#e8fbff','#ffffff',clear=.85,glow=.15,rough=.02,edge=.25); [blob('dw',(g.uniform(-2.4,2.2),y,abs(y-.1)*.30+r*.45),(r,r,r*.7),D_,sub=4) for r,y in [(g.uniform(.05,.10),g.uniform(-.85,-.55)) for _ in range(8)]]; c=camera((0,-8,3),(0,0,.4),50)
    def f(t): walk(L_,t); G.location=(1.5-2.6*t if not SQ else .8-1.2*t,.05,.10); G.rotation_euler=(.02*math.sin(t*50),0,.06*math.sin(t*9)); q=ease(t); c.location=mix((-2.4,-7.6,2.9),(1.3,-6.9,2.3),q) if not SQ else mix((-1.8,-8.4,3.4),(1.0,-7.8,2.9),q); aim(c,(0,0,.35))
    return f
def collect():
    sun((0,0,1)); floor(0,'#123a2f'); wd=solid('wd','#b98548',.5,bump=.2,scale=6,color2='#9a6a34',coat=.3); me_=solid('me','#c3ccd4',.25,metal=.9); net=film('nt','#eafff4','#ffffff',clear=.72,glow=.12,rough=.5,edge=.45); gl=GL(); rb=solid('rb','#e08a2a',.4,coat=.5)
    # net: hoop, bag, handle
    k=1 if not SQ else .8; N=[tube([(1.0*math.cos(a),1.0*math.sin(a),0) for a in np.linspace(0,2*pi,17)],.05,me_),lathe('bg',[(1.0,0),(.97,.3),(.80,1.0),(.48,1.75),(0,2.15)],net),group((0,0,0),[tube([(-1.0,0,0),(-2.0,0,0),(-3.6,0,0)],.09,wd)])]; G=group((-1.75,.55,1.35) if not SQ else (-.5,.9,2.15),N,(math.radians(-78),.0,.35)); G.scale=(k,)*3
    P=(1.05,-.25) if not SQ else (-.85,-1.0); J=[lathe('jr',[(0,.03),(.52,.03),(.56,.1),(.56,1.05),(.50,1.12)],gl),lathe('ld',[(0,1.20),(.57,1.20),(.57,1.02),(.50,1.02)],rb)]; J+=[tube([(-.22,0,.55),(-.22,0,1.3),(-.45,-.05,1.9),(-1.0,-.1,1.95)],.05,film('tb','#bfe6f2','#ffffff',clear=.6,glow=.15,rough=.05)),tube([(.22,0,.8),(.22,0,1.3),(.45,-.1,1.72),(.80,-.3,1.72),(1.0,-.4,1.45)],.05,film('tr','#ff8a5a','#ffd0b8',clear=.35,glow=.1,rough=.1))]
    for o in J: o.location=(*P,0)
    B=[]
    for i in range(4): b,l=beetle_('#2a1d14','#4a3320'); b.scale=(.085,)*3; B.append((b,l,i))
    X=(3.15,-.3) if not SQ else (1.1,-.9); Y=[lathe('sj',[(0,.03),(.50,.03),(.55,.1),(.55,1.55),(.44,1.72),(.44,1.85)],gl),lathe('et',[(0,.07),(.46,.07),(.505,.14),(.505,1.3),(0,1.3)],liq('et','#cfeaf5',.30)),lathe('sl',[(0,2.05),(.50,2.05),(.50,1.82),(0,1.82)],solid('sl','#2f6fb0',.35,coat=.5))]; lb=plate('lb',outline(.36,.24,8,50),-.01,.01,solid('lb','#fbf7e8',.7),.005); lb.location=(0,-.57,.62); lb.rotation_euler=(pi/2,0,0); Y.append(lb)
    for i in range(3): w=box(.44-.1*i,.01,.022,solid('in','#33414d',.6),(-.04*i,-.585,.72-.10*i),.003); Y.append(w)
    fr=[tube([(-.18,-.02,.78),(-.05,.1,1.02),(.15,-.02,.92),(.26,.03,1.10)],.075,solid('wr','#d98a7a',.35,sss=.3,coat=.6))]; Y+=fr
    for o in Y: o.location=(o.location.x+X[0],o.location.y+X[1],o.location.z)
    # forceps
    fz=(0,-1.55,.06) if not SQ else (0,-2.0,.06); F=[tube([(-.9,.0,0),(-.1,.16*s,.0),(.75,.05*s,0),(.98,.008*s,0)],.045,me_) for s in(-1,1)]; group(fz,F,(0,0,.15)); c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        q=ease(t); G.rotation_euler=(math.radians(-78)+.06*math.sin(t*7),0,.35+.10*math.sin(t*6))
        for b,l,i in B: a=i*1.6+t*2.2; b.location=(P[0]+.30*math.cos(a),P[1]+.28*math.sin(a),.07); b.rotation_euler=(0,0,a-pi/2); walk(l,t,90)
        c.location=mix((-2.4,-11.8,3.4),(1.2,-10.8,2.7),q) if not SQ else mix((-1.3,-11.6,3.9),(.9,-10.7,3.3),q); aim(c,(-.1 if not SQ else .1,0,1.1))
    return f
def pitfall():
    light((-5,-8,7),1100,5,'#fff0d8',(0,0,0)); light((7,-5,4),420,4,'#9fdcff',(0,0,0)); light((0,6,6),700,5,'#ffe7b8',(0,0,0)); so=solid('so','#5a3b22',.95,bump=1.2,scale=3.2,color2='#3b2513'); tp=solid('tp','#6a9a3a',.85,bump=.8,scale=9,color2='#4a7a28'); cu=film('cu','#ffb03a','#ffe3a8',clear=.55,glow=.16,rough=.12,edge=.4); sl=solid('sl','#7c6a55',.6,bump=.35,scale=5,color2='#5e4d3b'); rk=solid('rk','#9a958c',.8,bump=.6,scale=6)
    # the front of the soil is cut flat at y=0 through the middle of the hole
    def wall(x0,x1): box(x1-x0,4,6.2,so,((x0+x1)/2,2,-3.16),.03); box(x1-x0,4.02,.10,tp,((x0+x1)/2,2.0,-.05),.02)
    wall(-8,-.80); wall(.80,8); box(1.7,4,4.7,so,(0,2,-3.95),.03); box(1.7,2.6,1.7,so,(0,2.7,-.85),.03); box(1.7,2.6,.1,tp,(0,2.7,-.05),.02)
    lathe('cu',[(0,-1.55),(.52,-1.55),(.56,-1.48),(.74,-.03),(.79,.0),(.79,.03),(.74,.03)],cu).location=(0,.55,0)
    lathe('wt',[(0,-1.50),(.47,-1.50),(.50,-1.42),(.545,-1.16),(.53,-1.14),(0,-1.14)],liq('wt','#9fdcff',.25)).location=(0,.55,0)
    for x,y in((-1.15,.35),(1.15,.35),(-.9,1.6),(.95,1.6)): blob('st',(x,y,.14),(.17,.15,.30),rk,wob=.3,seed=x*9,sub=4)
    box(3.1,2.1,.10,sl,(0,.95,.50),.04,(.05,0,.03)); grass(150,(-7,-1.6,.15,3.6),2,(.35,.8)); grass(150,(1.6,7,.15,3.6),3,(.35,.8)); g=R(6)
    for _ in range(26): blob('pb',(g.choice((-1,1))*g.uniform(1.0,6),-.01,g.uniform(-3,-.35)),g.uniform(.05,.16),rk,wob=.3,seed=g.random()*9,sub=3)
    G,L_=beetle_(); G.scale=(.34,)*3; G2,L2=beetle_('#3a2414','#5c3a20'); G2.scale=(.26,)*3; G2.location=(.18,.55,-1.20); G2.rotation_euler=(0,0,2.2); c=camera((0,-9,1),(0,0,0),50)
    def f(t):
        a,b=.72,.82; x0=3.9 if not SQ else 2.9; E0=V((.60,.32,-.02))
        if t<a: k=t/a; p=V((x0,.32,-.02)).lerp(E0,k); r=(0,0,0); walk(L_,t,110)
        elif t<b: k=(t-a)/(b-a); p=E0.lerp(V((-.20,.42,-1.16)),k); p.z=E0.z-1.14*k*k; p.x=E0.x-.80*k; r=(0,-2.4*k*(1-k)*2.2,0)
        else: p=V((-.20,.42,-1.16)); r=(0,0,.25*math.sin((t-b)*14)); walk(L_,t,70)
        G.location=p; G.rotation_euler=r; walk(L2,t,40); q=ease(t); c.location=mix((-1.6,-9.6,2.1),(.9,-8.4,1.3),q) if not SQ else mix((-1.0,-9.2,2.1),(.7,-8.5,1.5),q); aim(c,(.1,0,-.45 if not SQ else -.35))
    return f
def herb():
    sun((0,0,0)); wd=solid('wd','#8a5c34',.5,bump=.25,scale=3,color2='#74491f',coat=.3); pa=solid('pa','#f7f2e2',.8); nw=solid('nw','#d9d4c6',.85); ik=solid('ik','#6d6a63',.8); gr=solid('gr','#4f8a35',.6,sss=.1,bump=.25,color2='#6aa845',scale=4); st=solid('st','#6f7f35',.6); pt=solid('pt','#a94fc0',.6,sss=.1); cn=solid('cn','#f0b93a',.6); tp=film('tp','#ffffff','#ffffff',clear=.7,glow=.1,rough=.4)
    box(16,12,.2,wd,(0,0,-.16),.02); sx=(.9 if not SQ else .25); S=group((sx,0,0),[box(3.5,4.7,.05,pa,(0,0,.02),.01)],(0,0,-.05))
    N=group((-2.9 if not SQ else -2.3,.25,0),[box(3.0,4.2,.05,nw,(0,0,-.02),.01)]+[box(1.15,.05,.004,ik,(-.65+1.3*j,1.6-.19*i,.008),.001) for i in range(18) for j in range(2)],(0,0,.16)); P=[tube([(0,-1.9,0),(.08,-.9,.02),(-.05,.2,.02),(.05,1.15,.02)],.045,st)]
    for i,(y,a,l) in enumerate(((-1.25,.5,1.15),(-.95,2.75,1.2),(-.35,.45,1.1),(-.05,2.7,1.05),(.5,.6,.8),(.75,2.5,.75))): o=leaf(l,.26*l,gr,.0); o.location=(.0,y,.0); o.rotation_euler=(0,0,a); P.append(o)
    F=[]
    for i in range(10): o=leaf(.55,.15,pt,.0,10); o.rotation_euler=(0,0,i*2*pi/10); o.location=(.05,1.35,.03); P.append(o)
    P.append(blob('ce',(.05,1.35,.07),(.17,.17,.07),cn,sub=4)); G=group((sx,0,2.5),P,(0,0,-.05)); G.scale=(1.0,1.0,.55); T=[]
    for x,y,r in((.0,-1.6,.1),(.02,-.55,-.2),(0,.25,.25)): o=box(.85,.17,.012,tp,(sx+x,y,.13),.003,(0,0,r)); T.append(o)
    lb=[box(1.45,.72,.02,solid('lw','#ffffff',.7),(0,0,0),.005),box(1.45,.11,.024,solid('lg',LIME,.5),(0,.30,0),.003)]+[box(w,.045,.006,ik,(-.62+w/2,.10-.14*i,.014),.001) for i,w in enumerate((1.1,.8,.95))]; Lb=group((sx+.86,-1.90,.07),lb,(0,0,-.05)); c=camera((0,-6,6),(0,0,0),50)
    def f(t):
        k=seg(t,.04,.34); G.location=(sx,0,2.6*(1-k)+.06); G.rotation_euler=(.5*(1-k),.25*(1-k),-.05)
        for i,o in enumerate(T): q=seg(t,.58+.05*i,.63+.05*i); o.scale=(max(.0001,q),1,1)
        q=seg(t,.78,.88); Lb.scale=(max(.0001,q),)*3; z=ease(t); c.location=mix((-1.4,-6.9,9.3),(1.0,-5.6,9.1),z) if not SQ else mix((-.9,-6.4,8.4),(.7,-5.4,8.3),z); aim(c,(sx-.55 if not SQ else sx,-.18,0))
    return f
def ecell():
    light((-5,-7,7),900,5,'#fff3e2'); light((7,-4,4),420,4,'#8fd8ff'); light((0,7,4),900,6,'#bfeaff'); cells.animal(dots=160)
    for o in list(bpy.data.objects):
        if o.name.startswith(('nucleus','vacuole')): o.location.x-=.62; o.location.y+=.25
    for o in [o for o in bpy.data.objects if o.name.startswith('vacuole')]: bpy.data.objects.remove(o)
    er=film('er','#ff8f6a','#ffe0cf',clear=.30,glow=.18,rough=.25,edge=.45); go=solid('go','#f0a92a',.35,sss=.2,coat=.6); mo=film('mo','#f2643c','#ffc2a0',clear=.55,glow=.14,rough=.15,edge=.4); mi=solid('mi','#ffb37a',.4,sss=.2,coat=.3); ri=solid('ri','#b8302a',.4,coat=.4); ly=solid('ly','#3fa85a',.35,coat=.6,sss=.2); nx,ny=-.57,.33
    # endoplasmic reticulum: folded sheets round the nucleus with ribosomes on them
    g=R(5)
    for i in range(3):
        r=1.02+.16*i; a0,a1=-.95,.95; P=[((r+.035*math.sin(a*9+i))*math.cos(a)+nx,(r+.035*math.sin(a*9+i))*math.sin(a)*1.02+ny) for a in np.linspace(a0,a1,50)]; Q=[(nx+(x-nx)*1.055,ny+(y-ny)*1.055) for x,y in P]; v=[(x,y,z) for (a_,b_) in zip(P,Q) for (x,y),z in((a_,.12),(b_,.12),(b_,.55),(a_,.55))]; m_=len(P); f_=[(4*j+k,4*j+(k+1)%4,4*j+4+(k+1)%4,4*j+4+k) for j in range(m_-1) for k in range(4)]+[(3,2,1,0),(4*m_-4,4*m_-3,4*m_-2,4*m_-1)]; o=mesh('er',v,f_,er); mod(o,'BEVEL',width=.02,segments=2)
        for _ in range(26): a=g.uniform(a0,a1); rr=r*1.06; blob('ri',(nx+rr*math.cos(a),ny+rr*math.sin(a),g.uniform(.2,.58)),.032,ri,sub=2)
    for _ in range(46): x,y=g.uniform(-1.9,1.9),g.uniform(-1.6,1.5); blob('ri',(x,y,.27),.03,ri,sub=2)
    for x,y in((-.95,-.52),(-.82,-.60),(-1.06,-.62),(-.92,-.70),(-.78,-.48)): blob('ri',(x,y,.30),.036,ri,sub=2)
    # Golgi body
    for i in range(5): w=.62-.07*abs(i-2); tube([(1.15-w*.9,-1.0+.13*i+.10,.38),(1.15,-1.08+.13*i,.38),(1.15+w*.9,-1.0+.13*i+.10,.38)],.052,go).scale=(1,1,1)
    for x,y in((.50,-.62),(1.82,-.55),(1.75,-1.02)): blob('ve',(x,y,.36),.075,go,sub=4)
    M_=[]
    for x,y,r in((-1.55,-.75,.5),(-.35,-1.35,-.15),(1.62,.62,1.2),(.25,1.52,.1),(-1.75,1.05,1.0)):
        b=blob('mt',(0,0,0),(.42,.21,.19),mo,sub=5); z=tube([(-.30,-.08,.02),(-.22,.12,.05),(-.12,-.12,.05),(-.02,.13,.06),(.08,-.13,.06),(.18,.12,.05),(.29,-.07,.02)],.030,mi); G=group((x,y,.34),[b,z],(0,0,r)); M_.append((G,x,y,r))
    L_=[blob('ly',p,r,ly,wob=.08,sub=4) for p,r in(((.35,-.75,.35),.14),((-1.0,-1.35,.35),.12),((1.25,1.2,.35),.13))]; c=camera((0,-5,6),(0,0,0),50)
    def f(t):
        for G,x,y,r in M_: G.location=(x+.03*math.sin(t*9+x),y+.03*math.cos(t*8+y),.36+.02*math.sin(t*12+x)); G.rotation_euler=(0,0,r+.06*math.sin(t*7+y))
        q=ease(t); c.location=mix((-.9,-5.6,8.7),(.7,-4.7,8.1),q) if not SQ else mix((-.7,-5.0,7.6),(.5,-4.3,7.2),q); aim(c,(0,-.05,0))
    return f
def foods():
    sun((0,0,.8)); floor(0,'#4a330f'); wd=solid('wd','#a8703c',.5,bump=.25,scale=5,color2='#8c5828',coat=.3); pl=solid('pl','#f2efe6',.3,coat=.7); k=1 if not SQ else .72
    lathe('pt',[(0,.03),(.9,.03),(1.35,.14),(1.42,.17),(1.38,.20),(.9,.10),(0,.09)],pl).location=(-2.3*k,-.1,0); blob('ug',(-2.3*k,-.1,.42),(.86,.86,.50),solid('ug','#f5edd6',.75,bump=.35,scale=5,sss=.15),wob=.06,sub=6)
    av=solid('av','#2f4a1c',.5,bump=.7,scale=16,color2='#3f6326'); fl=solid('fl','#dfe58a',.45,sss=.3,color2='#b9cf5a',scale=1.2); sd=solid('sd','#7a4a26',.3,coat=.6); prof=[(.68*math.sin(a)*(1-.30*math.cos(pi-a)*1.0)*.95 if 0<a<pi else 0,-.95*math.cos(a)) for a in np.linspace(0,pi,26)]
    def half(x,y,rz,seed):
        a=lathe('a1',prof,av,64); cut=lathe('a2',[(r*.93,z*.95) for r,z in prof],fl,64); O=[a,cut]
        for o in O:
            for v in o.data.vertices: v.co.y=max(v.co.y,0)
        ring_=plate('a3',[(r,z) for r,z in prof]+[(-r,z) for r,z in prof[::-1]][1:-1],-.012,.012,fl,.004); ring_.rotation_euler=(pi/2,0,0); s=blob('a4',(0,.02,-.28),(.30,.24,.31),sd if seed else solid('ho','#c3cf6a',.5),sub=5) ; O+=[ring_,s]; G=group((x,y,.36),O,(-1.05,0,rz)); G.location.z=.52; return G
    half(-.35*k if not SQ else -.25,-.75 if not SQ else -1.2,.25,1); half(.75*k if not SQ else .35,.55,-.35,0)
    bw=solid('bw','#c9623a',.5,bump=.15,coat=.4); X=(2.0*k if not SQ else 1.45,-.25 if not SQ else -.45); lathe('bo',[(0,.03),(.45,.03),(.85,.35),(1.0,.78),(1.05,.80),(1.05,.85),(.96,.85),(.80,.42),(0,.30)],bw).location=(*X,0); g=R(8); be=[solid('be%d'%i,c,.3,coat=.7,color2=c2,scale=2) for i,(c,c2) in enumerate((('#8f2a22','#6d1c18'),('#c98a52','#8c4b2a'),('#5a1f1a','#8f2a22')))]
    for i in range(90): a=g.uniform(0,2*pi); r=.84*g.random()**.5; blob('b',(X[0]+r*math.cos(a),X[1]+r*math.sin(a),.72+.22*(1-r*r)+g.uniform(-.04,.05)),(.15,.095,.085),g.choice(be),rot=(g.uniform(-.5,.5),g.uniform(-.5,.5),g.uniform(0,6)),sub=3)
    og=solid('og','#f28a1c',.4,bump=.3,scale=30,coat=.4); Y=(3.65,.35) if not SQ else (1.3,1.35); blob('o1',(*Y,.62),.62,og,sub=5); blob('o3',(*Y,1.22),.05,solid('gn','#4a7a28',.6),sub=3)
    pk=solid('pk','#ffd98a',.35,sss=.3,coat=.8); O2=(3.05,-1.2) if not SQ else (1.05,-1.75); seg_=[lathe('sl',[(0,0),(.50,0),(.50,.14),(0,.14)],og,60),lathe('s2',[(0,.145),(.46,.145)],solid('pi','#fff0cf',.6),60)]
    for i in range(9): a=2*pi*i/9; w=plate('sg',[(.05*math.cos(a),.05*math.sin(a))]+[(.42*math.cos(a+q),.42*math.sin(a+q)) for q in np.linspace(-.30,.30,8)],.14,.17,solid('sgm','#ff9d2e',.25,sss=.3,coat=.8),.02); seg_.append(w)
    S=group((*O2,.42),seg_,(1.05,0,.1)); c=camera((0,-9,3),(0,0,1),50)
    def f(t): q=ease(t); c.location=mix((-2.0,-12.6,4.5),(1.4,-12.0,4.0),q) if not SQ else mix((-1.2,-9.6,4.9),(.9,-9.0,4.3),q); aim(c,(.62 if not SQ else .05,-.1,.5))
    return f
def enz():
    lamps(1.2); M=motes(40,'#c9b8ff',(6,4,4)); en=solid('en','#5b8df0',.35,sss=.25,coat=.6,bump=.12,scale=3,color2='#3f6fd6'); ac=solid('ac','#ffd23f',.35,coat=.6,emit=.05); s1=solid('s1','#ff8a3a',.3,coat=.8); s2=solid('s2','#ff8a3a',.3,coat=.8)
    n=120; P=[]
    for i in range(n):
        a=pi/2+.44+(2*pi-.88)*i/(n-1); k=1+.09*noise.noise(V((math.cos(a)*1.4,math.sin(a)*1.4,4))); P.append((2.35*k*math.cos(a),1.9*k*math.sin(a)))
    # the active site: a slot that fits two joined beads (a hexagon pair)
    H=lambda cx,cz,r:[(cx+r*math.cos(z),cz+r*math.sin(z)) for z in(math.radians(q) for q in(0,60,120,180,240,300))]
    r=.52; cz=1.02; w=.90; slot=[(P[-1][0],P[-1][1]),(w+.10,1.35),(w+.10,cz),(w*.80,cz-.50),(.20,cz-.50),(0,cz-.14),(-.20,cz-.50),(-w*.80,cz-.50),(-w-.10,cz),(-w-.10,1.35)]; slot=slot[1:]; Q=P+slot; E=plate('en',Q,-.55,.55,en,.14); rim=tube([(x,y,.50) for x,y in slot],.055,ac); R0=group((0,0,-.55),[E,rim],(pi/2,0,0))
    def hexa(m): o=plate('hx',H(0,0,.50),-.34,.34,m,.10); return o
    A=group((0,0,0),[hexa(s1)],(pi/2,0,0)); B=group((0,0,0),[hexa(s2)],(pi/2,0,0)); bd=stick(solid('bd','#ffffff',.3,coat=.6)); c=camera((0,-11,0),(0,0,0),50); d=.50
    def f(t):
        a=seg(t,.12,.46); sp=seg(t,.64,.69); ou=seg(t,.69,.97); z=3.6*(1-a)+cz-.55+.03; sh=1+.035*math.sin(cl((t-.47)/.17)*pi*3)*(.47<t<.64); base=V((1.9*(1-a),0,z)); e=.06*sp
        pa=base+V((-d-e-1.9*ou,0,2.6*ou)); pb=base+V((d+e+1.9*ou,0,2.3*ou)); A.location=pa; B.location=pb; A.rotation_euler=(pi/2,1.4*ou,0); B.rotation_euler=(pi/2,-1.4*ou,0); lay(bd,pa,pb,.10 if sp<.5 else .0001); R0.scale=(sh,sh,1); R0.location=(0,0,-.55+.04*math.sin(t*9)*(t<.05)); drift(M,t); orbit(c,(0,0,.45),15.2 if not SQ else 12.6,-.16,.14,1.0,.5,t)
    return f
def tests():
    lamps(1.2,(0,0,.3)); gl=GL(); wd=solid('wd','#b7834e',.5,bump=.15,scale=6,color2='#a06f3e',coat=.2); S=(('#c98a2a','#1a1838'),('#3f9fe0','#d9501c'),('#8fc8ef','#8a4fc0'),('#1f4fc0','#eef7fa'),('#eef7fa','#ffffff')); X=[(-3.8+1.9*i) if not SQ else (-2.0+1.0*i) for i in range(5)]; s=1 if not SQ else 1.5; T=[]
    for i,(x,(a,b)) in enumerate(list(zip(X,S)) if not SQ else [(0,S[0])]):
        o=lathe('tb',[(0,-1.7),(.20,-1.66),(.36,-1.52),(.44,-1.30),(.44,1.52),(.50,1.60),(.53,1.60)],gl,60); o.location=(x,0,0); o.scale=(s,s,1); m=liq('t%d'%i,a,.82 if i<4 else .22); l=lathe('lq',[(0,-1.64),(.18,-1.60),(.33,-1.47),(.40,-1.28),(.40,.45),(0,.45)],m,60); l.location=(x,0,0); l.scale=(s,s,1); mr=next(n for n in m.node_tree.nodes if n.type=='MAP_RANGE'); T.append((m,mr,a,b,i))
    for z in(.95,-1.0): box(9.4 if not SQ else 3.4,.30,.22,wd,(0,.74 if not SQ else 1.0,z),.05)
    c=camera((0,-9,0),(0,0,0),50)
    def f(t):
        for m,mr,a,b,i in T: u=(.12,.29,.63,.73,.90)[i]; k=seg(t,u,u+.06) if not SQ else seg(t,.45,.62); paint(m,LERP(a,b,k)); mr.inputs['To Min'].default_value=(.82-.64*k) if i==3 else (.22+.70*k if i==4 else .82)
        orbit(c,(0,0,-.42 if not SQ else -.05),14.6 if not SQ else 12.4,-.13,.11,1.0,.4,t)
    return f
def nerve():
    lamps(1.1); M=motes(50,'#ffd9a8',(7,4,4)); bo=solid('nb','#f2a65a',.4,sss=.35,coat=.4,bump=.25,scale=4,color2='#e0813a'); my=solid('my','#f5e3b8',.35,sss=.3,coat=.6,bump=.1); nu=solid('nu','#7a3cb8',.35,coat=.5); gl_=solid('pu','#fff4a8',.3,emit=3.0); g=R(7)
    C=V((-3.3,.2,0)); blob('sm',C,(.78,.70,.60),bo,wob=.16,freq=1.4,sub=5); blob('nu',C+V((.05,-.50,.08)),.27,nu,sub=4)
    for i in range(7):
        a=.75+i*(2*pi-1.5)/6; d=V((math.cos(a),.25*math.sin(i*2),math.sin(a))); p=C+d*.5; q=C+d*1.25+V((0,0,.12*math.sin(i))); tube([p,C+d*.9,q],.115,bo)
        for s in(-1,1): b=a+.45*s; e=V((math.cos(b),.2*s,math.sin(b))); tube([q-d*.1,q+e*.35,q+e*.75+d*.1],.06,bo); tube([q+e*.35,q+e*.5+d*.35],.04,bo)
    F=lambda u:V((-2.7+6.1*u,.1*math.sin(u*5),.2-.25*u+.38*math.sin(u*5.2))); tube([F(u) for u in np.linspace(0,1,24)],.085,bo)
    for i in range(6): a=.10+.145*i; tube([F(u) for u in np.linspace(a,a+.118,8)],.185,my)
    for k in(-1,-.35,.35,1): e=F(1); tube([e,e+V((.35,0,.28*k)),e+V((.75,0,.62*k))],.05,bo); blob('tp',e+V((.78,0,.64*k)),.11,bo,sub=3)
    P=[blob('p%d'%i,(0,0,0),(.13,.13,.13),gl_,sub=3) for i in range(5)]; c=camera((0,-9,0),(0,0,0),50)
    def f(t):
        for i,o in enumerate(P): u=(t*1.6-.05*i)%1.0 if t*1.6-.05*i>0 else 0; o.location=F(u)+V((0,-.20,.02)); o.scale=(.15*max(.01,1-.17*i)*(1 if .02<u<.98 else .001),)*3
        drift(M,t); orbit(c,(-.35,0,-.25),14.6,-.16,.08,1.0,.4,t)
    return f
for n in('nerve','beetle','collect','pitfall','herb','ecell','foods','enz','tests'): setattr(org,n,globals()[n])
org.OUT=OUT
if __name__=='__main__': src=open(HERE+'org.py').read().split("if __name__=='__main__':")[1]; exec(compile('if True:'+src,'run','exec'))
