/**
 * Hastings County tag page (partials/hastings_tag.hbs)
 *
 * Fills each route card from the route's public file in the BOQ.BIKE app
 *   <app>/route-tracks/<rwgps id>.json   (CORS *, the same file the route pages use)
 * so the numbers, gravel share and peppers match the app exactly. Then:
 *   - sorts the cards in each tier from shortest to longest,
 *   - adds the totals to the hero (km, climbing, start towns),
 *   - builds the "Start from town" tiles with the shapes of each town's loops,
 *   - runs the tier chips.
 *
 * Route id: the first ridewithgps.com/routes/<id> link or embed in the post (read through
 * the public Content API that Ghost's search already uses), else the club route whose name
 * matches the post title (worker /club-routes), as on the route pages.
 * Notes: docs/hubs.md
 */
(function () {
  'use strict';

  var find = document.getElementById('ht-find');
  if (!find) return;
  var APP = (find.getAttribute('data-app') || 'https://app.boq.bike').replace(/\/$/, '');
  var WORKER = ['https://api.bayofquinte.bike', 'https://rwgps-route-stats.adam-7e5.workers.dev'];
  var cards = [].slice.call(document.querySelectorAll('.ht-card'));
  var TIER_ORDER = ['rambler', 'adventurer', 'explorer', 'epic'];
  var TIER_LINE = {
    all: 'Sorted from easiest to longest. Every route is free to ride.',
    rambler: 'Rambler: under 100 km and under 6 m of climbing per km.',
    adventurer: 'Adventurer: under 100 km with 6 m or more of climbing per km.',
    explorer: 'Explorer: still being scouted, so expect surprises.',
    epic: 'Epic: 100 km and up.'
  };

  // ── tier chips ─────────────────────────────────────────────────────────
  var chips = [].slice.call(document.querySelectorAll('.ht-chip'));
  var tierLine = document.querySelector('.ht-tierline');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var t = chip.getAttribute('data-tier');
      chips.forEach(function (c) {
        var on = c === chip;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      cards.forEach(function (card) { card.hidden = !(t === 'all' || card.getAttribute('data-tier') === t); });
      if (tierLine && TIER_LINE[t]) tierLine.textContent = TIER_LINE[t];
    });
  });

  // ── helpers ────────────────────────────────────────────────────────────
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
  }
  function json(url) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  // Same rules as the app (boq.bike static/js/difficulty-calculator.js) and route-page.js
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
  // The route's outline as a small SVG (north up, distances kept true with cos(latitude))
  function shape(points, w, h, pad, stroke) {
    if (!points || points.length < 2) return '';
    var step = Math.max(1, Math.floor(points.length / 240));
    var pts = [];
    for (var i = 0; i < points.length; i += step) pts.push(points[i]);
    pts.push(points[points.length - 1]);
    var lat = 0;
    pts.forEach(function (p) { lat += p.y; });
    var k = Math.cos(lat / pts.length * Math.PI / 180);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) {
      var x = p.x * k;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    });
    var s = Math.min((w - 2 * pad) / Math.max(maxX - minX, 1e-6), (h - 2 * pad) / Math.max(maxY - minY, 1e-6));
    var ox = (w - (maxX - minX) * s) / 2, oy = (h - (maxY - minY) * s) / 2;
    var d = pts.map(function (p) {
      return ((p.x * k - minX) * s + ox).toFixed(1) + ',' + (h - ((p.y - minY) * s + oy)).toFixed(1);
    }).join(' ');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" focusable="false"><polyline points="' + d +
      '" fill="none" stroke="currentColor" stroke-width="' + stroke + '" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }

  // ── route ids ──────────────────────────────────────────────────────────
  function idsFromPosts() {
    var search = document.querySelector('script[data-sodo-search][data-key]');
    if (!search) return Promise.resolve({});
    var base = search.getAttribute('data-sodo-search').replace(/\/$/, '');
    var url = base + '/ghost/api/content/posts/?key=' + encodeURIComponent(search.getAttribute('data-key')) +
      '&filter=' + encodeURIComponent('slug:[' + cards.map(function (c) { return c.getAttribute('data-slug'); }).join(',') + ']') +
      '&fields=slug,html&limit=all';
    return json(url).then(function (data) {
      var out = {};
      ((data && data.posts) || []).forEach(function (p) {
        var m = /ridewithgps\.com\/routes\/(\d+)/.exec(p.html || '') || /ridewithgps\.com\/embeds\?[^"']*?\bid=(\d+)/.exec(p.html || '');
        if (m) out[p.slug] = m[1];
      });
      return out;
    });
  }
  function idsFromTitles(missing) {
    if (!missing.length) return Promise.resolve({});
    return json(WORKER[0] + '/club-routes').then(function (data) {
      return data || json(WORKER[1] + '/club-routes');
    }).then(function (data) {
      var routes = (data && data.routes) || [], out = {};
      missing.forEach(function (card) {
        var title = norm(card.getAttribute('data-title'));
        for (var i = 0; i < routes.length; i++) {
          var n = norm(routes[i].name);
          if (n && (n === title || n.indexOf(title) > -1 || title.indexOf(n) > -1)) { out[card.getAttribute('data-slug')] = String(routes[i].id); break; }
        }
      });
      return out;
    });
  }

  // ── fill a card ────────────────────────────────────────────────────────
  function fill(card, id, r) {
    var slug = card.getAttribute('data-slug');
    card._route = r;
    card._km = r.distance_km;
    var facts = card.querySelector('.ht-card-facts');
    facts.querySelector('.km').textContent = Math.round(r.distance_km);
    facts.querySelector('.up').textContent = Math.round(r.elevation_gain_m).toLocaleString('en-CA');
    facts.querySelector('.gr').textContent = (r.unpaved_pct || 0) + '%';
    facts.querySelector('.ht-card-gravel span').style.width = Math.min(100, r.unpaved_pct || 0) + '%';
    var tech = technicalScore(r), icons = '';
    for (var i = 0; i < 5; i++) icons += '<i class="' + (i < tech ? 'pepper' : 'w-pepper') + '"></i>';
    var ic = facts.querySelector('.ht-icons');
    ic.innerHTML = icons;
    ic.setAttribute('aria-label', 'Technical ' + tech + ' of 5');
    facts.hidden = false;
    card.querySelector('.ht-loop').textContent = r.track_type === 'loop' ? 'Loop' : r.track_type === 'out_and_back' ? 'Out and back' : 'Point to point';
    card.querySelector('.ht-card-shape').innerHTML = shape(r.track_points, 120, 90, 6, 2.4);
    var app = card.querySelector('.ht-card-app');
    app.href = APP + '/r/' + id + '?ref=bayofquinte.bike&utm_source=bayofquinte.bike&utm_medium=hastings_tag&utm_content=' + encodeURIComponent(slug);
    app.textContent = 'Turn-by-turn in the app';
    app.classList.add('is-app');
  }

  // ── after all cards: sort, totals, towns ───────────────────────────────
  function finish() {
    var grid = document.querySelector('.ht-grid');
    var sorted = cards.slice().sort(function (a, b) {
      var ta = TIER_ORDER.indexOf(a.getAttribute('data-tier')), tb = TIER_ORDER.indexOf(b.getAttribute('data-tier'));
      if (ta !== tb) return ta - tb;
      return (a._km || 1e9) - (b._km || 1e9);
    });
    sorted.forEach(function (c) { grid.appendChild(c); });

    var withData = cards.filter(function (c) { return c._route; });
    var towns = {};
    cards.forEach(function (c) {
      var t = c.querySelector('.ht-town');
      if (!t) return;
      var key = t.getAttribute('data-town');
      (towns[key] = towns[key] || { name: t.textContent, cards: [] }).cards.push(c);
    });
    var townKeys = Object.keys(towns).sort(function (a, b) { return towns[b].cards.length - towns[a].cards.length || a.localeCompare(b); });

    // Totals only when every route has its file, so the hero never understates them.
    if (withData.length === cards.length && cards.length) {
      var km = 0, up = 0;
      withData.forEach(function (c) { km += c._route.distance_km; up += c._route.elevation_gain_m; });
      setStat('km', Math.round(km).toLocaleString('en-CA'));
      setStat('climb', Math.round(up).toLocaleString('en-CA'));
    }
    if (townKeys.length) setStat('towns', townKeys.length);

    var section = document.querySelector('.ht-towns');
    if (section && townKeys.length) {
      section.querySelector('.ht-town-grid').innerHTML = townKeys.map(function (key) {
        var t = towns[key];
        var shapes = t.cards.map(function (c) { return c._route ? shape(c._route.track_points, 60, 46, 3, 1.8) : ''; }).join('');
        return '<a class="ht-town-tile" href="/tag/' + key + '/"><span class="ht-town-shapes">' + shapes + '</span>' +
          '<span class="ht-town-name"></span><span class="ht-town-count">' + t.cards.length + (t.cards.length === 1 ? ' route' : ' routes') + '</span></a>';
      }).join('');
      [].slice.call(section.querySelectorAll('.ht-town-name')).forEach(function (el, i) { el.textContent = towns[townKeys[i]].name; });
      section.hidden = false;
    }
  }
  function setStat(name, value) {
    var el = document.querySelector('.ht-stat[data-stat="' + name + '"]');
    if (!el) return;
    el.querySelector('dd').textContent = value;
    el.hidden = false;
  }

  // ── go ─────────────────────────────────────────────────────────────────
  function start() {
    idsFromPosts().then(function (ids) {
      var missing = cards.filter(function (c) { return !ids[c.getAttribute('data-slug')]; });
      return idsFromTitles(missing).then(function (more) {
        Object.keys(more).forEach(function (k) { ids[k] = more[k]; });
        return ids;
      });
    }).then(function (ids) {
      return Promise.all(cards.map(function (card) {
        var id = ids[card.getAttribute('data-slug')];
        if (!id) return null;
        return json(APP + '/route-tracks/' + id + '.json').then(function (r) {
          if (r && r.distance_km) fill(card, id, r);
        });
      }));
    }).then(finish, finish);
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
