# Studyproject AI — Reference Design Specification (Master Standard)

Derived from the master Claude HTML notes reference (`Unsupervised Learning · Clustering & Association Rules`).

## 1. Language Style & Hinglish Ratio
- **Dual-Layer Pedagogy**:
  - **Definition Card (`.card.definition`)**: Crisp, formal, exam-ready **English** definition (2–3 sentences).
  - **Samjho Box (`.samjho`)**: Conversational **Hinglish** explanation immediately following the definition (~65% Roman-script Hindi grammar + ~35% English technical nouns).
- **Tone**: Warm, approachable Indian B.Tech professor explaining on a blackboard (`"Beta, labels ke bina bhi data apni kahani khud sunata hai..."`).
- **Terminology Rule**: Keep technical terms in English (`centroid`, `medoid`, `dendrogram`, `eps`, `MinPts`, `support`, `confidence`, `lift`, `WCSS`). Never use overly formal Devanagari Hindi or stiff textbook English in explanations.

## 2. Structural & Section Hierarchy
1. **Blackboard Hero Banner**: Chalkline italic quote, bold serif chapter title, 1–2 line Hinglish overview.
2. **Topic Sections (`section.topic`)**: Collapsible sections with gold underline (`3px solid var(--gold)`) and chevron (`▾`).
3. **Standard Blocks per Topic** (selected intelligently by topic type):
   - `definition` (English)
   - `samjho` (Hinglish analogy)
   - `diagram` (Mermaid / SVG concept or flow diagram + italic caption)
   - `steps` (Numbered algorithm / workflow steps)
   - `formula` (Centered monospace inside `--gold-soft` box with `--gold` border and uppercase `.cap` label)
   - `example` (Medium worked example with structured tables)
   - `hardnum` (Hard exam-grade numerical with `2px solid var(--danger)` border, multi-step tables, and `"Seekh:"` takeaway)
   - `adv_lim` (2-column Advantages vs Limitations grid)
   - `table` (Comparison / summary table with `--board` header)
   - `tip` (`--good` left border with `"Dhyan Rakho"` / `"Tip"` badge)
4. **End-of-Chapter Sections**:
   - `Comparison Tables`
   - `Common Mistakes`
   - `Important Exam Questions` (2-mark, 4-mark, 6-mark Q&A)
   - `One-Day Revision Sheet` (Quick Revision + Key Takeaways + All Key Formulas)

## 3. Visual Design & Typography
- **Light Theme (Warm Paper + Blackboard)**:
  - Paper: `#faf6ee`, Secondary paper: `#f2ecdd`, Card: `#ffffff`, Border: `#dcd3ba`
  - Blackboard: `#1b3a2b`, Secondary board: `#234a37`, Chalk text: `#f3efe0`
  - Accents: Gold `#c98a2c` (`#f4e3c2` soft), Blue `#2f6690` (`#e7f0f6` soft), Good `#2c7a4b`, Danger `#a3402f`
- **Dark Theme (Deep Forest Blackboard)**:
  - Paper: `#12180f`, Secondary paper: `#182015`, Card: `#182018`, Border: `#33402c`
  - Blackboard: `#0e1f16`, Gold: `#e0a94b` (`#2b2416` soft), Blue: `#7db3d6` (`#122431` soft)
- **Fonts**:
  - Headings: Serif (`Georgia, Cambria, "Times New Roman", serif`)
  - Body: Sans (`"Segoe UI", system-ui, sans-serif`, `16px`, `line-height: 1.65`, `max-width: 74ch`)
  - Formulas & Code: Monospace (`Consolas, "SF Mono", Menlo, monospace`)

## 4. Reader Controls
- Top 4px fixed gold reading progress bar.
- Sticky left Table of Contents (`280px`, `--board` background, `4px solid var(--gold)` right border) with grouped labels, active scroll-spy, and in-notes search highlighting.
- Collapsible sections, font-size adjustment, dark/light reader mode, bookmarking sections, copy text, mark as completed, and print-friendly A4 layout.
