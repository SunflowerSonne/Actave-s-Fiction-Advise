# ✦ Actave's Fiction Advise `v1.7.0` ── .✦

Backstage dramaturgy, epistemic firewall, concrete chronology, and scene-paced Chekhov's mechanisms for **SillyTavern** — styled after the `Character Psyche` aesthetic.

* **Default Language:** English (`EN`), with instant toggle to crisp, grounded Russian (`RU`) in the window header or Extensions drawer.
* **Live Token Counters & Token Economy (`v1.7.0`):**
  * Live **Outlet Token Counter** (`⚡ N tok`) in the window header (and collapsed bookmark) powered by SillyTavern's native `getTokenCountAsync` + zero-latency multilingual BPE fallback.
  * **Per-Field Token Counters** right beneath every `textarea` and text `input` across Scene state, Playwright's Desk, modals, and Worker System Prompts, plus **Per-Section Outlet Badges** (`⚡ N tok in outlet` vs `0 tok in chat · backstage only`).
  * **Lean / Compact Outlet Mode** (enabled by default, cuts outgoing `<actave_fiction_advise>` tokens by ~40%), configurable **Max Outlet Token Cap** (default `650 tok`, prevents prompt bloat in long chats), per-section toggles, and **Auto-Sync Cadence** (`every 1 / 2 / 3 / 5 replies`).
* **Incremental Delta Sync & Targeted Scope (`v1.6.0+`):** `Sync Scene` preserves unchanged fields verbatim, merges NPC `Knows` / `Blind Spots` additively, never auto-triggers arc regeneration on manual sync, and provides targeted buttons (`↻ sync cast only` / `↻ sync time & scene`), field pin locks (`🔒`), and 12-step **`↶` Undo** alongside automatic `mesId:swipeId` snapshot rollback on swipes/regenerations.
* **Concrete Chronology & MemoryBooks Integration (`v1.6.0`):** Tracks exact calendar dates, weekdays, 24h clock time, and specific locations (`[TIMELINE ANCHOR]`), parses inline `﹝ Date · Time · Location ﹞` headers directly from AI replies at zero token cost, and exports spoiler-free scene digests (`📋 MemoryBook digest`). Companion preset **`Sunflower's Jumble_1.8_FictionAdvise.json`** includes a toggleable **`› Timeline Stamp (MemoryBooks)`** header so SillyTavern's **MemoryBooks** extension captures exact dates and locations automatically.
* **Interactive `?` Help Popovers & Resizable Window:** Hover or click `?` next to any feature for concrete explanations; drag the bottom-right corner handle to resize the window freely.
* **Decluttered Floating Window + Extensions Control Center:** The floating window houses your 4 live story tabs (`Plot Arcs`, `Cast & Knowledge`, `Scene & Ledger`, `Playwright's Desk`), while **API Connections & Routing**, **Editable Worker System Prompts** (with `↺ Reset to Default`), and **General Settings** live inside SillyTavern's **Extensions** panel (accessible anytime via **`⚙ API`**).
* **Flat GitHub-Ready Layout:** `manifest.json`, `index.js`, and `style.css` sit directly at repository root (zero subfolders).

---

## Installation / Установка (GitHub → SillyTavern)

1. Upload **`manifest.json`**, **`index.js`**, and **`style.css`** to the root of a **Public** GitHub repository.
2. In SillyTavern, open **Extensions → Install extension**, paste your repository URL, and click **Install** (or **Update** if already installed, followed by `Ctrl + F5`).
3. Once enabled, the draggable floating window **`✦ Actave's Fiction Advise ── .✦`** opens automatically (click `✕` or press `Esc` to collapse it into the corner bookmark **`✦ Actave's Advise ── .✦`**).
4. To configure separate API models or customize generation prompts, open **Extensions → ✦ Actave's Fiction Advise** (or click **`⚙ API`** in the floating window header).

---

## How Background Generation Works

1. **Outgoing Prompt Block (`<actave_fiction_advise>`):** Before each normal character reply, the extension injects the current Scene State, Epistemic Firewall (`Knows` / `Blind To` / `False Belief`), and ONE spoiler-safe Stage Direction into the prompt. Unripened `Secret Payoffs` are strictly withheld from the prose LLM until an arc reaches `Ready`.
2. **Worker #1 — Scene Sync (`Pulse`):** Runs after character replies (or manually via `Scene Sync`). Audits the last few messages to detect whether the scene is `Continuous` or shifted (`Scene Shift`, `Timeskip`, `Climax`), updates NPC blind spots/knowledge, and verifies whether a setup clue naturally appeared (`✦`, max 1 setup confirmed per scene).
3. **Worker #2 — Stage Director (`Dramaturgy`):** Runs **only** on scene transitions, climax/stagnation, or arc phase shifts (or manually via `Dramaturgy`). Calibrates pacing (`Drift` / `Arc` / `Aftermath`), updates up to 2 off-stage NPC movements, and writes the next spoiler-free stage cue.
4. **Worker #3 — Playwright's Desk (`Workshop`):** Runs strictly on demand when you click `Draft Plot Arc`, `Draft & Surprise Me`, `3 Pitches`, or `+ Hidden AI Arc`.

All 4 worker system prompts (`pulse`, `director`, `decompose`, `brainstorm`) can be freely edited and reset to default inside **Extensions → ✦ Actave's Fiction Advise → Worker System Prompts**.

---

## Prompt & `{{outlet}}` Integration

Actave's Fiction Advise supports **all** SillyTavern prompt-building workflows automatically without duplicate injection:

1. **Direct Macro in Prompt Manager:** Place `{{actave_advise}}` anywhere in your Chat Completion preset (pre-configured in `Sunflower's Jumble_1.7_FictionAdvise.json`).
2. **Native `{{outlet}}` in Prompt Manager:** Place `{{outlet::ActaveAdvise}}` (or customize the Outlet Key in **Extensions → General & Prompt Injection**) anywhere in Prompt Manager — works even without creating a World Info entry, and seamlessly coexists with World Info entries targeting the same outlet.
3. **Inside a World Info `Outlet` Entry:** Place `{{actave_advise}}` inside any Lorebook entry set to `Position: Outlet` and reference `{{outlet::...}}` in your preset — automatic consumption detection clears fallback depth injection so the block is never duplicated.
4. **Zero-Config Fallback (`Auto` mode):** With any standard preset that lacks the macro or outlet, the block injects automatically at In-Chat Depth (default Depth `2`, System role).
