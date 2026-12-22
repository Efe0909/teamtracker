# Demo coverage audit

Baseline: [PR #63](https://github.com/Efe0909/teamtracker/pull/63).
Updated against main `b1d0a5f` (2026-10-13). Product files are unchanged.

| Merged work | Demo coverage |
|---|---|
| [#62](https://github.com/Efe0909/teamtracker/pull/62): Markdown and quality bypass | Markdown textbox selectors in creation/closure flows; chapter 24 demonstrates inline editing, source syntax, toolbar and rendered result; captions explain `bypass_text_quality` |
| [#65](https://github.com/Efe0909/teamtracker/pull/65): Birim → Konu | Topic selectors and team links use Konu; the fixed root name Birimler and seeded role name Birim Editörü remain |
| [#66](https://github.com/Efe0909/teamtracker/pull/66), [#67](https://github.com/Efe0909/teamtracker/pull/67): Markdown rendering | Current app rendering appears in regenerated screenshots; no separate action is needed |
| [#68](https://github.com/Efe0909/teamtracker/pull/68): inline descriptions, names and saved admin drafts | Chapters 21 and 24; role assignment and name change are saved before bulk selection |
| [#69](https://github.com/Efe0909/teamtracker/pull/69), [#72](https://github.com/Efe0909/teamtracker/pull/72): purchases | Chapter 13 covers board, detail, quantity, budget, offers, delivery, sponsor request and list; seed grants budget permission |
| [#70](https://github.com/Efe0909/teamtracker/pull/70): desktop notifications | Chapter 25; sidebar, list and settings |
| [#71](https://github.com/Efe0909/teamtracker/pull/71): realtime and stale writes | Chapter 26 opens two authenticated contexts, changes a description, verifies the conflict and current text, then discards the stale draft |
| [#74](https://github.com/Efe0909/teamtracker/pull/74): event management, outcomes, export, AI, administration | Outcome reference seed; OTF checkbox selection; nested reference lists; Excel download; actual suggestion accept/reject endpoints; chapter 27 covers overview, analysis, calls, profiles, limits, task test, prompts, cleaning and retention |
| main commits `187ddef`, `da1c738`, `6f57936`, `91379fc` after #74 | Current API's narrowed material brief and redaction are used by real suggestion requests; advanced profile settings appear in chapter 27; accept/reject flows persist suggestion decisions and material origin |

The local OpenRouter stub makes walkthroughs reproducible. Its outputs and costs are fictional.
The demo does not measure real model quality, send real mail, or subscribe to real push notifications.

## Verification (2026-10-13)

- Replayed the complete API seed against local PostgreSQL and the local OpenRouter stub.
- Ran every chapter. Replaced the calendar and outcome-management captures with passing focused runs after selector fixes. Recaptured the LLM chapter with its advanced settings expanded.
- Final manifest: 28 nonempty chapters, 313 steps, no outstanding capture failures.
- Built the 351-page PDF and Markdown guide in ignored `demo/out/guide/`.
- Checked all text panels for overflow and visually inspected rendered PDF pages for purchases, outcomes, Markdown, notifications, mobile, live conflicts and advanced LLM controls.
- `bash -n`, Python AST parsing, `node --check` and `git diff --check` pass. Only `demo/` source files changed.
