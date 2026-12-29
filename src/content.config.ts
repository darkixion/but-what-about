import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { argumentSchema, aspectSchema, sourceSchema, videoSchema } from './lib/schema.ts';

/** Astro lowercases IDs by default. YouTube IDs are case-sensitive, so keep file names as they are. */
const yamlIn = (folder: string) =>
  glob({
    pattern: '*.yaml',
    base: `./src/content/${folder}`,
    generateId: ({ entry }) => entry.replace(/\.yaml$/, ''),
  });

export const collections = {
  aspects: defineCollection({ loader: yamlIn('aspects'), schema: aspectSchema }),
  arguments: defineCollection({ loader: yamlIn('arguments'), schema: argumentSchema }),
  sources: defineCollection({ loader: yamlIn('sources'), schema: sourceSchema }),
  videos: defineCollection({ loader: yamlIn('videos'), schema: videoSchema }),
};
