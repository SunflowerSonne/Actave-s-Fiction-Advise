# ✦ Actave's Fiction Advise `v1.16.6` ── .✦

Backstage dramaturgy, epistemic firewall, concrete chronology, and scene-paced Chekhov's mechanisms for **SillyTavern** — styled after the `Character Psyche` aesthetic.

* **Default Language:** English (`EN`), with instant toggle to crisp, grounded Russian (`RU`) in the window header or Extensions drawer.
* **The Lore Check Lives in Settings, and It Answers on the First Click (`v1.16.6`):** the 📚 trace left the Context Monitor and became a small, collapsed block inside `Extensions → Lorebooks & World Info` — right above the dossier section, where the books themselves are chosen.
  * **Two races made the check lie about the lore, and both are fixed.** *First:* a chat that is still settling changes its signature mid-scan, and the scan then returned the previous (empty) snapshot — so one click landed on «not scanned» and the button looked dead; it now re-runs for the chat that is open *now*, bounded to three attempts. *Second, and worse:* the chat-switch handler wiped the digest unconditionally, and SillyTavern fires a late `CHAT_CHANGED` while a chat is still loading — so a digest that had just been scanned was erased and repainted as empty. The wipe now only drops a digest that belongs to a **different** chat.
  * **A scan says what it found**, in a toast (`Read 4 entries · 2 in the digest · ~525 tok`) and in the block's own header (`entries: 2 · 14:54 · manual scan`), and the block opens itself so the answer is where the eye already is.
  * **The block is plain rows, not cards:** source of the book selection, books actually read, entry mode, `read → candidates → used · tokens/budget`, then each entry with its matched keys and a snippet, with «candidates not sent (budget)» and «did not match by keys» collapsed below. «Scan books now» reads the books without calling a model and is labelled as a manual scan, not a worker request.
  * **The monitor keeps only the summary line** and a pointer to the settings block — one 📚 card in two places was noise, and the window is for comparing the ledger with the panel, not for browsing lorebooks.
  * **Live-checked on SillyTavern 1.19.1** (`sillytavern-live-check/06-lore-trace-live.py`): block present in the panel and absent from the monitor; **one** click right after picking a character produced `4 → 3 → 2 · ~525/700 tok` with both entries listed; toast shown; switching chats did not carry the digest over and a fresh scan worked there. The trace itself is *not* SillyTavern's World Info scan for the prose model, and the copy says so in both places.
* **Lorebook Trace in Context Monitor (`v1.16.5`):** a new 📚 card shows which books the extension's **background workers** actually read in this chat and which exact entries made their token-capped digest. It shows the source of the selection (chat pin / global picks / auto), read book names, read → eligible → sent counts, entry titles, IDs, types, matched keys, and short snippets. Expand the sections for entries excluded by activation and for candidates dropped by budget. “Scan books now” reads the latest book contents without calling a model; it is clearly labelled as a manual scan, not a worker request. The preceding worker scan is still shown until you run one manually. This is **not** SillyTavern's World Info scan for the prose model; the monitor explicitly distinguishes them and makes no claim that the prose model received these entries.
  * **Root cause found:** auto-detection used `getContext().powerUserSettings.world_info.globalSelect`, but the live global selection in ST 1.19.1 is exported as `selected_world_info` from `/scripts/world-info.js`. As a result, a globally selected book could be omitted by the workers unless it was explicitly picked or pinned. Auto mode now reads that live binding (with a fallback for contexts that do not expose the module). Character and chat books are still included. Pinning a chat also uses the live selection when no boxes are ticked. The trace is isolated per chat so a previous chat's digest cannot slip into a new chat's worker prompt.
  * **Checked:** `node test-isolation.js` → 45/45. These are unit/regression tests; this release has not yet been re-tested on a running ST instance.
* **The Context Monitor Has Its Own Window (`v1.16.4`):** the 👁 button used to open a sheet inside the panel — and that sheet was part of the panel's repainted template, so it could die under the click that opened it.
  * **Why the button went dead.** The sheet lived in the same HTML the window rebuilds on every save, chat switch and tab click. A repaint destroyed an open dialog while its promise stayed pending, so the next `await` waited forever. Every repaint now detaches and re-attaches the dialog host instead of recreating it — modals no longer vanish, and the button is a plain toggle with nothing to get stuck on.
  * **It is a window now, not a modal.** Draggable, resizable (both remembered), closable with `✕` or `Esc`, and it stays open while you click through the tabs — so the monitor can sit beside `Scene & Ledger` and you can compare what the ledger holds with what the panel shows.
  * **It survives everything the old one did not:** switching chats re-renders it for the chat that is really open, wiping the ledger keeps it open and responsive, closing the main window leaves it alone, and `ctxWindowOpen` is a setting, so a reload brings it back.
  * **Live-checked:** opened/closed three times in a row, then a chat switch, a ledger wipe, closing and reopening the main window, and a page reload — the monitor answered every click, and a dialog opened before a tab repaint was still the same DOM node afterwards (`isConnected: true`).
* **Lorebooks Belong to the Chat That Pinned Them (`v1.16.3`):** pinning was three bugs in one coat — the picker kept showing the previous chat's pins, a new chat looked pre-pinned, and pressing «pin» with nothing ticked quietly froze *every installed book* into that chat.
  * **The picker is repainted on chat switch.** `CHAT_CHANGED` re-rendered the ledger and left the Extensions panel stale, so the boxes and the scope line kept describing the chat you had just left — and any tick was written to the scope of the *new* chat while the screen claimed otherwise.
  * **«pin» no longer pins the whole library.** It seeds from what is ticked on screen, then from the picks in effect (chat → global → the books SillyTavern itself has active), and if all of that is empty it refuses with a toast instead of freezing every book you own.
  * **«Pinned to nothing» is a real state.** The binding is stored as `{ v: 2, books: [...] }`, so an empty list means *this chat reads no lorebooks* rather than silently falling back to the global picks the moment you untick the last box. Legacy plain-array pins are still read, and `unpin from chat` is the only way back to inheriting.
  * **The panel says which list the checkboxes edit** — `the boxes above edit the pin of THIS chat only` / `…the shared global picks` — and the chat line (`this chat: 2 pinned` / `pinned to no books on purpose` / `inherits the global picks`) updates on the spot, not on the next repaint.
  * **Unsaved chats refuse a pin** with a clear message: a chat that has not been written to disk yet has nowhere to keep the binding, so pretending otherwise just lost it on reload.
  * **Books that were renamed or deleted are pruned** from the pin, so a dead name cannot shadow the list or make the digest look empty.
  * **Verified live, not only in tests:** in a real SillyTavern 1.19.1 the pin landed in the chat file as `{"v":2,"books":["Docks Lore"]}`, survived a page reload, did **not** appear in the two other chats, and pressing «pin» with nothing selected produced a warning instead of three pinned books. Screenshots and the exact state dumps are in `sillytavern-live-check/`.
* **One Book, One Language (`v1.16.2`):** `match chat prose` was the right default for a brand-new story and the wrong one for a book already three scenes in — the moment the prose and the ledger disagreed, the ledger could switch language under the author's hands.
  * **The ledger outranks the chat.** Under `match`, the language is decided before the prompt is written: a hard lock (`English` / `Русский`) wins outright; otherwise the ledger's own fields are counted (dates, places, atmosphere, character statuses — at least 4 hits and a 65 % majority), and only a ledger with no majority hands the decision to the chat prose.
  * **The decision is written into the prompt, not delegated.** The worker no longer receives “write in the primary prose language of the recent chat” and figures it out; it receives `must be in English` / `must be in Russian`. The same resolved language drives the date example, the chronology law and the schema samples, so a single call can never mix two languages.
  * **You can see it before you run it.** Under the `stateLanguage` dropdown a line now reads what the next run will actually use and why: `next run: Русский — from the ledger · 82% of fields` / `from the chat` / `locked in settings` / `no signal, English by default`.
  * **It is in the journal.** Every resolution is logged as `lang.resolved` (`pref`, `lang`, `source`, `ledgerVotes`, `ledgerShare`, `revision`), so “why did it answer in English?” has an answer in Extensions → Diagnostics instead of a guess.
* **Live-Tested Against a Real Model (`v1.16.1`):** the fixes above were verified in a running SillyTavern 1.19.1 with real worker calls (Scene Sync and Dramaturgy), not only in unit tests.
  * **The deletion repro, end to end:** delete an arc → run a live Scene Sync (which writes a fresh snapshot) → reload the page. The arc stays deleted, the snapshot stays at the new revision, the tombstone stays in place.
  * **Found while testing, fixed here:** a failed or discarded run used to leave the header whispering “syncing…” forever (the label was repainted only on success), and a run was invisible while it was actually running (the busy state was set but the window was never repainted). Both paths now repaint immediately, and the journal records *why* a result was discarded (`result.discarded` with reason, epochs and chat signatures).
  * **Language default changed to “match chat prose”:** out of the box the ledger came back in English even in a Russian chat, which reads as a bug rather than a setting. Hard locks (`English` / `Русский`) are still one dropdown click away in the extension settings. *(`v1.16.2` refined this: `match` now follows the ledger once it exists, and only a fresh ledger follows the chat.)*
  * **Truncated JSON is now explained:** a generation cut by the worker token limit used to surface as “Expected ',' or '}' after property value”. The error now says the reply looks truncated, how long it was, and that the token limit or a reasoning model is the likely cause.
* **Deleted Means Deleted (`v1.16.0`):** the ledger could resurrect work you had thrown away — delete an arc, keep playing, restart Tavern, and the arc walked back in on its own.
  * **Snapshots can no longer overwrite you:** every state now carries a monotonic `revision`. A snapshot remembers the revision it captured, and on chat load / restart it is only allowed to win when nothing newer exists. Every manual edit (delete an arc, rename it, rewrite a note) bumps the revision, so the live ledger stays authoritative.
  * **Worker results are rebased, not replayed:** the Scene Sync and Dramaturgy workers used to read the ledger, wait for the model, and then write back the object they had captured — losing anything you edited in those 30 seconds. The merge target is now the live state, read again right before the write.
  * **Tombstones:** deleting an arc records its id *and* its title. Neither snapshot restores, nor undo, nor a late worker answer, nor the director's own `newArc` field can re-introduce it — not even under a fresh id. Re-creating an arc with that exact title by hand clears the tombstone on purpose.
* **Action Log You Can Actually Export (`v1.16.0`):** background workers fail politely and invisibly; now there is a timeline to read.
  * **Recorded:** every worker call (role, transport, token limit, prompt length, elapsed ms, error text), every ledger write (revision, message id, arc count, whether a snapshot was taken), every reconcile decision (snapshot restored / live state kept / rollback), every arc deletion, every lorebook resolution and every chat switch.
  * **Not recorded:** message text, prompts, API keys, endpoints. Only lengths and ids.
  * **Extensions → Diagnostics:** `export log (json)` ships the timeline plus settings and the current arc list (attach it to a bug report), `export log (txt)` is the same thing as plain lines, `view last entries` opens it inside the window, `clear log` empties it. The ring buffer holds the last 600 entries and survives a restart.
* **A Header That Stops Moving (`v1.16.0`):** the `✕` now sits alone in the top-right corner instead of riding the toolbar, and toggling the co-author mode or the spoiler shield no longer reflows the window: the control row never wraps (it scrolls sideways instead), the two state pills have a fixed minimum width, and the shield label keeps its width in both states — only the highlight changes.
* **Lorebooks Pinned per Chat (`v1.15.0`):** the picker used to be one global list — pick a book and every chat inherited it.
  * **`📌 pin to this chat`** writes the current picks into the chat metadata (`afa_lore_books`), so the binding travels with that chat file, survives branching and export, and leaves the global picks untouched. Chat A can read a MemoryBook while chat B reads the world book.
  * **Resolution order is now explicit:** chat picks → global picks → auto-detection. `unpin from chat` drops straight back to the global selection or auto.
  * **The picker always edits the active scope** and the line under it says which scope that is (`this chat: 2 pinned` / `inherits the global picks` / `auto`). The Context Monitor shows the source the last run actually used.
* **Cast Dossier: Who Is Who (`v1.14.0`):** background workers used to know the ledger and almost nothing about the people in it.
  * **Character card in the loop:** description, personality and scenario of the active character are now sent to the Stage Director, both Playwright's Desk workers, the Scene Drafting Table and (in shortened form) the Scene Sync worker. Each part can be switched off if the card is bloated.
  * **User persona included:** the persona description from SillyTavern travels with it, so the workers know who the protagonist is — not just the name.
  * **Your own notes about `{{char}}` and `{{user}}`:** two fields, sent verbatim above the card text, with the macros resolved to the real names. This is where hard limits, speech habits and everything the card forgot belongs.
  * **Two separate budgets, both in TOKENS:** the character side (`400` tokens by default) and the user side (`240`) are capped independently with the same estimator the outlet uses, so a bloated character card can never squeeze the persona out of the prompt. The settings panel and the Context Monitor show both counters live (`character: 113 / 400 tok · user: 56 / 240 tok`). Older character-based limits from `v1.14.0`/`v1.14.1` are migrated to tokens instead of being dropped.
  * **Worker-only:** the dossier never enters the chat prompt and costs nothing in the outlet — the prose model already has your card via SillyTavern itself.
* **Multi-Book Picker You Can Actually Clear (`v1.13.2`):** the old `Ctrl`-click list is gone — every installed lorebook is now a checkbox row.
  * **Tick as many books as you like**, or none at all: the counter beside them shows `2 of 9 picked`, and `clear selection` drops you straight back to auto (global selection + chat book + the character book) while `select all` reads the whole library.
  * **Live, no flicker:** toggling updates the list in place — the panel is not rebuilt, so scroll position and focus stay put.
  * **Order is stable:** picks are stored in the same order SillyTavern lists the books, and a book renamed or removed in ST silently drops out of the pick list.
* **Lorebook Entries Read by Their Own Rules (`v1.13.0`):** the bridge no longer treats a World Info book as a flat bag of text — it reads the activation the entry declares in the book itself.
  * **Constant / keyword / vectorized:** constant entries are canon for every scene and lead the digest; keyword entries fire on their primary key and obey the entry's own selective logic (`AND ANY` / `AND ALL` / `NOT ANY` / `NOT ALL`) on the secondary keys; vector-only entries are matched by their keys and tagged `[vec]`, because embeddings belong to the Vectored World Info extension and cannot be run from a background request.
  * **Per-entry flags honoured:** case sensitivity, whole-word matching and `/regex/` keys. Probability, sticky and cooldown are deliberately ignored — the digest must be stable canon, not a slot machine.
  * **Three modes:** *Relevance* (rank the whole book against the live scene), *Strict — only what SillyTavern itself would trigger* (closest to what the prose model receives), *Whole book* (ignore activation, for small curated books). A checkbox decides whether vector-only entries are worth a slot.
  * **Visible accounting:** every digest line carries its type (`[const]` / `[key]` / `[vec]`) and the Context Monitor plus the settings panel break the last run down by kind.
* **The Author Brief Is Binding (`v1.13.0`):** `3 pitches` used to drift — one proposal followed your idea, the other two invented their own.
  * **The brief is now a hard block** (`[AUTHOR BRIEF — BINDING FOR ALL PROPOSALS]`) with a numbered checklist, and the system prompt gets an explicit obedience rule: the proposals may differ only in the dramatic mechanism, never in the assignment.
  * **Your setup count is enforced, not suggested:** the number in the desk field goes into the schema and is written back over whatever the model returned.
  * **Every proposal carries a `brief check` line** naming requirement by requirement how it obeys you — visible on the proposal card.
  * **One automatic repair pass:** if the set still breaks the brief (wrong count, missing justification), the draft and the exact list of violations go back once, and only the corrected set is shown. Nothing is written to the ledger until you accept.
* **Hidden Messages Reach the Workers (`v1.13.0`):** in SillyTavern a hidden message is a system message — narrator lines, comments, authorial notes. They are now passed to every background worker as `[hidden:narrator]` / `[hidden:comment]` lines inside the recent tail, without eating into the prose budget. Help, welcome, slash-command, formatting and hotkey messages are always skipped.
* **Scene Drafting Table (`v1.13.1`):** the Playwright's Desk got a sibling at the very top of the *Scene & Chronicle* tab — plus a `✦ scene table` button in the scene card header that opens it as a dialog.
  * **Write your own impression of the scene** — the place, the weather, what you want on stage — and press `draft scene` (or `3 variants`) instead of hand-filling a card.
  * **Out comes a filled scene card** with location, date/time, atmosphere, genre focus, notes and an optional stage cue, plus one dry line on why it answers your brief.
  * **Nothing is written until you apply:** `apply to ledger` fills the unlocked fields, `apply + stage cue` also replaces the quiet instruction the prose model gets next turn. 🔒 locks are never overwritten.
* **Lorebook Bridge for Background Workers (`v1.12.0`):** World Info used to reach only the prose model, so worker-written dossiers, MemoryBook summaries and world lore drifted apart from each other.
  * **Every background run now reads the books bound to the chat** — the global World Info selection, the chat book and the character's own lorebook — and attaches a relevance-ranked digest of their live entries (world lore, NPC dossiers, MemoryBook summaries). Works with all three binding styles at once.
  * **Cheap and on-topic by design:** entries are ranked by key/title hits against the current location, atmosphere, date, cast and open questions, then by `constant`/order; each entry is trimmed to 900 characters and the whole digest is capped by a **token budget** (700 by default, `0` = digest off) so a big MemoryBook never floods a worker request.
  * **The digest carries a canon rule:** the header tells the worker to treat the lore as established background — never contradict it, never reveal a fact that has not surfaced on stage. Workers therefore stop inventing facts that the lorebook already answers differently.
  * **Manual override or auto:** the new *Extensions → Lorebooks & World Info* section has an on/off switch, a multi-select of every installed book (empty = auto-detect) and the budget field. The **Context Monitor** shows which books, how many entries and how many tokens the last run actually used.
  * **Degrades silently:** no books, empty books or lore switched off simply produce no lore block — the worker prompt stays byte-identical to `v1.11.0`, and the main chat prompt is never touched.
* **Display-First Scene Tab & Cleaner Fields (`v1.11.0`):**
  * **Scene & Chronicle now reads like Cast & Knowledge:** values are shown as text and nothing is editable until you press a button. `✎ edit scene` opens a single dialog for scene number / location / atmosphere / genre focus / extra note; each cast member, off-stage move, fact and open question has its own `edit` button; chronology keeps its structured editor plus the quick `−1ч / +1ч / +15мин / +1день` buttons.
  * **Locks stay one click away:** 🔒 on date/time and location is still in the row; a locked field is disabled in the editor with an explicit note instead of silently discarding your typing.
  * **Text is never clipped any more:** cards inside the scrollable window body can no longer be squeezed by flex, every textarea auto-grows to fit its whole value (with a visible corner grip for manual resizing), and modal textareas scroll instead of cutting off the last line.
  * **Dead switch removed:** the `Sync narrative_shape variable` toggle is gone together with the preset block it was written for.
* **Ledger Language Lock (`v1.10.1`):** the *Ledger / State Language* setting now **overrides the language of the chat** in every worker call.
  * The rule ships twice per request — in the worker's system prompt and as a **`FINAL LANGUAGE LOCK`** at the very end of the user message, where models weight it most.
  * The administration is explicit: *"the chat excerpt may be in another language — that is the story, not the output language; do not copy its language"*, and every field to which it applies is named (scene, cast, knowledge, intel, clues, instructions).
  * **No more hidden Russian:** the chronology example in the worker schema used to be Russian-only (`14 ноября 1894, среда · 21:45`), quietly pulling the model toward Russian even with English selected. It is now generated in the selected language (English / Русский / Match chat).
  * **Stale entries are migrated:** if a ledger value is written in another language, the next sync restates that field in the selected language instead of preserving it.
  * **Inline stamps are localised at 0 tokens:** the `﹝ Date · Time · Location ﹞` header always arrives in the language of the prose, so it is now translated deterministically before it enters the ledger (months, weekdays, day parts, `Day N` ↔ `День N`) — a Russian story keeps an English chronology, and vice versa. Place names stay verbatim on purpose: they are in-world proper nouns.
* **Strict Chat & Regeneration Isolation (`v1.8.0`):**
  * Every ledger container is stamped with its owning character + chat file. Switching character/chat purges any foreign snapshot, clears the outlet buffer and depth injection **before** the new chat loads.
  * Background workers capture a chat/swipe **epoch token**; anything that returns after you switch chat, regenerate, swipe, edit or delete a reply is **aborted and discarded** — never written into the wrong chat (this fixes "old character's data appears in the new chat").
  * Reply fingerprints (`mesId:swipeId` + text hash) roll the ledger back to the state **before** the reply whenever the prose changes, so a new swipe can never inherit the previous one.
* **Auto · Manual · Off Generation Control (`v1.8.0`):** A one-click mode pill in the window header (also a select in **Extensions → General**):
  * **⚙ Auto** — workers run by themselves (classic behaviour, honours Auto-Sync Cadence).
  * **✎ Manual** — nothing is generated silently; after a reply the header shows **`✦ Sync available`** and you decide when to spend tokens. Inline `﹝ Date · Time · Location ﹞` stamps are still captured for 0 tokens.
  * **⏸ Off** — no background calls at all; only your buttons (`Scene Sync`, `Dramaturgy`, `Playwright's Desk`) and `/afa-pulse` run.
* **Fully Editable Scene & Ledger + Standalone Stage Cue (`v1.10.0`):**
  * **Everything in *Scene & Ledger* is now editable:** scene number, calendar date/time, location, atmosphere, genre, extra notes, **present cast** (name / action / condition / note — add & remove), **off-stage moves** (who / doing / how it reaches the stage / heat — masked under Spoiler Shield with a “reveal & edit” fold), and **facts & open questions** (item, meaning, why it matters) — all saved live to the ledger and re-injected into the prompt.
  * **Pretty chronology:** the date/time field shows a parsed `🕰 07:15 · morning` chip, plus quick buttons `−1 ч` / `+1 ч` / `+15 мин` / `+1 день` (midnight carries and bumps `Day N` automatically) and a **structured editor** (*date / clock / part of day / extra*) with a live preview — always writing the exact `Date · HH:MM (part)` format the preset and MemoryBooks expect.
  * **`✦ generate cue` / `✎ edit cue`:** the stage cue (“Задача на сцену”) can now be generated **on its own** — the director returns only `activeBrief`, leaving arc phases, off-stage moves, pacing and NPC knowledge untouched — or written entirely by hand in a dedicated editor. The card labels its source (`✦ from the director` / `✎ written by hand`) with a timestamp.
* **Editable Author Notes & In-Tab Arc Generation (`v1.9.0`):**
  * **Author notes in the outlet block:** your own standing instructions are appended verbatim as an `[AUTHOR NOTES]` section inside `<actave_fiction_advise>` on every reply. Editable in two synced places — the **Outlet Inspector** (`⚡ tok` pill) and **Extensions → General** — with live token accounting and an on/off section toggle.
  * **`✦ advance arcs`** button right inside the *Plot Arcs* tab (plus in its empty state): runs the Stage Director for **arcs only** — advances arc phases, picks the next spoiler-free setup, refreshes the stage cue — without touching NPC knowledge.
  * **Repaint after every sync:** all tabs, counters, stars and the status line refresh after both manual and automatic runs.
* **Context Monitor, Cancel & Run Reports (`v1.8.1`):**
  * **`👁 Context`** button in the window header opens the **Context Monitor**: which character/chat/storage key the ledger is bound to, what is actually stored (scene, chronology, arcs, NPC knowledge, relations, snapshots, undo depth, pending sync), the exact prompt block with its token cost, per-worker transport + streaming, and a list of **leftover ledgers from other chats** with one-click removal.
  * **`⏹ Cancel`** appears in the header whenever a worker runs; a watchdog also releases a stuck busy lock after 2.5 minutes, so a hung request can never block syncing a new chat.
  * **Explicit results:** manual runs end with a toast such as `✓ Sync finished — location: Kitchen · cast 4 (+1)`, failures show the real error, and the status line keeps a `✓ 12:04` / `⚠ 12:04` marker for the last run in that chat.
  * **Two clear buttons:** `🧽 Clear prompt block` (the next reply goes out without Actave context) and `🧹 Wipe this chat's ledger` (double-click to confirm).
* **Streaming Toggle per Worker (`v1.8.0`):** Global switch plus `Follow global / On / Off` override for each of the three workers. Streaming requests are read through a native SSE reader (live progress in the status line) for **Saved API** connections and **Connection Profiles**; the *Active SillyTavern API* path uses `generateRaw()` and ignores the flag.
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

## Generation Control & Streaming

| Mode | What runs by itself | What you control |
| --- | --- | --- |
| `⚙ Auto` | Scene Sync after every N replies, Stage Director on scene transitions | cadence, workers on/off, token caps |
| `✎ Manual` | nothing — only the free chronology stamp | a `✦ Sync available` hint in the header, plus every manual button |
| `⏸ Off` | nothing | manual buttons and slash commands only |

The mode pill sits in the window header next to the Spoiler Shield toggle (click to cycle `Auto → Manual → Off`) and is duplicated as **`Generation Control`** in *Extensions → ✦ Actave's Fiction Advise → General & Prompt Injection*.

**Streaming** is a global switch in the same section, and each worker card in *API Connections & Task Routing* offers `Follow global setting / On / Off`. When enabled, the worker response is consumed as an SSE stream so the status line shows live progress (`streaming… N chars`); the finished text is then parsed exactly like a blocking reply.

### Chat isolation guarantees

1. **Scoped storage per chat (`v1.8.1`).** The ledger lives in a **map keyed by `characterKey::chatId`**, so a chat can only ever read its own bucket — even if SillyTavern copies metadata into a new chat, branches a chat or fires `CHAT_CHANGED` before `chatId` is resolved. Until the chat resolves, writes go to a throwaway in-memory container and are never persisted. Legacy `v1.5–v1.8.0` flat containers are migrated once when they provably belong to the opened chat and dropped otherwise; leftovers are visible and removable in the Context Monitor.
2. **Async results are epoch-checked.** Every worker run captures `{epoch, chatSignature, mesId, swipeId}` before awaiting the model. On return, a stale token (chat switched, reply regenerated, message deleted, or an in-flight request aborted by `GENERATION_STARTED`) means the result is dropped on the floor — `saveStoryState()` refuses the write.
3. **Regeneration is fingerprint-safe.** Snapshots now also store a fingerprint of the reply text, so regenerating in place, editing a message, or swiping rewinds the ledger to the snapshot from *before* that reply and re-syncs from the new prose.

---

## Editing the Outlet Block

The `<actave_fiction_advise>` block is **generated from the ledger**, so its scene / firewall / continuity / stage-cue lines are rewritten by every sync — editing them by hand would be lost on the next run. What is permanently editable:

| Where | What it controls |
| --- | --- |
| **Scene & Ledger tab** | every scene field, present cast, off-stage moves, facts & questions, chronology (chip + quick shifts + structured editor) |
| **Stage Cue card (Scene & Arcs tabs)** | `✦ generate cue` (cue-only director run) or `✎ edit cue` (hand-written, marked as such) |
| **Plot Arcs / Cast tabs** | arcs, NPC knowledge, blind spots, relations |
| **`⚡ tok` → Outlet Inspector → *Author notes*** | an `[AUTHOR NOTES]` section appended verbatim inside the block, inside the token budget |
| **Extensions → General → *Author notes*** | the exact same setting, kept in sync both ways |
| **Extensions → Worker System Prompts** | the instructions sent to the background workers (not the chat prompt) |

Nothing needs to be “linked” afterwards: the notes are read at prompt-build time, so they apply to the very next reply in every chat.

---

## Prompt & `{{outlet}}` Integration

Actave's Fiction Advise supports **all** SillyTavern prompt-building workflows automatically without duplicate injection:

1. **Direct Macro in Prompt Manager:** Place `{{actave_advise}}` anywhere in your Chat Completion preset (pre-configured in `Sunflower's Jumble_1.8_FictionAdvise.json`).
2. **Native `{{outlet}}` in Prompt Manager:** Place `{{outlet::ActaveAdvise}}` (or customize the Outlet Key in **Extensions → General & Prompt Injection**) anywhere in Prompt Manager — works even without creating a World Info entry, and seamlessly coexists with World Info entries targeting the same outlet.
3. **Inside a World Info `Outlet` Entry:** Place `{{actave_advise}}` inside any Lorebook entry set to `Position: Outlet` and reference `{{outlet::...}}` in your preset — automatic consumption detection clears fallback depth injection so the block is never duplicated.
4. **Zero-Config Fallback (`Auto` mode):** With any standard preset that lacks the macro or outlet, the block injects automatically at In-Chat Depth (default Depth `2`, System role).
