import { getCollection } from 'astro:content';
import { buildTerminalSnapshot } from '@/lib/terminal-data';

export async function GET() {
  const projects = await getCollection('projects');
  projects.sort((a, b) => a.data.order - b.data.order);
  return Response.json(buildTerminalSnapshot(projects, false));
}
