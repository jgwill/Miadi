import type { ArticleMeta } from '../lib/parseArticles';
import { ArticleCard } from './ArticleCard';

export function ArticleGrid({ articles }: { articles: ArticleMeta[] }) {
  if (articles.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <p className="text-lg">No articles yet.</p>
        <p className="text-sm mt-2">Upload a markdown file to get started.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {articles.map(article => (
        <ArticleCard key={article.slug} article={article} />
      ))}
    </div>
  );
}
