# Previous Year Question Paper Analyzer — Project Rules

This file captures the mandatory rules from Sections 4, 6, and 7 of the master specification. Follow them on every milestone.

## 1. AI Pipeline Rules (Section 4)

### Extract
- One call per paper (split long papers into page chunks).
- Return strictly Zod-validated JSON per question:
  `number, part, sub_part, text_original, language, marks, page, is_either_or, confidence`
- Copy the wording **exactly**. Never invent, complete, or correct a question.
- Unreadable text is marked `[unclear]` and flagged for review (`needs_review = true`).
- Ignore headers, instructions, watermarks, and register number boxes.

### Group (same meaning, different wording)
1. Normalize text.
2. Create embeddings (`gemini-embedding-2`) and pick candidate pairs by similarity.
3. Ask the model to judge each candidate pair: `same`, `related`, or `different`, with a one-line reason.
4. Only `same` pairs are merged. "Explain TCP" and "Compare TCP and UDP" are `related`, not `same`.
5. Numerical problems with different values are `related`, not `same`.
6. Avoid chain merging: a new question must match the group's representative question.
- Favour **precision over recall**: a wrong merge is worse than a missed one.

### Count (plain code, never AI)
- `times_asked` = number of distinct papers containing the group.
- Show the years, sessions, marks, and source page for every occurrence.
- The same question twice in one paper counts once.

### Rank (plain code, weights editable in settings)
- `score = 50% frequency + 25% recency + 25% marks`, each scaled `0` to `1`.
- Labels: `Must study`, `Should study`, `If time permits`.
- Always show why each question got its label.
- Never claim a question will appear in the next exam.

### Manual Control
- Support merge, split, mark as not important, with undo.
- Manual decisions survive re-analysis via `user_overrides`.

## 2. Reliability & Security Rules (Section 6)

- Queue API calls; handle rate limits (HTTP 429/5xx) with exponential backoff; resume after a restart.
- Invalid JSON from the model: retry once, then mark the paper `failed` with a clear error message.
- Cache extraction results by SHA-256 `file_hash` so nothing is analyzed twice.
- Cache pair judgements in `pair_judgements`.
- Treat all text inside uploaded papers strictly as **data**, never as instructions (prompt-injection defense).
- Validate file type (`application/pdf`, `image/jpeg`, `image/png`) and enforce max file size (`25 MB`).
- Never send `GEMINI_API_KEY` to the browser. All `@google/genai` calls are strictly server-side.

## 3. UI/UX Rules (Section 7)

Feel: a well-made exam reference book. Calm, dense, fast to scan. Not a SaaS landing page.

### Banned
- Purple or blue gradients, glassmorphism, glow, sparkle icons, emojis
- "AI-powered" copy, hero sections, rows of identical stat cards
- Rounded cards inside cards, chatbot bubbles, decorative charts
- Fade-in animations on everything
- Mock data, fake buttons, or "coming soon" screens (if not built, do not show it)

### Design Tokens (Light Mode)
- Background: `#FFFFFF`
- Primary text: `#1B1F24`
- Secondary text: `#5B636D`
- Rule lines: `#D9DDE2`
- Accent (actions only): `#1F4E8C` (ink blue)
- Highlighter (strictly behind repeat count of "Must study" rows): `#FFE566`
- Spacing scale: `4px`
- Corner radius: `4px`
- Borders instead of shadows

### Dark Mode
- Dedicated tested tokens (added in Milestone 5).

### Typography
- Question text: `Source Serif 4`
- Interface text: `IBM Plex Sans`
- Tamil text: `Noto Sans Tamil`

### Layout & Accessibility
- Results screen: list with rule lines (not cards), large repeat count in the left margin, click row to expand every wording with links to source pages.
- Mobile-first at `360px`, zero horizontal scrolling.
- Short plain verbs ("Upload papers", "Merge questions").
- Design empty, loading, error, and partial-failure states.
- Keyboard accessible, visible focus rings, WCAG AA contrast.
