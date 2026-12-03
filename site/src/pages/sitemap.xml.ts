// sitemap: cada página nos três idiomas, com os alternados de idioma (hreflang) de cada uma
import type { APIRoute } from 'astro';
import { LANGS, PATHS } from '../data/content';

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const body = Object.values(PATHS)
    .flatMap((paths) => {
      const alternates = LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${url(paths[l.code])}"/>`)
        .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${url(paths.en)}"/>`)
        .join('\n');
      return LANGS.map((l) => `  <url>\n    <loc>${url(paths[l.code])}</loc>\n${alternates}\n  </url>`);
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
