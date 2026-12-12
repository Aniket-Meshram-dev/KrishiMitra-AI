---
summary: Workspace rules for KrishiMitra AI leveraging Playwright QA, Sequential Thinking, Context7, Filesystem, and UI/UX Pro Max skills.
---

# KrishiMitra AI — Agent & Quality Rules

## 1. MCP Tooling Discipline
- **Sequential Thinking (`sequentialthinking`)**: Use for multi-file debugging, root-cause tracing, and feature planning before editing.
- **Context7 (`context7`)**: Call `resolve-library-id` -> `query-docs` before writing non-trivial Next.js 16, React, Radix/shadcn, Tailwind, FastAPI, or SQLAlchemy code.
- **Playwright (`playwright`)**: After frontend/backend changes, run the `playwright-qa-autofix` workflow against live routes (`http://localhost:3000/dashboard/...`) to verify DOM rendering, zero browser console errors, zero unexpected 4xx/5xx network responses, and working interactive controls.
- **Filesystem (`filesystem`)**: Available across this workspace (`c:/Users/ANIKET/Downloads/krishi-mitra-ai`) alongside built-in workspace file tools.

## 2. Frontend Design & UI/UX Skills
- For any UI/UX design, layout overhaul, responsive polish, or component creation, consult:
  - `.agents/skills/ui-ux-pro-max/SKILL.md` (with `python .agents/skills/ui-ux-pro-max/scripts/search.py ...` on Windows)
  - `.agents/skills/design-system/SKILL.md` and `.agents/skills/ui-styling/SKILL.md`
  - `modern-web-guidance` skill
- Preserve KrishiMitra's **en / hi / mr** localization, **Google हिन्दी (`hi-IN`)** TTS voice pinning (`client/lib/use-speech-tts.ts`), and real DB/API data integrity (zero hardcoded mock data).

## 3. Verification Gates Before Reporting Done
- **Frontend:** `cd client; npx tsc --noEmit` must exit `0`.
- **Backend:** `server\.venv\Scripts\python.exe -m pytest server/tests/ -q` must pass cleanly.
- **Runtime QA:** Verify live pages with Playwright MCP (`browser_navigate`, `browser_console_messages`, `browser_network_requests`) and fix any detected issues before concluding.
