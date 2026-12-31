"""Source-specific adapters for measured winds only."""
from dataclasses import dataclass
from datetime import datetime, timezone
import json
import math
from capture import AIRPORTS, iso

KNOT = 1852 / 3600


@dataclass(frozen=True)
class Observation:
    provider: str
    stationId: str
    lat: float
    lon: float
    elevationM: float | None
    anemometerHeightM: float | None
    observedAt: str
    windSpeedMps: float | None
    windFromDegTrue: float | None
    gustMps: float | None
    visibilityM: float | None
    qualityFlags: dict
    native: dict
    provenanceType: str = 'observed'

    def __post_init__(self):
        if not (35 < self.lat < 40 and -125 < self.lon < -120):
            raise ValueError('outside study area')
        if self.stationId not in AIRPORTS + ['46026']:
            raise ValueError('unexpected station')
        if self.windFromDegTrue is not None and not 0 <= self.windFromDegTrue <= 360:
            raise ValueError('invalid direction')
        for n in (self.windSpeedMps, self.gustMps, self.visibilityM):
            if n is not None and (not math.isfinite(n) or n < 0):
                raise ValueError('invalid magnitude')


def vector(speed, direction):
    if speed == 0:
        return (0., 0.)
    if speed is None or direction is None:
        return (None, None)
    angle = math.radians(direction % 360)
    return (-speed*math.sin(angle), -speed*math.cos(angle))


def scaled(value, factor):
    return None if value is None else float(value)*factor


def metar(r):
    direction = r.get('wdir')
    visibility = r.get('visib')
    flags = dict(qcField=r.get('qcField'), variable=direction == 'VRB')
    if isinstance(visibility, str) and visibility.endswith('+'):
        flags['visibilityLowerBoundSM'] = float(visibility[:-1])
        visibility = None
    native = {k:r.get(k) for k in ('rawOb','wspd','wgst','wdir','visib','receiptTime')}
    native.update(windUnit='kt', visibilityUnit='SM')
    return Observation('AWC', r['icaoId'], r['lat'], r['lon'], r.get('elev'), None,
                       iso(datetime.fromtimestamp(r['obsTime'], timezone.utc)),
                       scaled(r.get('wspd'), KNOT), None if direction == 'VRB' else direction,
                       scaled(r.get('wgst'), KNOT), scaled(visibility, 1609.344), flags, native)


def nws(feature):
    p = feature['properties']
    lon, lat = feature['geometry']['coordinates']
    native = {k:p[k] for k in ['windSpeed','windGust','windDirection','visibility','elevation']}
    flags = {k:v.get('qualityControl') for k,v in native.items()}
    def value(key, units):
        field = native[key]
        factor = units[field['unitCode'].removeprefix('wmoUnit:')]
        return scaled(field['value'], factor)
    wind = {'km_h-1':1/3.6, 'm_s-1':1, 'kt':KNOT}
    t = datetime.fromisoformat(p['timestamp'])
    if t.tzinfo is None:
        raise ValueError('missing UTC offset')
    return Observation('NWS', p['stationId'], lat, lon, value('elevation', {'m':1}), None,
                       iso(t), value('windSpeed', wind), value('windDirection', {'degree_(angle)':1}),
                       value('windGust', wind), value('visibility', {'m':1}), flags, native)


def buoy(body):
    lines = body.decode().splitlines()
    if (lines[0].split()[5:8] != ['WDIR','WSPD','GST'] or
            lines[1].split()[5:8] != ['degT','m/s','m/s']):
        raise ValueError('NDBC format changed')
    for line in lines[2:]:
        fields = line.split()
        t = datetime(*map(int, fields[:5]), tzinfo=timezone.utc)
        direction, speed, gust = [None if v == 'MM' else float(v) for v in fields[5:8]]
        yield Observation('NDBC', '46026', 37.75, -122.838, None, 4.1, iso(t), speed,
                          direction, gust, None, {'qc':None}, dict(row=line, units=lines[1]))


def parse(name, body):
    if name == 'buoy':
        yield from buoy(body)
    elif name == 'metar' or name.startswith('history-'):
        yield from map(metar, json.loads(body))
    elif name == 'nws':
        yield nws(json.loads(body))
    elif name in AIRPORTS:
        yield from map(nws, json.loads(body)['features'])
    else:
        raise ValueError('unknown feed')
