"""Rebuild the offline City data bundle from DataSF and the frozen replay."""
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parent
query = {
    '$select': 'sf16_bldgid,hgt_median_m,shape',
    '$where': "intersects(shape,'POLYGON((-122.4077 37.792,-122.397 37.792,-122.397 37.800,-122.4077 37.800,-122.4077 37.792))')",
    '$limit': 3000, '$order': 'sf16_bldgid',
}
url = 'https://data.sf.gov/resource/ynuv-fyni.json?' + urlencode(query)
raw = subprocess.check_output(['curl','-fsSL','--max-time','60',url])
features = json.loads(raw)
if not 0 < len(features) < 3000:
    raise ValueError('Check coverage or pagination')
buildings = []
for feature in features:
    height = float(feature.get('hgt_median_m') or 0)
    if height <= 0:
        continue
    for polygon in feature['shape']['coordinates']:
        rings = [[[round((lon+122.40235)*88070,1), round((37.796-lat)*111000,1)]
                  for lon,lat in ring] for ring in polygon]
        buildings.append(dict(id=feature['sf16_bldgid'],height=round(height,2),rings=rings))
with gzip.open(ROOT.parent/'data/storm.jsonl.gz') as archive:
    reports = [r for r in map(json.loads,archive) if r['stationId']=='KSFO'
               and r['windFromDegTrue'] is not None and r['windSpeedMps']
               and r['observedAt'] >= '2026-12-29T00:00:00Z']
bundle = dict(source=url,sha256=hashlib.sha256(raw).hexdigest(),buildings=buildings,reports=reports)
print(len(buildings),len(reports),bundle['sha256'])
(ROOT/'data.js').write_text('const cityData = '+json.dumps(bundle,separators=(',',':'))+';\n')
