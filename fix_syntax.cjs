const fs = require('fs');
const path = require('path');

const files = [
  'src/components/ChatbotPage.tsx',
  'src/components/ResumeGeneratorPage.tsx',
  'src/components/InterviewPage.tsx',
  'src/components/DSAInterviewPage.tsx'
];

files.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    // Replace all instances of \` with `
    content = content.replace(/\\`/g, '`');
    // Replace all instances of \$ with $
    content = content.replace(/\\\$/g, '$');
    
    // ResumeGeneratorPage also has some text with \n that might be broken if it was meant to be literal newlines in the string
    // Let's replace \\n with \n
    content = content.replace(/\\\\n/g, '\\n');
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Fixed', file);
  } else {
    console.log('Not found', file);
  }
});
