"""Bounded offline Blender refinement with exact licensed photo UVs."""
from collections import deque
from hashlib import sha256
from math import exp
from os import environ
from pathlib import Path
from statistics import median
from time import perf_counter
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PROJECT = Path(__file__).resolve().parents[3]
OUTPUT = Path(environ['A1_CLOTH_OUTPUT']).expanduser().resolve()
OUTPUT.mkdir(parents=True, exist_ok=True)
ASSET = PROJECT/'assets/gltf-proof/avatar.glb'
# Each input is a reviewed catalog image. The optional selector is an exact
# retail variant ID; the historical image does not verify the pictured size.
VARIANTS = {
    '330289193': {
        'product': '144573623', 'option': 'Black / Small', 'dimensions': (402, 388),
        'sha256': 'fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6',
        'rows': (25, 355), 'logo_x': 203, 'logo_blend': (65, 88, 160, 180),
        'unobserved_color': (.016, .015, .014), 'edge_color': (.014, .013, .012),
    },
    '217722762': {
        'product': '93069306', 'option': 'Royal Blue / Medium', 'dimensions': (366, 402),
        'sha256': '95e3e76b512d683d32ac1d00bb291bf157bcca678bfab56048768384c93c0ca7',
        'rows': (20, 375), 'logo_x': 180, 'logo_blend': (77, 103, 184, 205), 'monotone_logo': True,
        'unobserved_color': (.005, .075, .27), 'edge_color': (.004, .066, .235),
    }
}
VARIANT_ID = environ.get('A1_CLOTH_VARIANT', '330289193')
if VARIANT_ID not in VARIANTS:
    raise ValueError('Only catalog variants 330289193 and 217722762 are reviewed for this experiment.')
INPUT = VARIANTS[VARIANT_ID]
BODY = environ.get('A1_CLOTH_BODY', 'neutral')
if BODY not in ('neutral', 'synthetic-waist'):
    raise ValueError('Only the neutral or synthetic-waist public mannequin is available.')
SOURCE = PROJECT/'assets/catalog-images'/f'wikimedia-{INPUT["product"]}-{VARIANT_ID}.jpg'
if sha256(SOURCE.read_bytes()).hexdigest() != INPUT['sha256']:
    raise ValueError('Reviewed original photograph SHA-256 mismatch.')
started = perf_counter()

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    bpy.ops.import_scene.gltf(filepath=str(ASSET))
    body, garment = (bpy.data.objects[name] for name in ('Body', 'ExampleTshirtA'))
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o not in (body, garment):
            bpy.data.objects.remove(o, do_unlink=True)
    for o in (body,garment):
        matrix = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = matrix
        o.modifiers.clear()
    return body, garment

def material(name, color, roughness):
    out = bpy.data.materials.new(name)
    out.use_nodes = True
    surface = out.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (*color, 1)
    surface.inputs['Roughness'].default_value = roughness
    return out

def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

def weld(mesh):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00004)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

def attach_photograph(garment):
    image = bpy.data.images.load(str(SOURCE))
    source_width, source_height = image.size
    if (source_width, source_height) != INPUT['dimensions']:
        raise ValueError('Decoded photograph dimensions differ from the reviewed catalog asset.')
    image.pack()
    values = tuple(image.pixels)
    def dark(x,y):
        k = ((source_height-1-y)*source_width+x)*4
        return sum(values[k:k+3]) / 3 < .61
    # Trace each row to keep texture lookup inside the source silhouette. The
    # white puzzle-globe interior is preserved; only opaque row extrema matter.
    row_edges = []
    fallback_edges = (round(source_width*114/402), round(source_width*280/402))
    for row in range(source_height):
        columns = [x for x in range(source_width) if dark(x,row)]
        row_edges.append((min(columns)+3,max(columns)-3) if len(columns)>20 else fallback_edges)
    mat = material('Commons front photograph · CC BY-SA 3.0', (.018,.018,.018), .85)
    base = material('Unobserved surface · approximate color', INPUT['unobserved_color'], .90)
    surface = mat.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Sheen Weight'].default_value = .06
    surface.inputs['Specular IOR Level'].default_value = .22
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.interpolation = 'Linear'
    # Generate only an exterior matte, never a replacement for the original
    # photograph or its interior white globe. This catches narrow gaps and
    # the white wedge below the angled fold of the photographed shirt.
    width,height=image.size
    outside=bytearray(width*height)
    corners=(0,width-1,width*(height-1),width*height-1)
    frontier=deque(corners)
    while frontier:
        index=frontier.popleft()
        if outside[index] or min(values[index*4:index*4+3]) < .61:
            continue
        outside[index]=1
        column=index%width
        for other in (index-1 if column>0 else -1,index+1 if column+1<width else -1,index-width,index+width):
            if 0<=other<len(outside) and not outside[other]:
                frontier.append(other)
    assert .10 < sum(outside)/len(outside) < .70
    for _ in range(2):
        old=outside[:]
        for row in range(1,height-1):
            for column in range(1,width-1):
                i=row*width+column
                if old[i-1] or old[i+1] or old[i-width] or old[i+width]:
                    outside[i]=1
    matte=bpy.data.images.new('Exterior white matte · globe retained',width=width,height=height,alpha=False)
    matte.colorspace_settings.name='Non-Color'
    matte.pixels.foreach_set([value for pixel in outside for value in (pixel,pixel,pixel,1)])
    matte.pack()
    mask=mat.node_tree.nodes.new('ShaderNodeTexImage')
    mask.image=matte
    mix=mat.node_tree.nodes.new('ShaderNodeMixRGB')
    links=mat.node_tree.links
    links.new(mask.outputs['Color'],mix.inputs[0])
    links.new(tex.outputs['Color'],mix.inputs[1])
    mix.inputs[2].default_value=(*INPUT['edge_color'],1)
    links.new(mix.outputs['Color'],surface.inputs['Base Color'])
    garment.data.materials.clear()
    garment.data.materials.append(mat)
    garment.data.materials.append(base)
    uv = garment.data.uv_layers.active or garment.data.uv_layers.new(name='Licensed front projection')
    row_top,row_bottom = INPUT['rows']
    row_span = row_bottom-row_top
    blend_top,logo_top,logo_bottom,blend_bottom = INPUT['logo_blend']
    verts = [v.co for v in garment.data.vertices]
    zmin,zmax = min(v.z for v in verts),max(v.z for v in verts)
    height = zmax-zmin
    ranges = []
    for j in range(72):
        z = zmin+j*height/71
        nearby = [p.x for p in verts if abs(p.z-z)<.018]
        ranges.append((min(nearby),max(nearby)) if nearby else (-.17,.17))
    garment.data.update()
    count = 0
    for p in garment.data.polygons:
        p.use_smooth = True
        p.material_index = 0 if p.normal.y < -.14 and p.center.y < .065 else 1
        count += not p.material_index
        for li in p.loop_indices:
            v = verts[garment.data.loops[li].vertex_index]
            t = min(1,max(0,(v.z-zmin)/height))
            row = int(row_bottom - t*row_span)
            l,r = ranges[round(t*71)]
            left,right = row_edges[row]
            u = max(0,min(1,(v.x-l)/max(.02,r-l)))
            sample_x=left+(right-left)*u
            # Locally preserve the photo's pixel aspect around the actual globe.
            # Blend only outside its core, avoiding a repeated or redrawn logo.
            if p.material_index==0:
                coreX=max(0,min(1,(.120-abs(v.x))/.050))
                coreY=max(0,min(1,(row-blend_top)/(logo_top-blend_top),(blend_bottom-row)/(blend_bottom-logo_bottom)))
                weight=coreX*coreY
                planar=INPUT['logo_x']+v.x*row_span/height
                if INPUT.get('monotone_logo'):
                    # Map the outer chest to the edges of the logo zone in the
                    # same direction as the interior. A spatial cross-fade can
                    # otherwise reverse the texture lookup and repeat the mark.
                    inner=.09
                    left_anchor=INPUT['logo_x']-inner*row_span/height
                    right_anchor=INPUT['logo_x']+inner*row_span/height
                    if l < -inner < inner < r and left < left_anchor < right_anchor < right:
                        if v.x < -inner:
                            planar=left+(left_anchor-left)*max(0,(v.x-l)/(-inner-l))
                        elif v.x > inner:
                            planar=right_anchor+(right-right_anchor)*min(1,(v.x-inner)/(r-inner))
                        weight=coreY
                    else:
                        weight=0
                sample_x=sample_x*(1-weight)+planar*weight
            uv.data[li].uv = ((sample_x+.5)/source_width,1-(row+.5)/source_height)
    print('TEXTURE', 'variant', VARIANT_ID, 'option', INPUT['option'], 'source', image.name,
          'size', (source_width,source_height),'source_sha256',INPUT['sha256'],'polygons',count,flush=True)

def evaluated(obj):
    g=bpy.context.evaluated_depsgraph_get()
    e=obj.evaluated_get(g)
    return [e.matrix_world@v.co for v in e.data.vertices]

body,garment = clear()
for o in (body,garment):
    activate(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    weld(o.data)

if BODY=='synthetic-waist':
    # Reproduce the original synthetic torso test on the same public mesh.
    # This uses no measurements, photo or user information.
    for vertex in body.data.vertices:
        x,y,z=vertex.co
        waist=exp(-((z-1.135)/.14)**2)
        shoulders=exp(-((z-1.40)/.095)**2)
        vertex.co.x=x*(1+.075*waist-.035*shoulders)
        vertex.co.y=y*(1+.04*waist)
    body.data.update()
    print('PUBLIC_SYNTHETIC_PROFILE','waist-width +7.5%; shoulder-width −3.5%; waist-depth +4% (peak)',flush=True)

body.data.materials.clear()
body.data.materials.append(material('Matte neutral CC0 mannequin',(.32,.32,.32), .66))
for p in body.data.polygons:
    p.use_smooth = True

# Keep collar/sleeve shape. The reconstruction changes only the hem length and
# ease of a generic panel because production dimensions/cut are unknown.
for v in garment.data.vertices:
    x,y,z = v.co
    v.co.z = .99+(z-.842)*(1.24-.99)/(1.24-.842) if z<1.24 else z
    v.co.x = x*1.035
    v.co.y = y*1.065
    # Bring the upper-inner collar in by at most a few millimeters.
    neckline=max(0,min(1,(z-1.409)/.047,(.108-abs(x))/.063))
    v.co.x -= neckline*x*.060
    v.co.y -= neckline*(y-.027)*.105
    v.co.z -= neckline*.003
garment.data.update()
attach_photograph(garment)

activate(body)
collision = body.modifiers.new('Public mannequin collisions','COLLISION')
body.collision.thickness_outer = .005
body.collision.thickness_inner = .004

pins = garment.vertex_groups.new(name='Hold collar / shoulder')
for v in garment.data.vertices:
    z=v.co.z
    if z >= 1.405:
        pins.add([v.index],min(1,max(.1,(z-1.402)/.042)), 'REPLACE')
cloth=garment.modifiers.new('CPU Cloth simulation','CLOTH')
cloth.settings.quality=6
cloth.settings.mass=.19
cloth.settings.tension_stiffness=18
cloth.settings.compression_stiffness=17
cloth.settings.shear_stiffness=10
cloth.settings.bending_stiffness=.2
cloth.settings.air_damping=2
cloth.settings.vertex_group_mass=pins.name
cloth.collision_settings.distance_min=.004
cloth.collision_settings.use_self_collision=True
cloth.collision_settings.self_distance_min=.003
scene=bpy.context.scene
scene['catalog_product_id']=INPUT['product']
scene['catalog_retail_variant_id']=VARIANT_ID
scene['catalog_option']=INPUT['option']
scene['test_body']=BODY
scene['reference_scope']='Historical photograph projection on approximate generic shirt geometry.'
scene.frame_start=1
scene.frame_end=26
scene.gravity=(0,0,-9.81)
cloth.point_cache.frame_start=1
cloth.point_cache.frame_end=26

def point_light(name,location,power,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.size=size
    o=bpy.data.objects.new(name,data)
    scene.collection.objects.link(o)
    o.location=location
    o.rotation_euler=(Vector((0,0,1.23))-o.location).to_track_quat('-Z','Y').to_euler()
point_light('Large neutral key',(-1.4,-2,2.6),180,1.45)
point_light('Low fill',(1.5,-1.4,1.35),68,1.55)
point_light('Edge fill',(.55,.9,2.1),105,1.0)
scene.world.use_nodes = True
world=scene.world.node_tree.nodes.get('Background')
world.inputs[0].default_value=(.73,.77,.80,1)
world.inputs[1].default_value=.30
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=48
scene.cycles.use_denoising=False
scene.render.resolution_x=720
scene.render.resolution_y=620
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.exposure=-.43
scene.render.threads_mode='FIXED'
scene.render.threads=4

camdata=bpy.data.cameras.new('Shoulder to hip')
cam=bpy.data.objects.new('Shoulder to hip',camdata)
scene.collection.objects.link(cam)
scene.camera=cam
camdata.type='ORTHO';camdata.ortho_scale=.63
def camera(loc):
    cam.location=loc
    cam.rotation_euler=(Vector((0,0,1.214))-cam.location).to_track_quat('-Z','Y').to_euler()
def render(name):
    scene.render.filepath=str(OUTPUT/name)
    bpy.ops.render.render(write_still=True)
camera((.08,-2.5,1.218))

# Run sequential frame evaluation, measuring actual solved vertices before
# surface thickness/subdivision. Use the same coordinates for collision QA.
scene.frame_set(1)
initial=evaluated(garment)
sim=perf_counter()
for frame in range(2,27):
    scene.frame_set(frame)
    final=evaluated(garment)
    if frame%5==0: print('SOLVED_FRAME',frame,round(perf_counter()-sim,2),flush=True)
body_verts=evaluated(body)
tree=BVHTree.FromPolygons(body_verts,[tuple(p.vertices) for p in body.data.polygons])
def penetrations(points):
    signed=[]
    for point in points:
        near,norm,_,dist = tree.find_nearest(point)
        if near is not None and dist < .04:
            signed.append((point-near).dot(norm))
    return sum(d<-.002 for d in signed)
deltas=[(a-b).length for a,b in zip(initial,final)]
print('CLOTH_RESULT', 'verts',len(deltas),'frames',scene.frame_end,'sim_seconds',round(perf_counter()-sim,2),
      'median_displacement_m',round(median(deltas),5),'max_displacement_m',round(max(deltas),5),
      'initial_penetration_sample_count',penetrations(initial),'final_penetration_sample_count',penetrations(final), flush=True)
assert median(deltas)>.0002 and max(deltas)<.18,'Cloth output invalid or unstable'
activate(garment)
bpy.ops.object.modifier_apply(modifier=cloth.name)
surface=garment.modifiers.new('Surface smoothing','SUBSURF')
surface.levels=1
thickness=garment.modifiers.new('Generic fabric edge','SOLIDIFY')
thickness.thickness=.0016
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT/'wikimedia-cloth-proof.blend'))
render('wikimedia-cpu-cloth-front.png')
camera((1.25,-2.4,1.245))
render('wikimedia-cpu-cloth-oblique.png')

# Show the unchanged neutral figure as a separate input, cropping to the chest
# and using an explicitly synthetic muted undershirt on the front surface.
# This panel is not an additional cloth simulation or a product image.
garment.hide_render=True
neutral = body.data.materials[0]
under = material('Neutral input crop · synthetic matte undershirt',(.12,.17,.18),.91)
body.data.materials.append(under)
for polygon in body.data.polygons:
    x,y,z=polygon.center
    if 1.025<z<1.405 and abs(x)<(.132+max(0,z-1.27)*.31):
        polygon.material_index=1
camera((.08,-2.5,1.218))
camdata.ortho_scale=.49
cam.location.z=1.242
cam.rotation_euler=(Vector((0,0,1.265))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.cycles.samples=24
render('neutral-avatar-input-cropped.png')
print('TOTAL_SECONDS',round(perf_counter()-started,2),flush=True)
