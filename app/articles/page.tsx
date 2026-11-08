import Link from 'next/link';
import { getAllArticles, isDraft } from './lib/parseArticles';
import { currentMayWrite } from '@/lib/session';
import { ArticleGrid } from './components/ArticleGrid';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function ArticlesPage() {
  // Drafts and the writing door are for the people who may save an article
  // (/api/articles takes the write tier); a visitor sees the published shelf
  // (jgwill/Miadi#712).
  const mayWrite = await currentMayWrite();
  const articles = getAllArticles().filter((article) => mayWrite || !isDraft(article));

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">📚 Articles</h1>
          <p className="text-muted-foreground mt-1">
            Narrative-technical research — themed by Four Directions
          </p>
        </div>
        {mayWrite ? (
          <Link
            href="/articles/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            + New Article
          </Link>
        ) : null}
      </div>

      {/* Direction legend */}
      <div className="flex flex-wrap gap-4 mb-8 text-sm">
        <span className="flex items-center gap-1">🌅 <span className="text-yellow-600 dark:text-yellow-400">East — Vision</span></span>
        <span className="flex items-center gap-1">🔥 <span className="text-red-600 dark:text-red-400">South — Analysis</span></span>
        <span className="flex items-center gap-1">🌊 <span className="text-blue-600 dark:text-blue-400">West — Validation</span></span>
        <span className="flex items-center gap-1">❄️ <span className="text-gray-600 dark:text-gray-300">North — Action</span></span>
      </div>

      <ArticleGrid articles={articles} />
    </div>
  );
}
