/**
 * Core ROI Calculation Engine.
 *
 * This is the central value proposition of the product. It takes raw metrics
 * from GitHub and Jira, splits them into pre-AI and post-AI periods, and
 * computes the dollar value of AI tool investments.
 *
 * Key concepts:
 * - "Pre-AI period": metrics collected before the earliest AI tool adoption date
 * - "Post-AI period": metrics collected after the latest AI tool adoption date
 * - Time savings are converted to dollar value using configurable hourly rates
 * - Indirect gains (fewer meetings, less context-switching) use a conservative multiplier
 */

import { getDb } from '../models/database.js';
import config from '../../../config/default.js';

export class ROIEngine {
  constructor() {
    this.db = getDb();
    this.config = config.roi;
  }

  // ─── Main Entry Point ────────────────────────────────────────────────

  /**
   * Calculate comprehensive ROI for an organization.
   * This is what the dashboard calls — it returns everything needed to
   * show the value of AI investments.
   *
   * @param {string} orgId - Organization ID
   * @param {object} options - Optional overrides (hourlyCost, etc.)
   * @returns {object} Full ROI report
   */
  async calculateROI(orgId, options = {}) {
    const hourlyCost = options.hourlyCost || this._getOrgHourlyCost(orgId);
    const aiTools = this._getAITools(orgId);

    if (aiTools.length === 0) {
      return {
        status: 'no_ai_tools',
        message: 'No AI tools configured. Add your AI tools to start tracking ROI.',
        data: null,
      };
    }

    // Find the earliest adoption date to split pre/post periods
    const adoptionDate = this._getEarliestAdoptionDate(aiTools);
    const preMetrics = this._getMetricsForPeriod(orgId, false);
    const postMetrics = this._getMetricsForPeriod(orgId, true);

    if (preMetrics.length === 0 || postMetrics.length === 0) {
      return {
        status: 'insufficient_data',
        message: 'Need both pre-AI and post-AI metric data. Sync your integrations to collect data.',
        data: null,
      };
    }

    // Group metrics by type for comparison
    const preGrouped = this._groupMetricsByType(preMetrics);
    const postGrouped = this._groupMetricsByType(postMetrics);

    // Calculate deltas for every metric type
    const deltas = {};
    const allTypes = new Set([...Object.keys(preGrouped), ...Object.keys(postGrouped)]);
    for (const type of allTypes) {
      if (preGrouped[type] && postGrouped[type]) {
        deltas[type] = this.calculateMetricDelta(preGrouped[type], postGrouped[type]);
      }
    }

    // Calculate time savings
    const timeSavings = this._calculateTimeSavings(preGrouped, postGrouped, orgId);

    // Calculate dollar value
    const monthlyToolCost = this._getMonthlyToolCost(aiTools);
    const dollarValue = this.estimateDollarValue(timeSavings.totalHoursPerMonth, hourlyCost);
    const payback = this.calculatePaybackPeriod(
      monthlyToolCost,
      timeSavings.totalHoursPerMonth,
      hourlyCost
    );

    // Determine how many months of post-AI data we have
    const postMonths = this._getMonthsOfData(postMetrics);

    // Project annual ROI
    const annualProjection = this.projectAnnualROI(
      { monthlySavings: dollarValue.monthlySavings, monthlyToolCost },
      postMonths
    );

    return {
      status: 'success',
      data: {
        summary: {
          adoptionDate,
          monthsTracked: postMonths,
          totalInvestment: monthlyToolCost * postMonths,
          totalSavings: dollarValue.monthlySavings * postMonths,
          netROI: (dollarValue.monthlySavings * postMonths) - (monthlyToolCost * postMonths),
          roiPercentage: monthlyToolCost > 0
            ? Math.round(((dollarValue.monthlySavings - monthlyToolCost) / monthlyToolCost) * 10000) / 100
            : 0,
          paybackPeriodMonths: payback.months,
          paybackReached: payback.reached,
        },
        timeSavings,
        dollarValue,
        deltas,
        aiTools: aiTools.map((t) => ({
          name: t.name,
          monthlyCost: t.monthly_cost * t.seat_count,
          seatCount: t.seat_count,
          adoptionDate: t.adoption_date,
        })),
        monthlyToolCost,
        annualProjection,
      },
    };
  }

  // ─── Metric Comparison ───────────────────────────────────────────────

  /**
   * Calculate the percentage change between pre-AI and post-AI metric sets.
   * Handles both "lower is better" (merge time) and "higher is better" (throughput).
   */
  calculateMetricDelta(preMetrics, postMetrics) {
    const preAvg = this._avgMetricValue(preMetrics);
    const postAvg = this._avgMetricValue(postMetrics);

    if (preAvg === 0) {
      return { preAvg, postAvg, absoluteChange: postAvg, percentChange: 0, direction: 'neutral' };
    }

    const absoluteChange = postAvg - preAvg;
    const percentChange = Math.round(((postAvg - preAvg) / preAvg) * 10000) / 100;

    // Determine if the change is an improvement based on metric type
    const metricType = preMetrics[0]?.metric_type || '';
    const lowerIsBetter = this._isLowerBetter(metricType);

    let direction;
    if (absoluteChange === 0) direction = 'neutral';
    else if (lowerIsBetter) direction = absoluteChange < 0 ? 'improved' : 'regressed';
    else direction = absoluteChange > 0 ? 'improved' : 'regressed';

    return {
      preAvg: Math.round(preAvg * 100) / 100,
      postAvg: Math.round(postAvg * 100) / 100,
      absoluteChange: Math.round(absoluteChange * 100) / 100,
      percentChange,
      direction,
    };
  }

  // ─── Dollar Value Calculations ──────────────────────────────────────

  /**
   * Convert time saved into dollar value.
   */
  estimateDollarValue(hoursPerMonth, avgHourlyCost) {
    const directSavings = hoursPerMonth * avgHourlyCost;
    const indirectSavings = directSavings * (this.config.indirectGainMultiplier - 1);
    const totalMonthlySavings = directSavings + indirectSavings;

    return {
      hoursPerMonth: Math.round(hoursPerMonth * 10) / 10,
      directMonthlySavings: Math.round(directSavings),
      indirectMonthlySavings: Math.round(indirectSavings),
      monthlySavings: Math.round(totalMonthlySavings),
      annualSavings: Math.round(totalMonthlySavings * 12),
      hourlyRate: avgHourlyCost,
    };
  }

  /**
   * Calculate how many months until the AI investment pays for itself.
   */
  calculatePaybackPeriod(monthlyAICost, monthlyTimeSavedHours, avgHourlyCost) {
    const monthlySavings = monthlyTimeSavedHours * avgHourlyCost * this.config.indirectGainMultiplier;

    if (monthlySavings <= 0) {
      return { months: Infinity, reached: false, monthlySavings: 0, monthlyAICost };
    }

    if (monthlySavings >= monthlyAICost) {
      // Already paying for itself — payback period is less than 1 month
      const months = Math.round((monthlyAICost / monthlySavings) * 100) / 100;
      return { months, reached: true, monthlySavings: Math.round(monthlySavings), monthlyAICost };
    }

    // Not yet paying for itself
    const months = Math.round((monthlyAICost / monthlySavings) * 100) / 100;
    return {
      months,
      reached: monthlySavings >= monthlyAICost,
      monthlySavings: Math.round(monthlySavings),
      monthlyAICost,
    };
  }

  // ─── Benchmarks ─────────────────────────────────────────────────────

  /**
   * Compare an org's metrics against industry benchmarks.
   */
  generateBenchmarkComparison(orgMetrics, industry, companySize) {
    const benchmarks = this.db
      .prepare(
        `SELECT metric_type, avg_value, percentile_25, percentile_75, sample_size
         FROM benchmarks
         WHERE industry = ? AND company_size = ?`
      )
      .all(industry, companySize);

    if (benchmarks.length === 0) {
      return { available: false, message: 'No benchmark data for this industry/size combination.' };
    }

    const comparisons = benchmarks.map((bm) => {
      const orgValue = orgMetrics[bm.metric_type];
      if (orgValue === undefined || orgValue === null) {
        return { metricType: bm.metric_type, status: 'no_data' };
      }

      const lowerIsBetter = this._isLowerBetter(bm.metric_type);
      let percentile;

      if (lowerIsBetter) {
        // For "lower is better" metrics: if org is below p25, they're top quartile
        if (orgValue <= bm.percentile_25) percentile = 'top_25';
        else if (orgValue <= bm.avg_value) percentile = 'above_average';
        else if (orgValue <= bm.percentile_75) percentile = 'below_average';
        else percentile = 'bottom_25';
      } else {
        if (orgValue >= bm.percentile_75) percentile = 'top_25';
        else if (orgValue >= bm.avg_value) percentile = 'above_average';
        else if (orgValue >= bm.percentile_25) percentile = 'below_average';
        else percentile = 'bottom_25';
      }

      return {
        metricType: bm.metric_type,
        orgValue: Math.round(orgValue * 100) / 100,
        industryAvg: bm.avg_value,
        percentile25: bm.percentile_25,
        percentile75: bm.percentile_75,
        ranking: percentile,
        sampleSize: bm.sample_size,
      };
    });

    return {
      available: true,
      industry,
      companySize,
      comparisons,
    };
  }

  // ─── Projections ────────────────────────────────────────────────────

  /**
   * Project annual ROI based on current trends.
   * Uses months of data to estimate confidence level.
   */
  projectAnnualROI(currentMetrics, monthsOfData) {
    const { monthlySavings, monthlyToolCost } = currentMetrics;
    const monthlyNet = monthlySavings - monthlyToolCost;

    // Confidence increases with more data, maxes out at ~12 months
    const confidenceScore = Math.min(95, Math.round((monthsOfData / 12) * 95));

    // Conservative estimate uses 80% of observed savings
    const conservativeMultiplier = 0.8;
    // Optimistic estimate assumes continued improvement (diminishing returns curve)
    const optimisticMultiplier = 1 + (0.3 * Math.max(0, 1 - monthsOfData / 12));

    return {
      monthsOfData,
      confidenceScore,
      projected: {
        annualSavings: Math.round(monthlySavings * 12),
        annualCost: Math.round(monthlyToolCost * 12),
        annualNetROI: Math.round(monthlyNet * 12),
        annualROIPercentage: monthlyToolCost > 0
          ? Math.round(((monthlySavings - monthlyToolCost) / monthlyToolCost) * 10000) / 100
          : 0,
      },
      conservative: {
        annualSavings: Math.round(monthlySavings * 12 * conservativeMultiplier),
        annualNetROI: Math.round((monthlySavings * conservativeMultiplier - monthlyToolCost) * 12),
      },
      optimistic: {
        annualSavings: Math.round(monthlySavings * 12 * optimisticMultiplier),
        annualNetROI: Math.round((monthlySavings * optimisticMultiplier - monthlyToolCost) * 12),
      },
    };
  }

  // ─── Dashboard Summary ──────────────────────────────────────────────

  /**
   * High-level summary for the main dashboard.
   * Designed to be fast — uses pre-computed aggregates where possible.
   */
  async getROISummary(orgId) {
    const result = await this.calculateROI(orgId);

    if (result.status !== 'success') {
      return result;
    }

    const { summary, timeSavings, dollarValue, aiTools } = result.data;

    // Get the top 3 most-improved metrics
    const topImprovements = Object.entries(result.data.deltas)
      .filter(([, d]) => d.direction === 'improved')
      .sort((a, b) => Math.abs(b[1].percentChange) - Math.abs(a[1].percentChange))
      .slice(0, 3)
      .map(([type, delta]) => ({
        metric: this._humanReadableMetric(type),
        improvement: `${Math.abs(delta.percentChange)}%`,
        preValue: delta.preAvg,
        postValue: delta.postAvg,
      }));

    return {
      status: 'success',
      data: {
        headline: {
          roiPercentage: summary.roiPercentage,
          netSavings: summary.netROI,
          monthlyValue: dollarValue.monthlySavings,
          paybackMonths: summary.paybackPeriodMonths,
        },
        timeSavings: {
          hoursPerMonth: timeSavings.totalHoursPerMonth,
          hoursPerDev: timeSavings.hoursPerDevPerMonth,
          fteEquivalent: Math.round(
            (timeSavings.totalHoursPerMonth /
              (this.config.workingHoursPerDay * this.config.workingDaysPerMonth)) *
              100
          ) / 100,
        },
        topImprovements,
        investment: {
          monthlyToolCost: result.data.monthlyToolCost,
          toolCount: aiTools.length,
          totalSeats: aiTools.reduce((sum, t) => sum + t.seatCount, 0),
        },
      },
    };
  }

  // ─── Private Helpers ────────────────────────────────────────────────

  /**
   * Get the configured hourly cost for an org, falling back to default.
   */
  _getOrgHourlyCost(orgId) {
    const org = this.db.prepare('SELECT settings FROM organizations WHERE id = ?').get(orgId);
    if (org?.settings) {
      try {
        const settings = JSON.parse(org.settings);
        if (settings.devHourlyCost) return settings.devHourlyCost;
      } catch { /* use default */ }
    }
    return this.config.defaultDevHourlyCost;
  }

  /**
   * Get all AI tools for an org.
   */
  _getAITools(orgId) {
    return this.db.prepare('SELECT * FROM ai_tools WHERE org_id = ?').all(orgId);
  }

  /**
   * Find the earliest AI tool adoption date for the org.
   */
  _getEarliestAdoptionDate(aiTools) {
    const dates = aiTools.map((t) => t.adoption_date).sort();
    return dates[0] || null;
  }

  /**
   * Get all metric snapshots for an org in either the pre-AI or post-AI period.
   */
  _getMetricsForPeriod(orgId, isAIPeriod) {
    return this.db
      .prepare(
        `SELECT * FROM metrics_snapshots
         WHERE org_id = ? AND is_ai_period = ?
         ORDER BY period_start ASC`
      )
      .all(orgId, isAIPeriod ? 1 : 0);
  }

  /**
   * Group metrics by their type.
   */
  _groupMetricsByType(metrics) {
    const grouped = {};
    for (const m of metrics) {
      if (!grouped[m.metric_type]) grouped[m.metric_type] = [];
      grouped[m.metric_type].push(m);
    }
    return grouped;
  }

  /**
   * Calculate aggregate time savings across all metric types.
   */
  _calculateTimeSavings(preGrouped, postGrouped, orgId) {
    let totalHoursPerMonth = 0;
    const breakdown = [];

    // PR merge time savings
    const prMergeTimePre = this._avgMetricValue(preGrouped.pr_merge_time || []);
    const prMergeTimePost = this._avgMetricValue(postGrouped.pr_merge_time || []);
    if (prMergeTimePre > 0 && prMergeTimePost < prMergeTimePre) {
      const prThroughput = this._avgMetricValue(postGrouped.pr_throughput || []) || 12;
      const hoursSavedPerPR = (prMergeTimePre - prMergeTimePost);
      const monthlyPRs = prThroughput * 4.33; // weeks per month
      const prHoursSaved = hoursSavedPerPR * monthlyPRs;
      totalHoursPerMonth += prHoursSaved;
      breakdown.push({
        category: 'PR Merge Time',
        hoursSaved: Math.round(prHoursSaved * 10) / 10,
        description: `${Math.round(hoursSavedPerPR * 10) / 10}h saved per PR × ${Math.round(monthlyPRs)} PRs/month`,
      });
    }

    // Code review time savings
    const reviewTimePre = this._avgMetricValue(preGrouped.pr_review_time || []);
    const reviewTimePost = this._avgMetricValue(postGrouped.pr_review_time || []);
    if (reviewTimePre > 0 && reviewTimePost < reviewTimePre) {
      const prThroughput = this._avgMetricValue(postGrouped.pr_throughput || []) || 12;
      const hoursSavedPerReview = reviewTimePre - reviewTimePost;
      const monthlyReviews = prThroughput * 4.33;
      const reviewHoursSaved = hoursSavedPerReview * monthlyReviews;
      totalHoursPerMonth += reviewHoursSaved;
      breakdown.push({
        category: 'Code Review Time',
        hoursSaved: Math.round(reviewHoursSaved * 10) / 10,
        description: `${Math.round(hoursSavedPerReview * 10) / 10}h saved per review × ${Math.round(monthlyReviews)} reviews/month`,
      });
    }

    // Ticket resolution time savings
    const ticketTimePre = this._avgMetricValue(preGrouped.ticket_resolution_time || []);
    const ticketTimePost = this._avgMetricValue(postGrouped.ticket_resolution_time || []);
    if (ticketTimePre > 0 && ticketTimePost < ticketTimePre) {
      const ticketThroughput = this._avgMetricValue(postGrouped.tickets_completed || []) || 20;
      const daysSavedPerTicket = ticketTimePre - ticketTimePost;
      const hoursSavedPerTicket = daysSavedPerTicket * this.config.workingHoursPerDay;
      // Not all ticket time is dev time — use a fraction
      const devTimeFraction = 0.4;
      const ticketHoursSaved = hoursSavedPerTicket * ticketThroughput * devTimeFraction;
      totalHoursPerMonth += ticketHoursSaved;
      breakdown.push({
        category: 'Ticket Resolution',
        hoursSaved: Math.round(ticketHoursSaved * 10) / 10,
        description: `${Math.round(daysSavedPerTicket * 10) / 10} days saved per ticket × ${ticketThroughput} tickets/month`,
      });
    }

    // Get team size for per-dev calculation
    const teams = this.db.prepare('SELECT members FROM teams WHERE org_id = ?').all(orgId);
    let totalDevs = 0;
    for (const team of teams) {
      try {
        const members = JSON.parse(team.members || '[]');
        totalDevs += members.length;
      } catch { /* skip */ }
    }
    totalDevs = Math.max(totalDevs, 1);

    return {
      totalHoursPerMonth: Math.round(totalHoursPerMonth * 10) / 10,
      hoursPerDevPerMonth: Math.round((totalHoursPerMonth / totalDevs) * 10) / 10,
      totalDevs,
      breakdown,
    };
  }

  /**
   * Get the total monthly cost of all AI tools.
   */
  _getMonthlyToolCost(aiTools) {
    return aiTools.reduce((sum, tool) => sum + tool.monthly_cost * tool.seat_count, 0);
  }

  /**
   * Calculate how many months of data exist in a metrics set.
   */
  _getMonthsOfData(metrics) {
    if (metrics.length === 0) return 0;
    const dates = metrics.map((m) => new Date(m.period_start));
    const min = Math.min(...dates);
    const max = Math.max(...dates);
    return Math.max(1, Math.round((max - min) / (30 * 24 * 60 * 60 * 1000)));
  }

  /**
   * Average the 'value' field across a set of metric snapshots.
   */
  _avgMetricValue(metrics) {
    if (!metrics || metrics.length === 0) return 0;
    const sum = metrics.reduce((s, m) => s + m.value, 0);
    return sum / metrics.length;
  }

  /**
   * Return true for metrics where lower numbers = better performance.
   */
  _isLowerBetter(metricType) {
    const lowerBetterMetrics = [
      'pr_merge_time',
      'pr_review_time',
      'first_review_time',
      'ticket_resolution_time',
      'ticket_first_response',
      'cycle_time',
      'code_churn_rate',
    ];
    return lowerBetterMetrics.includes(metricType);
  }

  /**
   * Convert a metric type slug to a human-readable label.
   */
  _humanReadableMetric(type) {
    const labels = {
      pr_merge_time: 'PR Merge Time',
      pr_review_time: 'Code Review Time',
      pr_throughput: 'PR Throughput',
      first_review_time: 'First Review Time',
      commits_per_pr: 'Commits per PR',
      merge_success_rate: 'Merge Success Rate',
      ticket_resolution_time: 'Ticket Resolution Time',
      ticket_first_response: 'First Response Time',
      tickets_completed: 'Tickets Completed',
      story_points_completed: 'Story Points',
      sprint_velocity: 'Sprint Velocity',
      cycle_time: 'Cycle Time',
      deployment_frequency: 'Deployment Frequency',
      code_churn_rate: 'Code Churn Rate',
    };
    return labels[type] || type;
  }
}

export default ROIEngine;
