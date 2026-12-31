"""Blender 4.2 offline detail pass. Output architectural illustration only."""
from pathlib import Path
import json
import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parent
data = json.loads((root/'data.js').read_text().split('=',1)[1].strip().rstrip(';'))
mesh = bmesh.new()


def beam(a, b, radius, material):
    axis = b-a
    if axis.length < .1:
        return
    rotation = axis.to_track_quat('Z','Y').to_matrix()
    center = (a+b)/2
    verts = bmesh.ops.create_cube(mesh, size=1)['verts']
    for v in verts:
        v.co = center + rotation @ Vector((v.co.x*radius,v.co.y*radius,v.co.z*axis.length))
        for face in v.link_faces:
            face.material_index = material


for building in data['buildings']:
    height=building['height']
    ring=building['rings'][0]
    if building['id']=='201006.0000687':
        apex=Vector((-37.6,91.3,260))
        base=[Vector((x,y,0)) for x,y in [(-68.7,69),(-15.5,60.2),(-6.6,114.5),(-60,122.4)]]
        for a,b in zip(base,base[1:]+base[:1]):
            beam(a,apex,.85,0)
            for j in range(1,12):
                beam(a.lerp(b,j/12),apex,.32,0)
            for j in range(6):
                left=a.lerp(b,j/6)
                right=a.lerp(b,(j+1)/6)
                peak=left.lerp(right,.5).lerp(apex,.065)
                beam(left,peak,.95,0)
                beam(right,peak,.95,0)
        continue
    for (x,y),(xx,yy) in zip(ring,ring[1:]):
        a,b=Vector((x,y,height)),Vector((xx,yy,height))
        if (a-b).length<4 or max(abs(x),abs(y))>360:
            continue
        beam(a,b,.52,0)
        if height<18 or (a-b).length<12:
            continue
        beam(a-Vector((0,0,1.3)),b-Vector((0,0,1.3)),.46,1)
        if abs(x+80)<110 and abs(y)<260:
            for i in range(round((a-b).length/6)):
                end=a.lerp(b,i/round((a-b).length/6))
                beam(Vector((end.x,end.y,0)),end,.38,0)

mesh.normal_update()
mesh.verts.ensure_lookup_table()
mesh.verts.index_update()
coords = [[round(n,2) for n in v.co] for v in mesh.verts]
faces = [[f.material_index,*[v.index for v in f.verts]] for f in mesh.faces]
result=dict(blender=bpy.app.version_string,vertices=coords,faces=faces)
(root/'detail.js').write_text('const detail = '+json.dumps(result,separators=(',',':'))+';\n')
print(len(coords),len(faces))
mesh.free()
