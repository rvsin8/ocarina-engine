'''Static geometry diagnostic. Exact scene-builder mesh/batch arrays; Blender lighting is approximate.
No actors, original prop GLBs, grass, trees, water, game shader or UI. NOT gameplay footage.'''
import bpy, math, json, sys, os, time
from mathutils import Vector
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
flavor,scene_id,source,assetroot,outdir=args
S=36.0
root=Path(assetroot); out=Path(outdir); out.mkdir(parents=True,exist_ok=True)
data=json.load(open(source))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=16;sc.cycles.use_denoising=False
sc.render.resolution_x=960;sc.render.resolution_y=540;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=87
sc.render.threads_mode='FIXED';sc.render.threads=3
sc.view_settings.view_transform='AgX'
world=bpy.data.worlds.new('Static audit sky');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.55,.69,.83,1);world.node_tree.nodes['Background'].inputs[1].default_value=.42;sc.world=world

def linear_hex(s):
    return tuple((v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in (int(s[i:i+2],16) for i in (1,3,5)))

def xyz(p): return (p[0]/S,p[2]/S,p[1]/S)
def normal(p):return (p[0],p[2],p[1])
M={
 'plaster':('plaster','#ffffff',0,.88),'timber':('timber','#ffffff',0,.88),'planks':('planks','#ffffff',0,.88),'stone':('stone','#efe8dc',0,.9),'brick':('brick','#ffffff',0,.88),'cobble':('cobble','#f3e9d8',0,.88),'roof':('roof','#ffffff',0,.88),'thatch':('thatch','#ffffff',0,.95),'metal':('metal','#ffffff',.8,.55),'gold':('gold','#ffffff',.9,.6),'cloth':('cloth','#ffffff',0,.88),'glass':(None,'#bcd6de',.1,.12),'glow':(None,'#ffdf9e',0,.5),'paint':('paint','#ffffff',0,.6),'crystal':(None,'#8fe4ff',.1,.15),'moss':('moss','#ffffff',0,.9),'dark':(None,'#0d0c0e',0,1),'leaf':('moss','#ffffff',0,.9),'bark':('bark','#ffffff',0,.9),'tile':('tile','#f6efe2',0,.85),'ember':('ember','#ffffff',0,.75),'photo':(None,'#837266',0,.6),'rock':('rock','#ffffff',0,.95),'dirt':('dirt','#ffffff',0,.95),'terrain':(None,'#ffffff',0,.95),'mustard':(None,'#ffffff',0,.9)}
matcache={}; missed=[]
def material(k):
 if k in matcache:return matcache[k]
 tex,mul,metal,rough=M.get(k,(None,'#ffffff',0,.85));m=bpy.data.materials.new('diag:'+k);m.use_nodes=True;nodes=m.node_tree.nodes;links=m.node_tree.links;bs=nodes.get('Principled BSDF');bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
 vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='paint';mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;links.new(vc.outputs['Color'],mix.inputs[1]);mix.inputs[2].default_value=(*linear_hex(mul),1)
 curr=mix.outputs[0]
 if tex:
  path=root/'tex'/f'{tex}.webp'
  if path.exists():
   try:
    img=nodes.new('ShaderNodeTexImage');img.image=bpy.data.images.load(str(path),check_existing=True);img.extension='REPEAT';uv=nodes.new('ShaderNodeUVMap');uv.uv_map='UVMap';links.new(uv.outputs[0],img.inputs['Vector']);mx=nodes.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;links.new(curr,mx.inputs[1]);links.new(img.outputs['Color'],mx.inputs[2]);curr=mx.outputs[0]
   except Exception as exc:missed.append(str(path)+': '+str(exc))
  else:missed.append(str(path))
 links.new(curr,bs.inputs['Base Color'])
 if k in ('glow','ember','crystal'):links.new(curr,bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=1.0 if k!='ember' else 1.8
 if k=='glass':bs.inputs['Transmission Weight'].default_value=.45
 matcache[k]=m;return m

def mesh_from(name,pos,idx,col,uv,nrm,kind):
 verts=[xyz(pos[i:i+3]) for i in range(0,len(pos),3)];faces=[(idx[i],idx[i+2],idx[i+1]) for i in range(0,len(idx),3)];mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();ob=bpy.data.objects.new(name,mesh);sc.collection.objects.link(ob);mesh.materials.append(material(kind));
 colors=mesh.color_attributes.new(name='paint',type='FLOAT_COLOR',domain='POINT');colors.data.foreach_set('color',[v for i in range(0,len(col),3) for v in (*col[i:i+3],1)])
 if uv:
  uvmap=mesh.uv_layers.new(name='UVMap');u=[]
  for loop in mesh.loops:u+=uv[2*loop.vertex_index:2*loop.vertex_index+2]
  uvmap.data.foreach_set('uv',u)
 if nrm:
  for p in mesh.polygons:p.use_smooth=True
  try:mesh.normals_split_custom_set_from_vertices([normal(nrm[i:i+3]) for i in range(0,len(nrm),3)])
  except Exception:pass
 return ob

for b in data['batches']:
 if b['mat']=='photo':continue
 mesh_from('actual batch '+b['mat'],b['pos'],b['idx'],b['col'],b['uv'],b['nrm'],b['mat'])
# Terrain uses the actual heightfield and splat weights, with an approximate matte vertex-colour shader.
t=data['terrain']; pos=[];col=[];uv=[];idx=[]
if t:
 grass=linear_hex('#96a257');dirt=linear_hex('#ae8d68');stone=linear_hex('#9b9b85');sand=linear_hex('#d3c4a0')
 def mix(a,b,w):return tuple((1-w)*x+w*y for x,y in zip(a,b))
 for j in range(t['nz']):
  for i in range(t['nx']):
   k=j*t['nx']+i;x=t['x0']+i*t['cell'];z=t['z0']+j*t['cell'];pos += [x,t['h'][k],z];uv += [x/150,z/150];s=t['splat'][k*4:k*4+4];base=mix(mix(mix(grass,dirt,max(0,min(1,s[0]))),sand,max(0,min(1,s[2]))),stone,max(0,min(1,s[1])));col+=list(base)
 for j in range(t['nz']-1):
  for i in range(t['nx']-1):
   a=j*t['nx']+i; c=a+t['nx'];idx += [a,c,a+1,a+1,c,c+1]
 mesh_from('actual heightfield terrain',pos,idx,col,uv,None,'terrain')
# Merge original mustard instances into one real geometry diagnostic, without approximating their silhouettes.
if data['mustard']:
 g=data['mustard']; p=[];n=[];c=[];uv=[];idx=[];N=len(g['pos'])//3
 for it in g['instances']:
  ca=math.cos(it['yaw']);sa=math.sin(it['yaw']);sx=it['s'];sy=it.get('sy',sx);off=len(p)//3
  for i in range(0,len(g['pos']),3):
   x,y,z=g['pos'][i:i+3];p.extend([it['x']+(x*ca+z*sa)*sx,it['y']+y*sy,it['z']+(-x*sa+z*ca)*sx]);nx,ny,nz=g['nrm'][i:i+3];nx,ny,nz=(nx*ca+nz*sa)/sx,ny/sy,(-nx*sa+nz*ca)/sx;l=math.sqrt(nx*nx+ny*ny+nz*nz) or 1;n.extend([nx/l,ny/l,nz/l]);
  c+=g['col'];uv+=g['uv'];idx.extend(off+k for k in g['idx'])
 mesh_from('actual mustard row instances',p,idx,c,uv,n,'mustard')
# Neutral daylight based on the game's authored sun direction, not its actual renderer.
E=data['env']['sun'];az,el=E['az'],E['el'];direction=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)))
ld=bpy.data.lights.new('audit sun','SUN');ld.energy=2.4;ld.angle=.13;ld.color=(1,.89,.72);lo=bpy.data.objects.new('audit sun',ld);sc.collection.objects.link(lo);lo.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
camd=bpy.data.cameras.new('matched audit camera');camd.sensor_fit='VERTICAL';camd.sensor_height=24;camd.clip_start=.12;camd.clip_end=1000;cam=bpy.data.objects.new('matched audit camera',camd);sc.collection.objects.link(cam);sc.camera=cam
shots={'village':{'plaza':((310,145,-430),(0,108,45),59),'home':((780,108,-160),(604,44,-152),55),'stage':((40,113,940),(-330,75,830),53)},'field':{'fields':((0,105,-2070),(45,45,-1680),68)}}
for k,(eye,at,fov) in shots[scene_id].items():
 if os.environ.get('SHOT') and k!=os.environ['SHOT']:continue
 cam.location=xyz(eye);cam.rotation_euler=(Vector(xyz(at))-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=camd.sensor_height/(2*math.tan(math.radians(fov)/2));sc.render.filepath=str(out/f'{flavor}-{k}.jpg'); t0=time.time();bpy.ops.render.render(write_still=True);print('DIAG_CAPTURE',flavor,k,'seconds',round(time.time()-t0,2),flush=True)
print('DIAG_SUMMARY',flavor,scene_id,'mesh objects',len([o for o in sc.objects if o.type=='MESH']),'missing textures',missed,flush=True)
