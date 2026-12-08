# Route pages (custom-route.hbs)

A route post is the findable front door for one route, and the whole page is
built to lead into that route's page in the BOQ.BIKE app (app.boq.bike). Each
section shows something real from the app and links into it. Nothing a
visitor could read before is hidden; only the actions (GPX, Ride with GPS,
navigation) ask them to join, the same as in the app.

## Page, top to bottom

1. Feature photo, tags, title, "Scouted by" author, excerpt. No publish age or
   reading time on a route.
2. The route card (`assets/js/route-page.js`): interactive Mapbox map in the
   club style, and one sage panel with the tier and what it means, distance /
   climbing (with sparkline) / climb rate, a paved vs gravel bar, effort
   donuts and technical peppers with their words, and the actions: "Ride this
   with the club" plus locked Ride with GPS and GPX.
3. The story from the post body.
4. Preview sections, each ending in a link into the app: where the climbing
   is (elevation profile, climbs in coral), along the route (first 4 stops),
   turn-by-turn (first turns, fading out).
5. The khaki join box: one club offer, said plainly (the front-door plan's
   "The offer": what you get, the one catch, one Join button). The script
   adds this route's tightest run of turns to the sentence ("the six turns
   packed between kilometres 35.9 and 37.2") when there are 3 or more within
   2 km, leaving out the first and last km. Below it, "Next group ride on
   this route" in the same sage panel as the previews: date, start place,
   riders going, link to the event in the app; or, with no ride set, a
   quieter panel pointing to the ride calendar. If the app doesn't answer,
   the slot stays out (it never says "no ride" on a guess). Then the fine
   print, folded (same wording the posts used to carry).
6. Share, "More routes in <primary tag>" (internal tag `#route`).
   The email subscribe box and member comments are hidden on route pages so
   the club is the only ask.

## Data

`route-page.js` reads `https://app.boq.bike/route-tracks/<id>.json` (public
routes only, CORS `*`), the same file the app's route page uses. Donut and
pepper counts use the app's rules (boq.bike `static/js/difficulty-calculator.js`);
the words are the app's: Technical = surface, Effort = difficulty and terrain.
Tier text comes from the post's tier tag.

Route id: the first `ridewithgps.com/routes/<id>` link or embed in the body,
else the club route whose name matches the post title (worker `/club-routes`).
Members-only routes have no public file, so the old worker stats card
(`api.bayofquinte.bike/route-stats`) is shown instead, without its map.

App links go to `https://app.boq.bike/r/<id>` (redirects to the app's route
page; the app's slugs differ from Ghost's) with `ref=bayofquinte.bike`,
`utm_medium=route_page` and `utm_content` = `<ghost slug>-<slot>`, slot being
button, rwgps, gpx, map, elevation, stops or cues. The join box's button
goes to `<app_url>/join/` with `utm_content=<ghost slug>-join`; the group
ride links use the slots `ride` (an event page) and `rides` (the calendar).

Next group ride: `https://app.boq.bike/api/routes/<id>/next-ride` (boq.bike
PR #115; public, CORS `*`, 5-minute cache, a count of riders going and no
names).

## What the post body should hold

The story and photos only. No summary sentence of the numbers, no
`route-facts` block, no old `ul.route-stats` card, no Ride with GPS embed, no
fine print: the template shows all of that once. Add the internal tag
`#route` and set Template = Route.

`assets/js/route-stats.js` is no longer loaded by this template.
