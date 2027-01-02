import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { href } from '../lib/links.ts';

/** Every page, for search engines. */
export const GET: APIRoute = async ({ site }) => {
  const topics = (await getCollection('aspects')).map(({ id }) => `/${id}`);
  const answers = (await getCollection('arguments')).map(({ id }) => `/arguments/${id}`);
  const pages = ['/', '/sources', '/how-this-works', ...topics, ...answers];
  const urls = pages.map((path) => `  <url><loc>${new URL(href(path), site).href}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'content-type': 'application/xml' } });
};
