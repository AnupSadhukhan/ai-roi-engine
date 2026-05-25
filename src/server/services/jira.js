/**
 * Jira integration service.
 * Pulls ticket, sprint, and team productivity metrics from the Jira REST API.
 */

import axios from 'axios';
import config from '../../../config/default.js';

export class JiraService {
  constructor(domain, email, apiToken) {
    this.domain = domain;
    this.client = axios.create({
      baseURL: `https://${domain}.atlassian.net/rest/api/${config.jira.apiVersion}`,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      auth: {
        username: email,
        password: apiToken,
      },
    });
    this.agileClient = axios.create({
      baseURL: `https://${domain}.atlassian.net/rest/agile/1.0`,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      auth: {
        username: email,
        password: apiToken,
      },
    });
    this.maxResults = config.jira.maxResults;
  }

  /**
   * List all projects accessible to the authenticated user.
   */
  async getProjects() {
    const { data } = await this.client.get('/project', {
      params: { maxResults: this.maxResults, expand: 'lead' },
    });

    return data.map((p) => ({
      id: p.id,
      key: p.key,
      name: p.name,
      lead: p.lead?.displayName,
      projectType: p.projectTypeKey,
    }));
  }

  /**
   * Get ticket-level productivity metrics for a project in a date range.
   */
  async getTicketMetrics(projectKey, since, until) {
    // JQL to find issues resolved in the date range
    const jql = `project = ${projectKey} AND resolved >= "${since}" AND resolved <= "${until}" ORDER BY resolved DESC`;

    const issues = await this._searchIssues(jql);

    if (issues.length === 0) {
      return this._emptyTicketMetrics(since, until);
    }

    const resolutionTimes = [];
    const firstResponseTimes = [];
    let totalStoryPoints = 0;
    let ticketsCompleted = 0;

    for (const issue of issues) {
      const fields = issue.fields;

      // Resolution time: created → resolved
      if (fields.resolutiondate && fields.created) {
        const created = new Date(fields.created);
        const resolved = new Date(fields.resolutiondate);
        const diffDays = (resolved - created) / (1000 * 60 * 60 * 24);
        resolutionTimes.push(diffDays);
      }

      // First response time: created → first comment
      if (fields.comment && fields.comment.comments && fields.comment.comments.length > 0) {
        const created = new Date(fields.created);
        const firstComment = new Date(fields.comment.comments[0].created);
        const diffHours = (firstComment - created) / (1000 * 60 * 60);
        firstResponseTimes.push(diffHours);
      }

      // Story points
      const storyPoints = fields.story_points || fields.customfield_10016 || 0;
      totalStoryPoints += storyPoints;

      if (fields.resolutiondate) {
        ticketsCompleted++;
      }
    }

    // Calculate weekly throughput
    const sinceDate = new Date(since);
    const untilDate = new Date(until);
    const weekSpan = Math.max(1, (untilDate - sinceDate) / (7 * 24 * 60 * 60 * 1000));

    return {
      periodStart: since,
      periodEnd: until,
      ticketsCompleted,
      avgResolutionTimeDays: this._avg(resolutionTimes),
      medianResolutionTimeDays: this._median(resolutionTimes),
      avgFirstResponseTimeHours: this._avg(firstResponseTimes),
      medianFirstResponseTimeHours: this._median(firstResponseTimes),
      storyPointsCompleted: totalStoryPoints,
      ticketsPerWeek: Math.round((ticketsCompleted / weekSpan) * 10) / 10,
    };
  }

  /**
   * Get team-level breakdowns of Jira metrics.
   */
  async getTeamMetrics(projectKey, since, until) {
    const jql = `project = ${projectKey} AND resolved >= "${since}" AND resolved <= "${until}" ORDER BY resolved DESC`;
    const issues = await this._searchIssues(jql);

    // Group issues by assignee team (or individual if no team info)
    const teamMap = new Map();

    for (const issue of issues) {
      const fields = issue.fields;
      const assignee = fields.assignee?.displayName || 'Unassigned';
      // Use component as a proxy for team if available
      const team =
        fields.components && fields.components.length > 0
          ? fields.components[0].name
          : assignee;

      if (!teamMap.has(team)) {
        teamMap.set(team, {
          name: team,
          ticketsCompleted: 0,
          totalStoryPoints: 0,
          resolutionTimes: [],
        });
      }

      const t = teamMap.get(team);
      t.ticketsCompleted++;

      const storyPoints = fields.story_points || fields.customfield_10016 || 0;
      t.totalStoryPoints += storyPoints;

      if (fields.resolutiondate && fields.created) {
        const diffDays =
          (new Date(fields.resolutiondate) - new Date(fields.created)) /
          (1000 * 60 * 60 * 24);
        t.resolutionTimes.push(diffDays);
      }
    }

    const teams = Array.from(teamMap.values()).map((t) => ({
      name: t.name,
      ticketsCompleted: t.ticketsCompleted,
      storyPointsCompleted: t.totalStoryPoints,
      avgResolutionTimeDays: this._avg(t.resolutionTimes),
    }));

    return {
      periodStart: since,
      periodEnd: until,
      teams: teams.sort((a, b) => b.storyPointsCompleted - a.storyPointsCompleted),
    };
  }

  /**
   * Get cycle time metrics (time in each workflow status).
   */
  async getCycleTimeMetrics(projectKey, since, until) {
    const jql = `project = ${projectKey} AND resolved >= "${since}" AND resolved <= "${until}" ORDER BY resolved DESC`;
    const issues = await this._searchIssues(jql, ['changelog']);

    const cycleTimes = [];
    const statusDurations = new Map();

    for (const issue of issues) {
      const fields = issue.fields;
      const changelog = issue.changelog;

      if (!changelog || !changelog.histories) continue;

      // Track time in each status
      let currentStatus = null;
      let currentStatusStart = new Date(fields.created);
      const statusTimes = new Map();

      // Sort histories chronologically
      const histories = [...changelog.histories].sort(
        (a, b) => new Date(a.created) - new Date(b.created)
      );

      for (const history of histories) {
        for (const item of history.items) {
          if (item.field === 'status') {
            const transitionTime = new Date(history.created);

            if (currentStatus) {
              const duration = (transitionTime - currentStatusStart) / (1000 * 60 * 60);
              const existing = statusTimes.get(currentStatus) || 0;
              statusTimes.set(currentStatus, existing + duration);
            }

            currentStatus = item.toString;
            currentStatusStart = transitionTime;
          }
        }
      }

      // Total cycle time (created → resolved)
      if (fields.resolutiondate) {
        const totalHours =
          (new Date(fields.resolutiondate) - new Date(fields.created)) / (1000 * 60 * 60);
        cycleTimes.push(totalHours);
      }

      // Accumulate status durations
      for (const [status, hours] of statusTimes) {
        if (!statusDurations.has(status)) {
          statusDurations.set(status, []);
        }
        statusDurations.get(status).push(hours);
      }
    }

    // Average time in each status
    const avgStatusDurations = {};
    for (const [status, durations] of statusDurations) {
      avgStatusDurations[status] = this._avg(durations);
    }

    return {
      periodStart: since,
      periodEnd: until,
      totalIssuesAnalyzed: issues.length,
      avgCycleTimeHours: this._avg(cycleTimes),
      medianCycleTimeHours: this._median(cycleTimes),
      avgStatusDurationsHours: avgStatusDurations,
    };
  }

  /**
   * Get sprint velocity data from Jira Agile API.
   */
  async getSprintVelocity(boardId, sprintCount = 10) {
    try {
      const { data } = await this.agileClient.get(`/board/${boardId}/sprint`, {
        params: { state: 'closed', maxResults: sprintCount },
      });

      const sprints = data.values || [];
      const velocities = [];

      for (const sprint of sprints) {
        const { data: sprintReport } = await this.agileClient.get(
          `/sprint/${sprint.id}/issue`,
          { params: { maxResults: 200 } }
        );

        let completedPoints = 0;
        for (const issue of sprintReport.issues || []) {
          if (issue.fields?.status?.statusCategory?.key === 'done') {
            completedPoints +=
              issue.fields?.story_points || issue.fields?.customfield_10016 || 0;
          }
        }

        velocities.push({
          sprintId: sprint.id,
          sprintName: sprint.name,
          startDate: sprint.startDate,
          endDate: sprint.endDate,
          completedPoints,
        });
      }

      return velocities;
    } catch (err) {
      // Agile API might not be available for all project types
      console.warn('Sprint velocity fetch failed:', err.message);
      return [];
    }
  }

  // ─── Private helpers ────────────────────────────────────────────────

  async _searchIssues(jql, expand = ['changelog']) {
    const results = [];
    let startAt = 0;

    while (true) {
      const { data } = await this.client.get('/search', {
        params: {
          jql,
          maxResults: this.maxResults,
          startAt,
          expand: expand.join(','),
          fields:
            'summary,status,assignee,reporter,created,resolutiondate,components,story_points,customfield_10016,comment,issuetype,priority',
        },
      });

      results.push(...data.issues);

      if (results.length >= data.total || data.issues.length === 0) break;
      startAt += this.maxResults;
    }

    return results;
  }

  _emptyTicketMetrics(since, until) {
    return {
      periodStart: since,
      periodEnd: until,
      ticketsCompleted: 0,
      avgResolutionTimeDays: 0,
      medianResolutionTimeDays: 0,
      avgFirstResponseTimeHours: 0,
      medianFirstResponseTimeHours: 0,
      storyPointsCompleted: 0,
      ticketsPerWeek: 0,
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

export default JiraService;
