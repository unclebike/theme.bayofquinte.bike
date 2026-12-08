# Homepage route map preview image

The homepage shows a still picture of the route map (`assets/images/route-map-preview-1600.webp`
and `-800.webp`) and only loads the live Mapbox map when someone clicks it. Refresh the picture
when the route library changes enough to notice.

How it was made (2026-12-08): open the live map page in a headless browser, turn off the POI
layer, hide the filter panel and POI chips, fit the view to the routes, screenshot at 2x, crop and
save as WebP.

```js
// node make-preview.js  (needs Playwright with Chromium)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 600 }, deviceScaleFactor: 2 });
  await p.goto('https://boq.bike/api/routes/explore/map?org=boq&site=https://bayofquinte.bike&icons=https://boq.bike&style=mapbox://styles/tilley/cl0sia1dj000u14nmil6oqaox', { waitUntil: 'networkidle' });
  await p.waitForTimeout(4000);
  await p.click('#poi-bar .poi-chip:first-child');            // POIs off
  await p.evaluate(() => {
    document.getElementById('poi-bar').style.display = 'none';
    document.getElementById('filter-panel').style.display = 'none';
    document.querySelectorAll('.mapboxgl-ctrl-top-right').forEach(e => e.style.display = 'none');
    map.setPadding({ top: 0, left: 0, right: 0, bottom: 0 });
    map.fitBounds([[-78.15, 43.88], [-76.95, 44.72]], { padding: 20, animate: false });
  });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: 'map-preview.png' });
  await b.close();
})();
```

Then crop `(240, 0, 2400, 1200)`, resize to 1600×889 and 800×444, and save as WebP at quality ~70.
Keep the Mapbox logo in the picture and the "© Mapbox © OpenStreetMap" line under it.
