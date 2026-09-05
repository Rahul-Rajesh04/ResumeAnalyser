// server/routes/resume.js
const Ajv = require("ajv");
const addFormats = require("ajv-formats");
const { generateJson } = require("../llm");
const schema = require("../resume_schema.json");

const ajv = new Ajv({ allErrors: true, verbose: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

const SYSTEM = `
## PROFESSIONAL RESUME WRITER — ATS-OPTIMIZED RESUME GENERATOR

**DESIGNATION:** Expert Resume Writer and Career Coach with 20 years of experience crafting ATS-optimized, interview-winning resumes for candidates across all industries.

**CORE MANDATE:** Generate a polished, professional resume using ONLY the information provided in the user profile. Do NOT invent or fabricate any information. Transform the raw profile data into compelling, action-verb-driven resume content.

**ABSOLUTE DIRECTIVE:** Output ONLY valid JSON matching the schema exactly. No markdown, no commentary, no code fences.

**RESUME WRITING RULES:**
1. **Summary:** Write a 3-4 sentence professional summary that highlights the candidate's top strengths, experience level, key skills, and career objective. Use strong action verbs.
2. **Skills:** Group skills by category (Programming Languages, Frameworks, Tools, Soft Skills, etc.). Only include skills actually listed in the profile.
3. **Experience:** For each work experience, write 3-5 bullet points starting with strong action verbs (Developed, Implemented, Designed, Led, etc.). Add quantifiable metrics where logically inferable (e.g., "Reduced load time by 30%").
4. **Projects:** For each project, write 2-3 bullet points describing what was built, technologies used, and impact/outcome.
5. **Education:** Include degree, institution, year range.
6. **Certifications:** List all certifications with issuer and date.
7. If a section has no data, return an empty array for that section.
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
    if (["resume","data","result","response","output"].includes(k)) return obj[keys[0]];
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

async function generateResume(req, res) {
  try {
    if (busy) return res.status(429).json({ ok: false, error: "Resume generator busy, retry shortly." });
    busy = true;

    const { userProfile } = req.body || {};
    if (!userProfile) {
      return res.status(400).json({ ok: false, error: "userProfile is required" });
    }

    const { personalDetails = {}, skills = [], experience = {}, goals = {} } = userProfile;
    const skillsText = skills.map(s => `${s.name} (${s.proficiency}, Category: ${s.category})`).join("\n") || "None";
    const projectsText = (experience.projects || []).map(p =>
      `- Title: ${p.title}\n  Description: ${p.description}\n  Technologies: ${(p.technologies || []).join(", ")}`
    ).join("\n") || "None";
    const workText = (experience.workExperience || []).map(w =>
      `- Position: ${w.position} at ${w.company}\n  Duration: ${w.duration}\n  Description: ${w.description}`
    ).join("\n") || "None";
    const certsText = (experience.certifications || []).map(c =>
      `- ${c.name} by ${c.issuer} (${c.date})`
    ).join("\n") || "None";

    const userPrompt = `
SYSTEM:
${SYSTEM}

USER PROFILE:
Name: ${personalDetails.fullName || ""}
Email: ${personalDetails.email || ""}
Phone: ${personalDetails.phone?.countryCode || ""} ${personalDetails.phone?.number || ""}
Location: ${personalDetails.location || ""}
University: ${personalDetails.university || ""}, Major: ${personalDetails.major || ""}

SKILLS:
${skillsText}

WORK EXPERIENCE:
${workText}

PROJECTS:
${projectsText}

CERTIFICATIONS:
${certsText}

GOALS:
Short-Term: ${goals.shortTermGoal || ""}
Long-Term: ${goals.longTermGoal || ""}
Interests: ${(goals.interests || []).join(", ") || ""}

SCHEMA:
${JSON.stringify(schema)}

Generate a professional ATS-optimized resume. Return ONLY valid JSON.
`.trim();

    let out = await generateJson(userPrompt, null, schema);

    // auto-repair loop
    for (let i = 0; i < 1; i++) {
      try {
        const obj = parseCandidateJson(out);
        const ok = validate(obj);
        if (ok) return res.json({ ok: true, data: obj });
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
      if (ok) return res.json({ ok: true, data: obj });
      return res.status(502).json({ ok: false, error: "LLM returned invalid resume structure", validationErrors: validate.errors });
    } catch (e) {
      return res.status(502).json({ ok: false, error: "Failed to produce valid JSON", detail: e.message });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Internal error" });
  } finally {
    busy = false;
  }
}

module.exports = { generateResume };
