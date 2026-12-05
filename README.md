# webshop.tech: one-pager

Static, dependency-free one-pager in English and Hungarian. "Architect" style, step by step: scrolling snaps from one state to the next (the hero, each text block, contact, the footer), and the motion between two states plays by itself: a block leaves, the next one comes in fast and settles; at a section change the frame slides away and the next one arrives already carrying its first block. The drafting grid follows the scroll continuously; the page has one colour at a time. One webshop window stays still through the first four sections, and its effects (build-up, client logos, dimension lines, aliens) autoplay. The window builds up on load, shows the client logos, gets measured and is attacked by pixel aliens.

| Slide | Sheet | Content |
|---|---|---|
| Hero | A-00 | Headline; the webshop wireframe builds up on load |
| 1 | A-01 | 20 years / live counter since 2022-11-30; client logos scroll inside the pinned window |
| 2 | A-02 | Finished shop with dimension lines; E2E testing; income count-up; testimonial by Grim Dániel |
| 3 | A-03 | Pixel aliens shot one by one inside the pinned window; AI threat detection |
| 4 | A-04 | "Hi, I'm Gábor Angyal." |
| 5 | A-05 | Write to gabor@webshop.tech (no form) |
| Footer | | Contact, profiles, no-cookies note |

## Layout of the repo

```
index.html            language redirect (saved choice, then browser language)
en/index.html         generated
hu/index.html         generated
assets/css/site.css   all styles
assets/js/site.js     scroll engine, wireframe shop, dimension lines, aliens, counter
assets/img/           logo.svg (light sheets), logo-rev.svg (dark sheets), logo-blue.svg (blue sheets)
assets/fonts/         Inter + IBM Plex Mono, self-hosted (OFL)
src/template.html     page template
src/i18n/en.json      English copy
src/i18n/hu.json      Hungarian copy
build.mjs             template + copy -> en/ and hu/ (and the root redirect)
```

## Working on it

Edit copy in `src/i18n/*.json` and markup in `src/template.html`, then:

```sh
node build.mjs         # regenerates en/index.html, hu/index.html, index.html
python3 -m http.server 8080   # then open http://localhost:8080/
```

The generated HTML is committed, so the repo can be served as-is (GitHub Pages, any static host). No build is needed on the server.
Rebuild when you change copy or the template; that also refreshes the initial value of the "4 years N days" counter
(the browser recalculates it on every visit).

## Notes

- Colors come from the logo: `#191919`, `#005bab`, `#7caad3`, plus white and a pale paper tone (`#f7f9fb`).
- The counter counts from 2022-11-30; the text never names the product that date refers to.
- Pages are canonical at `https://webshop.tech/en/` and `/hu/` (see `<link rel="canonical">` and `hreflang` in `src/template.html`). Change them if the site is served from another address.
- The client logos, the portrait and the favicon are loaded from `webshop.tech/wp-content/uploads/...`, as on the previous site. Copy them into `assets/img/` if that WordPress site goes away.
- No cookies, no analytics, no third-party requests except those images.
- The same step mode runs on phones, with the webshop window pinned under the header. With "reduce motion", steps change without animation.
- The e-mail address is assembled in the browser (not present as plain text in the HTML); `noscript` shows `gabor [at] webshop.tech`.
- Removed with the old site: contact page and form, the Cloudflare Worker, the E2E page, the calendar booking button.
