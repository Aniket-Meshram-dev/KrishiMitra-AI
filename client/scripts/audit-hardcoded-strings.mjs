import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const targetDirs = [
  path.resolve(__dirname, "../app"),
  path.resolve(__dirname, "../components")
];

// Regex detecting bilingual compound strings:
// e.g. "English (मराठी)" or "मराठी (English)" or "English / मराठी"
const BILINGUAL_COMPOUND_REGEX = /([A-Za-z]{3,}\s*\([\u0900-\u097F]{2,}\))|([\u0900-\u097F]{2,}\s*\([A-Za-z]{3,}\))|([A-Za-z]{3,}\s*\/\s*[\u0900-\u097F]{2,})|([\u0900-\u097F]{2,}\s*\/\s*[A-Za-z]{3,})/;

// Whitelist patterns: comments, imports, allowed brand name
const WHITELIST_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"];

let violations = [];

function scanDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".next") {
        scanDirectory(fullPath);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (WHITELIST_EXTENSIONS.includes(ext) && !entry.name.endsWith(".d.ts")) {
        scanFile(fullPath);
      }
    }
  }
}

function scanFile(filePath) {
  const lines = fs.readFileSync(filePath, "utf-8").split("\n");
  lines.forEach((line, index) => {
    // Ignore comments
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) return;

    // Check for bilingual compound strings
    const match = BILINGUAL_COMPOUND_REGEX.exec(line);
    if (match) {
      // Exclude brand name or legitimate technical constructs
      const matchedText = match[0];
      violations.push({
        file: path.relative(path.resolve(__dirname, ".."), filePath),
        line: index + 1,
        match: matchedText,
        snippet: trimmed
      });
    }
  });
}

for (const dir of targetDirs) {
  if (fs.existsSync(dir)) {
    scanDirectory(dir);
  }
}

console.log("==================================================");
console.log("i18n Purity & Bilingual Compound String Audit");
console.log("==================================================");

if (violations.length > 0) {
  console.error(`FAILED: Found ${violations.length} bilingual compound strings in components:`);
  violations.forEach(v => {
    console.error(` -> ${v.file}:${v.line} - "${v.match}"\n    Code: ${v.snippet}`);
  });
  console.error("\nRULE: No mixed-language 'English (मराठी)' labels allowed anywhere in client code.");
  process.exit(1);
} else {
  console.log("PASSED: Zero bilingual compound strings detected across entire /client codebase!");
  process.exit(0);
}
