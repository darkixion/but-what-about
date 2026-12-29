import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { z } from 'astro/zod';
import { parse } from 'yaml';
import type { Content, Problem } from './check-content.ts';
import { argumentSchema, aspectSchema, sourceSchema, videoSchema } from './schema.ts';

async function loadFolder<S extends z.ZodType>(
  dir: string,
  folder: string,
  schema: S,
  problems: Problem[],
): Promise<Record<string, z.output<S>>> {
  const entries: Record<string, z.output<S>> = {};
  const names = (await readdir(join(dir, folder))).filter((name) => name.endsWith('.yaml')).sort();
  for (const name of names) {
    const file = `${folder}/${name}`;
    let data: unknown;
    try {
      data = parse(await readFile(join(dir, file), 'utf8'));
    } catch (error) {
      problems.push({ file, message: `is not valid YAML: ${String(error)}` });
      continue;
    }
    const result = schema.safeParse(data);
    if (result.success) entries[name.slice(0, -'.yaml'.length)] = result.data;
    else {
      for (const issue of result.error.issues) {
        problems.push({ file, message: `${issue.path.join('.') || 'file'}: ${issue.message}` });
      }
    }
  }
  return entries;
}

/** Reads the catalogue from disk. A file that breaks its schema becomes a problem and is left out. */
export async function loadContent(dir: string): Promise<{ content: Content; problems: Problem[] }> {
  const problems: Problem[] = [];
  const content: Content = {
    aspects: await loadFolder(dir, 'aspects', aspectSchema, problems),
    arguments: await loadFolder(dir, 'arguments', argumentSchema, problems),
    sources: await loadFolder(dir, 'sources', sourceSchema, problems),
    videos: await loadFolder(dir, 'videos', videoSchema, problems),
  };
  return { content, problems };
}
