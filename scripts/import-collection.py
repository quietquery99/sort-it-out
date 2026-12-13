"""Build the area index and lazy boundary file from DSNY frequencies and DCP names.
Run python scripts/import-collection.py <export folder>. See DATASETS.md.
"""
import json
import re
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'src/data'
WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
BOROUGHS = {'BK': 'Brooklyn', 'BX': 'Bronx', 'MN': 'Manhattan', 'QN': 'Queens', 'SI': 'Staten Island'}


def days(field):
    return [WEEK.index(day.strip()) for day in field.split(',')] if field else []


def encode(ring):
    # Delta-encoded millionths of a degree, preserving holes and tiny street edges.
    result = []
    x = y = 0
    for lng, lat in ring:
        a, b = round(lng * 1e6), round(lat * 1e6)
        result.extend([a - x, b - y])
        x, y = a, b
    return result


def build(folder):
    names = json.loads((folder / 'dcp-areas.json').read_text(encoding='utf-8-sig'))
    labels = {row['cdta2020']: re.sub(r' \(CD \d+ Approximation\)$', '', row['cdtaname']) for row in names}
    data = json.loads((folder / 'dsny-frequencies.geojson').read_text(encoding='utf-8-sig'))
    if data.get('exceededTransferLimit'):
        raise ValueError('Download the complete citywide layer')
    districts, areas, polygons = {}, {}, {}
    for feature in data['features']:
        p = feature['properties']
        area, district = p['SCHEDULECODE'], p['DISTRICT']
        code = ('QN' if district.startswith('Q') else district[:2]) + district[-2:]
        if area in areas or not area.startswith(str(' MN BX BK QN SI'.split().index(code[:2]) + 1)):
            raise ValueError(f'Unexpected DSNY code {area}')
        districts[code] = dict(label=labels[code], borough=BOROUGHS[code[:2]], district=district)
        areas[area] = dict(code=code, trash=days(p['FREQ_REFUSE']), recycling=days(p['FREQ_RECYCLING']),
                           organics=days(p['FREQ_ORGANICS']), bulk=days(p['FREQ_BULK']))
        geometry = feature['geometry']
        coords = geometry['coordinates']
        if geometry['type'] == 'Polygon':
            coords = [coords]
        elif geometry['type'] != 'MultiPolygon':
            raise ValueError(geometry['type'])
        polygons[area] = [[encode(ring) for ring in polygon] for polygon in coords]
    if len(districts) != 59 or len(areas) < 59:
        raise ValueError('Incomplete citywide coverage')
    print(len(districts), 'districts,', len(areas), 'schedules')
    for stream in ['trash', 'recycling', 'organics', 'bulk']:
        print(stream, sum(bool(row[stream]) for row in areas.values()))
    for name, obj in [('collection', dict(districts=districts, areas=areas)), ('collection-boundaries', polygons)]:
        (OUT / (name + '.generated.json')).write_text(json.dumps(obj, separators=(',', ':'), sort_keys=True) + '\n', encoding='utf-8')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
