"""Build the small Officials supplement from published snapshots. Requires openpyxl.
Usage: python scripts/build-board-profiles.py <directory of downloads> <YYYY-MM-DD>
Keep releases aligned with the year labels in BoardReport.jsx.
Inputs
    chp.xlsx     https://www.nyc.gov/assets/doh/downloads/excel/episrv/2026-chp-pud.xlsx
    we.xlsx      https://www.nyc.gov/assets/dsny/downloads/resources/reports/waste-equity-law/2025/waste-equity-data-cy-2025.xlsx
    council.html https://council.nyc.gov/districts/
    cb.json      https://data.cityofnewyork.us/resource/ruf7-3wgc.json
    plutocd.json https://data.cityofnewyork.us/resource/64uk-42ks.json (grouped query below)
"""
from pathlib import Path
import html, json, re, sys
from openpyxl import load_workbook

root = Path(sys.argv[1])
def read(name):
    return (root / name).read_text('utf-8')

def sheet(file, name):
    return list(load_workbook(root / file, read_only=True, data_only=True)[name].values)

# NYC Health, 2026 Community Health Profiles public use data, and DSNY CY2025 Waste Equity.
health = sheet('chp.xlsx', 'CHP_all_data')
stations = sheet('we.xlsx', 'Sheet1')
assert health[1][3:5] == ('Overall_Pop','Age0to17') and health[1][189] == 'Life_Expectancy'
assert health[1][38:44:5] == ('Poverty','Rent_Burden') and health[1][93] == 'Child_Asthma'
assert 'Sept. 2025' in stations[0][11]
# council.nyc.gov/districts/ and NYC Open Data ruf7-3wgc
members = {n: html.unescape(name) for n, name in re.findall(r'district-(\d+)/"><strong>([^<]+)', read('council.html'))}
boards = {(r['borough'], int(r['community_board'].split()[-1])):r['cb_office_phone'] for r in json.loads(read('cb.json'))}
# PLUTO 64uk-42ks: select cd,council,sum(unitsres) as units,count(*) as lots
# where unitsres > 0 group by cd,council. Council districts are not community districts.
lots = json.loads(read('plutocd.json'))
def code(n):
    return ('','MN','BX','BK','QN','SI')[n//100] + str(n)[1:]
districts = {}
for row in health[2:]:
    n = row[0]
    if not isinstance(n, int) or not 101 <= n <= 503:
        continue
    cd = code(n)
    reps = sorted({int(l['council']) for l in lots if l.get('cd') == str(n) and l.get('council')})
    assert cd not in districts and reps and all(str(r) in members for r in reps)
    assert abs(sum(row[4:9])-100) < .1 and abs(sum(row[9:14])-100) < .1
    districts[cd] = dict(phone=boards[row[1], n%100], council=reps, population=round(row[3]),
        age=[round(v,1) for v in row[4:9]], race=[round(v,1) for v in row[9:14]],
        poverty=round(row[38],1), rent=round(row[43],1), asthma=round(row[93],1),
        life=round(row[189],1), permits=sum(1 for r in stations if r[1]==cd and r[11]))
assert len(districts)==59 and len(members)==51
city = next(r for r in health[2:] if r[0] == 0 and r[2] == 'NYC')
data = dict(updated=sys.argv[2], members=members, districts=districts,
            city=dict(life=round(city[189], 1), asthma=round(city[93], 1)))
Path('src/data/boards.generated.json').write_text(json.dumps(data, separators=(',',':'), ensure_ascii=False)+'\n', 'utf-8')
