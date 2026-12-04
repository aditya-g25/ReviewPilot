import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Search } from 'lucide-react';
import { CodeReview, Finding, GeneratedTest, Severity } from '../types/reviewpilot';
import { Card, DataSourcePill, SectionHeader, SeverityBadge } from '../components/ui/Primitives';

const PAGE_SIZE = 5;

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
};

export const ReviewHistoryPage: React.FC<{
  reviews: CodeReview[];
  findings: Finding[];
  tests: GeneratedTest[];
  initialRepoFilter?: string;
  onSelectReview: (review: CodeReview) => void;
}> = ({ reviews, findings, tests, initialRepoFilter = 'all', onSelectReview }) => {
  const [query, setQuery] = useState('');
  const [repoFilter, setRepoFilter] = useState(initialRepoFilter);
  const [dateFilter, setDateFilter] = useState<'all' | '24h' | '7d' | '30d'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'in_progress' | 'failed'>(
    'all'
  );
  const [page, setPage] = useState(1);

  const uniqueRepos = useMemo(
    () => Array.from(new Set(reviews.map((r) => r.repo_full_name))),
    [reviews]
  );

  const enriched = useMemo(() => {
    return reviews.map((r) => {
      const revFindings = findings.filter((f) => f.review_id === r.id);
      const revTests = tests.filter((t) => t.review_id === r.id);
      const criticalCount = revFindings.filter((f) => f.severity === 'critical').length;
      const maxSeverity = revFindings.reduce<Severity>(
        (best, cur) => (SEVERITY_RANK[cur.severity] > SEVERITY_RANK[best] ? cur.severity : best),
        'info'
      );
      const allPassed =
        revTests.length > 0 && revTests.every((t) => t.sandbox_status === 'passed');
      const hasUnverified = revFindings.some((f) => f.validation_status === 'UNVERIFIED');
      const validationLabel = allPassed && !hasUnverified ? 'CONFIRMED' : hasUnverified ? 'UNVERIFIED' : 'SUPPORTED';
      return { review: r, criticalCount, maxSeverity, validationLabel };
    });
  }, [reviews, findings, tests]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return enriched.filter(({ review, maxSeverity }) => {
      const matchesQuery =
        review.repo_full_name.toLowerCase().includes(query.toLowerCase()) ||
        review.pr_title.toLowerCase().includes(query.toLowerCase()) ||
        String(review.pr_number).includes(query);

      const matchesRepo = repoFilter === 'all' || review.repo_full_name === repoFilter;
      const matchesStatus = statusFilter === 'all' || review.status === statusFilter;
      const matchesSeverity = severityFilter === 'all' || maxSeverity === severityFilter;

      let matchesDate = true;
      if (dateFilter !== 'all') {
        const diffDays = (now - new Date(review.created_at).getTime()) / (1000 * 60 * 60 * 24);
        if (dateFilter === '24h') matchesDate = diffDays <= 1;
        if (dateFilter === '7d') matchesDate = diffDays <= 7;
        if (dateFilter === '30d') matchesDate = diffDays <= 30;
      }

      return matchesQuery && matchesRepo && matchesStatus && matchesSeverity && matchesDate;
    });
  }, [enriched, query, repoFilter, statusFilter, severityFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Review History"
        subtitle="Audit trail of all previous code reviews. Filter by repository, date, severity, or status."
      />

      {/* Search & Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search repository, PR #, or title..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-800 bg-[#060913] pl-9 pr-3 py-2 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <select
              value={repoFilter}
              onChange={(e) => {
                setRepoFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Repositories</option>
              {uniqueRepos.map((repo) => (
                <option key={repo} value={repo}>
                  {repo}
                </option>
              ))}
            </select>

            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as 'all' | '24h' | '7d' | '30d');
                setPage(1);
              }}
              className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Dates</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value as 'all' | Severity);
                setPage(1);
              }}
              className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(
                  e.target.value as 'all' | 'completed' | 'in_progress' | 'failed'
                );
                setPage(1);
              }}
              className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#070b14] text-slate-400 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Repository</th>
                <th className="px-4 py-3">Pull Request ID</th>
                <th className="px-4 py-3">Review Date</th>
                <th className="px-4 py-3">Total Findings</th>
                <th className="px-4 py-3">Critical Issues</th>
                <th className="px-4 py-3">Tests Generated</th>
                <th className="px-4 py-3">Validation Status</th>
                <th className="px-4 py-3 text-right">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No code reviews match your current filters.
                  </td>
                </tr>
              ) : (
                paginated.map(({ review: r, criticalCount, maxSeverity, validationLabel }) => (
                  <tr key={r.id} className="hover:bg-slate-900/40 transition">
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-slate-200">{r.repo_full_name}</div>
                      <div className="mt-1">
                        <DataSourcePill source={r.data_source} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-cyan-300">PR #{r.pr_number}</div>
                      <div className="font-medium text-slate-100 mt-0.5 line-clamp-1 max-w-xs">
                        {r.pr_title}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-400">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-200">
                      <div className="flex items-center gap-2">
                        <span>{r.findings_count}</span>
                        <SeverityBadge severity={maxSeverity} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono">
                      <span className={criticalCount > 0 ? 'text-rose-400 font-semibold' : 'text-slate-400'}>
                        {criticalCount}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-300">
                      {r.tests_generated_count} ({r.tests_passed_count} passed)
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          validationLabel === 'CONFIRMED'
                            ? 'border-teal-500/40 bg-teal-500/15 text-teal-300'
                            : validationLabel === 'UNVERIFIED'
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                            : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                        }`}
                      >
                        {validationLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => onSelectReview(r)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-teal-500/50 transition"
                      >
                        <FileText className="h-3.5 w-3.5 text-teal-400" />
                        Open Report
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-800/80 px-4 py-3 text-xs text-slate-400">
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} reviews
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070b14] px-2.5 py-1 text-slate-300 disabled:opacity-40 hover:border-slate-700 transition"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span className="font-mono text-slate-300">
              Page {safePage} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070b14] px-2.5 py-1 text-slate-300 disabled:opacity-40 hover:border-slate-700 transition"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
