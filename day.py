"""Build the Dec 29 PST station replay from immutable NOAA captures."""
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from capture import DATA, capture
from windline import entries

START = 1798531200  # 2026-12-29 08:00 UTC
URLS = {s: 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?begin_date=20261229%2008:00&end_date=20261230%2007:59&station='+s+'&product=wind&units=metric&time_zone=gmt&application=Windline&format=json'
        for s in ['9414290','9414750','9414311']}
URLS['history-KSFO'] = 'https://aviationweather.gov/api/data/metar?ids=KSFO&format=json&hours=26'


def peak(raw, minute):
    match = re.search(r'\bPK WND (\d{3})(\d{2,3})/(\d{2})?(\d{2})\b', raw)
    if not match:
        return None
    direction, knots, hour, mins = match.groups()
    t = ((int(hour)-8)%24)*60 if hour else minute//60*60
    t += int(mins)
    if t > minute:
        t -= 1440 if hour else 60
    if t < 0:
        return None
    if minute-t > 120 or int(mins)>=60 or int(direction)>360:
        raise ValueError('Check peak time or direction')
    return dict(t=t, speed=int(knots)*1852/3600, direction=int(direction))


def build(key, entry):
    blob = (DATA/'raw'/entry['rawRef']).read_bytes()
    if hashlib.sha256(blob).hexdigest()!=entry['rawRef']:
        raise ValueError('Invalid checksum')
    data = json.loads(blob)
    rows = []
    if key=='history-KSFO':
        for item in data:
            t = (item['obsTime']-START)//60
            if not 0<=t<1440:
                continue
            if item['icaoId']!='KSFO':
                raise ValueError('Unexpected station')
            rows.append(dict(t=t,s=item['wspd']*1852/3600,d=item['wdir'],
                             g=None if item.get('wgst') is None else item['wgst']*1852/3600,
                             temp=item.get('temp'),vis=item.get('visib'),wx=item.get('wxString'),
                             raw=item['rawOb'],pk=peak(item['rawOb'],t),qc=item.get('qcField')))
        meta = dict(name='SFO',id='KSFO',lat=data[0]['lat'],lon=data[0]['lon'])
    else:
        meta = data['metadata']
        if meta['id']!=key:
            raise ValueError('Unexpected station')
        for item in data['data']:
            dt = datetime.fromisoformat(item['t']).replace(tzinfo=timezone.utc)
            t = (int(dt.timestamp())-START)//60
            if item['f']!='0,0':
                raise ValueError('Check sensor flags')
            rows.append(dict(t=t,s=float(item['s']),d=float(item['d']),
                             g=float(item['g']) if item['g'] else None,qc=item['f']))
        if [r['t'] for r in rows]!=list(range(0,1440,6)):
            raise ValueError('Incomplete waterfront day')
    rows.sort(key=lambda r:r['t'])
    if not rows or len({r['t'] for r in rows})!=len(rows):
        raise ValueError('Missing or duplicate reports')
    for r in rows:
        if not 0<=r['d']<=360 or not 0<=r['s']<100 or (r['g'] is not None and not 0<=r['g']<100):
            raise ValueError('Check wind values')
    print(key,len(rows),rows[0]['t'],rows[-1]['t'])
    return dict(meta=meta,source=entry,rows=rows)


if __name__=='__main__':
    if '--fetch' in sys.argv:
        capture(URLS.items())
    history = (list(entries()) if '--fetch' in sys.argv else
               json.loads((DATA.parent/'docs/day-sources.json').read_text()))
    stations = []
    for key,url in URLS.items():
        entry = next(e for e in reversed(history) if e['sourceUrl']==url)
        if entry['http']!=200 or entry['error']:
            raise ValueError('Capture failed')
        stations.append(build(key,entry))
    target = DATA.parent/'app/day.js'
    target.write_text('const stations = '+json.dumps(stations,separators=(',',':'))+';\n')
