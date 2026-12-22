import { useState, useEffect } from 'react';
import { Newspaper, ArrowSquareOut } from '@phosphor-icons/react';

interface NewsArticle {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

export function ThaneNewsFeed() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/news')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.articles)) setArticles(data.articles);
        else setError(data?.error || 'Unable to load Thane news.');
      })
      .catch(() => setError('Failed to fetch news feed.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="bg-white border border-[#d4d4d8]">
      <div className="bg-[#111111] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Newspaper size={15} weight="light" />
          <span className="text-xs font-semibold tracking-wide">
            Latest Thane City News
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          SOURCE: GOOGLE NEWS RSS (OPEN SOURCE)
        </span>
      </div>

      <div className="divide-y divide-[#d4d4d8]">
        {loading ? (
          <div className="p-6 text-center font-mono text-xs text-zinc-500">
            Loading latest Thane news...
          </div>
        ) : error ? (
          <div className="p-4 font-mono text-xs text-red-600">{error}</div>
        ) : articles.length === 0 ? (
          <div className="p-6 text-center font-mono text-xs text-zinc-500">
            No recent news articles found.
          </div>
        ) : (
          articles.map((art, idx) => (
            <a
              key={`${art.link}-${idx}`}
              href={art.link}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#fafafa] transition-colors group"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#111111] group-hover:underline truncate">
                  {art.title}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                  {art.source} {art.pubDate ? `• ${art.pubDate}` : ''}
                </div>
              </div>
              <ArrowSquareOut
                size={14}
                weight="light"
                className="text-zinc-400 group-hover:text-[#111111] shrink-0"
              />
            </a>
          ))
        )}
      </div>
    </section>
  );
}
