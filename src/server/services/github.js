/**
 * GitHub integration service.
 * Pulls PR, code review, and developer productivity metrics from the GitHub API.
 */

import axios from 'axios';
import config from '../../../config/default.js';

export class GitHubService {
  constructor(accessToken) {
    this.client = axios.create({
      baseURL: config.github.apiBaseUrl,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });
    this.perPage = config.github.perPage;
    this.maxPages = config.github.maxPagesPerRequest;
  }

  /**
   * Paginate through all pages of a GitHub API endpoint.
   */
  async _paginate(url, params = {}) {
    const results = [];
    let page = 1;

    while (page <= this.maxPages) {
      const { data, headers } = await this.client.get(url, {
        params: { ...params, per_page: this.perPage, page },
      });

      results.push(...data);

      // Check if there are more pages via Link header
      const linkHeader = headers.link || '';
      if (!linkHeader.includes('rel="next"')) break;
      page++;
    }

    return results;
  }

  /**
   * List all repositories accessible to the authenticated user/org.
   */
  async getRepositories() {
    const repos = await this._paginate('/user/repos', {
      sort: 'pushed',
      direction: 'desc',
    });

    return repos.map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      owner: r.owner.login,
      private: r.private,
      defaultBranch: r.default_branch,
      language: r.language,
      pushedAt: r.pushed_at,
      openIssues: r.open_issues_count,
    }));
  }

  /**
   * Get pull request productivity metrics for a repo in a date range.
   * Returns aggregate stats and raw data for further analysis.
   */
  async getPullRequestMetrics(owner, repo, since, until) {
    // Fetch merged PRs in the date range
    const pulls = await this._paginate(`/repos/${owner}/${repo}/pulls`, {
      state: 'closed',
      sort: 'updated',
      direction: 'desc',
    });

    const sinceDate = new Date(since);
    const untilDate = new Date(until);

    // Filter to PRs merged within the date range
    const mergedPRs = pulls.filter((pr) => {
      if (!pr.merged_at) return false;
      const mergedAt = new Date(pr.merged_at);
      return mergedAt >= sinceDate && mergedAt <= untilDate;
    });

    if (mergedPRs.length === 0) {
      return this._emptyPRMetrics(since, until);
    }

    // Calculate metrics for each PR
    const prMetrics = await Promise.all(
      mergedPRs.map(async (pr) => {
        const reviews = await this._getReviewsForPR(owner, repo, pr.number);
        return this._calculateSinglePRMetrics(pr, reviews);
      })
    );

    // Aggregate
    const mergeTimes = prMetrics.map((m) => m.mergeTimeHours).filter(Boolean);
    const reviewTimes = prMetrics.map((m) => m.firstReviewTimeHours).filter(Boolean);
    const commitsPerPR = prMetrics.map((m) => m.commits);
    const mergeSuccessCount = mergedPRs.length;
    const totalClosedInRange = pulls.filter((pr) => {
      const closedAt = new Date(pr.closed_at);
      return closedAt >= sinceDate && closedAt <= untilDate;
    }).length;

    // Calculate weekly throughput
    const weekSpan = Math.max(1, (untilDate - sinceDate) / (7 * 24 * 60 * 60 * 1000));

    return {
      periodStart: since,
      periodEnd: until,
      totalMerged: mergedPRs.length,
      avgMergeTimeHours: this._avg(mergeTimes),
      medianMergeTimeHours: this._median(mergeTimes),
      avgFirstReviewTimeHours: this._avg(reviewTimes),
      medianFirstReviewTimeHours: this._median(reviewTimes),
      prThroughputPerWeek: Math.round((mergedPRs.length / weekSpan) * 10) / 10,
      avgCommitsPerPR: this._avg(commitsPerPR),
      mergeSuccessRate: totalClosedInRange > 0
        ? Math.round((mergeSuccessCount / totalClosedInRange) * 1000) / 10
        : 0,
      rawMetrics: prMetrics,
    };
  }

  /**
   * Get code review metrics (review depth, turnaround, approval rates).
   */
  async getCodeReviewMetrics(owner, repo, since, until) {
    const pulls = await this._paginate(`/repos/${owner}/${repo}/pulls`, {
      state: 'closed',
      sort: 'updated',
      direction: 'desc',
    });

    const sinceDate = new Date(since);
    const untilDate = new Date(until);

    const relevantPRs = pulls.filter((pr) => {
      const closedAt = new Date(pr.closed_at);
      return closedAt >= sinceDate && closedAt <= untilDate;
    });

    let totalReviews = 0;
    let totalComments = 0;
    let approvedOnFirstReview = 0;
    const reviewTurnarounds = [];

    for (const pr of relevantPRs) {
      const reviews = await this._getReviewsForPR(owner, repo, pr.number);
      totalReviews += reviews.length;

      // Count review comments
      const comments = await this.client.get(
        `/repos/${owner}/${repo}/pulls/${pr.number}/comments`
      );
      totalComments += comments.data.length;

      // Check if approved on first review
      if (reviews.length > 0 && reviews[0].state === 'APPROVED') {
        approvedOnFirstReview++;
      }

      // Review turnaround: time from PR creation to first review
      if (reviews.length > 0) {
        const prCreated = new Date(pr.created_at);
        const firstReview = new Date(reviews[0].submitted_at);
        reviewTurnarounds.push((firstReview - prCreated) / (1000 * 60 * 60));
      }
    }

    return {
      periodStart: since,
      periodEnd: until,
      totalPRsReviewed: relevantPRs.length,
      totalReviews,
      avgReviewsPerPR: relevantPRs.length > 0
        ? Math.round((totalReviews / relevantPRs.length) * 10) / 10
        : 0,
      totalReviewComments: totalComments,
      avgCommentsPerPR: relevantPRs.length > 0
        ? Math.round((totalComments / relevantPRs.length) * 10) / 10
        : 0,
      firstReviewApprovalRate: relevantPRs.length > 0
        ? Math.round((approvedOnFirstReview / relevantPRs.length) * 1000) / 10
        : 0,
      avgReviewTurnaroundHours: this._avg(reviewTurnarounds),
      medianReviewTurnaroundHours: this._median(reviewTurnarounds),
    };
  }

  /**
   * Get per-developer productivity metrics.
   */
  async getDeveloperMetrics(owner, repo, since, until) {
    const pulls = await this._paginate(`/repos/${owner}/${repo}/pulls`, {
      state: 'all',
      sort: 'updated',
      direction: 'desc',
    });

    const sinceDate = new Date(since);
    const untilDate = new Date(until);

    const relevantPRs = pulls.filter((pr) => {
      const createdAt = new Date(pr.created_at);
      return createdAt >= sinceDate && createdAt <= untilDate;
    });

    // Group by author
    const devMap = new Map();

    for (const pr of relevantPRs) {
      const login = pr.user?.login;
      if (!login) continue;

      if (!devMap.has(login)) {
        devMap.set(login, {
          login,
          avatarUrl: pr.user.avatar_url,
          prsOpened: 0,
          prsMerged: 0,
          totalAdditions: 0,
          totalDeletions: 0,
          avgMergeTimeHours: [],
        });
      }

      const dev = devMap.get(login);
      dev.prsOpened++;
      if (pr.merged_at) {
        dev.prsMerged++;
        const mergeTime =
          (new Date(pr.merged_at) - new Date(pr.created_at)) / (1000 * 60 * 60);
        dev.avgMergeTimeHours.push(mergeTime);
      }
    }

    // Finalize averages
    const developers = Array.from(devMap.values()).map((dev) => ({
      login: dev.login,
      avatarUrl: dev.avatarUrl,
      prsOpened: dev.prsOpened,
      prsMerged: dev.prsMerged,
      mergeRate: dev.prsOpened > 0
        ? Math.round((dev.prsMerged / dev.prsOpened) * 1000) / 10
        : 0,
      avgMergeTimeHours: this._avg(dev.avgMergeTimeHours),
    }));

    return {
      periodStart: since,
      periodEnd: until,
      totalDevelopers: developers.length,
      developers: developers.sort((a, b) => b.prsMerged - a.prsMerged),
    };
  }

  // ─── Private helpers ────────────────────────────────────────────────

  async _getReviewsForPR(owner, repo, prNumber) {
    const { data } = await this.client.get(
      `/repos/${owner}/${repo}/pulls/${prNumber}/reviews`
    );
    return data.sort(
      (a, b) => new Date(a.submitted_at) - new Date(b.submitted_at)
    );
  }

  _calculateSinglePRMetrics(pr, reviews) {
    const created = new Date(pr.created_at);
    const merged = pr.merged_at ? new Date(pr.merged_at) : null;

    const mergeTimeHours = merged
      ? (merged - created) / (1000 * 60 * 60)
      : null;

    const firstReviewTimeHours =
      reviews.length > 0
        ? (new Date(reviews[0].submitted_at) - created) / (1000 * 60 * 60)
        : null;

    return {
      number: pr.number,
      title: pr.title,
      author: pr.user?.login,
      createdAt: pr.created_at,
      mergedAt: pr.merged_at,
      mergeTimeHours,
      firstReviewTimeHours,
      reviewCount: reviews.length,
      commits: pr.commits || 0,
      additions: pr.additions || 0,
      deletions: pr.deletions || 0,
    };
  }

  _emptyPRMetrics(since, until) {
    return {
      periodStart: since,
      periodEnd: until,
      totalMerged: 0,
      avgMergeTimeHours: 0,
      medianMergeTimeHours: 0,
      avgFirstReviewTimeHours: 0,
      medianFirstReviewTimeHours: 0,
      prThroughputPerWeek: 0,
      avgCommitsPerPR: 0,
      mergeSuccessRate: 0,
      rawMetrics: [],
    };
  }

  _avg(arr) {
    if (!arr.length) return 0;
    return Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 100) / 100;
  }

  _median(arr) {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const val =
      sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];
    return Math.round(val * 100) / 100;
  }
}

export default GitHubService;
