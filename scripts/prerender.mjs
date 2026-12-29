/* global process, console */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const SSR_DIR = path.resolve(ROOT_DIR, 'dist-ssr');
const SITE_ORIGIN = 'https://avezun.com';

const PUBLIC_ROUTES = ['/', '/pricing', '/privacy', '/terms'];

function findLatinFontHref(distAssetsDir) {
  if (!fs.existsSync(distAssetsDir)) {
    return null;
  }
  const files = fs.readdirSync(distAssetsDir);
  const match = files.find(
    (file) =>
      file.startsWith('inter-latin-wght-normal') && file.endsWith('.woff2'),
  );
  return match ? `/assets/${match}` : null;
}

function findServerEntry(ssrDir) {
  const candidates = fs.readdirSync(ssrDir);
  const entry = candidates.find(
    (file) => file.startsWith('entry-prerender') && /\.(m?js)$/.test(file),
  );
  if (!entry) {
    throw new Error(`Could not locate entry-prerender bundle in ${ssrDir}`);
  }
  return path.join(ssrDir, entry);
}

function buildSitemapXml(routes) {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = routes
    .map((route) => {
      const loc = `${SITE_ORIGIN}${route}`;
      const priority = route === '/' ? '1.0' : route === '/pricing' ? '0.9' : '0.4';
      return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

async function run() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing built template at ${templatePath}`);
  }

  let template = fs.readFileSync(templatePath, 'utf8');
  const fontHref = findLatinFontHref(path.join(DIST_DIR, 'assets'));
  const fontPreloadTag = fontHref
    ? `<link rel="preload" as="font" type="font/woff2" crossorigin href="${fontHref}" />`
    : '';
  template = template.replace('<!--app-font-preload-->', fontPreloadTag);

  const serverEntryPath = findServerEntry(SSR_DIR);
  const { renderRoute } = await import(pathToFileURL(serverEntryPath).href);

  for (const route of PUBLIC_ROUTES) {
    const { appHtml, headHtml } = await renderRoute(route);
    let pageHtml = template.replace('<!--app-html-->', appHtml);

    if (headHtml) {
      pageHtml = pageHtml.replace(
        /<!--app-seo-start-->[\s\S]*?<!--app-seo-end-->/,
        `<!--app-seo-start-->\n    ${headHtml}\n    <!--app-seo-end-->`,
      );
    }

    const outPath =
      route === '/'
        ? path.join(DIST_DIR, 'index.html')
        : path.join(DIST_DIR, route.slice(1), 'index.html');

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, pageHtml, 'utf8');
    console.log(`Prerendered ${route} -> ${path.relative(ROOT_DIR, outPath)}`);
  }

  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  fs.writeFileSync(sitemapPath, buildSitemapXml(PUBLIC_ROUTES), 'utf8');
  console.log(`Generated ${path.relative(ROOT_DIR, sitemapPath)}`);

  fs.rmSync(SSR_DIR, { recursive: true, force: true });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
