"""Additional display-only DataSF geometry for the Bay approach."""
import json, hashlib, subprocess
from pathlib import Path
from urllib.parse import urlencode
root = Path(__file__).parent
query = {'$select':'sf16_bldgid,hgt_median_m,shape',
         '$where':"hgt_median_m::number > 12 AND intersects(shape,'POLYGON((-122.422 37.774,-122.384 37.774,-122.384 37.809,-122.422 37.809,-122.422 37.774))')",
         '$order':'sf16_bldgid','$limit':12000}
url = 'https://data.sf.gov/resource/ynuv-fyni.json?' + urlencode(query)
raw = subprocess.check_output(['curl','-fsSL','--max-time','90',url])
existing = json.loads((root/'data.js').read_text().split(' = ',1)[1].rstrip(';\n'))
ids = {b['id'] for b in existing['buildings']}
features = json.loads(raw)
assert 0<len(features)<12000
buildings = []
for f in features:
    if f['sf16_bldgid'] in ids:
        continue
    for polygon in f['shape']['coordinates']:
        ring = [[round((lon+122.40235)*88070,1),round((37.796-lat)*111000,1)] for lon,lat in polygon[0]]
        buildings.append([round(float(f['hgt_median_m']),1),ring[:-1]])
bundle = dict(source=url,sha256=hashlib.sha256(raw).hexdigest(),buildings=buildings)
print(len(features),len(buildings),bundle['sha256'])
(root/'skyline.js').write_text('const skyline = '+json.dumps(bundle,separators=(',',':'))+';\n')
