"""Update the explorer from the newest verified seven-day KSFO capture."""
from dataclasses import asdict
import hashlib
import json
from capture import DATA, capture
from windline import entries
from observations import parse

URL = 'https://aviationweather.gov/api/data/metar?ids=KSFO&format=json&hours=168'


def export():
    entry = next(e for e in reversed(list(entries())) if e['sourceUrl']==URL
                 and e['http']==200 and not e['error'])
    raw = (DATA/'raw'/entry['rawRef']).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=entry['rawRef']:
        raise ValueError('Capture checksum mismatch')
    rows = {}
    for r in parse(entry['source'],raw):
        if r.stationId!='KSFO' or r.observedAt>entry['fetchedAt']:
            raise ValueError('Unexpected observation')
        rows.setdefault(r.observedAt, asdict(r))
    reports = [rows[t] for t in sorted(rows)]
    if len(reports)<2 or len(reports)>=400 or not any(r['windSpeedMps'] and r['windFromDegTrue'] is not None for r in reports):
        raise ValueError('Missing or possibly truncated history')
    bundle = dict(entry,reports=reports)
    target = DATA.parent/'app/week.js'
    temp = target.with_suffix('.tmp')
    temp.write_text('const stormWeek = '+json.dumps(bundle,separators=(',',':'))+';\n')
    temp.replace(target)
    print(len(reports),reports[0]['observedAt'],reports[-1]['observedAt'])


if __name__=='__main__':
    manifest = capture([('history-KSFO', URL)])
    result = json.loads(manifest.read_text())
    if result['http'] != 200 or result['error']:
        raise RuntimeError(f'Capture failed. See {manifest}')
    export()
