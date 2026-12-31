"""Rasterize DataSF street centerlines into a small offline location inset."""
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

url = 'https://data.sf.gov/resource/3psu-pn9h.json?$select=classcode,line&$where=active=true&$limit=20000'
roads = json.loads(subprocess.check_output(['curl', '-fsSL', url]))
if not 10000 < len(roads) < 20000:
    raise ValueError('Check city street coverage')
image = Image.new('RGB', (1200, 870), '#0b202d')
draw = ImageDraw.Draw(image)
for road in sorted(roads, key=lambda r:r['classcode'], reverse=True):
    coords = [((lon+122.528)*6600,(37.822-lat)*8320) for lon,lat in road['line']['coordinates']]
    major = road['classcode'] in ('1','2','3','4')
    draw.line(coords, fill='#85959a' if major else '#445965',width=5 if major else 3)
image.resize((400,290),Image.Resampling.LANCZOS).save(Path(__file__).with_name('locator.png'))
