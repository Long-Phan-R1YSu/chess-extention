const fs = require('fs');
const lines = fs.readFileSync('content.js', 'utf8').split('\n');
let inTpl = false;
let startLine = -1;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  for (let j = 0; j < line.length; j++) {
    if (line[j] === '`') {
      inTpl = !inTpl;
      if (inTpl && startLine === -1) startLine = i + 1;
    }
  }
}
console.log('In template literal at EOF: ' + inTpl);
if (startLine > 0) {
  console.log('Unclosed template literal starts around line: ' + startLine);
  for (let i = Math.max(0, startLine - 3); i < Math.min(lines.length, startLine + 5); i++) {
    console.log((i+1) + ': ' + lines[i]);
  }
}
