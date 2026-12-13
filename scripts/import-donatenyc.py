"""Clean a full DSNY gkgs-za6m CSV export into donation-directory contact leads.

Usage: python scripts/import-donatenyc.py SOURCE.csv [--audit LOCAL-AUDIT.json]
CSV: https://data.cityofnewyork.us/api/views/gkgs-za6m/rows.csv?accessType=DOWNLOAD
"""
import argparse
import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit

DATA = Path(__file__).resolve().parents[1] / "src" / "data"
BOROS = {"BKN": "Brooklyn", "BKS": "Brooklyn", "MN": "Manhattan", "BX": "Bronx",
         "QN": "Queens", "QW": "Queens", "QE": "Queens", "SI": "Staten Island"}
MATERIALS = set("Clothing/Personal Accessories|Footwear|Food/Beverage|Kitchen Items|Personal Care/Hygiene|Office Supplies|Electronics|Arts/Crafts|Books/Media|Household Furniture|Toys/Games|Musical Instruments|Office Furniture|Appliances|HealthCare|Sports Equipment|Baby Care|Cleaning Products|Storage Containers|Pet Care/Food|Automotive|Lawn/Garden Supplies|Building Products|Tools/Equipment|Camping/Outdoor Equipment|Textile".split("|"))
MATERIAL_ALIASES = {
    "Office Supplies/Stationary": "Office Supplies", "Office Supplies/Stationery": "Office Supplies",
    "Household Furniture/Furnishings": "Household Furniture", "Office Furniture/Furnishings": "Office Furniture",
    "Storage/Haulage Containers": "Storage Containers",
}
STREET_WORDS = {"avenue": "ave", "av": "ave", "street": "st", "place": "pl", "lane": "ln",
                "road": "rd", "drive": "dr", "boulevard": "blvd", "parkway": "pkwy", "court": "ct",
                "terrace": "ter", "expressway": "expy", "east": "e", "west": "w", "north": "n", "south": "s"}


def clean(value):
    return " ".join((value or "").split())


def key(value):
    ascii_text = unicodedata.normalize("NFKD", value.casefold()).encode("ascii", "ignore").decode()
    return " ".join(re.findall(r"[a-z0-9]+", ascii_text.replace("&", " and ")))


def street(address):
    first = re.sub(r"^(\d+(?:-\d+)?)\s*,\s*", r"\1 ", address).split(",")[0]
    first = re.split(r"\s+(?:#|apt\.?\s|suite\s|brooklyn\b|manhattan\b|new york\b|the bronx\b|staten island\b|queens\b)", first, flags=re.I)[0]
    # Keep the hyphen in Queens house numbers distinct from a four-digit street number.
    first = re.sub(r"(?<=\d)-(?=\d)", " dash ", first)
    return " ".join(STREET_WORDS.get(word, word) for word in key(first).split())


def name_key(name):
    name = re.sub(r"\s*\([^)]*\)\s*$", "", name)
    return re.sub(r"(?:\binc|\bllc|\bcorporation|\bincorporated)$", "", key(name).removeprefix("the ")).strip()


def website(value):
    value = clean(value)
    if not value:
        return ""
    candidate = value if re.match(r"^https?://", value, re.I) else "https://" + value
    try:
        parts = urlsplit(candidate)
        if parts.hostname in {"google.com", "www.google.com"} and parts.path == "/url":
            return ""
        return candidate if parts.hostname and "." in parts.hostname and not re.search(r"[\s@]", parts.netloc) else ""
    except ValueError:
        return ""


def phone_number(value):
    value = clean(value)
    digits = re.sub(r"\D", "", value)
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    if not re.fullmatch(r"[2-9]\d{2}[2-9]\d{6}", digits) or len(set(digits)) == 1:
        return ""
    return "" if re.search(r"55501\d{2}$", digits) else value


def branch_domain(url):
    host = (urlsplit(website(url)).hostname or "").removeprefix("www.")
    return "" if host in {"google.com", "facebook.com", "instagram.com", "linktr.ee", "sites.google.com", "bit.ly", "x.com"} else host


def normalize(row, unknown_tags):
    raw_tags = [clean(tag) for tag in row["CategoriesAccepted"].split(",") if clean(tag)]
    if not raw_tags:
        return None, "no incoming material"
    tags = set()
    for tag in raw_tags:
        normalized = MATERIAL_ALIASES.get(tag, tag)
        if normalized in MATERIALS:
            tags.add(normalized)
        else:
            unknown_tags[tag] += 1
    if not tags:
        return None, "no complete recognized incoming material"
    name, address = clean(row["SiteName"]), clean(row["SiteAddress"])
    if not name or name_key(name) in {"hq", "main", "test", "office", "warehouse", "store", "office by mail",
                                    "mailing address", "program address", "drop off box", "drop in center", "walk in center",
                                    "supportive housing", "food pantry"} or re.match(r"^\d+[-\d]*\s+", name):
        return None, "missing or unidentifiable organization"
    if not re.match(r"^\d", address) or re.search(r"\bP\.?\s*O\.?\s+Box\b", address, re.I):
        return None, "no numbered physical street address"
    district_boro = BOROS.get(re.sub(r"\d", "", clean(row["DSNY District"])))
    borough = clean(row["Borough"]) or district_boro
    if borough not in BOROS.values() or (district_boro and district_boro != borough):
        return None, "missing or inconsistent NYC geography"
    try:
        lat, lng = float(row["Latitude"]), float(row["Longitude"])
    except ValueError:
        return None, "missing coordinates"
    if not (40.48 <= lat <= 40.93 and -74.26 <= lng <= -73.69):
        return None, "outside NYC coordinate bounds"
    notes = clean(row["MoreInfo"])
    hours = clean(row["Hours"])
    day = r"(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)"
    if re.fullmatch(r"(?:permanently |temporarily )?closed", hours, re.I) or (
            len(set(re.findall(day + r"(?=\s+Closed\b)", hours, re.I))) == 7
            and not re.search(r"\d|open|appointment", hours, re.I)):
        return None, "listed as closed"
    if re.search(r"no physical store|online only|temporarily closed|drop off at different site|will add additional information where drop offs|any item or items would be picked up|arrange pick-up\.$|currently getting new site|mobile location|drop-off locations\.", name + " " + notes, re.I):
        return None, "pickup, alternate or unconfirmed intake location"
    alternate = re.search(r"drop off will be at (\d+)", notes, re.I)
    if alternate and alternate[1] != re.match(r"\d+", address)[0]:
        return None, "pickup, alternate or unconfirmed intake location"
    if re.search(r"\b(?:business(?:es)?|commercial|members?) only\b|no (?:public|residential) (?:drop|donations)", notes, re.I):
        return None, "public intake not supported"
    # Leave all conditions verbatim, including advance contact, amount and timing.
    # Use places with qualifying notes or restricted names only for general material browsing.
    general_only = bool(notes or re.search(r"\bonly\b|\bby mail\b|\bmembers\b", name, re.I))
    site = dict(name=name, address=address, borough=borough, lat=lat, lng=lng,
                dsnyObjectId=row["OBJECTID"], accepts=", ".join(sorted(tags)))
    if name != row["SiteName"]:
        site["sourceName"] = row["SiteName"]
    if address != row["SiteAddress"]:
        site["sourceAddress"] = row["SiteAddress"]
    for field, value in {"hours": hours, "website": website(row["Website"]),
                         "phone": phone_number(row["PhoneNumber"]), "nta": clean(row["NTAName"]),
                         "description": notes}.items():
        if value:
            site[field] = value
    # The operator lists donation hours separately from retail hours. The city row
    # has a reversed Saturday shift, and the operator also qualifies incoming items.
    if borough == "Brooklyn" and street(address) == "1 12th st" and branch_domain(site.get("website", "")) == "bigreuse.org":
        site["hours"] = "Donation drop-off daily, 10 AM–5 PM"
        site["website"] = "https://bigreuse.org/pages/donate-materials"
        site["description"] = "Bring clean, usable items. The operator excludes beds, bedding, medical equipment and baby supplies. Contact the donation team about large items."
        general_only = True
    if general_only:
        site["dsnyGeneralOnly"] = True
    return site, None


def read_sites(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def clean_directory(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    required = {"SiteName", "SiteAddress", "CategoriesAccepted", "Latitude", "Longitude", "OBJECTID", "CategoriesAvailable",
                "DSNY District", "Borough", "Hours", "MoreInfo", "Website", "PhoneNumber", "NTAName"}
    if not rows or not required.issubset(rows[0]):
        raise ValueError("Expected a full DSNY donateNYC CSV export.")
    object_ids = [r["OBJECTID"] for r in rows]
    if len(object_ids) != len(set(object_ids)) or not all(i.isdecimal() for i in object_ids):
        raise ValueError("Source OBJECTIDs must be distinct numeric values.")
    audit, unknown_tags = {}, Counter()
    groups = defaultdict(list)
    for row in sorted(rows, key=lambda r: int(r["OBJECTID"])):
        site, reason = normalize(row, unknown_tags)
        if reason:
            audit[row["OBJECTID"]] = reason
        else:
            identity = (site["borough"], street(site["address"]), name_key(site["name"]))
            groups[identity].append(site)

    directory = [s for s in read_sites("sites.generated.json") if s["source"] == "Donation sites sheet"]
    existing = defaultdict(list)
    for site in directory:
        existing[(site["borough"], street(site["address"]))].append(site)
    branch_names = defaultdict(set)
    for borough, addr, name in groups:
        branch_names[(borough, addr)].add(name)
    published = []
    used_sheet = set()
    for (borough, addr, name), branches in sorted(groups.items()):
        identity = (borough, addr, name)
        if len(branch_names[(borough, addr)]) > 1:
            for site in branches:
                audit[site["dsnyObjectId"]] = "different city program names at same normalized address"
            continue
        if len({(s["accepts"], s.get("description", ""), s.get("hours", "")) for s in branches}) > 1:
            for site in branches:
                audit[site["dsnyObjectId"]] = "same branch with differing intake, notes or hours"
            continue
        site, *duplicates = sorted(branches, key=lambda s: (-len(s), int(s["dsnyObjectId"])))
        for duplicate in duplicates:
            audit[duplicate["dsnyObjectId"]] = "repeat of same city branch"
        candidates = existing[(borough, addr)]
        domain = branch_domain(site.get("website", ""))
        matches = [s for s in candidates if name_key(s["name"]) == name or (domain and branch_domain(s.get("website", "")) == domain)]
        if candidates and (len(matches) != 1 or matches[0]["id"] in used_sheet):
            audit[site["dsnyObjectId"]] = "ambiguous overlap with project branch"
            continue
        if matches:
            match = matches[0]
            used_sheet.add(match["id"])
            site["sheetBranch"] = [match["name"], match["address"]]
            outcome = "enriched project branch"
        else:
            outcome = "new city branch"
        site["id"] = "dsny-donate-" + hashlib.sha256("|".join(identity).encode()).hexdigest()[:16]
        audit[site["dsnyObjectId"]] = outcome
        published.append(site)
    if len(audit) != len(rows):
        raise ValueError("Every source row must have one disposition.")
    return published, dict(source="https://data.cityofnewyork.us/d/gkgs-za6m",
                           csvSha256=hashlib.sha256(path.read_bytes()).hexdigest(), rawRows=len(rows),
                           nonemptyIncoming=sum(bool(r["CategoriesAccepted"].strip()) for r in rows),
                           nonemptyOutgoing=sum(bool(r["CategoriesAvailable"].strip()) for r in rows),
                           outcomes=dict(sorted(Counter(audit.values()).items())), unmappedTokens=dict(unknown_tags),
                           boroughs=dict(Counter(s["borough"] for s in published)),
                           generalBrowsingOnly=sum(bool(s.get("dsnyGeneralOnly")) for s in published),
                           rows=audit)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--audit", type=Path, help="write source IDs, decisions, counts and file checksum")
    args = parser.parse_args()
    sites, audit = clean_directory(args.csv)
    target = DATA / "donatenyc.generated.json"
    temp = target.with_suffix(".tmp")
    temp.write_text(json.dumps(sites, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(target)
    if args.audit:
        args.audit.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in audit.items() if k not in {"rows", "unmappedTokens"}}, indent=2))
