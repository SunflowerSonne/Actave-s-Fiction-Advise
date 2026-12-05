# ✦ Actave's Fiction Advise ── .✦

Backstage dramaturgy, epistemic firewall, and scene-paced Chekhov's mechanisms for **SillyTavern** — styled after the `Character Psyche` aesthetic.

* **Default Language:** English (`EN`), with instant toggle to Russian (`RU`) in the window header or settings.
* **Flat GitHub-Ready Layout:** `manifest.json`, `index.js`, and `style.css` sit directly at repository root (zero subfolders).

---

## Installation / Установка (GitHub → SillyTavern)

1. Upload **`manifest.json`**, **`index.js`**, and **`style.css`** to the root of a **Public** GitHub repository.
2. In SillyTavern, open **Extensions → Install extension**, paste your repository URL, and click **Install** (or **Update** if already installed, followed by `Ctrl + F5`).
3. Once enabled, the draggable floating window **`✦ Actave's Fiction Advise ── .✦`** opens automatically (click `✕` or press `Esc` to collapse it into the corner bookmark **`✦ Actave's Advise ── .✦`**).

---

## Prompt & `{{outlet}}` Integration

Actave's Fiction Advise supports **all** SillyTavern prompt-building workflows automatically without duplicate injection:

1. **Direct Macro in Prompt Manager:** Place `{{actave_advise}}` anywhere in your Chat Completion preset (pre-configured in `Sunflower's Jumble_1.7_FictionAdvise.json`).
2. **Native `{{outlet}}` in Prompt Manager:** Place `{{outlet::ActaveAdvise}}` (or customize the Outlet Key in **API & Settings**) anywhere in Prompt Manager — works even without creating a World Info entry, and seamlessly coexists with World Info entries targeting the same outlet or preset outlets like `{{outlet::Genre}}` / `{{outlet::Tone}}`.
3. **Inside a World Info `Outlet` Entry:** Place `{{actave_advise}}` inside any Lorebook entry set to `Position: Outlet` (e.g. `Outlet Name: Trackers`) and reference `{{outlet::Trackers}}` in your preset — automatic consumption detection clears fallback depth injection so the block is never duplicated.
4. **Zero-Config Fallback (`Auto` mode):** With any standard preset that lacks the macro or outlet, the block injects automatically at In-Chat Depth (default Depth `2`, System role).
