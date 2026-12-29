"""Models for the circulation lesson: a real anatomical heart, lungs, bones and vessels."""
import sys; sys.path.insert(0,'/tmp/claude-0/s/840284116895/scratchpad/look3d')
from kit import *
import numpy as np
HERE='/tmp/claude-0/s/840284116895/scratchpad/look3d/'; ATLAS='/home/user/assignments-hub/frontend/public/stem/anatomy/'
RED,BLUE='#c8141c','#2350b8'
def bring(file,want):
    """Meshes whose name passes want(name). Scale ×40 round the heart, so 1 unit is 2.5 cm."""
    with bpy.data.libraries.load(HERE+file,link=False) as(s,t): t.objects=[n for n in s.objects if want(n)]
    r={}
    for o in t.objects: bpy.context.collection.objects.link(o); r[o.name.split('.0')[0]]=o; fit(o)
    return r
C=Vector((.022,-.03,1.29)); K=40
def fit(o): o.data.transform(__import__('mathutils').Matrix.Translation(-C)); o.data.transform(__import__('mathutils').Matrix.Scale(K,4)); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
def middle(o,n=12):
    """The line down the middle of a vessel. The atlas stores vessels as rings of points."""
    P=np.array([v.co for v in o.data.vertices]); return P[:len(P)//n*n].reshape(-1,n,3).mean(1)
def paint(o,m): o.data.materials.clear(); o.data.materials.append(m)
def flesh(name,a,b,bump=.35,rough=.32,scale=2.2,emit=.02): return solid(name,a,rough,sss=.25,bump=bump,scale=scale,coat=.55,color2=b,emit=emit)
HEART=['Left ventricle','Right ventricle','Left atrium','Right atrium']
RIGHTSIDE=['Superior vena cava','Inferior vena cava (thoracic part)','Pulmonary trunk','Bifurcation of pulmonary trunk','Right pulmonary artery','Left pulmonary artery']
LEFTSIDE=['Ascending aorta','Aortic arch','Thoracic aorta','Right superior pulmonary vein','Right inferior pulmonary vein','Left superior pulmonary vein','Left inferior pulmonary vein','Brachiocephalic trunk']
VALVES=['Septal leaflet of right atrioventricular valve','Inferior leaflet of right atrioventricular valve','Posterior leaflet of left atrioventricular valve','Right semilunar leaflet of pulmonary valve','Left semilunar leaflet of pulmonary valve','Anterior semilunar leaflet of pulmonary valve','Right coronary leaflet','Left coronary leaflet','Non-coronary leaflet']
CORDS=['Septal papillary muscle of right ventricle','Inferior papillary muscle of right ventricle','Inferior papillary muscle of left ventricle']
CORART=['Right coronary artery','Left coronary artery','Anterior interventricular artery','Circumflex artery of heart','Right inferolateral branch of right coronary artery']
CORVEIN=['Great cardiac vein','Middle cardiac vein','Coronary sinus','Inferior vein of left ventricle']
def heart(cor=True,inside=False,shorten=True):
    want=set(HEART+RIGHTSIDE+LEFTSIDE+(CORART+CORVEIN if cor else [])+(VALVES+CORDS if inside else []))
    H=bring('heart.blend',lambda n:n in want)
    m={'v':flesh('hv','#a3281f','#c4493a'),'a':flesh('ha','#b5483b','#cf6a58'),'r':flesh('hr','#c21a1f','#d8372f',.12),'b':flesh('hb','#2a4fae','#3f6bcc',.12),'l':solid('hl','#f2d9b8',.4,sss=.5,coat=.4),'ca':solid('ca','#d2161c',.25,coat=.8,sss=.1),'cv':solid('cv','#2c4fa8',.3,coat=.8,sss=.1)}
    for n,o in H.items(): paint(o,m['v'] if 'ventricle' in n and n in HEART else m['a'] if n in HEART else m['b'] if n in RIGHTSIDE else m['r'] if n in LEFTSIDE else m['ca'] if n in CORART else m['cv'] if n in CORVEIN else m['l'] if n in VALVES else m['v'])
    return H
import bmesh
from shapely.geometry import Polygon,Point,LineString
from shapely.ops import unary_union,triangulate
from mathutils.geometry import tessellate_polygon
def loops(segs,far=.35):
    """Join cut edges into closed outlines. Small gaps are closed by the nearest end."""
    key=lambda p:(round(p[0],4),round(p[1],4)); g={}
    for a,b in segs:
        a,b=key(a),key(b)
        if a!=b: g.setdefault(a,set()).add(b); g.setdefault(b,set()).add(a)
    ch=[]
    while g:
        s=next((k for k in g if len(g[k])==1),next(iter(g))); c=[s]
        while g.get(c[-1]):
            n=next(iter(g[c[-1]])); g[c[-1]].discard(n); g[n].discard(c[-1]); c.append(n)
        for k in [k for k in g if not g[k]]: del g[k]
        if len(c)>3: ch.append(c)
    d=lambda a,b:math.dist(a,b); done=[c for c in ch if d(c[0],c[-1])<.02]; op=[c for c in ch if d(c[0],c[-1])>=.02]
    while op:
        c=op.pop()
        while True:
            best=min(((d(c[-1],x[0]),i,0) for i,x in enumerate(op)),default=(9,0,0)); b2=min(((d(c[-1],x[-1]),i,1) for i,x in enumerate(op)),default=(9,0,0)); best=min(best,b2)
            if best[0]<d(c[-1],c[0]) and best[0]<far: x=op.pop(best[1]); c+=x[::-1] if best[2] else x
            else: break
        done.append(c)
    return done
# The two valve openings, as short tubes from atrium to ventricle.
GATES=[(Vector((-1.35,.25,.12)),Vector((-.45,-.55,-.75)),.6),(Vector((.05,1.1,.8)),Vector((.95,.45,-.45)),.55)]
def far_from(p,a,b):
    d=b-a; t=min(1,max(0,(p-a).dot(d)/d.dot(d))); return (p-a-d*t).length
def slice(o,c,n,inner,face,cap=True,least=.004,extra=None,far=.35,gates=False):
    """Cut away everything in front of the plane and close the cut wall, so the heart reads as solid muscle."""
    n=Vector(n).normalized(); u=n.orthogonal().normalized(); v=n.cross(u); b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=.0008)
    r=bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=c,plane_no=n,clear_outer=True,dist=1e-5)
    o.data.materials.clear(); [o.data.materials.append(m) for m in inner]
    c=Vector(c); two=lambda p:((p-c).dot(u),(p-c).dot(v)); e=[[two(x.co) for x in q.verts] for q in r['geom_cut'] if isinstance(q,bmesh.types.BMEdge)]
    if gates:
        bad=[f for f in b.faces if any(far_from(f.calc_center_median(),a,z)<w for a,z,w in GATES)]; bmesh.ops.delete(b,geom=bad,context='FACES')
    b.to_mesh(o.data); b.free()
    if extra is not None: e+=extra
    if cap=='edges': return e
    if not(cap and e): return None
    A=None
    for L in sorted((Polygon(l).buffer(0) for l in loops(e,far) if len(l)>3),key=lambda p:-p.area):
        if L.area<least: continue
        A=L if A is None else A.symmetric_difference(L)
    if A is None: return None
    if gates:
        for a,z,w in GATES: A=A.difference(LineString([two(a),two(z)]).buffer(w*.92,cap_style=2))
    V,F=[],[]
    for g in getattr(A,'geoms',[A]):
        if g.geom_type!='Polygon' or g.area<least: continue
        rings=[list(g.exterior.coords)[:-1]]+[list(h.coords)[:-1] for h in g.interiors]; k=len(V); fl=[p for q in rings for p in q]
        V+=[c+u*p[0]+v*p[1]+n*.004 for p in fl]; F+=[(k+a,k+b_,k+c_) for a,b_,c_ in tessellate_polygon([[Vector((*p,0)) for p in q] for q in rings])]
    q=mesh(o.name+' cut',V,F,face,smooth=False); q['cap']=o.name; return q
SEMI=VALVES[3:]; TRIM=['Pulmonary trunk','Bifurcation of pulmonary trunk','Ascending aorta','Aortic arch','Right pulmonary artery','Left pulmonary artery','Brachiocephalic trunk']
def smooth(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
BASE=np.array([-.1,.5,.7]); APEX=np.array([1.9,-1.55,-2.0]); AX=(APEX-BASE)/np.linalg.norm(APEX-BASE)
def squeeze(P,ph):
    """The heartbeat: the atria tighten first, then the ventricles. ph runs 0 to 1 for one beat."""
    a=math.exp(-((ph-.12)/.07)**2); v=float(smooth(.2,.34,ph)*(1-smooth(.48,.66,ph)))
    d=P-BASE; s=d@AX; r=d-np.outer(s,AX); near=1-smooth(2.2,4.0,np.linalg.norm(r,axis=1)); w=smooth(-.2,1.0,s)*near; at=smooth(.2,-1.0,s)*0+(1-smooth(-.6,.5,s))*near*(1-smooth(1.6,3.2,np.abs(P[:,2]-.5)))
    return P-r*(w*.115*v+at*.05*a)[:,None]-np.outer(w*.16*v*np.clip(s/3,0,1),AX)
class Beat:
    def __init__(s,objs): s.o=[(o,np.array([v.co for v in o.data.vertices])) for o in objs if len(o.data.vertices)]
    def at(s,ph):
        for o,P in s.o: o.data.vertices.foreach_set('co',squeeze(P,ph%1).ravel()); o.data.update()
def open_heart(n,off,ghost=True,trim=False):
    """The heart cut open. Its great vessels stay whole but see-through."""
    H=heart(cor=False,inside=True); n=Vector(n).normalized(); c=n*off; face=solid('cut','#d06a58',.42,sss=.3,bump=.18,scale=14,color2='#b84d3b',coat=.35)
    gb=film('gb','#2f62dd','#a9c4ff',clear=.72,glow=.12,rough=.1); gr=film('gr','#e0242a','#ffb3a8',clear=.72,glow=.12,rough=.1)
    inn={'Left ventricle':flesh('i1','#a02019','#c23a2c',.3),'Left atrium':flesh('i2','#9c2430','#bd4648',.3),'Right ventricle':flesh('i3','#7d2430','#a03a40',.3),'Right atrium':flesh('i4','#8c3440','#ad4c52',.3)}
    caps={}; rv=slice(H['Right ventricle'],c,n,[inn['Right ventricle']],face,'edges',gates=True)
    caps['Left ventricle']=slice(H['Left ventricle'],c,n,[inn['Left ventricle']],face,extra=rv,far=.03,gates=True)
    for k,o in H.items():
        if k in HEART and 'atrium' in k: caps[k]=slice(o,c,n,[inn[k]],face,gates=True)
        elif k in SEMI: slice(o,c,n,[o.data.materials[0]],face,False)
        elif k in VALVES+CORDS: caps[k]=slice(o,c+n*.12,n,[o.data.materials[0]],o.data.materials[0],far=.05)
        elif trim and k in TRIM: slice(o,c,n,[o.data.materials[0]],solid('tc'+k,'#e58a86' if k in LEFTSIDE else '#8fa9e6',.4,sss=.3),False); mod(o,'SOLIDIFY',thickness=-.09)
        elif k in RIGHTSIDE and ghost: paint(o,gb)
        elif k in LEFTSIDE and ghost: paint(o,gr)
    if trim: H['Thoracic aorta'].location.y=.75
    H['caps']=caps; return H
