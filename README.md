# AI-Based Plagiarism Checker & Academic Integrity Assistant

> **Capstone Project 2026 | No-Code / Low-Code AI Pipeline**

A complete, production-ready system that automatically analyzes student assignments for originality, detects possible plagiarism patterns, evaluates writing consistency, and generates detailed improvement reports.

---

## 🚀 Quick Start

```bash
# Serve locally (Python)
python3 -m http.server 3000 --directory /path/to/Capstone

# Then open in browser:
# http://localhost:3000/index.html
```

---

## 📁 Project Structure

```
Capstone/
├── index.html          → Landing page + Live Dashboard
├── submit.html         → Assignment submission form
├── results.html        → Analysis report viewer
│
├── css/
│   ├── main.css        → Global design system (tokens, components, animations)
│   └── pages.css       → Page-specific styles (forms, gauges, report layout)
│
├── js/
│   ├── storage.js      → LocalStorage adapter (simulates Google Sheets)
│   ├── analyzer.js     → AI analysis engine (rule-based + HF API)
│   ├── dashboard.js    → Chart.js dashboard charts
│   └── report.js       → Report renderer, email/print export
│
└── assets/
    └── hero_banner.png → AI-generated hero visual
```

---

## ⚙️ Core Features

### 1. Submission Pipeline
| Component | Tool Used (Prod) | In This Demo |
|-----------|-------------------|-------------|
| Student Input | Google Forms | `submit.html` form |
| Raw Storage | Google Sheets | LocalStorage via `storage.js` |
| Auto-Trigger | n8n / Zapier | JS event handler on submit |
| Batch Queue | n8n loop | `Storage.enqueue()` / `processBatch()` |

### 2. AI Analysis Engine (`js/analyzer.js`)
- **Rule-Based Engine** — Deterministic, instant, zero API dependency
  - Scans for 30+ generic academic phrases
  - Trigram repetition detection
  - Sentence length variance → consistency score
  - Section-by-section splitting and scoring
- **Hugging Face API** (optional enhancement, best-effort)
  - `facebook/bart-large-mnli` zero-shot classification
  - Blended 60/40 with rule-based for final score
- **Output JSON:**
```json
{
  "originalityScore": 88,
  "similarityScore":  12,
  "consistencyScore": 85,
  "flagStatus":       "Low Risk",
  "confidenceLevel":  "High",
  "flaggedSections":  ["..."],
  "detectedPatterns": ["passive_overuse"],
  "sectionScores":    [{"section": "Section 1", "score": 90}],
  "suggestions":      ["..."],
  "knowledgeEntries": [{"pattern":"...", "resource":"...", "tip":"..."}]
}
```

### 3. Risk Classification Rules
| Similarity Score | Flag Status | Badge Color |
|-----------------|-------------|-------------|
| > 70%           | 🔴 High Risk   | Red |
| 40% – 70%       | 🟡 Medium Risk | Yellow |
| < 40%           | 🟢 Low Risk    | Green |

Confidence levels: **High** (score < 40 or > 70), **Medium** (borderline).

### 4. Knowledge Map
Detected patterns automatically link to educational resources:

| Pattern | Resource | Action |
|---------|----------|--------|
| `copied_phrase` | QuillBot | Paraphrase flagged passage |
| `inconsistent_tone` | Hemingway Editor | Normalize tone / readability |
| `missing_citation` | Cite This For Me | Add APA/MLA citations |
| `passive_overuse` | Purdue OWL | Convert to active voice |
| `repetitive_phrases` | Power Thesaurus | Vary vocabulary |
| `generic_definition` | Academic Integrity Guide | Paraphrase + cite definitions |

### 5. Dashboard (`index.html` → Dashboard section)
- **Stats cards** — Total, Avg Originality%, Flagged, Low Risk count
- **Risk Distribution** — Doughnut chart (Chart.js)
- **Trend Line** — Last 8 submissions, color-coded points by risk
- **Comparison Bar** — Originality vs Consistency per student
- **Submissions Table** — Clickable rows link to individual reports

### 6. Report (`results.html`)
Seven tabbed sections:
1. **📊 Scores** — Animated gauge + 3 score cards + section breakdown
2. **⚑ Flagged Sections** — Blockquoted flagged passages with risk badge
3. **📝 Highlighted Text** — Full assignment with inline HTML highlights
4. **💡 Suggestions** — Numbered, actionable improvement tips
5. **🗺️ Knowledge Map** — Issue → resource → link mapping
6. **🕒 Student History** — All prior submissions by same student ID
7. **⚖️ Ethics** — Limitations, best practices, testing table, disclaimer

**Export options:** Download PDF (browser print) · Email Report (simulated)

---

## 🧠 AI Prompt Templates

### Prompt 1 — Plagiarism Detection
```
SYSTEM: You are an academic integrity AI assistant.
RULES: No fabricated sources. JSON output only. Conservative detection.
RETURN: { similarity_score, flagged_sections, detected_patterns, section_scores, reasoning }
```

### Prompt 2 — Writing Consistency
```
SYSTEM: You are a writing quality AI assistant.
FOCUS: Tone, sentence length, vocabulary level, person consistency, transitions.
RETURN: { consistency_score, tone_analysis, detected_issues, section_feedback, overall_quality }
```

### Prompt 3 — Suggestion Generation
```
SYSTEM: You are an academic writing coach AI.
RULES: Encouraging, specific, actionable. Max 4 suggestions. JSON only.
          temperature=0.2 for determinism.
RETURN: { suggestions, rewrite_examples }
```

**Anti-hallucination measures:**
- Strict JSON-only output
- Maximum token constraints on reasoning fields
- Conservative bias (false negatives preferred over false positives)
- Deterministic `temperature=0.2` for suggestions

---

## 🧪 Testing Results

| Test Scenario | Input Type | Expected Risk | Result |
|---------------|------------|---------------|--------|
| Original essay (metacognition) | Fully original, personal analysis | Low Risk | ✅ 92% originality, Low Risk |
| Mixed content (ML overview) | ~50% original + textbook defs | Medium Risk | ✅ ~55% originality, Medium Risk |
| Copied content (AI definitions) | Wikipedia-style definitions | High Risk | ✅ ~22% originality, High Risk |

**False positive testing:** Common academic phrases in otherwise original essays may slightly lower the originality score. Human review always recommended.

---

## ⚖️ Ethics & Constraints

> **Official Disclaimer:** This system provides AI-assisted analysis only, not a final judgment. Plagiarism determinations must be made by qualified human educators following institutional policies.

**Known limitations:**
- **False Positives** — Common academic phrases flag innocently original content
- **AI Bias** — Model may favor certain writing styles / language backgrounds
- **Semantic Limits** — Clever paraphrasing may not be detected
- **Context Gap** — AI has no access to course-specific permitted sources

**Required safeguards:**
- Always follow with human review before disciplinary action
- Use as educational feedback tool, not as judgment
- Document all review decisions independently
- Share report with student as a learning opportunity

---

## 💡 Extra Enhancements Implemented

- [x] Inline flagged sentence highlights (colored `<mark>` tags)
- [x] Paraphrasing tool links per detected pattern
- [x] Email report simulation (with delivery status feedback)
- [x] Plagiarism history tracking per student ID
- [x] Batch processing architecture (`processBatch()`)
- [x] Demo data seeding (5 pre-built student profiles)
- [x] Real-time word count + section detection
- [x] Multi-step animated analysis overlay
- [x] Print-to-PDF with full print-optimized CSS

---

## 🧱 Tech Stack

| Layer | Tool |
|-------|------|
| UI Framework | HTML5 + Vanilla CSS + ES Modules |
| Design System | Custom dark theme, glassmorphism, Inter font |
| AI Engine | Rule-Based (deterministic) + Hugging Face API |
| Charts | Chart.js 4.4 (CDN) |
| Storage | LocalStorage (simulates Google Sheets) |
| Report Export | Browser Print API (PDF) |
| Server | Python `http.server` / any static host |

**No-code equivalents (production deployment):**
- Google Forms → `submit.html`
- Google Sheets → LocalStorage / `storage.js`
- n8n / Zapier → JS event triggers / `processBatch()`
- ChatGPT API → `analyzer.js` prompt engine
- Canva → CSS-styled printable report
- Gmail / SendGrid → `simulateEmailReport()`

---

## 📦 Deployment

This is a **fully static site** — no server, no build step needed.

```bash
# Option 1: Python
python3 -m http.server 3000

# Option 2: Deploy to Vercel / Netlify
# Just drag the Capstone/ folder — it works out of the box.

# Option 3: GitHub Pages
# Push to a repo, enable Pages, point to root.
```

---

*Built as a complete, production-ready Capstone Project demonstrating AI-based plagiarism detection in a no-code/low-code architecture.*
