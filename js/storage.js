/**
 * storage.js — LocalStorage-based simulation of Google Sheets
 * Provides CRUD for submissions, history tracking, and batch queue.
 */

const STORE_KEY   = 'plagiarism_checker_submissions';
const HISTORY_KEY = 'plagiarism_checker_history';
const QUEUE_KEY   = 'plagiarism_checker_queue';

/* ── Helpers ─────────────────────────────────────────────── */
function now() { return new Date().toISOString(); }

function readStore(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); }
  catch { return []; }
}

function writeStore(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); return true; }
  catch { console.error('Storage write failed'); return false; }
}

/* ── Submissions (= Google Sheets rows) ─────────────────── */
export const Storage = {
  /** Return all submissions */
  getAll() {
    return readStore(STORE_KEY);
  },

  /** Get single submission by id */
  getById(id) {
    return this.getAll().find(s => s.id === id) || null;
  },

  /** Save a new submission */
  save(submission) {
    const all = this.getAll();
    const record = {
      id:              Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      timestamp:       now(),
      studentName:     submission.studentName || 'Unknown',
      studentId:       submission.studentId   || '—',
      course:          submission.course      || '—',
      assignmentTitle: submission.assignmentTitle || 'Untitled',
      submissionText:  submission.submissionText  || '',
      wordCount:       (submission.submissionText || '').split(/\s+/).filter(Boolean).length,
      // Analysis results (added after processing)
      originalityScore:  null,
      similarityScore:   null,
      consistencyScore:  null,
      flagStatus:        null,
      confidenceLevel:   null,
      flaggedSections:   [],
      suggestions:       [],
      reportGenerated:   false,
      status:            'pending', // pending | processing | complete | error
    };
    all.unshift(record);
    writeStore(STORE_KEY, all);
    this._updateStudentHistory(record);
    return record;
  },

  /** Update a submission with analysis results */
  updateAnalysis(id, analysisResult) {
    const all = this.getAll();
    const idx = all.findIndex(s => s.id === id);
    if (idx === -1) return null;
    const updated = {
      ...all[idx],
      ...analysisResult,
      status: 'complete',
      analyzedAt: now(),
    };
    all[idx] = updated;
    writeStore(STORE_KEY, all);
    this._updateStudentHistory(updated);
    return updated;
  },

  /** Delete a submission */
  delete(id) {
    const all = this.getAll().filter(s => s.id !== id);
    writeStore(STORE_KEY, all);
  },

  /** Clear all data */
  clearAll() {
    localStorage.removeItem(STORE_KEY);
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(QUEUE_KEY);
  },

  /* ── Student History ──────────────────────────────────── */
  _updateStudentHistory(record) {
    const history = this.getStudentHistory();
    const key = record.studentId || record.studentName;
    if (!history[key]) history[key] = [];
    const existing = history[key].findIndex(h => h.submissionId === record.id);
    const entry = {
      submissionId:    record.id,
      timestamp:       record.timestamp,
      assignmentTitle: record.assignmentTitle,
      originalityScore: record.originalityScore,
      flagStatus:       record.flagStatus,
    };
    if (existing >= 0) history[key][existing] = entry;
    else history[key].unshift(entry);
    writeStore(HISTORY_KEY, history);
  },

  getStudentHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}'); }
    catch { return {}; }
  },

  getStudentSubmissions(studentIdentifier) {
    return this.getAll().filter(
      s => s.studentId === studentIdentifier || s.studentName === studentIdentifier
    );
  },

  /* ── Batch Queue ──────────────────────────────────────── */
  enqueue(submissionId) {
    const q = readStore(QUEUE_KEY);
    if (!q.includes(submissionId)) { q.push(submissionId); writeStore(QUEUE_KEY, q); }
  },

  dequeue() {
    const q = readStore(QUEUE_KEY);
    const id = q.shift();
    writeStore(QUEUE_KEY, q);
    return id;
  },

  getQueue() { return readStore(QUEUE_KEY); },

  /* ── Dashboard Stats ──────────────────────────────────── */
  getStats() {
    const all = this.getAll().filter(s => s.status === 'complete');
    if (!all.length) return {
      total: 0, avgScore: 0, flagged: 0,
      highRisk: 0, mediumRisk: 0, lowRisk: 0
    };

    const scores  = all.map(s => s.originalityScore || 0);
    const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const highRisk   = all.filter(s => s.flagStatus === 'High Risk').length;
    const mediumRisk = all.filter(s => s.flagStatus === 'Medium Risk').length;
    const lowRisk    = all.filter(s => s.flagStatus === 'Low Risk').length;

    return {
      total:      all.length + readStore(STORE_KEY).filter(s => s.status === 'pending').length,
      completed:  all.length,
      pending:    readStore(STORE_KEY).filter(s => s.status === 'pending').length,
      avgScore,
      flagged:    highRisk + mediumRisk,
      highRisk,
      mediumRisk,
      lowRisk,
    };
  },
};

/* ── Seed demo data ─────────────────────────────────────── */
export function seedDemoData() {
  if (Storage.getAll().length > 0) return; // already seeded

  const demos = [
    {
      studentName: 'Priya Sharma',   studentId: 'CS2024001', course: 'Research Methods',
      assignmentTitle: 'Literature Review on Machine Learning',
      originalityScore: 88, similarityScore: 12, consistencyScore: 85,
      flagStatus: 'Low Risk', confidenceLevel: 'High',
      flaggedSections: [], suggestions: ['Great original writing. Minor vocabulary inconsistency in section 3.'],
      status: 'complete', timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      studentName: 'Arjun Mehta',    studentId: 'CS2024002', course: 'Data Science 101',
      assignmentTitle: 'Introduction to Neural Networks',
      originalityScore: 55, similarityScore: 45, consistencyScore: 60,
      flagStatus: 'Medium Risk', confidenceLevel: 'Medium',
      flaggedSections: ['Neural networks are computational models inspired by the human brain...'],
      suggestions: ['Paraphrase section 1 in your own words', 'Add citations for technical definitions'],
      status: 'complete', timestamp: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      studentName: 'Sneha Patel',    studentId: 'CS2024003', course: 'Ethics in AI',
      assignmentTitle: 'AI Bias and Fairness',
      originalityScore: 22, similarityScore: 78, consistencyScore: 35,
      flagStatus: 'High Risk', confidenceLevel: 'High',
      flaggedSections: [
        'Artificial intelligence refers to the simulation of human intelligence...',
        'Machine learning is a subset of artificial intelligence that...',
      ],
      suggestions: [
        'Major sections appear to match public sources. Please rewrite in your own words.',
        'Use the paraphrasing tool for key definitions.',
        'Add your own analysis and critical evaluation.',
      ],
      status: 'complete', timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      studentName: 'Rahul Gupta',    studentId: 'CS2024004', course: 'NLP & Text Mining',
      assignmentTitle: 'Sentiment Analysis Techniques',
      originalityScore: 74, similarityScore: 26, consistencyScore: 78,
      flagStatus: 'Low Risk', confidenceLevel: 'High',
      flaggedSections: ['Sentiment analysis is the process of computationally identifying...'],
      suggestions: ['Rephrase the opening definition. Rest of the work looks original.'],
      status: 'complete', timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
    {
      studentName: 'Divya Nair',     studentId: 'CS2024005', course: 'Deep Learning',
      assignmentTitle: 'Convolutional Neural Networks',
      originalityScore: 41, similarityScore: 59, consistencyScore: 50,
      flagStatus: 'Medium Risk', confidenceLevel: 'Medium',
      flaggedSections: ['A convolutional neural network is a class of deep neural networks...'],
      suggestions: ['Section 2 and 3 show pattern similarity to textbook sources.', 'Integrate more personal analysis.'],
      status: 'complete', timestamp: new Date(Date.now() - 3600000).toISOString(),
    },
  ];

  demos.forEach(d => {
    const all = readStore(STORE_KEY);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    all.push({ id, wordCount: Math.floor(Math.random() * 800) + 300, ...d });
    writeStore(STORE_KEY, all);
  });
}
