"""Import downloaded LES Ecology Center calendar JSON pages; see DATASETS.md."""
from collections import Counter
from html import unescape
import json
from pathlib import Path
import runpy
import sys

ROOT = Path(__file__).resolve().parents[1]
NEIGHBORHOODS = {
    'Mathews-Palmer Park': 'Hell’s Kitchen', 'Grand and Clinton': 'Lower East Side',
    'East Broadway': 'Lower East Side', 'Tompkins Square Greenmarket': 'East Village',
    'Union Square': 'Union Square',
}
ADDRESSES = {
    'Grand and Clinton': 'Grand St & Clinton St',
    'East Broadway': 'Straus Square, East Broadway & Rutgers St',
    'Union Square': 'Union Square Greenmarket, east side',
}


def convert(e, locate):
    title = unescape(e['title']).strip()
    categories = {c['slug'] for c in e['categories']}
    date = e['start_date'][:10]
    if e['status'] != 'publish' or e['timezone'] != 'America/New_York' or date != e['end_date'][:10]:
        raise ValueError(e['url'])
    if 'compost' in categories:
        kind, name, nta = 'compost', 'Food scrap drop-off at ' + title, NEIGHBORHOODS[title]
    elif 'community-recycling-events' in categories:
        nta = title.split(',')[0].split(' (')[0]
        kind, name = 'ecycle', 'Electronics recycling in ' + nta
    elif 'public-program' in categories or 'mastercomposter' in categories or 'Virtual Panel' in title:
        kind, name, nta = 'workshop', title, 'East Village' if e['venue'] else ''
    else:
        return None
    if not e['url'].startswith('https://www.lesecologycenter.org/calendar/'):
        raise ValueError(e['url'])
    row = dict(layer=kind, name=name, start=e['start_date'][11:16], end=e['end_date'][11:16],
               website=e['url'].replace('/' + date + '/', '/{date}/'))
    if e['venue']:
        v = e['venue']
        lat, lng = float(v['geo_lat']), float(v['geo_lng'])
        borough = locate(lng, lat)
        if not borough:
            raise ValueError(title)
        address = (ADDRESSES.get(title) if kind == 'compost' else None) or v.get('address') or v['venue']
        row.update(nta=nta, address=unescape(address), borough=borough, lat=lat, lng=lng)
    elif 'virtual' in (title + e['description']).lower():
        row.update(online=True)
    else:
        raise ValueError(title)
    return row


def main(folder):
    locate = runpy.run_path(str(ROOT / 'scripts/import-shop-directory.py'))['borough_lookup'](folder)
    groups, seen = {}, set()
    counts = Counter()
    pages = sorted(folder.glob('les-2027*.json'))
    for path in pages:
        page = json.loads(path.read_text(encoding='utf8'))
        if len(pages) != page['total_pages']:
            raise ValueError('Incomplete LES calendar export')
        for event in page['events']:
            if event['id'] in seen:
                raise ValueError('Duplicate event ID')
            seen.add(event['id'])
            row = convert(event, locate)
            if row:
                groups.setdefault(json.dumps(row), []).append(event['start_date'][:10])
                counts[row['layer']] += 1
            else:
                print('Excluded:', event['title'])
    if not groups or len(seen) != page['total']:
        raise ValueError('Check the export')
    output = [dict(json.loads(row), dates=sorted(dates)) for row, dates in sorted(groups.items())]
    dest = ROOT / 'src/data/les-events.generated.json'
    dest.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print(len(seen), counts)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
