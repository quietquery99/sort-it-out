# Datasets

This inventory describes the data bundled with SortItOut NYC and the data collected by the live site. Counts refer to the snapshot checked into this repository.

## Home, Disposal and Map

The [municipal guide export](src/data/disposal.published.json) combines the Waste Knowledge Base v2 and Geospatial Database v1. It contains 297 canonical items and 391 disposal rules. Each rule retains its controlled-testing status, official sources and conditions. Of 406 source rules, 15 marked review-required were withheld. Of 310 source items, 13 have no included rule.

On December 12, 2026, the Home and Disposal guides combined this export, the project’s manual guides, the donation seed and operator policies into 348 items with 446 rules. The [DSNY guidance supplement](src/data/dsnyGuidance.js) adds conditional routes and alternatives to prohibited methods. The guide directory has 1,446 listings. One branch can offer several services.

Map reads 469 publication-eligible facilities and 654 item-rule-to-facility mapping records from the same export. These are mapping records, not 654 distinct facilities. The [public litter basket export](src/data/baskets.json) contains 20,206 locations and is retained offline.

To reproduce this authorized release from the two source directories:

```sh
python scripts/build-disposal.py path/to/waste_knowledge_base_v2 path/to/geospatial_database_v1/processed --publish-testing
```

## Citywide shop directory

The map combines 1,446 guide listings and 4,921 shop entries after grouping, with 59 shared branches. The electronics and textile directories add 47 and 442 locations respectively. Of 321 records in the [food scrap directory](https://data.cityofnewyork.us/d/if26-z6xq), 185 match Smart Bins by coordinates and app instructions. The other 136 community drop-offs bring the total to 6,933 listings, including 6,910 with coordinates. The other 23 are 20 wheelchair repair contacts and three programs with no fixed drop-off point.

The Food and yard filter groups 374 donation listings, 8 food pickup listings and 526 compost locations. The donation filter includes 84 textile bins or drop-offs. Ongoing events & programs covers 51 seasonal coat drive sites and one [building collection program](https://www.nyc.gov/site/dsny/what-we-do/programs/refashionnyc.page). The directory does not establish that every textile drop-off has a permanent bin.

### Plastic bags and film

[Store policies](src/data/filmPrograms.js) link 42 [Target branches](src/data/target-stores.generated.json) to bags, film and bubble wrap. Four [Lowe’s](https://corporate.lowes.com/newsroom/stories/fresh-thinking/lowes-answers-your-recycling-faqs-so-you-dont-have-ask) locations list bags only. [NexTrex](https://nextrex.com/jsfapp/cdocs/20260116111846_9_jsfwd_493_q2_1.pdf#page=2) identifies Stop & Shop and Wegmans as New York partners. The [additional locations](src/data/film-retailers.json) use 21 [Stop & Shop](https://stores.stopandshop.com/ny) store pages with coordinates and two [Wegmans](https://www.wegmans.com/stores) branches. These 23 entries require a call to confirm local bag and film collection. Lowe’s and Wegmans addresses use exact NYC GeoSearch matches. The Rosedale Lowe’s did not match and was excluded.

The [community venue filters](src/data/compostVenues.js) use the drop-off name, address and host information from [NYC Open Data](https://data.cityofnewyork.us/d/if26-z6xq). These are local browsing labels. Each listing has one primary venue. Counts include separate drop-off schedules at the same address and one site marked temporarily closed. The 136 listings include 46 gardens, 22 markets and stands, 5 schools and colleges, 8 faith sites, 10 farms, 8 parks, 11 community and cultural centers and 26 neighborhood drop-offs. Smart bins stay separate.

Venue checks include [North Brooklyn Compost](https://northbrooklynmutualaid.org/North-Brooklyn-Compost), [McIntosh Neighborhood Garden](https://bqlt.org/garden/mcintosh-neighborhood-garden), [Genovesi](https://www.schools.nyc.gov/learning/student-journey/experiential-learning/genovesi-environmental-study-center), [GrowNYC](https://grownyc.org/locations/), [Farm Spot](https://farmspot.org/about/), [Most Precious Blood](https://mass.dioceseofbrooklyn.org/places/most-precious-blood) and [St. James](https://www.dioceseli.org/news/st-james-episcopal-church-elmhurst-plans-return-historic-1735-church-building). A site’s category does not override its intake restrictions.

Of 152 untagged community listings, 137 matched goods offered in the [donateNYC export](https://data.cityofnewyork.us/d/gkgs-za6m). Run `python scripts/import-available-goods.py path/to/donatenyc-city-source.csv` with the December 12 snapshot. [Program and shop sources](src/data/communityListings.js) cover the remaining 15 listings. Find goods uses availability separately from donation intake. Categories can overlap. Counts refer to distinct listings within a filter.

[NYC311](https://portal.311.nyc.gov/article/?kanumber=KA-02007) and [DSNY](https://www.nyc.gov/site/dsny/collection/residents/food-scrap-drop-off.page) support three additional matches to the same 390 Smart Composting Bins for greasy uncoated pizza boxes, food-soiled uncoated paper plates and plant waste. The 1,170 new item and location matches do not add new pins. Bin capacity is not available here.

### Additional drop-offs checked December 12, 2026

- [NYC electronics directory](https://data.cityofnewyork.us/Environment/Electronics-Drop-Off-Locations-in-NYC/wshr-5vic/about_data). Of 104 rows, five municipal locations already appear under DSNY Special Drop-Off. One repeated operator and address was consolidated. The 98 remaining branches are contacts for device and fee checks.
- [DSNY textile map](https://www.nyc.gov/site/dsny/collection/get-rid-of/clothing-household-fabrics-accessories.page). Its [KML export](https://www.google.com/maps/d/kml?mid=1QL5NnDLbfhRyRc6HiElOe6471fyjaETr&forcekml=1) contained 588 rows. Twelve pins fell outside their listed borough. The remaining 576 rows cover 502 locations and 504 intake records. Keep conditions with each program. Match materials only where explicitly listed. Confirm seasonal collections.
- [Municipal program matches](src/data/dropOffs.js) add the Bronx textile site and link eligible items to textile bins and special waste sites. The [source policies](src/data/operator-services.js) distinguish [FABSCRAP](https://fabscrap.org/resources) and [Big Reuse](https://bigreuse.org/pages/donate-materials) from general directory contacts. [Ruth’s Refuge](https://ruthsrefuge.org/donate-items) provides appointment details after approval.

Save the [electronics JSON](https://data.cityofnewyork.us/resource/wshr-5vic.json?%24limit=5000) as `nyc-ewaste-wshr-5vic.json` and the textile KML as `dsny-textiles-official.kml` beside `NYC-borough-boundaries.geojson`. Run `python scripts/import-electronics.py path/to/exports` and `python scripts/import-textiles.py path/to/exports`.

The [shop directory](src/data/shop-directory.generated.json) groups 5,267 source records into 4,943 listings. The map combines secondhand dealers, thrift and consignment stores, and vintage shops under **Secondhand & thrift shops**. A license alone provides no evidence of item acceptance.

The map matches branch names and operator aliases at the same normalized street address and borough, checking that pins are within 150 meters. An OpenStreetMap shop without a street number can join a single matching branch within 30 meters. Different numbered addresses remain separate. Each service retains its own dataset and item information.

The December 12, 2026 snapshot includes [DCWP license records](https://data.cityofnewyork.us/d/w7w3-xahh) for 1,024 electronics and appliance dealers due for renewal and 3,925 active secondhand dealers, 47 [donateNYC](https://data.cityofnewyork.us/d/gkgs-za6m) thrift and consignment listings and 271 locations from [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). The [city borough boundaries](https://data.cityofnewyork.us/d/gthc-hcne) supply missing boroughs. License status reflects the snapshot date.

Run `python scripts/import-shop-directory.py path/to/exports` with the dated repair and secondhand license CSVs, thrift directory CSV, repair and thrift OSM GeoJSON exports and `NYC-borough-boundaries.geojson`. The importer preserves source identifiers and groups records by business ID or normalized name at the same address. A shared coordinate alone does not merge businesses.

## Directory and events

| Source | Records in the snapshot | Used for |
| --- | ---: | --- |
| [NYC Open Data · DSNY Special Waste Drop-off Sites](https://data.cityofnewyork.us/d/242c-ru4i) | 5 | Special waste map pins |
| [NYC Open Data · Food Scrap Drop-off Locations](https://data.cityofnewyork.us/d/if26-z6xq) | 0 in the current directory export | The importer uses this feed for compost pins and recurring events. The separate disposal dataset supplies the guide’s matched compost facilities. |
| [Project donation sites spreadsheet](https://docs.google.com/spreadsheets/d/1aYAZ4aoioaOyQ9RGHfQc_KEMndDbQjjIG-cmyv2PRsA/edit#gid=187832181) | 421 | 369 listings categorized primarily as textiles and reuse, and 52 as food donation. Listings can appear in multiple categories. |
| [Sample map pins](src/data/sites.js) | 6 | Prototype examples excluded from the live directory. |
| [Manual locations](src/data/manual-sites.json) and [one-off events](src/data/events.json) | 0 manual locations, 8 dated events | Five past SAFE events and three Repair Café dates. |
| [City donation directory](https://data.cityofnewyork.us/d/gkgs-za6m) | 576 retained from 1,514 | 410 new locations and 166 enriched project listings. Source qualifications limit 66 to general material browsing. [Cleaned data](src/data/donatenyc.generated.json) |
| [Operator repair and buyback policies](src/data/operator-services.js) | 8 branches, 13 item-to-branch links | Laptop and mobile phone repair, adult clothing buyback, and buying desks for books and recorded media. Each link carries branch-specific terms and sources. |

The current directory export contains 426 rows from the donation sheet and the DSNY special waste dataset. The site adds New York Cares coat-drive listings from the seasonal file and reads item-specific facility matches from the disposal dataset. [Directory export](src/data/sites.generated.json) · [Seasonal coat-drive data](src/data/coat-drive.json)

### Add repair, reuse and thrift coverage

Download the full city CSV linked below and run `python scripts/import-donatenyc.py SOURCE.csv --audit donatenyc-cleaning.json` from the repository root. The importer regenerates the city donation JSON and records a disposition for each source row. Each imported branch links to the original city listing by name and address. Source OBJECTIDs can change in a later city export. The project’s December 12 source inventory, borough downloads, method totals and row audit are in the [team document](https://docs.google.com/document/d/1XJBxUg-hPbEuWRATRar32wwgmzvsAapBPg9BBUowjGQ/edit?tab=t.yhs7ke5tuhgm).

1. **Find candidate branches.** Download DSNY’s directory and match the organization and street address against the existing donation sheet. `categoriesaccepted` describes incoming materials. `categoriesavailable` describes goods people can obtain. Read `additionalmaterialinformation` for exceptions and appointment details. [Download the DSNY CSV](https://data.cityofnewyork.us/api/v3/views/gkgs-za6m/export.csv?accessType=DOWNLOAD) · [Directory field examples](https://data.cityofnewyork.us/resource/gkgs-za6m.json)
2. **Verify the service for the item.** Use Recycle Right NY to find repair businesses and community events. Its locator lists contacts for requesting a bulk export. Confirm the item, restrictions, fees, appointment policy and hours on the branch website. For an event, record its date and venue. For a thrift shop, record separately whether it takes donations, buys from residents, accepts consignments or sells secondhand goods. [NYS Repair Locator](https://recyclerightny.org/repair-locator-map) · [Brooklyn Repair Café calendar](https://www.repaircafe.nyc/upcoming-events) · [Beacon’s Closet buying policy](https://beaconscloset.com/pages/in-store-buy-sell-trade-faqs)
3. **Attach the evidence to the guide.** Keep the branch address, item ID, method, source URL and date checked together. Reuse the existing listing when a branch provides more than one service. The wheelchair repair rule illustrates how to link an item to its shops. A listing with a street address can offer directions while its map coordinates are being verified. [Item rule example](src/data/manual-items.js) · [Repair shop records](src/data/repair-shops.js)

## Events and pickup schedules

The December 12, 2026 calendar snapshot has 425 dated listings. The [DSNY SAFE archive](https://www.nyc.gov/site/dsny/what-we-do/programs/safe-disposal-events.page) has five fall 2026 events. DSNY had no 2027 dates posted. [Brooklyn Repair Café](https://www.repaircafe.nyc/upcoming-events) and [Repair Café El Barrio](https://www.repaircafeelbarrio.org/calendar/) supply three dates. Review these entries in [events.json](src/data/events.json) when organizers publish new dates.

The [LES Ecology Center](https://www.lesecologycenter.org/calendar/) published 418 listings from December 12, 2026 through June 30, 2027. We included 403 food scrap drop-offs, nine electronics recycling events and five workshops or talks. One tree walk was out of scope. Save all pages of the [calendar export](https://www.lesecologycenter.org/wp-json/tribe/events/v1/events?start_date=2026-12-12&end_date=2027-06-30&per_page=50&page=1) as `les-2027-1.json`, `les-2027-2.json`, etc. in a dedicated export directory with the NYC borough boundaries. Run `python scripts/import-events.py path/to/exports`. The importer keeps exact New York dates and source URLs. Distance filters use [Census ZIP area centers](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html) and exclude online sessions and sites without coordinates.

Download [DSNY frequencies](https://services.arcgis.com/uKN48PkxmWiqJM9q/ArcGIS/rest/services/DSNY_Frequencies_OFFICIAL/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson) as `dsny-frequencies.geojson` and [DCP district labels](https://data.cityofnewyork.us/resource/9nt8-h7nd.json?%24select=cdta2020%2Ccdtaname&%24group=cdta2020%2Ccdtaname) as `dcp-areas.json`. Run `python scripts/import-collection.py path/to/exports`. The two generated files share 610 schedule codes across 59 districts. [NYC Planning GeoSearch](https://geosearch.planninglabs.nyc/docs/) resolves street addresses on request. The browser loads polygons on demand and matches points locally.

The site shows regular collection weekdays and [set-out times](https://portal.311.nyc.gov/article/?kanumber=KA-01801). Holiday changes and truck arrival times are unavailable. Trash covers all 610 areas. [Compost follows recycling](https://www.nyc.gov/site/dsny/collection/residents/curbside-composting.page) in 609 areas. The original organics field has 183 gaps and 23 discrepancies. Of 608 areas with bulk data, 585 have a [non-recycling bulk day](https://portal.311.nyc.gov/article/?kanumber=KA-01969). The remainder direct users to NYC311.

## Reference and prototype data

| Dataset | Records | Repository file |
| --- | ---: | --- |
| Legacy item guides | 35 | [`items.js`](src/data/items.js) |
| Donation seed | 70 items in 9 categories | [Donation guide seed](src/data/donation.seed.json). Sixteen entries reference conditional Donate rules. Directory material tags provide contact leads. |
| Detailed guides | 2 | [`guides.js`](src/data/guides.js) |
| Residential collection areas | 610 | [`zones.js`](src/data/zones.js) |
| Community board reports | 59 NYC community districts | [Board profiles](src/data/boards.generated.json) · [Local services](src/data/coverage.generated.json) |

## Community board reports and Brooklyn listings

The Officials report combines district totals with [NYC Health profiles](https://www.nyc.gov/site/doh/data/data-publications/profiles.page), [board offices](https://data.cityofnewyork.us/d/ruf7-3wgc), [City Council members](https://council.nyc.gov/districts/) and [DSNY transfer station permits](https://www.nyc.gov/site/dsny/resources/reports/waste-equity-law.page). Residential lots in PLUTO identify overlapping council districts. Refresh the [profile inputs](scripts/build-board-profiles.py) together. Run `node scripts/locations.mjs` to recalculate service counts after location edits.

On December 14, 2026, the [Brooklyn review](src/data/brooklyn.js) matched 104 of 1,284 license-only listings to branch pages. Six were closed. Four follow-up batches matched 36, 32, 12 and 9 more locations to operator pages. Of these 89, 37 have item-specific evidence and 52 require contact. The other 1,091 retain the license-only label. The district counts exclude these license-only and contact-only Brooklyn records. [NYS DMV registrations](https://data.ny.gov/d/nhjr-rpi2) describe vehicle businesses. Registry phone numbers and licenses do not establish item acceptance. Kiosk host hours describe access to the building. Each [record](src/data/brooklyn.generated.json) requires the same location key, borough, address and ZIP before applying branch details.

Of the 1,091, 299 have additional directory details. [Overture Places](https://docs.overturemaps.org/guides/places/) (November 18, 2026, [CDLA-Permissive-2.0](public/CDLA-Permissive-2.0.txt)) supplied business categories for 293 and eight missing business phones. Matches require the street address and a nearby point, a close name or matching phone with a compatible name, and an open listing with confidence of at least 0.70. Use the GERS ID in Sources or the spreadsheet Dataset column to [inspect the record](https://explore.overturemaps.org/). Hours for 25 are from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), matched by name with address or nearby point and phone. Sources links identify each contributing record. Neither a business category nor opening hours verify item acceptance. The remaining 792 have no additional match in these batches.

The next pass started with those 792 listings. Batch 5 matched 24 operator pages. Fifteen describe specific item services and nine require contact. Store hours can differ from buying hours. Night Owl Video, for example, buys or trades in store Tuesday through Thursday only. The Brooklyn IKEA listing uses the national customer service number.

Batch 6 matched 25 additional operator listings, including six with item-specific evidence. The other 19 require contact. Vehicle services and retail sales alone do not establish buyback. An addressless OpenStreetMap repair pin is shown under the unique reviewed repair branch within 20 meters with the same normalized name. The project keeps both source IDs for sheet updates.

Batch 7 matched 31 more operator listings, with item-specific evidence at 12. Five National Rarities listings were three-day buying events that ended in August, November or December 2026. Their host stores are separate businesses. These events and the closed Mikey’s Hook Up branch in Williamsburg remain in the source sheet for audit and are excluded from the public results.

Batch 8 adds five operator records and 70 separately attributed directory schedules. Directory hours are provisional, and directory listings cannot establish acceptance or promote a shop in the results. Four directory phone numbers fill blank contacts. The [license reference](https://www.nybizdb.com/company/seapod-capital-group-llc-3969226/) connects the short alias NY at 439 Crescent Street with Seapod Capital Group, matching the [operator listing](https://seapodpawnbrokers.com/).

Batch 9 links three operator pages and 112 more public directory listings. A missing or conflicting schedule is left blank. Directory links describe the business, with no upgrade to item-specific acceptance.

Across the 792 Brooklyn records reviewed on December 14, 2026, batches 5–9 added or corrected 276 records. There are 34 with published item services, 54 that require contact, 182 with directory information only, five ended buying events and one closed shop. Of the 140 schedule notes, 73 are directory schedules. Fifteen previously missing phone numbers were added. The other 516 lack a sufficiently reliable match for new service information and remain unchanged. No calls were made. A business license or a directory entry alone does not establish public intake.

## Monthly waste by district

[`waste.generated.json`](src/data/waste.generated.json) holds 24 months of totals for 59 NYC districts and a breakdown of the latest month's curbside collection across trash, paper, metal/glass/plastic and organics, in tons. "Your district in numbers", the community board report and `/api/brief` read it. DSNY's district number becomes the CDTA code, so Brooklyn district `01` becomes `BK01`.

Run `npm run waste` to refresh it from [DSNY Monthly Tonnage](https://data.cityofnewyork.us/d/ebb7-mvp5) on NYC Open Data. The [importer](scripts/build-waste.mjs) also accepts a local export via `node scripts/build-waste.mjs path/to/dsny-monthly-tonnage.json`. The two JIA areas, BK55 Prospect Park and BK56 Jamaica Bay, have no DSNY collection data.

## Live user submissions

The Cloudflare D1 database `sortitout-db` stores user suggestions in the `submissions` table. See [`schema.sql`](schema.sql) for the table definition.

## Refresh the location snapshot

Run `npm run data` from the repository root to import the NYC Open Data datasets and donation spreadsheet again. Review changes to [`sites.generated.json`](src/data/sites.generated.json) before deploying. The importer is in [`scripts/build-sites.mjs`](scripts/build-sites.mjs).
