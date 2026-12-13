"""Link goods offered (never accepted) in the donateNYC export to untagged project branches."""
import csv
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

DATA = Path(__file__).resolve().parents[1] / 'src/data'


def name_key(value):
    return re.sub('[^a-z0-9]', '', value.split('(')[0].lower())


def address_key(value):
    street = re.sub(r'^(\d+), ', r'\1 ', value.lower()).split(',')[0]
    return name_key(street.replace('street', 'st').replace('avenue', 'ave').replace('road', 'rd'))


def domain(value):
    return urlparse(value if '://' in value else 'https://' + value).netloc.lower().removeprefix('www.')


def build(path):
    with open(path, encoding='utf-8-sig') as file:
        rows = list(csv.DictReader(file))
    existing = {tuple(row['sheetBranch']) for row in json.loads((DATA/'donatenyc.generated.json').read_text(encoding='utf8'))
                if 'sheetBranch' in row}
    output = []
    for site in json.loads((DATA/'sites.generated.json').read_text(encoding='utf8')):
        pair = (site['name'], site['address'])
        if pair in existing or site['source'] != 'Donation sites sheet' or site['accepts'] != 'Check with site':
            continue
        name, street = pair
        matches = set()
        for row in rows:
            if not row['CategoriesAvailable'] or row['CategoriesAccepted']:
                continue
            if address_key(street) != address_key(row['SiteAddress']):
                continue
            # The city lists some branches under a neighborhood instead of a store name.
            same_name = name_key(name) == name_key(row['SiteName'].replace('Stella Dellas', 'Stella Dallas'))
            same_domain = domain(site['website']) and domain(site['website']) == domain(row['Website'])
            if not (same_name or same_domain):
                continue
            # The sheet geocoder returned 271 Norman for 37 Norman. The two exact-address
            # donateNYC listings have matching coordinates at number 37.
            norman = name in ('Norman', 'Dobbin St. Co-op') and street.startswith('37 Norman Avenue,')
            if not norman and (abs(site['lat'] - float(row['Latitude'])) > .003 or abs(site['lng'] - float(row['Longitude'])) > .003):
                continue
            matches.add((row['SiteName'], row['SiteAddress'], row['CategoriesAvailable'], row['MoreInfo'],
                         (float(row['Latitude']), float(row['Longitude'])) if norman else None))
        if len(matches) == 1:
            source, address, goods, note, point = matches.pop()
            output.append(dict(branch=pair, source=source, address=address, goods=goods.split(', '), note=note, **({'point': point} if point else {})))
        elif matches:
            print('Review separately:', name, street)
    if not output:
        raise ValueError('No matches. Check source columns and address fields.')
    (DATA/'available-goods.generated.json').write_text(json.dumps(output, ensure_ascii=False, indent=2)+'\n',encoding='utf8')
    print(len(output), 'branches with available goods only')


if __name__ == '__main__':
    build(sys.argv[1])
