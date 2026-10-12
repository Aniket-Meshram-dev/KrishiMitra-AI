import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read client/lib/i18n.ts
const i18nPath = path.resolve(__dirname, "../lib/i18n.ts");
const content = fs.readFileSync(i18nPath, "utf-8");

const jsContent = ts.transpileModule(content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;

const mod = { exports: {} };
const fn = new Function("module", "exports", jsContent);
fn(mod, mod.exports);
const dicts = mod.exports.dictionaries || mod.exports.translations;

if (!dicts) {
  console.error("FAIL: Could not load dictionaries from i18n.ts");
  process.exit(1);
}

const langs = ["mr", "hi", "en"];
console.log("Checking languages:", langs);

function getKeys(obj, prefix = "") {
  let keys = [];
  for (const k of Object.keys(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (obj[k] && typeof obj[k] === "object" && !Array.isArray(obj[k])) {
      keys = keys.concat(getKeys(obj[k], fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

const keySets = {};
const emptyKeys = {};

let hasError = false;

for (const lang of langs) {
  if (!dicts[lang]) {
    console.error(`FAIL: Missing dictionary for language ${lang}`);
    process.exit(1);
  }
  const keys = getKeys(dicts[lang]);
  keySets[lang] = new Set(keys);
  emptyKeys[lang] = [];

  for (const key of keys) {
    const parts = key.split(".");
    let val = dicts[lang];
    for (const p of parts) val = val[p];
    if (typeof val !== "string" || val.trim() === "") {
      emptyKeys[lang].push(key);
    }
    // Check for bilingual compound strings like "English (मराठी)" or "मराठी (English)"
    const bilingualCompound1 = /[A-Za-z]{3,}\s*\([\u0900-\u097F]+\)/;
    const bilingualCompound2 = /[\u0900-\u097F]{2,}\s*\([A-Za-z]{3,}\)/;
    if (bilingualCompound1.test(val) || bilingualCompound2.test(val)) {
      console.error(`FAIL: Bilingual compound string detected in ${lang} at ${key}: "${val}"`);
      hasError = true;
    }
  }
}

// Check empty keys
for (const lang of langs) {
  if (emptyKeys[lang].length > 0) {
    console.error(`FAIL: Language ${lang} has ${emptyKeys[lang].length} empty string values:`, emptyKeys[lang]);
    hasError = true;
  }
}

// Compare key sets
const allKeys = new Set([...keySets.mr, ...keySets.hi, ...keySets.en]);
console.log(`Total unique keys across all dictionaries: ${allKeys.size}`);

for (const lang of langs) {
  const missing = [...allKeys].filter(k => !keySets[lang].has(k));
  if (missing.length > 0) {
    console.error(`FAIL: Language ${lang} is missing ${missing.length} keys:`, missing);
    hasError = true;
  } else {
    console.log(`OK: Language ${lang} has all ${keySets[lang].size} keys.`);
  }
}

if (hasError) {
  console.error("i18n verification FAILED!");
  process.exit(1);
} else {
  console.log("SUCCESS: All language dictionaries have IDENTICAL key sets and ZERO empty values!");
  process.exit(0);
}
