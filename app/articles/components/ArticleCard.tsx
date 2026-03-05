'use client';

import type { ArticleMeta } from '../lib/parseArticles';
import Link from 'next/link';

const DIRECTION_THEMES: Record<string, { border: string; bg: string; accent: string; icon: string }> = {
  east:  { border: 'border-yellow-400', bg: 'bg-yellow-50 dark:bg-yellow-950/20', accent: 'text-yellow-600 dark:text-yellow-400', icon: '🌅' },
  south: { border: 'border-red-400',    bg: 'bg-red-50 dark:bg-red-950/20',       accent: 'text-red-600 dark:text-red-400',       icon: '🔥' },
  west:  { border: 'border-blue-400',   bg: 'bg-blue-50 dark:bg-blue-950/20',     accent: 'text-blue-600 dark:text-blue-400',     icon: '🌊' },
  north: { border: 'border-white',      bg: 'bg-gray-50 dark:bg-gray-900/40',     accent: 'text-gray-600 dark:text-gray-300',     icon: '❄️' },
};

export function ArticleCard({ article }: { article: ArticleMeta }) {
  const theme = DIRECTION_THEMES[article.direction] || DIRECTION_THEMES.east;

  return (
    <Link href={`/articles/${article.slug}`} className="block group">
      <div className={`rounded-xl border-2 ${theme.border} ${theme.bg} p-6 transition-all hover:shadow-lg hover:scale-[1.02]`}>
        <div className="flex items-start justify-between mb-3">
          <span className="text-2xl">{theme.icon}</span>
          <span className={`text-xs font-mono uppercase tracking-wider ${theme.accent}`}>
            {article.direction}
          </span>
        </div>

        <h3 className="text-lg font-semibold mb-2 group-hover:underline line-clamp-2">
          {article.title}
        </h3>

        <p className="text-sm text-muted-foreground mb-4 line-clamp-3">
          {article.abstract}
        </p>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {article.tags.slice(0, 4).map(tag => (
            <span key={tag} className={`text-xs px-2 py-0.5 rounded-full border ${theme.border} ${theme.accent}`}>
              {tag}
            </span>
          ))}
        </div>

        <div className="flex justify-between items-center text-xs text-muted-foreground">
          <span>{article.author}</span>
          <span>{article.date}</span>
        </div>
      </div>
    </Link>
  );
}
