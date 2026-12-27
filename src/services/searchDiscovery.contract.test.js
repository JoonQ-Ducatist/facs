import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { localizeSeoHtml } from '../../scripts/localize-seo-html.mjs';
import { DISCOVERY_CONTENT } from './discoveryContent.js';

test('public discovery metadata identifies the service without presenting subjective ratings as reviews', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const sitemap = await readFile(new URL('../../public/sitemap.xml', import.meta.url), 'utf8');

  assert.match(html, /"@type": "Organization"[\s\S]*?"legalName": "Tweety and Company"/);
  assert.match(html, /"@type": "WebSite"[\s\S]*?"publisher": \{ "@id": "https:\/\/www\.factsmack\.com\/#organization" \}/);
  assert.match(html, /"@type": "WebApplication"[\s\S]*?"applicationCategory": "SocialNetworkingApplication"/);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /rel="alternate" hreflang="en" href="https:\/\/www\.factsmack\.com\/"/);
  assert.match(html, /rel="alternate" hreflang="ko" href="https:\/\/www\.factsmack\.com\/ko\/"/);
  assert.match(html, /rel="alternate" hreflang="x-default" href="https:\/\/www\.factsmack\.com\/"/);
  assert.doesNotMatch(html, /AggregateRating|FAQPage/);
  assert.match(sitemap, /<loc>https:\/\/www\.factsmack\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/www\.factsmack\.com\/ko\/<\/loc>/);
  assert.equal((sitemap.match(/hreflang="x-default"/g) ?? []).length, 28);
  assert.doesNotMatch(sitemap, /<loc>\/<\/loc>/);
  const robots = await readFile(new URL('../../public/robots.txt', import.meta.url), 'utf8');
  assert.match(robots, /^Sitemap: https:\/\/www\.factsmack\.com\/sitemap\.xml$/m);
  assert.doesNotMatch(robots, /Disallow:\s*\/\s*$/m);
  for (const locale of ['en', 'ko', 'zh', 'es']) {
    const generated = localizeSeoHtml(html, locale);
    const copy = DISCOVERY_CONTENT[locale];
    assert.ok(generated.includes(`<h1>${copy.heading}</h1>`));
    assert.ok(generated.includes(copy.intro));
    assert.ok(generated.includes(copy.faq[0][0]));
    assert.ok(generated.includes(`href="${locale === "en" ? "/" : "/" + locale + "/"}?demo=age`));
    const language = locale === 'zh' ? 'zh-Hans' : locale;
    const url = `https://www.factsmack.com/${locale === 'en' ? '' : `${locale}/`}`;
    assert.ok(generated.includes(`<link rel="canonical" href="${url}"`));
    assert.ok(generated.includes(`<html lang="${language}">`));
    assert.equal((generated.match(/rel="canonical"/g) ?? []).length, 1);
    assert.match(generated, /href="\/ko\/" hreflang="ko"/);
    const schema = JSON.parse(generated.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const page = schema['@graph'].find(node => node['@type'] === 'WebPage');
    assert.equal(page.inLanguage, language);
    assert.equal(page.url, url);
    assert.equal(page.name, copy.title);
    assert.doesNotMatch(generated, /AggregateRating|FAQPage/);
    assert.match(generated, /FFeOqEb78CLf0j4l8dONLwHoHOxFaBgeOQPjZpLSDgQ/);
    assert.match(generated, /jdE7kyHtzGBfSWYDloQTJdbsNvKqMx7H8tFhTTLqKM0/);
  }
  assert.throws(() => localizeSeoHtml(html.replace('<!-- public-discovery:start -->', ''), 'ko'), /Missing SEO template/);
  const authView = await readFile(new URL('../features/auth/AuthEntryView.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(authView, /discovery\.faq\.map|discovery\.intro/);
  assert.match(authView, /About Us/);
});

test('localized photo guides expose static answers, reciprocal language links and matching demos', async () => {
  const origin = 'https://www.factsmack.com';
  const slug = '/guides/how-to-choose-a-profile-photo';
  const paths = { en: slug, ko: `/ko${slug}`, 'zh-Hans': `/zh${slug}`, es: `/es${slug}`, 'x-default': slug };
  const demos = { en: '/?demo=profile&amp;locale=en', ko: '/ko/?demo=profile', 'zh-Hans': '/zh/?demo=profile', es: '/es/?demo=profile' };
  const [sitemap, index, vite, vercel] = await Promise.all(
    ['public/sitemap.xml', 'index.html', 'vite.config.js', 'vercel.json'].map(path => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')),
  );
  const { rewrites } = JSON.parse(vercel);
  for (const [lang, demo] of Object.entries(demos)) {
    const path = paths[lang];
    const html = await readFile(new URL(`../..${path}.html`, import.meta.url), 'utf8');
    assert.ok(html.includes(`<html lang="${lang}">`));
    assert.match(html, /<article>[\s\S]*?<h1>[^<]+<\/h1>/);
    assert.ok(html.includes(`id="profile-practice-link" href="${demo}"`));
    assert.ok(html.includes(`rel="canonical" href="${origin}${path}"`));
    const sitemapEntry = sitemap.split('<url>').find(entry => entry.includes(`<loc>${origin}${path}</loc>`));
    assert.ok(sitemapEntry);
    for (const [alternate, alternatePath] of Object.entries(paths)) {
      const expected = `hreflang="${alternate}" href="${origin}${alternatePath}"`;
      assert.ok(html.includes(expected));
      assert.ok(sitemapEntry.includes(expected));
    }
    const locale = lang === 'zh-Hans' ? 'zh' : lang;
    assert.ok(localizeSeoHtml(index, locale).includes(`href="${path}"`));
    const article = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(article['@type'], 'Article');
    assert.equal(article.inLanguage, lang);
    assert.equal(article.mainEntityOfPage, `${origin}${path}`);
    assert.ok(html.includes(`<h1>${article.headline}</h1>`));
    assert.doesNotMatch(html, /FAQPage|AggregateRating/);
    assert.ok(vite.includes(`'${path.slice(1)}.html'`));
    assert.deepEqual(rewrites.find(entry => entry.source === path), { source: path, destination: `${path}.html` });
  }
});

test('interview guides and profile photos are discoverable in all four locales', async () => {
  const origin = 'https://www.factsmack.com';
  const [sitemap, vite, config] = await Promise.all(
    ['public/sitemap.xml', 'vite.config.js', 'vercel.json'].map(path => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')),
  );
  const { rewrites } = JSON.parse(config);
  const profilePhoto = '/guide-images/professional-profile-portrait.jpg';
  const outfitPhoto = '/guide-images/interview-outfit-light-blazer.jpg';
  for (const prefix of ['', '/ko', '/es', '/zh']) {
    for (const [topic, photo] of [['profile-photo-circle-crop', profilePhoto], ['fix-backlit-portrait', profilePhoto], ['how-to-choose-a-profile-photo', profilePhoto], ['what-to-wear-to-a-job-interview', outfitPhoto]]) {
      const path = `${prefix}/guides/${topic}`;
      const html = await readFile(new URL(`../..${path}.html`, import.meta.url), 'utf8');
      const entry = sitemap.split('<url>').find(value => value.includes(`<loc>${origin}${path}</loc>`));
      assert.ok(entry?.includes(`<image:loc>${origin}${photo}</image:loc>`));
      assert.ok(html.includes(`<link rel="canonical" href="${origin}${path}">`));
      assert.ok(html.includes(`src="${photo}" width="600" height="800" alt="`));
      assert.ok(vite.includes(`'${path.slice(1)}.html'`));
      assert.deepEqual(rewrites.find(route => route.source === path), { source: path, destination: `${path}.html` });
      if (photo === outfitPhoto) assert.ok(html.includes(`id="interview-practice-link" href="${prefix}/?demo=interview`));
    }
  }
  for (const photo of [profilePhoto, outfitPhoto]) {
    const file = await readFile(new URL(`../../public${photo}`, import.meta.url));
    assert.equal(file.readUInt16BE(), 0xffd8);
  }
});


test('first-date guides and demo share the localized question, public image and canonical routes', async () => {
  const image = '/guide-images/first-date-cafe-outfit.jpg';
  const slug = '/guides/what-to-wear-on-a-first-date';
  const origin = 'https://www.factsmack.com';
  const [sitemap, home, demo, config] = await Promise.all(['public/sitemap.xml','index.html','src/features/auth/RatingDemoCard.jsx','vercel.json'].map(file => readFile(new URL('../../' + file, import.meta.url), 'utf8')));
  const rewrites = JSON.parse(config).rewrites;
  for (const [locale, language, prefix] of [['en','en',''], ['ko','ko','/ko'], ['zh','zh-Hans','/zh'], ['es','es','/es']]) {
    const path = prefix + slug;
    const html = await readFile(new URL('../..' + path + '.html', import.meta.url), 'utf8');
    const question = html.match(/class="practice-question"><strong>(.*?)<\/strong>/)[1];
    assert.ok(demo.includes(question));
    assert.ok(html.includes('lang="' + language + '"'));
    assert.ok(html.includes('rel="canonical" href="' + origin + path + '"'));
    assert.ok(html.includes('src="' + image + '"'));
    assert.ok(html.includes('href="' + prefix + '/?demo=date' + (locale === 'en' ? '&amp;locale=en' : '') + '"'));
    const entry = sitemap.split('<url>').find(value => value.includes('<loc>' + origin + path + '</loc>'));
    assert.ok(entry.includes('<image:loc>' + origin + image + '</image:loc>'));
    for (const [l,p] of [['en',''], ['ko','/ko'], ['zh-Hans','/zh'], ['es','/es'], ['x-default','']]) {
      assert.ok(entry.includes('hreflang="' + l + '" href="' + origin + p + slug + '"'));
      assert.ok(html.includes('hreflang="' + l + '" href="' + origin + p + slug + '"'));
    }
    assert.ok(localizeSeoHtml(home,locale).includes('href="' + path + '"'));
    assert.deepEqual(rewrites.find(route => route.source === path), {source:path,destination:path+'.html'});
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema.inLanguage, language);
    assert.equal(schema.mainEntityOfPage, origin + path);
  }
  const file = await readFile(new URL('../../public'+image,import.meta.url));
  assert.equal(file.readUInt16BE(),0xffd8);
});
