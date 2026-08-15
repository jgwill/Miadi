import { getArticleBySlug, getArticleSlugs } from '../lib/parseArticles';
import { notFound } from 'next/navigation';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import { getManifest } from '@/app/chronicle/lib/getManifest';
import { enrichManifest } from '@/app/chronicle/lib/inference';
import {
  extractChronicleUris,
  isMiadiChronicleUri,
  parseMiadiChronicleUri,
  transformDirectives,
} from '@/app/chronicle/lib/dsl';
import { resolveChronicleRef } from '@/app/chronicle/lib/resolveRef';
import { isInventoryRef, inventoryEpisodeSegments } from '@/app/chronicle/lib/inventoryRef';
import { loadEpisodeInventory, type EpisodeInventory } from '@/app/chronicle/lib/inventory';
import {
  isExplicitDiagramRef,
  isDiagramCandidate,
  diagramEpisodeSegments,
  diagramName,
} from '@/app/chronicle/lib/diagramRef';
import {
  loadEpisodeDiagram,
  episodeDiagramExists,
  type EpisodeDiagram,
} from '@/app/chronicle/lib/diagram';
import type { ChronicleEntryView } from '@/app/chronicle/lib/types';
import type { ParsedChronicleUri } from '@/app/chronicle/lib/dsl';
import { ChronicleRef } from '../components/ChronicleRef';
import { ChronicleInventory } from '../components/ChronicleInventory';
import { ChronicleDiagram } from '../components/ChronicleDiagram';

export const dynamic = 'force-dynamic';

/**
 * miadi-chronicle:// DSL wiring (rispecs/miadi-chronicle-dsl/SPEC.md):
 * 1. transformDirectives folds `{{ uri | opts }}` into standard links.
 * 2. The catalog is loaded once per request; the `a` override resolves each
 *    scheme-matching href synchronously from the markdown AST, so every link
 *    form (inline, autolink, reference-style, entity-decoded) gets a chip.
 * 3. urlTransform must whitelist the scheme — react-markdown's default
 *    strips protocols it does not know, which would blank every href.
 */
const urlTransform = (url: string) =>
  isMiadiChronicleUri(url) ? url : defaultUrlTransform(url);

export default async function ArticleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) notFound();

  const content = transformDirectives(article.content);

  let entries: ChronicleEntryView[] = [];
  if (/miadi-chronicle:/i.test(content)) {
    try {
      entries = enrichManifest(await getManifest());
    } catch {
      // Missing/unreadable chronicle root (e.g. a host without the vessel):
      // an empty catalog degrades every reference to an unresolved chip
      // instead of failing the page.
    }
  }

  // Inventory references (SPEC §7) need per-request async loading — the `a`
  // override below is synchronous, so both layers (vessel census + wheel)
  // are gathered here, keyed by the EPISODE resolved for each inventory URI.
  // References the text-level scan misses degrade to a chip, never an error.
  const resolveForInventory = (parsed: ParsedChronicleUri) =>
    resolveChronicleRef({ ...parsed, segments: inventoryEpisodeSegments(parsed) }, entries);
  const resolveForDiagram = (parsed: ParsedChronicleUri) =>
    resolveChronicleRef({ ...parsed, segments: diagramEpisodeSegments(parsed) }, entries);
  // A bare `<episode>/<name>` is a diagram when its tail is NOT an episode but
  // the episode before it holds diagrams/<name>.smdf.json — existence decides,
  // nothing is guessed (SPEC §7, the bare-form fallback).
  const detectDiagram = (parsed: ParsedChronicleUri): boolean => {
    if (isInventoryRef(parsed)) return false;
    if (isExplicitDiagramRef(parsed)) return true;
    if (!isDiagramCandidate(parsed)) return false;
    if (resolveChronicleRef(parsed, entries).target.resolved) return false;
    const episode = resolveForDiagram(parsed).target;
    return !!(episode.resolved && episode.name && episodeDiagramExists(episode.name, diagramName(parsed)));
  };
  const inventories = new Map<string, EpisodeInventory>();
  const diagrams = new Map<string, EpisodeDiagram>();
  for (const uri of extractChronicleUris(content)) {
    const parsed = parseMiadiChronicleUri(uri);
    if (!parsed) continue;
    if (isInventoryRef(parsed)) {
      const target = resolveForInventory(parsed).target;
      if (target.resolved && target.name && !inventories.has(target.name)) {
        inventories.set(target.name, await loadEpisodeInventory(target.name));
      }
    } else if (detectDiagram(parsed)) {
      const target = resolveForDiagram(parsed).target;
      // Keyed by episode+name, NOT the raw URI: the directive form folds
      // mc.* options into the rendered href, so the override sees a
      // different uri string than the pre-transform scan did.
      if (target.resolved && target.name) {
        const key = `${target.name}//${diagramName(parsed)}`;
        if (!diagrams.has(key)) {
          diagrams.set(key, loadEpisodeDiagram(target.name, diagramName(parsed)));
        }
      }
    }
  }
  const diagramKeyFor = (parsed: ParsedChronicleUri): string | null => {
    if (isInventoryRef(parsed)) return null;
    if (!isExplicitDiagramRef(parsed) && !isDiagramCandidate(parsed)) return null;
    if (!isExplicitDiagramRef(parsed) && resolveChronicleRef(parsed, entries).target.resolved)
      return null;
    const ep = resolveForDiagram(parsed).target;
    return ep.resolved && ep.name ? `${ep.name}//${diagramName(parsed)}` : null;
  };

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
        <Link
          href={`/articles/${slug}/edit`}
          className="text-sm px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors"
        >
          ✏️ Edit
        </Link>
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
          urlTransform={urlTransform}
          components={{
            a: ({ node: _node, ...props }) => {
              const { href, children } = props;
              if (isMiadiChronicleUri(href)) {
                const parsed = parseMiadiChronicleUri(href!);
                if (parsed) {
                  if (isInventoryRef(parsed)) {
                    const resolution = resolveForInventory(parsed);
                    return (
                      <ChronicleInventory
                        parsed={parsed}
                        resolution={resolution}
                        inventory={
                          resolution.target.name
                            ? inventories.get(resolution.target.name)
                            : undefined
                        }
                      />
                    );
                  }
                  {
                    const diagramKey = diagramKeyFor(parsed);
                    if (diagramKey && diagrams.has(diagramKey)) {
                      return (
                        <ChronicleDiagram
                          parsed={parsed}
                          resolution={resolveForDiagram(parsed)}
                          diagram={diagrams.get(diagramKey)}
                        />
                      );
                    }
                  }
                  return (
                    <ChronicleRef parsed={parsed} resolution={resolveChronicleRef(parsed, entries)}>
                      {children}
                    </ChronicleRef>
                  );
                }
              }
              // Spread, don't rebuild: `[t](url "title")` titles and GFM
              // footnote back-ref attributes must survive the override.
              return <a {...props} />;
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </article>
    </div>
  );
}
