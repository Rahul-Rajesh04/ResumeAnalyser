// server/routes/roadmap.js
const Ajv = require("ajv");
const addFormats = require("ajv-formats");
const { generateJson } = require("../llm");
const schema = require("../roadmap_schema.json");

const ajv = new Ajv({ allErrors: true, verbose: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

const SYSTEM = `
## CAREER ROADMAP ARCHITECT — PERSONALIZED LEARNING PATH GENERATOR

**DESIGNATION:** Senior Career Development Strategist with 15+ years of experience crafting personalized learning paths for students and professionals.

**CORE MANDATE:** Generate a detailed, week-by-week career development roadmap based on the user's profile, skills, experience, and stated goals. The roadmap must be REALISTIC, ACTIONABLE, and directly aligned with their short-term and long-term goals.

**ABSOLUTE DIRECTIVE:** Output ONLY valid JSON matching the schema. No markdown, no commentary, no code fences.

**ROADMAP GUIDELINES:**
1. Generate exactly 8 weeks of content (weeks 1-8)
2. Each week must have 3-5 concrete, actionable tasks
3. Task IDs must follow format: "w{week}-t{task}" (e.g., "w1-t1", "w1-t2")
4. Tailor every week to the user's specific skills, goals, and experience level
5. Start from the user's current level and progressively build toward their goals
6. Include mix of: skill building, project work, networking, and portfolio development
7. "title" should be the overall roadmap name (e.g., "Full-Stack Developer Roadmap")
8. "focus" should be a one-sentence summary of what this roadmap achieves

**WEEK STRUCTURE:**
- Week 1-2: Foundation & Assessment (close gaps, solidify core skills)
- Week 3-4: Core Skill Development (deep focus on primary goal)
- Week 5-6: Applied Projects & Portfolio (build something real)
- Week 7-8: Launch & Networking (job prep, applications, community)
`;

function stripCodeFences(s) {
  if (typeof s !== "string") return s;
  return s.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}
function normalizeTopLevel(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const keys = Object.keys(obj);
  if (keys.length === 1) {
    const k = keys[0].toLowerCase();
    if (["roadmap","data","result","response","output"].includes(k)) return obj[keys[0]];
  }
  return obj;
}
function parseCandidateJson(text) {
  const s = stripCodeFences(text || "");
  let obj = JSON.parse(s);
  obj = normalizeTopLevel(obj);
  return obj;
}

let busy = false;

async function generateRoadmap(req, res) {
  try {
    if (busy) return res.status(429).json({ ok: false, error: "Roadmap generator busy, retry shortly." });
    busy = true;

    const { userProfile } = req.body || {};
    if (!userProfile) {
      return res.status(400).json({ ok: false, error: "userProfile is required" });
    }

    const { personalDetails = {}, skills = [], experience = {}, goals = {} } = userProfile;
    const skillNames = skills.map(s => `${s.name} (${s.proficiency})`).join(", ") || "None listed";
    const projectTitles = (experience.projects || []).map(p => p.title).join(", ") || "None";
    const workHistory = (experience.workExperience || []).map(w => `${w.position} at ${w.company}`).join(", ") || "None";

    const userPrompt = `
SYSTEM:
${SYSTEM}

USER PROFILE:
- Name: ${personalDetails.fullName || "User"}
- University: ${personalDetails.university || "Not specified"}, Major: ${personalDetails.major || "Not specified"}
- Location: ${personalDetails.location || "Not specified"}
- Skills: ${skillNames}
- Projects: ${projectTitles}
- Work Experience: ${workHistory}
- Short-Term Goal: ${goals.shortTermGoal || "Not specified"}
- Long-Term Goal: ${goals.longTermGoal || "Not specified"}
- Interests: ${(goals.interests || []).join(", ") || "Not specified"}

SCHEMA:
${JSON.stringify(schema)}

Generate a highly personalized 8-week career roadmap for this user. Return ONLY valid JSON.
`.trim();

    let out = await generateJson(userPrompt, null, schema);

    // auto-repair loop
    for (let i = 0; i < 1; i++) {
      try {
        const obj = parseCandidateJson(out);
        const ok = validate(obj);
        if (ok) return res.json({ ok: true, ...obj });
        const errText = ajv.errorsText(validate.errors, { separator: "\n" });
        const repairPrompt = `${userPrompt}\n\nVALIDATION ERROR:\n${errText}\nFix and return ONLY valid JSON.`;
        out = await generateJson(repairPrompt, null, schema);
      } catch (e) {
        const repairPrompt = `${userPrompt}\n\nPARSING ERROR: ${e.message}\nReturn ONLY valid JSON.`;
        out = await generateJson(repairPrompt, null, schema);
      }
    }

    try {
      const obj = parseCandidateJson(out);
      const ok = validate(obj);
      if (ok) return res.json({ ok: true, ...obj });
      return res.status(502).json({ ok: false, error: "LLM returned invalid roadmap structure", validationErrors: validate.errors });
    } catch (e) {
      return res.status(502).json({ ok: false, error: "Failed to produce valid JSON", detail: e.message });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Internal error" });
  } finally {
    busy = false;
  }
}

module.exports = { generateRoadmap };
