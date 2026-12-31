import json
from pathlib import Path
import unittest

from day import peak


class BayDay(unittest.TestCase):
    def test_peak_utc_rollover(self):
        result = peak('RMK PK WND 18052/0145', 1076)
        self.assertEqual(result['t'], 1065)
        self.assertEqual(result['direction'], 180)
        self.assertEqual(round(result['speed']/.44704), 60)
        self.assertEqual(peak('RMK PK WND 18052/45', 1076),result)
        self.assertIsNone(peak('RMK PK WND 22028/0759', 5))
        self.assertIsNone(peak('RMK AO2', 56))

    def test_archived_day(self):
        content = (Path(__file__).resolve().parents[1]/'app/day.js').read_text()
        sites = {site['meta']['id']:site for site in json.loads(content.split(' = ',1)[1].rstrip(';\n'))}
        sf,alameda,sfo = [sites[key] for key in ('9414290','9414750','KSFO')]
        pier = sites['9414311']
        self.assertEqual([r['t'] for r in pier['rows']],list(range(0,1440,6)))
        reading = next(r for r in pier['rows'] if r['t']==1074)
        self.assertEqual((round(reading['s']/.44704),reading['d']),(23,140))
        for site,gust in [(sf,40),(alameda,38)]:
            self.assertEqual([r['t'] for r in site['rows']],list(range(0,1440,6)))
            top = max(site['rows'],key=lambda r:r['g'])
            self.assertEqual((top['t'],round(top['g']/.44704)),(1056,gust))
        top = max(sfo['rows'],key=lambda r:r['s'])
        self.assertEqual((top['t'],round(top['s']/.44704),round(top['g']/.44704)),(1076,35,55))
        self.assertEqual(top['pk'],peak(top['raw'],top['t']))
        self.assertTrue(any(r['g'] is None for r in sfo['rows']))
