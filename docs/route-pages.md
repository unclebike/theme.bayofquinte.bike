# Route pages (custom-route.hbs)

A route post is the findable front door for one route. Its job: say what the
ride is like, show each fact once, and hand the visitor to the route's page in
the BOQ.BIKE app, where the map, elevation, cue sheet, GPX and navigation live.

## What the template shows, in order

1. Feature photo, tags, title, "Scouted by" author. No publish age, no reading
   time and no excerpt (the excerpt still feeds cards, search and social).
2. The hand-off card: a static map of the route (from
   `app.boq.bike/api/routes/<id>/map-image?pois=0`) beside the post's own
   `section.route-facts` block, plus "Ride it in the BOQ.BIKE app".
3. The post body (story, photos).
4. "Ready to ride it?" with links to the app and to Ride with GPS, and the
   fine print in a closed `<details>`.
5. Share buttons, "More routes in <primary tag>", member discussion.

## What the post body should hold

- One `section.route-facts` HTML card (Distance, Climbing, Unpaved, Area,
  Start, and a Ride with GPS route link). The template moves it into the
  hand-off card and drops its Ride with GPS paragraph, because the buttons
  cover that. The numbers stay in the server-rendered HTML for search.
- The story and photos.
- Nothing else: no summary sentence repeating the numbers, no old
  `ul.route-stats` card, no Ride with GPS embed, no fine print.
- The internal tag `#route`, which feeds "More routes in ...".
- Template: "Route" in the post settings.

## How the app link is built

The inline script reads the Ride with GPS route id from the first
`ridewithgps.com/routes/<id>` link in the body (or an embed), then points
every `[data-route-app-link]` at `https://app.boq.bike/r/<id>` with
`ref=bayofquinte.bike` and `utm_medium=route_page&utm_content=map|button|footer`.
`/r/<id>` (in the app repo) redirects to the app's route page, whose slug is
made from the Ride with GPS route name and differs from the Ghost slug.
With no id, the card keeps the facts and loses the map; with no facts and no
id, the card is removed.

`assets/js/route-stats.js` (worker stats + Mapbox GL card) is no longer loaded
by this template.
