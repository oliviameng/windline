"""Restricted GRIB2 reader for NOMADS simple-packed HRRR analysis subsets."""
from datetime import datetime, timezone
import math
import struct


def require(ok):
    if not ok:
        raise ValueError('unsupported or corrupt GRIB2 analysis')


def uint(data):
    return int.from_bytes(data, 'big')


def signed(data):
    return -(uint(data) & 32767) if data[0] & 128 else uint(data)


def unpack(template, data, count):
    require(len(template) == 21 and uint(template[5:9]) == count and template[9:11] == bytes(2))
    ref = struct.unpack('>f', template[11:15])[0]
    binary = signed(template[15:17])
    decimal = signed(template[17:19])
    width = template[19]
    require(0 < width <= 32 and len(data) == (count*width+7)//8)
    packed = uint(data)
    mask = (1 << width) - 1
    values = []
    for i in range(count):
        code = (packed >> (len(data)*8 - (i+1)*width)) & mask
        value = (ref + code * 2.0**binary) * 10.0**(-decimal)
        require(math.isfinite(value))
        values.append(value)
    return values


def decode(blob):
    fields = {}
    grid = issued = None
    while blob:
        length = uint(blob[8:16])
        require(blob[:4] == b'GRIB' and blob[6:8] == b'\x00\x02' and 20 < length <= len(blob))
        require(blob[length-4:length] == b'7777')
        pos = 16
        sections = {}
        for section in (1, 3, 4, 5, 6, 7):
            size = uint(blob[pos:pos+4])
            require(5 <= size <= length-4-pos and blob[pos+4] == section)
            sections[section] = blob[pos:pos+size]
            pos += size
        require(pos == length-4 and sections[6][5:] == b'\xff')
        header, g, p = (sections[i] for i in (1, 3, 4))
        stamp = datetime(uint(header[12:14]), *header[14:19], tzinfo=timezone.utc)
        require(issued is None or (issued == stamp and grid == g))
        issued, grid = stamp, g
        require(uint(g[12:14]) == 30 and g[64] == 64)
        nx, ny = uint(g[30:34]), uint(g[34:38])
        require(0 < nx*ny == uint(g[6:10]) <= 20000)
        require(uint(g[55:59]) == uint(g[59:63]) == 3000000)
        require(p[7:10] == b'\x00\x00\x02' and p[10] in (2, 3) and p[13] == 83)
        require(p[17] == 1 and uint(p[18:22]) == 0 and p[22] == 103 and uint(p[23:28]) == 10)
        key = 'u' if p[10] == 2 else 'v'
        require(key not in fields)
        fields[key] = unpack(sections[5], sections[7][5:], nx*ny)
        blob = blob[length:]
    require(set(fields) == {'u', 'v'})
    return dict(provenanceType='modeled', issuedAt=issued.isoformat(), validAt=issued.isoformat(),
                leadHours=0, heightM=10, units='m/s', nx=nx, ny=ny, spacingM=3000,
                projection='Lambert conformal', gridRelative=bool(grid[46] & 8),
                firstLat=uint(grid[38:42])/1e6, firstLon=uint(grid[42:46])/1e6-360,
                **fields)
