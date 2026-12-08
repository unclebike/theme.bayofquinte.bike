# Images in the theme

What the theme does with images, why, and which browser features it leans on. Written December 2026.

## What the theme controls and what it doesn't

- **Theme controls:** every image drawn by a template: post/page heroes (`post_feature_img`), cards on the homepage, tag pages and related posts (`loop_feature_img`), the site cover (`site_cover_img`), newer/older thumbnails, tag, author and membership images. All live in `partials/images/`.
- **Ghost controls:** images inside post content (image, gallery and other editor cards). Ghost's renderer writes that markup itself: `srcset` at 600/1000/1600/2400, `loading="lazy"` on every image, width/height set, JPEG/PNG as uploaded, no AVIF. A theme can only style it with CSS.
- **Animated GIFs are never resized or converted** by Ghost: a 1840x2418 GIF feature image is sent as-is (2.9 MB) even for a small card. Use a JPEG still (or a short video card in the post body) instead.

## What the partials do

| Change | Why (measured on the live site, Dec 2026) |
|---|---|
| `<picture>` with an AVIF `<source>` (Ghost's `img_url … format="avif"`), original format as `<img>` fallback | A 537 KB PNG card becomes 37 KB; a 1000px JPEG hero 241 KB → 169 KB. AVIF is Baseline widely available (July 2026); the fallback covers older iOS. |
| Site cover gets a `srcset` and `fetchpriority="high"` on the homepage | It is the homepage's LCP image and was the 2000px original (714 KB) on every screen. A phone now gets the 1000px AVIF (~126 KB). |
| New 1600px size (`xl`), old 2000px is now `xxl` | High-density phones jumped from 1000px straight to the 2000px hero (925 KB). |
| Newer/older, author, tag and membership images use `img_url` sizes | They loaded originals: a 1.2 MB JPEG for a 95–230px thumbnail, now ~17 KB. |
| `sizes="auto, …"` on lazy images | Browser picks the width from the real layout (Chrome 126+, Firefox 150+). Safari ignores `auto` and uses the list after it. Not allowed on eager images, so pinned cards and heroes keep explicit `sizes`. |
| `decoding="async"` on lazy images | Keeps decode off the main thread while scrolling. |

## CSS (end of `assets/css/custom.css`)

- `picture { display: contents }` inside `.global-image` / `.post-image`, so the existing Shoji layout rules for `img` still apply.
- Soft background on `.global-image` while a lazy photo loads.
- Small hover zoom on card photos (mouse only, off for `prefers-reduced-motion`).
- `text-wrap: balance` on captions (Baseline widely available Nov 2026).
- `#ghost-comments-root { min-height: 330px }`: Ghost's comments iframe grows from ~150px to ~335px after it loads and pushed the subscribe box down (CLS 0.186 on a mobile route post).
- Cross-document view transition: the card photo you click morphs into the post's hero. Chrome/Edge 126+ and Safari 18.2+; Firefox just navigates normally. Off for `prefers-reduced-motion`.

## `partials/image_head.hbs`

- **Speculation Rules prefetch** (`moderate`: on hover or touch start). Chromium only; other browsers ignore it. Prefetch only fetches the HTML; prerender was avoided because it runs page scripts and could count page views nobody saw. Note: don't add `"/*\\?*"` style exclusions; in URLPattern an omitted search matches anything, so that pattern excluded every link.
- The small inline script that names the clicked card image and the new hero `boq-hero` (`pageswap` / `pagereveal` events). It does nothing in browsers without `pagereveal`.

## Feature support used (web-features data, Dec 2026)

Safe now: `loading="lazy"`, `fetchpriority`, `srcset`/`sizes`, `<picture>`, AVIF, WebP, `aspect-ratio`, `object-fit`, `:has()`, container queries, `text-wrap: balance`, `display: contents` on picture.
Enhancement only: `sizes="auto"` (no Safari), cross-document view transitions (no Firefox), Speculation Rules (Chromium), scroll-driven animations (Firefox only from 159).
