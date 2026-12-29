"""Shared look for the lesson films: lights, camera, and soft see-through materials."""
import bpy, math, random
from mathutils import Vector, noise
def rgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
def reset(w=1280,h=720,spp=48,back=('#0b2a33','#04090d')):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=spp
    s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.04; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.max_bounces=8; s.cycles.transparent_max_bounces=24; s.cycles.caustics_reflective=s.cycles.caustics_refractive=False; s.cycles.sample_clamp_indirect=4
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.use_persistent_data=True; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - High Contrast'
    W=bpy.data.worlds.new('w'); s.world=W; n=W.node_tree or W; W.use_nodes=True; t=W.node_tree; t.nodes.clear()
    o=t.nodes.new('ShaderNodeOutputWorld'); mix=t.nodes.new('ShaderNodeMixShader'); lp=t.nodes.new('ShaderNodeLightPath'); a=t.nodes.new('ShaderNodeBackground'); b=t.nodes.new('ShaderNodeBackground')
    a.inputs[0].default_value=(.45,.62,.7,1); a.inputs[1].default_value=.55
    tc=t.nodes.new('ShaderNodeTexCoord'); sub=t.nodes.new('ShaderNodeVectorMath'); sub.operation='SUBTRACT'; sub.inputs[1].default_value=(.5,.55,0); ln=t.nodes.new('ShaderNodeVectorMath'); ln.operation='LENGTH'; r=t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color=rgb(back[0]); r.color_ramp.elements[1].color=rgb(back[1]); r.color_ramp.elements[1].position=.75
    L=t.links.new; L(tc.outputs['Window'],sub.inputs[0]); L(sub.outputs[0],ln.inputs[0]); L(ln.outputs['Value'],r.inputs[0]); L(r.outputs[0],b.inputs[0]); b.inputs[1].default_value=1.6
    L(lp.outputs['Is Camera Ray'],mix.inputs[0]); L(a.outputs[0],mix.inputs[1]); L(b.outputs[0],mix.inputs[2]); L(mix.outputs[0],o.inputs[0]); return s
def light(loc,power,size=4,color='#ffffff',at=(0,0,0)):
    d=bpy.data.lights.new('l','AREA'); d.energy=power; d.size=size; d.color=rgb(color)[:3]; o=bpy.data.objects.new('l',d); o.location=loc; o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; bpy.context.collection.objects.link(o); return o
def studio(k=1):
    light((-5,-4,8),900*k,5,'#fff1dc'); light((7,3,5),600*k,4,'#9fe3ff'); light((0,8,3),500*k,5,'#c8ff9a')
def camera(loc,at=(0,0,0),lens=50,f=None,focus=None):
    d=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',d); d.lens=lens; o.location=loc; aim(o,at); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o
    if f: d.dof.use_dof=True; d.dof.aperture_fstop=f; d.dof.focus_distance=focus or (Vector(loc)-Vector(at)).length
    return o
def aim(o,at): o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def solid(name,color,rough=.45,metal=0,sss=0,bump=0,scale=8,coat=0,color2=None,emit=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=p.inputs
    i['Base Color'].default_value=rgb(color); i['Roughness'].default_value=rough; i['Metallic'].default_value=metal; i['Subsurface Weight'].default_value=sss; i['Subsurface Radius'].default_value=(.5,.35,.2); i['Subsurface Scale'].default_value=.25; i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=.15
    if emit: i['Emission Color'].default_value=rgb(color); i['Emission Strength'].default_value=emit
    if bump or color2:
        n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6; tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],n.inputs['Vector'])
        if bump: b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.1; t.links.new(n.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],i['Normal'])
        if color2: r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.65; r.color_ramp.elements[0].color=rgb(color); r.color_ramp.elements[1].color=rgb(color2); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],i['Base Color'])
    return m
def film(name,color,rim=None,clear=.75,glow=.25,rough=.12,bump=0,scale=3,edge=.35):
    """A soft see-through skin: clear in the middle, coloured and bright at the edges."""
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); N=t.nodes.new; L=t.links.new
    o=N('ShaderNodeOutputMaterial'); lw=N('ShaderNodeLayerWeight'); lw.inputs[0].default_value=edge; mr=N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=1-clear; mr.inputs['To Max'].default_value=1
    tr=N('ShaderNodeBsdfTransparent'); p=N('ShaderNodeBsdfPrincipled'); mx=N('ShaderNodeMixShader'); r=N('ShaderNodeMix'); r.data_type='RGBA'; r.inputs[6].default_value=rgb(color); r.inputs[7].default_value=rgb(rim or color)
    L(lw.outputs['Facing'],mr.inputs[0]); L(mr.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(p.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); L(lw.outputs['Facing'],r.inputs[0]); L(r.outputs[2],p.inputs['Base Color']); L(r.outputs[2],p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value=glow; p.inputs['Roughness'].default_value=rough; p.inputs['Coat Weight'].default_value=.6
    if bump:
        n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=5; tc=N('ShaderNodeTexCoord'); L(tc.outputs['Object'],n.inputs['Vector']); b=N('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.12; L(n.outputs[0],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); L(b.outputs[0],lw.inputs['Normal'])
    return m
def mesh(name,verts,faces,mat=None,smooth=True):
    d=bpy.data.meshes.new(name); d.from_pydata(verts,[],faces); d.update(); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o)
    if mat: d.materials.append(mat)
    if smooth: d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    return o
def mod(o,kind,**k):
    m=o.modifiers.new(kind,kind)
    for a,b in k.items(): setattr(m,a,b)
    return o
def blob(name,loc,scale,mat,wob=0,freq=1.2,seed=0,sub=5,rot=(0,0,0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=(0,0,0)); o=bpy.context.object; o.name=name; o.data.name=name
    if wob:
        for v in o.data.vertices: v.co*=1+wob*noise.noise(v.co*freq+Vector((seed*7.3,seed*3.1,seed)))
    o.data.materials.append(mat); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); o.location=loc; o.scale=scale if hasattr(scale,'__len__') else(scale,)*3; o.rotation_euler=rot; return o
def outline(a,b,p=4.5,n=96,wob=0,seed=0):
    """A rounded box outline."""
    r=[]
    for i in range(n):
        t=2*math.pi*i/n; c,s=math.cos(t),math.sin(t); k=1+wob*noise.noise(Vector((c*1.6,s*1.6,seed))); r.append((a*k*math.copysign(abs(c)**(2/p),c),b*k*math.copysign(abs(s)**(2/p),s)))
    return r
def ring(name,out,inn,z0,z1,mat,bevel=.04):
    n=len(out); v=[(*p,z0) for p in out]+[(*p,z1) for p in out]+[(*p,z1) for p in inn]+[(*p,z0) for p in inn]; f=[]
    for i in range(n):
        j=(i+1)%n
        for k in range(4): a,b=k*n,((k+1)%4)*n; f.append((a+i,a+j,b+j,b+i))
    o=mesh(name,v,f,mat); mod(o,'BEVEL',width=bevel,segments=4,limit_method='ANGLE'); return o
def plate(name,pts,z0,z1,mat,bevel=.05):
    n=len(pts); o=mesh(name,[(*p,z0) for p in pts]+[(*p,z1) for p in pts],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],mat); mod(o,'BEVEL',width=bevel,segments=4,limit_method='ANGLE'); return o
def copy(o,loc,scale=None,rot=None):
    c=o.copy(); c.location=loc
    if scale is not None: c.scale=scale if hasattr(scale,'__len__') else(scale,)*3
    if rot is not None: c.rotation_euler=rot
    bpy.context.collection.objects.link(c); return c
def shoot(path):
    s=bpy.context.scene; s.render.filepath=path; s.render.image_settings.file_format='PNG' if path.endswith('png') else 'JPEG'; bpy.ops.render.render(write_still=True)
