import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

export interface ArticleMeta {
  slug: string;
  title: string;
  author: string;
  date: string;
  abstract: string;
  tags: string[];
  direction: string;
  id?: string;
  /** `draft` keeps an article off the public shelf; anything else is published. */
  status?: string;
}

export interface Article extends ArticleMeta {
  content: string;
}

const ARTICLES_DIR = path.join(process.cwd(), 'app/articles/files');

export function getArticleSlugs(): string[] {
  if (!fs.existsSync(ARTICLES_DIR)) return [];
  return fs.readdirSync(ARTICLES_DIR)
    .filter(f => f.endsWith('.md'))
    .map(f => f.replace(/\.md$/, ''));
}

export function getArticleBySlug(slug: string): Article | null {
  const filePath = path.join(ARTICLES_DIR, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;

  const raw = fs.readFileSync(filePath, 'utf-8');
  let parsed: ReturnType<typeof matter>;
  try {
    parsed = matter(raw);
  } catch (err) {
    // One article with broken frontmatter must not take the whole shelf with it.
    console.warn(`[articles] ${slug}.md has unreadable frontmatter: ${err instanceof Error ? err.message.split('\n')[0] : err}`);
    return null;
  }
  const { data, content } = parsed;

  return {
    slug,
    title: data.title || slug.replace(/-/g, ' '),
    author: data.author || 'Unknown',
    date: data.date || '',
    abstract: data.abstract || content.slice(0, 200) + '...',
    tags: data.tags || [],
    direction: data.direction || 'east',
    id: data.id,
    status: data.status,
    content,
  };
}

/** True when only the people who may write articles should see it. */
export function isDraft(article: Pick<ArticleMeta, 'status'>): boolean {
  return article.status === 'draft';
}

export function getAllArticles(): Article[] {
  return getArticleSlugs()
    .map(getArticleBySlug)
    .filter((a): a is Article => a !== null)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
