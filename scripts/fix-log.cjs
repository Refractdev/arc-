const fs = require('fs');
let s = fs.readFileSync('docs/implementation-log.md', 'utf8');
s = s.replace(/\tsc --noEmit/g, 'tsc --noEmit').replace(/\vite build/g, 'vite build');
fs.writeFileSync('docs/implementation-log.md', s);
console.log('fixed');
