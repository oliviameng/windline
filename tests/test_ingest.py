import hashlib
import json
import os
from pathlib import Path
import sqlite3
import unittest
from unittest.mock import patch
from datetime import datetime, timedelta
import tempfile

from capture import fetch, sources
from observations import parse, nws, vector
from windline import index, freshness
from model import decode

F = Path(__file__).parent/'fixtures'


class Ingestion(unittest.TestCase):
    def test_captured(self):
        records = list(parse('metar',(F/'metar').read_bytes()))
        self.assertEqual(len(records),23)
        sfo = next(r for r in records if r.stationId=='KSFO')
        self.assertAlmostEqual(sfo.windSpeedMps,15.43333333)
        self.assertEqual(sfo.observedAt,'2026-12-30T01:56:00Z')
        self.assertEqual(sfo.visibilityM,6437.376)
        self.assertIsNone(records[6].windSpeedMps)
        self.assertEqual(next(parse('buoy',(F/'buoy').read_bytes())).gustMps,9)
        self.assertIsNone(nws(json.loads((F/'nws').read_bytes())).windSpeedMps)

    def test_synthetic_units_and_variable(self):
        feature = json.loads((F/'nws').read_bytes())
        speed = feature['properties']['windSpeed']
        speed.update(value=36)
        self.assertEqual(nws(feature).windSpeedMps,10)
        speed.update(unitCode='wmoUnit:m_s-1')
        self.assertEqual(nws(feature).windSpeedMps,36)
        speed.update(unitCode='unexpected')
        with self.assertRaises(KeyError):
            nws(feature)
        row = json.loads((F/'metar').read_bytes())[0]
        row.update(wdir='VRB',wgst=None)
        r = next(parse('metar', json.dumps([row])))
        self.assertIsNone(r.windFromDegTrue)
        self.assertIsNone(r.gustMps)

    def test_frozen_replay(self):
        import gzip
        body = gzip.decompress((F.parents[1]/'data/storm.jsonl.gz').read_bytes())
        self.assertEqual(hashlib.sha256(body).hexdigest(),
                         'f6589de07902ab2d1f0912f97e693ac4365383325d6543b71250eb3427c68ccd')
        rows = [json.loads(line) for line in body.splitlines()]
        self.assertTrue(all(r['mode']=='REPLAY' for r in rows))
        self.assertEqual(len({(r['stationId'],r['observedAt']) for r in rows}),1181)

    def test_projection(self):
        self.assertEqual(vector(0,None),(0,0))
        self.assertEqual(vector(2,None),(None,None))
        self.assertEqual(vector(10,360),vector(10,0))
        self.assertAlmostEqual(vector(8,90)[0],-8)
        self.assertAlmostEqual(vector(8,180)[1],8)

    def test_model(self):
        body = (F/'hrrr').read_bytes()
        m = decode(body)
        self.assertEqual(len(m['v']),4410)
        self.assertTrue(m['gridRelative'])
        self.assertAlmostEqual(m['u'][0],5.48990059)
        self.assertAlmostEqual(m['v'][0],16.15736008)
        with self.assertRaises(ValueError):
            decode(body[:-1])

    def test_synthetic_failure_after_success(self):
        stamp = '2026-12-30T02:45:22Z'
        at = datetime.fromisoformat(stamp)
        body = (F/'metar').read_bytes()
        digest = hashlib.sha256(body).hexdigest()
        e = dict(source='metar',rawRef=digest,http=200,error='',fetchedAt=stamp,sourceUrl='test')
        with tempfile.TemporaryDirectory() as directory, patch('windline.DATA',Path(directory)):
            raw = Path(directory)/'raw'
            raw.mkdir()
            (raw/digest).write_bytes(body)
            reports = index(sqlite3.connect(':memory:'),[e,e,dict(e,http=503)],at+timedelta(hours=2))
        self.assertEqual(reports[1]['added'],0)
        self.assertEqual(reports[2]['lastSuccess'],stamp)
        self.assertEqual(reports[2]['error'],'503')
        self.assertEqual(reports[1]['stations']['KSFO']['windState'],'stale')
        self.assertEqual(freshness(at,None,30),'missing')

    @unittest.skipUnless(os.getenv('WINDLINE_NETWORK')=='1','opt-in')
    def test_network(self):
        with tempfile.TemporaryDirectory() as path, patch('capture.DATA',Path(path)), patch('windline.DATA',Path(path)):
            entries = [fetch(k,url) for k,url in sources(False)]
            results = index(sqlite3.connect(':memory:'),entries,datetime.now().astimezone())
            for result in results:
                self.assertFalse(result['error'])
                self.assertGreater(result['count'],0)
