require('dotenv').config({ path: './.env' });
const https = require("https");
const agent = new https.Agent({ rejectUnauthorized: false });

https.get(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`, { agent }, (res) => {
  let raw = "";
  res.on("data", (chunk) => (raw += chunk));
  res.on("end", () => {
    const data = JSON.parse(raw);
    if(data.models) {
       console.log('Available models:', data.models.map(m => m.name).join(', '));
    } else {
       console.log(raw);
    }
  });
}).on("error", console.error);
