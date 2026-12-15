# Refreshing the website

Use the [dataset inventory](DATASETS.md) for public counts and source definitions. The [location guide](DATA.md) explains how to review the editable directory. A site visitor reads a deployed snapshot. Changes in a working spreadsheet do not publish automatically.

## Release checklist

1. Save the current revision. Refresh only the inputs that changed. Review the diff and retain dated source files privately.
2. After a location change, run `npm run locations` to recalculate the six district measures. Check that closed sites, duplicate listings and license-only services are excluded.
3. Run `node --test --test-concurrency=1 scripts/*.test.mjs` and `npm run build`. Check a representative report and map selection before release.
4. After publishing, check the live guide total, default map count, mapped count and Dataset sources menu. Count listings after public filters. Check calendar dates separately from recurring events. Update the snapshot date and counts in DATASETS.md and the team document’s Datasets tab together.

## District reports

Run `npm run waste` after DSNY publishes a complete month. For a local rebuild use `node scripts/build-waste.mjs tonnage.json requests.json`. The [importer](scripts/build-waste.mjs) checks for 24 consecutive months across all 59 districts. Supply 311 counts for the latest 12 months, grouped by board and complaint type, using distinct request IDs assigned to DSNY.

Use [build-board-profiles.py](scripts/build-board-profiles.py) for the health workbook, permit workbook, council directory, board contacts and PLUTO query. Keep the reference periods in BoardReport.jsx aligned with each workbook. Recheck the report and District in numbers against the same month.

## Community reports and suggestions

Open **Feedback Inbox** in the private team spreadsheet. Filter Status to New, select a teammate under Assigned to, then set the status to In progress. Use Waiting if a response is needed. Record follow-up in Team notes. Select the address in Reply email to draft a message, check the recipient and send it manually. Mark completed work Resolved or use Closed for duplicates and reports that need no action.

The ticket on the visitor’s receipt matches the Ticket column. Keep each row together when sorting. Edit only Status, Assigned to and Team notes. Do not publish this workbook or include the inbox in directory exports. The public API accepts submissions only. There is no public ticket lookup.

The scheduled Codex sync runs [inbox-sync.cjs](scripts/inbox-sync.cjs) using the team's existing Cloudflare and Google Drive connections. It checks the approved file permissions, appends missing tickets and writes team edits back to D1 by ID. The sheet is authoritative for triage. The private configuration stays outside the repository. If the access list or sheet header changes, confirm the team and update the private configuration before resuming. When the grid is near capacity, extend the rows, validation and filter together. Keep Codex available for scheduled runs. Any backlog is imported on the next successful run.

For an older database, inspect the `submissions` columns and apply [the migration](scripts/inbox-migration.sql) once before deploying the new forms. New databases use [schema.sql](schema.sql). The optional reply address is stored separately from the visitor’s description.

Verify a correction with the operator or organizer and make the approved change in the location directory or event calendar. Updating a review status alone never publishes a listing. Keep messages and email addresses private. NYC311 drafts stay in the browser.

For a local test, run `node --test scripts/submissions.test.mjs` and `node scripts/feedback.cjs http://127.0.0.1:4313/` with a local preview and Playwright available. The browser test redirects submissions to an in-memory database.

## Guide and location inputs

- Rebuild the guide from the two reviewed exports with `python scripts/build-disposal.py path/to/waste_knowledge_base_v2 path/to/geospatial_database_v1/processed --publish-testing`. Check publication status, withheld rules and item matches.
- Run `npm run data` for the donation sheet, food scrap sites and special waste locations. Review [sites.generated.json](src/data/sites.generated.json). Run `npm run medical` for the separate medication and sharps directories.
- Run `python scripts/import-donatenyc.py SOURCE.csv --audit donatenyc-cleaning.json` and `python scripts/import-available-goods.py SOURCE.csv` against the same donateNYC export. Check branch names and addresses because source IDs can change.
- Run `python scripts/import-shop-directory.py path/to/exports` with the dated repair and secondhand license CSVs, thrift directory CSV, repair and thrift OSM GeoJSON exports and `NYC-borough-boundaries.geojson`. The importer preserves source identifiers and groups records by business ID or normalized name at the same address. A shared coordinate alone does not merge businesses.
- Save the [electronics JSON](https://data.cityofnewyork.us/resource/wshr-5vic.json?%24limit=5000) as `nyc-ewaste-wshr-5vic.json` and the textile KML as `dsny-textiles-official.kml` beside `NYC-borough-boundaries.geojson`. Run `python scripts/import-electronics.py path/to/exports` and `python scripts/import-textiles.py path/to/exports`.
- [Textile KML](https://www.google.com/maps/d/kml?mid=1QL5NnDLbfhRyRc6HiElOe6471fyjaETr&forcekml=1), [Target stores](scripts/import-target-stores.ps1) and [coat drive](scripts/build-coat-drive.mjs) have separate refresh paths. Keep seasonal end dates. [Overture Places attribution](public/CDLA-Permissive-2.0.txt) applies to imported business data. Retain GERS IDs and OpenStreetMap credits.

## Calendar and pickup

Save all pages of the [Ecology Center calendar export](https://www.lesecologycenter.org/wp-json/tribe/events/v1/events?start_date=2026-12-12&end_date=2027-06-30&per_page=50&page=1) for the new date range as `les-2027-1.json`, `les-2027-2.json` and so on beside NYC borough boundaries. Run `python scripts/import-events.py path/to/exports`. Review [SAFE and repair dates](src/data/events.json) separately. Confirm New York dates before publishing.

Download [DSNY frequencies](https://services.arcgis.com/uKN48PkxmWiqJM9q/ArcGIS/rest/services/DSNY_Frequencies_OFFICIAL/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson) as `dsny-frequencies.geojson` and [DCP district labels](https://data.cityofnewyork.us/resource/9nt8-h7nd.json?%24select=cdta2020%2Ccdtaname&%24group=cdta2020%2Ccdtaname) as `dcp-areas.json`. Run `python scripts/import-collection.py path/to/exports`. Follow the [collection importer](scripts/import-collection.py) and check that schedules and polygons share the same keys.

## Manual Cloudflare deployments

Build and deploy the same production Worker with `npm run deploy`. The production
basemap reads the existing `CARTO_BASEMAP_KEY` Worker secret at request time, so
teammates can build and deploy without a local copy of the key. A Worker
administrator sets the secret once on the target Worker. For local development
or the static guide preview, `VITE_CARTO_BASEMAP_KEY` in `.env.local` remains optional.
