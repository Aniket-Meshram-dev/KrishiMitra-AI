import fs from "fs"
import path from "path"

const TARGET_DIRS = [
  path.resolve("client/app"),
  path.resolve("client/components"),
  path.resolve("server/app/api"),
  path.resolve("server/app/schemas")
]

const FORBIDDEN_PATTERNS = [
  { name: "Demo Accounts (9876543210)", regex: /9876543210/g },
  { name: "Demo User Names (Ramesh Patil in mock arrays)", regex: /const\s+DEMO_/g },
  { name: "Mock Fallback Arrays (MOCK_|FAKE_|DUMMY_)", regex: /\b(MOCK_|FAKE_|DUMMY_)[A-Z0-9_]+\b/g },
  { name: "Lorem Ipsum Placeholders", regex: /Lorem\s+ipsum/gi },
  { name: "Hardcoded Sample Mandi Prices in fallback", regex: /modal_price:\s*1850/g }
]

function scanDirectory(dir, issues = []) {
  if (!fs.existsSync(dir)) return issues
  const files = fs.readdirSync(dir)

  for (const file of files) {
    const fullPath = path.join(dir, file)
    const stat = fs.statSync(fullPath)

    if (stat.isDirectory()) {
      if (!file.includes("node_modules") && !file.includes(".next") && !file.includes("__pycache__")) {
        scanDirectory(fullPath, issues)
      }
    } else if (file.endsWith(".tsx") || file.endsWith(".ts") || file.endsWith(".py")) {
      const content = fs.readFileSync(fullPath, "utf8")
      for (const pattern of FORBIDDEN_PATTERNS) {
        const matches = content.match(pattern.regex)
        if (matches) {
          issues.push({
            file: path.relative(process.cwd(), fullPath),
            pattern: pattern.name,
            count: matches.length
          })
        }
      }
    }
  }

  return issues
}

console.log("=========================================")
console.log("   KRISHIMITRA AI - FAKE DATA AUDITOR   ")
console.log("=========================================\n")

let totalViolations = 0
const allIssues = []

for (const dir of TARGET_DIRS) {
  const issues = scanDirectory(dir)
  allIssues.push(...issues)
}

if (allIssues.length === 0) {
  console.log("✅ AUDIT PASSED: 0 fake/mock/dummy data patterns found in client/ or server/ APIs!")
} else {
  console.log(`⚠️ AUDIT FOUND ${allIssues.length} FILES WITH POTENTIAL VIOLATIONS:`)
  for (const item of allIssues) {
    console.log(`  - [${item.pattern}] in ${item.file} (${item.count} occurrences)`)
    totalViolations += item.count
  }
}

console.log("\n=========================================")
console.log(`Summary: Total Violations = ${totalViolations}`)
console.log("=========================================")

process.exit(totalViolations > 0 ? 1 : 0)
