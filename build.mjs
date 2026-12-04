// Generates en/index.html and hu/index.html from src/template.html + src/i18n/*.json.
// No dependencies:  node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(join(root, 'src/template.html'), 'utf8');

// Time spent with AI-assisted software development, counted from 2022-11-30.
// The page script recomputes it in the browser; this only sets the initial HTML.
function span(now = new Date()) {
  const start = Date.UTC(2022, 10, 30);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let y = now.getFullYear() - 2022;
  let anniv = Date.UTC(2022 + y, 10, 30);
  if (anniv > today) { y--; anniv = Date.UTC(2022 + y, 10, 30); }
  return { y, d: Math.round((today - anniv) / 864e5) };
}

const revenue = { en: '€16,236,972', hu: '16 236 972 €' };

function get(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}

for (const lang of ['en', 'hu']) {
  const t = JSON.parse(readFileSync(join(root, `src/i18n/${lang}.json`), 'utf8'));
  const { y, d } = span();
  t.s2.rev = revenue[lang];
  t.calc = {
    y, d,
    yu: lang === 'hu' ? 'év' : (y === 1 ? t.s1.yearUnit : t.s1.yearsUnit),
    du: lang === 'hu' ? 'nap' : (d === 1 ? t.s1.dayUnit : t.s1.daysUnit),
  };
  t.langs = lang === 'en'
    ? '<b aria-current="true">EN</b> / <a href="../hu/" hreflang="hu" lang="hu" data-lang="hu">HU</a>'
    : '<a href="../en/" hreflang="en" lang="en" data-lang="en">EN</a> / <b aria-current="true">HU</b>';

  const html = template
    .replace(/\{\{json:([\w.]+)\}\}/g, (_, p) => JSON.stringify(get(t, p)))
    .replace(/\{\{([\w.]+)\}\}/g, (_, p) => {
      const v = get(t, p);
      if (v === undefined) throw new Error(`Missing translation key "${p}" for ${lang}`);
      return v;
    });

  mkdirSync(join(root, lang), { recursive: true });
  writeFileSync(join(root, lang, 'index.html'), html);
  console.log(`built ${lang}/index.html`);
}

// Root page: pick a language (saved choice, then browser language) and go there.
writeFileSync(join(root, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>webshop.tech</title>
<link rel="canonical" href="https://webshop.tech/">
<link rel="alternate" hreflang="en" href="https://webshop.tech/en/">
<link rel="alternate" hreflang="hu" href="https://webshop.tech/hu/">
<link rel="alternate" hreflang="x-default" href="https://webshop.tech/">
<noscript><meta http-equiv="refresh" content="0; url=en/"></noscript>
<script>
(function () {
  var l = 'en';
  try { l = localStorage.getItem('lang') || ''; } catch (e) {}
  if (l !== 'en' && l !== 'hu') l = /^hu/i.test(navigator.language || '') ? 'hu' : 'en';
  location.replace(l + '/' + location.hash);
})();
</script>
</head>
<body style="font-family:system-ui,sans-serif">
<p><a href="en/">English</a> · <a href="hu/">Magyar</a></p>
</body>
</html>
`);
console.log('built index.html');
