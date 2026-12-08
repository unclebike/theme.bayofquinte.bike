/**
 * Route page (custom-route.hbs)
 *
 * Builds the route card and the "preview of the app" sections from the
 * route's public data file in the BOQ.BIKE app:
 *   https://app.boq.bike/route-tracks/<rwgps id>.json   (public routes, CORS *)
 * so the website shows exactly what the app shows (same numbers, same donut
 * and pepper rules), and every section links into that route in the app via
 *   https://app.boq.bike/r/<rwgps id>?ref=bayofquinte.bike&utm_content=<slot>
 *
 * Route id: the first ridewithgps.com/routes/<id> link or embed in the post,
 * else the club route whose name matches the post title (worker /club-routes).
 * If the app has no public file for the route (members-only), the old worker
 * stats card is shown instead.
 *
 * The join box (the club offer) gets this route's tightest run of turns from
 * the same file, and "Next group ride on this route" from
 *   https://app.boq.bike/api/routes/<rwgps id>/next-ride   (CORS *, counts only)
 *
 * Notes: docs/route-pages.md
 */
(function () {
  'use strict';

  var APP = 'https://app.boq.bike';
  var WORKER = ['https://api.bayofquinte.bike', 'https://rwgps-route-stats.adam-7e5.workers.dev'];
  var MAPBOX_JS = 'https://api.mapbox.com/mapbox-gl-js/v3.0.1/mapbox-gl.js';
  var MAPBOX_TOKEN = 'pk.eyJ1IjoidGlsbGV5IiwiYSI6IlFhX1ZUYm8ifQ.Dr4lrivYwl5ZTnuAdMqzVg';
  var MAPBOX_STYLE = 'mapbox://styles/tilley/cl0sia1dj000u14nmil6oqaox?v=2';
  var LINE = 'hsl(8, 75%, 60%)';

  var TIERS = {
    rambler: 'under 6 m of climbing per km, under 100 km',
    adventurer: '6 m or more of climbing per km, under 100 km',
    epic: '100 km or more',
    explorer: 'not fully scouted yet'
  };
  var POI_ICONS = { food: '🍴', coffee: '☕', winery: '🍷', brewery: '🍺', aid_station: '⛑️', camping: '⛺', water: '💧', bike_shop: '🔧', restroom: '🚻', viewpoint: '👀', parking: '🅿️', lodging: '🛏️', swimming: '🏊' };

  var root = document.querySelector('.route-page .post-content');
  var slot = root && root.querySelector('.route-stats-placeholder');
  if (!slot) return;

  // ── helpers ────────────────────────────────────────────────────────────
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function humanize(s) {
    s = String(s || '').replace(/_/g, ' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // utm_content is <ghost slug>-<slot>, the convention the app records at join (boq.bike PR #114)
  var POST_SLUG = (location.pathname.split('/').filter(Boolean)[0] || 'route');
  function appUrl(id, slotName) {
    return APP + '/r/' + id + '?ref=bayofquinte.bike&utm_source=bayofquinte.bike&utm_medium=route_page&utm_content=' + encodeURIComponent(POST_SLUG + '-' + slotName);
  }
  function km(m) { return (m / 1000).toFixed(1); }

  // Same rules as the app (boq.bike static/js/difficulty-calculator.js)
  function technicalScore(r) {
    var base = { casual: 1, easy: 2, moderate: 3, hard: 4 }[r.difficulty];
    if (base == null) base = r.terrain === 'climbing' ? 3 : 2;
    var score = base + (r.terrain === 'climbing' ? 1 : 0);
    var unpavedKm = r.unpaved_pct > 0 ? (r.unpaved_pct / 100) * r.distance_km : 0;
    var climbingOrHard = r.terrain === 'climbing' || r.difficulty === 'hard';
    if (r.surface === 'paved') score = Math.min(score, 1);
    else if (r.surface === 'mostly_paved') score = Math.min(score, unpavedKm < 1 ? 1 : 2);
    else if (r.surface === 'mixed_surfaces') score = unpavedKm < 1 ? Math.min(score, 2) : (climbingOrHard ? score : Math.min(score, 3));
    else if (r.surface === 'mostly_unpaved') score = climbingOrHard ? score : Math.min(score, 3);
    else if (r.surface === 'unknown') score = Math.max(score, 3);
    return Math.round(Math.min(5, Math.max(1, score)));
  }
  function effortScore(r) {
    if (!r.distance_km) return 1;
    var g = r.elevation_gain_m / r.distance_km;
    return g < 5 ? 1 : g < 10 ? 2 : g < 15 ? 3 : g < 20 ? 4 : 5;
  }
  function icons(n, on, off) {
    var h = '';
    for (var i = 0; i < 5; i++) h += '<span class="' + (i < n ? on : off) + '"></span>';
    return h;
  }

  function tierFromTags() {
    var links = document.querySelectorAll('.route-page .post-tags a');
    for (var i = 0; i < links.length; i++) {
      var t = links[i].textContent.trim().toLowerCase();
      if (TIERS[t]) return { name: links[i].textContent.trim(), rule: TIERS[t] };
    }
    return null;
  }

  // Elevation as an SVG path, x by distance, y by height
  function profile(points, w, h, from, to) {
    var D = points[points.length - 1].d || 1;
    var lo = Infinity, hi = -Infinity;
    points.forEach(function (p) { if (p.e < lo) lo = p.e; if (p.e > hi) hi = p.e; });
    var span = Math.max(hi - lo, 1);
    var out = [];
    points.forEach(function (p) {
      if (from != null && (p.d < from || p.d > to)) return;
      out.push((p.d / D * w).toFixed(1) + ',' + (h - 2 - (p.e - lo) / span * (h - 4)).toFixed(1));
    });
    return out.join(' ');
  }

  // ── route id ───────────────────────────────────────────────────────────
  function idFromPost() {
    var a = root.querySelector('a[href*="ridewithgps.com/routes/"]');
    var m = a && a.href.match(/routes\/(\d+)/);
    if (m) return m[1];
    var f = root.querySelector('iframe[src*="ridewithgps.com/embeds"]');
    m = f && f.src.match(/[?&]id=(\d+)/);
    return m ? m[1] : null;
  }
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
  }
  function fetchWorker(path) {
    return fetch(WORKER[0] + path).then(function (r) {
      return r.ok ? r : fetch(WORKER[1] + path);
    }, function () { return fetch(WORKER[1] + path); });
  }
  function idFromTitle() {
    var title = norm((document.querySelector('.route-page .post-title') || {}).textContent);
    if (!title) return Promise.resolve(null);
    return fetchWorker('/club-routes').then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      var routes = (data && data.routes) || [];
      for (var i = 0; i < routes.length; i++) {
        var n = norm(routes[i].name);
        if (n === title || n.indexOf(title) > -1 || title.indexOf(n) > -1) return String(routes[i].id);
      }
      return null;
    }).catch(function () { return null; });
  }

  // ── map (lazy Mapbox GL, same style as before) ─────────────────────────
  var mapboxPromise = null;
  function loadMapbox() {
    if (window.mapboxgl) return Promise.resolve();
    if (!mapboxPromise) {
      mapboxPromise = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = MAPBOX_JS; s.async = true; s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return mapboxPromise;
  }
  function drawMap(el, r, link) {
    var coords = r.track_points.map(function (p) { return [p.x, p.y]; });
    var b = r.bounds;
    var bounds = b && b.sw && b.ne ? [[b.sw[1], b.sw[0]], [b.ne[1], b.ne[0]]] : null;
    var start = function () {
      loadMapbox().then(function () {
        window.mapboxgl.accessToken = MAPBOX_TOKEN;
        var map = new window.mapboxgl.Map({
          container: el, style: MAPBOX_STYLE, bounds: bounds, fitBoundsOptions: { padding: 30 },
          attributionControl: false, scrollZoom: false, cooperativeGestures: true
        });
        map.addControl(new window.mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
        map.on('load', function () {
          map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } } });
          map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': LINE, 'line-width': 4 } });
        });
      }).catch(function () { el.classList.add('route-map-failed'); });
    };
    var open = document.createElement('a');
    open.className = 'route-map-link';
    open.href = link;
    open.textContent = 'Open in the app';
    el.appendChild(open);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { io.disconnect(); start(); }
      }, { rootMargin: '200px' });
      io.observe(el);
    } else {
      start();
    }
  }

  // ── render ─────────────────────────────────────────────────────────────
  function renderCard(id, r) {
    var tier = tierFromTags();
    var rate = r.distance_km ? r.elevation_gain_m / r.distance_km : 0;
    var paved = Math.max(0, 100 - (r.unpaved_pct || 0));
    var eff = effortScore(r), tech = technicalScore(r);
    var spark = '<svg class="rc-spark" viewBox="0 0 64 16" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + profile(r.track_points, 64, 16) + '" fill="none" stroke="currentColor" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>';
    var loop = r.track_type === 'loop' ? 'loop' : r.track_type === 'out_and_back' ? 'out and back' : 'distance';

    slot.innerHTML =
      '<div class="route-card">' +
        '<div class="route-card-map"></div>' +
        '<div class="route-card-panel">' +
          (tier ? '<p class="rc-tier"><b>' + esc(tier.name) + '</b><span>' + esc(tier.rule) + '</span></p>' : '') +
          '<dl class="rc-nums">' +
            '<div><dd>' + km(r.distance_m) + '<small>km</small></dd><dt>' + loop + '</dt></div>' +
            '<div><dd>' + Math.round(r.elevation_gain_m) + '<small>m</small></dd><dt>climbing</dt>' + spark + '</div>' +
            '<div><dd>' + rate.toFixed(1) + '<small>m/km</small></dd><dt>climb rate</dt></div>' +
          '</dl>' +
          '<div class="rc-surface">' +
            '<div class="rc-bar" role="img" aria-label="' + paved + '% paved, ' + (r.unpaved_pct || 0) + '% unpaved"><span style="width:' + paved + '%"></span><span style="width:' + (100 - paved) + '%"></span></div>' +
            '<div class="rc-bar-labels"><span>' + paved + '% paved</span><span>' + (100 - paved) + '% gravel and trail</span></div>' +
          '</div>' +
          '<div class="rc-rates">' +
            '<div class="rc-rate"><p>Effort<span>' + esc(humanize(r.difficulty)) + ' and ' + esc(String(r.terrain || '').replace(/_/g, ' ')) + '</span></p><div class="rc-icons" role="img" aria-label="Effort ' + eff + ' of 5">' + icons(eff, 'donut', 'white-donut') + '</div></div>' +
            '<div class="rc-rate"><p>Technical<span>' + esc(humanize(r.surface)) + '</span></p><div class="rc-icons" role="img" aria-label="Technical ' + tech + ' of 5">' + icons(tech, 'pepper', 'white-pepper') + '</div></div>' +
          '</div>' +
          '<div class="rc-actions">' +
            '<a class="global-button rc-primary" href="' + appUrl(id, 'button') + '">Ride this with the club</a>' +
            '<a class="rc-lock" href="' + appUrl(id, 'rwgps') + '"><span aria-hidden="true">🔒</span> Ride with GPS</a>' +
            '<a class="rc-lock" href="' + appUrl(id, 'gpx') + '"><span aria-hidden="true">🔒</span> GPX</a>' +
            '<p class="rc-note">Free club, one Ride with GPS login: the file and turn-by-turn are yours.</p>' +
          '</div>' +
        '</div>' +
      '</div>';
    slot.classList.add('is-loaded');
    drawMap(slot.querySelector('.route-card-map'), r, appUrl(id, 'map'));
  }

  function renderSections(id, r) {
    var target = root.querySelector('[data-route-sections]');
    if (!target) return;
    var html = '';
    var pts = r.track_points || [];

    if (pts.length > 1) {
      var W = 600, H = 140, climbs = '', ticks = '';
      (r.climbs || []).forEach(function (c) {
        climbs += '<polyline points="' + profile(pts, W, H, c.startDistance, c.endDistance) + '" fill="none" stroke="#EF7B6D" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/>';
      });
      var total = r.distance_m / 1000, step = total > 120 ? 50 : total > 60 ? 20 : 10;
      for (var k = 0; k <= total; k += step) ticks += '<span style="left:' + (k / total * 100).toFixed(1) + '%">' + k + ' km</span>';
      var line = profile(pts, W, H);
      var big = (r.climbs || []).slice().sort(function (a, b) { return b.elevationGain - a.elevationGain; })[0];
      var caption = big
        ? (r.climbs.length === 1 ? 'One climb' : r.climbs.length + ' climbs') + '. The biggest starts at km ' + km(big.startDistance) + ': ' + km(big.length) + ' km and ' + Math.round(big.elevationGain) + ' m up' +
          // GPS spikes can report pitches of several hundred percent; leave those out
          (big.maxGradient > 0 && big.maxGradient <= 30 ? ', steepest pitch ' + Math.round(big.maxGradient) + '%.' : '.')
        : 'No sustained climbs.';
      html +=
        '<section class="rp-panel rp-elev">' +
          '<div class="rp-head"><h2>Where the climbing is</h2><span class="rp-count">' + Math.round(r.elevation_gain_m) + ' m</span></div>' +
          '<svg class="rp-elev-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Elevation profile">' +
            '<polygon points="0,' + H + ' ' + line + ' ' + W + ',' + H + '" fill="rgba(255,255,255,.18)"/>' +
            '<polyline points="' + line + '" fill="none" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>' + climbs +
          '</svg>' +
          '<div class="rp-ticks">' + ticks + '</div>' +
          '<p class="rp-caption">' + caption + '</p>' +
          '<a class="rp-more" href="' + appUrl(id, 'elevation') + '">Scrub the profile against the map in the app</a>' +
        '</section>';
    }

    var pois = r.points_of_interest || [];
    if (pois.length) {
      html +=
        '<section class="rp-panel rp-pois">' +
          '<div class="rp-head"><h2>Along the route</h2><span class="rp-count">' + pois.length + '</span></div>' +
          '<ul class="rp-list">' + pois.slice(0, 4).map(function (p) {
            return '<li><span class="rp-ico" aria-hidden="true">' + (POI_ICONS[p.type] || '📍') + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(humanize(p.type)) + '</small></span></li>';
          }).join('') + '</ul>' +
          '<a class="rp-more" href="' + appUrl(id, 'stops') + '">' + (pois.length > 4 ? 'See all ' + pois.length + ' stops on the map' : 'See the stops on the map') + '</a>' +
        '</section>';
    }

    var cues = r.course_points || [];
    if (cues.length) {
      html +=
        '<section class="rp-panel rp-cues">' +
          '<div class="rp-head"><h2>Turn-by-turn</h2><span class="rp-count">' + cues.length + '</span></div>' +
          '<ul class="rp-list">' + cues.slice(0, 4).map(function (c) {
            var arrow = /left/i.test(c.t) ? '↰' : /right/i.test(c.t) ? '↱' : '↑';
            return '<li><span class="rp-ico" aria-hidden="true">' + arrow + '</span><span>' + esc(c.n) + '</span><small>' + km(c.d) + ' km</small></li>';
          }).join('') + '</ul>' +
          '<div class="rp-fade"></div>' +
          '<a class="global-button rp-cta" href="' + appUrl(id, 'cues') + '">Follow all ' + cues.length + ' turns on your phone or Karoo</a>' +
          '<p class="rp-note">Free when you join the club, with the GPX download.</p>' +
        '</section>';
    }

    target.innerHTML = html;
  }

  // ── the offer: this route's tightest run of turns ─────────────────────
  // The run of turns most packed into 2 km (leaving out the first and last km,
  // where every route turns out of a car park). Three or more, or nothing.
  var NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  function turnRun(r) {
    var end = r.distance_m || 0;
    var turns = (r.course_points || []).filter(function (c) {
      return /left|right/i.test((c.t || '') + ' ' + (c.n || '')) && c.d > 1000 && c.d < end - 1000;
    });
    var best = null;
    for (var i = 0, j = 0; i < turns.length; i++) {
      while (turns[i].d - turns[j].d > 2000) j++;
      var n = i - j + 1;
      if (!best || n > best.n) best = { n: n, from: turns[j].d, to: turns[i].d };
    }
    return best && best.n >= 3 ? best : null;
  }
  function renderTurns(r) {
    var el = root.querySelector('[data-route-turns]');
    var run = turnRun(r);
    if (!el || !run) return;
    el.textContent = ', so the ' + (NUM_WORDS[run.n] || run.n) + ' turns packed between kilometres ' + km(run.from) + ' and ' + km(run.to) + " don't send you the long way round";
  }

  // ── next group ride on this route (app: /api/routes/<id>/next-ride) ────
  function rideDay(ride) {
    var p = String(ride.start_date).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function rideDate(ride) {
    var d = rideDay(ride);
    var day = isNaN(d) ? ride.start_date : d.toLocaleDateString('en-CA', { weekday: 'long', day: 'numeric', month: 'long' });
    return day + (ride.start_time ? ', ' + ride.start_time : '');
  }
  // A small calendar leaf with the ride's own day, in place of an emoji with someone else's date on it
  function rideLeaf(ride) {
    var d = rideDay(ride);
    if (isNaN(d)) return '<span class="rp-ico" aria-hidden="true">🚲</span>';
    return '<span class="rp-ico rp-leaf" aria-hidden="true"><small>' + d.toLocaleDateString('en-CA', { month: 'short' }).replace('.', '') + '</small>' + d.getDate() + '</span>';
  }
  function renderNextRide(id) {
    var el = root.querySelector('[data-route-next-ride]');
    if (!el) return;
    fetch(APP + '/api/routes/' + id + '/next-ride').then(function (res) {
      if (!res.ok) throw new Error('no next-ride');
      return res.json();
    }).then(function (data) {
      var ride = data && data.ride;
      var link = function (path, slotName) {
        return APP + path + '?ref=bayofquinte.bike&utm_source=bayofquinte.bike&utm_medium=route_page&utm_content=' + encodeURIComponent(POST_SLUG + '-' + slotName);
      };
      if (ride) {
        var going = ride.going || 0;
        el.innerHTML =
          '<section class="rp-panel rp-ride">' +
            '<div class="rp-head"><h3>Next group ride on this route</h3>' + (going ? '<span class="rp-count">' + going + ' going</span>' : '') + '</div>' +
            '<ul class="rp-list"><li>' + rideLeaf(ride) + '<span><b>' + esc(rideDate(ride)) + '</b>' + (ride.location ? '<small>' + esc(ride.location) + '</small>' : '') + '</span></li></ul>' +
            '<a class="rp-more" href="' + link(ride.path, 'ride') + '">' + (going ? 'Add your name in the app' : 'Be the first to add your name') + '</a>' +
          '</section>';
      } else {
        el.innerHTML =
          '<section class="rp-panel rp-ride is-empty">' +
            '<div class="rp-head"><h3>Next group ride on this route</h3></div>' +
            '<p class="rp-caption">Nothing on the calendar for this one yet. Adam and Laura lead club rides through 2027, and they go up in the app as soon as they\'re set.</p>' +
            '<a class="rp-more" href="' + link('/events/', 'rides') + '">See the ride calendar</a>' +
          '</section>';
      }
      el.hidden = false;
    }).catch(function () { /* app not answering: leave the slot out, never claim there's no ride */ });
  }

  function wireLinks(id) {
    document.querySelectorAll('[data-route-app-link]').forEach(function (a) {
      a.href = appUrl(id, a.getAttribute('data-route-app-link'));
    });
  }

  // Members-only routes have no public file: show the worker's card instead
  function workerCard(id) {
    var tier = tierFromTags();
    var q = '?id=' + id + (tier ? '&level=' + encodeURIComponent(tier.name) : '');
    return fetchWorker('/route-stats' + q).then(function (res) { return res.ok ? res.text() : null; }).then(function (html) {
      if (!html) return;
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      var card = tmp.firstElementChild;
      if (!card) return;
      card.querySelectorAll('.route-map').forEach(function (m) { m.remove(); });
      slot.innerHTML = '';
      slot.appendChild(card);
      slot.classList.add('is-loaded');
    }).catch(function () {});
  }

  var direct = idFromPost();
  (direct ? Promise.resolve(direct) : idFromTitle()).then(function (id) {
    if (!id) { slot.classList.add('is-empty'); return; }
    wireLinks(id);
    renderNextRide(id);
    return fetch(APP + '/route-tracks/' + id + '.json').then(function (res) {
      var type = res.headers.get('Content-Type') || '';
      if (!res.ok || type.indexOf('json') === -1) throw new Error('no public route file');
      return res.json();
    }).then(function (r) {
      renderCard(id, r);
      renderSections(id, r);
      renderTurns(r);
    }).catch(function () { return workerCard(id); });
  });
})();
