require('dotenv').config({ path: './.env' });
const { provider } = require('./llm/providers/openrouter');
const model = (process.env.OPENROUTER_MODELS || '').split(',')[0].trim();
console.log('Testing model:', model);
provider.call('Reply with ONLY this exact JSON: {"ok": true}', model)
  .then(r => { console.log('SUCCESS! Response:', r); process.exit(0); })
  .catch(e => { console.log('FAILED:', e.message); process.exit(1); });
