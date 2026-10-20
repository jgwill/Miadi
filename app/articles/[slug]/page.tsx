import { getArticleBySlug, getArticleSlugs, isDraft } from '../lib/parseArticles';
import { currentMayWrite } from '@/lib/session';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import { prepareReferences } from '@/app/chronicle/lib/references';
import type { Metadata } from 'next';
import { pageTitle } from '@/lib/page-title';

export const metadata: Metadata = { title: pageTitle('Article') };

export const dynamic = 'force-dynamic';

/**
 * Chronicle, ceremony and circle references are rendered by the shared
 * reference layer (app/chronicle/lib/references.tsx, SPEC §2–3, §7, §9):
 * the directive pre-pass, the scheme allowance in urlTransform, and the `a`
 * override that resolves each href from what was loaded for this reader.
 */
export default async function ArticleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) notFound();
  // A draft is not on the public shelf (jgwill/Miadi#712).
  const mayWrite = await currentMayWrite();
  if (isDraft(article) && !mayWrite) notFound();

  const references = await prepareReferences([article.content]);
  const content = references.transform(article.content);

  const DIRECTION_COLORS: Record<string, string> = {
    east: 'border-yellow-400 text-yellow-600 dark:text-yellow-400',
    south: 'border-red-400 text-red-600 dark:text-red-400',
    west: 'border-blue-400 text-blue-600 dark:text-blue-400',
    north: 'border-white text-gray-600 dark:text-gray-300',
  };
  const dirClass = DIRECTION_COLORS[article.direction] || DIRECTION_COLORS.east;

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="flex items-center justify-between mb-4">
        <Link href="/articles" className="text-sm text-muted-foreground hover:underline">
          ← Back to Articles
        </Link>
        {mayWrite ? (
          <Link
            href={`/articles/${slug}/edit`}
            className="text-sm px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors"
          >
            ✏️ Edit
          </Link>
        ) : null}
      </div>

      <div className={`border-l-4 ${dirClass} pl-6 mb-8`}>
        <h1 className="text-3xl font-bold mb-2">{article.title}</h1>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span>{article.author}</span>
          <span>{article.date}</span>
          <span className={`uppercase font-mono text-xs ${dirClass}`}>{article.direction}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {article.tags.map(tag => (
          <span key={tag} className={`text-xs px-2 py-1 rounded-full border ${dirClass}`}>
            {tag}
          </span>
        ))}
      </div>

      <article className="prose prose-lg dark:prose-invert max-w-none">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          urlTransform={references.urlTransform}
          components={{ a: references.a }}
        >
          {content}
        </ReactMarkdown>
      </article>
    </div>
  );
}
