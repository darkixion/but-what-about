import { join } from 'node:path';
import { loadContent } from '../../src/lib/load-content.ts';
import { base } from '../../playwright.config.ts';

export const { content } = await loadContent(join(import.meta.dirname, '../../src/content'));
export const at = (path: string) => (path === '/' ? `${base}/` : `${base}${path}`);
export const aspectPages = Object.keys(content.aspects).map((id) => `/${id}`);
export const argumentPages = Object.keys(content.arguments).map((id) => `/arguments/${id}`);
export const fixedPages = ['/', '/sources', '/how-this-works', '/404'];
export const allPages = [...fixedPages, ...aspectPages, ...argumentPages];
/** One of each kind, for the slower checks. */
export const pageTypes = [...fixedPages, '/iron', '/arguments/oxalates-kidney-stones'];
