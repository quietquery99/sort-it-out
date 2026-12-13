How to refresh data on the website: 

npm run waste: refreshes the tonnage numbers 
Pulls: DSNY Monthly Tonnage from NYC Open Data.
Writes: waste.generated.json, with tons of refuse, paper, metal/glass/plastic and organics for 59 NYC districts, plus 12 months of history.
Used by: "Your district in numbers" on Learn, and the waste section of the new district report (including the six-month change).
When to run: monthly, since DSNY adds a new month about once a month.

npm run data: refreshes locations: the map pins and directory.
Pulls: the NYC Open Data location datasets (food scrap drop-off sites, which include the orange smart compost bins, and DSNY special waste drop-off sites) plus your donation sites Google Sheet.
Writes: sites.generated.json.
These locations appear in Home search, the Disposal Guide’s donation directory, the Map and the Events calendar (including repeating drop-off times),
and the composting and drop-off section of the district report.
When to run: whenever sites change, for example new bins or an updated donation sheet.
After running either one, check the changes to the file and then deploy. The site only shows new numbers after a deploy.
See [DATASETS.md](DATASETS.md) to refresh the DSNY collection areas, neighborhood labels, SAFE dates, repair cafés and Ecology Center calendar.

## Manual Cloudflare deployments

Build and deploy the same production Worker with `npm run deploy`. The production
basemap reads the existing `CARTO_BASEMAP_KEY` Worker secret at request time, so
teammates can build and deploy without a local copy of the key. A Worker
administrator sets the secret once on the target Worker. For local development
or the static guide preview, `VITE_CARTO_BASEMAP_KEY` in `.env.local` remains optional.

Share [nyc.sort-it-out.workers.dev](https://nyc.sort-it-out.workers.dev/).
The short address forwards requests to the same production Worker as
[sort-it-out.sort-it-out.workers.dev](https://sort-it-out.sort-it-out.workers.dev/).
Normal releases update both addresses with the command above. Only changes to
the forwarding Worker itself need `npx wrangler deploy --config short-url/wrangler.jsonc`.
