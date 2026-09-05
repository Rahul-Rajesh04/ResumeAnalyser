// server/llm/providers/gemini.js
// Provider for Google Gemini API (AI Studio)

const https = require("https");

// Custom agent: bypass SSL cert verification issues caused by
// corporate/college network proxies or antivirus HTTPS inspection.
const agent = new https.Agent({ rejectUnauthorized: false });

const DEFAULT_RETRIES = 3;

function httpsPost(url, headers, body) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const data = JSON.stringify(body);
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(data),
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

class GeminiProvider {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    if (!this.apiKey) throw new Error("GEMINI_API_KEY missing in .env");
    this.model = "gemini-3.7-flash";
    this.temperature = 0.1;
    this.retries = DEFAULT_RETRIES;
  }

  // model param is ignored here since we hardcode to Gemini Flash for speed/JSON
  async call(prompt, model = null) {
    const body = {
      systemInstruction: {
        parts: [{ text: "You are a strict JSON generator. Output ONLY valid JSON matching the provided schema. No explanations or markdown." }]
      },
      contents: [
        { role: "user", parts: [{ text: prompt }] }
      ],
      generationConfig: {
        temperature: this.temperature,
        responseMimeType: "application/json",
      }
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const headers = {};

    let attempt = 0;
    let lastErr = null;
    
    while (attempt < this.retries) {
      attempt++;
      try {
        const resp = await httpsPost(url, headers, body);
        
        let data = {};
        try { data = JSON.parse(resp.body); } catch (_) {}

        if (resp.status !== 200) {
          console.error(`[Gemini] Not OK response. Status: ${resp.status}, Body:`, JSON.stringify(data));
          
          if (resp.status === 429) {
            const wait = Math.pow(2, attempt) * 1500;
            console.warn(`[Gemini] 429 received, backing off ${wait}ms`);
            await new Promise(r => setTimeout(r, wait));
            lastErr = new Error(data?.error?.message || `HTTP ${resp.status}`);
            continue;
          }
          throw new Error(data?.error?.message || `Gemini error HTTP ${resp.status}`);
        }

        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (!text) throw new Error("Gemini returned empty content");
        
        return text.trim();
      } catch (err) {
        lastErr = err;
        const wait = Math.pow(2, attempt) * 1000;
        console.warn(`[Gemini] attempt ${attempt} failed: ${err.message}. retrying in ${wait}ms`);
        await new Promise(r => setTimeout(r, wait));
      }
    }
    throw lastErr || new Error("Gemini call failed after retries");
  }
}

const provider = new GeminiProvider();
module.exports = { provider };
