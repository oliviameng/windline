"""Render the offline Bay map from OpenFreeMap, OSM contributors, OpenMapTiles."""
import hashlib
import json
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw
import mapbox_vector_tile

root = Path(__file__).resolve().parent
base = 'https://tiles.openfreemap.org/planet/20261227_080001_pt/12/'
size = 1024
image = Image.new('RGB',(5*size,4*size))
manifest = {}
spans = []
for x in range(653,658):
    for y in range(1582,1586):
        path = root.parent/'data/bay'/f'{x}-{y}.pbf'
        url = base+f'{x}/{y}.pbf'
        if not path.exists():
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(subprocess.check_output(['curl','-fsSL','--compressed',url]))
        raw = path.read_bytes()
        manifest[url] = hashlib.sha256(raw).hexdigest()
        layers = mapbox_vector_tile.decode(raw,default_options={'y_coord_down':True})
        tile = Image.new('RGB',(size*2,size*2),'#263a45')
        draw = ImageDraw.Draw(tile)
        def points(line):
            return [(round(i*scale),round(j*scale)) for i,j in line]
        for name in ['landcover','park','water','transportation']:
            if name not in layers: continue
            scale = size*2/layers[name]['extent']
            for f in layers[name]['features']:
                g,p = f['geometry'],f['properties']
                kind,coords = g['type'],g['coordinates']
                if kind.endswith('Polygon'):
                    if name.startswith('transport'): continue
                    for poly in coords if kind.startswith('Multi') else [coords]:
                        draw.polygon(points(poly[0]),'#0c202e' if name=='water' else '#193939')
                        for hole in poly[1:]: draw.polygon(points(hole),'#263a45')
                elif kind.endswith('LineString') and name.startswith('transport'):
                    cls = p.get('class')
                    if cls in ['path','rail','transit','service','ferry']: continue
                    color,width = ('#798a90',4) if cls in ['motorway','trunk','primary'] else ('#465c66',2)
                    for line in coords if kind.startswith('Multi') else [coords]:
                        draw.line(points(line),fill=color,width=width)
                        if (name=='transportation' and cls=='motorway' and not p.get('ramp')
                                and p.get('brunnel')=='bridge' and y==1582
                                and (x==655 or (x==656 and max(a for a,b in line)<800))):
                            spans.append([[(x-653)*size+a*scale/2,b*scale/2] for a,b in line])
        image.paste(tile.resize((size,size),Image.Resampling.LANCZOS),((x-653)*size,(y-1582)*size))
image.save(root/'bay.webp',quality=92)
(root/'bay-map.json').write_text(json.dumps(manifest,indent=2))

(root/'spans.js').write_text('const spans = '+json.dumps(spans)+';\n')
