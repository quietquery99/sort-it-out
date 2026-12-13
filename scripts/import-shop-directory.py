"""Build the optional map directory from the five dated NYC exports, without linking item rules."""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BOROUGHS = ('Brooklyn', 'Bronx', 'Queens', 'Manhattan', 'Staten Island')
OSM_TYPES = {
    'bicycle': 'Bicycle shop', 'computer': 'Computer shop', 'computer_repair': 'Computer repair',
    'mobile_phone_repair': 'Phone repair', 'repair': 'Repair shop', 'shoe_repair': 'Shoe repair',
    'charity': 'Charity shop', 'second_hand': 'Secondhand shop',
}


def clean(value):
    return ' '.join((value or '').split())


def website(value):
    value = clean(value)
    return value if urlsplit(value).scheme in ('https', 'http') and urlsplit(value).hostname else None


def normalized(value):
    return re.sub(r'[^\w]', '', value.casefold())


def borough_lookup(folder):
    # NYC Department of City Planning, Borough Boundaries (water excluded).
    # https://data.cityofnewyork.us/resource/gthc-hcne.geojson
    data = json.loads((folder / 'NYC-borough-boundaries.geojson').read_text(encoding='utf-8'))
    polygons = []
    for feature in data['features']:
        for rings in feature['geometry']['coordinates']:
            xs, ys = zip(*rings[0])
            polygons.append((min(xs), max(xs), min(ys), max(ys), feature['properties']['boroname'], rings))

    def contains(x, y, ring):
        inside = False
        ax, ay = ring[-1]
        for bx, by in ring:
            if (ay > y) != (by > y) and x < ax + (bx - ax) * (y - ay) / (by - ay):
                inside = not inside
            ax, ay = bx, by
        return inside

    def find(x, y):
        for west, east, south, north, borough, rings in polygons:
            if west <= x <= east and south <= y <= north and contains(x, y, rings[0]):
                if not any(contains(x, y, hole) for hole in rings[1:]):
                    return borough
        return ''
    return find


def build(folder, date):
    def rows(dataset):
        with (folder / f'NYC-{dataset}-{date}.csv').open(encoding='utf-8-sig', newline='') as fh:
            yield from csv.DictReader(fh)

    shops, addresses, businesses = [], {}, {}
    borough_at = borough_lookup(folder)
    sources = set()

    def add(name, address, borough, postal, lat, lng, kind, label, source, business='', **info):
        name, address = clean(name), clean(address)
        lat, lng = round(float(lat), 6), round(float(lng), 6)
        if not name or not (40.47 < lat < 40.93 and -74.27 < lng < -73.68):
            raise ValueError(f'Check NYC location: {source}')
        if source in sources:
            raise ValueError(f'Duplicate record ID: {source}')
        sources.add(source)
        # A shared building or geocoded point by itself does not identify a branch.
        street = normalized(address.split(',')[0])
        branch = (street, postal or borough)
        key = (normalized(name), branch)
        shop = businesses.get((business, branch)) if business and street else None
        if not shop and street and (postal or borough):
            shop = addresses.get(key)
        if not shop:
            shop = dict(name=name, address=address, borough=borough, zip=postal, lat=lat, lng=lng,
                        types=[], labels=[], records=[])
            shops.append(shop)
        if business:
            businesses[business, branch] = shop
        addresses[key] = shop
        for field, value in info.items():
            if value and not shop.get(field):
                shop[field] = value
        if kind not in shop['types']:
            shop['types'].append(kind)
        if label not in shop['labels']:
            shop['labels'].append(label)
        shop['records'].append(source)

    for dataset, kind, label, status in [
        ('repair-licenses', 'repair', 'Electronics & appliances', 'Ready for Renewal'),
        ('secondhand-licenses', 'resale', 'Secondhand dealer', 'Active'),
    ]:
        for row in rows(dataset):
            if row['license_status'] != status or row['address_borough'] not in BOROUGHS:
                raise ValueError(f'Recheck license information: {row["license_nbr"]}')
            postal, borough = row['address_zip'], row['address_borough']
            add(row['dba_trade_name'] or row['business_name'],
                row['address_building'] + ' ' + row['address_street_name'], borough, postal,
                row['latitude'], row['longitude'], kind, label, 'dcwp-' + kind + ':' + row['license_nbr'],
                row['business_unique_id'])

    for row in rows('thrift-directory'):
        address = row['address']
        borough = row['borough'] or borough_at(float(row['longitude']), float(row['latitude']))
        postal = re.search(r'\b\d{5}\b', address)
        add(row['site'], address, borough, postal[0] if postal else '', row['latitude'], row['longitude'],
            'thrift', 'Thrift & consignment', 'dsny:' + row['objectid'],
            hours=clean(row['hours']), website=website(row['website']),
            accepts=clean(row['categoriesaccepted']), available=clean(row['categoriesavailable']))

    for kind in ('repair', 'thrift'):
        data = json.loads((folder / f'NYC-OSM-{kind}-{date}.geojson').read_text(encoding='utf-8'))
        for feature in data['features']:
            props = feature['properties']
            lng, lat = feature['geometry']['coordinates']
            postal = props.get('addr:postcode', '')
            borough = borough_at(lng, lat)
            address = clean(props.get('addr:housenumber')) + ' ' + clean(props.get('addr:street'))
            add(props['name'], address, borough, postal, lat, lng, kind, OSM_TYPES[props['shop']],
                'osm:' + feature['id'], website=website(props.get('website') or props.get('contact:website')),
                phone=clean(props.get('phone') or props.get('contact:phone')), hours=clean(props.get('opening_hours')))

    counts = Counter(kind for shop in shops for kind in shop['types'])
    print(f'{len(sources)} records -> {len(shops)} listings. {dict(counts)}. '
          f'{sum(not s["borough"] for s in shops)} without borough.')
    return dict(date=date, shops=sorted(shops, key=lambda s: s['name'].casefold()),
                attribution='© OpenStreetMap contributors', license='https://www.openstreetmap.org/copyright')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--date', default='2026-12-12')
    args = parser.parse_args()
    directory = build(args.folder, args.date)
    target = ROOT / 'src/data/shop-directory.generated.json'
    target.write_text(json.dumps(directory, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
