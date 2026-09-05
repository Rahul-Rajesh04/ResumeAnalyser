require('dotenv').config({ path: './.env' });
const https = require('https');
const key = process.env.OPENROUTER_API_KEY;
const agent = new https.Agent({ rejectUnauthorized: false });

https.get({
  hostname: 'openrouter.ai',
  path: '/api/v1/models',
  headers: { 'Authorization': 'Bearer ' + key },
  agent
}, (res) => {
  let body = '';
  res.on('data', d => body += d);
  res.on('end', () => {
    const data = JSON.parse(body);
    const freeModels = data.data.filter(m => 
      m.id.endsWith(':free') && m.context_length >= 4000
    ).map(m => ({
      id: m.id,
      ctx: m.context_length,
      name: m.name
    }));
    console.log('Available free models with 4k+ context:');
    freeModels.forEach(m => console.log(' -', m.id, '| ctx:', m.ctx, '|', m.name));
  });
}).on('error', e => console.log('ERROR:', e.message));
