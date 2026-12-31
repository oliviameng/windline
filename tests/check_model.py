"""Optional independent verification with ECMWF ecCodes."""
import sys
from pathlib import Path
import eccodes as ec
from model import decode

path = Path(sys.argv[1])
model = decode(path.read_bytes())
with path.open('rb') as stream:
    for name in ('u', 'v'):
        handle = ec.codes_grib_new_from_file(stream)
        keys = ['shortName', 'dataDate', 'dataTime', 'step', 'units', 'uvRelativeToGrid', 'Nx', 'Ny']
        print([ec.codes_get(handle, k) for k in keys])
        values = ec.codes_get_values(handle)
        errors = [abs(x-y) for x,y in zip(values,model[name],strict=True)]
        print(len(errors), max(errors))
        assert max(errors) < 1e-6
        ec.codes_release(handle)
