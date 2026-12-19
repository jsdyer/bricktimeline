# Brick Timeline

[Compare LEGO set sizes in your browser](https://coolcode.ca/bricktimeline/) · By Jeffrey Dyer

<!-- coolcode:guide -->
Compare Café Corner in 2007 with Assembly Square in 2017. The second build has 1,944 more pieces. Choose another year, compare themes or open your own Rebrickable sets and themes files locally.
<!-- /coolcode:guide -->

## Explore the examples

The page opens on a selection of modular buildings. The year selectors control A and B. Each column sets B and filters the list below to that year. Choose **Inspect both years** to see the evidence sorted by size. Switch themes or search for a name or number. For example, search for Trevi Fountain under Architecture to see two different builds of the same landmark. Open **Compare these years across themes** to see all top-level themes with a match in either year, using the same search and metric.

The examples combine selected individual set facts checked against [LEGO building instructions](https://www.lego.com/en-ca/service/buildinginstructions) on 19 December 2026. Each row links to its original listing. The years are the ones shown there. Another catalogue may list a different year or count. The three groups are editorial selections and cannot establish a trend for the entire product line.

The opening comparison uses [Café Corner 10182](https://www.lego.com/en-ca/service/buildinginstructions/10182) with 2,058 pieces and [Assembly Square 10255](https://www.lego.com/en-ca/service/buildinginstructions/10255) with 4,002 pieces. Each is the only selected modular building in its year. The difference of 1,944 divided by 2,058 gives 94.5% more pieces, rounded to one decimal place.

## Explore a full catalogue or a personal selection

1. Save the [sets file](https://cdn.rebrickable.com/media/downloads/sets.csv.gz) and optionally the [themes file](https://cdn.rebrickable.com/media/downloads/themes.csv.gz) from [Rebrickable](https://rebrickable.com/downloads/). Review its terms. Keep a dated copy if you want to revisit that edition.
2. Choose **Open CSV files**, select one or both files together and press **Build timeline**. Older captures with the required columns work too. To refresh, open a newer download in the same way. The new selection replaces the old one only on successful validation.
3. Filter by a parent theme to include its descendants. Use **Reset** to clear filters and **Restore examples** to remove the local catalogue from view. The file's modified date comes from the device. It cannot identify a source release.

Use comma-separated UTF-8 text with a header, optionally gzip compressed. Browsers without gzip support can open uncompressed CSV. Columns may be reordered. Extra columns are ignored. A small example for your own file follows.

```csv
set_num,name,year,theme_id,num_parts
A1,Small boat,1998,1,60
A2,"Boat, harbour edition",2015,1,105
```

The optional themes file uses `id,name,parent_id`. Leave the parent blank for a top-level theme. Unmatched theme identifiers remain visible. The loader checks column counts, quotes, duplicate identifiers, required fields, reachable theme cycles and numeric values. It accepts years 1900–2200 and up to 100,000 entries, 5,000 referenced themes and 16 MiB per file before and after decompression. Files stay in memory. The application sends no file content, names or searches to external services, fetches no image links and writes no local storage. CoolCode counts aggregate tool opens. Following an external link contacts its destination.

## Reading the chart

- Each unique set number counts once. Rebrickable can list variants, bundles, books and gear. Neither a record count nor a piece count measures sales, physical size or complexity.
- Size calculations omit zero counts. The median is the middle positive count or the average of the two middle ones. The largest value is the maximum positive count. The entry view includes zero counts.
- Annual bars use a common scale from zero to the highest matching value. The small studs are decorative. Numeric labels give exact values. Empty years stay visible as gaps. Missing sizes have no percentage change.
- An asterisk marks years after the current year on your device. They are excluded until you choose to include them.

## Expand or customize

Edit `web/config.mjs` to change the opening theme and years, limits, page size or curated facts. To add a set, check its official instructions page and append one array with the string set number, name, numeric year and piece count to the relevant group under `selection`. A new group creates a new theme automatically. Verify any changed records and update the review date only after checking the selection. Keep source links in sync if the publisher changes paths. Do not commit Rebrickable files, images or local collections.

The optional read-only source check compares the selected name, number, year and pieces against the publisher. Run it for individual IDs or omit the IDs for the whole selection. It reports inconsistencies and never rewrites data. For an offline check use `--saved DIRECTORY` with previously saved HTML files named by set number, such as `10182.html`.

```sh
python3 scripts/check_selection.py 10182 10255
```

## Build, test and publish

Use Python 3.12 and Node 24. The build is offline and requires no API key. The browser check uses Playwright as a test dependency.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install --with-deps chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Preview at http://localhost:8000/. Keep the final navigation pass after all page generation. Enable GitHub Actions as the Pages source. Push reviewed changes to main or run **Browser tool · Check and publish** manually. Pull requests only test and build. No scheduled collection or watchdog refresh is needed. Verify the [public comparison](https://coolcode.ca/bricktimeline/) on desktop and mobile. Follow the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) to reconcile the catalogue, guides, repository audit, operations inventory, visitor Worker and sitemap.

LEGO is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this independent site. No affiliation with Rebrickable.
