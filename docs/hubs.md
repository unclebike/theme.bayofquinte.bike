# Regions and Events hub pages

Both templates load `assets/css/hubs.css` (and nothing else extra), and follow the same rules as the homepage (`home.css`): real figures, dated small multiples, no empty or repeated blocks, balanced headings, tabular numerals, a capped measure.

## Regions (`custom-tags.hbs`, Ghost page template "Tags")

- Heading and lede come from the page's title and excerpt. With no excerpt the theme shows a default lede. Page content, if any, shows under it.
- Hastings County keeps its own banner at the top: the original purple "Wildly Hastings, Authentic" styling (`.hero-sponsor-*` in custom.css, wordmark from the `sponsor_logo` setting or `assets/image/HC-wordmark.svg`), now with its real route count and its three newest route posts.
- Then one card for each other county tag: `prince-edward-county`, `lennox-addington-county`, `northumberland-county`, ordered by name.
- **Route count = route posts**, i.e. posts with the county tag AND a tier tag (`rambler`, `adventurer`, `epic`, `explorer`). The tag's own post count includes event posts and stories, so it overstated routes (Hastings showed "16+" for 12 routes). A route post without a tier tag won't be counted: tag it.
- The card lists up to four route posts (featured first, then newest) by name.
- Guide, weekend-plan and tours links are matched by county slug in the template. If a page slug changes, update it there.
- **Start towns** and **Ride for** are fixed lists of tag slugs. The old template showed "every other tag", which put Welcome, Events, Recap and Slake Snake under "Villages, Towns, Cities" and repeated the counties. Add a new town's slug to the list when it gets routes.

## Events (`custom-events.hbs`, Ghost page template "Events")

- The page must be **Public** in Ghost, or the content block shows the members box. The lists still show either way.
- Heading, the page's excerpt as the lede, then "See the calendar in the app" (registration, RSVPs, waivers, timing and results stay in the app).
- **Upcoming** = posts with the internal tag `#upcoming` (slug `hash-upcoming`), soonest first. Remove the tag once the event has run. With none, an honest empty state shows (no dates invented).
- The page's own content (signature events, how events work) shows after Upcoming.
- **Past events and recaps** = posts tagged with the events tag (theme setting `tag_for_special_section_3`, default `events`) without `#upcoming`, newest first, up to 20, as a dated list. Dates are publish dates and the page says so. Curate what appears by tagging: a post that isn't an event or recap shouldn't carry the events tag.

## Link tagging

Links from the Events page into the app carry `utm_source=bayofquinte.bike&utm_medium=events_page&utm_content=<slot>` (`hero_calendar`, `hero_join`, `upcoming_empty`), so the app can credit which spot sent a join or RSVP. The shared join box (`partials/join_cta.hbs`) is untagged.
