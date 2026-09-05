require('dotenv').config({ path: './.env' });
const https = require('https');
const key = process.env.OPENROUTER_API_KEY;
const agent = new https.Agent({ rejectUnauthorized: false });

// Check key via /auth/key endpoint
https.get({
  hostname: 'openrouter.ai',
  path: '/api/v1/auth/key',
  headers: { 'Authorization': 'Bearer ' + key },
  agent
}, (res) => {
  let body = '';
  res.on('data', d => body += d);
  res.on('end', () => {
    console.log('KEY CHECK STATUS:', res.statusCode);
    console.log('KEY CHECK BODY:', body);
  });
}).on('error', e => console.log('ERROR:', e.message));
