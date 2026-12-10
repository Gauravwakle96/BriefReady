# BriefReady

BriefReady turns one client message into an editable project brief. A freelancer can see which words support the estimate, ask up to three prioritised questions and review a client reply before changing the scope. The app runs in the browser with no account or service fees.

[Website](https://gauravwakle96.github.io/BriefReady/) · [Captioned walkthrough](https://gauravwakle96.github.io/BriefReady/demo/) · [Source repository](https://github.com/Gauravwakle96/BriefReady) · [Technical and judging evidence](docs/RELEASE.md)

## Run locally

Use Node.js 24 and npm. Run the commands from the project folder. No environment file, database or API key is required.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. To serve the actual release files, use:

```sh
npm run build
npm run preview
```

## Try a real review

1. Open **New brief**, paste a message and choose **Analyse request**. The labelled pottery example also works with the same analyser.
2. In **Review**, inspect a finding. The source panel highlights its exact occurrence. **Correct finding** changes its reviewed wording, category, status or phase. Reviewer wording is labelled. Use search or the status and scope filters to work through longer requests.
3. Open **Project output** to edit individual lines and section notes. Launch checklist items support adding, editing, completing, removing and restoring. Removing an item from the checklist keeps its underlying requirement available for review. Copy the brief, checklist and questions separately. The copied brief includes numbered original-request and reply quotes.
4. **Scope intelligence** groups exclusions, conditional and future work, conflicts, ownership and open decisions. Each group opens the corresponding evidence.
5. Under **Client questions**, you can edit the wording before copying. The ranking and reply link stay attached to the underlying decision. Select **Record client reply** and preview the existing wording, proposed wording, quote and remaining gaps. Apply changes the shared review. Undo is available in the update banner or **History**. A later edit to an affected decision takes precedence.
6. The **Dashboard** reopens this tab’s current review. **Settings** includes reduced motion and a session reset. Copy your output before closing or refreshing.

## Judge walkthrough · 90 seconds

| Time | Try this | What to inspect |
| --- | --- | --- |
| 0–25 s | Load the pottery example. Open the checklist and inspect Online payments. | The one-page site, schedule and reservation are launch work. The payment exclusion has an exact source quote. Photos have an owner. |
| 25–55 s | Open the first question. Paste “Use our existing booking link.” and preview it. | The question explains the implementation trade-off. The preview changes the reservation line and leaves the booking URL open. |
| 55–75 s | Apply, look in the brief and checklist, then Undo. | The outputs change together. Undo restores the reservation method question. The exclusion survives. |
| 75–90 s | Reapply, copy the current brief, then try an unfamiliar request in New brief. | The judge can inspect, correct and copy their own example. |

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run evaluate
npm audit
npm run build
npm run test:e2e
```

Playwright defaults to installed Google Chrome. The release workflow uses the preinstalled Chrome on the Ubuntu 24.04 runner. For a machine with Playwright-managed Chromium, run `npx playwright install chromium` and set `BRIEFREADY_BROWSER=chromium`. On PowerShell set it using `$env:BRIEFREADY_BROWSER='chromium'`. Browser tests serve the production build at port 4178. An optional `BRIEFREADY_BASE_URL` ending in a slash points tests at an existing deployment. Screenshots and scan reports are written under `docs/evidence/`.

## Implementation

- `src/domain/analyse.ts`, `catalog.ts`, `text.ts`, `model.ts` implement rule-based English website scoping, phase/condition handling and source spans. Analysis of user input runs in a Web Worker.
- `src/domain/review.ts`, `replies.ts`, `questions.ts`, `output.ts` hold reviewed decisions, reply transactions, question ranking and projections for display and copy.
- `src/App.tsx` owns one in-memory review and static hash navigation. `src/ui/` contains intake, the live example, evidence, editing and reply views. CSS handles responsive layout, state changes and reduced motion.
- `tests/` contains analysis/state regression cases, the separate 20-request evaluation and production-browser workflows. `.github/workflows/pages.yml` builds and verifies a revision before publishing its static assets with GitHub Pages.

The host receives normal requests for static files and may keep access logs. The app sends no pasted project text, edits or replies. Everything is kept in tab memory, including history. Clipboard access is explicit and has a selectable-text fallback. Source content and URLs are rendered as plain text.

[Architecture, limitations, release checks and disclosures](docs/RELEASE.md) · [Evaluation, actual results and previous failures](docs/evidence/) · [Freelancer pilot protocol](docs/PILOT.md) · [Build checklist](CHECKLIST.md)
