# FileSure Company Search

A responsive company directory built for the FileSure take-home assessment. It searches the 600 records supplied in the assessment CSV. It is not an official or live registry.

**Primary live demo (Netlify):** https://filesure-company-search-gqdr.netlify.app/

**Backup live demo (ChatGPT):** https://filesure-company-search-divyanshu.amberpanel7.chatgpt.site

**Dataset:** FileSure supplied these 600 fictional company records for its take-home assessment, which requests a public code repository and live demo. The dataset is included for that assessment; no separate dataset license or broader reuse permission was supplied.

## Run locally

Requires Node.js 20+ (Node 22 LTS recommended) and npm.
```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```
The production output is in `dist/`. To deploy on a static host such as Netlify, import your GitHub repository as a Vite project, use `npm run build` as the build command and `dist` as the output directory. No environment variables or API keys are required.

## Architecture

```
data/companies.csv -> scripts/import-data.py -> src/companies.json
                         (build-time)             |
                                    normalized in-memory index
                                                  |
                            search.ts: match, filter, score, sort
                                                  |
                            main.tsx: React state, cards, pagination
```

- React + TypeScript + Vite. Native CSS keeps the dependency footprint small.
- The CSV is kept intact; a repeatable Python standard-library import validates the schema, record count, unique CINs, and required fields. Only old_name can be empty. The shipped JSON is generated ahead of time, so npm build does not require Python.
- Client-side indexing suits a fixed, small dataset. No server, database, paid API or search-query transmission is needed; all 600 rows are delivered to the browser. This would be unsuitable for confidential or much larger datasets.
- Company number (CIN), not company name, is the identity. 600 records have 424 distinct names and 90 historical names. Duplicate registered names remain separate records.
- Search logic is independent of React, allowing direct unit tests. UI shows matching field, exact/partial/fuzzy category, duplicate-name notice, status, state, incorporation date and INR paid-up capital.

## Search algorithm

1. Limit input to 120 characters for bounded work; blank input browses all records with filters. Punctuation-only searches show a validation hint.
2. Normalize case, punctuation, whitespace and Pvt/Ltd abbreviations. Keep original records for display.
3. Detect CIN-like queries: exact CIN is authoritative and returns only that registration (subject to filters). Partial CIN substring matches are allowed; near-complete CINs can match up to two edits. Fuzzy CIN results are never labeled exact.
4. For names and previous names, score full normalized equality (1000), prefix (850), whole-token contiguous match (800), all-token prefix (760), then fuzzy (up to 600). Choose the stronger current/old-name match for each record.
5. Typo tolerance uses optimal string alignment (restricted Damerau-Levenshtein: insertion, deletion, substitution and adjacent transposition). Compare meaningful query words to candidate words with per-word and aggregate edit-ratio limits; ignore common legal terms in the fuzzy stage. This avoids treating legal suffixes alone as meaningful evidence.
6. Apply AND state/status filtering, descending score, alphabetical name and unique CIN tie-break. Render 12 results per page.

For n records, scanning is O(n) comparisons; fuzzy token edit distance is O(m*k) time and space for token lengths m and k. The query length cap and 600 rows make this practical. Scores are heuristic ranking, not probability; highly ambiguous or unusually misspelled names can be missed or return extra matches. For millions of records, migrate to indexed server-side retrieval and add a measured relevance corpus.

## Verification and observed fix

First run: 18 of 19 tests passed. The typo `Arohan Agro` was incorrectly categorized as partial because raw substring matching found it inside `Aarohan Agro`. Changed contiguous matching to require word boundaries, retaining token prefix matching, and reran the same test suite: 19/19 passed. Also made exact CIN authoritative so near-CIN results cannot distract from a precise match. Production TypeScript/Vite build passed.

Browser smoke checks observed: 600 initial records; Aarohan Agro returned three records including the two identical full names; Maharashtra + Active reduced to one; Arohan Agro returned three fuzzy-labeled matches; Everline Foods resolved to Quillon Agro India Private Limited; the precise CIN resolved to one result; random input showed an actionable empty state. Responsive CSS is implemented; physical mobile-device testing was not performed.

## Review yourself before submission

- Search `Aarohan Agro Private Limited` and explain why the matching names remain distinct.
- Search `Arohan Agro`; compare its match label with the correct spelling.
- Search `Everline Foods`, then copy its CIN and search it directly.
- Set a state and status, try a nonsensical query, clear filters, test a long input, and test on a real phone.
- Run `npm test` and explain one relevant test (including the observed substring bug).
- Change a search threshold or page size yourself, rerun tests and explain the trade-off.
- Review the code and describe AI assistance truthfully; do not claim work or debugging you did not personally do.

## Submission preparation

An actual public GitHub repository, a publicly accessible deployment, complete original AI chat share links/exports, and your own video demonstration may be required by the assessment. Do not substitute this README for the actual conversation history. Verify current assignment instructions and access from a signed-out browser before submitting.

## Duplicate-name comparison (v2)
Search ranking and filters remain unchanged. A separate normalized registered-name index identifies duplicate names across the full 600-record dataset, including records hidden by current filters or pagination. Comparison shows each company's original name, unique CIN, state, status, incorporation date, capital and previous name where present. No radio choice is preselected. Selecting a record enables copying only its CIN; this is a deliberate decision, not verification that the company belongs to the client's documents. The dataset is not a live registry, so users must cross-check CIN against official/client records.

## Explicit legal suffix ranking (v3)
The name scorer's leading-boundary fix and existing acceptance thresholds are unchanged. For a query with a meaningful name and explicit **terminal** normalized `private limited` or `limited` suffix, rank each already-accepted matched field (current and historical name separately). A suffix mismatch halves its relevance score (maximum 425 vs minimum accepted matching fuzzy score 546). Exact names retain their score; mismatched candidates are demoted, not removed. Abbreviations Pvt./Ltd. are normalized as before. Queries without an explicit complete legal suffix, including CINs and generic-only terms, preserve existing behavior.

Observed replay of the 95 prior regression queries: every query retained identical result membership; all 73 queries without an explicit legal suffix retained exact order, labels and scores; 11 of 22 explicit-suffix queries changed ranking or score. Original 59-query benchmark: 47/53 positive top-1 and 52/53 top-5, both unchanged. Eight explicit-suffix diagnostic queries: 3/8 to 4/8 top-1; 8/8 top-five unchanged. **Arohan Agro Private Limited** now ranks both Private Limited registrations first and the Limited registration last. A query explicitly asking for Limited ranks that registration first. Legal type matching is not full entity verification; close names such as names with/without India can remain ambiguous. No Fuse.js or general threshold changes were made.

The test suite includes 9 targeted suffix-ranking tests and an additional 73-query exact ordered-output regression fixture captured from the previously deployed v2 engine. Replay checks are based on hand-authored queries, not exhaustive live traffic.

## Previous company name filter (v4)

The new **Previous company name** dropdown supports all companies (default), has previous name, and no previous name. Presence means a non-empty trimmed historical name in the supplied data; a missing name is not proof the company never changed its name. All three filters combine with AND and are applied before scoring. A shared `matchesFilters` predicate is also used to label out-of-filter registrations in the duplicate comparison, which still displays all registrations sharing the name.

React stores a typed three-state value, recalculates results when it changes, resets to page one, displays a removable active-filter chip and restores the default on Reset or Clear search and filters. The algorithm and legal suffix penalties are unchanged; selecting All companies is equivalent to omitting the history filter.

Verification: 108 existing tests and 12 additional tests passed (120 total); TypeScript/Vite production build passed. Browser checks: 600/90/510 unqueried records; Uttar Pradesh + Active + Has previous name returned 11; switching filter after advancing a page returned to page one; Reset restored 600; Everline Foods + Has previous name found the West Bengal Quillon Agro India Private Limited registration, and No previous name gave zero. The comparison dialog still displayed the Delhi registration, labeled Outside active filters, with no CIN preselected. Clearing an empty result and removing the active-filter chip restored the unfiltered list. No new bug was observed during these checks.

To review: read `matchesFilters` in `src/search.ts`, the dropdown state and memoized search in `src/main.tsx`, and `src/previous-name-filter.test.ts`. The original CSV, normalization, ranking, duplicate index, and stylesheet are unchanged.

## Final release (v5) — accessibility only

The comparison dialog now captures the exact opening button, closes the native dialog on Escape, close button or backdrop click, and restores focus to the opener (or search field if the opener is no longer connected). This addresses the focus loss observed in the V4 browser review. Search and duplicate registration selection logic were not changed.

The previous-name label, detail labels and search placeholder now use #596e77, approximately 5.36:1 contrast on white (previously 3.79:1, 4.14:1 and 3.87:1 respectively). Focus outlines on light backgrounds use a darker teal, while hero controls retain a light outline. CIN icon buttons have a minimum 32×32px target on desktop and 44×44px on mobile/coarse-pointer layouts. Existing colours, spacing, responsive breakpoints and functionality are otherwise preserved.

Final verification: all 120 existing tests passed and `npm run build` completed successfully. Search implementation, original CSV, generated JSON, duplicate index, all existing test files and dependency lockfile are byte-for-byte unchanged from V4. This is a targeted accessibility update, not a WCAG certification. The supplied data describes fictional companies; it is not a live registry. Verify the deployed page without signing in and on a physical phone before submission.

### Submission handoff
- This public repository includes the source, original CSV, tests and README. The ChatGPT-specific hosting manifest is optional for other hosts; use `npm run build` and the `dist` directory for Vite.
- Include the actual unedited AI chat exports in `ai-chats/` and share links as specified in the assessment. These exports must be made from the original conversation, not synthesized by AI.
- Record your own 5–10 minute walkthrough of the project and decisions, following the assessment instructions.
