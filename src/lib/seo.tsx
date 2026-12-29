import { createContext, useContext, useEffect } from 'react';

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
  noIndex?: boolean;
}

export type SeoCollector = (meta: SeoMetadata) => void;

export const SeoCollectorContext = createContext<SeoCollector | null>(null);

const SITE_ORIGIN = 'https://avezun.com';

export function buildCanonicalUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${normalized}`;
  }
  return `${SITE_ORIGIN}${normalized}`;
}

function upsertMeta(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string,
) {
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]',
  );
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function renderHeadTagsHtml(meta: SeoMetadata): string {
  const canonical = `${SITE_ORIGIN}${
    meta.canonicalPath.startsWith('/') ? meta.canonicalPath : `/${meta.canonicalPath}`
  }`;
  const ogImage = `${SITE_ORIGIN}/og.png`;
  const esc = (s: string) =>
    s
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');

  const lines = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:site_name" content="Avezun" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(ogImage)}" />`,
  ];

  if (meta.noIndex) {
    lines.push('<meta name="robots" content="noindex, nofollow" />');
  }

  if (meta.jsonLd) {
    const serialized = JSON.stringify(meta.jsonLd).replaceAll('<', '\\u003c');
    lines.push(
      `<script id="avezun-jsonld" type="application/ld+json">${serialized}</script>`,
    );
  }

  return lines.join('\n    ');
}

export function SeoHead({
  title,
  description,
  canonicalPath,
  jsonLd,
  noIndex,
}: SeoMetadata) {
  const collectSeo = useContext(SeoCollectorContext);
  if (collectSeo) {
    collectSeo({ title, description, canonicalPath, jsonLd, noIndex });
  }

  useEffect(() => {
    document.title = title;
    const canonical = buildCanonicalUrl(canonicalPath);
    const ogImage =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}/og.png`
        : `${SITE_ORIGIN}/og.png`;

    upsertMeta('meta[name="description"]', 'name', 'description', description);
    upsertCanonical(canonical);
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonical);
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', title);
    upsertMeta(
      'meta[property="og:description"]',
      'property',
      'og:description',
      description,
    );
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', ogImage);
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    upsertMeta(
      'meta[name="twitter:description"]',
      'name',
      'twitter:description',
      description,
    );
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);

    const existingJsonLd = document.getElementById('avezun-jsonld');
    if (jsonLd) {
      const script = existingJsonLd ?? document.createElement('script');
      script.id = 'avezun-jsonld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(jsonLd);
      if (!existingJsonLd) {
        document.head.appendChild(script);
      }
    } else if (existingJsonLd) {
      existingJsonLd.remove();
    }
  }, [title, description, canonicalPath, jsonLd, noIndex]);

  return null;
}
