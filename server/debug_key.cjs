require('dotenv').config({ path: './.env' });
const key = process.env.OPENROUTER_API_KEY;
console.log('Key length:', key ? key.length : 'MISSING');
console.log('Key first 5 chars:', key ? key.substring(0, 5) : 'N/A');
console.log('Key last 5 chars:', key ? key.substring(key.length - 5) : 'N/A');
console.log('Has leading quote:', key ? key[0] === '"' : 'N/A');
console.log('Has trailing quote:', key ? key[key.length-1] === '"' : 'N/A');

// Try a raw curl-style request
const https = require('https');
const data = JSON.stringify({ model: 'mistralai/mistral-7b-instruct:free', messages: [{role:'user',content:'say hi'}], max_tokens: 10 });
const agent = new https.Agent({ rejectUnauthorized: false });
const req = https.request({
  hostname: 'openrouter.ai',
  path: '/api/v1/chat/completions',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data),
    'Authorization': 'Bearer ' + key,
    'HTTP-Referer': 'http://localhost:5173',
    'X-Title': 'Test'
  },
  agent
}, (res) => {
  let body = '';
  res.on('data', d => body += d);
  res.on('end', () => {
    console.log('STATUS:', res.statusCode);
    console.log('BODY:', body.substring(0, 300));
  });
});
req.on('error', e => console.log('ERROR:', e.message));
req.write(data);
req.end();
