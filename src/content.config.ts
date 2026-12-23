import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: z.object({
    order: z.number().int().positive(),
    name: z.string().min(1),
    tagline: z.string().min(1),
    category: z.string().min(1),
    discipline: z.enum(['ai', 'rust', 'hardware', 'apps']),
    featured: z.boolean().default(false),
    primary: z.boolean().default(false),
    status: z.enum(['active', 'shipped', 'prototype']).default('active'),
    description: z.string().min(1),
    collaborators: z.array(z.string()).default([]),
    metrics: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      )
      .default([]),
    tags: z.array(z.string()).min(1),
    website: z.url().optional(),
    github: z.url().optional(),
    license: z.string().optional(),
    icon: z.string().optional(),
  }),
});

const journey = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/journey' }),
  schema: z.object({
    order: z.number().int().positive(),
    title: z.string().min(1),
    dateLabel: z.string().min(1),
    isoDate: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/),
    tag: z.string().min(1),
    detail: z.string().min(1),
    highlight: z.string().optional(),
    postUrl: z.url().optional(),
    eventUrl: z.url().optional(),
    photo: z.object({
      src: z.string().min(1),
      alt: z.string().min(1),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    }),
  }),
});

const writing = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/writing' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    readingMinutes: z.number().int().positive().default(4),
    draft: z.boolean().default(false),
    sidenotes: z
      .array(
        z.object({
          label: z.string(),
          body: z.string(),
        })
      )
      .default([]),
  }),
});

export const collections = { projects, journey, writing };
