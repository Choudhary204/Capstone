/**
 * report.js — Report Generator
 * Generates a full analysis report and handles email simulation + print export
 */

import { Storage } from './storage.js';
import { highlightFlaggedText, getKnowledgeMapEntries } from './analyzer.js';

/* ── Load and Render Results Page ───────────────────────── */
export function initResultsPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    showError('No submission ID provided. <a href="submit.html">← Submit an assignment</a>');
    return;
  }

  const submission = Storage.getById(id);
  if (!submission) {
    showError('Submission not found. It may have been cleared. <a href="submit.html">← Submit again</a>');
    return;
  }

  if (submission.status !== 'complete') {
    showError('Analysis is still processing. Please wait...');
    setTimeout(() => window.location.reload(), 3000);
    return;
  }

  renderReport(submission);
}

/* ── Main Report Renderer ────────────────────────────────── */
export function renderReport(sub) {
  // Header metadata
  setEl('report-student-name',     sub.studentName);
  setEl('report-student-id',       sub.studentId || '—');
  setEl('report-course',           sub.course || '—');
  setEl('report-assignment-title', sub.assignmentTitle);
  setEl('report-word-count',       sub.wordCount || '—');
  setEl('report-analyzed-at',      formatDate(sub.analyzedAt || sub.timestamp));
  setEl('report-method',           sub.analysisMethod || 'Rule-Based');

  // Scores
  animateGauge('gauge-originality', sub.originalityScore || 0, scoreColor(sub.originalityScore));
  animateNumber('score-originality', sub.originalityScore || 0, '%');
  animateNumber('score-similarity',  sub.similarityScore  || 0, '%');
  animateNumber('score-consistency', sub.consistencyScore || 0, '%');

  // Risk badge
  const riskEl = document.getElementById('risk-badge');
  if (riskEl) {
    const { cls, icon } = riskInfo(sub.flagStatus);
    riskEl.className = `badge badge-${cls}`;
    riskEl.innerHTML = `${icon} ${sub.flagStatus}`;
  }
  const riskBannerEl = document.getElementById('risk-banner');
  if (riskBannerEl) {
    const { cls, bg, msg } = riskBannerFull(sub.flagStatus, sub.similarityScore);
    riskBannerEl.className = `risk-banner risk-banner-${cls}`;
    riskBannerEl.innerHTML = `<div class="risk-banner-inner">${msg}</div>`;
  }

  // Confidence
  const confEl = document.getElementById('confidence-badge');
  if (confEl) confEl.textContent = sub.confidenceLevel || '—';

  // Flagged sections
  renderFlaggedSections(sub);

  // Section scores
  renderSectionScores(sub);

  // Suggestions
  renderSuggestions(sub);

  // Knowledge map
  renderKnowledgeMap(sub);

  // Highlighted text
  renderHighlightedText(sub);

  // History
  renderStudentHistory(sub);

  // Show report
  const loading = document.getElementById('report-loading');
  const report  = document.getElementById('report-content');
  if (loading) loading.style.display = 'none';
  if (report)  report.style.display  = 'block';
}

/* ── Flagged Sections ────────────────────────────────────── */
function renderFlaggedSections(sub) {
  const container = document.getElementById('flagged-sections');
  if (!container) return;

  if (!sub.flaggedSections?.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div style="font-size:2rem;margin-bottom:8px">✅</div>
        <p>No flagged sections detected. Strong original writing!</p>
      </div>`;
    return;
  }

  const riskClass = sub.flagStatus === 'High Risk' ? 'flag-high'
                  : sub.flagStatus === 'Medium Risk' ? 'flag-medium' : 'flag-low';

  container.innerHTML = sub.flaggedSections.map((sec, i) => `
    <div class="flagged-section-item">
      <div class="flagged-section-header">
        <span class="flag-num">⚑ Flagged Passage ${i + 1}</span>
        <span class="badge badge-${riskClass === 'flag-high' ? 'danger' : riskClass === 'flag-medium' ? 'warning' : 'info'}">
          ${sub.flagStatus}
        </span>
      </div>
      <blockquote class="flagged-text ${riskClass}">"${escHtml(sec.slice(0, 300))}${sec.length > 300 ? '...' : ''}"</blockquote>
      <p class="flag-hint">⚠ This passage shows similarity to common academic sources. Consider rewriting in your own words.</p>
    </div>
  `).join('');
}

/* ── Section Score Breakdown ─────────────────────────────── */
function renderSectionScores(sub) {
  const container = document.getElementById('section-scores');
  if (!container || !sub.sectionScores?.length) return;

  container.innerHTML = sub.sectionScores.map(sec => {
    const pct = sec.score || 0;
    const color = pct >= 70 ? 'var(--success)' : pct >= 40 ? 'var(--warning)' : 'var(--danger)';
    return `
      <div class="section-score-item">
        <div class="section-score-header">
          <span>${sec.section}</span>
          <span style="font-weight:700;color:${color}">${pct}%</span>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" style="width:${pct}%;background:${color}"></div>
        </div>
      </div>
    `;
  }).join('');
}

/* ── Suggestions Panel ───────────────────────────────────── */
function renderSuggestions(sub) {
  const container = document.getElementById('suggestions-list');
  if (!container) return;

  const suggestions = sub.suggestions || [];
  if (!suggestions.length) {
    container.innerHTML = '<p style="color:var(--text-muted)">No specific suggestions at this time.</p>';
    return;
  }

  container.innerHTML = suggestions.map((s, i) => `
    <div class="suggestion-item">
      <div class="suggestion-num">${i + 1}</div>
      <div class="suggestion-text">${escHtml(s)}</div>
    </div>
  `).join('');
}

/* ── Knowledge Map ───────────────────────────────────────── */
function renderKnowledgeMap(sub) {
  const container = document.getElementById('knowledge-map');
  if (!container) return;

  const entries = sub.knowledgeEntries || getKnowledgeMapEntries(sub.detectedPatterns || []);
  if (!entries.length) {
    container.innerHTML = `<p style="color:var(--text-muted)">No specific resources needed — great work!</p>`;
    return;
  }

  container.innerHTML = entries.map(e => `
    <div class="km-card">
      <div class="km-pattern">
        <span class="badge badge-warning">${patternLabel(e.pattern)}</span>
      </div>
      <div class="km-content">
        <div class="km-tip">${e.tip}</div>
        <a href="${e.url}" target="_blank" rel="noopener" class="km-resource">
          📚 ${e.resource} →
        </a>
      </div>
    </div>
  `).join('');
}

/* ── Highlighted Text Viewer ─────────────────────────────── */
function renderHighlightedText(sub) {
  const container = document.getElementById('highlighted-text');
  if (!container || !sub.submissionText) return;

  const riskClass = sub.flagStatus === 'High Risk' ? 'flag-high'
                  : sub.flagStatus === 'Medium Risk' ? 'flag-medium' : 'flag-low';

  const html = highlightFlaggedText(sub.submissionText, sub.flaggedSections || [], riskClass);
  container.innerHTML = `<div class="submission-text-view">${html}</div>`;
}

/* ── Student History ─────────────────────────────────────── */
function renderStudentHistory(sub) {
  const container = document.getElementById('student-history');
  if (!container) return;

  const history = Storage.getStudentSubmissions(sub.studentId || sub.studentName)
    .filter(s => s.id !== sub.id && s.status === 'complete')
    .slice(0, 5);

  if (!history.length) {
    container.innerHTML = `<p style="color:var(--text-muted);font-size:0.85rem">No previous submissions on record.</p>`;
    return;
  }

  container.innerHTML = history.map(h => `
    <div class="history-item">
      <div class="history-title">${escHtml(h.assignmentTitle)}</div>
      <div class="history-meta">
        <span class="badge badge-${scoreColor(h.originalityScore)}" style="font-size:0.75rem">${h.originalityScore}%</span>
        <span style="color:var(--text-muted);font-size:0.75rem">${formatDate(h.timestamp)}</span>
        <a href="results.html?id=${h.id}" class="btn btn-sm btn-outline" style="padding:4px 10px;font-size:0.75rem">View</a>
      </div>
    </div>
  `).join('');
}

/* ── Gauge Animation ─────────────────────────────────────── */
function animateGauge(id, targetScore, color) {
  const svg = document.getElementById(id);
  if (!svg) return;

  const circle = svg.querySelector('.gauge-fill');
  if (!circle) return;

  const r = 70;
  const circumference = 2 * Math.PI * r;
  circle.style.strokeDasharray = circumference;
  circle.style.stroke = color;

  let current = 0;
  const step = targetScore / 60;

  function tick() {
    current = Math.min(current + (step || 1), targetScore);
    const offset = circumference - (current / 100) * circumference;
    circle.style.strokeDashoffset = offset;
    circle.style.stroke = color.includes('var') ? color : `var(--${color})`; // Ensure valid CSS color
    if (current < targetScore) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function animateNumber(id, target, suffix = '') {
  const el = document.getElementById(id);
  if (!el) return;
  let current = 0;
  const step = Math.max(1, Math.round(target / 50));
  function tick() {
    current = Math.min(current + step, target);
    el.textContent = current + suffix;
    if (current < target) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ── Email Simulation ────────────────────────────────────── */
export function simulateEmailReport(sub) {
  return new Promise(resolve => {
    setTimeout(() => {
      console.log(`📧 Report emailed to ${sub.studentName} (simulation)`);
      resolve({ success: true, to: sub.studentName });
    }, 1500);
  });
}

/* ── Print / PDF ─────────────────────────────────────────── */
export function printReport() {
  window.print();
}

/* ── Helpers ─────────────────────────────────────────────── */
function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? '—';
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatDate(isoStr) {
  if (!isoStr) return '—';
  return new Date(isoStr).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function scoreColor(score) {
  if (score === null || score === undefined) return 'var(--text-muted)';
  if (score >= 70) return 'var(--success)';
  if (score >= 40) return 'var(--warning)';
  return 'var(--danger)';
}

function riskInfo(flagStatus) {
  const map = {
    'High Risk':   { cls: 'danger',  icon: '🔴' },
    'Medium Risk': { cls: 'warning', icon: '🟡' },
    'Low Risk':    { cls: 'success', icon: '🟢' },
  };
  return map[flagStatus] || { cls: 'muted', icon: '⚪' };
}

function riskBannerFull(flagStatus, similarityScore) {
  if (flagStatus === 'High Risk') return {
    cls: 'danger',
    msg: `🔴 <strong>High Risk (${similarityScore}% similarity)</strong> — This submission shows significant similarity patterns. Human review is strongly recommended before taking any action.`,
  };
  if (flagStatus === 'Medium Risk') return {
    cls: 'warning',
    msg: `🟡 <strong>Medium Risk (${similarityScore}% similarity)</strong> — Some sections share patterns with common academic sources. Student should revise and add proper citations.`,
  };
  return {
    cls: 'success',
    msg: `🟢 <strong>Low Risk (${similarityScore}% similarity)</strong> — This submission shows strong originality. Minor improvements may still be possible.`,
  };
}

function patternLabel(pattern) {
  const map = {
    copied_phrase:    'Copied Phrase',
    generic_definition: 'Generic Definition',
    missing_citation:  'Missing Citation',
    repetitive_phrases: 'Repetitive Phrases',
    inconsistent_tone:  'Inconsistent Tone',
    passive_overuse:    'Passive Voice',
    abrupt_transition:  'Abrupt Transition',
  };
  return map[pattern] || pattern;
}

function showError(msg) {
  const content = document.getElementById('report-content');
  const loading  = document.getElementById('report-loading');
  if (loading) loading.style.display = 'none';
  if (content) {
    content.style.display = 'block';
    content.innerHTML = `
      <div class="container section-sm">
        <div class="card" style="text-align:center;padding:60px 40px">
          <div style="font-size:3rem;margin-bottom:16px">⚠️</div>
          <h2 style="margin-bottom:12px">Oops!</h2>
          <p>${msg}</p>
        </div>
      </div>`;
  }
}
