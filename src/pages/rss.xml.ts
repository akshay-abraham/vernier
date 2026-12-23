import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { IDENTITY, SITE_URL } from '@/data/identity';

export const prerender = true;

export const GET: APIRoute = async () => {
  const posts = (await getCollection('writing'))
    .filter((entry) => !entry.data.draft)
    .sort(
      (a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime()
    );

  return rss({
    title: `${IDENTITY.name} · Writing`,
    description: IDENTITY.summary,
    site: SITE_URL,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.publishedAt,
      link: `/writing/${post.id}`,
    })),
    customData: '<language>en-us</language>',
  });
};
