// Lists the company details still to fill in before launch: the [brackets] in the
// Terms and Privacy Policy, and the empty fields in src/content/company.ts.
// Run: node scripts/check-legal-placeholders.mjs   (exits 1 while anything is left)
import { readFileSync } from 'node:fs';

const files = ['src/content/terms.ts', 'src/content/privacy.ts'];
// Markdown links like [Privacy Policy](/privacy) are not placeholders.
const placeholder = /\[(?!Privacy Policy\]\(|links\]\(|square brackets\])([^\]\n]{2,60})\](?!\()/g;
let left = 0;

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(placeholder)) {
      console.log(`${file}:${i + 1}  [${m[1]}]`);
      left += 1;
    }
  });
}

const company = readFileSync('src/content/company.ts', 'utf8');
for (const m of company.matchAll(/^\s*(legalName|supportEmail|privacyEmail): ''/gm)) {
  console.log(`src/content/company.ts  ${m[1]} is empty`);
  left += 1;
}

console.log(left ? `\n${left} left to fill in.` : 'All company details are filled in.');
process.exit(left ? 1 : 0);
