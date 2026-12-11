const fs = require('fs');

const path = 'src/components/DetailsModal.tsx';
let source = fs.readFileSync(path, 'utf8');
const nl = source.includes('\r\n') ? '\r\n' : '\n';

const heroPart = fs
  .readFileSync('scripts/details-hero.txt', 'utf8')
  .replace(/\r?\n/g, nl)
  .replace(/\s+$/, '');

const startMarker = '      {/* Mobile Floating Close Button';
const endMarker = '          {/* Cast & Crew';

const start = source.indexOf(startMarker);
const end = source.indexOf(endMarker);
if (start < 0) throw new Error('start marker not found');
if (end < 0 || end <= start) throw new Error('end marker not found');

source = source.slice(0, start) + heroPart + nl + nl + source.slice(end);

const modalStart = source.indexOf('      {/* YouTube Trailer Modal */}');
if (modalStart >= 0) {
  const tail = source.slice(modalStart);
  const closeMatch = tail.match(/\r?\n {4}<\/div>\r?\n {2}\);|\r?\n {4}<\/div>\r?\n {2}\);/);
  const modalEnd = source.indexOf('    </div>' + nl + '  );', modalStart);
  if (modalEnd < 0) throw new Error('modal end not found');
  source = source.slice(0, modalStart) + source.slice(modalEnd);
}

fs.writeFileSync(path, source);
console.log('spliced ok');
