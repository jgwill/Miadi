import { getArticleBySlug, getArticleSlugs } from '../lib/parseArticles';
import { notFound } from 'next/navigation';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import { getManifest } from '@/app/chronicle/lib/getManifest';
import { enrichManifest } from '@/app/chronicle/lib/inference';
import {
  isMiadiChronicleUri,
  parseMiadiChronicleUri,
  transformDirectives,
  extractChronicleUris,
} from '@/app/chronicle/lib/dsl';
import { resolveChronicleRef, type ChronicleResolution } from '@/app/chronicle/lib/resolveRef';
import { ChronicleRef } from '../components/ChronicleRef';

export const dynamic = 'force-dynamic';

/**
 * miadi-chronicle:// DSL wiring (rispecs/miadi-chronicle-dsl/SPEC.md):
 * 1. transformDirectives folds `{{ uri | opts }}` into standard links.
 * 2. Every chronicle URI is resolved server-side against the catalog once.
 * 3. The `a` override swaps scheme-matching links for <ChronicleRef>.
 * 4. urlTransform must whitelist the scheme — react-markdown's default
 *    strips protocols it does not know, which would blank every href.
 */
const urlTransform = (url: string) =>
  isMiadiChronicleUri(url) ? url : defaultUrlTransform(url);

export default async function ArticleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) notFound();

  const content = transformDirectives(article.content);

  const chronicleUris = extractChronicleUris(content);
  const resolutions = new Map<string, ChronicleResolution>();
  if (chronicleUris.length > 0) {
    const entries = enrichManifest(await getManifest());
    for (const uri of chronicleUris) {
      const parsed = parseMiadiChronicleUri(uri);
      if (parsed) resolutions.set(uri, resolveChronicleRef(parsed, entries));
    }
  }

  const DIRECTION_COLORS: Record<string, string> = {
    east: 'border-yellow-400 text-yellow-600 dark:text-yellow-400',
    south: 'border-red-400 text-red-600 dark:text-red-400',
    west: 'border-blue-400 text-blue-600 dark:text-blue-400',
    north: 'border-white text-gray-600 dark:text-gray-300',
  };
  const dirClass = DIRECTION_COLORS[article.direction] || DIRECTION_COLORS.east;

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Link href="/articles" className="text-sm text-muted-foreground hover:underline mb-4 inline-block">
        ← Back to Articles
      </Link>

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
          urlTransform={urlTransform}
          components={{
            a: ({ href, children }) => {
              if (isMiadiChronicleUri(href)) {
                const parsed = parseMiadiChronicleUri(href!);
                const resolution = parsed && resolutions.get(href!);
                if (parsed && resolution) {
                  return <ChronicleRef parsed={parsed} resolution={resolution}>{children}</ChronicleRef>;
                }
              }
              return <a href={href}>{children}</a>;
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </article>
    </div>
  );
}
