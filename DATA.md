# Directory maintenance

The public app reads versioned files. No request to Google Sheets is made by visitors. The private Location Manager contains the operating instructions under **Start here**. Only upload public business information. Never include private correspondence.

1. Filter **Locations** by branch and choose **Update**, **Pause** or **Add**. Keep the full list and existing keys intact. An empty action uses the baseline record. Corrections apply to contact and map fields. To replace the service classification, pause the old listing and add a new one. An added listing is a map lead, with no automatic link to a regulatory rule.
2. Download the complete Locations tab as CSV. On the publishing PC with Node, project dependencies and a signed-in Wrangler, drop the file onto **Update Locations.cmd**. Review the counts before publishing. Keep past actions marked for the next full export.
3. The script validates the file and rebuilds coverage. To preview without publishing, run `npm run locations -- --import path/to/Locations.csv`, then `npm run build`. Save changes to `src/data/location-edits.json` and `coverage.generated.json` in Git before the next release. Never commit a private workbook. Refresh the master list after changing baseline records. A mismatch in keys stops the import.
4. Run `node --test --test-concurrency=1 scripts/*.test.mjs`. The optional `node scripts/smoke.cjs` needs Playwright on the module search path and accepts CHROME_BIN.

## Refreshing sources

- `npm run medical` reads [NYC medical drop-offs](https://data.cityofnewyork.us/d/edk2-vkjh). Medication and household sharps never share a generic route. [DSNY sharps guidance](https://www.nyc.gov/site/dsny/collection/get-rid-of/pharmaceutical-sharps-drop-off.page) supplies preparation instructions.
- `npm run waste` aligns [DSNY monthly tonnage](https://data.cityofnewyork.us/d/ebb7-mvp5) across 59 community districts and groups [311 requests](https://data.cityofnewyork.us/d/erm2-nwe9) by agency, board and complaint. Only the latest complete twelve months enter the requests panel. Visitors can inspect all 24 collection months.
- `npm run locations` rebuilds district totals. A single branch can serve several purposes. Service counts exclude ambiguous points, temporarily closed sites, program-only records and license-only leads. A geocoded listing never proves intake. Review external links on operator records before updating a review date.
- Physical branch policies and building or mail-in requests live in `src/data/operator-services.js`. Remote services use application links. They must not borrow nearby storefronts.
