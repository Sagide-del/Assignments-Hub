"""3D pictures for the parents' guides to Social Sciences and to Arts and Sports Science."""
import sys; import car; from car import *; from bio import leaf
OUT=HERE+('osq/' if SQ else 'ofr/')
org.BG.update(globe=('#1f4f7a','#050d18'),mic=('#5a2f6b','#0d0614'),scales=('#1f4a5f','#050d14'),cap=('#23406e','#060b16'),steps=('#1c5a52','#04100e'),friends=('#6b4a1a','#120b04'),music=('#6b2a3f','#14060b'),paint=('#2b4f6b','#060e16'),sport=('#2f6b3a','#06140a'))
W=lambda a,b:a if not SQ else b
def bubble(col,w,h,s=1,tail=-1,lines=2,lc='#ffffff'):
    P=outline(w,h,6,90); b=plate('bb',P,-.07,.07,solid('bu'+col,col,.3,coat=.8),.04); t=plate('tl',[(tail*.1,-h*.75),(tail*.45,-h*.75),(tail*.5,-h*1.45)][::tail],-.05,.05,solid('bu'+col,col,.3,coat=.8),.02); O=[b,t]; m=solid('wl'+lc,lc,.3,emit=.3)
    for i in range(lines): l=plate('ln',outline(w*(.62-.18*(i==lines-1)),.055,6,40),.07,.10,m,.006); l.location=(-.0-w*.09*(i==lines-1),h*(.30-.60*i/max(1,lines-1)) if lines>1 else 0,0); O.append(l)
    G=group((0,0,0),O,(pi/2,0,0)); G.scale=(s,)*3; return G
LAND=[(20,5,26),(2,20,20),(28,-18,16),(38,8,10),(10,48,18),(50,50,26),(80,55,30),(100,35,24),(78,20,12),(105,15,9),(115,0,9),(135,-25,17),(-100,45,26),(-85,55,20),(-95,25,12),(-60,-8,20),(-65,-30,13),(-42,72,13),(25,62,10),(46,-19,4),(45,25,12),(-75,5,9)]
def globe():
    sun((0,0,.5)); br=solid('br','#d9a441',.22,metal=1,coat=.4); R0=1.75
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7,radius=R0); s=bpy.context.object; sea=solid('se','#1f78c8',.18,coat=1); ld=solid('ld','#7cc043',.5,bump=.15,scale=6,color2='#c9b458'); s.data.materials.append(sea); s.data.materials.append(ld)
    L_=[(V((math.cos(math.radians(b))*math.cos(math.radians(a)),math.cos(math.radians(b))*math.sin(math.radians(a)),math.sin(math.radians(b)))),math.cos(math.radians(r))) for a,b,r in LAND]; nz=lambda d:.05*noise.noise(d*4)+.03*noise.noise(d*9)
    me=s.data; hgt=[]
    for v in me.vertices: d=v.co.normalized(); k=max((d.dot(c)-r)/(1-r) for c,r in L_)+nz(d)*3; hgt.append(k); v.co=d*(R0+(.045 if k>0 else 0)+.02*max(0,noise.noise(d*7))*(k>0.1))
    for p in me.polygons: p.material_index=int(sum(hgt[i] for i in p.vertices)>0); p.use_smooth=True
    E=group((0,0,0),[s],(0,math.radians(0),0)); T=group((0,0,.55),[E],(0,math.radians(20),0)); A=np.linspace(-pi/2-.1,pi/2+.1,30); a=tube([(2.02*math.cos(x),0,2.02*math.sin(x)) for x in A],.06,br); pn=[lathe('pi',[(0,-.14),(.09,-.1),(.09,.1),(0,.14)],br,24) for _ in(0,1)]; pn[0].location=(0,0,1.95); pn[1].location=(0,0,-1.95); H=group((0,0,.55),[a]+pn,(0,math.radians(20),0)); wd=solid('wd','#6f4522',.4,bump=.2,scale=5,color2='#8a5a30',coat=.5)
    lathe('bs',[(0,-2.05),(1.15,-2.05),(1.2,-1.95),(1.0,-1.82),(.35,-1.72),(.16,-1.55),(.12,-1.35),(0,-1.35)],wd,70); floor(-2.05,'#12324f')
    B=[(bubble(LIME,.62,.36,1.0,1,2,'#101820'),V(W((-3.1,-.6,1.55),(-1.5,-1.4,2.75))),.10),(bubble(AMB,.62,.36,1.0,-1,2,'#101820'),V(W((3.1,-.6,1.95),(1.75,-1.2,2.55))),.22),(bubble('#e0507a',.55,.34,.95,1,2),V(W((-3.2,-.4,-.35),(-1.9,-1.6,-.95))),.34),(bubble('#8f6bff',.55,.34,.95,-1,1),V(W((3.2,-.5,-.05),(1.95,-1.5,-.75))),.46)]; S0=[b.scale[0] for b,_,_ in B]; c=camera((0,-9,1),(0,0,0),50)
    def f(t):
        E.rotation_euler=(0,0,-pi/2+.14-1.1*(ease(t)-.5))
        for (b,p,d),s_ in zip(B,S0): k=seg(t,d,d+.16); b.location=p+V((0,0,.07*math.sin(t*9+p.x))); b.scale=(max(.0001,s_*k*(1+.15*math.sin(k*pi))),)*3; b.rotation_euler=(pi/2,0,-.05*p.x/3)
        orbit(c,(0,0,W(.45,.55)),W(13.2,12.6)-.7*ease(t),-.10,.10,.8,.4,t)
    return f
def mic():
    sun((0,0,1)); floor(0,'#2c1738'); ch=solid('ch','#c9d2da',.2,metal=1); dk=solid('dk','#1b2026',.35,coat=.6); pp=solid('pp','#f2ecdc',.75); ik=solid('ik','#39424a',.7); rd=solid('rd','#d8392f',.35,coat=.7); X=W(1.55,.95)
    H=[blob('gr',(0,0,3.05),(.62,.62,.72),solid('gm','#8d98a3',.35,metal=.9,bump=1.0,scale=42),sub=6),lathe('cl',[(0,2.52),(.60,2.52),(.66,2.62),(.66,2.76),(.60,2.84)],ch,70),lathe('bd',[(0,.9),(.20,.9),(.26,1.1),(.50,2.45),(.56,2.56),(0,2.56)],dk,70),lathe('rg',[(.43,1.95),(.47,1.95),(.50,2.10),(.46,2.10)],solid('li',LIME,.3,coat=.6,emit=.3),70),box(.16,.10,.34,rd,(0,-.37,1.62),.04)]; G=group((X,0,.12),H,(0,0,0)); lathe('st',[(0,0),(.85,0),(.88,.08),(.5,.16),(.16,.24),(.12,1.15),(0,1.15)],ch,70).location=(X,0,0)
    # a folded newspaper: our own headline and plain lines
    nx,ny=W((-1.75,-.25),(-.95,-1.0)); N=[box(3.0,2.1,.10,pp,(0,0,.06),.02),box(3.0,.06,.14,pp,(0,1.02,.08),.02)]; t=text('SCHOOL NEWS',(0,.74,.115),.33,ik,(0,0,0),.004); N.append(t); N.append(box(2.7,.02,.008,ik,(0,.52,.114),.001)); N.append(box(1.2,.95,.012,solid('ph','#4aa8d8',.5),(-.74,-.12,.114),.01)); N.append(blob('sn',(-.45,.12,.118),(.14,.14,.01),solid('sy','#ffc93c',.4),sub=4)); N.append(plate('ml',[(-1.3,-.55),(-.95,.02),(-.72,-.28),(-.5,-.08),(-.18,-.55)],.120,.128,solid('mt','#2f7f4a',.5),.002))
    for i in range(8): N.append(box(1.25-(.35 if i==7 else 0),.045,.008,ik,(.75-(.17 if i==7 else 0),.33-.155*i,.114),.002))
    for i in range(2): N.append(box(1.2,.045,.008,ik,(-.74,-.72-.14*i,.114),.002))
    P=group((nx,ny,0),N,(0,0,.16)); pn=group((nx+W(.9,.6),ny-1.15,.22),[lathe('p1',[(0,0),(.02,.03),(.07,.22),(.08,1.5),(.07,1.55),(0,1.55)],solid('pn','#2b6fe0',.3,coat=.8),30)],(0,pi/2,.25)); wv=[]
    for i in range(3):
        for s in(-1,1): r=.95+.33*i; o=tube([(s*r*math.cos(a),0,r*math.sin(a)) for a in np.linspace(-.55,.55,9)],.035,solid('wv','#ffd76a',.3,emit=1.2)); o.location=(X,0,3.1); wv.append((o,i))
    c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        for o,i in wv: k=max(0,math.sin(t*20-i*1.1)); o.scale=(.9+.1*k,)*3 if k>.12 else (.0001,)*3
        G.rotation_euler=(0,0,.25*math.sin(t*3)); q=ease(t); c.location=mix((-2.4,-13.8,4.6),(1.2,-12.9,3.8),q) if not SQ else mix((-1.3,-12.2,5.2),(.9,-11.2,4.5),q); aim(c,(0,0,W(1.85,1.7)))
    return f
def scales():
    sun((0,0,1.5)); floor(0,'#123043'); br=solid('br','#d9a441',.22,metal=1,coat=.5); wd=solid('wd','#6b3f1d',.35,bump=.2,scale=5,color2='#8a5a30',coat=.6); X=W(-.9,-.15); Z=3.35
    lathe('bs',[(0,0),(.95,0),(1.0,.1),(.8,.2),(.3,.32),(.14,.5),(.10,1.0),(.16,1.15),(.10,1.3),(.09,Z),(.2,Z+.08),(.2,Z+.22),(.08,Z+.34),(.11,Z+.46),(0,Z+.58)],br,70).location=(X,0,0); L_=W(1.75,1.35)
    bm=group((X,0,Z+.12),[tube([(-L_,0,0),(-L_*.5,0,.14),(0,0,.04),(L_*.5,0,.14),(L_,0,0)],.07,br)]+[blob('kn',(s*L_,0,0),.11,br,sub=4) for s in(-1,1)]); PN=[]
    pa=solid('pa','#e0503a',.5); gn=[solid('q%d'%i,x,.5,coat=.3) for i,x in enumerate((LIME,'#4aa8ff',AMB,'#e0507a'))]
    for s in(-1,1):
        O=[lathe('pn',[(0,-1.62),(.42,-1.58),(.68,-1.42),(.72,-1.36),(.66,-1.38),(.40,-1.52),(0,-1.56)],br,60)]+[tube([(0,0,0),(.66*math.cos(a),.66*math.sin(a),-1.38)],.016,br) for a in(.5,.5+2*pi/3,.5+4*pi/3)]
        if s<0: O+=[lathe('pw',[(0,-1.56),(.17,-1.55),(.10,-1.30),(0,-1.28)],gn[i],30) for i in range(3)]+[blob('ph',(0,0,-1.17),.115,gn[i],sub=4) for i in range(3)]; [setattr(o,'location',(o.location.x+p[0],o.location.y+p[1],o.location.z)) for o,p in zip(O[4:],[(-.24,-.08),(.24,-.08),(0,.2)]*2)]
        else: O+=[box(.72,.52,.13,gn[1],(0,0,-1.44),.03),box(.66,.46,.05,solid('pg','#f4f0e2',.7),(.02,0,-1.345),.01),box(.68,.5,.12,gn[3],(0,.0,-1.25),.03,(0,0,.3))]
        PN.append((group((0,0,0),O),s))
    # gavel and its block
    gx,gy=W((2.35,-.5),(1.35,-1.55)); k_=W(1,.72); bl=lathe('bk',[(0,0),(.62,0),(.66,.05),(.62,.2),(0,.22)],wd,60); bl.location=(gx,gy,0); bl.scale=(k_,)*3; hd=lathe('hd',[(0,-.55),(.30,-.55),(.33,-.5),(.33,-.34),(.27,-.30),(.27,.30),(.33,.34),(.33,.5),(.30,.55),(0,.55)],wd,60); hr=[lathe('hr',[(.275,z-.04),(.295,z-.04),(.295,z+.04),(.275,z+.04)],br,60) for z in(-.22,.22)]; hn=lathe('hn',[(0,0),(.08,.0),(.07,.9),(.10,1.7),(.07,1.9),(0,1.92)],wd,30); hn.rotation_euler=(0,pi/2,0)
    GV=group((gx,gy,0),[hd,hn]+hr); GV.scale=(k_,)*3; c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        a=.20*math.cos(t*13)*math.exp(-2.4*t); bm.rotation_euler=(0,a,0)
        for g,s in PN: g.location=(X+s*L_*math.cos(a),0,Z+.12-s*L_*math.sin(a)); g.rotation_euler=(0,.25*a*math.sin(t*9),0)
        u=cl((t-.30)/.14); h=(1-u*u) if t<.44 else .22*abs(math.sin(cl((t-.44)/.14)*pi)); GV.location=(gx,gy,.56*k_+.02+1.0*k_*h*(1 if t>.30 else 1)); GV.rotation_euler=(pi*0,-.55*h,W(.85,.45)); 
        q=ease(t); c.location=mix((-2.0,-12.8,3.6),(1.2,-11.8,2.9),q) if not SQ else mix((-1.2,-12.6,4.4),(.9,-11.6,3.7),q); aim(c,(W(.35,.1),0,W(1.95,1.85)))
    return f
def cap():
    sun((0,0,1)); floor(0,'#142544'); nv=solid('nv','#141d33',.95,bump=.1,scale=60); go=solid('go','#e6a82e',.3,metal=.6,coat=.5); pg=solid('pg','#f4f0e2',.75); rb=solid('rb','#d8392f',.35,coat=.6); X=W(-.5,0)
    z=0; 
    for i,(c_,w,d,h,r) in enumerate((('#2b6fe0',3.1,2.2,.46,.06),(LIME,2.8,2.0,.40,-.10),('#e0503a',2.9,2.05,.44,.03))):
        m=solid('c%d'%i,c_,.45,coat=.4); B=[box(w,d,.06,m,(0,0,.03),.025),box(w,d,.06,m,(0,0,h-.03),.025),box(.10,d,h,m,(-w/2+.03,0,h/2),.04),box(w-.16,d-.14,h-.10,pg,(.02,0,h/2),.01),box(.012,d*.5,.05,go,(-w/2-.026,0,h/2),.004)]
        for j in range(4): B.append(box(w-.3,.004,.008,solid('pl','#cfc7b0',.8),(0,-d/2+.069,.10+j*(h-.2)/3),.001))
        group((X,0,z),B,(0,0,r)); z+=h
    Q=1.28; bd=[box(2*Q,2*Q,.08,nv,(0,0,.62),.025),lathe('bt',[(0,.66),(.10,.66),(.10,.72),(0,.75)],go,30),lathe('cp',[(.80,.0),(.86,.0),(.80,.60),(0,.62)],nv,70)]; bd[0].rotation_euler=(0,0,pi/4); tp=V((Q*.92,-Q*.52,.66)); bd.append(tube([(0,0,.72),(Q*.5,-Q*.28,.70),tp,tp+V((.05,-.04,-.35))],.028,go)); ts=[lathe('ts',[(0,0),(.05,-.02),(.07,-.12),(.055,-.17),(.10,-.55),(0,-.56)],go,24)]; TS=group(tp+V((.05,-.04,-.33)),ts); bd.append(TS); C=group((X,0,z),bd); C.scale=(1.12,)*3
    dx,dy=W((2.75,-.7),(1.35,-1.85)); k=W(1,.78); sc=lathe('sc',[(0,-1.0),(.10,-1.0),(.24,-1.01),(.25,-.98),(.25,.98),(.24,1.01),(.10,1.0),(0,1.0)],pg,50); rr=lathe('rr',[(.255,-.13),(.275,-.13),(.275,.13),(.255,.13)],rb,50); D=group((dx,dy,.28*k),[sc,rr,box(.34,.06,.20,rb,(.0,-.29,0),.04),box(.12,.04,.5,rb,(-.24,-.28,-.10),.02,(0,.6,0)),box(.12,.04,.5,rb,(-.24,-.28,.10),.02,(0,-.6,0))],(0,pi/2,.35)); D.scale=(k,)*3; M=motes(36,'#ffe2a8',(5,4,3)); cm=camera((0,-9,3),(0,0,1),50)
    def f(t): u=cl(t/.30); h=2.2*(1-u)**2+(.18*abs(math.sin(cl((t-.30)/.16)*pi)) if t>.30 else 0); C.location=(X,0,z+h); C.rotation_euler=(.10*(1-u),.08*(1-u),.25-.25*u+.10); TS.rotation_euler=(.25*math.sin(t*14)*math.exp(-2*t),.35*math.sin(t*16)*math.exp(-1.8*t),0); drift(M,t); q=ease(t); cm.location=mix((-2.2,-11.6,4.2),(1.3,-10.8,3.5),q) if not SQ else mix((-1.3,-12,5.0),(.9,-11.2,4.3),q); aim(cm,(W(.35,.1),0,W(1.35,1.15)))
    return f
def steps():
    sun((0,0,1.2)); floor(0,'#0f3a34'); M=[solid('s%d'%i,c,.4,coat=.6,bump=.05) for i,c in enumerate(('#4aa8ff','#39c0a8',AMB,LIME))]; dk=solid('dk','#101820',.5); w=W(1.55,1.12); S=[]
    for i,(g,h) in enumerate((('E',.75),('D',1.45),('C−',2.15),('C+',2.85))): x=(i-1.5)*(w+.04)-W(.25,0); b=box(w,1.7,h,M[i],(0,0,h/2),.07); tx=text(g,(0,-.875,h-.40),W(.66,.52),dk); S.append((group((x,0,0),[b,tx]),.04+.09*i,h,x))
    fl=solid('fl','#e0392f',.5,coat=.3); po=solid('po','#dfe6ea',.3,metal=.7); x,h=S[3][3],2.85; n=14; v=[(.95*i/n,0,j*.55) for i in range(n+1) for j in(0,1)]; F=mesh('fg',v,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)],fl); mod(F,'SOLIDIFY',thickness=.02); P=group((x,.1,h),[lathe('pl',[(0,0),(.035,0),(.035,1.55),(0,1.58)],po,24),F]); F.location=(.03,0,.95)
    sh=solid('sk','#f0a92a',.35,coat=.8); B=blob('ba',(0,0,0),.26,sh,sub=5); c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        for g,d,_,_x in S: k=seg(t,d,d+.14); g.scale=(1,1,max(.001,k*(1+.08*math.sin(k*pi))))
        k=seg(t,.44,.56); P.scale=(max(.0001,k),)*3
        for i in range(n+1):
            for j in(0,1): F.data.vertices[2*i+j].co.y=.09*math.sin(i*.55-t*34)*i/n
        u=cl((t-.42)/.50)*3.999 if t>.42 else 0; i=min(3,int(u)); r=u-i; a=S[max(0,i-1)]; b=S[i]
        if t<.42: p=(S[0][3],-.25,.75*seg(t,.04,.18)+.26)
        elif i==0: p=(S[0][3],-.25,.75+.26+.10*abs(math.sin(r*pi)))
        else: e=ease(cl(r*1.5)); p=(a[3]+(b[3]-a[3])*e-(.25 if i==3 else 0)*e,-.25,a[2]+(b[2]-a[2])*e+.26+.75*math.sin(e*pi))
        B.location=p; q=ease(t); c.location=mix((-2.6,-15.6,4.3),(1.0,-14.8,3.7),q) if not SQ else mix((-1.5,-12.8,4.6),(.8,-11.8,4.0),q); aim(c,(W(.05,0),0,W(2.0,1.7)))
    return f
def friends():
    sun((0,0,1)); floor(0,'#3f2c10'); C=(LIME,'#4aa8ff',AMB,'#e0507a','#8f6bff'); SK=('#8a5836','#a5704a','#784a2e','#96623e','#b07c52'); light((0,-9,4),260,5,'#fff3e2',(0,0,1.8)); G=[]; X=W(1,.66)
    for i,(x,y,s) in enumerate(((-3.0,.4,.95),(-1.6,-.15,1.0),(0,-.75,1.14),(1.6,-.15,1.0),(3.0,.4,.95))):
        if SQ: x,y=((-1.95,.9),(1.95,.9),(0,-1.1),(-1.25,-.1),(1.25,-.1))[i]
        m=solid('b%d'%i,C[i],.4,coat=.5); b=lathe('bo',[(0,0),(.52,0),(.56,.08),(.50,.55),(.42,1.0),(.30,1.28),(.14,1.38),(0,1.38)],m,60); sk=solid('k%d'%i,SK[i],.5,sss=.1); hd=blob('he',(0,0,1.78),(.38,.38,.43),sk,sub=5); hr=blob('ha',(0,.07,1.93),(.41,.40,.36),solid('hr','#17110d',.85,bump=.9,scale=22),.12,4,i,5); O=[b,hd,hr]
        if i in(1,3): O+=[blob('pu',(.34*q,.10,2.22),.21,bpy.data.materials['hr'] if 'hr' in bpy.data.materials else solid('hr','#17110d',.85),.16,4,i+5*q,5) for q in(-1,1)]
        for q in(-1,1): O.append(blob('ey',(.13*q,-.355,1.79),.038,solid('ey','#101010',.2,coat=1),sub=3))
        O.append(tube([(-.10,-.355,1.62),(0,-.375,1.585),(.10,-.355,1.62)],.016,solid('mo','#3a1812',.5))); g=group((x,y,0),O); g.scale=(s*W(1,.9),)*3; G.append((g,x,y,s*W(1,.9)))
    B=[(bubble(C[a],.52,.32,.92,tl,2,lc),V(p),d) for a,tl,p,d,lc in ((0,1,W((-3.35,.2,3.0),(-2.1,.6,3.05)),.14,'#101820'),(3 if not SQ else 1,-1,W((1.9,-.3,3.15),(2.1,.6,3.05)),.30,'#ffffff'),(2,1,W((-.45,-.8,3.45),(-.35,-1.0,3.25)),.46,'#101820'))]; S0=[b.scale[0] for b,_,_ in B]; c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        for i,(g,x,y,s) in enumerate(G): g.rotation_euler=(0,.03*math.sin(t*10+i*1.7),(-.16*x if i!=2 else 0)+.12*math.sin(t*6+i*2)); g.location=(x,y,.05*abs(math.sin(t*11+i*1.3)))
        for (b,p,d),s_ in zip(B,S0): k=seg(t,d,d+.13); b.location=p+V((0,0,.05*math.sin(t*10+p.x))); b.scale=(max(.0001,s_*k*(1+.15*math.sin(k*pi))),)*3
        q=ease(t); c.location=mix((-2.0,-12.4,3.6),(1.3,-11.6,3.0),q) if not SQ else mix((-1.1,-12.4,4.3),(.9,-11.6,3.7),q); aim(c,(0,0,W(1.75,1.65)))
    return f
def music():
    sun((0,0,1.2)); floor(0,'#3a1522'); wd=solid('wd','#a8582a',.3,bump=.12,scale=3,color2='#c4743a',coat=.8); w2=solid('w2','#e0a860',.35,bump=.1,scale=3,coat=.8); dk=solid('dk','#2a1810',.4,coat=.5); hide=solid('hi','#f0e2c4',.7,bump=.15,scale=12); rp=solid('rp','#f4ecd8',.7); st=solid('st','#e8edf0',.2,metal=1); k=W(1,.82)
    # a goblet hand drum
    D=[lathe('dr',[(0,0),(.52,0),(.56,.06),(.50,.2),(.34,.75),(.33,.95),(.50,1.35),(.72,1.75),(.76,2.1),(.74,2.12),(0,2.12)],wd,80),lathe('dh',[(0,2.17),(.70,2.17),(.78,2.12),(.79,1.95),(.77,1.94)],hide,80)]
    for i in range(14): a=2*pi*i/14; b=a+pi/14; D.append(tube([(.80*math.cos(a),.80*math.sin(a),1.97),(.53*math.cos(b),.53*math.sin(b),1.30)],.02,rp)); D.append(tube([(.53*math.cos(b),.53*math.sin(b),1.30),(.80*math.cos(a+pi/7),.80*math.sin(a+pi/7),1.97)],.02,rp))
    for z,r in((1.97,.80),(1.30,.52),(.12,.58)): D.append(tube([(r*math.cos(a),r*math.sin(a),z) for a in np.linspace(0,2*pi,40)],.035,rp if z>1 else dk))
    DR=group(W((-2.55,0,0),(-1.45,.35,0)),D); DR.scale=(k*1.1,)*3
    # a guitar leaning back
    f_=spline([(0,-1.05),(.62,-.98),(.92,-.55),(.80,-.08),(.55,.18),(.56,.45),(.66,.75),(.48,1.08),(.18,1.18),(0,1.18)]); Hf=[tuple(f_(u)) for u in np.linspace(0,1,60)]; P=[(max(0,x),y) for x,y in Hf]+[(-max(0,x),y) for x,y in Hf[::-1]][1:-1]; P=P[::1]
    def ccw(P): return P if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(P,P[1:]+P[:1]))>0 else P[::-1]
    P=ccw(P); GT=[plate('gb',P,-.18,.18,wd,.05),plate('gt',[(x*.965,y*.97) for x,y in P],.18,.205,w2,.01),plate('gh',circ(.26),.2,.212,dk,.002),plate('gr',circ(.31),.2,.209,solid('gl','#1b6f5f',.4),.002),box(.24,2.0,.10,dk,(0,1.72,.20),.02),box(.36,.62,.09,wd,(0,2.98,.17),.05),box(.62,.13,.07,dk,(0,-.55,.235),.02)]
    for i in range(9): GT.append(box(.24,.014,.02,st,(0,2.55-.17*i-.006*i*i*0,.255),.003))
    SR=[tube([(-.075+.03*i,-.55,.285),(-.075+.03*i,2.75,.275)],.006,st) for i in range(6)]; GT+=SR
    for i in range(6): s=1 if i%2 else -1; GT.append(lathe('pg',[(0,0),(.035,0),(.035,.13),(.06,.15),(.06,.20),(0,.20)],st,16)); GT[-1].rotation_euler=(0,s*pi/2,0); GT[-1].location=(.17*s,2.78+.18*(i//2),.17)
    GG=group(W((.35,.35,.98),(.85,.25,1.04)),GT,(pi/2-.16,W(.10,.10),0)); GG.scale=(W(.95,1.0),)*3
    # notes float up
    def note(c_): m=solid('n'+c_,c_,.3,coat=.8,emit=.25); h=blob('nh',(0,0,0),(.20,.11,.15),m,sub=4); return group((0,0,0),[h,box(.05,.05,.78,m,(.17,0,.38),.02),tube([(.17,0,.76),(.33,0,.62),(.38,0,.42)],.035,m)])
    N=[(note(c_),V(p),d) for c_,p,d in ((LIME,W((2.3,-.3,1.0),(-.35,-1.2,.7)),0),('#4aa8ff',W((3.2,-.1,.6),(1.9,-1.0,.6)),.33),(AMB,W((2.75,-.6,.3),(-1.9,-1.1,.9)),.66),('#ff8fb0',W((3.8,.3,1.1),(.5,-1.3,.5)),.5))]; c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        b=abs(math.sin(t*22)); DR.scale=(k*1.1*(1+.012*b),k*1.1*(1+.012*b),k*1.1*(1-.018*b))
        for i,s in enumerate(SR): s.location.x=.004*math.sin(t*160+i)*math.exp(-3*((t*3)%1))
        for g,p,d in N: u=(t*1.5+d)%1; g.location=p+V((.25*math.sin(u*7),0,2.9*u)); g.scale=(max(.0001,math.sin(pi*u)**.6*.95),)*3; g.rotation_euler=(0,.25*math.sin(u*8),0)
        q=ease(t); c.location=mix((-2.0,-13.8,3.9),(1.5,-13.0,3.2),q) if not SQ else mix((-1.2,-12.6,4.4),(.9,-11.8,3.7),q); aim(c,(W(.45,.05),0,W(1.95,1.95)))
    return f
def paint():
    sun((0,0,1)); floor(0,'#17303f'); wd=solid('wd','#c08a50',.4,bump=.15,scale=4,color2='#a87038',coat=.5); dk=solid('dk','#1b2026',.4,coat=.5); wh=solid('wh','#f4f4ee',.5); st=solid('st','#c9d2da',.25,metal=1); COL=('#e0392f','#ffb02e','#ffe14d','#5fbf3f','#2b8fe0','#8f5bd8')
    f_=spline([(1.7,0),(1.55,.85),(.6,1.28),(-.7,1.2),(-1.65,.6),(-1.75,-.25),(-1.1,-.72),(-.55,-.55),(-.15,-.80),(.35,-1.18),(1.2,-.85),(1.7,0)]); P=[tuple(f_(u)) for u in np.linspace(0,1,120)][:-1]; hole=[(-1.0+.20*math.cos(a),-.28+.15*math.sin(a)) for a in np.linspace(0,2*pi,30,endpoint=False)]
    O=[plate('pl',P,0,.10,wd,.03),plate('ho',hole,.095,.104,dk,.001)]
    for i,(x,y) in enumerate(((-1.25,.38),(-.62,.78),(.10,.88),(.80,.70),(1.22,.16),(.78,-.45))): O.append(blob('pt',(x,y,.13),(.24,.20,.10),solid('p%d'%i,COL[i],.12,coat=1),.28,4,i,5))
    PL=group(W((-2.05,-.55,.05),(-.75,-1.35,.05)),O,(.0,0,.12)); PL.scale=(W(1.08,.9),)*3
    BR=[]
    for i,(c_,a) in enumerate((('#e0392f',-.20),('#2b8fe0',.02),(LIME,.24))): BR.append(group((W(.72,-.95)+.16*i,W(.85,.75),.45),[lathe('bh',[(0,0),(.05,.02),(.085,.5),(.055,1.35),(0,1.36)],solid('bh'+c_,c_,.3,coat=.9),24),lathe('bf',[(.055,1.33),(.075,1.36),(.075,1.62),(.06,1.62)],st,24),lathe('bt',[(.06,1.6),(.10,1.74),(.06,1.95),(0,2.08)],solid('bt','#3a2a1c',.8),24)],(-.10*i,a,0)))
    j=lathe('jr',[(.0,.02),(.40,.02),(.44,.1),(.44,.98),(.47,1.02)],film('jr','#bfe6f2','#ffffff',clear=.9,glow=.12,rough=.04,edge=.3),60); j.location=(W(.88,-.79),W(.85,.75),0); w_=lathe('jw',[(0,.05),(.39,.05),(.41,.1),(.41,.55),(0,.55)],liq('jw','#4aa8ff',.5,glow=.1),60); w_.location=j.location
    # a clapper board
    cx,cy=W((2.75,-.35),(1.15,-.1)); B=[box(2.3,.12,1.45,dk,(0,0,.74),.03)]
    for i in range(3): B.append(box(2.1,.01,.022,wh,(0,-.064,.95-.28*i),.002))
    B.append(box(.022,.01,.5,wh,(-.1,-.064,.40),.002)); B.append(plate('py',[(-.13,-.17),(.19,0),(-.13,.17)],.05,.07,solid('py',LIME,.3,emit=.3),.005)); B[-1].rotation_euler=(pi/2,0,0); B[-1].location=(.5,0,.40)
    def bar(z): 
        L_=[box(2.3,.13,.24,wh,(1.15,0,z),.02)]
        for i in range(5): L_.append(plate('st',[(.10+.46*i,-.115),(.32+.46*i,-.115),(.44+.46*i,.115),(.22+.46*i,.115)],.060,.072,dk,.001)); L_[-1].rotation_euler=(pi/2,0,0); L_[-1].location=(0,0,z)
        return L_
    lo=group((-1.15,0,1.58),bar(0)); up=group((-1.15,0,1.72),bar(.125)); CB=group((cx,cy,0),B+[lo,up],(-.10,0,W(-.22,-.16))); CB.scale=(W(1.12,.92),)*3; c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        a=.60 if t<.30 else .60*(1-cl((t-.30)/.05)) if t<.35 else .10*abs(math.sin(cl((t-.35)/.10)*pi)); up.rotation_euler=(0,-a,0)
        for i,b in enumerate(BR): b.rotation_euler=(-.10*i,(-.20,.02,.24)[i]+.03*math.sin(t*9+i*2),0)
        q=ease(t); c.location=mix((-2.0,-13.9,5.7),(1.4,-13.2,4.9),q) if not SQ else mix((-1.2,-11.8,5.8),(.9,-11.0,5.1),q); aim(c,(W(.25,.1),0,W(1.05,.75)))
    return f
def ball(r):
    """A football: 12 dark and 20 white panels, with seams."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7,radius=r); o=bpy.context.object; wh,bk=solid('fw','#f6f6f2',.35,coat=.5),solid('fb','#1a2028',.35,coat=.5); o.data.materials.append(wh); o.data.materials.append(bk); g=(1+5**.5)/2
    I=[V(p).normalized() for a in(-1,1) for b in(-g,g) for p in((0,a,b),(a,b,0),(b,0,a))]; H=[]
    for i in range(12):
        for j in range(i+1,12):
            for k in range(j+1,12):
                if all(abs((I[p]-I[q]).length-1.0515)<.02 for p,q in((i,j),(j,k),(i,k))): H.append((I[i]+I[j]+I[k]).normalized())
    al=math.cos(math.radians(0)); cen=[(v,1,1.0) for v in I]+[(v,0,1.0) for v in H]; C5,C6=.9393,.9149; hh=math.cos(math.radians(0))
    def near(d):
        s=sorted(((d.dot(v)/(C5 if p else C6),p) for v,p,_ in cen),reverse=True); return s[0][1],s[0][0]-s[1][0]
    gp=[]
    for v in o.data.vertices: d=v.co.normalized(); p,e=near(d); gp.append(p); v.co=d*(r*(1-.022*max(0,1-e/.028)))
    for f in o.data.polygons: f.material_index=int(near(f.center.normalized())[0]); f.use_smooth=True
    return o
def sport():
    sun((0,0,1)); tr=solid('tr','#c4502c',.85,bump=.9,scale=60); wl=solid('wl','#f4f4ee',.6); gr=solid('gr','#3f9a3a',.9,bump=.8,scale=30,color2='#57b347'); 
    mesh('tk',[(-14,-6,0),(14,-6,0),(14,2.1,0),(-14,2.1,0)],[(0,1,2,3)],tr); mesh('gs',[(-30,2.1,.0),(30,2.1,.0),(30,40,0),(-30,40,0)],[(0,1,2,3)],gr)
    for i in range(6): y=-4.6+1.28*i; mesh('ln',[(-14,y,.006),(14,y,.006),(14,y+.09,.006),(-14,y+.09,.006)],[(0,1,2,3)],wl)
    for x in(W(-3.9,-2.3),): mesh('sl',[(x,-6,.008),(x+.11,-6,.008),(x+.11,2.1,.008),(x,2.1,.008)],[(0,1,2,3)],wl)
    r=.85 if not SQ else .72; F=ball(r); go=solid('go','#f0b429',.2,metal=1,coat=.6); g2=solid('g2','#ffd76a',.3,metal=.9); rb=solid('rb','#2b6fe0',.5,coat=.2); rw=solid('rw','#f4f4ee',.5); mx=W(2.55,1.25)
    M=[lathe('md',[(0,-.07),(.66,-.07),(.74,-.03),(.74,.03),(.66,.07),(.60,.045),(0,.045)],go,80),plate('sr',[((.40 if i%2==0 else .17)*math.sin(i*pi/5),(.40 if i%2==0 else .17)*math.cos(i*pi/5)) for i in range(10)][::-1],.04,.10,g2,.015),ring('lp',circ(.13),circ(.08),-.03,.03,go,.01)]; M[2].location=(0,.82,0); 
    for s,mm in((-1,rb),(1,rb)): b=box(.30,1.9,.02,mm,(s*.36,1.72,.0),.008,(0,0,-s*.36)); M.append(b); M.append(box(.09,1.9,.026,rw,(s*.36,1.72,.0),.008,(0,0,-s*.36)))
    MD=group((mx,.2,2.85),[group((0,-.9,0),M)],(pi/2,0,0)); cn=solid('cn','#ff7a1f',.45,coat=.4); CN=[]
    for i,(x,y) in enumerate(W(((.9,-1.3),(1.9,-1.55),(3.6,-.9)),((-.3,-2.2),(.75,-2.3),(1.9,-1.5)))): lathe('cn',[(.0,.03),(.36,.03),(.36,.07),(.24,.09),(.06,.72),(0,.73)],cn,40).location=(x,y,0); lathe('cw',[(.185,.27),(.195,.27),(.143,.45),(.133,.45)],wl,40).location=(x,y,0)
    w=lathe('sw',[(0,0),(.36,0),(.40,.03),(.40,.10),(.36,.13),(0,.13)],solid('sw','#1b2026',.3,metal=.5,coat=.5),60); sf=lathe('sf',[(0,.135),(.33,.135),(.33,.14),(0,.141)],wl,60); hn=box(.022,.26,.01,solid('rd','#e0392f',.4),(0,.11,.15),.002); HN=group((0,0,0),[hn]); bt=lathe('sb',[(0,0),(.06,0),(.06,.12),(.09,.13),(.09,.2),(0,.2)],solid('sl2','#c9d2da',.2,metal=1),24); bt.rotation_euler=(-pi/2,0,0); bt.location=(0,.38,.065); SW=group(W((-.55,-1.9,.02),(-1.6,-2.2,.02)),[w,sf,HN,bt],(0,0,.3)); SW.scale=(W(1.25,1.1),)*3; c=camera((0,-9,3),(0,0,1),50)
    def f(t):
        u=ease(cl(t/.55)); x0,x1=W(-6.2,-3.6),W(-1.55,-.85); x=x0+(x1-x0)*u; h=abs(math.cos(cl(t/.55)*2.5*pi))*1.5*(1-cl(t/.55))**1.4; F.location=(x,W(.1,.5),r+h); F.rotation_euler=(.3,(x-x0)/r,.2); MD.rotation_euler=(pi/2,.16*math.sin(t*9)*math.exp(-1.0*t),.35*math.sin(t*5)); HN.rotation_euler=(0,0,-t*9)
        q=ease(t); c.location=mix((-2.0,-12.0,3.4),(1.3,-11.0,2.7),q) if not SQ else mix((-1.2,-12.2,4.0),(.9,-11.4,3.3),q); aim(c,(W(.35,0),0,W(1.5,1.5)))
    return f
for n in('globe','mic','scales','cap','steps','friends','music','paint','sport'): setattr(org,n,globals()[n])
org.OUT=OUT
if __name__=='__main__': src=open(HERE+'org.py').read().split("if __name__=='__main__':")[1]; exec(compile('if True:'+src,'run','exec'))
