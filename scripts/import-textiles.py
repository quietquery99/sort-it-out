"""Import DSNY's published Clothing and Textile Drop-Off KML, grouped by branch.
Usage: python scripts/import-textiles.py <folder with dsny-textiles-official.kml
and NYC-borough-boundaries.geojson>. Retain the intake wording alongside filters.
"""
from pathlib import Path
import hashlib
import json
import re
import runpy
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
borough_lookup = runpy.run_path(str(ROOT / 'scripts/import-shop-directory.py'))['borough_lookup']
SOURCE = 'https://www.google.com/maps/d/kml?mid=1QL5NnDLbfhRyRc6HiElOe6471fyjaETr&forcekml=1'
LAYERS = {
    'Publicly Accessible Textile Collection Bins': 'Collection bin',
    'Non-Profit Organizational': 'Nonprofit',
    'Retail Stores Takeback Programs': 'Retail take-back',
    'For Profit Thrift and Consignment': 'Thrift & consignment',
    "Textile Recycling at Farmers' Markets": 'Market collection',
}
# Only classify explicit materials. Brand-specific take-back and other
# free-text restrictions stay visible as contacts with their own conditions.
TAGS = {'clothing': ['Clothing'], 'shoes': ['Shoes'], 'coats': ['Coat'], 'towels': ['Towel'],
        'bedding': ['Bedding'], 'linens': ['Linens'], 'bedding and linens': ['Bedding', 'Linens'],
        'beddings and linens': ['Bedding', 'Linens'], 'rugs': ['Rug'], 'fabric': ['Fabric'],
        'curtains': ['Curtains'], 'accessories': ['Accessories']}


def clean(value):
    return ' '.join((value or '').split())


def build(folder):
    borough_at = borough_lookup(folder)
    doc = ET.parse(folder / 'dsny-textiles-official.kml')
    branches, rejected = {}, []
    total = 0
    for layer in doc.findall('.//{*}Folder'):
        kind = LAYERS[clean(layer.findtext('{*}name'))]
        for point in layer.findall('{*}Placemark'):
            total += 1
            name = clean(point.findtext('{*}name'))
            data = {tag.get('name'): clean(tag.findtext('{*}value')) for tag in point.findall('.//{*}Data')}
            address = data.get('Address') or data.get('Site Address')
            coords = point.findtext('{*}Point/{*}coordinates')
            if not name or not address or not coords:
                rejected.append([name, address])
                continue
            lng, lat = map(float, coords.split(',')[:2])
            borough = borough_at(lng, lat)
            if not borough or (data.get('Borough') and data['Borough'].casefold() != borough.casefold()):
                rejected.append([name, address, data['Borough'], borough])
                continue
            key = '|'.join((borough, name.casefold(), address.casefold()))
            row = branches.setdefault(key, dict(id='textile:' + hashlib.sha256(key.encode()).hexdigest()[:16],
                name=name, address=address, borough=borough, zip=data.get('Zip Code', '').removesuffix('.0'), lat=lat, lng=lng,
                phone=data.get('Contact Phone') or data.get('Phone'), services=[]))
            accepts = data.get('Items Accepted', '')
            tags = [tag for part in accepts.lower().split(',') for tag in TAGS.get(part.strip(), [])]
            if accepts.startswith('They accept any kind of clothing, fabrics, household linens, footwear'):
                tags.extend(['Clothing', 'Fabric', 'Linens', 'Shoes', 'Accessories'])
            website = data.get('Website', '')
            service = dict(kind=kind, accepts=accepts, materials=sorted(set(tags)), note=data.get('Notes'))
            if re.fullmatch(r'https?://[^\s]+', website):
                service['website'] = website
            if service not in row['services']:
                row['services'].append(service)
    print(f'{total} rows, {len(branches)} branches, {sum(len(x["services"]) for x in branches.values())} services')
    print('Excluded:', rejected)
    return [branches[key] for key in sorted(branches)]


if __name__ == '__main__':
    data = build(Path(sys.argv[1]))
    (ROOT / 'src/data/textiles-directory.generated.json').write_text(
        '[\n' + ',\n'.join(json.dumps(site, ensure_ascii=False) for site in data) + '\n]\n', encoding='utf-8')
