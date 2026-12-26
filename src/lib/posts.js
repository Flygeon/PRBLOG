// Each Markdown file under src/posts/ is one article.
// Frontmatter holds metadata; the rest of the file is the article body.
import { parseFrontmatter } from './frontmatter.js';

const files = import.meta.glob('../posts/*.md', { query: '?raw', import: 'default', eager: true });

function slugFromPath(path) {
  return path.split('/').pop().replace(/\.md$/, '');
}

// Sorted newest first, like the original site.
export const posts = Object.entries(files)
  .map(([path, raw]) => {
    const { data, content } = parseFrontmatter(raw);
    return { slug: slugFromPath(path), ...data, tags: data.tags ?? [], markdown: content };
  })
  .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
