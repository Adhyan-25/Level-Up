import bpy,math,mathutils
from math import pi, sin, cos
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=10
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
scene.render.resolution_x=1120
scene.render.resolution_y=870
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world.color=(.41,.43,.48)
def mat(n,c,m=0,r=.32):
 a=bpy.data.materials.new(n)
 a.use_nodes=True
 node=a.node_tree.nodes.get("Principled BSDF")
 node.inputs['Base Color'].default_value=(*c,1)
 node.inputs['Metallic'].default_value=m
 node.inputs['Roughness'].default_value=r
 return a
body=mat('Citrus',(1,.115,.003),.24,.31)
black=mat('graphite',(.012,.013,.015),.42,.26)
dark=mat('rubber',(.008,.009,.011),.04,.52)
steel=mat('alloy',(.54,.56,.56),.88,.23)
silver=mat('matte',(.53,.55,.56),.67,.34)
ink=mat('print',(.006,.006,.006))
white=mat('porcelain',(.9,.92,.86))
glass=mat('glass',(.012,.027,.043),.64,.075)
iris=mat('iris',(.009,.008,.022),.84,.055)
red=mat('red',(1,.027,.002),.28)
def finish(a,material,b):
 a.data.materials.append(material)
 if b:
  mod=a.modifiers.new('Milled edges','BEVEL')
  mod.width=b
  mod.segments=6
  mod.harden_normals=True
  a.modifiers.new('Normals','WEIGHTED_NORMAL')
 return a
def block(x,y,z,w,d,h,b,material):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 a=bpy.context.object
 a.dimensions=(w,d,h)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(a,material,b)
def disk(x,y,z,r,d,material,b=.012,top=False):
 bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=d,location=(x,y,z),rotation=(0 if top else pi/2,0,0))
 return finish(bpy.context.object,material,b)
def text(s,x,y,z,size,material,angle=0):
 bpy.ops.object.text_add(location=(x,y,z),rotation=(pi/2,angle,0))
 t=bpy.context.object
 t.data.body=s
 t.data.size=size
 t.data.align_x='CENTER'
 t.data.align_y='CENTER'
 t.data.space_character=1.1
 t.data.extrude=.001
 t.data.materials.append(material)
block(0,0,0,4.48,1.22,2.72,.245,body)
block(0,.51,0,4.42,.32,2.61,.15,black)
block(0,.66,0,4.32,.15,2.51,.07,dark)
block(-.31,.74,0,3.18,.08,2.12,.04,glass)
block(-1.68,-.60,-.17,.81,.35,1.94,.17,dark)
for i in range(13):
 block(-2+i*.053,-.774,-.16,.026,.027,1.58,.012,black)
block(-1.64,-.606,1,.81,.06,.34,.03,black)
block(-1.64,-.64,1,.68,.04,.23,.019,white)
for i in range(13):
 block(-1.94+i*.05,-.665,1,.015,.01,.2,.004,silver)
text('F O R M A',-.64,-.616,1.01,.166,ink)
text('C1',1.79,-.618,1,.235,ink)
disk(1.89,-.614,-.93,.072,.025,red)
for i in range(4):
 disk(-1.08+i*.077,-.614,.72,.019,.014,ink,.004)
for y,r,d,m in [(-.61,1.156,.12,black),(-.68,1.106,.08,steel),(-.84,1.065,.296,dark),(-1.011,1.068,.047,black),(-1.054,1.008,.062,steel),(-1.105,.994,.105,black),(-1.166,.941,.028,dark),(-1.19,.746,.028,black),(-1.208,.706,.019,steel),(-1.222,.686,.033,ink),(-1.24,.638,.023,black),(-1.26,.585,.02,glass),(-1.28,.455,.025,iris),(-1.30,.36,.023,glass),(-1.32,.289,.022,iris)]:
 disk(.415,y,-.083,r,d,m,min(.014,d*.38))
for i in range(100):
 a=2*pi*i/100
 t=block(.415+1.065*sin(a),-.847,-.083+1.065*cos(a),.037,.246,.024,.008,black)
 t.rotation_euler[1]=a
for s,base,sign in [('F O R M A    O P T I C S',0,1),('28mm   1:2.8     ASPH',pi,-1)]:
 for i,c in enumerate(s):
  a=base+sign*(i-(len(s)-1)/2)*.089
  text(c,.415+.85*sin(a),-1.184,-.083+.85*cos(a),.102,white,a if sign==1 else a-pi)
disk(-1.57,0,1.364,.36,.12,black,.024,True)
disk(-1.57,0,1.445,.29,.094,steel,.023,True)
disk(-1.57,0,1.501,.222,.048,red,.019,True)
disk(-.74,.084,1.403,.31,.18,black,.017,True)
for i in range(32):
 a=i*pi/16
 disk(-.74+.31*sin(a),.084+.31*cos(a),1.405,.014,.14,steel,.004,True)
block(.05,.015,1.368,.695,.55,.047,.02,black)
for x in [-.26,.36]:block(x,.015,1.413,.098,.55,.065,.02,steel)
for x in [-2.27,2.27]:block(x,.152,.568,.196,.31,.175,.06,steel)
def point(a):
 a.rotation_euler=(mathutils.Vector((0,-.2,0))-a.location).to_track_quat('-Z','Y').to_euler()
for loc,power,size in [((-4,-4,6),740,5),((4,1,5),880,4),((3,-6,1),210,3),((-1,2,3),310,2)]:
 bpy.ops.object.light_add(type='AREA',location=loc)
 k=bpy.context.object
 k.data.energy=power
 k.data.shape='DISK'
 k.data.size=size
 point(k)
bpy.ops.object.camera_add(location=(-4.6,-11.5,4.15))
cam=bpy.context.object
point(cam)
cam.rotation_euler.rotate_axis('Z',-.14)
scene.camera=cam
cam.data.type='ORTHO'
cam.data.ortho_scale=5.58

scene.render.threads_mode='FIXED'
scene.render.threads=4
cam.rotation_euler.rotate_axis('Z',.14)
for name,loc,target,scale,color in [('lens',(2,-10,1),(.415,-1,-.08),3.1,(1,.105,.002)),('shutter',(-2,-3,7),(-1.1,0,1),2.7,(.59,.61,.60)),('grip',(-7,-8,1),(-1.45,-.35,.05),2.7,(.018,.22,.74))]:
 body.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*color,1)
 cam.location=loc
 cam.rotation_euler=(mathutils.Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
 cam.rotation_euler.rotate_axis('Z',.18)
 cam.data.ortho_scale=scale
 scene.render.filepath='OUTDIR/'+name+'.png'
 bpy.ops.render.render(write_still=True)
 print(name,len(scene.objects))
