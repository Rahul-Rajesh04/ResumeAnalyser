// server/llm/providers/openrouter.js
// Provider for OpenRouter with retry/backoff and attribution headers

const https = require("https");

// Custom agent: bypass SSL cert verification issues caused by
// corporate/college network proxies or antivirus HTTPS inspection.
const agent = new https.Agent({ rejectUnauthorized: false });

const DEFAULT_RETRIES = 5;

// Native HTTPS POST using Node's https module (supports custom agent,
// unlike Node 18+ globalThis.fetch which ignores the agent option).
function httpsPost(url, headers, body) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const data = JSON.stringify(body);
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(data),
        "Authorization": headers["Authorization"],
        "HTTP-Referer": headers["HTTP-Referer"] || "",
        "X-Title": headers["X-Title"] || "",
      },
      agent,
    };

    const req = https.request(options, (res) => {
      let raw = "";
      res.on("data", (chunk) => (raw += chunk));
      res.on("end", () => {
        resolve({ status: res.statusCode, body: raw });
      });
    });

    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

class OpenRouterProvider {
  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY;
    if (!this.apiKey) throw new Error("OPENROUTER_API_KEY missing in .env");
    this.base = process.env.OPENROUTER_BASE || "https://openrouter.ai/api/v1";
    this.temperature = Number(process.env.OPENROUTER_TEMPERATURE || 0.1);
    this.maxTokens = Number(process.env.OPENROUTER_MAX_TOKENS || 2048);
    this.retries = DEFAULT_RETRIES;
  }

  // model is full id like "deepseek/deepseek-chat-v3-0324:free"
  async call(prompt, model) {
    const body = {
      model,
      temperature: this.temperature,
      messages: [
        {
          role: "system",
          content:
            "You are a strict JSON generator. Output ONLY valid JSON matching the provided schema. No explanations or markdown.",
        },
        { role: "user", content: prompt },
      ],
    };

    const headers = {
      Authorization: `Bearer ${this.apiKey}`,
      "HTTP-Referer": process.env.WEB_ORIGIN || "http://localhost:5173",
      "X-Title": "GUVI Resume Analyzer",
    };

    // Simple exponential backoff for 429 / transient failures
    let attempt = 0;
    let lastErr = null;
    while (attempt < this.retries) {
      attempt++;
      try {
        const resp = await httpsPost(`${this.base}/chat/completions`, headers, body);

        let data = {};
        try { data = JSON.parse(resp.body); } catch (_) {}

        if (resp.status !== 200) {
          console.error(`[OpenRouter] Not OK response for model ${model}. Status: ${resp.status}, Body:`, JSON.stringify(data));

          if (resp.status === 429) {
            const wait = Math.pow(2, attempt) * 1000 + Math.floor(Math.random() * 500);
            console.warn(`[OpenRouter] 429 received, backing off ${wait}ms (attempt ${attempt})`);
            await new Promise(r => setTimeout(r, wait));
            lastErr = new Error(data?.error?.message || `HTTP ${resp.status}`);
            continue;
          }
          throw new Error(data?.error?.message || `OpenRouter error HTTP ${resp.status}`);
        }

        // success
        const text = data?.choices?.[0]?.message?.content || "";
        if (!text) throw new Error("OpenRouter returned empty content");
        return text.trim();
      } catch (err) {
        lastErr = err;
        const wait = Math.pow(2, attempt) * 500;
        console.warn(`[OpenRouter] attempt ${attempt} failed: ${err.message}. retrying in ${wait}ms`);
        await new Promise(r => setTimeout(r, wait));
      }
    }
    throw lastErr || new Error("OpenRouter call failed after retries");
  }
}

// export singleton pattern
const provider = new OpenRouterProvider();
module.exports = { provider };