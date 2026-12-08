How to refresh data on the website: 

npm run waste: refreshes the tonnage numbers 
Pulls: DSNY Monthly Tonnage from NYC Open Data.
Writes: waste.generated.json, with tons of refuse, paper, metal/glass/plastic and organics per Brooklyn district, plus 12 months of history.
Used by: "Your district in numbers" on Learn, and the waste section of the new district report (including the six-month change).
When to run: monthly, since DSNY adds a new month about once a month.

npm run data: refreshes locations: the map pins and directory.
Pulls: the NYC Open Data location datasets (food scrap drop-off sites, which include the orange smart compost bins, and DSNY special waste drop-off sites) plus your donation sites Google Sheet.
Writes: sites.generated.json.
Used by: the Map, Donate and the Events calendar (the repeating drop-off times come from this data), 
and the composting and drop-off section of the district report.
When to run: whenever sites change, for example new bins or an updated donation sheet.
After running either one, check the changes to the file and then deploy. The site only shows new numbers after a deploy.
## Manual Cloudflare deployments

Build and deploy the same production Worker with `npm run deploy`. The production
basemap reads the existing `CARTO_BASEMAP_KEY` Worker secret at request time, so
teammates can build and deploy without a local copy of the key. A Worker
administrator sets the secret once on the target Worker. For local development
or the static guide preview, `VITE_CARTO_BASEMAP_KEY` in `.env.local` remains optional.
