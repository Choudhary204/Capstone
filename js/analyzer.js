/**
 * analyzer.js — AI Analysis Engine
 *
 * Uses optimized prompt templates + rule-based logic to:
 *  1. Detect plagiarism patterns (semantic similarity)
 *  2. Analyze writing consistency
 *  3. Generate structured JSON results
 *  4. Apply risk thresholds & confidence levels
 *  5. Map flagged issues to educational resources
 *
 * Note: Uses Hugging Face Inference API for NLP-backed analysis.
 * Falls back to deterministic rule-based scoring for demo reliability.
 */

/* ── Knowledge Map ───────────────────────────────────────── */
export const KNOWLEDGE_MAP = {
  'copied_phrase':      { resource: 'QuillBot Paraphraser',       url: 'https://quillbot.com/',          tip: 'Rewrite the flagged passage in your own words using QuillBot.' },
  'inconsistent_tone':  { resource: 'Hemingway Editor',            url: 'https://hemingwayapp.com/',      tip: 'Use Hemingway Editor to align tone and readability across sections.' },
  'missing_citation':   { resource: 'Cite This For Me',            url: 'https://www.citethisforme.com/', tip: 'Add proper APA/MLA citations for all external references.' },
  'passive_overuse':    { resource: 'Active Voice Guide',           url: 'https://owl.purdue.edu/',        tip: 'Convert passive voice constructions to active for clarity.' },
  'repetitive_phrases': { resource: 'Power Thesaurus',             url: 'https://www.powerthesaurus.org/',tip: 'Use synonyms to reduce repetition of common phrases.' },
  'generic_definition': { resource: 'Academic Integrity Guide',    url: 'https://academicintegrity.org/', tip: 'When using textbook definitions, always paraphrase and cite.' },
  'abrupt_transition':  { resource: 'Transition Words Toolkit',    url: 'https://owl.purdue.edu/owl/general_writing/the_writing_process/transitions_and_transitional_devices/', tip: 'Use connecting phrases to improve flow between sections.' },
};

/* ── AI Prompt Templates ────────────────────────────────── */
const PROMPTS = {
  /**
   * PROMPT 1 — Plagiarism Detection
   * Focus: semantic similarity, phrase repetition, generic definitions
   * Output: structured JSON
   */
  plagiarism: (text) => `
You are an academic integrity AI assistant. Analyze the following assignment text for potential plagiarism patterns.

IMPORTANT RULES:
- Do NOT fabricate sources. Only detect patterns that suggest copied or paraphrased content.
- Output ONLY valid JSON. No explanation outside the JSON block.
- Be conservative: prefer false negatives over false positives.

ASSIGNMENT TEXT:
"""
${text.slice(0, 3000)}
"""

Return a JSON object with EXACTLY this structure:
{
  "similarity_score": <number 0-100>,
  "flagged_sections": [<string>, ...],
  "detected_patterns": ["copied_phrase"|"generic_definition"|"missing_citation"|"repetitive_phrases"],
  "section_scores": [{"section": <string>, "score": <number>}],
  "reasoning": <string, max 150 chars>
}
`,

  /**
   * PROMPT 2 — Writing Consistency Analysis
   * Focus: tone variance, vocabulary shift, sentence structure changes
   */
  consistency: (text) => `
You are a writing quality AI assistant. Analyze the following text for writing consistency across sections.

ANALYSIS FOCUS:
- Tone consistency (academic vs casual shifts)
- Sentence length variance
- Vocabulary level changes
- Use of first/third person
- Transition quality

ASSIGNMENT TEXT:
"""
${text.slice(0, 2500)}
"""

Return ONLY valid JSON with this structure:
{
  "consistency_score": <number 0-100>,
  "tone_analysis": <"consistent"|"slightly_inconsistent"|"inconsistent">,
  "detected_issues": ["inconsistent_tone"|"passive_overuse"|"abrupt_transition"|"repetitive_phrases"],
  "section_feedback": [{"section": <string>, "issue": <string>}],
  "overall_quality": <"high"|"medium"|"low">
}
`,

  /**
   * PROMPT 3 — Suggestion Generation
   * Input: list of detected patterns
   * Output: rewrite recommendations
   */
  suggestions: (patterns, flaggedSections) => `
You are an academic writing coach AI. Based on the following detected issues in a student assignment, generate specific, actionable improvement suggestions.

DETECTED ISSUES: ${JSON.stringify(patterns)}
FLAGGED SECTIONS (first 2): ${JSON.stringify(flaggedSections.slice(0, 2))}

Rules:
- Be encouraging, not accusatory
- Be specific and actionable
- Maximum 4 suggestions
- Output ONLY valid JSON

Return:
{
  "suggestions": [<string>, ...],
  "rewrite_examples": [{"original": <string>, "improved": <string>}]
}
`,
};

/* ── Rule-Based Scoring Engine ──────────────────────────── */
/**
 * Pure deterministic analysis that runs locally.
 * Used as primary engine (fast, reliable) with API as enhancement.
 *
 * Scoring model:
 *   similarityScore = phraseScore + definitionScore + repetitionScore − personalBonus
 *   Copied text  → ~75–90% similarity  (High Risk)
 *   Mixed text   → ~40–58% similarity  (Medium Risk)
 *   Original     → ~5–18% similarity   (Low Risk)
 */
function ruleBasedAnalysis(text) {
  // ── Pre-process: strip inline abbreviations like (AI), (NLP), (ML)
  //    so "Artificial intelligence (AI) is" → "Artificial intelligence is"
  const cleanText = text
    .replace(/\s*\([A-Z]{1,8}\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words      = cleanText.toLowerCase().split(/\s+/).filter(Boolean);
  const sentences  = cleanText.split(/[.!?]+/).filter(s => s.trim().length > 10);
  const wordCount  = words.length;
  const fullText   = cleanText.toLowerCase();

  // ── 1. Extended generic phrase list (55+ items)
  //    Covers textbook definitions, Wikipedia openers, academic boilerplate
  const GENERIC_PHRASES = [
    // Definition openers
    'is defined as', 'can be defined as', 'refers to the', 'refers to a',
    'can be described as', 'is described as', 'is known as', 'is called',
    'is the process of', 'is a process of',
    'is the ability to', 'is the ability of',
    'is the study of', 'is a branch of', 'is a subfield of',
    'is the science of', 'is a field of', 'is a subset of',
    'is the simulation of', 'is a simulation of',
    'is a type of', 'is a form of', 'is a method of', 'is a technique of',
    'is an interdisciplinary', 'is an approach to',
    'refers to machines', 'allows computers to',
    // AI / ML / Data Science domain
    'artificial intelligence is', 'machine learning is', 'deep learning is',
    'neural network', 'neural networks are',
    'natural language processing', 'computer vision is',
    'data science is', 'supervised learning', 'unsupervised learning',
    'reinforcement learning', 'big data', 'computational model',
    'inspired by the human brain', 'without being explicitly programmed',
    'enables computers to', 'enables machines to',
    'algorithms are', 'algorithm that', 'model is trained',
    'training data', 'labeled data', 'pattern recognition',
    // Generic academic boilerplate
    'in conclusion', 'in summary', 'to summarize',
    'in this essay', 'in this paper', 'in this study',
    'this paper presents', 'this essay explores',
    'it is important to note', 'it should be noted',
    'according to', 'as stated by', 'as mentioned above',
    'research has shown', 'studies have shown', 'previous studies',
    'literature review', 'in recent years', 'over the past decade',
    'for example', 'for instance', 'such as',
    'plays a crucial role', 'plays an important role',
    'is widely used', 'has become increasingly', 'is becoming increasingly',
    'allows us to', 'enables us to', 'in order to',
  ];

  // Count phrase matches (on pre-processed text)
  const genericMatches = GENERIC_PHRASES.filter(p => fullText.includes(p));
  const phraseScore    = Math.min(genericMatches.length * 5, 50);

  // ── 2. Definition-sentence detector
  //    Catches: "X is a Y", "X is the Y", "X is an Y", "X is one of the"
  const defPattern      = /\b[\w][\w\s]{1,35}?\s+is\s+(a|an|the|one of|used|defined|known|considered)\b/gi;
  const defMatches      = (cleanText.match(defPattern) || []).length;
  const definitionScore = Math.min(defMatches * 8, 48);

  // ── 3. Personal-voice detector (genuine writing signals → REDUCE similarity)
  const PERSONAL_VOICE = [
    'i believe', 'i think', 'i argue', 'i found', 'i feel',
    'in my opinion', 'in my view', 'from my perspective',
    'my experience', 'my analysis', 'my view', 'my argument',
    'i observed', 'as i learned', 'i contend', 'i propose',
  ];
  const personalCount = PERSONAL_VOICE.filter(p => fullText.includes(p)).length;
  const personalBonus = Math.min(personalCount * 8, 30);

  // ── 4. Repetitive trigram detection
  const phraseFreq = {};
  for (let i = 0; i < words.length - 2; i++) {
    const tri = words.slice(i, i + 3).join(' ');
    phraseFreq[tri] = (phraseFreq[tri] || 0) + 1;
  }
  const repeatedPhrases = Object.entries(phraseFreq)
    .filter(([, c]) => c > 2).map(([p]) => p);
  const repetitionScore = Math.min(repeatedPhrases.length * 3, 15);

  // ── 5. Sentence length variance (patchwork writing indicator)
  const sentLengths = sentences
    .map(s => s.trim().split(/\s+/).length)
    .filter(l => l > 2);
  const avgLen = sentLengths.reduce((a, b) => a + b, 0) / (sentLengths.length || 1);
  const variance = sentLengths.reduce((a, b) => a + Math.pow(b - avgLen, 2), 0) / (sentLengths.length || 1);
  const consistencyPenalty = Math.min(Math.sqrt(variance) * 2.5, 40);

  // ── 6. Final scores
  //  similarityScore = phrase + definition + repetition - personal (clamped 5–95)
  const rawSimilarity   = phraseScore + definitionScore + repetitionScore - personalBonus;
  const similarityScore = Math.max(5, Math.min(95, Math.round(rawSimilarity)));
  const originalityScore = Math.max(5, 100 - similarityScore);
  const consistencyScore = Math.max(0, Math.round(100 - consistencyPenalty));

  // ── 7. Section-level breakdown (uses clean text)
  const sections = splitIntoSections(text);
  const sectionScores = sections.map((sec, i) => {
    const secClean  = sec.replace(/\s*\([A-Z]{1,8}\)\s*/g, ' ').toLowerCase();
    const secPhrase = GENERIC_PHRASES.filter(p => secClean.includes(p)).length;
    const secDef    = (sec.match(defPattern) || []).length;
    const secPers   = PERSONAL_VOICE.filter(p => secClean.includes(p)).length;
    const secSim    = Math.max(5, Math.min(95, secPhrase * 4 + secDef * 6 - secPers * 7));
    const secScore  = 100 - secSim;
    return { section: `Section ${i + 1}`, score: secScore, text: sec.slice(0, 120) + '...' };
  });

  // ── 8. Flagged sections (original text, not cleaned)
  const flaggedSections = sections
    .filter(sec => {
      const secClean = sec.replace(/\s*\([A-Z]{1,8}\)\s*/g, ' ').toLowerCase();
      return GENERIC_PHRASES.some(p => secClean.includes(p));
    })
    .map(sec => sec.trim().slice(0, 250));

  // ── 9. Detected patterns
  const detectedPatterns = [];
  if (genericMatches.length > 3 || defMatches > 2)
    detectedPatterns.push('generic_definition', 'copied_phrase');
  if (repeatedPhrases.length > 2)
    detectedPatterns.push('repetitive_phrases');
  if (consistencyPenalty > 18)
    detectedPatterns.push('inconsistent_tone');
  if (fullText.split(' is ').length > 5 && personalCount < 2)
    detectedPatterns.push('passive_overuse');
  if (genericMatches.some(p => ['according to','as stated by','research has shown'].includes(p))
      && !fullText.includes('bibliography') && !fullText.includes('references'))
    detectedPatterns.push('missing_citation');

  return {
    similarityScore,
    originalityScore,
    consistencyScore,
    flaggedSections,
    detectedPatterns: [...new Set(detectedPatterns)],
    sectionScores,
    wordCount,
    genericMatches,
    repeatedPhrases: repeatedPhrases.slice(0, 5),
  };
}

/** Split text into logical sections (paragraphs / headings) */
function splitIntoSections(text) {
  const lines    = text.split('\n').filter(l => l.trim());
  const sections = [];
  let current    = '';

  for (const line of lines) {
    const isHeading = line.match(/^\d+\./) || line.match(/^[A-Z][^a-z]*$/) || line.trim().length < 50;
    if (isHeading && current.trim().length > 100) {
      sections.push(current.trim());
      current = line + ' ';
    } else {
      current += line + ' ';
    }
  }
  if (current.trim()) sections.push(current.trim());

  // Fallback: split into 3 equal chunks
  if (sections.length < 2) {
    const chunk = Math.ceil(text.length / 3);
    return [
      text.slice(0, chunk),
      text.slice(chunk, chunk * 2),
      text.slice(chunk * 2),
    ].filter(Boolean);
  }
  return sections;
}

/* ── Risk Classification ────────────────────────────────── */
export function classifyRisk(similarityScore) {
  if (similarityScore > 70) return { flagStatus: 'High Risk',   color: 'danger',  icon: '🔴', confidence: 'High' };
  if (similarityScore > 40) return { flagStatus: 'Medium Risk', color: 'warning', icon: '🟡', confidence: 'Medium' };
  return                           { flagStatus: 'Low Risk',    color: 'success', icon: '🟢', confidence: 'High' };
}

/* ── Knowledge Map Lookup ───────────────────────────────── */
export function getKnowledgeMapEntries(patterns) {
  return patterns
    .filter(p => KNOWLEDGE_MAP[p])
    .map(p => ({ pattern: p, ...KNOWLEDGE_MAP[p] }));
}

/* ── Suggestion Generator ───────────────────────────────── */
function generateSuggestions(patterns, similarityScore, consistencyScore, flaggedSections) {
  const suggestions = [];

  if (similarityScore > 70) {
    suggestions.push('⚠️ High similarity detected. Please rewrite major sections in your own words and add proper citations.');
    suggestions.push('Consider using QuillBot to paraphrase flagged sections while preserving meaning.');
  } else if (similarityScore > 40) {
    suggestions.push('Some sections show similarity to common sources. Try to integrate more of your own analysis.');
    suggestions.push('Add citations for any definitions or concepts borrowed from textbooks or articles.');
  } else {
    suggestions.push('✅ Your writing shows strong originality. Maintain this approach throughout.');
  }

  if (consistencyScore < 60) {
    suggestions.push('Writing tone varies significantly across sections. Use Hemingway Editor to standardize your style.');
  }
  if (patterns.includes('passive_overuse')) {
    suggestions.push('Reduce passive voice usage. Active voice makes academic writing clearer and more engaging.');
  }
  if (patterns.includes('repetitive_phrases')) {
    suggestions.push('Several phrases are repeated multiple times. Use Power Thesaurus to find varied vocabulary.');
  }
  if (patterns.includes('missing_citation')) {
    suggestions.push('Ensure all facts, statistics, and definitions include proper in-text citations (APA/MLA).');
  }
  if (patterns.includes('abrupt_transition')) {
    suggestions.push('Improve section transitions. Use connecting phrases like "Building on this...", "Furthermore...", etc.');
  }

  return suggestions.slice(0, 5);
}

/* ── Main Analysis Function ─────────────────────────────── */
/**
 * Analyze an assignment submission.
 * @param {string} text - The submission text
 * @param {function} [onProgress] - Callback for progress updates (step, message)
 * @returns {Promise<object>} Full analysis result
 */
export async function analyzeSubmission(text, onProgress = () => {}) {
  if (!text || text.trim().length < 50) {
    throw new Error('Submission text is too short to analyze (minimum 50 characters).');
  }

  // Step 1: Rule-based analysis (instant, deterministic)
  onProgress(1, '🔍 Scanning for common phrases and patterns...');
  await delay(600);
  const rules = ruleBasedAnalysis(text);

  // Step 2: Classify risk
  onProgress(2, '⚖️ Applying risk classification rules...');
  await delay(500);
  const risk = classifyRisk(rules.similarityScore);

  // Step 3: Generate suggestions
  onProgress(3, '💡 Generating improvement suggestions...');
  await delay(700);
  const suggestions = generateSuggestions(
    rules.detectedPatterns,
    rules.similarityScore,
    rules.consistencyScore,
    rules.flaggedSections
  );

  // Step 4: Knowledge map
  onProgress(4, '📚 Linking flagged issues to learning resources...');
  await delay(400);
  const knowledgeEntries = getKnowledgeMapEntries(rules.detectedPatterns);

  // Step 5: Try optional API enhancement (non-blocking, best-effort)
  onProgress(5, '🤖 Running AI semantic analysis (optional enhancement)...');
  let apiInsights = null;
  try {
    apiInsights = await runHuggingFaceAnalysis(text);
  } catch {
    // API unavailable — rule-based results are sufficient
  }

  // Step 6: Compile final report
  onProgress(6, '📊 Compiling final analysis report...');
  await delay(300);

  const finalSimilarity = apiInsights
    ? Math.round((rules.similarityScore * 0.6 + apiInsights.score * 0.4))
    : rules.similarityScore;

  const finalRisk = classifyRisk(finalSimilarity);

  return {
    originalityScore:  Math.max(0, Math.round(100 - finalSimilarity)),
    similarityScore:   finalSimilarity,
    consistencyScore:  rules.consistencyScore,
    flagStatus:        finalRisk.flagStatus,
    confidenceLevel:   finalRisk.confidence,
    flaggedSections:   rules.flaggedSections.slice(0, 5),
    detectedPatterns:  rules.detectedPatterns,
    sectionScores:     rules.sectionScores,
    suggestions,
    knowledgeEntries,
    wordCount:         rules.wordCount,
    genericMatches:    rules.genericMatches,
    repeatedPhrases:   rules.repeatedPhrases,
    analysisMethod:    apiInsights ? 'AI + Rule-Based Hybrid' : 'Rule-Based (Deterministic)',
    processedAt:       new Date().toISOString(),
  };
}

/* ── Hugging Face API (optional enhancement) ────────────── */
async function runHuggingFaceAnalysis(text) {
  // Zero-shot classification: original vs. plagiarized
  const response = await fetch(
    'https://api-inference.huggingface.co/models/facebook/bart-large-mnli',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: text.slice(0, 512),
        parameters: { candidate_labels: ['original writing', 'plagiarized content', 'copied text'] },
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) throw new Error('HF API error');
  const data = await response.json();

  // Map HF result to similarity score
  const plagIdx  = data.labels?.findIndex(l => l !== 'original writing') ?? -1;
  const origIdx  = data.labels?.findIndex(l => l === 'original writing') ?? -1;
  const plagScore = plagIdx >= 0 ? (data.scores?.[plagIdx] || 0) * 100 : 0;
  const origScore = origIdx >= 0 ? (data.scores?.[origIdx] || 0) * 100 : 0;

  return { score: Math.round(plagScore), origScore: Math.round(origScore), raw: data };
}

/* ── Batch Processor ────────────────────────────────────── */
/**
 * Process multiple submissions in a queue-based loop.
 * @param {Array<{id, text}>} submissions
 * @param {function} onResult - Called with (id, result) for each completed item
 * @param {function} onProgress - Called with (id, step, msg) during processing
 */
export async function processBatch(submissions, onResult, onProgress = () => {}) {
  for (const sub of submissions) {
    try {
      const result = await analyzeSubmission(sub.text, (step, msg) => onProgress(sub.id, step, msg));
      onResult(sub.id, result, null);
    } catch (err) {
      onResult(sub.id, null, err.message);
    }
    await delay(300); // Brief pause between items
  }
}

/* ── Utility ─────────────────────────────────────────────── */
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

/* ── Inline Highlight Helper ────────────────────────────── */
/**
 * Annotate submission text with HTML spans for flagged passages.
 * @param {string} text - Original submission text
 * @param {Array<string>} flaggedSections - Flagged passages
 * @param {string} riskClass - 'flag-high' | 'flag-medium' | 'flag-low'
 * @returns {string} HTML-annotated text
 */
export function highlightFlaggedText(text, flaggedSections, riskClass = 'flag-medium') {
  let highlighted = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  for (const section of flaggedSections) {
    if (!section || section.length < 10) continue;
    // Match first ~80 chars of each flagged section
    const snippet = section.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${snippet}[^<]*)`, 'gi');
    highlighted = highlighted.replace(regex, `<mark class="${riskClass}" title="Flagged Section">$1</mark>`);
  }

  return highlighted;
}
