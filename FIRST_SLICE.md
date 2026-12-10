# Reqwise · first implementation slice

The first release path takes one English-language website request from paste to an evidence-backed, editable brief and checklist. A judge should be able to complete it with a request they write on the spot.

## Checkout and event

No Reqwise source checkout was found in the local project folders or the team's GitHub account. The Round 1 PDF and execution plan are available in `C:\Coding`. Plan for a new checkout here unless the team supplies an existing one.

The notice shared by the team gives Round 1 as 8 December 2026 at 10:00 to 9 December at 18:00 IST. The public listing for the named CodeFrontier event puts Round 2 on 8–11 November. The separate CodeEncoders and TryHackingMe listings match the December Round 1 dates and show Round 2 on 10–13 December. The team’s Round 2 notice is needed to establish which schedule applies. The three commitments in the Round 1 plan are proposed until the exact Round 2 submission is available.

## Slice to build first

1. Paste one request or load the pottery example. Show an inline message for blank input and keep focus near the input. The original text stays exactly as pasted.
2. Analyse the request in the browser. List Confirmed, Unclear and Missing decisions. Let the reviewer click through to source wording and surface any wording the rules did not classify.
3. Let the reviewer correct a finding, edit the brief and edit or tick the checklist. Include only supported, confirmed launch work in the generated checklist. Show exclusions under constraints and unresolved fields as “To be confirmed”.
4. Show up to three client questions with reasons for their order. Copy the current brief, checklist or questions separately. If copying fails, display the same text in a labelled, selectable field.

The first browser test should exercise paste, evidence selection, edit and copy across one flow. Then build the client reply preview, Apply and Undo using the same state. Record Round 2 receipt wording when available and track the corresponding Round 3 delivery against it.

## Shared decision contract

| Record | Required fields and behaviour |
| --- | --- |
| Source | Stable ID, source type `request` or `reply`, and untouched text. |
| Citation | Source ID and half-open start and end offsets in UTF-16 code units, matching JavaScript string indexing. Keep the occurrence supplied by parsing. Validate that the selected range is in bounds. |
| Decision | Stable ID, topic, status `confirmed`, `unclear` or `missing`, kind, phase, reviewed value and citation references. Kind distinguishes work, exclusion, responsibility, timing and an open choice. The reservation outcome and the reservation method use different IDs. |
| Question | Decision ID, client-facing text, reason and priority group. Group by scope or effort, then schedule, then ownership, then preference. One question per open decision. |
| Author edit | Field or checklist item ID and its reviewed text. Mark the wording as edited. Preserve source-backed wording in the decision so a reviewer can trace the difference. Keep completion state keyed to checklist item ID. |
| Reply preview | Question and decision IDs, source and quote, previous and proposed decision, impacted checklist or brief fields, remaining gaps and the revision used to calculate the preview. |

Keep raw source, reviewed decisions and explicit edits in one page-session state. Derive the on-screen brief, checklist, questions and copied text from this state. A missing decision has no citation. For confirmed or unclear findings, show the relevant source span. If a reviewer adds unsupported wording, label it as author-provided and keep it out of the automatic launch checklist.

Check negation, conditions and phase before producing checklist entries. Contradictory statements on the same topic and phase remain Unclear with both quotes. If coverage is partial, show the unmatched text for review. Applying a reply updates only its targeted decision and dependent outputs. A stale preview must be recalculated. A second Apply for the same revision is a no-op. Undo restores the prior decision and reopens its question while preserving unrelated edits.

## Desktop and mobile layout

Use Instrument Serif for headings and Instrument Sans for controls and body text. Use warm canvas `#F7F4EC`, paper `#FFFDF7`, ink `#142F2C` and primary teal `#0F5348`. Take typography, whitespace and pacing cues from Casa di Solare. Use labelled statuses, visible focus and text wrapping for long requests.

```text
Desktop review                               Mobile review
Reqwise                          New request  Reqwise · New request
┌─────────────────┬────────────────────────┐  Findings · Original request
│ Original request │ Findings | Brief      │  Selected finding and source quote
│ Quoted line      │ Checklist | Questions  │  Brief and checklist editing
│ highlighted      │ Editable text and Copy │  Questions, reply and Copy
└─────────────────┴────────────────────────┘
```

The intake screen starts with the textarea, Analyse request and Load pottery example. Explain next to the input that the text stays in the tab and clears on reload. On desktop, selecting a finding scrolls its source into view while keeping focus on the finding. On mobile, surface the quote at the finding and provide a way back to the full request. Place reply controls under their question. Use a short highlight on the cited words and changed row. Respect reduced motion and announce copy and Apply results to assistive technology.

| State | Feedback and next action |
| --- | --- |
| Empty | Keep the intake visible and ask for a request. |
| Analysis pending | Keep the input visible and show the Analyse action as busy if processing extends beyond one frame. |
| Partial coverage | Show useful findings and expose unclassified wording for correction. |
| Analysis error | Preserve the input and let the reviewer retry or edit it. |
| Success | Focus the review heading after analysis and show the original wording beside the results. |
| Clipboard blocked | Present the exact current output as selectable text with OS copy instructions. |

## Acceptance cases

| Input or action | Expected observation |
| --- | --- |
| Submit a whitespace-only request. | Inline prompt appears. No findings are created and focus returns to the input. |
| Analyse the pottery request. | One page, display schedule and a way to reserve are launch work. Client supplies photos. Payments are excluded at launch. The reservation method, launch date and schedule ownership are open. |
| Select the launch payment exclusion. | The highlight includes “No online payments at launch.” The exact text stays available. |
| Replace that sentence with “Take online payments at launch.” | A payment task enters launch, with the page and schedule tasks preserved. |
| Include both launch payment statements. | The conflict shows both quotes as Unclear. Launch has no payment task while the conflict is open. |
| Add “Add payments in phase two” after the launch exclusion. | The brief retains both the launch exclusion and phase-two work. No launch payment task appears. |
| Paste “Add payments only if the sponsor approves.” | The condition remains open. A payment task appears only after that condition is resolved and reviewed. |
| Use “No contact form at launch. Add a contact form in phase two.” | Clicking each finding highlights its own occurrence of “contact form” and the corresponding phase wording. |
| Mix an unknown clause with a clear one-page site request. | Supported work is visible. The unmatched clause remains available for review and creates no automatic work. |
| Mix an open booking decision with a minor colour preference. | Booking comes first because implementation can change the quote. The list has no duplicate questions and at most three entries. |
| Edit the draft, then copy the brief and checklist. | Both use current state. Label edited wording and offer equivalent fallback text when the clipboard is denied. |
| Paste “Use our existing booking link.” under the reservation question. | Preview shows the changed checklist line and cites the reply. Applying resolves the method and leaves the URL open. Double Apply leaves one change. Undo restores the earlier booking wording and question. |
| Paste “We might use a booking link.” or apply a reply to an author-edited line. | A vague answer leaves the question open. An edited line shows both versions before it changes. |
| Complete the flow at 390, 768 and 1440 CSS pixels and by keyboard. | The layout fits, focus remains visible, copy feedback is announced and reduced motion works. |
| Reload after editing and inspect network requests during review. | Request, edits and replies clear. Client text is absent from URLs, browser storage and outgoing requests. |

## Build and evidence

Use the agreed React, TypeScript and Vite stack. Keep analysis rules, review state and output generation independent of React components. Use Vitest for rule and state cases and Playwright for the browser workflow. Set the Vite base for the verified GitHub Pages repository path and serve the public demo over HTTPS. Use CSS transitions for the two motion interactions.

- **Gaurav Wakle** owns the contract, reviewed state, release and judge flow.
- **Savinay Pathak** owns parsing, evidence, scope logic, question order and analysis tests.
- **Rudransh Jaiswal** owns the responsive workspace, source navigation, editing and copying.
- **Pranad Bhale** owns labelled cases, browser checks and real-user feedback.

After coding begins, record the exact revision, what ran, actual failures and the public verification result. Keep the 20 held-out requests separate from development fixtures. Expand the development evaluation to at least 50 cases across scope handling, replies and client-facing flows.

## Sources

- [Official problem statement and rubric](https://docs.google.com/document/d/1eaj1BcBkqxv03VBtTcBCkiPiOsy82leh/edit)
- [CodeFrontier](https://wecodecoders.in/events/codefrontier) · [CodeEncoders](https://lufolio.in/e/codeencoders-india-2026) · [TryHackingMe](https://wecodecoders.in/events/tryhackingme)
- [Casa di Solare](https://casadisolare.com/) · [Vite on GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages)
