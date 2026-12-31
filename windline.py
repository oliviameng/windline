"""Deterministically index captures and replay measurements."""
import argparse
from dataclasses import asdict
from datetime import datetime, timedelta, timezone
import gzip
import hashlib
import json
import sqlite3
import tempfile
from pathlib import Path
import xml.etree.ElementTree as ET

from capture import DATA, AIRPORTS, iso, now
from observations import parse
from model import decode

VERSION = 'm0.1'


def age(at, stamp):
    return round((at - datetime.fromisoformat(stamp)).total_seconds()/60, 2)


def freshness(at, stamp, limit):
    if stamp is None:
        return 'missing'
    minutes = age(at, stamp)
    if minutes < 0:
        return 'future'
    return 'stale' if minutes > limit else 'fresh'


def inspect(entry, body, db):
    name = entry['source']
    at = datetime.fromisoformat(entry['fetchedAt'])
    if entry['error'] or entry['http'] != 200:
        raise ValueError(entry['error'] or str(entry['http']))
    if hashlib.sha256(body).hexdigest() != entry['rawRef']:
        raise ValueError('checksum mismatch')
    if name == 'hrrr':
        model = decode(body)
        issued = datetime.fromisoformat(model['issuedAt'])
        if issued.strftime('hrrr.t%Hz.') not in entry['sourceUrl'] or issued.strftime('%Y%m%d') not in entry['sourceUrl']:
            raise ValueError('model run mismatch')
        return {**model, 'u':model['u'][0], 'v':model['v'][0], 'points':len(model['u'])}
    if name == 'faa':
        root = ET.fromstring(body)
        stamp = datetime.strptime(root.findtext('Update_Time'), '%a %b %d %H:%M:%S %Y GMT')
        events = [{x.tag:x.text for x in e} for e in root.findall('.//Ground_Delay') if e.findtext('ARPT')=='SFO']
        return dict(updatedAt=iso(stamp.replace(tzinfo=timezone.utc)), SFOgroundDelay=events)
    if name == 'metadata':
        if b'37.750N 122.838W' not in body or b'Anemometer height:</b> 4.1 m' not in body:
            raise ValueError('check buoy metadata')
        return dict(heightM=4.1)
    rows = list(parse(name, body))
    if not rows:
        raise ValueError('empty response')
    stations = {r.stationId for r in rows}
    expected = set(AIRPORTS) if name=='metar' else {dict(nws='KSFO',buoy='46026').get(name,name.removeprefix('history-'))}
    if stations - expected:
        raise ValueError('station mismatch')
    before = db.total_changes
    for r in rows:
        if datetime.fromisoformat(r.observedAt) > at:
            raise ValueError('future observation')
        record = dict(asdict(r), fetchedAt=entry['fetchedAt'], rawRef=entry['rawRef'],
                      sourceUrl=entry['sourceUrl'], parserVersion=VERSION)
        db.execute('INSERT OR IGNORE INTO obs VALUES(?,?,?,?)',
                   (r.provider,r.stationId,r.observedAt,json.dumps(record)))
    summary = {}
    for station in sorted(expected):
        subset = [r for r in rows if r.stationId == station]
        latest = max((r.observedAt for r in subset),default=None)
        wind = max((r.observedAt for r in subset if r.windSpeedMps is not None),default=None)
        summary[station] = dict(latest=latest, latestWind=wind, lagMin=age(at,latest) if latest else None,
                                windLagMin=age(at,wind) if wind else None)
    return dict(count=len(rows), added=db.total_changes-before, stations=summary,
                missingSpeed=sum(r.windSpeedMps is None for r in rows),
                missingGust=sum(r.gustMps is None for r in rows),
                missingDirection=sum(r.windFromDegTrue is None for r in rows),
                oldest=min(r.observedAt for r in rows))


def index(db, entries, at):
    db.execute('CREATE TABLE IF NOT EXISTS obs(provider,station,t,record,PRIMARY KEY(provider,station,t))')
    reports = []
    checked = iso(at)
    last = {}
    for entry in entries:
        name = entry['source']
        status = dict(entry, parserVersion=VERSION, checkedAt=checked)
        try:
            with db:
                body = (DATA/'raw'/entry['rawRef']).read_bytes()
                status.update(inspect(entry,body,db))
            last[name] = entry['fetchedAt']
        except (OSError, ValueError, KeyError, IndexError, TypeError, ET.ParseError, OverflowError) as error:
            status['error'] = str(error) or type(error).__name__
        status['lastSuccess'] = last.get(name)
        if name in ('metar','buoy','nws','hrrr'):
            interval = 60 if name == 'hrrr' else 5
            status['nextCheck'] = iso(datetime.fromisoformat(entry['fetchedAt'])+timedelta(minutes=interval))
            for s in status.get('stations',{}).values():
                s['windState'] = freshness(at,s['latestWind'],30 if name=='buoy' else 90)
            if 'issuedAt' in status:
                status['cycleState'] = freshness(at,status['issuedAt'],120)
        reports.append(status)
    return reports


def entries():
    for path in sorted((DATA/'runs').glob('*.jsonl')):
        for line in path.read_text().splitlines():
            yield dict(json.loads(line), run=path.stem)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('mode',choices=['index','replay','storm'])
    cli.add_argument('--end',default='2026-12-30T02:30:00Z')
    args = cli.parse_args()
    if args.mode == 'storm':
        with gzip.open(DATA/'storm.jsonl.gz', 'rt') as archive:
            for line in archive:
                print(line, end='')
        raise SystemExit
    cache = DATA/'observations.sqlite'
    if args.mode == 'index':
        with tempfile.TemporaryDirectory(dir=DATA) as folder:
            staging = Path(folder)/'index.sqlite'
            db = sqlite3.connect(staging)
            checks = index(db,entries(),now())
            db.close()
            if checks and any('count' in r for r in checks):
                staging.replace(cache)
        for result in checks:
            print(json.dumps(result))
        raise SystemExit(int(not checks or any(r['error'] for r in checks)))
    db = sqlite3.connect(cache.as_uri()+'?mode=ro', uri=True)
    end = datetime.fromisoformat(args.end)
    if end.tzinfo is None:
        cli.error('include a UTC offset')
    bounds = (iso(end-timedelta(hours=72)),iso(end))
    for row, in db.execute('SELECT record FROM obs WHERE t>=? AND t<? ORDER BY t,provider,station',bounds):
        print(json.dumps(dict(json.loads(row), mode='REPLAY')))
