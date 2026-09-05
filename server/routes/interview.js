// server/routes/interview.js
const { generateJson } = require("../llm");

const QUESTION_SYSTEM = `
## AI TECHNICAL INTERVIEWER — QUESTION GENERATOR

Generate a single interview question based on the user's profile and the interview mode.

For "general" mode: Generate behavioral/situational questions (Tell me about yourself, strengths, challenges, teamwork, etc.)
For "dsa" mode: Generate Python Data Structures & Algorithms questions appropriate to the candidate's level.

Output ONLY valid JSON: {"question": "...", "tip": "...", "topic": "..."}
- "question": The interview question to ask
- "tip": A brief hint for answering this question (shown to the candidate)
- "topic": The category/topic of the question (e.g., "Behavioral", "Arrays", "Dynamic Programming")
No code fences, no commentary.
`;

const EVALUATE_SYSTEM = `
## AI INTERVIEW EVALUATOR — ANSWER SCORER

Evaluate the candidate's answer to the given interview question. Be fair, constructive, and specific.

Output ONLY valid JSON with this exact structure:
{
  "score": <number 0-100>,
  "feedback": "<2-3 sentences of specific feedback>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement 1>", "<improvement 2>"]
}
No code fences, no commentary.
`;

const SUMMARY_SYSTEM = `
## AI INTERVIEW COACH — FINAL REPORT GENERATOR

Generate a comprehensive interview performance report based on all question-answer pairs.

Output ONLY valid JSON with this exact structure:
{
  "overallScore": <number 0-100>,
  "grade": "<Excellent|Good|Average|Needs Improvement>",
  "categoryScores": [
    {"category": "Communication Skills", "score": <0-100>, "comment": "<specific comment>"},
    {"category": "Technical Knowledge", "score": <0-100>, "comment": "<specific comment>"},
    {"category": "Problem Solving", "score": <0-100>, "comment": "<specific comment>"},
    {"category": "Confidence & Clarity", "score": <0-100>, "comment": "<specific comment>"}
  ],
  "overallFeedback": "<3-4 sentences summarizing overall performance>",
  "topStrengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "areasToImprove": ["<area 1>", "<area 2>", "<area 3>"]
}
No code fences, no commentary.
`;

function stripCodeFences(s) {
  if (typeof s !== "string") return s;
  return s.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

function safeParseJson(text) {
  const cleaned = stripCodeFences(text || "");
  return JSON.parse(cleaned);
}

async function getQuestion(req, res) {
  try {
    const { userProfile, mode = "general", previousTopics = [] } = req.body || {};
    const { personalDetails = {}, skills = [], goals = {} } = userProfile || {};

    const skillNames = skills.slice(0, 8).map(s => s.name).join(", ") || "General";
    const avoidTopics = previousTopics.length > 0 ? `Avoid repeating these topics: ${previousTopics.join(", ")}` : "";

    const prompt = `
SYSTEM:
${QUESTION_SYSTEM}

CANDIDATE PROFILE:
- Name: ${personalDetails.fullName || "Candidate"}
- Skills: ${skillNames}
- Goal: ${goals.longTermGoal || "Not specified"}
- Interview Mode: ${mode === "dsa" ? "Python DSA Technical Interview" : "General Behavioral Interview"}
${avoidTopics}

${mode === "dsa" ? "Focus on Python Data Structures & Algorithms. Topics: Arrays, Strings, Linked Lists, Trees, Graphs, Sorting, Searching, Dynamic Programming, Recursion." : ""}

Generate ONE question appropriate for this candidate. Return ONLY valid JSON: {"question": "...", "tip": "...", "topic": "..."}
`.trim();

    const out = await generateJson(prompt, null, null);
    const parsed = safeParseJson(out);
    return res.json({ ok: true, ...parsed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Failed to generate question" });
  }
}

async function evaluateAnswer(req, res) {
  try {
    const { question, answer, mode = "general", code = "" } = req.body || {};
    if (!question || !answer) {
      return res.status(400).json({ ok: false, error: "question and answer are required" });
    }

    const codeSection = code ? `\nCandidate's Code Solution:\n\`\`\`python\n${code}\n\`\`\`` : "";

    const prompt = `
SYSTEM:
${EVALUATE_SYSTEM}

INTERVIEW MODE: ${mode === "dsa" ? "Python DSA Technical Interview" : "General Behavioral Interview"}

QUESTION: ${question}

CANDIDATE'S ANSWER: ${answer}${codeSection}

Evaluate this answer fairly and specifically. Return ONLY valid JSON.
`.trim();

    const out = await generateJson(prompt, null, null);
    const parsed = safeParseJson(out);
    return res.json({ ok: true, ...parsed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Failed to evaluate answer" });
  }
}

async function getSummary(req, res) {
  try {
    const { qaHistory = [], mode = "general" } = req.body || {};
    if (!qaHistory.length) {
      return res.status(400).json({ ok: false, error: "qaHistory is required" });
    }

    const historyText = qaHistory.map((qa, i) =>
      `Q${i + 1}: ${qa.question}\nAnswer: ${qa.answer}\nScore: ${qa.score || "N/A"}/100`
    ).join("\n\n");

    const prompt = `
SYSTEM:
${SUMMARY_SYSTEM}

INTERVIEW MODE: ${mode === "dsa" ? "Python DSA Technical Interview" : "General Behavioral Interview"}

INTERVIEW TRANSCRIPT:
${historyText}

Generate a comprehensive performance report. Return ONLY valid JSON.
`.trim();

    const out = await generateJson(prompt, null, null);
    const parsed = safeParseJson(out);
    return res.json({ ok: true, ...parsed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Failed to generate summary" });
  }
}

module.exports = { getQuestion, evaluateAnswer, getSummary };
