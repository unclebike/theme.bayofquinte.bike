# Regions and Events hub pages

Both templates load `assets/css/hubs.css` (and nothing else extra), and follow the same rules as the homepage (`home.css`): real figures, dated small multiples, no empty or repeated blocks, balanced headings, tabular numerals, a capped measure.

## Regions (`custom-tags.hbs`, Ghost page template "Tags")

Built from the site's own components so it keeps the brand, top to bottom:
- Intro: page title and excerpt (default lede if none), yellow Join button (utm-tagged `regions_page`), link to the map.
- **Hastings County banner** (`partials/hastings_banner.hbs`): the tag's hero picture shown whole (8:3), so the rider and green chain-dot line read as one graphic, with the Wildly Hastings wordmark (`sponsor_logo` setting or `assets/image/HC-wordmark.svg`) above the line. A deep purple band holds the tagline (tag description), the route count, links (gravel guide, weekend plan, hastings.bike) and the three newest Hastings route posts with their tier.
- **County cards** for PEC, L&A and Northumberland: the original tag cards (icon picture, khaki bar, sage counter) with the counter labelled "routes", plus guide and weekend-plan links. Matched by slug in the template.
- **Route map**: the homepage's map block (`partials/featured_route_embed.hbs`), so home.css is loaded too.
- **Start towns** and **Ride for**: the theme's sage panel of tiles, from fixed slug lists (the old "every other tag" listed Welcome, Events, Recap and Slake Snake as towns). Tiles sit in an even grid and never break a word.
- Join box.

**Route count = route posts**: posts with the county tag AND a tier tag (`rambler`, `adventurer`, `epic`, `explorer`). The tag's own post count includes stories and events. A route post without a tier tag isn't counted.

## Events (`custom-events.hbs`, Ghost page template "Events")

- The page must be **Public** in Ghost, or the content block shows the members box. The lists still show either way.
- Heading, the page's excerpt as the lede, then "See the calendar in the app" (registration, RSVPs, waivers, timing and results stay in the app).
- **Upcoming** = posts with the internal tag `#upcoming` (slug `hash-upcoming`), soonest first. Remove the tag once the event has run. With none, an honest empty state shows (no dates invented).
- The page's own content (signature events, how events work) shows after Upcoming.
- **Past events and recaps** = posts tagged with the events tag (theme setting `tag_for_special_section_3`, default `events`) without `#upcoming`, newest first, up to 20, as a dated list. Dates are publish dates and the page says so. Curate what appears by tagging: a post that isn't an event or recap shouldn't carry the events tag.

## Link tagging

Links from the Events page into the app carry `utm_source=bayofquinte.bike&utm_medium=events_page&utm_content=<slot>` (`hero_calendar`, `hero_join`, `upcoming_empty`), so the app can credit which spot sent a join or RSVP. The shared join box (`partials/join_cta.hbs`) is untagged.
