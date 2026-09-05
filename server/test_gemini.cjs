require('dotenv').config({ path: './.env' });
const { provider } = require('./llm/providers/gemini');

console.log('Testing Gemini Flash provider...');
provider.call('Output a JSON array of numbers from 1 to 10. It must be valid JSON.')
  .then(r => { console.log('SUCCESS! Response:', r); process.exit(0); })
  .catch(e => { console.log('FAILED:', e.message); process.exit(1); });
