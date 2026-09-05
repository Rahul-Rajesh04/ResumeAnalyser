// server/llm/index.js
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { RequestQueue } = require("./queue");
const { provider } = require("./providers/gemini");

const RPM = Number(process.env.QUEUE_RPM || 15); // Gemini Free Tier is 15 RPM

const queue = new RequestQueue(RPM);

// simple persistent cache
const CACHE_FILE = process.env.CACHE_FILE || path.join(__dirname, "..", "llm_cache.json");
let CACHE = {};
try {
  if (fs.existsSync(CACHE_FILE)) {
    const raw = fs.readFileSync(CACHE_FILE, "utf8");
    CACHE = raw ? JSON.parse(raw) : {};
  }
} catch (e) {
  console.warn("[llm] failed to load cache:", e.message);
}

function persistCache() {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(CACHE, null, 2), "utf8");
  } catch (e) {
    console.warn("[llm] failed to persist cache:", e.message);
  }
}

function cacheKey(prompt, model) {
  const h = crypto.createHash("sha256");
  h.update(model + "::" + prompt);
  return h.digest("hex");
}

/**
 * generateJson(prompt, order, schema)
 * - Checks cache first
 * - Enqueues call to respect RPM
 * - Tries models in MODELS list (fallback)
 */
async function generateJson(prompt /* string */, order /* array - ignored for now */, schema /* unused here */) {
  const model = "gemini-1.5-flash"; // Fixed to Gemini Flash
  const key = cacheKey(prompt, model);
  if (CACHE[key]) {
    return CACHE[key];
  }
  
  try {
    const out = await queue.push(() => provider.call(prompt));
    CACHE[key] = out;
    try { persistCache(); } catch(_) {}
    return out;
  } catch (err) {
    console.error(`[llm] Gemini failed: ${err.message}`);
    throw new Error("Gemini API call failed: " + err.message);
  }
}

module.exports = { generateJson };
