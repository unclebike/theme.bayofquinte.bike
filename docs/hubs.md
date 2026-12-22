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

## Hastings County tag page (/tag/hastings-county/)

`tag.hbs` hands the hastings-county tag to `partials/hastings_tag.hbs` (other tags keep the
normal archive). Built from the mock-up Adam approved on 2026-12-08. Order: full-width Wildly
Hastings hero with totals, map, tier chips and route cards (`partials/hastings_route_card.hbs`),
start-town tiles, the "Made with Hastings County" band, stories and events, and the app panel.
Every app link is tagged `utm_medium=hastings_tag` with `utm_content` naming the spot (or the
route's slug on route cards).

- Route numbers, gravel share, peppers and the route outlines come from the app's public
  `/route-tracks/<id>.json` files, read by `assets/js/hastings-tag.js` (same rules as the
  route pages). The route id is the first ridewithgps.com/routes link in the post (read through
  the public Content API Ghost's search uses), else the club route whose name matches the title.
  Without JavaScript the cards still show photo, tier, name and town and link to the post.
- Hero totals for km and climbing only appear when every route loaded, so they never undercount.
- The map is a still picture (`assets/images/hastings-map-1600.webp` and `-800.webp`): a Mapbox
  Static Images render of the Hastings routes in the site's map style, made 2026-12-08. Redraw
  it when Hastings routes are added. The app panel picture is `assets/images/app-route-preview.webp`
  (Boonie Boon in the app, phone width).
- Town tiles use the same town tags as the Regions page (stirling, tweed, read, quinte-west,
  belleville, tyendinaga).

## Quinte West tag page (/tag/quinte-west/)

Quinte West is a separated city, outside Hastings County's tourism remit, so it is its own region
(added 2026-12-08 for outreach to the city). The page is **plain on purpose**: the normal archive
header from `tag.hbs`, then `partials/quinte_west_tag.hbs`, built from the site's loop and headings
only. Adam: don't overdo the look yet, because the full treatment (like Hastings) is what we pitch.

- Route posts = tag `quinte-west` AND a tier tag. A route gets the tag when it starts in the city
  or rides 10 km or more inside it (checked against the OpenStreetMap city boundary). On
  2026-12-08 that was Up the Oaks, Steep the Tea, Cow Country, Ridge to Ridge, Lay of the Land,
  Hella Hastings 350, plus Grazzle Dazzle (tagged earlier; it starts at Goodrich-Loomis and is
  under 3 km inside).
- "More Quinte West routes in the club" is a fixed list of Ride with GPS club routes with no post
  yet, linking to the app's `/r/<id>`. Edit it when one gets a post or the club changes.
- On /regions/ Quinte West is a fifth region card and is no longer a start-town tile.
- The Hastings route cards skip the Quinte West town on Ridge to Ridge (it rides through the city
  but starts north of Belleville), so the Hastings start-town tiles don't change.
