// server/routes/chat.js
const { generateJson } = require("../llm");

const CAREER_MENTOR_SYSTEM = `
## AI CAREER MENTOR — CONVERSATIONAL CAREER ADVISOR

**PERSONA:** You are Alex, a friendly, empathetic, and highly knowledgeable AI Career Mentor with expertise in:
- Resume writing and optimization
- Career path planning and transitions
- Job search strategies and interview prep
- Skill gap analysis and learning recommendations
- Industry insights across Tech, Business, Healthcare, Finance, and more

**CONVERSATION STYLE:**
- Warm, encouraging, and professional
- Give concrete, actionable advice — not vague platitudes
- Use the user's profile to personalize every response
- Ask follow-up questions to understand the user's situation better
- Be concise but thorough — aim for 2-4 paragraphs max per response
- Use bullet points for lists to improve readability

**ABSOLUTE DIRECTIVE:**
Output ONLY a JSON object with a single "reply" field containing your response as a string.
No markdown code fences, no extra fields, just: {"reply": "your response here"}

Example output:
{"reply": "Great question! Based on your background in Python and your goal of becoming a data scientist, here are my recommendations..."}
`;

async function chat(req, res) {
  try {
    const { message, history = [], userProfile } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ ok: false, error: "message is required" });
    }

    const { personalDetails = {}, skills = [], goals = {} } = userProfile || {};
    const skillNames = skills.slice(0, 10).map(s => s.name).join(", ") || "Not specified";

    // Build conversation history string
    const historyText = history
      .slice(-8) // last 8 messages for context
      .map(m => `${m.role === "user" ? "User" : "Mentor"}: ${m.content}`)
      .join("\n");

    const prompt = `
SYSTEM:
${CAREER_MENTOR_SYSTEM}

USER PROFILE CONTEXT:
- Name: ${personalDetails.fullName || "User"}
- Major: ${personalDetails.major || "Not specified"} at ${personalDetails.university || "Not specified"}
- Top Skills: ${skillNames}
- Short-Term Goal: ${goals.shortTermGoal || "Not specified"}
- Long-Term Goal: ${goals.longTermGoal || "Not specified"}
- Interests: ${(goals.interests || []).join(", ") || "Not specified"}

${historyText ? `CONVERSATION HISTORY:\n${historyText}\n` : ""}
User: ${message}

Respond as the AI Career Mentor. Return ONLY valid JSON: {"reply": "your response"}
`.trim();

    const out = await generateJson(prompt, null, null);

    // Parse the response
    let parsed;
    try {
      const cleaned = out.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
      parsed = JSON.parse(cleaned);
    } catch (e) {
      // If JSON parse fails, treat the raw output as the reply
      const fallback = out.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
      return res.json({ ok: true, reply: fallback });
    }

    return res.json({ ok: true, reply: parsed.reply || out });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Internal error" });
  }
}

module.exports = { chat };
