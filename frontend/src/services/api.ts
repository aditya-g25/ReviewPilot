import {
  CodeReview,
  Finding,
  GeneratedTest,
  GitHubPullDetail,
  GitHubPullItem,
  GitHubRepoItem,
  GitHubStatus,
  NewReviewRequest,
  Repository,
  ReviewDetailResponse,
  SettingsConfig,
  ToolAvailability,
} from '../types/reviewpilot';
import {
  DEFAULT_SETTINGS,
  DEMO_FINDINGS,
  DEMO_REPOSITORIES,
  DEMO_REVIEWS,
  DEMO_TESTS,
} from '../data/demoData';

const DEFAULT_API_BASE = '';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  if (!response.ok) {
    const text = await response.text();
    if (text) {
      try {
        const parsed = JSON.parse(text) as { detail?: string };
        if (parsed.detail) {
          throw new Error(parsed.detail);
        }
      } catch (e) {
        if (e instanceof Error && e.message !== text && !e.message.startsWith('Unexpected')) {
          throw e;
        }
      }
      throw new Error(text);
    }
    if (response.status === 500) {
      throw new Error(
        'Backend proxy error (HTTP 500): Ensure FastAPI is running on http://127.0.0.1:8000.'
      );
    }
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export interface BootstrapPayload {
  backendConnected: boolean;
  hasLiveData: boolean;
  tools: ToolAvailability;
  repositories: Repository[];
  reviews: CodeReview[];
  findings: Finding[];
  tests: GeneratedTest[];
  settings: SettingsConfig;
}

export async function fetchBootstrapData(apiBase = DEFAULT_API_BASE): Promise<BootstrapPayload> {
  try {
    const [tools, repositories, reviews, findings, tests, settings] = await Promise.all([
      requestJson<ToolAvailability>(`${apiBase}/api/tools`),
      requestJson<Repository[]>(`${apiBase}/api/repositories`),
      requestJson<CodeReview[]>(`${apiBase}/api/review/history`),
      requestJson<Finding[]>(`${apiBase}/api/findings`),
      requestJson<GeneratedTest[]>(`${apiBase}/api/tests`),
      requestJson<SettingsConfig>(`${apiBase}/api/settings`),
    ]);

    const hasLiveData = reviews.length > 0 || repositories.length > 0;

    return {
      backendConnected: true,
      hasLiveData,
      tools,
      // Remove demo data once real backend data is available
      repositories: hasLiveData ? repositories : DEMO_REPOSITORIES,
      reviews: hasLiveData ? reviews : DEMO_REVIEWS,
      findings: hasLiveData ? findings : DEMO_FINDINGS,
      tests: hasLiveData ? tests : DEMO_TESTS,
      settings,
    };
  } catch {
    return {
      backendConnected: false,
      hasLiveData: false,
      tools: {
        python_ast: false,
        ruff: false,
        bandit: false,
        radon: false,
        pytest: false,
        docker: false,
      },
      repositories: DEMO_REPOSITORIES,
      reviews: DEMO_REVIEWS,
      findings: DEMO_FINDINGS,
      tests: DEMO_TESTS,
      settings: DEFAULT_SETTINGS,
    };
  }
}

export async function submitNewReview(
  payload: NewReviewRequest,
  apiBase = DEFAULT_API_BASE
): Promise<ReviewDetailResponse> {
  return requestJson<ReviewDetailResponse>(`${apiBase}/api/review/start`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function runReviewTests(
  reviewId: string,
  apiBase = DEFAULT_API_BASE
): Promise<GeneratedTest[]> {
  return requestJson<GeneratedTest[]>(`${apiBase}/api/review/${reviewId}/tests/run`, {
    method: 'POST',
  });
}

export async function addRepositoryApi(
  payload: { full_name: string; url?: string; default_branch: string; python_version: string },
  apiBase = DEFAULT_API_BASE
): Promise<Repository> {
  return requestJson<Repository>(`${apiBase}/api/repositories`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveSettings(
  payload: SettingsConfig,
  apiBase = DEFAULT_API_BASE
): Promise<SettingsConfig> {
  return requestJson<SettingsConfig>(`${apiBase}/api/settings`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchGitHubStatus(apiBase = DEFAULT_API_BASE): Promise<GitHubStatus> {
  return requestJson<GitHubStatus>(`${apiBase}/api/github/status`);
}

export async function connectGitHubToken(
  token: string,
  apiBase = DEFAULT_API_BASE
): Promise<GitHubStatus> {
  return requestJson<GitHubStatus>(`${apiBase}/api/github/token`, {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function disconnectGitHub(apiBase = DEFAULT_API_BASE): Promise<GitHubStatus> {
  return requestJson<GitHubStatus>(`${apiBase}/api/github/disconnect`, {
    method: 'POST',
  });
}

export async function fetchGitHubRepositories(
  apiBase = DEFAULT_API_BASE
): Promise<GitHubRepoItem[]> {
  return requestJson<GitHubRepoItem[]>(`${apiBase}/api/github/repositories`);
}

export async function fetchGitHubPulls(
  owner: string,
  repo: string,
  apiBase = DEFAULT_API_BASE
): Promise<GitHubPullItem[]> {
  return requestJson<GitHubPullItem[]>(`${apiBase}/api/github/repositories/${owner}/${repo}/pulls`);
}

export async function fetchGitHubPullDetail(
  owner: string,
  repo: string,
  prNumber: number,
  apiBase = DEFAULT_API_BASE
): Promise<GitHubPullDetail> {
  return requestJson<GitHubPullDetail>(
    `${apiBase}/api/github/repositories/${owner}/${repo}/pulls/${prNumber}`
  );
}
