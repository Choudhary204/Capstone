/**
 * dashboard.js — Charts and dashboard analytics
 * Requires Chart.js (loaded via CDN in index.html)
 */

import { Storage } from './storage.js';

let riskChart    = null;
let trendChart   = null;
let scoreBarChart = null;

/* ── Initialize Dashboard ────────────────────────────────── */
export function initDashboard() {
  refreshStats();
  renderRecentSubmissions();
  initCharts();
}

/* ── Stats Cards ─────────────────────────────────────────── */
export function refreshStats() {
  const stats = Storage.getStats();

  setEl('stat-total',      stats.total       ?? 0);
  setEl('stat-avg-score',  stats.avgScore    ?? 0);
  setEl('stat-flagged',    stats.flagged     ?? 0);
  setEl('stat-high-risk',  stats.highRisk    ?? 0);
  setEl('stat-medium-risk',stats.mediumRisk  ?? 0);
  setEl('stat-low-risk',   stats.lowRisk     ?? 0);
  setEl('stat-completed',  stats.completed   ?? 0);
  setEl('stat-pending',    stats.pending     ?? 0);

  // Dynamic color on avg score
  const avgEl = document.getElementById('stat-avg-score');
  if (avgEl) {
    avgEl.style.color = stats.avgScore >= 70
      ? 'var(--success)' : stats.avgScore >= 40
      ? 'var(--warning)' : 'var(--danger)';
  }
}

/* ── Recent Submissions Table ────────────────────────────── */
export function renderRecentSubmissions() {
  const tbody = document.getElementById('recent-submissions-body');
  if (!tbody) return;

  const subs = Storage.getAll().slice(0, 10);

  if (!subs.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding:40px; color:var(--text-muted)">
          No submissions yet. <a href="submit.html">Submit your first assignment →</a>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = subs.map(s => `
    <tr>
      <td>${escHtml(s.studentName)}</td>
      <td>${escHtml(s.assignmentTitle)}</td>
      <td>${escHtml(s.course)}</td>
      <td>${s.originalityScore !== null ? scoreChip(s.originalityScore) : statusPill('pending')}</td>
      <td>${s.flagStatus ? riskBadge(s.flagStatus) : '—'}</td>
      <td>${s.confidenceLevel ? `<span class="badge badge-muted">${s.confidenceLevel}</span>` : '—'}</td>
      <td>
        ${s.status === 'complete'
          ? `<a href="results.html?id=${s.id}" class="btn btn-sm btn-outline">View Report</a>`
          : `<span style="color:var(--text-muted);font-size:0.8rem">Processing...</span>`
        }
      </td>
    </tr>
  `).join('');
}

/* ── Charts ──────────────────────────────────────────────── */
export function initCharts() {
  renderRiskChart();
  renderTrendChart();
}

function renderRiskChart() {
  const canvas = document.getElementById('chart-risk');
  if (!canvas) return;

  const stats = Storage.getStats();

  if (riskChart) { riskChart.destroy(); riskChart = null; }

  riskChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Low Risk', 'Medium Risk', 'High Risk'],
      datasets: [{
        data: [stats.lowRisk || 0, stats.mediumRisk || 0, stats.highRisk || 0],
        backgroundColor: [
          'hsla(145,70%,48%,0.85)',
          'hsla(45,95%,55%,0.85)',
          'hsla(5,80%,58%,0.85)',
        ],
        borderColor: [
          'hsl(145,70%,48%)',
          'hsl(45,95%,55%)',
          'hsl(5,80%,58%)',
        ],
        borderWidth: 2,
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: 'hsl(225,15%,65%)',
            padding: 16,
            font: { family: 'Inter', size: 12 },
            usePointStyle: true,
            pointStyleWidth: 10,
          },
        },
        tooltip: {
          backgroundColor: 'hsl(225,22%,12%)',
          borderColor: 'hsla(245,40%,60%,0.18)',
          borderWidth: 1,
          titleColor: 'hsl(225,20%,94%)',
          bodyColor: 'hsl(225,15%,65%)',
          padding: 12,
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.raw} submission${ctx.raw !== 1 ? 's' : ''}`,
          },
        },
      },
      animation: { animateScale: true, duration: 800, easing: 'easeOutQuart' },
    },
  });
}

function renderTrendChart() {
  const canvas = document.getElementById('chart-trend');
  if (!canvas) return;

  const subs = Storage.getAll()
    .filter(s => s.status === 'complete')
    .reverse() // chronological order
    .slice(-8); // last 8

  if (trendChart) { trendChart.destroy(); trendChart = null; }

  const labels = subs.map((s, i) => s.studentName?.split(' ')[0] || `Sub ${i+1}`);
  const scores = subs.map(s => s.originalityScore || 0);

  trendChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Originality Score',
        data: scores,
        borderColor: 'hsl(195,90%,55%)',
        backgroundColor: 'hsla(195,90%,55%,0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: scores.map(s =>
          s >= 70 ? 'hsl(145,70%,48%)' : s >= 40 ? 'hsl(45,95%,55%)' : 'hsl(5,80%,58%)'
        ),
        pointBorderColor: 'hsl(225,25%,9%)',
        pointBorderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 9,
        tension: 0.4,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          min: 0, max: 100,
          grid: { color: 'hsla(225,15%,40%,0.12)' },
          ticks: { color: 'hsl(225,15%,50%)', font: { family: 'Inter', size: 11 }, callback: v => v + '%' },
          border: { color: 'transparent' },
        },
        x: {
          grid: { display: false },
          ticks: { color: 'hsl(225,15%,50%)', font: { family: 'Inter', size: 11 } },
          border: { color: 'transparent' },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'hsl(225,22%,12%)',
          borderColor: 'hsla(245,40%,60%,0.18)',
          borderWidth: 1,
          titleColor: 'hsl(225,20%,94%)',
          bodyColor: 'hsl(225,15%,65%)',
          padding: 12,
          callbacks: {
            label: ctx => ` Originality: ${ctx.raw}%`,
          },
        },
      },
      animation: { duration: 800, easing: 'easeOutQuart' },
    },
  });
}

/* ── Score Bar Chart (all submissions) ──────────────────── */
export function renderScoreBarChart() {
  const canvas = document.getElementById('chart-scores');
  if (!canvas) return;

  const subs = Storage.getAll().filter(s => s.status === 'complete').slice(0, 12);

  if (scoreBarChart) { scoreBarChart.destroy(); scoreBarChart = null; }

  scoreBarChart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: subs.map(s => s.studentName?.split(' ')[0] || 'Unknown'),
      datasets: [
        {
          label: 'Originality %',
          data: subs.map(s => s.originalityScore || 0),
          backgroundColor: subs.map(s =>
            (s.originalityScore||0) >= 70 ? 'hsla(145,70%,48%,0.7)'
            : (s.originalityScore||0) >= 40 ? 'hsla(45,95%,55%,0.7)'
            : 'hsla(5,80%,58%,0.7)'
          ),
          borderColor: subs.map(s =>
            (s.originalityScore||0) >= 70 ? 'hsl(145,70%,48%)'
            : (s.originalityScore||0) >= 40 ? 'hsl(45,95%,55%)'
            : 'hsl(5,80%,58%)'
          ),
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: 'Consistency %',
          data: subs.map(s => s.consistencyScore || 0),
          backgroundColor: 'hsla(245,80%,65%,0.4)',
          borderColor: 'hsl(245,80%,65%)',
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          min: 0, max: 100,
          stacked: false,
          grid: { color: 'hsla(225,15%,40%,0.12)' },
          ticks: { color: 'hsl(225,15%,50%)', font: { family: 'Inter', size: 11 }, callback: v => v + '%' },
          border: { color: 'transparent' },
        },
        x: {
          grid: { display: false },
          ticks: { color: 'hsl(225,15%,50%)', font: { family: 'Inter', size: 11 } },
          border: { color: 'transparent' },
        },
      },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: 'hsl(225,15%,65%)',
            font: { family: 'Inter', size: 12 },
            usePointStyle: true,
            padding: 16,
          },
        },
        tooltip: {
          backgroundColor: 'hsl(225,22%,12%)',
          borderColor: 'hsla(245,40%,60%,0.18)',
          borderWidth: 1,
          titleColor: 'hsl(225,20%,94%)',
          bodyColor: 'hsl(225,15%,65%)',
          padding: 12,
        },
      },
      animation: { duration: 700, easing: 'easeOutQuart' },
    },
  });
}

/* ── Helpers ─────────────────────────────────────────────── */
function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function scoreChip(score) {
  const color = score >= 70 ? 'success' : score >= 40 ? 'warning' : 'danger';
  return `<span class="badge badge-${color}" style="font-size:0.85rem;font-weight:700">${score}%</span>`;
}

function statusPill(status) {
  return `<span class="badge badge-muted">${status}</span>`;
}

function riskBadge(flag) {
  const map = { 'High Risk': 'danger', 'Medium Risk': 'warning', 'Low Risk': 'success' };
  const cls = map[flag] || 'muted';
  return `<span class="badge badge-${cls}">${flag}</span>`;
}
