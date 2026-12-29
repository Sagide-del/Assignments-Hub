"""Take the heart, vessels, lungs, bones and skin out of the Z-Anatomy atlas as plain meshes."""
import bpy,sys,time
SRC='/tmp/claude-0/s/840284116895/scratchpad/zan/x/Z-Anatomy/Startup.blend'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.use_scripts_auto_execute=False
job=sys.argv[1]
G={'vessels':['Systemic arteries','Systemic veins'],'skin':['Skin'],'heart':None,'bones':None}
with bpy.data.libraries.load(SRC,link=False) as (s,t):
    if G.get(job): t.collections=[c for c in s.collections if c in G[job]]
    else:
        import re
        limb=r"^(Humerus|Radius|Ulna|Femur|Patella|Tibia|Fibula|Hip bone|Scapula|Clavicle|Scaphoid|Lunate|Triquetr\w*|Pisiform|Trapezium|Trapezoid|Capitate|Hamate|Talus|Calcaneus|Navicular|Cuboid|\w+ cuneiform|\w+ metacarpal|\w+ metatarsal|(Proximal|Middle|Distal) phalan\w+ of .*|Sacrum)( bone)?( of (hand|foot))?\.?(r|l)?$"
        keep=re.compile(limb,re.I) if job=='bones' else re.compile(r'(leaflet|papillary muscle of (right|left) ventricle|^(Left|Right) (atrium|ventricle)$|coronary (artery|sinus)|interventricular artery|Circumflex artery of heart|^(Ascending|Thoracic|Abdominal) aorta$|Aortic arch$|Pulmonary trunk$|(Left|Right) pul?mon?ary artery$|pulmonary vein$|vena cava|Superior vena|lobe of (left|right) lung$|^Trachea|main bronchus$|auricle|of left ventricle|cardiac vein|Brachiocephalic|^Chord)',re.I)
        t.objects=[n for n in s.objects if keep.search(n) and 'node' not in n]
if G.get(job):
    objs={}
    def walk(c,top):
        for o in c.objects: objs[o.name]=(o,top)
        for k in c.children: walk(k,top)
    for c in t.collections: walk(c,c.name)
else: objs={o.name:(o,'heart') for o in t.objects if o}
sc=bpy.context.scene.collection; out=[]
for n,(o,top) in objs.items():
    if o.type in('MESH','CURVE') and o.name not in sc.objects: sc.objects.link(o)
    o.hide_viewport=False
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
for n,(o,top) in objs.items():
    if o.type not in('MESH','CURVE'): continue
    try: m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); 
    except RuntimeError as e: continue
    if not len(m.polygons): continue
    m.transform(o.matrix_world); m.materials.clear(); out.append((n,m,top,o.type))
for n,(o,top) in objs.items(): bpy.data.objects.remove(o,do_unlink=True)
for n,m,top,ty in out:
    x=bpy.data.objects.new(n,m); x['top']=top; sc.objects.link(x); b=[v.co for v in m.vertices]
    if job!='vessels' or len(out)<60: print(n,'|',top,ty,len(m.vertices),[round(min(v[i] for v in b),3) for i in range(3)],[round(max(v[i] for v in b),3) for i in range(3)])
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
bpy.data.orphans_purge(do_recursive=True)
print(job,len(out),sum(len(m.vertices) for _,m,_,_ in out)); bpy.ops.wm.save_as_mainfile(filepath=f'/tmp/claude-0/s/840284116895/scratchpad/look3d/{job}.blend',compress=False)
