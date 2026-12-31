"""Immutable HTTP captures. Run sequentially to limit provider traffic."""
import hashlib
import json
import subprocess
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path

DATA = Path(__file__).resolve().parent / 'data'
AIRPORTS = 'KSFO KOAK KSJC KSQL KHWD KHAF'.split()
TERMS = 'https://www.weather.gov/disclaimer/'
STORM = '2026-12-27T08:00:00Z'


def now():
    return datetime.now(timezone.utc)


def iso(t):
    return t.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z')


def sources(backfill):
    ids = ','.join(AIRPORTS)
    yield 'metar', f'https://aviationweather.gov/api/data/metar?ids={ids}&format=json&hours=2'
    yield 'buoy', 'https://www.ndbc.noaa.gov/data/realtime2/46026.txt'
    yield 'nws', 'https://api.weather.gov/stations/KSFO/observations/latest'
    if backfill:
        for station in AIRPORTS:
            yield station, f'https://api.weather.gov/stations/{station}/observations?start={STORM}&limit=500'
            time.sleep(1)
        yield 'faa', 'https://nasstatus.faa.gov/api/airport-status-information'
        yield 'metadata', 'https://www.ndbc.noaa.gov/station_page.php?station=46026'
        cycle = now() - timedelta(hours=2)
        yield 'hrrr', (f'https://nomads.ncep.noaa.gov/cgi-bin/filter_hrrr_2d.pl?file=hrrr.t{cycle:%H}z.wrfsfcf00.grib2'
                       '&lev_10_m_above_ground=on&var_UGRD=on&var_VGRD=on&subregion=&leftlon=-123.2'
                       f'&rightlon=-121.5&toplat=38.6&bottomlat=37&dir=%2Fhrrr.{cycle:%Y%m%d}%2Fconus')


def fetch(name, url):
    start = time.monotonic()
    result = subprocess.run(['curl', '-sS', '--max-time', '25', '--max-filesize', '15000000',
                             '-A', 'Windline/0.1 (independent weather research)', '-w', '%{http_code}', url],
                            capture_output=True)
    body = result.stdout[:-3]
    digest = hashlib.sha256(body).hexdigest()
    path = DATA / 'raw' / digest
    path.parent.mkdir(exist_ok=True, parents=True)
    if not path.exists():
        with path.open('xb') as f:
            f.write(body)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError('corrupt archive')
    entry = dict(source=name, sourceUrl=url, fetchedAt=iso(now()), rawRef=digest,
                 http=int(result.stdout[-3:] or 0), elapsedMs=round((time.monotonic()-start)*1000),
                 error=result.stderr.decode(), terms='https://www.faa.gov/web_policies' if name=='faa' else TERMS)
    print(name, entry['http'], len(body), body[:80], entry['error'], flush=True)
    return entry


def capture(items):
    directory = DATA / 'runs'
    directory.mkdir(exist_ok=True, parents=True)
    path = directory / (now().strftime('%Y%m%dT%H%M%S%fZ')+'.jsonl')
    with path.open('x') as output:
        for name, url in items:
            print(json.dumps(fetch(name, url)), file=output, flush=True)
    return path


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--storm', action='store_true')
    capture(sources(parser.parse_args().storm))
