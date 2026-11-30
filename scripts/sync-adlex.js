// Refreshes integrations/adlex/ from an AdLex checkout (read-only: AdLex is not modified).
// Usage: npm run sync-adlex            (expects AdLex in ../adlex)
//        ADLEX_DIR=/path/to/adlex npm run sync-adlex
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');

const src = path.join(path.resolve(process.env.ADLEX_DIR || path.join(__dirname, '..', '..', 'adlex')), 'src', 'integration');
const dest = path.join(__dirname, '..', 'integrations', 'adlex');
const FILES = ['session.html', 'link-tokens.html', 'brand-click.html'];

if (!fs.existsSync(src)) {
  console.error(`AdLex scripts not found in ${src}. Set ADLEX_DIR to your AdLex folder.`);
  process.exit(1);
}
fs.mkdirSync(dest, { recursive: true });
for (const f of FILES) {
  const from = path.join(src, f);
  if (!fs.existsSync(from)) {
    console.error(`Missing ${from}`);
    process.exit(1);
  }
  const before = fs.existsSync(path.join(dest, f)) ? fs.readFileSync(path.join(dest, f), 'utf8') : '';
  const after = fs.readFileSync(from, 'utf8');
  fs.writeFileSync(path.join(dest, f), after);
  console.log(`${before === after ? 'unchanged' : 'updated  '} ${f}`);
}
console.log('Restart the server (npm start) to rebuild the sites with the new scripts.');
