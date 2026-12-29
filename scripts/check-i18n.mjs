import fs from 'node:fs';
import path from 'node:path';

// Validates that all translation files parse as JSON and have identical key paths.
const i18nDir = path.resolve(process.cwd(), 'src/i18n');
const files = ['en.json', 'hi.json', 'kn.json'];

function collectKeys(obj, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...collectKeys(value, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

const keySets = new Map();
let hasError = false;

for (const file of files) {
  const fullPath = path.join(i18nDir, file);
  try {
    const raw = fs.readFileSync(fullPath, 'utf8');
    const parsed = JSON.parse(raw);
    keySets.set(file, new Set(collectKeys(parsed)));
  } catch (err) {
    console.error(`Error parsing ${file}:`, err.message);
    hasError = true;
  }
}

if (hasError) {
  process.exit(1);
}

const baseKeys = keySets.get('en.json');
for (const file of files.slice(1)) {
  const targetKeys = keySets.get(file);
  const missing = [...baseKeys].filter((k) => !targetKeys.has(k));
  const extra = [...targetKeys].filter((k) => !baseKeys.has(k));

  if (missing.length > 0) {
    console.error(`${file} is missing keys compared to en.json:`, missing);
    hasError = true;
  }
  if (extra.length > 0) {
    console.error(`${file} has extra keys not in en.json:`, extra);
    hasError = true;
  }
}

if (hasError) {
  process.exit(1);
}

console.log(`i18n check passed: ${files.join(', ')} (${baseKeys.size} keys each).`);
