import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  GitBranch,
  History,
  Plus,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import { CodeReview, Repository } from '../types/reviewpilot';
import { Card, DataSourcePill, SectionHeader, ToolBadge } from '../components/ui/Primitives';

export const RepositoriesPage: React.FC<{
  repositories: Repository[];
  reviews: CodeReview[];
  onAddRepository: (repo: Repository) => void;
  onStartReview: () => void;
  onOpenRepoHistory: (repoFullName: string) => void;
}> = ({ repositories, reviews, onAddRepository, onStartReview, onOpenRepoHistory }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [repoUrl, setRepoUrl] = useState('https://github.com/acme/analytics-worker');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [pythonVersion, setPythonVersion] = useState('3.12');
  const [formError, setFormError] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleaned = repoUrl.trim().replace(/\.git$/, '').replace(/\/+$/, '');
    const match = cleaned.match(/github\.com\/([^/]+\/[^/]+)/i);
    if (!match) {
      setFormError('Enter a valid GitHub URL, e.g. https://github.com/owner/repository');
      return;
    }
    const fullName = match[1];
    if (repositories.some((r) => r.full_name.toLowerCase() === fullName.toLowerCase())) {
      setFormError(`Repository "${fullName}" is already in your workspace.`);
      return;
    }

    onAddRepository({
      id: `repo-${Date.now()}`,
      full_name: fullName,
      default_branch: defaultBranch.trim() || 'main',
      python_version: pythonVersion,
      webhook_active: false,
      last_reviewed_at: null,
      total_reviews: 0,
      avg_escalation_rate: 0,
      tools_enabled: ['ruff', 'bandit', 'radon', 'python_ast'],
      data_source: 'demo',
    });
    setShowAddForm(false);
    setRepoUrl('https://github.com/');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Repository Management"
        subtitle="Add GitHub repositories, inspect default branches, check latest review statuses, and open repository-specific history."
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3.5 py-2 text-xs font-semibold text-teal-300 hover:bg-teal-500/20 transition"
            >
              {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showAddForm ? 'Cancel' : 'Add GitHub Repository'}
            </button>
            <button
              onClick={onStartReview}
              className="rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:opacity-95 transition"
            >
              New Review
            </button>
          </div>
        }
      />

      {showAddForm && (
        <Card className="p-5 border-teal-500/30">
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="text-sm font-semibold text-slate-100">Add GitHub Repository</div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">GitHub Repository URL</label>
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  required
                  className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Default Branch</label>
                <input
                  type="text"
                  value={defaultBranch}
                  onChange={(e) => setDefaultBranch(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Python Version</label>
                <select
                  value={pythonVersion}
                  onChange={(e) => setPythonVersion(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                >
                  <option value="3.12">3.12</option>
                  <option value="3.11">3.11</option>
                  <option value="3.10">3.10</option>
                </select>
              </div>
            </div>

            {formError && <div className="text-xs text-rose-300">{formError}</div>}

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Repositories added locally use manual/demo mode until GitHub webhooks are configured.
              </span>
              <button
                type="submit"
                className="rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:opacity-95 transition"
              >
                Save Repository
              </button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {repositories.map((repo) => {
          const repoReviews = reviews.filter((r) => r.repo_full_name === repo.full_name);
          const latestReview = repoReviews[0] ?? null;
          const githubUrl = `https://github.com/${repo.full_name}`;

          return (
            <Card
              key={repo.id}
              className="p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-teal-400">
                      <FolderGit2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-sm font-semibold text-slate-100 truncate">
                        {repo.full_name}
                      </div>
                      <a
                        href={githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-400 hover:underline truncate max-w-full"
                      >
                        {githubUrl}
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      </a>
                    </div>
                  </div>
                  <DataSourcePill source={repo.data_source} />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800/80 bg-[#070b14] p-2.5 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500">Default Branch</div>
                    <div className="flex items-center gap-1 font-mono text-slate-200 mt-0.5">
                      <GitBranch className="h-3 w-3 text-teal-400" />
                      {repo.default_branch} (Py {repo.python_version})
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Latest Review Status</div>
                    <div className="mt-0.5">
                      {latestReview ? (
                        <span className="inline-flex items-center gap-1 font-mono text-teal-300 capitalize">
                          <CheckCircle2 className="h-3 w-3" />
                          {latestReview.status} (#{latestReview.pr_number})
                        </span>
                      ) : (
                        <span className="font-mono text-slate-500">No reviews yet</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {repo.tools_enabled.map((tool) => (
                    <ToolBadge key={tool} tool={tool} />
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-800/80 pt-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <Webhook className="h-3.5 w-3.5 text-slate-400" />
                  {repo.webhook_active ? (
                    <span className="inline-flex items-center gap-1 text-teal-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <XCircle className="h-3.5 w-3.5" /> Manual
                    </span>
                  )}
                </div>

                <button
                  onClick={() => onOpenRepoHistory(repo.full_name)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-teal-500/50 transition"
                >
                  <History className="h-3.5 w-3.5 text-teal-400" />
                  Review History ({repoReviews.length || repo.total_reviews})
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
