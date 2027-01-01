import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { LearningResource } from '../../types';

const RESOURCE_TYPES = [
  'All',
  'Documentation',
  'Free Course',
  'YouTube Tutorial',
  'Practice Website',
  'Coding Platform',
  'Project Tutorial',
];

export function ResourcesPage() {
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState('All');
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [search, setSearch] = useState('');

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'All') params.set('type', typeFilter);
      if (onlyGaps) params.set('onlyGaps', 'true');
      if (search.trim()) params.set('search', search.trim());
      const { data } = await api.get(`/resources?${params.toString()}`);
      setResources(data.resources || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [onlyGaps, search, typeFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadResources();
    }, 180);
    return () => clearTimeout(id);
  }, [loadResources]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verified Learning Resources"
        subtitle="Curated official documentation, free university courses, coding platforms, and project tutorials matched to your skill gaps."
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {/* Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by skill, title, or provider..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            aria-label="Filter by resource type"
          >
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyGaps((v) => !v)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
              onlyGaps
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {onlyGaps ? 'Showing Gap Matches Only' : 'Filter: Match My Skill Gaps'}
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : resources.length === 0 ? (
        <div className="p-10 text-center border border-slate-200 rounded-xl bg-slate-50/50 text-sm text-slate-600">
          No resources matched your filters. Try clearing the search term or turning off the gap filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {resources.map((r) => (
            <div key={r.id} className="p-5 rounded-xl border border-slate-200 bg-white flex flex-col">
              <p className="text-xs text-slate-500">
                {r.skillName} · {r.type} · {r.difficulty}
                {r.matchesGap && (
                  <span className="text-purple-700 font-semibold"> · Gap Match</span>
                )}
              </p>
              <h2 className="mt-2 text-base font-semibold text-slate-900">{r.title}</h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed flex-1">{r.description}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">{r.provider} · {r.isFree ? 'Free' : 'Paid'}</span>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline whitespace-nowrap"
                >
                  Open Resource
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
