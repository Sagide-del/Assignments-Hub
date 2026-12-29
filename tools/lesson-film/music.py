"""The 3D pictures for the rhythm lesson: a drum, a beat block that divides, and a road of four bars."""
import sys,math,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from kit import *
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; OUT=HERE+'mout/'; BEAT=24; pi=math.pi
HIT={"1":[0],"2":[0,.5],"4":[0,.25,.5,.75],"q":[0,.5,.75],"s":[0,.25,.5],"3":[0,1/3,2/3],"m":[0],"-":[]}
ease=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x))); mix=lambda a,b,t:tuple(x+(y-x)*t for x,y in zip(a,b))
def hits(beats): return [round((i+h)*BEAT) for i,b in enumerate(beats) for h in HIT[b]]
def lathe(name,prof,mat,n=96):
    v=[(r*math.cos(2*pi*j/n),r*math.sin(2*pi*j/n),z) for r,z in prof for j in range(n)]
    return mesh(name,v,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(prof)-1) for j in range(n)],mat)
def tube(name,pts,r,mat,closed=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=closed
    for p,q in zip(s.points,pts): p.co=(*q,1)
    c.materials.append(mat); o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); return o
def wood(name,a='#3a1a0c',b='#8a4a22',rough=.38):
    m=solid(name,a,rough,coat=.5); t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); N=t.nodes.new; L=t.links.new
    tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(5,5,.5); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=8; n.inputs['Distortion'].default_value=1.2
    r=N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.7; r.color_ramp.elements[0].color=rgb(a); r.color_ramp.elements[1].color=rgb(b)
    L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],n.inputs['Vector']); L(n.outputs[0],r.inputs[0]); L(r.outputs[0],p.inputs['Base Color']); bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.03; L(n.outputs[0],bp.inputs['Height']); L(bp.outputs[0],p.inputs['Normal']); return m
def glow(name,color,k):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); e=t.nodes.new('ShaderNodeEmission'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); e.inputs[0].default_value=rgb(color); e.inputs[1].default_value=k; t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0]); mx.inputs[0].default_value=1; m['k']=k; return m
def fade(m,a): next(n for n in m.node_tree.nodes if n.type=='MIX_SHADER').inputs[0].default_value=a
def stage(w,h,spp):
    reset(w,h,spp,('#6b3a20','#120a07')); bpy.context.scene.cycles.max_bounces=5; bpy.context.scene.render.threads_mode='FIXED'; bpy.context.scene.render.threads=int(os.environ.get('TH','4'))
    for n in bpy.context.scene.world.node_tree.nodes:
        if n.type=='BACKGROUND' and not n.inputs[0].is_linked: n.inputs[0].default_value=(.55,.42,.34,1); n.inputs[1].default_value=.32
    f=solid('floor','#140d09',.34); t=f.node_tree; N=t.nodes.new; L=t.links.new; o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Specular IOR Level'].default_value=.35
    # the floor melts into the background, so there is no hard edge behind the picture
    g=N('ShaderNodeNewGeometry'); vm=N('ShaderNodeVectorMath'); vm.operation='MULTIPLY'; vm.inputs[1].default_value=(0,1,0); ln=N('ShaderNodeVectorMath'); ln.operation='LENGTH'; sp=N('ShaderNodeSeparateXYZ'); mr=N('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs['From Min'].default_value=1.0; mr.inputs['From Max'].default_value=7.5; tr=N('ShaderNodeBsdfTransparent'); mx=N('ShaderNodeMixShader')
    L(g.outputs['Position'],sp.inputs[0]); L(sp.outputs['Y'],mr.inputs[0]); L(mr.outputs[0],mx.inputs[0]); L(p.outputs[0],mx.inputs[1]); L(tr.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=120); bpy.context.object.data.materials.append(f)
    light((-5,-6,8),1100,4,'#ffd9a8',(0,0,1.5)); light((6,4,5),900,3,'#ff9a4a',(0,0,1.5)); light((-6,5,4),700,3,'#c9f03a',(0,0,1.5)); light((4,-8,3),260,5,'#ffffff',(0,0,1.5))
    for o in bpy.data.objects:
        if o.type=='LIGHT': o.visible_glossy=False
# ---------- the drum
class Drum:
    R=1.0; Z=2.7
    def __init__(s,at=(0,0,0)):
        W=wood('w'); cream=solid('cream','#e8d3a6',.6); dark=solid('dark','#1a0c06',.5); rope=solid('rope','#cdb27c',.8,bump=.4,scale=30); R,Z=s.R,s.Z
        lathe('body',[(.0,.0),(.74,0),(.78,.06),(.74,.16),(.60,.34),(.57,.6),(.66,1.0),(.80,1.5),(.91,2.0),(.96,2.4),(.97,Z-.05),(.90,Z-.05)],W)
        for z,r in((.17,.75),(2.02,.925),(1.38,.785)): lathe('band',[(r-.03,z-.03),(r+.03,z-.02),(r+.03,z+.02),(r-.03,z+.03)],dark)
        # a carved zigzag in pale wood
        pr=lambda z:float(__import__('numpy').interp(z,[1.0,1.5,2.0,2.4],[.66,.80,.91,.96]))
        for za,zb in((1.46,1.94),):
            n=22; pts=[]
            for i in range(2*n):
                a=pi*i/n; z=za if i%2 else zb; r=pr(z)+.012; pts.append((r*math.cos(a),r*math.sin(a),z))
            tube('zig',pts,.028,cream,True)
            for i in range(n): a=2*pi*(i+.5)/n; z=(za+zb)/2+.0; o=blob('dot',((pr(z)+.012)*math.cos(a),(pr(z)+.012)*math.sin(a),zb-.09),.035,cream,sub=2)
        hide=solid('hide','#e9d9bb',.55,sss=.15,bump=.12,scale=14,color2='#cdb48a'); n=96; k=26; s.k,s.n=k,n; s.base=[]
        for i in range(k+1):
            r=R*i/k
            for j in range(n): s.base.append((r*math.cos(2*pi*j/n),r*math.sin(2*pi*j/n),Z))
        for r,z in((R+.03,Z-.02),(R+.035,Z-.08),(R+.02,Z-.3)):
            for j in range(n): q=.05*math.sin(9*2*pi*j/n+z*9) if z<Z-.2 else 0; s.base.append((r*math.cos(2*pi*j/n),r*math.sin(2*pi*j/n),z+q))
        s.skin=mesh('skin',s.base,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k+3) for j in range(n)],hide)
        ring=[((R+.05)*math.cos(2*pi*j/64),(R+.05)*math.sin(2*pi*j/64),Z-.17) for j in range(64)]; tube('hoop',ring,.045,rope,True); tube('hoop2',[(.80*math.cos(2*pi*j/64),.80*math.sin(2*pi*j/64),1.32) for j in range(64)],.04,rope,True)
        N=18; pts=[]
        for i in range(2*N):
            a=pi*i/N; lo=i%2; e=(R+.055,Z-.18) if not lo else (.82,1.32); q=(pi*(i+1)/N); r2=(.82,1.32) if not lo else (R+.055,Z-.18)
            for u in(0,.25,.5,.75): z=e[1]+(r2[1]-e[1])*u; r=max(e[0]+(r2[0]-e[0])*u,pr(min(2.4,z))+.02); b=a+(q-a)*u; pts.append((r*math.cos(b),r*math.sin(b),z))
        tube('lace',pts,.018,rope,True)
        sw=wood('sw','#6b3a18','#c98d4c',.35); s.sticks=[]
        for side in(1,-1):
            o=lathe('stick',[(0,0),(.03,.004),(.052,.03),(.058,.07),(.045,.12),(.032,.2),(.036,1.0),(.045,1.7),(.045,1.72),(0,1.73)],sw,20); s.sticks.append((o,side))
        g=solid('grain','#f3b53a',.35,metal=.5,emit=.25); rn=random.Random(3); s.grains=[]; o=blob('g',(0,0,-50),.013,g,sub=1)
        for i in range(90):
            a=rn.random()*2*pi; r=R*.9*rn.random()**.5; s.grains.append((copy(o,(0,0,0),.013*rn.uniform(.7,1.6)),r*math.cos(a),r*math.sin(a),rn.uniform(.45,1.25),rn.uniform(-.25,.25),rn.uniform(-.25,.25)))
        s.g=glow('ring','#c6ee2b',5); s.ring=mesh('ring',[(math.cos(2*pi*j/128)*q,math.sin(2*pi*j/128)*q,.012) for q in(.985,1.0) for j in range(128)],[(j,(j+1)%128,128+(j+1)%128,128+j) for j in range(128)],s.g)
    def at(s,f,H,loop=None,beats=True,until=None,lead=None):
        """f is the film frame. H holds the frames where the drum is struck. Hands take turns."""
        per=loop; J=[(h,i%2) for i,h in enumerate(H)]
        if per: J=[(h+per*q,(i+q*len(H))%2 if len(H)%2 and per>=2*BEAT else i%2) for q in(-2,-1,0,1,2) for i,h in enumerate(H)]
        if until is not None: J=[x for x in J if x[0]<until]          # the last beat: nothing comes after it
        past=[f-h for h,_ in J if h<=f+1e-6]; since=99 if lead is not None else min(past) if past else 99; T=since/30; amp=.07*math.exp(-T/.09)*math.cos(T*2*pi*9); Z=s.Z; R=s.R; hand=max((x for x in J if x[0]<=f+1e-6),default=(0,0))[1]
        co=[]; cx=.28*(1 if hand==0 else -1)
        for i,(x,y,z) in enumerate(s.base):
            if i<(s.k+1)*s.n: r2=(x*x+y*y); d=math.exp(-((x-cx)**2+(y+.12)**2)*3); z=Z-amp*(1-r2)*(.35+.9*d)
            co+=[x,y,z]
        s.skin.data.vertices.foreach_set('co',co); s.skin.data.update()
        for k,(o,side) in enumerate(s.sticks):
            mine=[h for h,w in J if w==k]; a=max([h for h in mine if h<=f+1e-6],default=None); b=min([h for h in mine if h>f+1e-6],default=None); up=.62
            if a is None and b is None: h=.45
            elif a is None: h=.5*ease((b-f)/7)
            elif b is None: h=.5*ease((f-a)/8)
            else: g=b-a; top=min(up,.05*g); u=(f-a)/g; h=top*math.sin(pi*u)**.75 if g<=24 else top*min(ease(u*g/9),ease((1-u)*g/8))
            if lead is not None: h=.5+(h-.5)*ease((lead+10)/10)            # hands wait, then come down on the first beat
            tip=Vector((side*.28,-.12,Z+.045+h*.75)); d=Vector((side*.62,-1.0,.36+h*1.05)).normalized(); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.location=tip-d*.02
        for o,x,y,v,dx,dy in s.grains:
            t=T; z=max(0,2.1*v*t-7.5*t*t)*1.0; o.location=(x+dx*t*(z>0),y+dy*t*(z>0),Z+.014+z)
        b=(f%BEAT)/BEAT; r=1.0+2.6*(1-(1-b)**2.2); s.ring.scale=(r,r,1); fade(s.g,(1-b)**1.6 if beats and lead is None and not(until and f>=until) else 0)
def drumshot(beats,loop,cam):
    d=Drum(); H=hits(beats); n=len(beats)*BEAT; c=camera((0,-7,4),(0,0,2),50)
    def at(f): d.at(f,H,n if loop else None); a,b,l=cam(f/n); c.location=a; aim(c,b); c.data.lens=l
    return at,n
def ends(beats,cam,loop=True):
    """14 frames of waiting hands, then the last beat with nothing after it."""
    d=Drum(); H=hits(beats); n=len(beats)*BEAT; c=camera((0,-7,4),(0,0,2),50); a,b,l=cam(0); c.location=a; aim(c,b); c.data.lens=l
    def at(i):
        if i<14: d.at(0,H,n if loop else None,lead=i-14)
        else: d.at(n-24+i-14,H,n if loop else None,until=n)
    return at,48 if loop else 14
def xd2(): return ends(['2'],fixed(*A3))
def xd4(): return ends(['4'],fixed(*A3))
def xd3(): return ends(['3','3'],fixed(*A3))
def xds(): return ends(['s'],fixed((2.6,-6.8,4.9),(0,.1,2.2),43))
def xlow(): return ends(['1'],fixed((3.3,-7.2,1.5),(0,0,1.6),40))
def xturna(): return ends(list('1421'),fixed((-3.4,-6.4,3.6),(0,.05,2.1),46),False)
def xturnb(): return ends(list('2311'),fixed((3.4,-6.4,3.6),(0,.05,2.1),46),False)
fixed=lambda a,b,l:(lambda t:(a,b,l))
A3=((-2.6,-7.0,4.8),(0,.05,2.15),43)
def opening(): return drumshot(['1','4','2','4'],0,lambda t:(mix((3.9,-7.4,2.0),(1.1,-5.3,5.0),ease(t)),mix((0,0,1.5),(0,0,2.35),ease(t)),46))
def d2(): return drumshot(['2'],1,fixed(*A3))
def d4(): return drumshot(['4'],1,fixed(*A3))
def d3(): return drumshot(['3','3'],1,fixed(*A3))
def ds(): return drumshot(['s'],1,fixed((2.6,-6.8,4.9),(0,.1,2.2),43))
def macro(): return drumshot(['4'],1,fixed((.9,-3.4,3.95),(0,.05,2.82),46))
def low(): return drumshot(['1'],1,fixed((3.3,-7.2,1.5),(0,0,1.6),40))
def turna(): return drumshot(['1','4','2','1'],0,lambda t:(mix((-3.4,-6.4,3.6),(-2.2,-6.0,4.6),t),(0,.05,2.1),46))
def turnb(): return drumshot(['2','3','1','1'],0,lambda t:(mix((3.4,-6.4,3.6),(2.2,-6.0,4.6),t),(0,.05,2.1),46))
# ---------- written notes, standing up and facing the front (x across, z up)
IV=lambda:solid('iv','#f3ead8',.22,coat=.8); 
class Notes:
    """One beat of notes. xs: where each head sits. beams: which heads each beam joins, from the top down."""
    def __init__(s,kind,x=0,z=0,w=3.2,k=1.0,y=0,flags=None):
        s.heads=[]; s.k=k; q=w/4; U={"1":[0],"m":[0],"2":[-1,1],"4":[-1.5,-.5,.5,1.5],"q":[-1,.5,1.5],"s":[-1.5,-.5,1],"3":[-4/3,0,4/3],"e":[0],"x":[0],"p":[-1,1]}[kind]; xs=[x+u*q for u in U]; s.xs=xs; s.z=z; s.y=y
        L=1.75*k; r=.27*k; m0=IV(); s.body=m0
        for i,X in enumerate(xs):
            m=solid('h%d'%i,'#f3ead8',.22,coat=.8); o=blob('head',(X,y,z+r),(r*1.28,r*.62,r*.86),m,sub=4,rot=(0,-.35,0))
            if kind=='m': 
                h=blob('hole',(X,y-.10*k,z+r),(r*.92,r*.62,r*.42),solid('hole','#0a0605',.6),sub=4,rot=(0,-.62,0))
            s.heads.append((o,m)); bpy.ops.mesh.primitive_cylinder_add(radius=.045*k,depth=L,location=(X+r*1.13,y,z+r+L/2)); c=bpy.context.object; c.data.materials.append(m0); c.data.polygons.foreach_set('use_smooth',[True]*len(c.data.polygons))
        top=z+r+L; dx=r*1.13
        def beam(a,b,lv): 
            bpy.ops.mesh.primitive_cube_add(size=1,location=((a+b)/2+dx,y,top-.1*k-lv*.30*k)); o=bpy.context.object; o.scale=(abs(b-a)+.09*k,.13*k,.19*k); o.data.materials.append(m0); mod(o,'BEVEL',width=.02,segments=3)
        if kind in'2q4s3p': beam(xs[0],xs[-1],0)
        if kind in '4p': beam(xs[0],xs[-1],1)
        if kind=='q': beam(xs[1],xs[2],1)
        if kind=='s': beam(xs[0],xs[1],1)
        if kind in'ex':
            for lv in range(1 if kind=='e' else 2):
                P=[(0,0),(.05,-.22),(.24,-.45),(.42,-.68),(.46,-.98),(.36,-1.22)]; W=[.17,.17,.13,.10,.07,.01]; v=[]; f=[]; N=40; zz=top-lv*.42*k; import numpy as np
                t=np.linspace(0,5,N); px=np.interp(t,range(6),[p[0] for p in P]); pz=np.interp(t,range(6),[p[1] for p in P]); 
                for _ in range(3): px[1:-1]=(px[:-2]+px[1:-1]*2+px[2:])/4; pz[1:-1]=(pz[:-2]+pz[1:-1]*2+pz[2:])/4
                hw=np.interp(t,range(6),W)
                for i in range(N):
                    for yy in(-.05,.05): v+=[(X+dx+px[i]*k,y+yy*k,zz+pz[i]*k),(X+dx+px[i]*k,y+yy*k,zz+(pz[i]-hw[i]*1.6)*k)]
                for i in range(N-1):
                    a,b=4*i,4*i+4; f+=[(a,b,b+1,a+1),(a+2,a+3,b+3,b+2),(a,a+2,b+2,b),(a+1,b+1,b+3,a+3)]
                f+=[(0,1,3,2)]; mesh('flag',v,f,m0)
        if kind=='3': s.three=text3('3',((xs[0]+xs[-1])/2+dx,y,top+.32*k),.62*k,m0)
    def lit(s,i,a):
        for j,(o,m) in enumerate(s.heads):
            p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs; q=a if j==i else 0; p['Base Color'].default_value=mix(rgb('#f3ead8'),rgb('#b5e61d'),q); p['Emission Color'].default_value=rgb('#b5e61d'); p['Emission Strength'].default_value=.45*q; g=1+.22*q; r=.27*s.k; o.scale=(r*1.28*g,r*.62*g,r*.86*g)
def text3(t,loc,size,mat):
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.size=size; c.extrude=.05*size; c.bevel_depth=.012*size; c.align_x='CENTER'; c.align_y='CENTER'; c.font=bpy.data.fonts.load(HERE+'film/osb.ttf'); o=bpy.data.objects.new('t',c); o.location=loc; o.rotation_euler=(pi/2,0,0); c.materials.append(mat); bpy.context.collection.objects.link(o); return o
def tile(x0,x1,mat,y=0,d=1.5,h=.42,g=.045):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,y,h/2+.02)); o=bpy.context.object; o.scale=(x1-x0-g,d,h); o.data.materials.append(mat); bpy.ops.object.transform_apply(location=False,scale=True); mod(o,'BEVEL',width=.05,segments=4); return o
TC='#0f4a55'
def tmat(n): return solid(n,TC,.18,coat=1)
def tlit(m,a):
    p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs; p['Base Color'].default_value=mix(rgb(TC),rgb('#9fd400'),a); p['Emission Color'].default_value=rgb('#b5e61d'); p['Emission Strength'].default_value=.22*a
CUT={"1":[0,4],"2":[0,2,4],"4":[0,1,2,3,4],"q":[0,2,3,4],"s":[0,1,2,4],"3":[0,4/3,8/3,4]}
class Block:
    """One beat as a block, cut into its notes, with the written notes standing on it."""
    def __init__(s,kind,w=5.2,notes=True): 
        s.kind=kind; s.w=w; q=w/4; s.t=[]; s.parts=[]; 
        before=set(bpy.data.objects)
        for i,(a,b) in enumerate(zip(CUT[kind],CUT[kind][1:])): m=tmat('t%s%d'%(kind,i)); s.t.append((tile((a-2)*q,(b-2)*q,m),m))
        s.n=Notes(kind,0,.62,w,1.0) if notes else None
        if s.n:   # stand each head in the middle of its own tile
            pass
        s.objs=[o for o in bpy.data.objects if o not in before]
    def show(s,on):
        for o in s.objs: o.hide_render=not on
    def play(s,b):
        """b: how far through this beat we are, 0 to 1"""
        H=HIT[s.kind]; i=max(j for j,h in enumerate(H) if h<=b+1e-4); a=math.exp(-(b-H[i])*BEAT/5.5)
        for j,(o,m) in enumerate(s.t): tlit(m,(.12+.88*a) if j==i else 0); o.location.z=.23-(.07*a if j==i else 0)
        if s.n: s.n.lit(i,.15+.85*a)
CB=((-.9,-10.2,3.7),(0,0,1.42),48)
def blockshot(beats,loop=True,cam=CB):
    K={k:Block(k) for k in dict.fromkeys(beats)}; n=len(beats)*BEAT; c=camera(cam[0],cam[1],cam[2])
    def at(f):
        i=min(len(beats)-1,int(f//BEAT)); [b.show(k==beats[i]) for k,b in K.items()]; K[beats[i]].play((f-i*BEAT)/BEAT)
        if not loop: u=f/n; c.location=mix((-1.6,-9.6,3.9),(1.0,-9.4,3.3),u); aim(c,cam[1])
    return at,n
def still(k):
    b=Block(k); [tlit(m,0) for _,m in b.t]; c=camera(*CB); return (lambda f:None),1
def bq0(): return still('q')
def bs0(): return still('s')
def bq(): return blockshot(['q'])
def bs(): return blockshot(['s'])
def b1144(): return blockshot(list('1144'),False)
def b2233(): return blockshot(list('2233'),False)
def split(a,b):
    """The block for one beat opens into equal parts."""
    A,B=Block(a),Block(b); c=camera(*CB); n=60
    def at(f):
        u=(f-16)/20; early=u<=0; A.show(early); B.show(not early); [tlit(m,0) for _,m in A.t+B.t]; k=len(B.t); e=ease(u); pop=math.sin(pi*min(1,max(0,u)))
        if not early:
            for j,(o,m) in enumerate(B.t): o.location.z=.23+.35*pop*(1 if k<4 or j%2 else .55); o.location.x=((CUT[b][j]+CUT[b][j+1])/2-2)*B.w/4*(1+.10*pop); tlit(m,.75*pop)
            for x in B.objs:
                if x not in [o for o,_ in B.t]: x.location.z=x['z']+.5*pop
        c.location=mix((-1.6,-9.8,4.2),CB[0],ease(f/n)); aim(c,CB[1])
    for x in B.objs: x['z']=x.location.z
    return at,n
def split12(): return split('1','2')
def split24(): return split('2','4')
def split13(): return split('1','3')
def tails():
    Notes('e',-4.1,.3,3.2,1.1); Notes('x',-1.75,.3,3.2,1.1); Notes('4',2.65,.3,4.4,1.1); c=camera((0,-10,2.4),(0,0,1.4),44); n=60
    def at(f): c.location=mix((-1.1,-12.7,2.9),(.9,-12.3,2.4),ease(f/n)); aim(c,(.25,0,1.5))
    return at,n
# ---------- four bars as a road, with a ball that lands on every note
def roadshot(beats,sig,per_bar=2,sp=3.5,hold=12,small=False):
    K=[]; bar=solid('bar','#f3ead8',.3,coat=.5); k=.82; x=0; X=[]
    for i,b in enumerate(beats):
        x=i*sp+(i//per_bar)*.55; X.append(x)
        if b=='-': continue
        wide=sp*(2 if b=='m' else 1); w=2.9; m=tmat('r%d'%i); tile(x-sp/2,x-sp/2+wide,m,0,1.6,.3,.10); N=Notes(b,x-(0 if b not in'1m' else .9),.42,w,k); K.append((i,b,m,N,x))
    for j in range(len(beats)//per_bar+1):
        xx=(X[j*per_bar]-sp/2-.27) if j*per_bar<len(beats) else X[-1]+sp/2+.27
        for q in((0,) if j*per_bar<len(beats) else(0,.28)): bpy.ops.mesh.primitive_cube_add(size=1,location=(xx+q,0,1.25)); o=bpy.context.object; o.scale=(.07 if q==0 else .17,.12,2.5); o.data.materials.append(bar)
    gold=solid('sig','#f3b53a',.25,metal=.6,coat=.6); text3(sig[0],(X[0]-sp/2-1.35,0,1.85),1.5,gold); text3(sig[1],(X[0]-sp/2-1.35,0,.72),1.5,gold)
    ball=blob('ball',(0,0,0),.17,solid('bl','#ffb52e',.2,coat=.8,emit=.7),sub=4); L=[]
    for i,b,m,N,x in K:
        for j,h in enumerate(HIT[b]): L.append(((i+h)*BEAT,N.xs[j],N,j,m))
    n=len(beats)*BEAT+hold; c=camera((0,-9,4),(0,0,1),42); LT=[(o,o.location.x) for o in bpy.data.objects if o.type=='LIGHT']; top=.42+.27*k*2+.15
    def at(f):
        a=max([l for l in L if l[0]<=f+1e-6],default=L[0],key=lambda l:l[0]); nx=min([l for l in L if l[0]>f+1e-6],default=None,key=lambda l:l[0]); g=(nx[0]-a[0]) if nx else BEAT*2; u=min(1,(f-a[0])/g); xb=a[1]+((nx[1]-a[1]) if nx else 0)*u; hb=min(1.5,.052*g)*4*u*(1-u) if nx else 0
        ball.location=(xb,-.42,top+.02+hb); e=math.exp(-(f-a[0])/5.5)
        for l in L: 
            if l[2] is not a[2]: l[2].lit(-1,0); tlit(l[4],0)
        a[2].lit(a[3],.15+.85*e); tlit(a[4],.10+.5*e)
        xc=X[0]-1+(X[-1]-X[0]-1.5)*min(1,f/(len(beats)*BEAT)); c.location=(xc-1.3,-11.2,4.0); aim(c,(xc+.6,0,1.2))
        for o,ox in LT: o.location.x=ox+xc+1.0  # the lights travel with the camera, so the last bar is as bright as the first
    return at,n
def road1(): return roadshot(list('242421m-'),'24')
def road2(): return roadshot(list('131321m-'),'24')
def road38():
    at,_=roadshot(['p','p','p'],'38',3,2.7,0); c=bpy.context.scene.camera
    def g(f): at(f*.999); c.location=mix((-.4,-10.4,3.9),(1.6,-9.8,3.3),ease(f/72)); aim(c,(1.9,0,1.2))
    return g,72
HIT['p']=[0,.5]
# ---------- stepping on the beat, and playing it to a friend
def steps():
    d=Drum(); m=[glow('fa','#c6ee2b',3),glow('fb','#c6ee2b',3)]; base=solid('pad','#2a211c',.35,coat=.4); O=[]
    for k,side in enumerate((-1,1)):
        P=[]
        for i in range(60): a=2*pi*i/60; y=math.sin(a); wd=.34+.07*y-(.10 if -.35<y<.15 else 0)*(1-abs((y+.1)/.25))*.8; P.append((side*1.0+math.cos(a)*wd,-2.55+.82*y))
        plate('foot',P,.01,.10,base,.02); q=mesh('fl',[(x,y,.112) for x,y in[(side*1.0+(p[0]-side*1.0)*.84,-2.55+(p[1]+2.55)*.9) for p in P]],[tuple(range(60))],m[k],False); O.append(q)
    c=camera((-1.7,-8.6,6.0),(0,-1.0,.95),33)
    def at(f): d.at(f,[],None); w=int(f//BEAT)%2; b=(f%BEAT)/BEAT; [fade(m[k],(1-b)**1.3*.95+.05 if k==w else .05) for k in(0,1)]
    return at,48
def phone():
    d=Drum(); d.at(0,[],None,False); body=solid('ph','#15181c',.25,metal=.7,coat=.8); s=.95; o=plate('phone',outline(.95*s,1.85*s,7),-.07,.07,body,.05); scr=glow('sc','#0d2b33',1.0); q=plate('screen',outline(.87*s,1.75*s,7),.071,.075,scr,.001); R=[]; g=glow('wv','#b5e61d',3); rec=glow('rc','#ff4a3a',3); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    for i in range(23):
        bpy.ops.mesh.primitive_cube_add(size=1,location=((i-11)*.068,.15,.082)); b=bpy.context.object; b.data.materials.append(g); R.append(b)
    bpy.ops.mesh.primitive_cylinder_add(radius=.2,depth=.01,location=(0,-1.15,.082)); b=bpy.context.object; b.data.materials.append(rec)
    for x in[o,q,b]+R: x.parent=e
    e.scale=(.8,)*3; e.location=(2.35,-1.0,1.75); e.rotation_euler=(pi/2-.12,0,-.28); c=camera((.4,-8,2.6),(.9,0,1.75),38); n=192; H=hits(list('14211421'))
    def at(f):
        d.at(f,H,None,True)
        for i,b in enumerate(R): t=f-(22-i)*1.6; w=min([t-h for h in H+[h-192 for h in H] if h<=t],default=30); b.scale=(.036,.06+1.0*math.exp(-w/3.2),.008)
        c.location=mix((-.3,-8.3,2.9),(1.0,-7.9,2.5),ease(f/n)); aim(c,(.95,0,1.8))
    return at,n
def spots():
    from bpy_extras.object_utils import world_to_camera_view as W; import json
    at,n=tails(); s=bpy.context.scene; P={'one':(-4.1+.34+.4,0,2.0),'two':(-1.75+.34+.4,0,1.85),'beams':(2.65,0,2.4)}; R={k:[] for k in P}
    for i in range(n): at(i); bpy.context.view_layer.update(); [R[k].append([round(v[0]*1280),round(720-v[1]*720)]) for k,p in P.items() for v in [W(s,s.camera,Vector(p))]]
    json.dump(R,open(HERE+'mtrack.json','w')); print(R['one'][0],R['two'][0],R['beams'][0]); sys.exit()
if __name__=='__main__':
    names=sys.argv[1].split(','); w=int(sys.argv[2]); spp=int(sys.argv[3]); test=[int(x) for x in sys.argv[4].split('-')] if len(sys.argv)>4 else None; os.makedirs(OUT,exist_ok=True); done=0
    for n in names:
        stage(w,round(w*9/16),spp); at,k=globals()[n](); T=time.time()
        for f in(test or range(k)):
            p=f'{HERE}tmp/m-{n}-{f:03d}.png' if test else f'{OUT}{n}-{f:03d}.png'
            if test or not os.path.exists(p):
                at(min(f,k-1)); shoot(p); done+=1
                if done>=40 and not test: sys.exit(3)
        print(n,k,round(time.time()-T,1),flush=True)
