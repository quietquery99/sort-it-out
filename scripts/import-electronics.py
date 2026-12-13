"""Build a branch-level NYC electronics directory from the DSNY wshr-5vic JSON export.

Usage: python scripts/import-electronics.py <folder with nyc-ewaste-wshr-5vic.json
and NYC-borough-boundaries.geojson>. No device-level claims are inferred.
"""
import json
from pathlib import Path
import runpy
import sys

ROOT = Path(__file__).resolve().parents[1]
borough_lookup = runpy.run_path(str(ROOT / 'scripts/import-shop-directory.py'))['borough_lookup']


def build(folder):
    rows = json.loads((folder / 'nyc-ewaste-wshr-5vic.json').read_text(encoding='utf-8-sig'))
    borough_at = borough_lookup(folder)
    branches = {}
    special, invalid = [], []
    for row in rows:
        name = row['dropoff_sitename'].strip()
        address = row['address'].strip()
        borough = row['borough']
        if name == 'DSNY Special Waste Drop-Off Site':
            special.append(row['objectid'])
            continue
        lng, lat = float(row['longitude']), float(row['latitude'])
        if not name or not address or borough_at(lng, lat) != borough:
            invalid.append(row['objectid'])
            continue
        key = (borough, name.casefold(), address.casefold())
        site = branches.setdefault(key, dict(name=name, address=address, borough=borough,
            zip=row['zipcode'], lat=lat, lng=lng, records=[]))
        site['records'].append(row['objectid'])
    print(f'{len(rows)} rows, {len(special)} existing DSNY sites, {len(branches)} other locations, '
          f'{sum(len(site["records"]) - 1 for site in branches.values())} repeated rows, rejected: {invalid}')
    return [branches[key] for key in sorted(branches)]


if __name__ == '__main__':
    output = ROOT / 'src/data/electronics-directory.generated.json'
    data = build(Path(sys.argv[1]))
    output.write_text('[\n' + ',\n'.join(json.dumps(site, ensure_ascii=False) for site in data) + '\n]\n', encoding='utf-8')
