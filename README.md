# ✦ Actave's Fiction Advise `v1.5.1` ── .✦

Backstage dramaturgy, epistemic firewall, and scene-paced Chekhov's mechanisms for **SillyTavern** — styled after the `Character Psyche` aesthetic.

* **Default Language:** English (`EN`), with instant toggle to Russian (`RU`) in the window header or Extensions drawer.
* **Interactive `?` Help Popovers:** Hover or click `?` next to any feature, mode, or setting for concrete, factual explanations of what happens under the hood.
* **Decluttered Floating Window + Extensions Control Center:** The floating window houses only your 4 live story tabs (`Plot Arcs`, `Cast & Knowledge`, `Scene & Ledger`, `Playwright's Desk`), while **API Connections & Routing**, **Editable Worker System Prompts** (with `↺ Reset to Default`), and **General Settings** live cleanly inside SillyTavern's **Extensions** panel (accessible anytime via **`⚙ API`** in the floating window header).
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
