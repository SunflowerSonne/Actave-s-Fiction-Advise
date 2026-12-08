/**
 * ============================================================================
 * Actave's Fiction Advise — Backstage Playwright, Epistemic Firewall & Scene Ledger
 * Single-file self-contained SillyTavern UI Extension (Zero-Subfolder Edition)
 * ============================================================================
 */

/* ================= Constants & Default Configuration ================= */

const EXTENSION_VERSION = '1.17.6';
const MODULE_NAME = 'actaves_fiction_advise';
const EXTENSION_PROMPT_KEY = 'actaves_fiction_advise_prompt';
const METADATA_KEY = 'actaves_fiction_advise_state_v1'; // Legacy flat container (v1.5 – v1.8.0)
const STORE_ROOT_KEY = 'actaves_fiction_advise_stores_v2'; // { version: 2, chats: { [chatSignature]: container } }
const MACRO_NAME = 'actave_advise';
const DEFAULT_OUTLET_NAME = 'ActaveAdvise';

const MAX_SNAPSHOTS = 30;

/**
 * Mapping of SillyTavern Chat Completion sources to server-side SECRET_KEYS
 * (matches SillyTavern src/endpoints/secrets.js)
 */
const SOURCE_TO_SECRET_KEY = Object.freeze({
    custom: 'api_key_custom',
    openrouter: 'api_key_openrouter',
    openai: 'api_key_openai',
    claude: 'api_key_claude',
    makersuite: 'api_key_makersuite',
    deepseek: 'api_key_deepseek',
    xai: 'api_key_xai',
    mistralai: 'api_key_mistralai',
    groq: 'api_key_groq',
    zai: 'api_key_zai',
});

const SUPPORTED_SAVED_SOURCES = Object.freeze([
    { value: 'custom', label: 'Custom (OpenAI-compatible /v1 URL)', needsUrl: true },
    { value: 'openrouter', label: 'OpenRouter', needsUrl: false },
    { value: 'claude', label: 'Anthropic Claude', needsUrl: false },
    { value: 'makersuite', label: 'Google AI Studio (Gemini)', needsUrl: false },
    { value: 'deepseek', label: 'DeepSeek', needsUrl: false },
    { value: 'openai', label: 'OpenAI', needsUrl: false },
    { value: 'xai', label: 'xAI (Grok)', needsUrl: false },
    { value: 'groq', label: 'Groq', needsUrl: false },
    { value: 'mistralai', label: 'Mistral AI', needsUrl: false },
    { value: 'zai', label: 'Z.AI (GLM)', needsUrl: false },
]);

const ARC_PHASES = Object.freeze({
    DORMANT: 'dormant',
    SEED: 'seed',
    PRESSURE: 'pressure',
    READY: 'ready',
    RESOLVED: 'resolved',
});

const PACING_LABELS = Object.freeze({
    drift: 'Drift',
    arc: 'Arc',
    aftermath: 'Aftermath',
});

const DEFAULT_WORKER_SETTINGS = Object.freeze({
    pulse: {
        enabled: true,
        connectionMode: 'active', // 'active' | 'profile' | 'saved'
        profileId: '',
        savedConnectionId: '',
        maxTokens: 1600,
        temperature: 0.25,
        includePreset: false,
        streaming: null, // null = follow global settings.streaming; true | false = per-worker override
    },
    director: {
        enabled: true,
        connectionMode: 'active', // 'active' | 'profile' | 'saved'
        profileId: '',
        savedConnectionId: '',
        maxTokens: 2400,
        temperature: 0.65,
        includePreset: false,
        streaming: null,
    },
    workshop: {
        enabled: true,
        connectionMode: 'active', // 'active' | 'profile' | 'saved'
        profileId: '',
        savedConnectionId: '',
        maxTokens: 2200,
        temperature: 0.75,
        includePreset: false,
        streaming: null,
    },
});

const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    uiLanguage: 'en', // 'en' (default) | 'ru'
    windowOpen: true,
    windowPos: null,
    windowSize: null,
    pillPos: null,
    // Context Monitor (v1.17.1): a separate window that opens ON TOP of the main window.
    // ctxWindowOpen is a legacy flag from v1.16.4 (kept so old settings files parse; no longer read —
    // the monitor is opened with the 👁 button and closed with ✕, Esc or the same button).
    // ctxPos is the user's own placement: { left, top, free: true }. Without it the monitor is anchored
    // over the main window every time it opens.
    ctxWindowOpen: false,
    ctxPos: null,
    ctxSize: null,
    // The token window (⚡) is a window of the same kind (v1.17.2) and keeps its own placement and size
    tokPos: null,
    tokSize: null,
    spoilerShield: true,
    autoPulse: true,
    autoDirector: true,
    generationMode: 'auto', // 'auto' (workers run themselves) | 'manual' (wait for your click) | 'off' (manual tools only)
    streaming: false, // Global streaming switch for worker generation calls
    autoGenerateHooks: true,
    maxActiveThreads: 4,
    defaultRequiredSeeds: 2,
    briefRepair: true, // one automatic redraft when the model ignored the author's brief
    // v1.16.1: 'match' is the sane default — a Russian chat used to get an English ledger out of the
    // box, which reads as a bug. Hard locks ('en' / 'ru') stay one dropdown click away.
    stateLanguage: 'match', // 'match' (default) | 'en' | 'ru'
    // Lorebooks / World Info access for background workers (v1.12.0)
    loreEnabled: true,
    loreBooks: [],              // explicit picks; empty = auto-detect the books active in this chat
    loreMaxTokens: 700,
    loreMode: 'relevance',      // 'relevance' (rank everything) | 'strict' (only entries ST itself would trigger) | 'all' (whole book)
    loreIncludeVector: true,    // vector-only entries: matched by their keys, since embeddings are not reachable from here
    injectionMode: 'auto', // 'auto' | 'extension_prompt' | 'macro_only'
    outletName: DEFAULT_OUTLET_NAME,
    injectionPosition: 1, // 1 = IN_CHAT, 0 = IN_PROMPT, 2 = BEFORE_PROMPT
    injectionDepth: 2,
    injectionRole: 0, // 0 = SYSTEM
    customInjection: '', // Your own instructions, appended verbatim inside <actave_fiction_advise>
    compactInjection: true, // Lean format (~40% fewer tokens in outlet)
    maxOutletTokens: 650, // 0 = unlimited; caps <actave_fiction_advise> token footprint
    maxKnowsPerChar: 6, // Max recent 'Knows' items per NPC injected into chat outlet
    autoPulseInterval: 1, // Run auto Scene Sync every N assistant replies (1, 2, 3, 5)
    outletSections: {
        scene: true,
        knowledge: true,
        web: true,
        intel: true,
        brief: true,
        custom: true,
    },
    includeHiddenMessages: true, // hidden (narrator / system / comment) messages inside the tail reach the workers
    // Cast dossier for workers (v1.14.0). Since v1.17.0 the card, the persona and the notes go out in
    // full — the token budgets were removed. charNote / userNote are the SHARED notes; chat- and
    // character-scoped notes live in chatMetadata and in the character card (see resolveDossierNote).
    includeCharacterCard: true,   // description / personality / scenario from the active character card
    includeUserPersona: true,     // the user persona description from SillyTavern
    charNote: '',                 // shared author's note about {{char}}
    userNote: '',                 // shared author's note about {{user}}
    contextMessagesForPulse: 2,
    contextMessagesForDirector: 8,
    workers: DEFAULT_WORKER_SETTINGS,
    savedConnections: [],
    customPrompts: {
        pulse: '',
        director: '',
        decompose: '',
        brainstorm: '',
        sceneDraft: '',
    },
});

/* ================= Bilingual Localization & Actave's Register ================= */

const I18N = Object.freeze({
    en: {
        brandTitle: "Actave's Fiction Advise",
        brandShort: "Actave's Advise",
        dragHint: 'Drag by header to reposition this window',
        resizeHint: 'Drag corner to resize window (double-click corner to reset size)',
        closeHint: 'Collapse into a corner bookmark (Esc)',
        pillHint: "Click to open Actave's Fiction Advise (draggable)",
        wandHint: "Open or collapse Actave's Fiction Advise",
        langToggleHint: 'Switch interface language (English / Русский)',

        // Header controls
        shieldOn: '✦ Spoiler Shield',
        shieldOff: '✧ Co-Author',
        shieldHint: 'Toggle Spoiler Shield (seal unripened twists behind the curtain) vs Co-Author view (inspect the entire mechanism openly)',
        tokUnit: 'tok',
        headerTokPill: '⚡ {prefix}{count} tok',
        headerTokHint: 'Tokens currently injected into {{actave_advise}} / {{outlet}} per reply. Opens the Token Inspector in a window of its own, on top of the main one, with the breakdown and the token-saving settings. Click again to close it.',
        secTokOutlet: '⚡ {count} tok in outlet',
        secTokOff: 'muted in outlet (0 tok)',
        secTokBackstage: '0 tok in chat · backstage only',
        btnUndo: '↶',
        btnUndoHint: 'Undo the last ledger change or sync step',
        btnSyncScene: 'Sync Scene',
        btnSyncSceneHint: 'Incremental delta sync of the latest exchange (time, location, NPC knowledge, and setup check — never wipes plot arcs)',
        btnSyncCastOnly: '↻ sync cast only',
        btnSyncCastOnlyHint: 'Update ONLY NPC knowledge, blind spots, and relationship shifts without touching scene chronology or arcs',
        btnSyncSceneOnly: '↻ sync time & scene',
        btnSyncSceneOnlyHint: 'Update ONLY concrete date/time, location, cast on stage, and evidence without touching NPC knowledge or arcs',
        btnDramaturgy: 'Stage Direction',
        btnDramaturgyHint: 'Have Actave recalibrate pacing, off-stage motion, plot arcs, and the next scene cue',

        // Tabs
        tabArcs: 'Plot Arcs',
        tabKnowledge: 'Cast & Knowledge',
        tabScene: 'Scene & Ledger',
        tabDesk: "Playwright's Desk",
        tabSettings: 'API & Settings',

        // Statuses & Phases
        statusReady: 'Idle',
        statusErrorPrefix: 'Fault',
        statusBusyPulse: '✦ Auditing scene delta…',
        statusBusyPulseCast: '✦ Updating cast knowledge & relations…',
        statusBusyPulseScene: '✦ Updating chronology & scene state…',
        statusBusyDirector: '✦ Calibrating dramaturgy: {reason}…',
        statusBusyDirectorManual: '✦ Reviewing dramatic structure…',
        statusBusyDecompose: '✦ Structuring the premise into stages…',
        statusBusyBlind: '✦ Sealing a hidden plot arc behind the curtain…',
        statusBusyBrainstorm: '✦ Drafting three dramatic proposals…',
        statusBusySceneDraft: '✦ Drafting the scene card…',
        statusBusyBriefRepair: '✦ The brief was ignored — redrafting under the author\'s rules…',
        statusUpdateFailed: 'Update failed',
        statusBusyToast: 'Actave is already mid-inspection. If it hangs, press ⏹ Cancel in the window header.',
        sceneWord: 'Scene',

        pacing_drift: 'Steady Pace',
        pacing_arc: 'Plot Momentum',
        pacing_aftermath: 'Aftermath',

        phase_dormant: 'Dormant',
        phase_seed: 'Setup',
        phase_pressure: 'Escalation',
        phase_ready: 'Primed',
        phase_resolved: 'Resolved',

        momentum_continuous: 'Scene holds',
        momentum_scene_shift: 'Scene transition',
        momentum_timeskip: 'Time jump',
        momentum_climax: 'Climax',
        momentum_stagnation: 'Stalling',

        reasonManualDirector: 'Manual stage direction request',
        reasonSceneShift: 'Scene transition (entering Scene #{num})',
        reasonTimeskip: 'In-world time jump (Scene #{num})',
        reasonStagnation: 'Scene momentum has stalled — calibrating an impulse',
        reasonBootstrap: 'Initial dramatic assessment of the story',

        // Tab 1: Plot Arcs & Active Cue
        briefHeader: 'Stage Cue · {mode}',
        briefMode_breathe: 'Steady Pace',
        briefMode_seed: 'Setup Detail',
        briefMode_pressure: 'Rising Tension',
        briefMode_payoff: 'Payoff Unlocked',
        briefMode_nudge: 'Light Nudge',
        cyclePacingHint: 'Click to cycle or pin Pacing Mode (Auto / Steady Pace / Plot Momentum / Aftermath)',
        forceBreatheBtn: 'clear cue',
        forceBreatheHint: 'Clear the active plot cue and keep the current scene unforced',
        briefMaskedText: 'A backstage cue is active. Only an understated surface detail is passed to the prose — the payoff remains sealed until earned.',
        briefDefaultBreathe: 'Quiet beat with no forced plot turns. Play out the immediate conversation and situation naturally without injecting new hooks or external interruptions.',
        labelOpportunityWindow: 'Scene Condition',
        labelSubtleCue: 'Active Setup Cue',
        labelPayoffTrigger: 'Payoff Condition',
        confirmedSetupsSummary: 'Confirmed setups across scenes ({count})',
        starsTitle: 'Confirmed setups across scenes: {done} of {req}',

        sectionArcsTitle: '✦ Plot Arcs',
        btnNewArc: '+ new arc',
        btnHiddenAiArc: '+ hidden AI arc',
        btnHiddenAiArcHint: 'Let Actave engineer one spoiler-shielded plot arc behind the curtain',
        emptyArcs: "No active plot arcs yet. Create one manually, generate pitches at the Playwright's Desk, or click Stage Direction.",
        resolvedArcsSummary: '✦ Concluded Arcs ({count}) ── .✦',
        unnamedArc: 'Untitled Arc',
        maskedArcFallback: 'Hidden Arc {roman}',
        maskedArcBody: 'Payoff details are hidden behind Spoiler Shield while setups accumulate across scenes.',

        actEdit: 'edit',
        btnEditScene: 'edit scene',
        modalEditScene: 'Edit Scene Fields',
        modalNewCast: 'Add Cast Member',
        modalEditCast: 'Edit {name}',
        modalNewOffStage: 'Add Off-Stage Move',
        modalEditOffStage: 'Edit Off-Stage Move',
        modalEditFact: 'Edit Established Fact',
        modalEditQuestion: 'Edit Open Question',
        sceneEditorHint: 'Everything in this tab is display-only — edits happen in this dialog. Fields marked 🔒 are left untouched by background workers.',
        lockedFieldNote: 'Locked: background workers will not overwrite this field.',
        toastSceneUpdated: 'Scene fields saved.',
        extSecLore: 'Lorebooks & World Info',
        chkLoreEnabled: 'Feed active lorebooks to workers',
        fieldLoreBooks: 'Books to read',
        loreBooksHint: 'These checkboxes always edit one list, and the line above says which: the pin of this chat, or the shared global picks. Pin a chat to give it its own books — the binding travels with the chat file, so a new chat is never inherited by accident. Unpinned chats follow the global picks, and with nothing picked there either, SillyTavern\'s own active books are used.',
        fieldLoreBudget: 'Lore budget (tokens)',
        fieldLoreStatus: 'Last digest',
        loreHelp: 'Workers never see World Info on their own — it is delivered to the prose model only. With this enabled, every background run gets a relevance-ranked digest of the active books (world lore, NPC dossiers, MemoryBook summaries), capped by the budget above, so worker deltas stop contradicting established canon.',
        loreStatusOff: 'off',
        loreStatusNone: 'no books found',
        loreStatusLine: '{books} · {entries} entries ({const} const / {key} key / {vec} vec) · ⚡ {tokens} tok',
        loreNoBooks: 'No lorebooks found',
        btnLoreBooksAll: 'select all',
        btnLoreBooksClear: 'clear selection',
        loreBooksAuto: 'auto — nothing picked',
        loreBooksChosen: '{count} of {total} picked',
        btnLoreChatPin: 'pin to this chat',
        btnLoreChatUnpin: 'unpin from chat',
        loreChatScopeChat: 'this chat: {count} pinned',
        loreChatScopeChatEmpty: 'this chat: pinned to no books on purpose',
        loreChatScopeInherit: 'this chat: inherits the global picks',
        loreChatScopeAuto: 'this chat: auto',
        loreBooksPinnedNone: 'pinned: no books for this chat',
        loreScopeEditingChat: 'the boxes above edit the pin of THIS chat only',
        loreScopeEditingGlobal: 'the boxes above edit the shared global picks (every unpinned chat inherits them)',
        btnLoreChatPinHint: 'Freeze the current selection for this chat file',
        lorePinNeedsChat: 'Send the first message — an unsaved chat has nowhere to keep a pin',
        loreSource_chat: 'chat picks',
        loreSource_global: 'global picks',
        loreSource_auto: 'auto',
        toastLoreChatPinned: '📌 {count} book(s) pinned to this chat',
        toastLoreChatUnpinned: 'Chat unpinned — global picks / auto apply again',
        toastLoreChatPinFailed: 'Could not write to the chat metadata',
        toastLoreChatUnpinFailed: 'Could not clear the chat pin',
        toastLoreNoChat: 'Chat is not saved yet — send the first message, then pin',
        toastLorePinNoBooks: 'Nothing to pin: pick at least one book first',
        ctxLore: 'Lore context',
        extSecDossier: 'Character & User Dossier',
        dossierIntro: 'What the workers know about the two people in the story. Without it they only see the ledger and guess the rest.',
        chkIncludeCharCard: 'Send the character card (description / personality / scenario)',
        chkIncludeUserPersona: 'Send the user persona description',
        fieldCharNote: 'Your notes on {{char}}',
        phCharNote: 'e.g. She never says her father\'s name aloud; speaks in clipped half-sentences when tired; will not enter the customs house.',
        phUserNote: 'e.g. The protagonist is a foreign clerk with a limp and a forged passport; hides it from everyone.',
        charNoteHint: 'Sent verbatim to every worker, above the card text — useful for what the card forgot, and for hard limits.',
        fieldUserNote: 'Your notes on {{user}}',
        userNoteHint: 'Same for the protagonist — what they are, what they hide, how they are addressed.',
        noteScopeShared: 'shared',
        noteScopeChat: 'this chat',
        noteScopeCharacter: 'this character',
        noteScopeHint_chat: 'Store this note in the chat that is open now. It is used only here and never travels to another chat.',
        noteScopeHint_character: 'Store this note in this character\'s card — it is written into the card itself and used in every chat with this character.',
        noteScopeHint_shared: 'Store this note in the extension settings. It is used in every chat with every character.',
        noteScopeNeedsChat: 'This chat has not been saved yet, so there is nowhere to keep a note. Send one message and try again.',
        noteScopeNeedsCharacter: 'No character is open now. Select a character in the list — the note is kept on that character\'s card.',
        toastNoteCardSaveFailed: 'The note could not be written into the character card. It will last for this session only.',
        noteSourceChat: 'this chat',
        noteSourceCharacter: 'this character',
        noteSourceShared: 'the shared note',
        noteSourceNone: 'nothing — the note is empty in every scope',
        noteActiveLine: 'In force now: {source}. The most specific filled note wins: this chat → this character → shared.',
        fieldDossierStatus: 'What goes out now',
        dossierStatusLine: 'character: {char} tok · user: {user} tok · sent in full',
        dossierEmpty: 'empty — workers get no dossier',
        dossierHelp: 'The dossier is a worker-only block: it never enters your chat prompt and costs nothing in the outlet. The character card, the persona and your notes are sent in full — nothing is trimmed. If a card is too large for a worker, switch the card off above. The pulse worker gets the same complete dossier as the others.',
        ctxDossier: 'Cast dossier',
        fieldLoreMode: 'How entries are picked',
        loreModeRelevance: 'Relevance — rank the whole book against the scene',
        loreModeStrict: 'Strict — only entries SillyTavern itself would trigger',
        loreModeAll: 'Whole book — ignore activation, take everything',
        loreModeHint: 'Relevance and Strict both read activation from the entry itself (constant / keys / selective logic). Vector-only entries have no keyword scan of their own, so they are matched by their keys.',
        chkLoreIncludeVector: 'Include vector-only entries (matched by their keys)',
        chkIncludeHidden: 'Hidden messages reach the workers',
        includeHiddenHint: 'Narrator, system and comment messages inside the recent tail are passed to the workers as [hidden:type] lines. Slash-command and help noise is always skipped.',
        labelBriefCheck: 'brief check:',
        sceneDraftTitle: 'Scene Drafting Table',
        sceneDraftBadge: 'your brief → scene card',
        fieldSceneBrief: 'Your scene in your own words',
        fieldSceneDraftCount: 'How many drafts',
        sceneDraftCount1: 'one draft',
        sceneDraftCount3: 'three variants',
        sceneDraftModalTitle: 'Scene Drafting Table',
        btnOpenSceneDrafts: 'scene table',
        btnOpenSceneDraftsHint: 'Open the drafting table: describe the scene you want and let the worker fill the card',
        sceneDraftIntro: 'Say what you actually see for this scene — the place, the weather, the thing you want on stage. The worker turns it into a filled scene card instead of inventing its own.',
        sceneDraftHint: 'Your brief outranks the ledger: place, time and intent survive; the worker only sharpens the wording.',
        phSceneBrief: 'e.g. Rain on the quay, the letter still sealed, Aria says nothing about her father…',
        btnDraftScene: 'draft scene',
        btnDraftSceneVariants: '3 variants',
        sceneDraftResultsTitle: 'Scene drafts',
        sceneDraftUntitled: 'Proposed scene',
        btnApplySceneDraft: 'apply to ledger',
        btnApplyDraftWithCue: 'apply + stage cue',
        toastSceneDraftReady: '✓ {count} scene draft(s) ready — pick one',
        toastSceneDraftApplied: '✓ Scene card updated from your brief',
        toastSceneDraftAppliedCue: '✓ Scene card and stage cue updated',
        toastSceneDraftEmpty: 'The worker returned no usable scene draft',
        promptSceneDraftTitle: '5. Scene Drafting Table — Scene Cards from a Brief',
        promptSceneDraftDesc: 'Runs when you press “draft scene” or “3 variants” on the Scene tab. Turns your own description of the scene into a filled scene card.',
        promptSceneDraftTokens: 'Placeholders: {{user}}, {{char}}, {{lang_rule}}, {{lore_block}}',
        actPause: 'pause',
        actResume: 'resume',
        actMarkSetup: '+ setup',
        actMarkSetupHint: 'Manually record a setup cue for the current scene',
        actUnlockPayoff: 'unlock payoff',
        actUnlockPayoffHint: 'Immediately prime this arc and hand its payoff to the prose',
        actResolve: 'resolve',
        actReopen: 'reopen',
        actDelete: 'delete',

        // Tab 2: Cast & Knowledge
        sectionFirewallTitle: '✦ Epistemic Firewall (Character Knowledge & Blind Spots)',
        btnAddCharacter: '+ character',
        emptyKnowledge: 'No character knowledge entries recorded yet. Click "Sync Scene" above or continue the story — characters cannot misbehave with facts we have not catalogued.',
        badgeInScene: 'on stage',
        badgeOffScene: 'off stage',
        labelKnows: 'Knows',
        labelBlindTo: 'Blind to',
        labelFalseBelief: 'Misbelief',
        labelAgenda: 'Motive',
        maskedCount: 'sealed behind Spoiler Shield ({count})',
        maskedSingle: 'sealed behind Spoiler Shield',

        sectionWebTitle: '✦ Character Dynamics (Web of Relations)',
        btnAddRelation: '+ relation',
        recentShiftsPrefix: 'Recent shifts:',
        emptyWeb: 'Interpersonal dynamics will populate after the first Scene Sync.',

        // Tab 3: Scene & Ledger
        sceneCardTitle: '✦ Current Scene State · {roman} ── .✦',
        btnNextScene: '+ next scene',
        btnNextSceneHint: 'Manually mark a transition to a new scene',
        fieldDateTime: 'Calendar Date & Time',
        phDateTime: 'Nov 14, 1894, Wednesday · 21:40 (evening)…',
        fieldLocation: 'Exact Location',
        phLocation: 'Sable Manor, 2nd-floor study…',
        lockFieldHint: 'Pin field so automatic/delta sync will not overwrite your manual value',
        lockedBadge: 'pinned',
        fieldAtmosphere: 'Atmosphere',
        phAtmosphere: 'Low lamplight, guarded courtesy…',
        fieldGenreFocus: 'Dramatic Frame',
        fieldPresentCast: 'Present on Stage',

        sectionOffStage: '✦ Off-Stage Events (Max 2)',
        emptyOffStage: 'No off-stage movement recorded at the moment.',
        offStageMaskedTag: 'Off-Stage',
        offStageMaskedBody: 'Absent characters and factions act out of sight (hidden by Spoiler Shield).',

        sectionEvidence: '✦ Established Facts & Open Questions',
        btnAddFact: '+ fact',
        btnAddQuestion: '+ question',
        emptyEvidence: 'Material facts, clues, and open questions accumulate here.',
        labelFact: 'Fact',
        labelQuestion: 'Open Question',

        toastUndone: 'Reverted to previous ledger snapshot.',
        btnExportJson: 'export json',
        sectionLedgerData: 'Ledger data',
        extSecDiagnostics: 'Diagnostics & Action Log',
        logCount: '{count} entries',
        logIntro: 'Every worker call, ledger write and reconcile decision is recorded here — lengths and ids only, never your prompt text or API keys. Export it when a run fails, so the failure can be read instead of guessed.',
        btnExportLog: 'export log (json)',
        btnExportLogText: 'export log (txt)',
        btnViewLog: 'refresh entries',
        btnClearLog: 'clear log',
        modalClearLogTitle: 'Clear the action log?',
        modalClearLogBody: 'The recorded timeline of this session will be deleted. Nothing in your chat, ledger or settings is touched.',
        toastLogCleared: 'Action log cleared.',
        toastLogExported: 'Log saved as {filename}',
        toastLogExportFailed: 'Could not save the log — your browser blocked the download.',
        logEmpty: 'Nothing recorded yet. Run Scene Sync or Dramaturgy and come back.',
        btnImportJson: 'import json',
        btnResetChat: 'wipe chat ledger',

        // Tab 4: Playwright's Desk
        deskCardTitle: "✦ Playwright's Desk · Arc Engineering ── .✦",
        deskIntro: 'State a raw premise — however bleak, eccentric, or morally inconvenient. Actave does not flinch and does not rush a mechanism: she will isolate the eventual payoff (kept hidden from the prose model until primed) and draft the first understated setup cue.',
        phDeskIdea: 'Example: The music box on the mantelpiece has a false compartment; Adrian already suspects the letter inside was never meant for him, or leave optional steering notes for pitches…',
        fieldSetupScenes: 'Setup scenes before payoff',
        btnDraftArc: '✦ Draft Plot Arc',
        btnSurpriseArc: '✦ Draft & Surprise Me',
        btnSurpriseArcHint: 'Actave elaborates the hidden twist from your premise and seals it under Spoiler Shield',
        btnThreePitches: '3 Arc Pitches',
        btnBlindTwist: 'Plant Hidden Twist',
        proposalsTitle: '✦ Drafted Proposals on the Desk',
        btnClearProposals: 'dismiss',
        scenesCountSuffix: '{count} scenes',
        labelFirstSetup: 'Opening Setup',
        btnAcceptProposal: '✦ place into ledger',

        // Tab 5: API & Settings
        prefsCardTitle: '✦ Automation, Language & Prompt Injection ── .✦',
        chkAutoPulse: 'Auto-sync scene after AI replies',
        chkAutoDirector: 'Auto-direct on scene transitions',
        chkAutoHooks: 'Allow Actave to introduce hidden arcs',
        // v1.8.0: generation control, streaming & chat isolation
        sectionGenerationControl: 'Generation Control',
        sectionAutoCadence: 'Automatic Cadence',
        fieldGenerationMode: 'Who triggers generation',
        mode_auto: '⚙ Auto',
        mode_manual: '✎ Manual',
        mode_off: '⏸ Off',
        mode_autoLong: 'Auto — workers run themselves',
        mode_manualLong: 'Manual — ask me first (one-click hint)',
        mode_offLong: 'Off — only my buttons and slash commands',
        generationModeHint: 'Auto spends tokens after replies. Manual keeps everything quiet and shows a one-click "Sync available" hint in the window header (your inline [Date · Time · Location] stamps are still captured for free). Off disables background calls completely — the window buttons and /afa-pulse still work.',
        fieldStreaming: 'Streaming',
        streamOptOn: 'On — read tokens live',
        streamOptOff: 'Off — wait for the full reply',
        streamFollowGlobal: 'Follow global setting',
        streamOn: 'On',
        streamOff: 'Off',
        streamingHint: 'Streaming reads worker tokens as they arrive (visible in the status line). Applies to Connection-Profile and Saved-API transports; the Active SillyTavern API path relies on generateRaw() and ignores the flag.',
        pendingAdviceBtn: 'Sync available',
        pendingAdviceHint: 'A manual Scene Sync is waiting for this reply. Click to run it now.',
        cycleModeHint: 'Click to cycle generation control: Auto → Manual → Off',
        toastModeChanged: 'Generation mode: {mode}',
        toastStaleDiscarded: 'Discarded: the chat or reply changed while the model was answering. Nothing was written.',
        statusStreaming: 'streaming… {count} chars',
        isolationNote: 'Chat isolation is always on: each chat file owns its own ledger, and any worker reply that returns after you switch character/chat or regenerate is discarded instead of saved.',
        // v1.8.1: run feedback, cancellation & context monitor
        cancelBtn: 'Cancel',
        cancelHint: 'Abort the running worker immediately and release the busy lock',
        toastCancelled: 'Generation cancelled. Nothing was written.',
        toastSyncDone: '✓ Sync finished — {summary}',
        toastDirectorDone: '✓ Stage Direction updated — {summary}',
        toastSyncFailed: 'Sync failed: {msg}',
        toastPromptCleared: 'Prompt block cleared. The next reply will be sent without Actave context until you sync again.',
        toastChatLedgerWiped: 'This chat\'s ledger wiped clean (arcs, cast, scene, snapshots, undo).',
        toastForeignPurged: 'Removed {count} leftover ledger(s) from other chats.',
        statusWatchdog: 'The worker took too long and was released automatically. Try again or press ⏹ Cancel next time.',
        diffScene: 'scene {from} → {to}',
        diffLocation: 'location: {value}',
        diffDateTime: 'time: {value}',
        diffNpcs: 'cast {count} ({delta})',
        diffIntel: 'facts {delta}',
        diffArcs: 'arcs {delta}',
        diffMomentum: 'momentum: {value}',
        diffPacing: 'pacing: {value}',
        diffNoChanges: 'no field changes (state confirmed as-is)',
        ctxBtn: 'Context',
        ctxBtnHint: 'Opens the Context Monitor in a window of its own, on top of this one: what this chat holds, the stored ledger, the injected prompt and leftover data from other chats. Click again to close it.',
        ctxLoreTraceTitle: 'Lorebook entries picked up by the extension',
        ctxLoreTraceExplain: 'The last scan for this chat. On a worker run these entries go into BACKGROUND workers, not directly into SillyTavern’s prose prompt. ↻ scans again without sending a model request; the next worker run scans anew.',
        ctxLoreDifferent: 'This lore digest belongs to background workers; SillyTavern selects lore for the prose model separately. It does not prove what the prose model saw.',
        ctxLoreSourceLabel: 'Book selection',
        ctxLoreBooksLabel: 'Books read',
        ctxLoreNoBooks: 'none found',
        ctxLoreModeLabel: 'Entry mode',
        ctxLoreTotalsLabel: 'Scanned → candidates → sent',
        ctxLoreTotals: '{read} → {candidates} → {used} · ~{tokens}/{budget} tok',
        ctxLoreActivated: 'keyword / constant matched',
        ctxLoreRanked: 'picked by relevance (not activated)',
        ctxLoreTruncated: 'content shortened',
        ctxLoreKeysHit: 'matched: {keys}',
        ctxLoreNoKeyHit: 'no keyword hit (ranked by scene / name)',
        ctxLoreExcluded: '{count} entries did not match (or vector search unavailable)',
        ctxLoreNoKeys: 'no keys',
        ctxLoreOmitted: '{count} candidates not sent (budget)',
        ctxLoreScan: 'Scan books now',
        ctxLoreManual: 'manual scan (not sent)',
        ctxLoreWorker: 'worker scan',
        ctxLoreNever: 'not scanned',
        ctxLoreNeverExplain: 'Nothing scanned in this chat yet. Use “Scan books now” or run a background worker.',
        ctxLoreNoEntries: 'No entries made the digest. Check the book selection, entry mode, keys and budget.',
        ctxLoreWhere: 'Full list: Extensions → Lorebooks & World Info → “What the extension picked up”.',
        extLoreTraceTitle: 'What the extension picked up',
        loreTraceSummary: '{count} entries · {time} · {reason}',
        loreTraceMore: '…and {count} more (open “candidates not sent” below)',
        loreScanDone: 'Read {read} entries · {used} in the digest · ~{tokens} tok',
        loreScanNoMatch: 'Read {read} entries, but none matched this scene — open the trace to see their keys.',
        loreScanSkipped: 'The chat was still loading, so nothing was scanned. Try once more.',
        loreScanFailed: 'Scan failed: {error}',
        ctxTitle: 'Context Monitor',
        ctxToggleHint: 'Open or close the context window. It opens on top of this one; ✕ or Esc closes it.',
        ctxDragHint: 'Drag to move · double-click to put it back over the main window',
        ctxDetachedHint: 'on top of the main window · ✕ or Esc closes it',
        toastDisabled: 'The extension is switched off — turn it on in the Extensions drawer first',
        ctxBindingTitle: 'Chat binding',
        ctxModeLine: 'mode {mode}',
        ctxFieldCharacter: 'Character',
        ctxFieldChat: 'Chat file',
        ctxFieldKey: 'Storage key',
        ctxFieldUpdated: 'Ledger updated',
        ctxFieldLastRun: 'Last sync',
        ctxNoChatId: '(not resolved yet)',
        ctxStoredTitle: 'Stored by the extension',
        ctxFieldScene: 'Scene',
        ctxFieldDateTime: 'Chronology',
        ctxFieldArcs: 'Plot arcs',
        ctxFieldNpcs: 'NPC knowledge',
        ctxFieldEdges: 'Relations',
        ctxFieldSnapshots: 'History',
        ctxFieldPending: 'Pending manual sync',
        ctxArcsValue: '{total} total · {active} active',
        ctxSnapshotsValue: '{snaps} snapshots · {undo} undo steps',
        ctxPendingYes: 'waiting for your click',
        ctxPendingNo: 'none',
        ctxPromptTitle: 'What goes into the chat prompt',
        ctxBudgetLine: 'cap {cap} tok',
        ctxPromptExplain: 'This exact block is inserted into the next reply. Everything else (arcs, snapshots, off-stage moves) stays backstage at 0 tokens.',
        ctxForeignTitle: 'Ledgers of other chats in this metadata',
        ctxForeignCount: '{count} found',
        ctxForeignExplain: 'These buckets do not belong to the open chat. They are never read, but you can delete them to keep the chat file clean.',
        ctxForeignMeta: '{arcs} arcs · {npcs} NPC · {snaps} snaps',
        ctxNoForeign: 'Clean — nothing from other chats is kept here.',
        ctxPurgeForeign: 'Remove all foreign ledgers',
        ctxRefresh: 'Refresh',
        ctxClearPrompt: 'Clear prompt block',
        ctxWipeCurrent: 'Wipe this chat\'s ledger',
        ctxWipeConfirm: 'Click again to confirm the wipe',
        ctxNeverRun: 'never',
        ctxRole_pulse: 'Scene Sync',
        ctxRole_director: 'Stage Director',
        ctxRole_workshop: 'Playwright\'s Desk',
        // v1.9.0: arcs generation in-tab, editable author notes
        btnArcDirector: 'advance arcs',
        btnArcDirectorHint: 'Run the Stage Director for plot arcs only: it advances arc phases, picks the next subtle setup, and writes the stage cue (does not touch cast knowledge)',
        fieldCustomInjection: 'Author notes in the outlet',
        customInjectionHint: 'The block above is generated from the ledger (scene, cast, facts, stage cue). These lines are YOURS: they are appended verbatim inside <actave_fiction_advise> on every reply, exactly as typed. Edit them here or in the Outlet Inspector (⚡ tok pill) — both write the same setting, so nothing has to be "linked" afterwards.',
        phCustomInjection: 'e.g. Keep all dialogue in past tense. Seraphina never says the word “ward” aloud.',
        tokSecCustom: 'Author notes',
        // v1.10.0: fully editable Scene & Ledger + standalone stage cue
        fieldSceneNumber: 'Scene number',
        fieldSceneMoodTags: 'Extra scene notes',
        phSceneNotes: 'Free note that is kept with the scene (not injected into the chat prompt)',
        chronoHourShort: 'h',
        chronoMinShort: 'min',
        chronoDayShort: 'day',
        chronoMinusHour: 'One hour back',
        chronoPlusHour: 'One hour forward',
        chronoEdit: 'edit',
        chronoChipHint: 'Quick glance: clock time and part of day parsed from the field below',
        modalChronology: 'Edit Chronology',
        chronoFieldDate: 'Date / day',
        chronoFieldTime: 'Clock time',
        chronoFieldPart: 'Part of day',
        chronoFieldExtra: 'Extra note',
        chronoPartNone: '— none —',
        phChronoDate: '14 November 1894, Wednesday',
        phChronoExtra: 'optional note',
        chronoEditorHint: 'Filled fields are joined as “Date · HH:MM (part of day) · extra” — the same format the preset writes inline, so MemoryBooks keeps working.',
        chronoPreview: 'Result',
        chronoPreviewEmpty: '(empty)',
        toastChronoUpdated: 'Chronology set to {value}',
        toastFieldLocked: 'This field is pinned (🔒). Unlock it first.',
        dayPart_morning: 'morning',
        dayPart_afternoon: 'afternoon',
        dayPart_evening: 'evening',
        dayPart_night: 'night',
        fieldCastName: 'Name',
        phCastName: 'Seraphina',
        fieldCastCondition: 'Condition',
        phCastCondition: 'dizzy, out of breath',
        fieldCastStatus: 'Action / posture',
        phCastStatus: 'kneeling beside the cot, wringing out a cloth',
        fieldCastNotes: 'Note',
        phCastNotes: 'visible detail the writer should keep',
        btnAddCast: 'add character',
        emptyPresentCast: 'Nobody is on stage yet. Add the characters currently present.',
        castUnnamed: 'unnamed',
        btnAddOffScreen: 'add off-stage',
        offStageRevealToEdit: 'reveal & edit (spoilers)',
        fieldOffWho: 'Who',
        fieldOffDoing: 'What they are doing',
        fieldOffConnection: 'How it reaches the stage',
        fieldOffHeat: 'Heat',
        offStageHeatLabel: 'heat',
        toastOffScreenLimit: 'At most 2 off-stage moves are tracked — delete one first.',
        fieldQuestionWhy: 'Why it matters',
        briefEmptyHint: 'No stage cue yet. Generate one with ✦ or write your own with ✎.',
        briefSourceManual: '✎ written by hand',
        briefSourceDirector: '✦ from the director',
        briefSourceNone: 'empty',
        btnGenerateCue: 'generate cue',
        btnGenerateCueHint: 'Run the director for the stage cue only — arcs, cast knowledge and off-stage moves stay untouched',
        btnEditCue: 'edit cue',
        btnEditCueHint: 'Write or tweak the stage cue by hand',
        statusBusyCue: 'Drafting the stage cue…',
        reasonManualCue: 'Manual stage cue request',
        toastCueDone: 'Stage cue generated.',
        modalEditBrief: 'Edit Stage Cue',
        briefFieldMode: 'Mode',
        briefFieldTarget: 'Target arc (optional)',
        briefNoTarget: '— no specific arc —',
        briefFieldInstruction: 'Instruction for the writer',
        phBriefInstruction: 'Let the silence stretch; the kettle is the only sound. Do not raise the stakes this turn.',
        briefFieldWindow: 'When this applies',
        phBriefWindow: 'when a natural pause appears',
        briefEditorHint: 'This text is injected as [STAGE CUE] on the next reply. A hand-written cue stays until the director replaces it or you clear it.',
        toastBriefSaved: 'Stage cue saved.',
        fieldUiLang: 'Interface Language',
        fieldStateLang: 'Ledger & Notes Language',
        langOptEn: 'English',
        langOptRu: 'Русский',
        langOptMatch: 'Match chat prose',
        langEffective: 'next run writes in {lang} — {source}',
        langSourceLock: 'hard lock',
        langSourceLedger: 'the ledger already has this language',
        langSourceChat: 'taken from the chat, the ledger has none yet',
        langSourceFallback: 'nothing detected, default',
        langOfFields: 'of {count} filled fields',
        fieldInjectionMode: 'Prompt Placement Mode',
        injOptAuto: 'Auto ({{actave_advise}} / {{outlet}} or Depth)',
        injOptDepth: 'Always inject at In-Chat Depth',
        injOptMacro: 'Macro / Outlet only ({{actave_advise}} or {{outlet}})',
        fieldOutletName: 'Outlet Key ({{outlet::Key}})',
        outletHelp: 'Works natively with {{actave_advise}} AND {{outlet::{outlet}}} in Prompt Manager (and inside World Info Outlet entries without duplicating).',
        fieldDefaultSetups: 'Default setup scenes',
        fieldInChatDepth: 'Fallback In-Chat Depth',

        sectionApiRouting: '✦ Per-Role API Routing',
        chkWorkerEnabled: 'enabled',
        workerPulseTitle: 'Witness · Scene Sync',
        workerPulseDesc: 'Audits each reply with clinical precision: updates location, blind spots, dynamics, and verifies whether a setup cue landed.',
        workerDirectorTitle: 'Playwright · Stage Direction',
        workerDirectorDesc: 'Wakes only on scene shifts, timeskips, or stalling. Governs pacing, off-stage motion, and spoiler-blind cues.',
        workerWorkshopTitle: "Playwright's Desk · Arc Drafting",
        workerWorkshopDesc: 'On-demand dramatic engineering: structures user premises and proposes fresh plot arcs.',
        fieldConnSource: 'Connection Source',
        connModeActive: 'Current active chat API',
        connModeProfile: 'SillyTavern Connection Profile',
        connModeSaved: 'Saved Extension API Connection',
        fieldStProfile: 'SillyTavern Profile',
        phSelectProfile: '— Select Connection Profile —',
        fieldSavedConn: 'Saved API Preset',
        phSelectSaved: '— Select Saved Connection —',

        sectionSavedApis: '✦ Dedicated API Connections (Server secrets.json)',
        btnNewConn: '+ add api',
        emptySavedApis: "Save a dedicated fast or secondary endpoint (OpenRouter, Custom /v1, DeepSeek, Gemini, Claude) specifically for backstage tracking. Raw keys stay exclusively in SillyTavern's server secrets.json.",
        keySavedBadge: 'key stored',
        keyRememberedBadge: 'SillyTavern key',
        noKeyBadge: 'no key',
        errConnNoOwnKey: 'Connection "{name}" has no API key of its own, so its requests go with the key that is active in SillyTavern — the main connection\'s key. Enter this service\'s API key in the connection settings and it will stop depending on which connection is the main one.',
        modelUnset: 'model unset',
        btnTestConn: 'test ping',

        connEditTitle: 'Edit API Connection',
        connNewTitle: 'New API Connection',
        fieldConnName: 'Label',
        fieldProvider: 'Provider',
        fieldBaseUrl: 'Base URL (OpenAI-compatible /v1)',
        fieldApiKey: 'API Key',
        fieldApiKeySavedHint: '(already stored — leave blank to keep current)',
        fieldModelId: 'Model ID',
        btnFetchModels: 'fetch model list',
        btnCancel: 'Cancel',
        btnSave: 'Save',
        btnClose: 'Close',
        btnDelete: 'Delete',
        btnImport: 'Import',
        btnWipe: 'Wipe',
        btnSaveConn: 'Save Connection',

        // ST Extensions Settings Panel
        extEnableCheckbox: "Enable Actave's Fiction Advise (floating window, epistemic firewall & dramaturgy)",
        extOpenWinBtn: '✦ Open Window',
        extResetPosBtn: 'Reset Window Position',
        extPanelNote: "Plot arcs, Spoiler Shield, character blind spots, API routing, and {{actave_advise}} / {{outlet::{outlet}}} controls live directly inside the floating window.",

        // Modals & Toasts
        modalEditArc: 'Edit Plot Arc',
        modalNewArc: 'New Plot Arc',
        fieldArcTitle: 'Arc Title',
        phArcTitle: 'False Compartment in the Music Box',
        fieldSecretPayoff: 'Hidden Payoff (withheld from prose model until primed)',
        phSecretPayoff: 'What actually comes to light when the mechanism fires…',
        fieldCurrentCue: 'Current Spoiler-Free Setup Cue for Prose',
        phCurrentCue: 'A faint rattle beneath the velvet lining when the box is tilted…',
        fieldOppWindowShort: 'Cue Opportunity Window',
        phOppWindowShort: 'When someone handles or dusts the mantelpiece',
        fieldPayoffWindowShort: 'Final Payoff Condition',
        phPayoffWindowShort: 'When the lock is forced open or confronted directly',
        fieldPhase: 'Stage',
        fieldRequiredSetups: 'Required setup scenes before payoff',
        chkMakeActiveBrief: 'Queue this setup cue as the active directive for the next reply',

        modalMarkSetupTitle: 'Record Confirmed Setup',
        fieldMarkSetupPrompt: 'Which subtle detail landed on stage in Scene {roman}?',
        defaultManualSetup: 'Setup recorded manually',

        toastPayoffUnlocked: 'Payoff for "{title}" is now primed for the upcoming scene.',
        modalDeleteArcTitle: 'Remove Plot Arc',
        modalDeleteArcBody: 'Remove this plot arc from the current chat ledger?',
        toastBlindPlanted: 'A hidden plot arc has been set in motion behind the Spoiler Shield.',

        modalEditChar: 'Knowledge & Blind Spots · {name}',
        modalNewChar: 'Add Character to Epistemic Firewall',
        fieldCharName: 'Character Name',
        fieldCharKnows: 'Knows (separate items with semicolons ;)',
        fieldCharBlind: 'Blind Spot — Does NOT know and cannot intuit (;)',
        fieldCharFalse: 'Active Misbeliefs (;)',
        fieldCharMotive: 'Private Motive / Unspoken Agenda',

        modalEditRel: 'Edit Character Dynamic',
        modalNewRel: 'New Character Dynamic',
        fieldRelFrom: 'From',
        fieldRelTo: 'Toward',
        fieldRelBond: 'Role / Bond',
        phRelBond: 'Rivals across the card table',
        fieldRelAttitude: 'Current Attitude',
        phRelAttitude: 'Cool amusement',
        fieldRelTension: 'Tension / Trust',
        phRelTension: 'Guarded respect, rising suspicion',

        modalAddEvidence: 'Record Established Evidence',
        fieldEvidenceItem: 'Object or Established Fact',
        phEvidenceItem: 'Cracked wax seal on the dispatch',
        fieldEvidenceMeaning: 'Dramatic Weight / Implication',
        phEvidenceMeaning: 'The letter was read before delivery',

        modalAddQuestion: 'Record Unresolved Question',
        fieldQuestionText: 'Open Dramatic Question',
        phQuestionText: 'Why did Adrian deliberately lose the opening hand?',

        modalPreviewTitle: 'Outlet Token Budget & Prompt Inspector',
        previewEmpty: '(0 tokens — ledger is currently empty, nothing is injected into chat.)',
        tokSummaryTitle: 'Outgoing Outlet Footprint (<actave_fiction_advise>)',
        tokSummaryExact: 'exact ST tokenizer',
        tokSummaryEst: 'estimated BPE',
        tokSummaryUnlimited: 'no cap',
        tokTrimmedNote: '✦ Auto-trimmed older secondary items to stay within your {max} tok cap.',
        tokBackstageReassurance: 'Sealed plot arcs, brainstorm pitches, swipe snapshots, and off-stage events stay in metadata (0 tokens in chat).',
        tokSecScene: 'Scene & Timeline Anchor',
        tokSecKnowledge: 'NPC Knowledge & Blind Spots',
        tokSecWeb: 'Character Relations',
        tokSecIntel: 'Facts & Open Questions',
        tokSecBrief: 'Active Stage Cue',
        tokControlsTitle: '✦ Token Economy Controls',
        chkCompactMode: 'Compact / Lean Outlet Format (~40% fewer tokens)',
        fieldOutletCap: 'Max Outlet Token Cap (0 = unlimited)',
        fieldMaxKnows: 'Max recent "Knows" per NPC in outlet',
        fieldPulseEvery: 'Background Auto-Sync Cadence',
        pulseEvery1: 'Every AI reply (1)',
        pulseEvery2: 'Every 2 AI replies (saves 50% worker calls)',
        pulseEvery3: 'Every 3 AI replies (saves 67% worker calls)',
        pulseEvery5: 'Every 5 AI replies (inline date stamp still 0-tok live)',
        modalImportJsonTitle: 'Import Story Ledger JSON',
        toastStateImported: 'Story ledger imported.',
        toastInvalidJson: 'Invalid JSON: {msg}',
        modalResetTitle: 'Wipe Chat Ledger',
        modalResetBody: 'Clear all plot arcs, character knowledge, and scene state for this chat only?',

        toastWriteIdeaFirst: 'Write at least one sentence on the desk first.',
        toastArcDrafted: 'Plot arc "{title}" structured and placed on the ledger.',
        toastProposalAccepted: 'Arc placed into Plot Arcs.',
        toastModelsFound: 'Models retrieved: {count}',
        toastModelsError: 'Failed to retrieve models: {msg}',
        toastSpecifyModel: 'Specify a Model ID first (e.g., google/gemini-2.5-flash).',
        toastConnSaved: 'Connection saved.',
        toastSaveError: 'Save failed: {msg}',
        toastTestingConn: 'Pinging {name}…',
        toastConnOk: 'Response received: {reply}',
        toastConnErr: 'Connection failed: {msg}',
        modalDeleteConnTitle: 'Delete Saved API Connection',
        modalDeleteConnBody: 'Remove this connection preset and purge its server-side secret key?',

        // v1.5.0: Extensions Drawer Control Center & Editable Prompts
        btnHeaderApi: '⚙ API',
        btnHeaderApiHint: 'Open API connections, task routing, and editable worker prompts in the SillyTavern Extensions panel',
        extSecApi: 'API Connections & Task Routing',
        extSecPrompts: 'Worker System Prompts (Editable)',
        extSecGeneral: 'General & Prompt Injection',
        extSecHowItWorks: 'How Generation Works',
        fieldContextMsgs: 'Chat Messages Read',
        btnConfirmDeleteInline: 'Confirm Delete?',

        promptEditorIntro: 'These are the exact system prompts sent to the API when generating arcs, syncing scenes, or calibrating pacing. Edit them freely — input context and the required JSON response schema are appended automatically.',
        promptBadgeDefault: 'Default',
        promptBadgeCustom: 'Modified',
        btnResetPrompt: '↺ Reset to Default',
        viewJsonSchemaSummary: 'Show attached JSON output schema (automatic)',
        toastPromptReset: 'System prompt restored to default.',
        toastOpenedExtSettings: 'Opened API & Prompt settings in the Extensions drawer.',

        promptPulseTitle: '1. Scene Sync (Pulse Worker)',
        promptPulseDesc: 'Runs after AI replies (or via "Scene Sync"). Updates scene time/place, character blind spots, and checks whether a setup detail appeared.',
        promptPulseTokens: 'Placeholders: {{user}}, {{char}}, {{lang_rule}}',

        promptDirectorTitle: '2. Stage Director (Dramaturgy Worker)',
        promptDirectorDesc: 'Runs on scene shifts (or via "Dramaturgy"). Calibrates pacing (Drift / Arc / Aftermath), off-stage NPCs, arc phases, and writes one spoiler-free stage cue.',
        promptDirectorTokens: 'Placeholders: {{user}}, {{char}}, {{lang_rule}}, {{auto_arcs_rule}}',

        promptDecomposeTitle: '3. Playwright\'s Desk — Draft Plot Arc',
        promptDecomposeDesc: 'Runs when clicking "Draft Plot Arc" or "Draft & Surprise Me". Turns your raw premise into a multi-scene arc with an opening setup cue.',
        promptDecomposeTokens: 'Placeholders: {{user}}, {{char}}, {{lang_rule}}, {{mode_rule}}',

        promptBrainstormTitle: '4. Playwright\'s Desk — 3 Pitches & Hidden Arc',
        promptBrainstormDesc: 'Runs when clicking "3 Pitches" or "+ Hidden AI Arc". Proposes new plot arcs grounded in cast psychology and blind spots.',
        promptBrainstormTokens: 'Placeholders: {{user}}, {{char}}, {{lang_rule}}, {{count}}, {{blind_note}}',

        pipeStep1Title: '1. Outgoing Block (<actave_fiction_advise>)',
        pipeStep1Body: 'Before each character reply in chat, the extension injects the current Scene State, Epistemic Firewall, and ONE spoiler-safe Stage Direction into the main prompt (via {{actave_advise}}, {{outlet::ActaveAdvise}}, or automatic In-Chat Depth). Secret payoffs remain hidden from the prose model until an arc reaches Ready.',
        pipeStep2Title: '2. Scene Sync (Worker #1 — Pulse)',
        pipeStep2Body: 'After the character replies, Scene Sync reads the last few messages and returns JSON updating location/time, who knows or misbelieves what, whether the scene shifted, and whether a planned setup landed (max 1 setup per scene).',
        pipeStep3Title: '3. Dramaturgy (Worker #2 — Stage Director)',
        pipeStep3Body: 'Triggered ONLY when a scene shifts, timeskips, hits climax/stagnation, or an arc changes phase (never wasted on every line of dialogue). Updates pacing, off-stage NPC motion, and prepares the next stage cue.',
        pipeStep4Title: '4. Playwright\'s Desk (Worker #3 — On Demand)',
        pipeStep4Body: 'Called only when you click generation buttons on the Playwright\'s Desk or "+ Hidden AI Arc" to design new plot arcs.',
    },

    ru: {
        brandTitle: "Actave's Fiction Advise",
        brandShort: "Actave's Advise",
        dragHint: 'Потяни за шапку, чтобы переместить окно',
        resizeHint: 'Потяни за уголок, чтобы изменить размер окна (двойной клик — сбросить размер)',
        closeHint: 'Свернуть окно в аккуратную закладку (Esc)',
        pillHint: "Нажми, чтобы раскрыть окно Actave's Fiction Advise (можно перетаскивать)",
        wandHint: "Открыть или свернуть окно Actave's Fiction Advise",
        langToggleHint: 'Переключить язык интерфейса (English / Русский)',

        // Header controls
        shieldOn: '✦ Защита от спойлеров',
        shieldOff: '✧ Соавтор',
        shieldHint: 'Переключить защиту от спойлеров (скрыть нераскрытые развязки) или режим Соавтора (полный доступ ко всем полям)',
        tokUnit: 'ток.',
        headerTokPill: '⚡ {prefix}{count} ток.',
        headerTokHint: 'Сколько токенов сейчас уходит в аутлет {{actave_advise}} / {{outlet}} с каждым ответом. Открывает инспектор токенов отдельным окном поверх основного — с разбивкой и настройками экономии. Повторный клик закрывает его.',
        secTokOutlet: '⚡ {count} ток. в аутлет',
        secTokOff: 'откл. в аутлете (0 ток.)',
        secTokBackstage: '0 ток. в чат · за кулисами',
        btnUndo: '↶',
        btnUndoHint: 'Откатить последнее изменение хроники или шаг сверки',
        btnSyncScene: 'Сверить сцену',
        btnSyncSceneHint: 'Инкрементальная (дельта) сверка последних реплик: дописывает изменения времени, места и знаний NPC, не стирая старые данные и не перегенерируя сюжетные арки',
        btnSyncCastOnly: '↻ сверить только знания',
        btnSyncCastOnlyHint: 'Обновить ТОЛЬКО знания, слепые зоны и отношения персонажей — без изменения даты, локации и сюжетных арок',
        btnSyncSceneOnly: '↻ сверить время и сцену',
        btnSyncSceneOnlyHint: 'Обновить ТОЛЬКО дату/время, локацию, участников сцены и факты — без изменения знаний NPC и сюжетных арок',
        btnDramaturgy: 'Драматургия',
        btnDramaturgyHint: 'Пересчитать темп повествования, события за кадром, фазы сюжетных арок и задачу на следующую сцену',

        // Tabs
        tabArcs: 'Сюжетные арки',
        tabKnowledge: 'Персонажи и знания',
        tabScene: 'Сцена и хроника',
        tabDesk: 'Стол драматурга',
        tabSettings: 'API и настройки',

        // Statuses & Phases
        statusReady: 'Готово',
        statusErrorPrefix: 'Сбой',
        statusBusyPulse: '✦ Сверка изменений в сцене…',
        statusBusyPulseCast: '✦ Обновление знаний и отношений NPC…',
        statusBusyPulseScene: '✦ Обновление хронологии и локации…',
        statusBusyDirector: '✦ Расчёт драматургии: {reason}…',
        statusBusyDirectorManual: '✦ Обновление драматургии и арок…',
        statusBusyDecompose: '✦ Разбор идеи по этапам арки…',
        statusBusyBlind: '✦ Создание скрытой сюжетной арки…',
        statusBusyBrainstorm: '✦ Подготовка трёх вариантов арок…',
        statusBusySceneDraft: '✦ Собираю карточку сцены…',
        statusBusyBriefRepair: '✦ Бриф проигнорирован — переписываю строго по правилам автора…',
        statusUpdateFailed: 'Ошибка обновления',
        statusBusyToast: 'Уже выполняется фоновый запрос. Если он завис — нажми ⏹ Отменить в шапке окна.',
        sceneWord: 'Сцена',

        pacing_drift: 'Ровный темп',
        pacing_arc: 'Развитие сюжета',
        pacing_aftermath: 'Передышка',

        phase_dormant: 'В запасе',
        phase_seed: 'Закладка',
        phase_pressure: 'Напряжение',
        phase_ready: 'К развязке',
        phase_resolved: 'Завершена',

        momentum_continuous: 'Сцена продолжается',
        momentum_scene_shift: 'Смена сцены',
        momentum_timeskip: 'Таймскип',
        momentum_climax: 'Кульминация',
        momentum_stagnation: 'Застой',

        reasonManualDirector: 'Ручной запуск драматургии',
        reasonSceneShift: 'Переход к Сцене #{num}',
        reasonTimeskip: 'Ход времени в мире (Сцена #{num})',
        reasonStagnation: 'Сцена буксует — подбор сдвига',
        reasonBootstrap: 'Первичная настройка темпа истории',

        // Tab 1: Plot Arcs & Active Cue
        briefHeader: 'Задача на сцену · {mode}',
        briefMode_breathe: 'Спокойный темп',
        briefMode_seed: 'Закладка детали',
        briefMode_pressure: 'Нарастание напряжения',
        briefMode_payoff: 'Развязка',
        briefMode_nudge: 'Лёгкий сдвиг',
        cyclePacingHint: 'Нажми, чтобы переключить или закрепить темп (Авто / Ровный темп / Развитие сюжета / Передышка)',
        forceBreatheBtn: 'сбросить задачу',
        forceBreatheHint: 'Убрать активную подводку и оставить спокойный ход сцены',
        briefMaskedText: 'Подводка активна. В промпт передана только нейтральная фоновая деталь без спойлеров — сама развязка скрыта до готовности арки.',
        briefDefaultBreathe: 'Спокойный эпизод без форсирования сюжета. Сцена идёт своим чередом: живой диалог и текущая ситуация без искусственных вторжений и новых крючков.',
        labelOpportunityWindow: 'Условие в сцене',
        labelSubtleCue: 'Текущая деталь-намёк',
        labelPayoffTrigger: 'Условие развязки',
        confirmedSetupsSummary: 'Подтверждённые предпосылки по сценам ({count})',
        starsTitle: 'Подтверждённые предпосылки по сценам: {done} из {req}',

        sectionArcsTitle: '✦ Сюжетные арки',
        btnNewArc: '+ новая арка',
        btnHiddenAiArc: '+ скрытая арка ИИ',
        btnHiddenAiArcHint: 'Поручить ИИ создать одну скрытую сюжетную арку под защитой от спойлеров',
        emptyArcs: 'Активных сюжетных арок пока нет. Создай арку вручную, сгенерируй варианты во вкладке «Стол драматурга» или нажми «Драматургия».',
        resolvedArcsSummary: '✦ Завершённые арки ({count}) ── .✦',
        unnamedArc: 'Арка без названия',
        maskedArcFallback: 'Скрытая арка {roman}',
        maskedArcBody: 'Детали развязки скрыты защитой от спойлеров, пока по сценам набираются предпосылки.',

        actEdit: 'править',
        btnEditScene: 'править сцену',
        modalEditScene: 'Правка полей сцены',
        modalNewCast: 'Добавить персонажа в сцену',
        modalEditCast: 'Правка: {name}',
        modalNewOffStage: 'Добавить ход за сценой',
        modalEditOffStage: 'Правка хода за сценой',
        modalEditFact: 'Правка установленного факта',
        modalEditQuestion: 'Правка открытого вопроса',
        sceneEditorHint: 'В этой вкладке всё только для чтения — правки идут через это окно. Поля с 🔒 фоновые воркеры не перезаписывают.',
        lockedFieldNote: 'Поле закреплено: фоновые воркеры его не перезаписывают.',
        toastSceneUpdated: 'Поля сцены сохранены.',
        extSecLore: 'Лорбуки и World Info',
        chkLoreEnabled: 'Передавать воркерам активные лорбуки',
        fieldLoreBooks: 'Какие книги читать',
        loreBooksHint: 'Эти галочки всегда правят один список, и строка выше говорит какой: закрепление этого чата или общий выбор. Закрепите чат, чтобы у него были свои книги: привязка едет вместе с файлом чата, и новый чат её не наследует. Незакреплённые чаты идут за общим выбором, а если и там пусто — за теми книгами, которые SillyTavern и так держит активными.',
        fieldLoreBudget: 'Бюджет лора (токенов)',
        fieldLoreStatus: 'Последний дайджест',
        loreHelp: 'Сами по себе воркеры World Info не видят — он уходит только писательской модели. Когда включено, каждый фоновый запуск получает дайджест активных книг (лор мира, досье NPC, сводки MemoryBook), отсортированный по релевантности и ограниченный бюджетом. Именно это не даёт дельтам воркеров противоречить устоявшемуся канону.',
        loreStatusOff: 'выключено',
        loreStatusNone: 'книги не найдены',
        loreStatusLine: '{books} · записей: {entries} ({const} пост. / {key} ключ / {vec} вект.) · ⚡ {tokens} ток.',
        loreNoBooks: 'Лорбуков не найдено',
        btnLoreBooksAll: 'выбрать все',
        btnLoreBooksClear: 'убрать выбор',
        loreBooksAuto: 'авто — ничего не выбрано',
        loreBooksChosen: 'выбрано: {count} из {total}',
        btnLoreChatPin: 'закрепить за чатом',
        btnLoreChatUnpin: 'отвязать от чата',
        loreChatScopeChat: 'этот чат: закреплено книг — {count}',
        loreChatScopeChatEmpty: 'этот чат: намеренно без книг',
        loreChatScopeInherit: 'этот чат: наследует общий выбор',
        loreChatScopeAuto: 'этот чат: авто',
        loreBooksPinnedNone: 'закреплено: книг нет — так и задумано',
        loreScopeEditingChat: 'галочки выше правят закрепление ТОЛЬКО этого чата',
        loreScopeEditingGlobal: 'галочки выше правят общий выбор — его наследуют все незакреплённые чаты',
        btnLoreChatPinHint: 'Зафиксировать текущий выбор за этим файлом чата',
        lorePinNeedsChat: 'Сначала отправьте первое сообщение — у несохранённого чата негде хранить закрепление',
        loreSource_chat: 'выбор чата',
        loreSource_global: 'общий выбор',
        loreSource_auto: 'авто',
        toastLoreChatPinned: '📌 Книг закреплено за этим чатом: {count}',
        toastLoreChatUnpinned: 'Чат отвязан — снова работают общий выбор или авто',
        toastLoreChatPinFailed: 'Не удалось записать в метаданные чата',
        toastLoreChatUnpinFailed: 'Не удалось снять закрепление',
        toastLoreNoChat: 'Чат ещё не сохранён — отправьте первое сообщение и закрепите',
        toastLorePinNoBooks: 'Нечего закреплять: сначала отметьте хотя бы одну книгу',
        ctxLore: 'Лор-контекст',
        extSecDossier: 'Досье персонажа и юзера',
        dossierIntro: 'То, что воркеры знают о двух людях в истории. Без этого они видят только леджер и догадываются обо всём остальном.',
        chkIncludeCharCard: 'Передавать карточку персонажа (описание / характер / сценарий)',
        chkIncludeUserPersona: 'Передавать описание персоны юзера',
        fieldCharNote: 'Твои заметки о {{char}}',
        phCharNote: 'например: она никогда не произносит имя отца вслух; устав, говорит короткими обрывками; в таможню не войдёт.',
        phUserNote: 'например: протагонист — заезжий писарь с хромотой и поддельным паспортом; скрывает это от всех.',
        charNoteHint: 'Уходит всем воркерам дословно, выше текста карточки — для того, что карточка забыла, и для жёстких рамок.',
        fieldUserNote: 'Твои заметки о {{user}}',
        userNoteHint: 'То же для протагониста — кто он, что скрывает, как к нему обращаются.',
        noteScopeShared: 'общая',
        noteScopeChat: 'этот чат',
        noteScopeCharacter: 'этот персонаж',
        noteScopeHint_chat: 'Хранить заметку в открытом чате. Она действует только здесь и не переезжает в другие чаты.',
        noteScopeHint_character: 'Хранить заметку в карточке персонажа — она записывается прямо в карточку и действует во всех чатах с этим персонажем.',
        noteScopeHint_shared: 'Хранить заметку в настройках расширения. Она действует во всех чатах со всеми персонажами.',
        noteScopeNeedsChat: 'Этот чат ещё не сохранён — заметке пока некуда записаться. Отправьте одно сообщение и повторите.',
        noteScopeNeedsCharacter: 'Сейчас персонаж не открыт. Выберите персонажа в списке — заметка хранится в его карточке.',
        toastNoteCardSaveFailed: 'Не удалось записать заметку в карточку персонажа — она сохранится только до конца сеанса.',
        noteSourceChat: 'заметка этого чата',
        noteSourceCharacter: 'заметка персонажа',
        noteSourceShared: 'общая заметка',
        noteSourceNone: 'ничего — заметка пуста во всех областях',
        noteActiveLine: 'Сейчас действует: {source}. Побеждает самая конкретная заполненная заметка: этот чат → этот персонаж → общая.',
        fieldDossierStatus: 'Что уходит сейчас',
        dossierStatusLine: 'персонаж: {char} ток. · юзер: {user} ток. · уходит целиком',
        dossierEmpty: 'пусто — воркеры идут без досье',
        dossierHelp: 'Досье — блок только для воркеров: он никогда не попадает в промпт чата и ничего не стоит в аутлете. Карточка персонажа, персона и твои заметки уходят целиком, без обрезки. Если карточка слишком велика для воркера — отключи её тумблером выше. Воркер «Сверить сцену» получает то же полное досье, что и остальные.',
        ctxDossier: 'Досье персонажа',
        fieldLoreMode: 'Как отбирать записи',
        loreModeRelevance: 'Релевантность — ранжировать всю книгу по сцене',
        loreModeStrict: 'Строго — только записи, которые активировала бы сама SillyTavern',
        loreModeAll: 'Вся книга — не проверять активацию, брать всё',
        loreModeHint: '«Релевантность» и «Строго» читают активацию из самой записи (постоянная / ключи / селективная логика). У векторных записей нет собственного сканирования по ключам, поэтому они сопоставляются по своим ключам.',
        chkLoreIncludeVector: 'Брать векторные записи (сопоставляя по их ключам)',
        chkIncludeHidden: 'Скрытые сообщения доходят до воркеров',
        includeHiddenHint: 'Сообщения narrator, system и comment внутри недавнего хвоста уходят воркерам строками [hidden:тип]. Служебный шум (slash-команды, справка) отбрасывается всегда.',
        labelBriefCheck: 'сверка с брифом:',
        sceneDraftTitle: 'Стол сцен',
        sceneDraftBadge: 'твой бриф → карточка сцены',
        fieldSceneBrief: 'Сцена твоими словами',
        fieldSceneDraftCount: 'Сколько вариантов',
        sceneDraftCount1: 'один вариант',
        sceneDraftCount3: 'три варианта',
        sceneDraftModalTitle: 'Стол сцен',
        btnOpenSceneDrafts: 'стол сцен',
        btnOpenSceneDraftsHint: 'Открыть стол сцен: опиши, что хочешь увидеть, и воркер заполнит карточку',
        sceneDraftIntro: 'Опиши, что ты на самом деле видишь в этой сцене — место, погоду, то, что должно быть на столе. Воркер превратит это в заполненную карточку сцены, а не придумает свою.',
        sceneDraftHint: 'Твой бриф важнее леджера: место, время и замысел сохраняются, воркер только оттачивает формулировки.',
        phSceneBrief: 'например: дождь на пристани, письмо всё ещё запечатано, Ария молчит об отце…',
        btnDraftScene: 'собрать сцену',
        btnDraftSceneVariants: '3 варианта',
        sceneDraftResultsTitle: 'Варианты сцены',
        sceneDraftUntitled: 'Предложенная сцена',
        btnApplySceneDraft: 'применить в леджер',
        btnApplyDraftWithCue: 'применить + задача на сцену',
        toastSceneDraftReady: '✓ Вариантов сцены: {count} — выбери один',
        toastSceneDraftApplied: '✓ Карточка сцены обновлена по твоему брифу',
        toastSceneDraftAppliedCue: '✓ Карточка сцены и задача на сцену обновлены',
        toastSceneDraftEmpty: 'Воркер не вернул пригодного варианта сцены',
        promptSceneDraftTitle: '5. Стол сцен — карточки сцены из брифа',
        promptSceneDraftDesc: 'Вызывается кнопками «собрать сцену» и «3 варианта» на вкладке сцены. Превращает твоё описание сцены в заполненную карточку.',
        promptSceneDraftTokens: 'Плейсхолдеры: {{user}}, {{char}}, {{lang_rule}}, {{lore_block}}',
        actPause: 'пауза',
        actResume: 'возобновить',
        actMarkSetup: '+ предпосылка',
        actMarkSetupHint: 'Вручную засчитать сработавшую предпосылку в текущей сцене',
        actUnlockPayoff: 'к развязке',
        actUnlockPayoffHint: 'Сразу перевести арку в готовность и передать развязку в промпт',
        actResolve: 'завершить',
        actReopen: 'вернуть в работу',
        actDelete: 'удалить',

        // Tab 2: Cast & Knowledge
        sectionFirewallTitle: '✦ Знания и слепые зоны NPC',
        btnAddCharacter: '+ персонаж',
        emptyKnowledge: 'Список знаний пока пуст. Нажми «Сверить сцену» или «↻ сверить только знания», чтобы зафиксировать, кто из NPC что знает и чего не видел.',
        badgeInScene: 'в сцене',
        badgeOffScene: 'за кадром',
        labelKnows: 'Знает',
        labelBlindTo: 'Не знает',
        labelFalseBelief: 'Заблуждение',
        labelAgenda: 'Мотив',
        maskedCount: 'скрыто защитой от спойлеров ({count})',
        maskedSingle: 'скрыто защитой от спойлеров',

        sectionWebTitle: '✦ Отношения персонажей',
        btnAddRelation: '+ связь',
        recentShiftsPrefix: 'Недавние сдвиги:',
        emptyWeb: 'Связи и отношения заполнятся после первой сверки.',

        // Tab 3: Scene & Ledger
        sceneCardTitle: '✦ Состояние сцены · {roman} ── .✦',
        btnNextScene: '+ след. сцена',
        btnNextSceneHint: 'Вручную переключить номер следующей сцены',
        fieldDateTime: 'Календарная дата и время',
        phDateTime: '14 ноября 1894, среда · 21:40 (вечер)…',
        fieldLocation: 'Точная локация',
        phLocation: 'Особняк Сейблов, кабинет на 2-м этаже…',
        lockFieldHint: 'Закрепить поле, чтобы авто-сверка не перезаписывала введённое значение',
        lockedBadge: 'закреплено',
        fieldAtmosphere: 'Обстановка',
        phAtmosphere: 'Приглушённый свет лампы, сдержанный разговор…',
        fieldGenreFocus: 'Жанровый фокус',
        fieldPresentCast: 'Участники в сцене',

        sectionOffStage: '✦ События за кадром (макс. 2)',
        emptyOffStage: 'Активных действий за кадром сейчас нет.',
        offStageMaskedTag: 'За кадром',
        offStageMaskedBody: 'Отсутствующие персонажи действуют вне сцены (скрыто защитой от спойлеров).',

        sectionEvidence: '✦ Установленные факты и открытые вопросы',
        btnAddFact: '+ факт',
        btnAddQuestion: '+ вопрос',
        emptyEvidence: 'Значимые факты, улики и открытые вопросы истории собираются здесь.',
        labelFact: 'Факт',
        labelQuestion: 'Вопрос',

        toastUndone: 'Возвращено предыдущее состояние хроники.',
        btnExportJson: 'экспорт json',
        sectionLedgerData: 'Данные хроники',
        extSecDiagnostics: 'Диагностика и журнал действий',
        logCount: 'записей: {count}',
        logIntro: 'Здесь записывается каждый вызов воркера, каждая запись хроники и каждое решение о сверке с чатом — только размеры и идентификаторы, без текста промптов и без ключей API. Если прогон сорвался, экспортируйте журнал: причину будет видно, а не придётся угадывать.',
        btnExportLog: 'экспорт журнала (json)',
        btnExportLogText: 'экспорт журнала (txt)',
        btnViewLog: 'обновить записи',
        btnClearLog: 'очистить журнал',
        modalClearLogTitle: 'Очистить журнал действий?',
        modalClearLogBody: 'Записанная история сессии будет удалена. Чат, хроника и настройки не затрагиваются.',
        toastLogCleared: 'Журнал действий очищен.',
        toastLogExported: 'Журнал сохранён как {filename}',
        toastLogExportFailed: 'Не удалось сохранить журнал — браузер заблокировал скачивание.',
        logEmpty: 'Пока пусто. Запустите «Сверить сцену» или «Драматургию» и вернитесь сюда.',
        btnImportJson: 'импорт json',
        btnResetChat: 'очистить хронику чата',

        // Tab 4: Playwright's Desk
        deskCardTitle: '✦ Стол драматурга · Конструктор арок ── .✦',
        deskIntro: 'Опиши идею сюжетной линии в свободной форме. Воркер разложит её на скрытую финальную развязку (она не попадёт в промпт раньше времени) и первую нейтральную деталь-предпосылку для ближайшей сцены.',
        phDeskIdea: 'Например: в шкатулке на каминной полке двойное дно, и Адриан подозревает, что письмо внутри предназначалось не ему (или укажи пожелания для генерации 3 вариантов)…',
        fieldSetupScenes: 'Сцен подготовки до развязки',
        btnDraftArc: '✦ Собрать арку',
        btnSurpriseArc: '✦ Собрать со скрытым финалом',
        btnSurpriseArcHint: 'Достроить неожиданный поворот по твоей идее и сразу скрыть его под защитой от спойлеров',
        btnThreePitches: '3 варианта арок',
        btnBlindTwist: 'Тайный поворот по чату',
        proposalsTitle: '✦ Предложенные варианты арок',
        btnClearProposals: 'очистить',
        scenesCountSuffix: '{count} сцен',
        labelFirstSetup: 'Первая деталь',
        btnAcceptProposal: '✦ добавить в арки',

        // Tab 5: API & Settings
        prefsCardTitle: '✦ Автоматика, язык и подача в промпт ── .✦',
        chkAutoPulse: 'Авто-сверка сцены после ответа ИИ',
        chkAutoDirector: 'Авто-режиссура на смене сцен',
        chkAutoHooks: 'Разрешить Актаве закладывать скрытые арки',
        // v1.8.0: управление генерацией, стриминг и изоляция чатов
        sectionGenerationControl: 'Управление генерацией',
        sectionAutoCadence: 'Автоматический ритм',
        fieldGenerationMode: 'Кто запускает генерацию',
        mode_auto: '⚙ Авто',
        mode_manual: '✎ Вручную',
        mode_off: '⏸ Выкл',
        mode_autoLong: 'Авто — воркеры запускаются сами',
        mode_manualLong: 'Вручную — сначала спросить меня (подсказка в один клик)',
        mode_offLong: 'Выкл — только мои кнопки и слэш-команды',
        generationModeHint: 'Авто тратит токены после каждого ответа. В ручном режиме ничего не генерируется само: в шапке окна появляется подсказка «Сверка доступна», и вы решаете, когда её запустить (штамп [Дата · Время · Локация] всё равно считывается бесплатно). Выкл полностью отключает фоновые вызовы — кнопки в окне и /afa-pulse продолжают работать.',
        fieldStreaming: 'Стриминг',
        streamOptOn: 'Вкл — читать токены на лету',
        streamOptOff: 'Выкл — ждать полный ответ',
        streamFollowGlobal: 'Как в общих настройках',
        streamOn: 'Вкл',
        streamOff: 'Выкл',
        streamingHint: 'Стриминг читает токены воркера по мере поступления (видно в строке статуса). Работает для Connection Profile и сохранённых API; путь «текущий API SillyTavern» использует generateRaw() и флаг игнорирует.',
        pendingAdviceBtn: 'Сверка доступна',
        pendingAdviceHint: 'Для этого ответа ждёт ручная сверка сцены. Нажмите, чтобы запустить.',
        cycleModeHint: 'Клик переключает режим генерации по кругу: Авто → Вручную → Выкл',
        toastModeChanged: 'Режим генерации: {mode}',
        toastStaleDiscarded: 'Отменено: чат или ответ сменились, пока модель отвечала. Ничего не записано.',
        statusStreaming: 'поток… {count} симв.',
        isolationNote: 'Изоляция чатов работает всегда: у каждого файла чата своя хроника, а ответ воркера, пришедший уже после смены персонажа/чата или перегенерации, отбрасывается и не сохраняется.',
        // v1.8.1: отчёт о генерации, отмена и монитор контекста
        cancelBtn: 'Отменить',
        cancelHint: 'Прервать текущий запрос воркера и снять блокировку занятости',
        toastCancelled: 'Генерация отменена. Ничего не записано.',
        toastSyncDone: '✓ Сверка прошла успешно — {summary}',
        toastDirectorDone: '✓ Постановка обновлена — {summary}',
        toastSyncFailed: 'Сверка не удалась: {msg}',
        toastPromptCleared: 'Блок в промпте очищен. Следующий ответ уйдёт без контекста Актаве — пока не сделаете сверку снова.',
        toastChatLedgerWiped: 'Хроника этого чата очищена (арки, персонажи, сцена, снимки, отмены).',
        toastForeignPurged: 'Удалено остатков других чатов: {count}.',
        statusWatchdog: 'Воркер слишком долго не отвечал — блокировка снята автоматически. Попробуйте снова или нажмите ⏹ Отменить.',
        diffScene: 'сцена {from} → {to}',
        diffLocation: 'локация: {value}',
        diffDateTime: 'время: {value}',
        diffNpcs: 'персонажей {count} ({delta})',
        diffIntel: 'фактов {delta}',
        diffArcs: 'арок {delta}',
        diffMomentum: 'динамика: {value}',
        diffPacing: 'темп: {value}',
        diffNoChanges: 'поля не изменились (состояние подтверждено)',
        ctxBtn: 'Контекст',
        ctxBtnHint: 'Открывает монитор контекста отдельным окном поверх этого: что держит этот чат, сохранённая хроника, блок в промпте, остатки других чатов. Повторный клик закрывает его.',
        ctxLoreTraceTitle: 'Записи лорбуков, поднятые расширением',
        ctxLoreTraceExplain: 'Последний отбор в этом чате. При запуске фонового воркера эти записи идут ВОРКЕРАМ, не напрямую в основной промпт SillyTavern. ↻ проверит книги без запроса к модели; перед следующим запуском воркер проверит их ещё раз.',
        ctxLoreDifferent: 'Этот лор относится к фоновым воркерам. Для писательской модели SillyTavern отбирает World Info отдельно — этот экран не доказывает, что получила она.',
        ctxLoreSourceLabel: 'Источник выбора книг',
        ctxLoreBooksLabel: 'Прочитанные книги',
        ctxLoreNoBooks: 'не найдены',
        ctxLoreModeLabel: 'Режим записей',
        ctxLoreTotalsLabel: 'Прочитано → подошло → взято',
        ctxLoreTotals: '{read} → {candidates} → {used} · ~{tokens}/{budget} ток.',
        ctxLoreActivated: 'ключ / постоянная запись сработали',
        ctxLoreRanked: 'выбрано по релевантности (ключ не сработал)',
        ctxLoreTruncated: 'текст сокращён',
        ctxLoreKeysHit: 'совпавшие ключи: {keys}',
        ctxLoreNoKeyHit: 'совпавших ключей нет (сцена / имя)',
        ctxLoreExcluded: 'Не подошли по ключам (или нужен векторный поиск): {count}',
        ctxLoreNoKeys: 'нет ключей',
        ctxLoreOmitted: 'Кандидаты, не вошедшие из-за лимита: {count}',
        ctxLoreScan: 'Проверить книги сейчас',
        ctxLoreManual: 'проверка без отправки',
        ctxLoreWorker: 'отбор для воркера',
        ctxLoreNever: 'ещё не проверялось',
        ctxLoreNeverExplain: 'В этом чате ещё не было отбора. Нажмите «Проверить книги сейчас» или запустите фонового воркера.',
        ctxLoreNoEntries: 'В дайджест ничего не попало. Проверьте выбор книг, режим записей, ключи и лимит.',
        ctxLoreWhere: 'Полный список — в настройках расширения → «Лорбуки и World Info» → «Что подняло расширение».',
        extLoreTraceTitle: 'Что подняло расширение',
        loreTraceSummary: 'записей: {count} · {time} · {reason}',
        loreTraceMore: '…и ещё {count} (раскройте «кандидаты, не вошедшие» ниже)',
        loreScanDone: 'Прочитано: {read} · в дайджест вошло: {used} · ~{tokens} ток.',
        loreScanNoMatch: 'Прочитано: {read}, но ни одна запись не подошла к сцене — раскройте список и посмотрите ключи.',
        loreScanSkipped: 'Чат ещё загружался, проверить не удалось. Нажмите ещё раз.',
        loreScanFailed: 'Проверка не удалась: {error}',
        ctxTitle: 'Монитор контекста',
        ctxToggleHint: 'Открыть или закрыть окно контекста. Оно открывается поверх этого окна; ✕ или Esc закрывает его.',
        ctxDragHint: 'Тянуть, чтобы переместить · двойной клик возвращает окно поверх основного',
        ctxDetachedHint: 'поверх основного окна · ✕ или Esc закрывает',
        toastDisabled: 'Расширение выключено — включите его в панели расширений',
        ctxBindingTitle: 'Привязка к чату',
        ctxModeLine: 'режим {mode}',
        ctxFieldCharacter: 'Персонаж',
        ctxFieldChat: 'Файл чата',
        ctxFieldKey: 'Ключ хранилища',
        ctxFieldUpdated: 'Хроника обновлена',
        ctxFieldLastRun: 'Последняя сверка',
        ctxNoChatId: '(ещё не определён)',
        ctxStoredTitle: 'Что хранит расширение',
        ctxFieldScene: 'Сцена',
        ctxFieldDateTime: 'Хронология',
        ctxFieldArcs: 'Сюжетные арки',
        ctxFieldNpcs: 'Знания NPC',
        ctxFieldEdges: 'Связи',
        ctxFieldSnapshots: 'История',
        ctxFieldPending: 'Ожидает ручной сверки',
        ctxArcsValue: 'всего {total} · активных {active}',
        ctxSnapshotsValue: 'снимков {snaps} · отмен {undo}',
        ctxPendingYes: 'ждёт вашего клика',
        ctxPendingNo: 'нет',
        ctxPromptTitle: 'Что уходит в промпт чата',
        ctxBudgetLine: 'лимит {cap} ток.',
        ctxPromptExplain: 'Именно этот блок вставляется в следующий ответ. Всё остальное (арки, снимки, закадровые ходы) остаётся за кулисами за 0 токенов.',
        ctxForeignTitle: 'Хроники других чатов в этих метаданных',
        ctxForeignCount: 'найдено {count}',
        ctxForeignExplain: 'Эти блоки не принадлежат открытому чату. Они никогда не читаются, но их можно удалить, чтобы файл чата оставался чистым.',
        ctxForeignMeta: '{arcs} арок · {npcs} NPC · {snaps} сним.',
        ctxNoForeign: 'Чисто — ничего от других чатов здесь нет.',
        ctxPurgeForeign: 'Удалить все чужие хроники',
        ctxRefresh: 'Обновить',
        ctxClearPrompt: 'Очистить блок в промпте',
        ctxWipeCurrent: 'Очистить хронику этого чата',
        ctxWipeConfirm: 'Нажмите ещё раз для подтверждения',
        ctxNeverRun: 'ни разу',
        ctxRole_pulse: 'Сверка сцены',
        ctxRole_director: 'Режиссёр',
        ctxRole_workshop: 'Стол драматурга',
        // v1.9.0: генерация арок из вкладки, редактируемый блок промпта
        btnArcDirector: 'развить арки',
        btnArcDirectorHint: 'Запускает Режиссёра только по сюжетным аркам: двигает фазы арок, выбирает следующую ненавязчивую деталь и пишет задачу на сцену (знания персонажей не трогает)',
        fieldCustomInjection: 'Заметки автора в аутлете',
        customInjectionHint: 'Блок выше собирается автоматически из хроники (сцена, персонажи, факты, задача на сцену). А эти строки — ВАШИ: они дословно добавляются внутрь <actave_fiction_advise> в каждом ответе. Редактируйте здесь или в Инспекторе аутлета (⚡ ток.) — это одна и та же настройка, «подвязывать» ничего не нужно.',
        phCustomInjection: 'напр. Весь диалог — в прошедшем времени. Серафина никогда не произносит слово «барьер» вслух.',
        tokSecCustom: 'Заметки автора',
        // v1.10.0: полностью редактируемая «Сцена и хроника» + отдельная задача на сцену
        fieldSceneNumber: 'Номер сцены',
        fieldSceneMoodTags: 'Дополнительная заметка о сцене',
        phSceneNotes: 'Свободная заметка, хранится вместе со сценой (в промпт чата не уходит)',
        chronoHourShort: 'ч',
        chronoMinShort: 'мин',
        chronoDayShort: 'день',
        chronoMinusHour: 'На час назад',
        chronoPlusHour: 'На час вперёд',
        chronoEdit: 'правка',
        chronoChipHint: 'Быстрый взгляд: время и часть дня, разобранные из поля ниже',
        modalChronology: 'Редактирование хронологии',
        chronoFieldDate: 'Дата / день',
        chronoFieldTime: 'Время',
        chronoFieldPart: 'Часть дня',
        chronoFieldExtra: 'Дополнительно',
        chronoPartNone: '— нет —',
        phChronoDate: '14 ноября 1894, среда',
        phChronoExtra: 'необязательная заметка',
        chronoEditorHint: 'Заполненные поля собираются как «Дата · ЧЧ:ММ (часть дня) · дополнительно» — ровно в том формате, что пишет пресет, поэтому MemoryBooks продолжит работать.',
        chronoPreview: 'Результат',
        chronoPreviewEmpty: '(пусто)',
        toastChronoUpdated: 'Хронология: {value}',
        toastFieldLocked: 'Поле закреплено (🔒). Сначала снимите замок.',
        dayPart_morning: 'утро',
        dayPart_afternoon: 'день',
        dayPart_evening: 'вечер',
        dayPart_night: 'ночь',
        fieldCastName: 'Имя',
        phCastName: 'Серафина',
        fieldCastCondition: 'Состояние',
        phCastCondition: 'кружится голова, сбито дыхание',
        fieldCastStatus: 'Действие / поза',
        phCastStatus: 'на коленях у лежанки, выкручивает влажную ткань',
        fieldCastNotes: 'Заметка',
        phCastNotes: 'заметная деталь, которую стоит держать в кадре',
        btnAddCast: 'добавить персонажа',
        emptyPresentCast: 'В кадре пока никого. Добавьте персонажей, которые сейчас в сцене.',
        castUnnamed: 'без имени',
        btnAddOffScreen: 'добавить закадровое',
        offStageRevealToEdit: 'показать и править (спойлеры)',
        fieldOffWho: 'Кто',
        fieldOffDoing: 'Что делает',
        fieldOffConnection: 'Как это дойдёт до сцены',
        fieldOffHeat: 'Накал',
        offStageHeatLabel: 'накал',
        toastOffScreenLimit: 'Отслеживается максимум 2 закадровых линии — сначала удалите одну.',
        fieldQuestionWhy: 'Почему это важно',
        briefEmptyHint: 'Задачи на сцену пока нет. Сгенерируйте её кнопкой ✦ или напишите сами через ✎.',
        briefSourceManual: '✎ написано вручную',
        briefSourceDirector: '✦ от режиссёра',
        briefSourceNone: 'пусто',
        btnGenerateCue: 'сгенерировать задачу',
        btnGenerateCueHint: 'Запускает режиссёра только для задачи на сцену — арки, знания персонажей и закадровые ходы не меняются',
        btnEditCue: 'править задачу',
        btnEditCueHint: 'Написать или поправить задачу на сцену вручную',
        statusBusyCue: 'Пишу задачу на сцену…',
        reasonManualCue: 'Ручной запрос задачи на сцену',
        toastCueDone: 'Задача на сцену готова.',
        modalEditBrief: 'Редактирование задачи на сцену',
        briefFieldMode: 'Режим',
        briefFieldTarget: 'Целевая арка (необязательно)',
        briefNoTarget: '— без конкретной арки —',
        briefFieldInstruction: 'Инструкция для писателя',
        phBriefInstruction: 'Дай тишине продлиться; единственный звук — чайник. Не поднимай ставки на этом ходу.',
        briefFieldWindow: 'Когда это применимо',
        phBriefWindow: 'когда возникнет естественная пауза',
        briefEditorHint: 'Этот текст уходит в промпт как [STAGE CUE] уже в следующем ответе. Написанная вручную задача держится, пока её не заменит режиссёр или вы её не очистите.',
        toastBriefSaved: 'Задача на сцену сохранена.',

        fieldUiLang: 'Язык интерфейса',
        fieldStateLang: 'Язык записей хроники',
        langOptEn: 'English',
        langOptRu: 'Русский',
        langOptMatch: 'Под язык чата',
        langEffective: 'следующий прогон пишет по-{lang} — {source}',
        langSourceLock: 'жёсткий замок',
        langSourceLedger: 'язык уже задан хроникой',
        langSourceChat: 'взято из чата, в хронике языка ещё нет',
        langSourceFallback: 'ничего не определено, по умолчанию',
        langOfFields: 'из {count} заполненных полей',
        fieldInjectionMode: 'Подача в общий промпт',
        injOptAuto: 'Авто ({{actave_advise}} / {{outlet}} или глубина)',
        injOptDepth: 'Всегда на глубину чата (In-Chat Depth)',
        injOptMacro: 'Только макрос / Outlet ({{actave_advise}} или {{outlet}})',
        fieldOutletName: 'Имя Outlet ({{outlet::Имя}})',
        outletHelp: 'Работает напрямую и через {{actave_advise}}, и через {{outlet::{outlet}}} в Prompt Manager (а также внутри записей World Info с позицией Outlet без дублирования).',
        fieldDefaultSetups: 'Сцен подготовки по умолчанию',
        fieldInChatDepth: 'Резервная глубина (In-Chat Depth)',

        sectionApiRouting: '✦ Маршрутизация API по задачам',
        chkWorkerEnabled: 'включён',
        workerPulseTitle: 'Свидетель · Сверка сцены',
        workerPulseDesc: 'Беспристрастно фиксирует итог реплики: локацию, слепые зоны персонажей, сдвиги отношений и факт срабатывания предпосылки.',
        workerDirectorTitle: 'Драматург · Режиссура арок',
        workerDirectorDesc: 'Включается только на смене сцен, скачках времени или пробуксовке. Держит темп, закулисье и ремарку сцены без спойлеров.',
        workerWorkshopTitle: 'Стол драматурга · Разработка арок',
        workerWorkshopDesc: 'Конструирование по запросу: раскладывает твои идеи на фазы и предлагает новые сюжетные ходы.',
        fieldConnSource: 'Источник подключения',
        connModeActive: 'Текущее активное подключение чата',
        connModeProfile: 'Connection Profile из SillyTavern',
        connModeSaved: 'Сохранённое подключение расширения',
        fieldStProfile: 'Профиль SillyTavern',
        phSelectProfile: '— Выбери Connection Profile —',
        fieldSavedConn: 'Сохранённый пресет API',
        phSelectSaved: '— Выбери сохранённое подключение —',

        sectionSavedApis: '✦ Отдельные сохранённые API (серверный secrets.json)',
        btnNewConn: '+ добавить api',
        emptySavedApis: 'Здесь можно сохранить отдельную быструю модель (OpenRouter, Custom /v1, DeepSeek, Gemini, Claude) специально для закулисной работы трекеров. Ключи хранятся исключительно в серверном secrets.json Таверны.',
        keySavedBadge: 'ключ на сервере',
        keyRememberedBadge: 'ключ из SillyTavern',
        noKeyBadge: 'без ключа',
        errConnNoOwnKey: 'У подключения «{name}» нет своего API-ключа, поэтому его запросы уходят с ключом, который активен в SillyTavern, — то есть с ключом основного подключения. Впишите API-ключ этого сервиса в настройках подключения, и оно перестанет зависеть от того, какое подключение выбрано основным.',
        modelUnset: 'модель не указана',
        btnTestConn: 'проверить',

        connEditTitle: 'Редактирование подключения API',
        connNewTitle: 'Новое подключение API',
        fieldConnName: 'Название',
        fieldProvider: 'Провайдер',
        fieldBaseUrl: 'Base URL (OpenAI-совместимый /v1)',
        fieldApiKey: 'API-ключ',
        fieldApiKeySavedHint: '(уже сохранён — оставь пустым, чтобы не менять)',
        fieldModelId: 'ID модели',
        btnFetchModels: 'получить список моделей',
        btnCancel: 'Отмена',
        btnSave: 'Сохранить',
        btnClose: 'Закрыть',
        btnDelete: 'Удалить',
        btnImport: 'Импортировать',
        btnWipe: 'Очистить',
        btnSaveConn: 'Сохранить подключение',

        // ST Extensions Settings Panel
        extEnableCheckbox: "Включить Actave's Fiction Advise (всплывающее окно, фаервол знаний и драматургия)",
        extOpenWinBtn: '✦ Открыть окно',
        extResetPosBtn: 'Сбросить позицию окна',
        extPanelNote: "Сюжетные арки, защита от спойлеров, слепые зоны NPC, маршрутизация API и настройки {{actave_advise}} / {{outlet::{outlet}}} управляются прямо из всплывающего окна.",

        // Modals & Toasts
        modalEditArc: 'Редактирование сюжетной арки',
        modalNewArc: 'Новая сюжетная арка',
        fieldArcTitle: 'Название арки',
        phArcTitle: 'Двойное дно каминной шкатулки',
        fieldSecretPayoff: 'Скрытая развязка (не передаётся модели до готовности арки)',
        phSecretPayoff: 'Что именно вскроется, когда механизм сработает…',
        fieldCurrentCue: 'Текущая безопасная предпосылка для сцены (без спойлера)',
        phCurrentCue: 'Едва слышный стук под бархатной обивкой, когда шкатулку переставляют…',
        fieldOppWindowShort: 'Окно уместности предпосылки',
        phOppWindowShort: 'Когда кто-то касается каминной полки или берёт предмет в руки',
        fieldPayoffWindowShort: 'Условие финальной развязки',
        phPayoffWindowShort: 'Когда замок вскроют или припрут владельца прямым вопросом',
        fieldPhase: 'Стадия',
        fieldRequiredSetups: 'Нужно сцен с предпосылками до развязки',
        chkMakeActiveBrief: 'Поставить эту предпосылку активной ремаркой на следующий ответ',

        modalMarkSetupTitle: 'Зафиксировать сработавшую предпосылку',
        fieldMarkSetupPrompt: 'Какая деталь прозвучала в Сцене {roman}?',
        defaultManualSetup: 'Предпосылка отмечена вручную',

        toastPayoffUnlocked: 'Развязка арки «{title}» приведена в готовность для ближайшей сцены.',
        modalDeleteArcTitle: 'Удаление сюжетной арки',
        modalDeleteArcBody: 'Удалить эту сюжетную арку из хроники текущего чата?',
        toastBlindPlanted: 'Скрытая сюжетная арка заложена за кулисами под защитой от спойлеров.',

        modalEditChar: 'Знания и слепые зоны · {name}',
        modalNewChar: 'Добавить персонажа в фаервол знаний',
        fieldCharName: 'Имя персонажа',
        fieldCharKnows: 'Знает достоверно (через точку с запятой ;)',
        fieldCharBlind: 'Слепая зона — НЕ знает и не может угадать (;)',
        fieldCharFalse: 'Ложные убеждения и заблуждения (;)',
        fieldCharMotive: 'Скрытый расчёт / внутренний мотив',

        modalEditRel: 'Редактировать отношение',
        modalNewRel: 'Новое отношение между персонажами',
        fieldRelFrom: 'От кого',
        fieldRelTo: 'К кому',
        fieldRelBond: 'Роль / связь',
        phRelBond: 'Соперники за карточным столом',
        fieldRelAttitude: 'Текущее отношение',
        phRelAttitude: 'Холодная насмешливость',
        fieldRelTension: 'Напряжение / Доверие',
        phRelTension: 'Осторожное уважение, растущие подозрения',

        modalAddEvidence: 'Записать установленную деталь',
        fieldEvidenceItem: 'Предмет или установленный факт',
        phEvidenceItem: 'Треснувшая сургучная печать на пакете',
        fieldEvidenceMeaning: 'Драматический смысл / следствие',
        phEvidenceMeaning: 'Письмо читали до вручения адресату',

        modalAddQuestion: 'Записать открытый вопрос',
        fieldQuestionText: 'Неразрешённый вопрос истории',
        phQuestionText: 'Зачем Адриан намеренно сдал первую партию?',

        modalPreviewTitle: 'Бюджет токенов и инспектор аутлета',
        previewEmpty: '(0 токенов — хроника пока пуста, в промпт чата ничего не передаётся.)',
        tokSummaryTitle: 'Уходит в аутлет с ответом (<actave_fiction_advise>)',
        tokSummaryExact: 'точный токенизатор ST',
        tokSummaryEst: 'оценка BPE',
        tokSummaryUnlimited: 'без лимита',
        tokTrimmedNote: '✦ Второстепенные старые записи автоматически поджаты под лимит {max} ток.',
        tokBackstageReassurance: 'Сюжетные арки, черновики со Стола, история свайпов и события за кадром хранятся только в метаданных (0 токенов в чате).',
        tokSecScene: 'Сцена и хронология',
        tokSecKnowledge: 'Знания и слепые зоны NPC',
        tokSecWeb: 'Отношения персонажей',
        tokSecIntel: 'Факты и открытые вопросы',
        tokSecBrief: 'Задача темпа на сцену',
        tokControlsTitle: '✦ Настройки экономии токенов',
        chkCompactMode: 'Компактный формат аутлета (Lean Mode — экономит ~40% токенов)',
        fieldOutletCap: 'Лимит токенов аутлета (0 = без потолка)',
        fieldMaxKnows: 'Макс. свежих пунктов «Знает» на NPC в аутлете',
        fieldPulseEvery: 'Частота фоновой авто-сверки',
        pulseEvery1: 'После каждого ответа (1)',
        pulseEvery2: 'Каждые 2 ответа (−50% фоновых запросов)',
        pulseEvery3: 'Каждые 3 ответа (−67% фоновых запросов)',
        pulseEvery5: 'Каждые 5 ответов (штамп даты ловится за 0 ток. всегда)',
        modalImportJsonTitle: 'Импорт JSON хроники истории',
        toastStateImported: 'Хроника истории импортирована.',
        toastInvalidJson: 'Некорректный JSON: {msg}',
        modalResetTitle: 'Очистить хронику чата',
        modalResetBody: 'Сбросить все сюжетные арки, знания персонажей и протокол сцены только для этого чата?',

        toastWriteIdeaFirst: 'Сначала набросай хотя бы одну фразу на столе.',
        toastArcDrafted: 'Арка «{title}» выстроена и внесена в хронику.',
        toastProposalAccepted: 'Замысел перенесён в «Сюжетные арки».',
        toastModelsFound: 'Получено моделей: {count}',
        toastModelsError: 'Не удалось получить список моделей: {msg}',
        toastSpecifyModel: 'Укажи ID модели (например, google/gemini-2.5-flash).',
        toastConnSaved: 'Подключение сохранено.',
        toastSaveError: 'Ошибка сохранения: {msg}',
        toastTestingConn: 'Проверка связи с {name}…',
        toastConnOk: 'Ответ получен: {reply}',
        toastConnErr: 'Ошибка соединения: {msg}',
        modalDeleteConnTitle: 'Удалить сохранённое подключение',
        modalDeleteConnBody: 'Удалить этот пресет подключения и его ключ из серверного хранилища?',

        // v1.5.0: Панель настроек в списке расширений и редактор промптов
        btnHeaderApi: '⚙ API',
        btnHeaderApiHint: 'Открыть настройки API-подключений, маршрутизации и системных промптов в списке расширений SillyTavern',
        extSecApi: 'API-подключения и маршрутизация задач',
        extSecPrompts: 'Системные промпты генерации (редактируемые)',
        extSecGeneral: 'Общие настройки и вставка в промпт',
        extSecHowItWorks: 'Как устроена внутрянка генерации',
        fieldContextMsgs: 'Сообщений контекста',
        btnConfirmDeleteInline: 'Точно удалить?',

        promptEditorIntro: 'Ниже находятся системные промпты, которые расширение отправляет в API при генерации сюжетных арок, сверке сцены и режиссуре темпа. Их можно свободно редактировать под себя — данные чата и обязательная JSON-схема ответа прикрепляются автоматически.',
        promptBadgeDefault: 'По умолчанию',
        promptBadgeCustom: 'Изменён',
        btnResetPrompt: '↺ Сбросить по умолчанию',
        viewJsonSchemaSummary: 'Показать автоматическую JSON-схему ответа',
        toastPromptReset: 'Системный промпт возвращён к исходному.',
        toastOpenedExtSettings: 'Открыты настройки API и промптов в панели расширений.',

        promptPulseTitle: '1. Сверка сцены (воркер Scene Sync / Pulse)',
        promptPulseDesc: 'Вызывается после ответа ИИ (или кнопкой «Сверить сцену»). Обновляет время/место, знания и слепые зоны NPC, а также проверяет, сработала ли предпосылка в тексте.',
        promptPulseTokens: 'Плейсхолдеры: {{user}}, {{char}}, {{lang_rule}}',

        promptDirectorTitle: '2. Драматургия и темп (воркер Stage Director)',
        promptDirectorDesc: 'Вызывается при смене сцены (или кнопкой «Драматургия»). Выбирает темп (Drift / Arc / Aftermath), двигает закадровых персонажей, фазы арок и пишет ремарку на сцену без спойлеров.',
        promptDirectorTokens: 'Плейсхолдеры: {{user}}, {{char}}, {{lang_rule}}, {{auto_arcs_rule}}',

        promptDecomposeTitle: '3. Стол драматурга — Разработка арки по идее',
        promptDecomposeDesc: 'Вызывается кнопками «Разработать арку» и «Разработать и удивить». Превращает вашу идею в многосценовую арку с первой тонкой предпосылкой.',
        promptDecomposeTokens: 'Плейсхолдеры: {{user}}, {{char}}, {{lang_rule}}, {{mode_rule}}',

        promptBrainstormTitle: '4. Стол драматурга — 3 завязки и Скрытая арка ИИ',
        promptBrainstormDesc: 'Вызывается кнопками «3 завязки» и «+ Скрытая арка от ИИ». Придумывает новые сюжетные арки из психологии персонажей и контекста чата.',
        promptBrainstormTokens: 'Плейсхолдеры: {{user}}, {{char}}, {{lang_rule}}, {{count}}, {{blind_note}}',

        pipeStep1Title: '1. Вставка в основной чат (<actave_fiction_advise>)',
        pipeStep1Body: 'Перед каждым ответом персонажа расширение передаёт в общий промпт состояние сцены, информационный барьер (кто чего НЕ знает) и ОДНУ ремарку темпа без спойлеров (через {{actave_advise}}, {{outlet::ActaveAdvise}} или автоматически на глубину чата). Секретные финалы арок скрыты от основной нейросети до фазы «Готово к развязке».',
        pipeStep2Title: '2. Сверка сцены (Воркер №1 — Scene Sync)',
        pipeStep2Body: 'После ответа персонажа фоновый запрос читает последние реплики и возвращает JSON: сменилась ли сцена, кто присутствует, что нового узнали NPC и появилась ли в тексте деталь-предпосылка (засчитывается не более 1 предпосылки за сцену).',
        pipeStep3Title: '3. Драматургия (Воркер №2 — Stage Director)',
        pipeStep3Body: 'Запускается ТОЛЬКО при смене сцены, таймскипе, кульминации, застое или смене фазы арки (не тратит запросы на каждую реплику внутри одного разговора). Обновляет темп, закадровых NPC и задание на следующую сцену.',
        pipeStep4Title: '4. Стол драматурга (Воркер №3 — По кнопке)',
        pipeStep4Body: 'Вызывается только вручную, когда вы нажимаете кнопки генерации арок во вкладке «Стол драматурга» или «+ Скрытая арка от ИИ».',
    },
});

const HELP_TIPS = Object.freeze({
    en: {
        shield: {
            title: 'Spoiler Shield vs Co-Author',
            body: 'Controls what YOU see in this window:\n• Spoiler Shield ON: AI-created plot twists, NPC false beliefs, secret motives, and off-stage moves are masked in the UI so you can play unspoiled.\n• Co-Author Mode: Reveals every hidden field for full editing.\nNote: Regardless of this toggle, the main chat AI NEVER sees unripened Secret Payoffs until an arc reaches Ready.',
        },
        sync: {
            title: 'Incremental Scene Sync & Swipes',
            body: 'Applies incremental DELTA updates from the latest exchange:\n• Preserves existing NPC knowledge & blind spots (adds newly learned facts and removes revealed secrets instead of overwriting arrays).\n• Leaves plot arcs & off-stage motion untouched.\n• Regeneration / Swipe safety: Every message+swipe stores its own snapshot (mesId:swipeId). Swiping or regenerating automatically rolls back to the state BEFORE that reply before syncing the new swipe.',
        },
        sync_cast: {
            title: 'Targeted Cast & Knowledge Sync',
            body: 'Updates ONLY NPC knowledge, blind spots, and relationship shifts from the latest exchange — leaves calendar date/time, location, evidence, and plot arcs completely untouched.',
        },
        sync_scene: {
            title: 'Targeted Time & Scene Sync',
            body: 'Updates ONLY concrete calendar date/time, location, present characters, and established facts — leaves NPC knowledge, relationships, and plot arcs completely untouched.',
        },
        undo: {
            title: 'Undo Last Change (↶)',
            body: 'Instantly restores the previous ledger state (up to 12 steps per chat) if an AI sync or manual edit changed something you want back.',
        },
        token_budget: {
            title: 'Outlet Token Footprint & Economy',
            body: 'The ⚡ pill in the header opens the Token Inspector in a window of its own, on top of the main window; the same pill, the ✕ in its corner or the Esc key closes it.\nIt shows the exact number of tokens injected into your main chat prompt via {{actave_advise}} / {{outlet}}:\n• Plot arcs, swipe snapshots, and off-stage events NEVER enter chat context (0 tokens).\n• Compact Mode trims boilerplate headers by ~40%.\n• Max Outlet Token Cap guarantees the extension block can never bloat to thousands of tokens even in 500-message chats.\n• Lowering Auto-Sync Cadence (every 2–3 replies) cuts background worker API tokens by 50–67% while inline [Date · Time · Location] stamps still update every turn at 0 token cost.',
        },
        lock_field: {
            title: 'Pin Field (🔒)',
            body: 'Locks Calendar Date/Time or Location so automatic or manual Scene Sync will keep your pinned text unchanged until you unpin it.',
        },
        dramaturgy: {
            title: 'Dramaturgy / Stage Director (Worker #2)',
            body: 'Calls the Stage Director worker to review the whole ledger:\n1. Sets recommended pacing (Natural Drift, Active Arc, or Aftermath).\n2. Advances up to 2 off-stage NPC/faction actions.\n3. Writes ONE spoiler-free instruction in "Active Stage Direction" for the next chat turn.',
        },
        open_api: {
            title: 'API Connections & Editable Prompts',
            body: 'Jumps directly to Actave\'s Fiction Advise inside SillyTavern\'s Extensions panel, where you configure API connections per worker and edit the system prompts sent to the LLM.',
        },
        stage_direction: {
            title: 'Active Stage Direction',
            body: 'The exact pacing cue injected into the main chat prompt:\n• Breathing Room: Play the moment naturally; zero plot interruptions.\n• Subtle Setup Cue: Slip in one background detail ONLY IF the Opportunity Window arises naturally.\n• Rising Pressure: Show indirect friction without revealing the secret.\n• Ripe Payoff: All setups are complete; the climax is unlocked.',
        },
        pacing_cycle: {
            title: 'Manual Pacing Override',
            body: 'Click to cycle between Automatic pacing and manual locks:\n• Natural Drift: Quiet character & atmosphere focus.\n• Active Arc: Forward dramatic momentum.\n• Aftermath: Post-climax silence; blocks new plot hooks.',
        },
        plot_arcs: {
            title: 'Plot Arcs & Scene Lock Mechanism',
            body: 'Prevents premature "Chekhov\'s gun" reveals:\n• Stars (✦✧✧) show confirmed setups vs required scenes.\n• Scene Lock: At most ONE setup (✦) can be confirmed per scene number — even across 30 messages in the same room.\n• Only when all ✧ become ✦ across distinct scenes does the arc turn Ready and unlock its Secret Payoff for the writer AI.',
        },
        new_arc: {
            title: 'Create Manual Plot Arc',
            body: 'Define your own storyline: write the hidden Secret Payoff, the first subtle setup detail (spoiler-free!), how many distinct scenes of groundwork are needed, and when it should fire.',
        },
        blind_arc: {
            title: 'Generate Hidden AI Arc',
            body: 'Calls the Workshop API to invent 1 plot arc tailored to your character card and recent chat, enables Spoiler Shield automatically, and seals the twist backstage so you discover it through play.',
        },
        mark_setup: {
            title: 'Confirm Setup Manually (+ Setup)',
            body: 'Manually records +1 confirmed setup (✦) in the current scene if a clue happened in chat and you want to credit it immediately.',
        },
        unlock_payoff: {
            title: 'Unlock Payoff Immediately',
            body: 'Fills all remaining setup stars (✦), switches the arc to Ready, and sets Active Stage Direction to Payoff so the reveal can fire as soon as its trigger condition happens.',
        },
        firewall: {
            title: 'Epistemic Firewall (Anti-Omniscience)',
            body: 'Injected into the prompt for characters relevant to the current scene:\n• Knows: Verified facts they witnessed or learned.\n• Blind To: Facts the AI is strictly forbidden from leaking into their dialogue, guesses, or body language.\n• False Belief: Mistakes or lies they actively treat as true.',
        },
        web: {
            title: 'Character Web',
            body: 'Tracks directional interpersonal ties (From → To: role, current attitude, trust/tension) and recent emotional shifts so dialogue reflects earned history.',
        },
        lore: {
            title: 'Lorebooks for background workers',
            body: 'World Info goes to the prose model only — the workers that maintain your ledger never see it, which is how a dossier or a MemoryBook summary ends up contradicted by the scene state.\n• Enabled: before every run the extension reads the books bound to this chat (global selection, chat book, character book) and attaches a relevance-ranked digest of their entries.\n• Ranking prefers entries whose triggers or titles match the current location, atmosphere and cast, then constant entries — so the digest stays small and on-topic.\n• The budget below caps how many tokens of lore go into a worker request; 0 disables the digest without turning the feature off.\n• Everything happens in a background request: your main chat prompt is not touched and pays no tokens.',
        },
        lore_books: {
            title: 'Which books to read',
            body: 'Every installed book is a checkbox, so ticking several is just clicking — no Ctrl needed.\n• Nothing ticked = auto: the books selected globally in World Info, the book bound to the chat, and the character\'s own lorebook.\n• «clear selection» puts you straight back on auto; «select all» reads every book. The counter beside them tells you how many of how many you have picked.\n• Picks override auto entirely: with books ticked, only those books are read. Useful when a MemoryBook or a world book is not selected globally but still matters to the scene.\nThe list is read live from SillyTavern, so a book created while the panel is open appears after a reload of the Extensions panel.',
        },
        lore_modes: {
            title: 'Keys, constants and vectors',
            body: 'A World Info entry declares how it wakes up, and that setting lives in the book — not in this extension. We read it from the entry and respect it.\n• Constant: always on. It is canon for every scene and lands at the top of the digest.\n• Keyword (normal): fires only when its primary key appears in the scanned text; with selective logic the secondary keys must satisfy AND ANY / AND ALL / NOT ANY / NOT ALL.\n• Vectorized: SillyTavern activates these through embeddings and the Vectored World Info extension. A background worker cannot run an embedding search, so we match them by their keys and tag them [vec] — turn them off entirely if you would rather not have them at all.\n• Per-entry flags are honoured too: case sensitivity, whole-word matching, and /regex/ keys. Probability, sticky and cooldown are deliberately ignored — the digest should be stable canon, not a slot machine.\nModes: Relevance ranks the whole book by hits against the scene; Strict keeps only entries SillyTavern itself would trigger; Whole book ignores activation (useful for a small, curated book).',
        },
        hidden_messages: {
            title: 'Hidden messages in the worker context',
            body: 'In SillyTavern a hidden message is a system message — narrator lines, comments, and authorial notes. They are visible in the chat but never sent to the model as dialogue.\nWith this on, any hidden message sitting inside the recent tail reaches the workers as a [hidden:narrator] or [hidden:comment] line, so a note you typed for yourself actually informs the ledger instead of being ignored.\nHelp, welcome, slash-command, formatting and hotkey messages are always skipped: they are interface noise, not story.\nHidden messages do not eat into the context budget — the workers still get the full number of prose messages, plus whatever hidden lines fall inside that span.',
        },
        dossier: {
            title: 'What the workers know about the cast',
            body: 'Background workers never see your character card unless you hand it to them — the dossier is that hand.\n• Character card: description, personality and scenario of the active character, sent in full. Switch it off if the card is too large for a worker and you would rather describe the character yourself.\n• User persona: the persona description from SillyTavern, so the workers know who the protagonist is, not just their name.\n• Your notes: sent verbatim above the card text, with {{char}} and {{user}} replaced by the real names. This is where hard limits, speech habits and things the card forgot belong.\n• Nothing is trimmed. There is no token budget: the status line only reports how large the block is.\nThe dossier is worker-only: it never enters the chat prompt, so it costs nothing in the outlet. Every worker, the pulse worker included, gets the same complete block.',
        },
        note_scopes: {
            title: 'Where a note is stored',
            body: 'Each of the two notes can live in one of three places, chosen by the row of buttons above it:\n• this chat — kept in the open chat only. It never travels to another chat.\n• this character — kept on the character card. It is used in every chat with this character.\n• shared — kept in the extension settings and used everywhere.\nThe most specific filled note wins: this chat → this character → shared. The line under the field always says which one is in force right now.\nA scope needs somewhere to write: a brand-new chat cannot hold a note until it has been saved once, and a character note needs a character to be open — select one in the list, and the note is written into that character\'s card itself.',
        },
        scene_draft: {
            title: 'Drafting a scene from your own words',
            body: 'The drafting table works like the Playwright\'s Desk, but for the scene card instead of the plot.\n• Write what you actually see: the place, the weather, who is there, the thing you want on stage. Rough Russian, half a sentence, a colour — anything works.\n• “draft scene” returns one filled card; “3 variants” returns three, differing in staging rather than in what you asked for.\n• Nothing is written until you press apply. Applying fills location, date/time, atmosphere, genre focus and notes; “apply + stage cue” also replaces the quiet instruction the prose model gets next turn.\n• Locked fields stay locked: a 🔒 location or clock is never overwritten by a draft.',
        },
        author_brief: {
            title: 'The author brief is binding',
            body: 'Whatever you type in the idea field is treated as a hard requirement, not a hint.\n• Every proposal must satisfy all of it; only the dramatic mechanism is allowed to differ between the three.\n• If you fix the number of setup scenes, that number is written into the schema and enforced after parsing — the worker cannot quietly return its own count.\n• Each proposal carries a “brief check” line that names, requirement by requirement, how it obeys you.\n• If the answer still ignores the brief, the extension makes one repair pass: the draft and the exact list of violations go back to the worker, and only the corrected set is shown. This costs one extra request — nothing is written to the ledger unless you accept a proposal.',
        },
        scene_edit: {
            title: 'Display-first scene view',
            body: 'The Scene & Chronicle tab works like Cast & Knowledge: entries are shown as text, and nothing is editable until you press a button.\n• ✎ edit scene — scene number, location, atmosphere, genre focus and the extra note in one dialog.\n• ✎ edit inside a cast / off-stage / evidence card — one entry at a time.\n• ⏱ chronology keeps its own structured editor and the quick −1ч / +1ч / +15мин / +1день buttons.\nLocked fields (🔒) stay under your hand and are never overwritten by background workers.',
        },
        scene_protocol: {
            title: 'Scene Protocol & Scene Number',
            body: 'Tracks current time, place, mood, and cast on stage.\nWhy Scene Number matters: Plot arcs are paced by Scene Number, not turn count. Clicking "+ Next Scene →" (or letting Scene Sync detect a Scene Shift/Timeskip) increments the scene counter and unlocks the next setup step.',
        },
        offstage: {
            title: 'Off-Stage Movement',
            body: 'Tracks up to 2 background actions by absent NPCs or factions while the camera is elsewhere. Updated by Dramaturgy; masked when Spoiler Shield is ON.',
        },
        evidence: {
            title: 'Established Facts & Open Questions',
            body: 'Persistent story memory:\n• Facts: Concrete clues or promises established on-screen.\n• Open Questions: Mysteries the prose AI should keep alive without rushing to answer prematurely.',
        },
        action_log: {
            title: 'Action Log & Diagnostics',
            body: 'The extension runs background workers on their own connection and writes into a ledger you cannot see directly. When something goes wrong (a worker fails, an arc looks wrong, data seems to come back from nowhere) the only reliable way to find out why is the recorded timeline.\n• What is recorded: worker start/end/error with role, mode, token limit, prompt length and elapsed time; every ledger save with the revision number, message id and arc count; every reconcile decision (snapshot restored / live state kept / rollback); every arc deletion, lorebook resolution and export.\n• What is NOT recorded: your message text, the prompt itself, or any API key.\n• Export: JSON contains the full timeline plus a snapshot of settings and the current arc list — attach that file to a bug report. TXT is the same timeline as plain lines.\n• The log survives a Tavern restart; it is kept per browser, not per chat, and holds the last 600 entries.',
        },
        ledger_data: {
            title: 'Ledger data',
            body: '• Export / Import: save this chat\'s ledger as a JSON file or load one back into this chat.\n• Wipe: reset the ledger of this specific chat to an empty state.',
        },
        desk_overview: {
            title: 'How the 4 Generation Buttons Work',
            body: '• ✦ Draft Plot Arc: Converts your text note into a structured, visible arc (title, payoff, spoiler-free first setup, opportunity window).\n• ✦ Draft & Surprise Me: Uses your note as direction, invents an unexpected twist, and hides it behind Spoiler Shield.\n• 3 Pitches: Generates 3 candidate arcs to review before adding.\n• Hidden Twist: Invents 1 surprise arc from chat context (note optional).',
        },
        auto_pulse: {
            title: 'Auto Scene Sync',
            body: 'Automatically runs Worker #1 (Scene Sync) in the background after each normal character reply. Skips internal/quiet generations and duplicate swipes.',
        },
        auto_director: {
            title: 'Auto Dramaturgy on Transitions',
            body: 'Automatically runs Worker #2 (Stage Director) ONLY after Scene Sync detects a scene shift, timeskip, climax, stagnation, or arc phase change — saving tokens during continuous conversation.',
        },
        auto_hooks: {
            title: 'Allow AI Hidden Arcs',
            body: 'When enabled, Stage Director may introduce at most 1 hidden plot arc if active arcs are below the limit and story tensions warrant it. Turn OFF if you only want manually created or Desk-approved arcs.',
        },
        state_lang: {
            title: 'Ledger / State Language',
            body: 'Controls the language in which background workers write scene descriptions, character knowledge, and writer instructions.\n• English / Русский — a hard lock. It WINS over the chat: with English selected the ledger stays English even when the story is written in Russian, and stale fields in another language are rewritten on the next sync.\n• Match chat prose — decided per run and shown under the dropdown: an empty ledger takes the language of the chat, but once the book has its own language the LEDGER wins, so a single English line in a Russian chat cannot drag the whole ledger with it. A book never changes language mid-way unless you lock it.\nEvery decision is recorded in the action log as “lang.resolved”, with the source and the vote count.',
        },
        injection_mode: {
            title: 'Prompt Injection Mode',
            body: 'Controls how <actave_fiction_advise> enters SillyTavern\'s prompt:\n• Auto (Recommended): Uses {{actave_advise}} or {{outlet::ActaveAdvise}} if present in your preset/lorebook; otherwise injects at In-Chat Depth automatically with zero duplication.\n• In-Chat Depth Always: Always injects at the specified chat depth.\n• Macro / Outlet Only: Injects only where you place the macro or outlet.',
        },
        outlet_name: {
            title: 'Native Outlet Key ({{outlet::...}})',
            body: 'Lets you place {{outlet::ActaveAdvise}} anywhere in Prompt Manager without creating a World Info entry. Also coexists cleanly if a Lorebook entry targets the same Outlet name.',
        },
        api_routing: {
            title: 'API Routing per Worker Role',
            body: 'Each background task can use a different model/connection:\n• Active SillyTavern API: Uses your currently connected chat model via generateRaw().\n• ST Connection Profile: Routes through SillyTavern\'s Connection Manager (great for putting fast Gemini Flash / DeepSeek on Scene Sync).\n• Saved Custom API: Uses a dedicated endpoint + API key configured below.',
        },
        saved_apis: {
            title: 'Saved Custom API Connections',
            body: 'Standalone OpenAI-compatible, OpenRouter, Anthropic, Gemini, or DeepSeek presets. API keys are stored server-side in SillyTavern\'s secrets.json via /api/secrets/write — never exposed in plain settings JSON.\nA connection saved without an API key sends its requests with whatever key is active for that provider in SillyTavern — the main connection\'s. Give a connection its own key and it works no matter which connection SillyTavern is using; without one, the key that answered is remembered for that connection.',
        },
        worker_prompts: {
            title: 'Editable Worker System Prompts',
            body: 'Customize the exact instructions sent to the LLM for each background task. Chat history, current ledger state, and the required JSON output schema are appended automatically in the user message so JSON parsing stays intact.',
        },
        generation_mode: {
            title: 'Generation Control — Auto / Manual / Off',
            body: 'Chooses who spends tokens on background workers:\n• Auto: Scene Sync runs after every Nth reply and Dramaturgy fires on scene transitions — fully hands-off.\n• Manual: nothing is generated silently. After a reply the header shows a "✦ Sync available" hint, and you click it only when you actually want the ledger advanced. Inline chronology stamps are still captured for free.\n• Off: no background calls at all; only your buttons (/afa-pulse, Sync Scene, Dramaturgy) and Desk generation run.\nTip: keep Manual + "every 2–3 replies" cadence to keep several fields under your own control.',
        },
        streaming: {
            title: 'Streaming Worker Responses',
            body: 'When ON, worker requests are read as a token stream instead of one blocking response — you see progress in the status line ("streaming… N chars").\nWhere it applies: Saved Custom API connections (own SSE reader) and SillyTavern Connection Profiles.\nWhere it does not: the "Active SillyTavern API" transport uses generateRaw(), which has no stream flag — the response is awaited whole.\nIf the stream closes without a readable piece (a provider whose stream format is not understood), the same request is repeated once as a blocking answer.\nEvery worker can override the global switch individually.',
        },
        pending_advice: {
            title: 'Pending Sync (Manual Mode)',
            body: 'In Manual mode the extension never calls the API by itself. Instead, after an AI reply it raises this one-click hint. Running it performs exactly the same incremental Scene Sync that Auto mode would have done (plus the chronology stamp), and the hint clears once the ledger is up to date.',
        },
        arc_director: {
            title: 'Advance Arcs Only',
            body: 'Runs the Stage Director in arc mode:\n• Advances arc phases (dormant → seed → pressure → ready) and chooses the next spoiler-free setup detail.\n• Refreshes the stage cue and pacing for the next reply.\n• Leaves NPC knowledge, blind spots and relations to the separate “sync cast” button.\nUse it when you want story threads to move without re-reading the whole scene.',
        },
        custom_injection: {
            title: 'Author Notes in the Outlet Block',
            body: 'The <actave_fiction_advise> block is generated from the ledger: scene, chronology, epistemic firewall, continuity facts and the stage cue. You cannot rewrite those lines by hand, because the next sync would regenerate them.\nWhat you CAN do is add your own permanent instructions: this textarea. Whatever you type is appended as an [AUTHOR NOTES] section inside the same block, on every reply, in every chat — and it counts towards the outlet token budget.\nIt is the same setting in two places: the Outlet Inspector (⚡ tok pill) and Extensions → General, so editing one updates the other instantly.',
        },
        chronology: {
            title: 'Chronology Field',
            body: 'The date/time field accepts any text, and the extension parses it into a clock chip (🕰 07:15 · morning) plus quick buttons: −1 h, +1 h, +15 min, +1 day.\n“✎ edit” opens a structured editor (date / time / part of day / extra note) with a live preview — it always writes the same “Date · HH:MM (part) · extra” format the preset uses inline, so MemoryBooks and every other reader keeps working.\nIf the field is pinned (🔒), automatic and manual edits are ignored until you unlock it.',
        },
        chrono_quick: {
            title: 'Quick Time Shifts',
            body: '−1 h / +1 h / +15 min move the clock and carry over midnight (the “Day N” token is incremented automatically). +1 day only bumps the day token. All of this is a plain edit of the ledger — no API tokens are spent.',
        },
        present_cast: {
            title: 'Present Cast Editor',
            body: 'Every character on stage is fully editable: name, action/posture, physical condition and a short note. These fields feed the [SCENE & TIMELINE] → “On Stage” line in the chat prompt, so the writer knows exactly who is in the room and in what state.\nUse “✕” to remove someone who left, “+ add character” to bring someone in.',
        },
        stage_cue_only: {
            title: 'Stage Cue Only',
            body: '“✦ generate cue” runs the director with a narrowed brief: it returns ONLY the active stage cue (mode + instruction + opportunity window). Arc phases, off-stage moves, pacing mode and NPC knowledge are left exactly as they are.\nUse it when the cue came out empty, went stale, or you want a fresh nudge without touching the rest of the ledger. “✎ edit cue” lets you write it by hand — the hand-written version is marked “✎ written by hand” and stays until the director replaces it.',
        },
        context_monitor: {
            title: 'Context Monitor (👁)',
            body: 'A separate window that opens ON TOP of the main window, so it can never end up behind it.\n• The 👁 button in the header opens it; the same button, the ✕ in its corner or the Esc key closes it.\n• It opens centred on the main window, right under the header, so the header buttons stay reachable. Drag it anywhere you like and it will open there from then on; double-click its title to put it back over the main window.\n• It is not restored after a page reload, and it closes together with the main window. While a dialog is open in the main window the monitor steps aside and returns when the dialog closes.\n\nIt shows exactly what the extension holds right now, without guesswork:\n• Chat binding: which character, which chat file, which storage key the ledger is bound to, and when it was updated.\n• Stored data: scene, chronology, arcs, NPC knowledge, relations, snapshot/undo depth, pending manual sync.\n• Prompt block: the precise <actave_fiction_advise> text for the NEXT reply plus its token cost, and which transport + streaming each worker uses.\n• Foreign ledgers: any bucket left over from other chats inside this metadata, with one-click removal.\nButtons: Refresh, Clear prompt block (the next reply goes out without Actave context), Wipe this chat\'s ledger (click twice to confirm).',
        },
        run_feedback: {
            title: 'Success / Failure Reports',
            body: 'Every sync now ends with an explicit result instead of silence:\n• A toast "✓ Sync finished — location: Kitchen · cast 4 (+1)" (manual runs) — or the precise error text on failure.\n• The window status line keeps a "✓ 12:04" marker for the last successful run in this chat, and "⚠ 12:04" for a failed one.\n• The Context Monitor repeats the last run result, so you can always tell whether the ledger was actually refreshed.\nIf a worker hangs, the header shows ⏹ Cancel; a watchdog also releases the busy lock after 2.5 minutes.',
        },
        chat_isolation: {
            title: 'Chat & Regeneration Isolation',
            body: 'Each chat file keeps its own ledger, stamped with the character and chat it belongs to.\n• Switching character/chat: the old ledger, outlet buffer and depth injection are cleared first, and any worker still answering for the previous chat is aborted — its result is discarded instead of being saved into the new chat.\n• Regenerating/swiping: the reply text is fingerprinted, so a new swipe, an in-place regeneration or an edit rolls the ledger back to the state from BEFORE that reply and re-syncs from the new text.\n• Nothing from a previous chat can survive into a fresh one.',
        },
    },
    ru: {
        shield: {
            title: 'Защита от спойлеров / Режим Соавтора',
            body: 'Управляет тем, что видите ВЫ в интерфейсе:\n• Защита ВКЛ: скрытые ИИ-арки, заблуждения, тайные мотивы NPC и закадровые ходы спрятаны за заглушкой, чтобы играть без спойлеров.\n• Режим Соавтора: открывает все поля для чтения и ручной правки.\nВажно: основная нейросеть чата НЕ видит секретный финал (Secret Payoff) в любом режиме, пока арка не перейдёт в фазу «Готово к развязке».',
        },
        sync: {
            title: 'Инкрементальная сверка и защита при свайпах',
            body: 'Работает в режиме ДЕЛЬТА-обновления (не переписывает всё с нуля):\n• Дописывает только новые факты в знания NPC и убирает раскрытые тайны, сохраняя старый список.\n• НЕ трогает сюжетные арки и события за кадром (для них есть отдельная кнопка «Драматургия»).\n• Как работают перегенерации (свайпы): для каждого ответа хранится слепок по ключу [сообщение:свайп]. При свайпе или удалении поста состояние само откатывается к моменту ДО этого ответа и сверяет уже новый вариант текста.',
        },
        sync_cast: {
            title: 'Точечная сверка знаний и отношений',
            body: 'Обновляет ТОЛЬКО знания NPC, слепые зоны и сдвиги отношений по последним репликам — вообще не трогает дату/время, локацию, факты и сюжетные арки.',
        },
        sync_scene: {
            title: 'Точечная сверка времени и сцены',
            body: 'Обновляет ТОЛЬКО календарную дату/время, локацию, участников в кадре и факты — вообще не трогает знания персонажей, отношения и сюжетные арки.',
        },
        undo: {
            title: 'Откатить шаг назад (↶)',
            body: 'Мгновенно возвращает предыдущее состояние хроники (хранится до 12 шагов в рамках чата), если результат сверки или правки не понравился.',
        },
        token_budget: {
            title: 'Расход токенов аутлета и экономия',
            body: 'Кнопка ⚡ в шапке открывает инспектор токенов отдельным окном поверх основного; та же кнопка, крестик ✕ в его углу или клавиша Esc закрывают его.\nОн показывает реальный объём блока <actave_fiction_advise>, который подгружается в чат с каждым ответом:\n• Сюжетные арки, история свайпов и события за кадром хранятся только за кулисами (0 токенов в чате).\n• Компактный режим (Lean Mode) убирает словесную воду и дубли правил (−40% токенов).\n• Лимит токенов аутлета страхует от раздувания промпта в длинных чатах (обычно уходит всего 140–380 ток.).\n• Интервал авто-сверки (раз в 2–3 ответа) режет расход фонового воркера на 50–67%, а штамп [Дата · Время · Локация] всё равно считывается на каждом ходу за 0 токенов.',
        },
        lock_field: {
            title: 'Закрепление поля (🔒)',
            body: 'Защищает дату/время или локацию от перезаписи при авто-сверке, пока замок включён.',
        },
        dramaturgy: {
            title: 'Драматургия / Режиссёр (Воркер №2)',
            body: 'Запускает воркера Stage Director по всей хронике:\n1. Выбирает уместный темп (Ровный темп, Развитие сюжета или Передышка).\n2. Обновляет действия отсутствующих в кадре персонажей (до 2 линий).\n3. Формирует ОДНУ задачу на сцену без спойлеров для следующего ответа в чате.',
        },
        open_api: {
            title: 'Настройки API и промптов генерации',
            body: 'Открывает карточку Actave\'s Fiction Advise в списке расширений SillyTavern — там настраиваются API-подключения для каждого воркера и редактируются системные промпты генерации.',
        },
        stage_direction: {
            title: 'Задача на сцену',
            body: 'Именно эта инструкция передаётся писательской модели перед ответом:\n• Спокойный темп: отыгрывать текущую ситуацию без вброса сюжетных крючков.\n• Закладка детали: упомянуть одну фоновую деталь ТОЛЬКО ЕСЛИ в сцене возникло указанное «Условие в сцене».\n• Нарастание напряжения: показать косвенные последствия без раскрытия тайны.\n• Развязка: все предпосылки собраны, разрешено разыграть финал арки.',
        },
        pacing_cycle: {
            title: 'Ручная фиксация темпа',
            body: 'Клик переключает режим темпа по кругу (Авто → Ровный темп → Развитие сюжета → Передышка). В режимах «Ровный темп» и «Передышка» резкие сюжетные вбросы блокируются.',
        },
        plot_arcs: {
            title: 'Сюжетные арки и блокировка сцены (Scene Lock)',
            body: 'Защита от преждевременного «выстрела чеховского ружья»:\n• Звёздочки (✦✧✧) показывают подтверждённые предпосылки.\n• Блокировка сцены: за ОДНУ сцену засчитывается максимум одна предпосылка (✦) — даже если вы напишете 30 сообщений в одной комнате.\n• Только когда все ✧ станут ✦ в разных сценах, арка получит статус «Готово к развязке» и откроет финал писательской нейросети.',
        },
        new_arc: {
            title: 'Создать сюжетную арку вручную',
            body: 'Позволяет задать собственную сюжетную линию: скрытую развязку, первую ненавязчивую деталь-намёк (без спойлеров!), число сцен подготовки и условие финала.',
        },
        blind_arc: {
            title: '+ Скрытая арка от ИИ',
            body: 'Воркер «Стола драматурга» изучает карточку персонажа и чат, придумывает одну сюжетную арку с неожиданным поворотом, сам включает «Защиту от спойлеров» и ставит арку в хронику, не раскрывая вам развязку.',
        },
        mark_setup: {
            title: 'Засчитать предпосылку вручную (+ Предпосылка)',
            body: 'Вручную добавляет +1 подтверждённую предпосылку (✦) в текущей сцене, если нужный намёк уже прозвучал в тексте.',
        },
        unlock_payoff: {
            title: 'Открыть развязку досрочно',
            body: 'Заполняет оставшиеся звёздочки предпосылок (✦), переводит арку в фазу «Готово к развязке» и ставит задание на финал в «Ремарку на сцену».',
        },
        firewall: {
            title: 'Информационный барьер (Epistemic Firewall)',
            body: 'Передаётся в промпт для персонажей, участвующих в сцене:\n• Знает: подтверждённые факты, которые персонаж видел или слышал.\n• Слепая зона (Blind To): факты, которые ИИ строго запрещено проговаривать, угадывать интуицией или выдавать языком тела.\n• Заблуждение: ложь или ошибка, из которой NPC исходит всерьёз.',
        },
        web: {
            title: 'Сеть отношений (Character Web)',
            body: 'Хранит направленные связи (От кого → К кому: кем приходятся, текущее отношение, уровень доверия/напряжения) и недавние эмоциональные сдвиги.',
        },
        lore: {
            title: 'Лорбуки для фоновых воркеров',
            body: 'World Info уходит только писательской модели — воркеры, которые ведут хронику, его не видят. Отсюда и берутся противоречия: досье или сводка MemoryBook говорят одно, а состояние сцены — другое.\n• Включено: перед каждым запуском расширение читает книги, привязанные к этому чату (глобальный выбор, книга чата, книга персонажа), и прикладывает дайджест их записей, отсортированный по релевантности.\n• Сортировка отдаёт приоритет записям, чьи триггеры или заголовки совпадают с текущей локацией, обстановкой и составом сцены, затем — постоянным записям. Так дайджест остаётся коротким и по делу.\n• Бюджет ниже ограничивает, сколько токенов лора попадает в запрос воркера; 0 отключает дайджест, не выключая саму функцию.\n• Всё происходит в фоновом запросе: основной промпт чата не трогается и токенов не платит.',
        },
        lore_books: {
            title: 'Какие книги читать',
            body: 'Каждая установленная книга — это флажок, так что отметить несколько — это просто клики, без Ctrl.\n• Ничего не отмечено = авто: книги, выбранные глобально в World Info, книга, привязанная к чату, и лорбук персонажа.\n• «Убрать выбор» сразу возвращает авторежим, «Выбрать все» читает все книги. Счётчик рядом показывает, сколько из скольких отмечено.\n• Выбор полностью переопределяет авто: если книги отмечены, читаются только они. Полезно, когда MemoryBook или мировая книга не выбраны глобально, но важны для сцены.\nСписок читается из SillyTavern на лету: книга, созданная при открытой панели, появится после повторного открытия панели Extensions.',
        },
        lore_modes: {
            title: 'Ключи, постоянные и векторные записи',
            body: 'Запись World Info сама объявляет, как она активируется — эта настройка живёт в книге, а не в расширении. Мы читаем её из записи и соблюдаем.\n• Постоянная (constant): включена всегда, это канон для каждой сцены, идёт в начало дайджеста.\n• Ключевая (обычная): срабатывает, только когда её основной ключ встречается в сканируемом тексте; при селективной логике вторичные ключи должны удовлетворить AND ANY / AND ALL / NOT ANY / NOT ALL.\n• Векторная (vectorized): SillyTavern активирует такие записи через эмбеддинги и расширение Vectored World Info. Фоновый воркер не может запустить векторный поиск, поэтому мы сопоставляем их по ключам и помечаем [vec]; если они не нужны вовсе — просто выключи их.\n• Учитываются и флаги записи: регистр, совпадение целых слов, ключи-регулярки /regex/. Вероятность, sticky и cooldown игнорируются намеренно: дайджест должен быть устойчивым каноном, а не рулеткой.\nРежимы: «Релевантность» ранжирует всю книгу по попаданиям в сцену; «Строго» оставляет только записи, которые активировала бы сама SillyTavern; «Вся книга» игнорирует активацию (удобно для маленькой выверенной книги).',
        },
        hidden_messages: {
            title: 'Скрытые сообщения в контексте воркеров',
            body: 'В SillyTavern скрытое сообщение — это системное сообщение: narrator, комментарии и авторские заметки. В чате они видны, но модели как реплики не уходят.\nКогда это включено, любое скрытое сообщение внутри недавнего хвоста доходит до воркеров строкой [hidden:narrator] или [hidden:comment] — заметка, написанная для себя, действительно влияет на леджер, а не теряется.\nСправка, приветствие, slash-команды, форматирование и горячие клавиши отбрасываются всегда: это шум интерфейса, а не история.\nСкрытые сообщения не съедают бюджет контекста: воркеры по-прежнему получают полное число реплик прозы плюс скрытые строки внутри этого промежутка.',
        },
        dossier: {
            title: 'Что воркеры знают о персонажах',
            body: 'Фоновые воркеры не видят карточку персонажа, пока ты сам её не отдашь — досье и есть эта передача.\n• Карточка персонажа: описание, характер и сценарий активного персонажа — целиком. Отключи, если карточка слишком велика для воркера и описать персонажа ты хочешь сам.\n• Персона юзера: описание персоны из SillyTavern — чтобы воркеры знали, кто протагонист, а не только его имя.\n• Твои заметки: уходят дословно выше текста карточки, с подстановкой {{char}} и {{user}} в реальные имена. Здесь место жёстким рамкам, речевым привычкам и тому, что карточка забыла.\n• Ничего не обрезается. Бюджета токенов нет: строка статуса лишь показывает, насколько велик блок.\nДосье — только для воркеров: в промпт чата оно не попадает и в аутлете ничего не стоит. Каждый воркер, включая pulse, получает один и тот же полный блок.',
        },
        note_scopes: {
            title: 'Где хранится заметка',
            body: 'Каждая из двух заметок может лежать в одном из трёх мест — его выбирает ряд кнопок над полем:\n• этот чат — хранится только в открытом чате и не переезжает в другие чаты.\n• этот персонаж — хранится в карточке персонажа и действует во всех чатах с ним.\n• общая — хранится в настройках расширения и действует везде.\nПобеждает самая конкретная заполненная заметка: этот чат → этот персонаж → общая. Строка под полем всегда показывает, какая действует сейчас.\nОбласти нужно, куда записаться: новый чат не сможет хранить заметку, пока не сохранён хотя бы раз, а заметка персонажа требует, чтобы персонаж был открыт — выбери его в списке, и заметка запишется прямо в его карточку.',
        },
        scene_draft: {
            title: 'Сцена из твоих собственных слов',
            body: 'Стол сцен работает как стол драматурга, только для карточки сцены, а не для сюжета.\n• Пиши то, что реально видишь: место, погоду, кто там, что должно быть на столе. Черновой язык, полфразы, цвет — годится всё.\n• «собрать сцену» вернёт одну заполненную карточку, «3 варианта» — три, различающиеся постановкой, а не тем, что ты просил.\n• Ничего не пишется, пока не нажмёшь «применить». Применение заполняет место, дату/время, атмосферу, жанровый фокус и заметки; «применить + задача на сцену» ещё и заменяет тихую инструкцию, которую писательская модель получит на следующем ходу.\n• Заблокированные поля остаются заблокированными: 🔒 место или часы черновик не перезапишет.',
        },
        author_brief: {
            title: 'Бриф автора — обязателен',
            body: 'Всё, что ты напишешь в поле идеи, считается жёстким требованием, а не пожеланием.\n• Каждый вариант обязан ему соответствовать; различаться может только драматургический механизм.\n• Если ты фиксируешь число сцен подготовки, это число попадает в схему и принудительно применяется после разбора ответа — воркер не сможет тихо вернуть своё.\n• У каждого варианта есть строка «сверка с брифом», где по пунктам сказано, как он тебе подчиняется.\n• Если ответ всё равно проигнорировал бриф, расширение делает один проход починки: черновик и точный список нарушений уходят обратно воркеру, и показывается только исправленный набор. Это стоит одного лишнего запроса — в леджер ничего не пишется, пока ты не примешь вариант.',
        },
        scene_edit: {
            title: 'Вкладка сцены: сначала чтение',
            body: '«Сцена и хроника» работает как «Персонажи и знания»: записи показываются текстом, и ничего не редактируется, пока вы не нажмёте кнопку.\n• ✎ править сцену — номер сцены, локация, обстановка, жанровый фокус и дополнительная заметка в одном окне.\n• ✎ править внутри карточки персонажа / хода за сценой / факта — по одной записи за раз.\n• ⏱ у хронологии свой структурный редактор и быстрые кнопки −1ч / +1ч / +15мин / +1день.\nПоля с 🔒 остаются под вашим контролем: фоновые воркеры их не перезаписывают.',
        },
        scene_protocol: {
            title: 'Протокол сцены и номер сцены',
            body: 'Фиксирует дату/время, локацию, атмосферу и список лиц в кадре.\nЗачем нужен номер сцены: прогресс сюжетных арок привязан к смене сцен, а не к числу сообщений. Переход к новой сцене (автоматически через Scene Sync или кнопкой «+ Новая сцена →») разблокирует следующий шаг подготовки арок.',
        },
        offstage: {
            title: 'Закадровое движение',
            body: 'Отслеживает до 2 параллельных действий важных отсутствующих NPC или сил, пока камера следит за героями. Обновляется воркером «Драматургия», скрыто под «Защитой от спойлеров».',
        },
        evidence: {
            title: 'Установленные факты и открытые вопросы',
            body: 'Долговременная память истории:\n• Факты: найденные улики, детали и данные обещания.\n• Открытые вопросы: загадки истории с инструкцией для ИИ не давать на них поспешных ответов раньше времени.',
        },
        action_log: {
            title: 'Журнал действий и диагностика',
            body: 'Расширение запускает фоновых воркеров на отдельном подключении и пишет в хронику, которую напрямую не видно. Когда что-то ломается (воркер упал, арка выглядит не так, данные «взялись из ниоткуда») единственный надёжный способ понять причину — записанная хронология.\n• Что записывается: старт/конец/ошибка воркера с ролью, режимом, лимитом токенов, длиной промпта и временем работы; каждое сохранение хроники с номером ревизии, id сообщения и числом арок; каждое решение о сверке с чатом (восстановлен снимок / оставлено живое состояние / откат); каждое удаление арки, выбор лорбуков и экспорт.\n• Что НЕ записывается: текст сообщений, сам промпт и любые ключи API.\n• Экспорт: в JSON попадает вся хронология плюс снимок настроек и текущий список арок — такой файл можно приложить к отчёту об ошибке. TXT — та же хронология строками.\n• Журнал переживает перезапуск Tavern, ведётся на браузер, а не на чат, и хранит последние 600 записей.',
        },
        ledger_data: {
            title: 'Данные хроники',
            body: '• Экспорт / Импорт: сохранить хронику этого чата в JSON-файл или загрузить файл обратно в этот чат.\n• Очистить хронику чата: сбросить хронику именно этого чата в пустое состояние.',
        },
        desk_overview: {
            title: 'Как работают 4 кнопки генерации на Столе драматурга',
            body: '• ✦ Разработать арку: превращает ваш черновик из поля ввода в открытую структурную арку (финал, первая деталь без спойлеров, окно возможностей).\n• ✦ Разработать и удивить: берёт вектор вашей идеи, но сам придумывает неожиданный поворот и прячет его под «Защиту от спойлеров».\n• 3 завязки: генерирует 3 варианта арок на выбор (в хронику попадёт только та, которую вы одобрите).\n• Скрытый поворот: придумывает 1 тайную арку по контексту чата (поле ввода можно оставить пустым).',
        },
        auto_pulse: {
            title: 'Авто-сверка сцены после ответа ИИ',
            body: 'Автоматически запускает воркер Scene Sync в фоне после каждого обычного ответа персонажа. Игнорирует системные/тихие генерации и повторные открытия одного свайпа.',
        },
        auto_director: {
            title: 'Авто-драматургия на переходах',
            body: 'Автоматически вызывает воркер Stage Director ТОЛЬКО когда Scene Sync зафиксировал смену сцены, таймскип, кульминацию, застой или смену фазы арки — не тратит токены на каждую реплику внутри одной сцены.',
        },
        auto_hooks: {
            title: 'Разрешить ИИ заводить скрытые арки',
            body: 'Если включено, Stage Director может сам добавить не более 1 скрытой арки, когда активных линий мало и контекст истории к этому располагает. Выключите, если хотите вести только свои арки.',
        },
        state_lang: {
            title: 'Язык хроники и ремарок',
            body: 'На каком языке фоновые воркеры заполняют поля сцены, знаний NPC и инструкции для писательской модели.\n• English / Русский — жёсткий замок. Он ПЕРЕБИВАЕТ язык чата: при English хроника остаётся английской, даже если история пишется по-русски, а старые поля на другом языке переписываются при следующей синхронизации.\n• Под язык чата — решается на каждый прогон и показано под списком: пустая хроника берёт язык чата, но как только у книги есть свой язык, побеждает ХРОНИКА — одна английская реплика в русском чате не утащит за собой весь леджер. Язык книги не меняется на полпути, пока вы не поставите замок.\nКаждое решение пишется в журнал как «lang.resolved» — с источником и числом голосов.',
        },
        injection_mode: {
            title: 'Режим вставки в промпт',
            body: 'Как блок <actave_fiction_advise> попадает в общий промпт SillyTavern:\n• Авто (рекомендуется): если в пресете или лорбуке есть {{actave_advise}} или {{outlet::ActaveAdvise}}, вставляет строго туда; иначе автоматически вставляет на глубину чата без дублирования.\n• Всегда на глубину чата: принудительная вставка на In-Chat Depth.\n• Только макрос / Outlet: вставка только там, где вы сами прописали макрос.',
        },
        outlet_name: {
            title: 'Ключ Outlet ({{outlet::...}})',
            body: 'Позволяет вставлять блок расширения через штатный макрос SillyTavern {{outlet::ActaveAdvise}} в любом месте Prompt Manager (даже без создания записи в Lorebook).',
        },
        api_routing: {
            title: 'Маршрутизация API по ролям воркеров',
            body: 'Каждой из 3 фоновых задач можно выбрать своё подключение:\n• Текущий активный API SillyTavern: запрос через generateRaw() к текущей модели чата.\n• Connection Profile (SillyTavern): отправка через выбранный профиль Connection Manager (удобно поставить быструю модель на частую «Сверку сцены»).\n• Сохранённое своё подключение: использует отдельный эндпоинт и API-ключ из списка ниже.',
        },
        saved_apis: {
            title: 'Сохранённые API-подключения',
            body: 'Собственные подключения внутри расширения (OpenRouter, OpenAI, Claude, Gemini, DeepSeek или любой совместимый URL). API-ключи сохраняются на сервере в secrets.json через штатный /api/secrets/write и не светятся в настройках.\nПодключение, сохранённое без API-ключа, отправляет запросы с тем ключом, который активен для этого провайдера в SillyTavern, — то есть с ключом основного подключения. Впишите в подключение его собственный ключ, и оно будет работать при любом основном подключении; без своего ключа подключение запоминает ключ, с которым получило ответ.',
        },
        worker_prompts: {
            title: 'Редактируемые системные промпты воркеров',
            body: 'Позволяет менять инструкции, характер и правила для каждого из 4 генераторов расширения. Контекст чата, текущая хроника и обязательная JSON-схема ответа добавляются автоматически во втором сообщении (userPrompt), чтобы не сломать парсинг.',
        },
        generation_mode: {
            title: 'Управление генерацией — Авто / Вручную / Выкл',
            body: 'Решает, кто тратит токены на фоновые воркеры:\n• Авто: сверка сцены идёт после каждого N-го ответа, а драматургия — на смене сцен. Полностью без участия рук.\n• Вручную: ничего не генерируется само. После ответа в шапке появляется подсказка «✦ Сверка доступна», и вы запускаете её только когда сами захотите. Штамп хронологии всё равно считывается бесплатно.\n• Выкл: фоновых вызовов нет вообще — работают только ваши кнопки (/afa-pulse, Сверка сцены, Драматургия) и генерация на Столе.\nСовет: «Вручную» + ритм «раз в 2–3 ответа» даёт полный контроль над каждым обновлением.',
        },
        streaming: {
            title: 'Стриминг ответов воркеров',
            body: 'Когда включено, запрос воркера читается как поток токенов, а не как один блокирующий ответ — прогресс виден в строке статуса («поток… N симв.»).\nГде работает: сохранённые свои API (собственный SSE-ридер) и Connection Profile SillyTavern.\nГде не работает: путь «текущий API SillyTavern» использует generateRaw(), у которого нет флага стриминга — ответ ожидается целиком.\nЕсли поток закрылся без единого читаемого фрагмента (провайдер с непонятным форматом потока), тот же запрос один раз повторяется как обычный ответ без стриминга.\nКаждый воркер может переопределить общий переключатель.',
        },
        pending_advice: {
            title: 'Ожидающая сверка (ручной режим)',
            body: 'В ручном режиме расширение никогда не обращается к API само. Вместо этого после ответа ИИ появляется подсказка в один клик. Она запускает ровно ту же инкрементальную сверку сцены, что сделал бы авто-режим (плюс штамп хронологии), и исчезает, когда хроника обновлена.',
        },
        arc_director: {
            title: 'Развить только арки',
            body: 'Запускает Режиссёра в режиме арок:\n• Двигает фазы арок (зарождение → закладка → давление → готова) и выбирает следующую деталь без спойлеров.\n• Обновляет задачу на сцену и темп для следующего ответа.\n• Не трогает знания NPC, слепые зоны и отношения — для них есть отдельная кнопка «сверка персонажей».\nУдобно, когда нужно сдвинуть сюжетные линии, не перечитывая всю сцену.',
        },
        custom_injection: {
            title: 'Заметки автора в блоке аутлета',
            body: 'Блок <actave_fiction_advise> собирается из хроники: сцена, хронология, информационный барьер, факты и задача на сцену. Переписать эти строки вручную нельзя — следующая сверка их перегенерирует.\nА вот добавить свои постоянные инструкции можно: это поле. Всё, что вы введёте, добавляется секцией [AUTHOR NOTES] внутрь того же блока в каждом ответе и в любом чате — и учитывается в лимите токенов аутлета.\nЭто одна и та же настройка в двух местах: Инспектор аутлета (⚡ ток.) и Extensions → General, правки синхронны.',
        },
        chronology: {
            title: 'Поле хронологии',
            body: 'Поле даты/времени принимает любой текст, а расширение разбирает его в чип времени (🕰 07:15 · утро) и быстрые кнопки: −1 ч, +1 ч, +15 мин, +1 день.\n«✎ правка» открывает структурированный редактор (дата / время / часть дня / заметка) с живым предпросмотром — он всегда пишет тот же формат «Дата · ЧЧ:ММ (часть) · дополнительно», что и пресет, поэтому MemoryBooks и все читатели продолжают работать.\nЕсли поле закреплено (🔒), автоматические и ручные правки игнорируются, пока замок не снят.',
        },
        chrono_quick: {
            title: 'Быстрый сдвиг времени',
            body: '−1 ч / +1 ч / +15 мин двигают часы и переносят полночь (токен «День N» увеличивается сам). +1 день меняет только счётчик дня. Всё это обычная правка хроники — токены API не тратятся.',
        },
        present_cast: {
            title: 'Редактор персонажей в сцене',
            body: 'Каждый персонаж в кадре полностью редактируется: имя, действие/поза, физическое состояние и короткая заметка. Эти поля попадают в строку «On Stage» блока [SCENE & TIMELINE], поэтому писатель точно знает, кто в комнате и в каком состоянии.\n«✕» убирает ушедшего, «+ добавить персонажа» вводит нового.',
        },
        stage_cue_only: {
            title: 'Только задача на сцену',
            body: '«✦ сгенерировать задачу» запускает режиссёра с суженным заданием: он возвращает ТОЛЬКО активную задачу на сцену (режим + инструкция + окно возможностей). Фазы арок, закадровые ходы, темп и знания NPC остаются как были.\nПолезно, когда задача не сгенерировалась, устарела или нужен свежий импульс без правки всей хроники. «✎ править задачу» — ручная запись; она помечается «✎ написано вручную» и держится, пока её не заменит режиссёр.',
        },
        context_monitor: {
            title: 'Монитор контекста (👁)',
            body: 'Отдельное окно, которое открывается ПОВЕРХ основного окна и потому не может оказаться под ним.\n• Кнопка 👁 в шапке открывает его; та же кнопка, крестик ✕ в его углу или клавиша Esc закрывают.\n• По умолчанию оно открывается по центру основного окна, сразу под его шапкой, так что кнопки шапки остаются доступны. Его можно перетащить куда угодно — там оно и будет открываться дальше; двойной клик по заголовку возвращает его поверх основного окна.\n• После перезагрузки страницы оно не открывается само и закрывается вместе с основным окном. Пока в основном окне открыт диалог, монитор временно прячется и возвращается после его закрытия.\n\nОно показывает без догадок, что расширение держит в памяти прямо сейчас:\n• Привязка: персонаж, файл чата, ключ хранилища, время обновления.\n• Что сохранено: сцена, хронология, арки, знания NPC, связи, глубина снимков и отмен, ожидающая ручная сверка.\n• Блок в промпте: точный текст <actave_fiction_advise> для СЛЕДУЮЩЕГО ответа и его стоимость в токенах, а также какой транспорт и стриминг у каждого воркера.\n• Чужие хроники: любые блоки других чатов в этих метаданных — с удалением в один клик.\nКнопки: Обновить, Очистить блок в промпте (следующий ответ уйдёт без контекста Актаве), Очистить хронику этого чата (два клика для подтверждения).',
        },
        run_feedback: {
            title: 'Отчёт об успехе и ошибках',
            body: 'Каждая сверка теперь заканчивается явным результатом, а не тишиной:\n• Тост «✓ Сверка прошла успешно — локация: Кухня · персонажей 4 (+1)» при ручном запуске, либо точный текст ошибки при сбое.\n• В строке статуса окна остаётся метка «✓ 12:04» о последней успешной сверке в этом чате и «⚠ 12:04» при ошибке.\n• Монитор контекста повторяет результат последнего запуска — всегда видно, обновилась ли хроника на самом деле.\nЕсли воркер завис, в шапке появляется ⏹ Отменить, а сторожевой таймер снимает блокировку через 2,5 минуты.',
        },
        chat_isolation: {
            title: 'Изоляция чатов и перегенераций',
            body: 'У каждого файла чата своя хроника с отметкой персонажа и чата, к которому она принадлежит.\n• Смена персонажа/чата: старая хроника, буфер аутлета и вставка на глубину чистятся ДО загрузки нового чата, а воркеры, ещё отвечающие за прошлый чат, прерываются — их результат отбрасывается и не записывается.\n• Перегенерация/свайп: текст ответа получает отпечаток, поэтому новый свайп, перегенерация на месте или правка откатывают хронику к состоянию ДО этого ответа и сверяют уже новый текст.\n• Данные из прошлого чата не могут просочиться в новый.',
        },
    },
});

function getHelpTip(tipKey) {
    const lang = getUiLang();
    return HELP_TIPS[lang]?.[tipKey] || HELP_TIPS.en?.[tipKey] || null;
}

function getUiLang() {
    try {
        const s = getSettings();
        return s.uiLanguage === 'ru' ? 'ru' : 'en';
    } catch {
        return 'en';
    }
}

function tr(key, vars = null) {
    const lang = getUiLang();
    const dict = I18N[lang] || I18N.en;
    let str = dict[key] ?? I18N.en[key] ?? key;
    if (vars && typeof vars === 'object') {
        for (const [k, v] of Object.entries(vars)) {
            str = str.replaceAll(`{${k}}`, String(v ?? ''));
        }
    }
    return str;
}

function getPhaseLabel(phase) {
    return tr(`phase_${phase}`) || phase;
}

function getMomentumLabel(momentum) {
    return tr(`momentum_${momentum}`) || momentum;
}

function getPacingLabel(pacing) {
    return tr(`pacing_${pacing}`) || PACING_LABELS[pacing] || pacing;
}

function getModeLabel(mode) {
    const safe = ['auto', 'manual', 'off'].includes(mode) ? mode : 'auto';
    return tr(`mode_${safe}`);
}

function getStreamingLabel(flag) {
    if (flag === true) return tr('streamOn');
    if (flag === false) return tr('streamOff');
    return tr('streamFollowGlobal');
}

/* ================= Chronology Parsing & Editing (v1.10.0) ================= */

const DAY_PART_KEYS = ['', 'morning', 'afternoon', 'evening', 'night'];

/**
 * Splits a free-form chronology string ("Day 1 · 07:15 (morning)") into editable parts so it can
 * be edited with real inputs instead of one long textarea — while staying byte-compatible with
 * what the preset writes inline (﹝ Day 1 · 07:15 · Shelter ﹞).
 */
function parseChronology(raw) {
    const out = { date: '', time: '', part: '', extra: '' };
    const text = String(raw || '').trim();
    if (!text) return out;

    const parts = text.split(/\s*(?:·|\||—|\u00b7)\s*/).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
        const inline = part.match(/^(.*?)(\d{1,2}:\d{2})\s*(?:\(([^)]*)\))?\s*(.*)$/);
        if (inline && inline[2] && !out.time) {
            out.time = inline[2];
            if (inline[3]) out.part = inline[3].trim();
            const before = (inline[1] || '').trim();
            const after = (inline[4] || '').trim();
            if (before) out.date = out.date ? `${out.date} ${before}` : before;
            if (after) out.extra = out.extra ? `${out.extra} ${after}` : after;
            continue;
        }
        const paren = part.match(/^\(([^)]+)\)$/);
        if (paren && !out.part) {
            out.part = paren[1].trim();
            continue;
        }
        if (!out.date) out.date = part;
        else out.extra = out.extra ? `${out.extra} ${part}` : part;
    }
    return out;
}

function composeChronology({ date = '', time = '', part = '', extra = '' } = {}) {
    const bits = [];
    const d = String(date || '').trim();
    const t = String(time || '').trim();
    const p = String(part || '').trim();
    const e = String(extra || '').trim();
    if (d) bits.push(d);
    if (t && p) bits.push(`${t} (${p})`);
    else if (t) bits.push(t);
    else if (p) bits.push(`(${p})`);
    if (e) bits.push(e);
    return bits.filter(Boolean).join(' · ');
}

function shiftDayToken(dateText, days) {
    if (!days) return dateText;
    const re = /(\b(?:Day|День|day|день)\s*)(\d+)/;
    if (re.test(dateText)) {
        return dateText.replace(re, (m, pre, num) => `${pre}${Math.max(1, Number(num) + days)}`);
    }
    return dateText;
}

function shiftChronology(raw, { minutes = 0, days = 0 } = {}) {
    const parsed = parseChronology(raw);
    let { date, time, part } = parsed;

    if (minutes) {
        if (time) {
            const m = String(time).match(/^(\d{1,2}):(\d{2})$/);
            if (m) {
                let total = Number(m[1]) * 60 + Number(m[2]) + minutes;
                let dayShift = Math.floor(total / 1440);
                total = ((total % 1440) + 1440) % 1440;
                time = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
                if (dayShift !== 0) date = shiftDayToken(date, dayShift);
            }
        } else if (part) {
            const order = ['morning', 'afternoon', 'evening', 'night'];
            const cur = order.findIndex((k) => part.toLowerCase().includes(k));
            const step = minutes > 0 ? 1 : -1;
            const nextIdx = cur === -1 ? 0 : (cur + step + order.length) % order.length;
            part = tr(`dayPart_${order[nextIdx]}`);
        }
    }
    if (days) {
        date = shiftDayToken(date, days);
    }

    return composeChronology({ ...parsed, date, time, part });
}

/** Pretty label for the chronology chip: "07:15 · morning" or the raw value. */
function getChronologyChip(raw) {
    const parsed = parseChronology(raw);
    if (parsed.time || parsed.part) {
        return [parsed.time, parsed.part].filter(Boolean).join(' · ');
    }
    return String(raw || '').trim();
}

/* ================= Stage Cue (activeBrief) helpers ================= */

const BRIEF_MODES = ['breathe', 'seed', 'pressure', 'payoff', 'nudge'];

function normalizeBrief(rawBrief, state) {
    const brief = rawBrief && typeof rawBrief === 'object' ? rawBrief : {};
    const mode = BRIEF_MODES.includes(brief.mode) ? brief.mode : 'breathe';
    const arcIds = new Set((state?.chronicle?.threads || []).map((t) => t.id));
    const target = brief.targetArcId && arcIds.has(brief.targetArcId) ? brief.targetArcId : null;
    return {
        mode,
        targetThreadId: target,
        writerInstruction: String(brief.writerInstruction || '').trim(),
        opportunityWindow: String(brief.opportunityWindow || '').trim(),
        generatedAtScene: Number(state?.scene?.sceneNumber) || 1,
        source: brief.source || 'director',
        updatedAt: Date.now(),
    };
}

/* ================= State & Swipe-Safe Timeline Snapshots ================= */

function createEmptyStoryState() {
    return {
        version: 1,
        updatedAt: null,
        // v1.16.0: monotonic edit counter. Snapshots remember the revision they captured so a
        // stale snapshot can never overwrite newer user edits (deleted arcs coming back to life).
        revision: 0,
        lastProcessedMesId: -1,
        lastProcessedSwipeId: 0,
        scene: {
            sceneNumber: 1,
            lastSceneShiftMesId: -1,
            dateTime: '',
            location: '',
            lockDateTime: false,
            lockLocation: false,
            atmosphere: '',
            sceneNotes: '',
            momentum: 'continuous', // 'continuous' | 'scene_shift' | 'timeskip' | 'climax' | 'stagnation'
            pacingMode: 'drift', // 'drift' | 'arc' | 'aftermath'
            pacingOverride: null, // null (auto) | 'drift' | 'arc' | 'aftermath'
            presentCharacters: [], // { name, status, condition, notes }
        },
        characterWeb: {
            edges: [], // { id, from, to, relationship, attitude, tensionTrust }
            recentShifts: [], // string[]
        },
        knowledgeState: {
            characters: [], // { name, knows: string[], doesNotKnow: string[], believesIncorrectly: string[], secretAgenda: string }
        },
        chronicle: {
            storyType: 'Character-driven', // Detective | Political | Adventure | World-driven | Character-driven | Other
            keyIntel: [], // { id, item, origin, meaning }
            unresolved: [], // { id, question, whyItMatters }
            offScreen: [], // max 2: { id, who, doing, connectionToUser, heat }
            threads: [], // Internal key kept as `threads` for backwards-compatible chatMetadata storage
        },
        activeBrief: {
            mode: 'breathe', // 'breathe' | 'seed' | 'pressure' | 'payoff' | 'nudge'
            targetThreadId: null,
            writerInstruction: '',
            opportunityWindow: '',
            generatedAtScene: 1,
        },
    };
}

function uid(prefix = 'afa') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function deepClone(obj) {
    if (typeof structuredClone === 'function') {
        return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}

function getSettings() {
    const context = SillyTavern.getContext();
    const { extensionSettings } = context;

    if (!extensionSettings[MODULE_NAME] || typeof extensionSettings[MODULE_NAME] !== 'object') {
        extensionSettings[MODULE_NAME] = deepClone(DEFAULT_SETTINGS);
    }

    const s = extensionSettings[MODULE_NAME];
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
        if (!Object.hasOwn(s, key) || s[key] === undefined) {
            s[key] = deepClone(val);
        }
    }

    if (!s.workers || typeof s.workers !== 'object') {
        s.workers = deepClone(DEFAULT_WORKER_SETTINGS);
    } else {
        for (const [role, cfg] of Object.entries(DEFAULT_WORKER_SETTINGS)) {
            if (!s.workers[role] || typeof s.workers[role] !== 'object') {
                s.workers[role] = deepClone(cfg);
            } else {
                for (const [k, v] of Object.entries(cfg)) {
                    if (!Object.hasOwn(s.workers[role], k) || s.workers[role][k] === undefined) {
                        s.workers[role][k] = v;
                    }
                }
            }
        }
    }

    if (!Array.isArray(s.savedConnections)) {
        s.savedConnections = [];
    }
    if (!s.customPrompts || typeof s.customPrompts !== 'object') {
        s.customPrompts = deepClone(DEFAULT_SETTINGS.customPrompts);
    } else {
        for (const k of ['pulse', 'director', 'decompose', 'brainstorm', 'sceneDraft']) {
            if (typeof s.customPrompts[k] !== 'string') {
                s.customPrompts[k] = '';
            }
        }
    }
    if (!s.outletSections || typeof s.outletSections !== 'object') {
        s.outletSections = deepClone(DEFAULT_SETTINGS.outletSections);
    } else {
        for (const k of ['scene', 'knowledge', 'web', 'intel', 'brief', 'custom']) {
            if (typeof s.outletSections[k] !== 'boolean') {
                s.outletSections[k] = true;
            }
        }
    }
    if (!s.outletName || !String(s.outletName).trim()) {
        s.outletName = DEFAULT_OUTLET_NAME;
    }
    if (!['auto', 'manual', 'off'].includes(s.generationMode)) {
        s.generationMode = 'auto';
    }
    s.streaming = Boolean(s.streaming);
    if (typeof s.customInjection !== 'string') {
        s.customInjection = '';
    }

    return s;
}

function saveSettings() {
    const { saveSettingsDebounced } = SillyTavern.getContext();
    if (typeof saveSettingsDebounced === 'function') {
        saveSettingsDebounced();
    }
}

function normalizeArcEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const setups = Array.isArray(raw.plantedBreadcrumbs)
        ? raw.plantedBreadcrumbs
        : (Array.isArray(raw.confirmedSetups) ? raw.confirmedSetups : []);
    const curCue = raw.currentBreadcrumb || raw.currentSetup || {};
    return {
        id: raw.id || uid('arc'),
        title: String(raw.title || '').trim(),
        publicHint: String(raw.publicHint || raw.title || '').trim(),
        origin: raw.origin === 'director' ? 'director' : 'user',
        spoilerHidden: Boolean(raw.spoilerHidden),
        status: ['active', 'paused', 'resolved'].includes(raw.status) ? raw.status : 'active',
        phase: ['dormant', 'seed', 'pressure', 'ready', 'resolved'].includes(raw.phase) ? raw.phase : 'seed',
        secretPayoff: String(raw.secretPayoff || '').trim(),
        requiredSeeds: Math.max(1, Number(raw.requiredSeeds ?? raw.requiredSetups) || 2),
        plantedBreadcrumbs: setups,
        lastPlantedScene: Number(raw.lastPlantedScene) || 0,
        currentBreadcrumb: {
            clue: String(curCue.clue || '').trim(),
            opportunityWindow: String(curCue.opportunityWindow || '').trim(),
        },
        payoffWindow: String(raw.payoffWindow || '').trim(),
        lastShift: String(raw.lastShift || '').trim(),
        // When the user last changed this arc by hand; a rollback of the ledger keeps such arcs
        ...(Number(raw.userEditedAt) > 0 ? { userEditedAt: Number(raw.userEditedAt) } : {}),
    };
}

/**
 * ================= Chat Isolation Layer (v1.8.0) =================
 *
 * Every ledger container carries an `owner` stamp (character + chat file). Because background
 * workers are async (LLM latency can be 30s+), a reply from chat A can land after the user has
 * already switched to chat B — the classic "old character's data leaked into the new chat" bug.
 * Two guards prevent it:
 *   1. Ownership: `ensureChatContainer()` purges a container whose owner stamp belongs to another chat.
 *   2. Epoch tokens: every worker captures a token (epoch + signature) before awaiting; results whose
 *      token is no longer live are discarded and never written to storage.
 */
let chatEpoch = 0;
let chatEpochSignature = null;
const activeWorkerAborts = new Set();

function getChatIdentity() {
    const context = SillyTavern.getContext();
    const charId = context.characterId;
    const groupId = context.groupId;
    let characterKey;
    if (groupId !== undefined && groupId !== null && String(groupId).trim() !== '') {
        characterKey = `group:${String(groupId)}`;
    } else if (charId !== undefined && charId !== null && String(charId).trim() !== '') {
        characterKey = `char:${String(charId)}`;
    } else {
        characterKey = `name:${String(context.name2 || '').trim().toLowerCase()}`;
    }
    return {
        chatId: String(context.chatId || ''),
        characterKey,
        charName: String(context.name2 || ''),
    };
}

function getChatSignature(identity = null) {
    const id = identity || getChatIdentity();
    return `${id.characterKey}::${id.chatId}`;
}

function currentChatSignature() {
    return getChatSignature();
}

function bumpChatEpoch(reason = 'chat-change') {
    chatEpoch += 1;
    chatEpochSignature = currentChatSignature();
    volatileContainer = null; // never carry an unresolved-chat scratch ledger across a switch
    abortActiveWorkerRequests(reason);
    return chatEpoch;
}

function captureChatToken(extra = {}) {
    // Self-healing: if the chat changed without us seeing CHAT_CHANGED, rotate the epoch here so
    // every task started earlier is invalidated even before an event arrives.
    const sig = currentChatSignature();
    if (chatEpochSignature === null) {
        chatEpochSignature = sig;
    } else if (chatEpochSignature !== sig) {
        chatEpoch += 1;
        chatEpochSignature = sig;
    }
    return {
        epoch: chatEpoch,
        signature: chatEpochSignature,
        chatId: getChatIdentity().chatId,
        ...extra,
    };
}

function isChatTokenLive(token) {
    if (!token) return false;
    if (token.epoch !== chatEpoch) return false;
    return token.signature === currentChatSignature();
}

function createWorkerAbort() {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (controller) activeWorkerAborts.add(controller);
    return controller;
}

function releaseWorkerAbort(controller) {
    if (controller) activeWorkerAborts.delete(controller);
}

/**
 * Invalidates every captured worker token (epoch++), then aborts the in-flight requests.
 * Needed on cancel / swipe / delete, where the chat itself did not change but the running
 * worker's answer is already outdated.
 */
function invalidatePendingWork(reason = 'stale') {
    chatEpoch += 1;
    return abortActiveWorkerRequests(reason);
}

function abortActiveWorkerRequests(reason = 'stale') {
    if (activeWorkerAborts.size === 0) return 0;
    let count = 0;
    for (const controller of Array.from(activeWorkerAborts)) {
        try {
            controller.abort(new Error(`Aborted: ${reason}`));
            count += 1;
        } catch {
            // Ignore
        }
        activeWorkerAborts.delete(controller);
    }
    return count;
}

function createEmptyStore(identity = null) {
    const id = identity || getChatIdentity();
    return {
        version: 2,
        owner: id.chatId
            ? {
                characterKey: id.characterKey,
                chatId: id.chatId,
                charName: id.charName,
                signature: getChatSignature(id),
                boundAt: new Date().toISOString(),
            }
            : null,
        createdAt: new Date().toISOString(),
        current: createEmptyStoryState(),
        // v1.16.0: ids of arcs the user deleted on purpose. Worker output and snapshot restores
        // may never re-introduce them.
        deletedArcIds: [],
        snapshots: [],
        undoStack: [],
        lastRun: null,
    };
}

/* ================= Scoped Per-Chat Storage (v1.8.1) =================
 * A single global container inside `chatMetadata` was still vulnerable to SillyTavern copying
 * metadata between chats (branch/new-chat templates) and to stale async writes. Storage is now a
 * MAP keyed by the chat signature: a chat can only ever read its own bucket, and anything else is
 * explicitly listed and can be purged from the Context Monitor.
 */

function getStoreRoot(createIfMissing = true) {
    const md = SillyTavern.getContext().chatMetadata;
    if (!md) return null;
    if (!md[STORE_ROOT_KEY] || typeof md[STORE_ROOT_KEY] !== 'object') {
        if (!createIfMissing) return null;
        md[STORE_ROOT_KEY] = { version: 2, chats: {} };
    }
    const root = md[STORE_ROOT_KEY];
    if (!root.chats || typeof root.chats !== 'object') root.chats = {};
    root.version = 2;
    return root;
}

function getScopedKey(identity = null) {
    const id = identity || getChatIdentity();
    return id.chatId ? getChatSignature(id) : 'pending';
}

function migrateLegacyContainer(identity, root) {
    const md = SillyTavern.getContext().chatMetadata;
    const legacy = md?.[METADATA_KEY];
    if (!legacy || typeof legacy !== 'object') return;

    const key = getScopedKey(identity);
    const currentSig = getChatSignature(identity);
    const legacySig = legacy.owner?.signature
        || (legacy.owner?.characterKey || legacy.owner?.chatId
            ? `${legacy.owner.characterKey || ''}::${legacy.owner.chatId || ''}`
            : null);
    const adoptable = !legacySig || legacySig === currentSig || key === 'pending';

    if (adoptable && !root.chats[key]) {
        root.chats[key] = {
            ...legacy,
            version: 2,
            owner: {
                characterKey: identity.characterKey,
                chatId: identity.chatId,
                charName: identity.charName,
                signature: currentSig,
                boundAt: legacy.owner?.boundAt || new Date().toISOString(),
            },
            createdAt: legacy.createdAt || legacy.owner?.boundAt || new Date().toISOString(),
            lastRun: legacy.lastRun || null,
        };
        console.info('[Actave\'s Fiction Advise] Migrated legacy ledger into the scoped per-chat store.');
    } else if (!adoptable) {
        console.warn(
            "[Actave's Fiction Advise] Dropped a legacy ledger that belonged to another chat:",
            legacySig,
        );
    }
    try {
        delete md[METADATA_KEY];
    } catch {
        // Ignore
    }
}

function listStoreEntries() {
    const root = getStoreRoot(false);
    if (!root) return [];
    const activeKey = getScopedKey();
    return Object.entries(root.chats)
        .filter(([, store]) => store && typeof store === 'object')
        .map(([key, store]) => ({
            key,
            active: key === activeKey,
            charName: store.owner?.charName || '',
            chatId: store.owner?.chatId || '',
            updatedAt: store.current?.updatedAt || null,
            arcs: Array.isArray(store.current?.chronicle?.threads) ? store.current.chronicle.threads.length : 0,
            npcs: Array.isArray(store.current?.knowledgeState?.characters) ? store.current.knowledgeState.characters.length : 0,
            snapshots: Array.isArray(store.snapshots) ? store.snapshots.length : 0,
        }));
}

function purgeForeignStores() {
    const root = getStoreRoot(false);
    if (!root) return 0;
    const activeKey = getScopedKey();
    let removed = 0;
    for (const key of Object.keys(root.chats)) {
        if (key !== activeKey) {
            delete root.chats[key];
            removed += 1;
        }
    }
    if (removed > 0) {
        const md = SillyTavern.getContext().chatMetadata;
        if (typeof SillyTavern.getContext().saveMetadataDebounced === 'function') {
            SillyTavern.getContext().saveMetadataDebounced();
        } else if (md) {
            // Metadata is persisted by SillyTavern on the next save tick
        }
    }
    return removed;
}

/** Hard reset of the CURRENT chat's ledger: state, snapshots, undo history, last run report. */
function wipeCurrentContainer({ keepOwner = true } = {}) {
    const root = getStoreRoot(true);
    if (!root) return false;
    const identity = getChatIdentity();
    const key = getScopedKey(identity);
    const fresh = createEmptyStore(identity);
    if (keepOwner && root.chats[key]?.owner?.boundAt) {
        fresh.createdAt = root.chats[key].createdAt || fresh.createdAt;
    }
    root.chats[key] = fresh;
    const context = SillyTavern.getContext();
    if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
    return true;
}

/**
 * Returns true when the stored container belongs to the active chat. Legacy containers
 * (pre-1.8, no owner stamp) are adopted instead of wiped, so upgrades keep existing state.
 */
function isStoreOwnedByCurrentChat(store) {
    if (!store || typeof store !== 'object') return false;
    const id = getChatIdentity();
    if (!id.chatId) return true; // Chat not resolved yet (startup) — do not judge ownership
    if (!store.owner || typeof store.owner !== 'object') return true;
    const ownerSignature = store.owner.signature
        || `${store.owner.characterKey || ''}::${store.owner.chatId || ''}`;
    if (!ownerSignature || ownerSignature === '::') return true;
    return ownerSignature === getChatSignature(id);
}

let volatileContainer = null;

/**
 * Storage is keyed strictly by the chat signature. While SillyTavern has not resolved `chatId`
 * yet (fresh chat / early boot) we refuse to persist or adopt anything: a temporary in-memory
 * container is used instead, so an unresolved chat can never swallow another chat's ledger.
 */
function ensureChatContainer() {
    const context = SillyTavern.getContext();
    const { chatMetadata } = context;
    if (!chatMetadata) return null;

    const identity = getChatIdentity();

    if (!identity.chatId) {
        if (!volatileContainer || volatileContainer.owner?.characterKey !== identity.characterKey) {
            volatileContainer = createEmptyStore(identity);
        }
        return volatileContainer;
    }
    volatileContainer = null;

    const root = getStoreRoot(true);
    if (!root) return null;

    // One-time upgrade from the v1.5–v1.8.0 single-container layout
    migrateLegacyContainer(identity, root);

    const scopedKey = getScopedKey(identity);

    // Drop the legacy 'pending' bucket of older builds instead of adopting it blindly
    if (root.chats.pending) {
        delete root.chats.pending;
    }

    let store = root.chats[scopedKey];
    if (!store || typeof store !== 'object' || (store.owner && !isStoreOwnedByCurrentChat(store))) {
        if (store && store.owner) {
            console.info(
                "[Actave's Fiction Advise] Replaced a ledger bucket that was stamped for another chat:",
                store.owner,
            );
        }
        store = createEmptyStore(identity);
        root.chats[scopedKey] = store;
    }

    // Keep the ownership stamp in sync with the active chat
    if (identity.chatId) {
        const sig = getChatSignature(identity);
        if (!store.owner || typeof store.owner !== 'object') {
            store.owner = {
                characterKey: identity.characterKey,
                chatId: identity.chatId,
                charName: identity.charName,
                signature: sig,
                boundAt: new Date().toISOString(),
            };
        } else {
            store.owner.characterKey = identity.characterKey;
            store.owner.chatId = identity.chatId;
            store.owner.charName = identity.charName;
            store.owner.signature = sig;
        }
    }
    if (!Array.isArray(store.snapshots)) store.snapshots = [];
    if (!Array.isArray(store.undoStack)) store.undoStack = [];

    if (!store.current || typeof store.current !== 'object') {
        store.current = createEmptyStoryState();
    }
    if (!Array.isArray(store.snapshots)) {
        store.snapshots = [];
    }
    if (!Array.isArray(store.undoStack)) {
        store.undoStack = [];
    }

    const empty = createEmptyStoryState();
    store.current.scene = { ...empty.scene, ...(store.current.scene || {}) };
    store.current.characterWeb = { ...empty.characterWeb, ...(store.current.characterWeb || {}) };
    store.current.knowledgeState = { ...empty.knowledgeState, ...(store.current.knowledgeState || {}) };
    store.current.chronicle = { ...empty.chronicle, ...(store.current.chronicle || {}) };
    store.current.activeBrief = { ...empty.activeBrief, ...(store.current.activeBrief || {}) };

    // Accept `arcs` alias if imported from external JSON
    if (!Array.isArray(store.current.chronicle.threads) && Array.isArray(store.current.chronicle.arcs)) {
        store.current.chronicle.threads = store.current.chronicle.arcs;
    }

    if (!Array.isArray(store.current.scene.presentCharacters)) store.current.scene.presentCharacters = [];
    if (!Array.isArray(store.current.characterWeb.edges)) store.current.characterWeb.edges = [];
    if (!Array.isArray(store.current.characterWeb.recentShifts)) store.current.characterWeb.recentShifts = [];
    if (!Array.isArray(store.current.knowledgeState.characters)) store.current.knowledgeState.characters = [];
    if (!Array.isArray(store.current.chronicle.keyIntel)) store.current.chronicle.keyIntel = [];
    if (!Array.isArray(store.current.chronicle.unresolved)) store.current.chronicle.unresolved = [];
    if (!Array.isArray(store.current.chronicle.offScreen)) store.current.chronicle.offScreen = [];
    if (!Array.isArray(store.current.chronicle.threads)) {
        store.current.chronicle.threads = [];
    } else {
        store.current.chronicle.threads = store.current.chronicle.threads.map(normalizeArcEntry).filter(Boolean);
    }

    return store;
}

function getStoryState() {
    const store = ensureChatContainer();
    return store ? store.current : createEmptyStoryState();
}

async function saveStoryState(newState, { recordSnapshot = false, mesId = null, swipeId = null, token = null } = {}) {
    // Isolation guard: a background worker that started in another chat (or on another swipe)
    // must never write its result into the currently open chat.
    if (token && !isChatTokenLive(token)) {
        console.info("[Actave's Fiction Advise] Discarded stale async result (chat/swipe changed).");
        return false;
    }

    const context = SillyTavern.getContext();
    const store = ensureChatContainer();
    if (!store) return false;

    newState.updatedAt = new Date().toISOString();
    // Monotonic: the revision of the state being written is always >= the stored one.
    newState.revision = Math.max(Number(store.current?.revision) || 0, Number(newState.revision) || 0) + 1;
    if (mesId !== null && mesId !== undefined) {
        newState.lastProcessedMesId = mesId;
    }
    if (swipeId !== null && swipeId !== undefined) {
        newState.lastProcessedSwipeId = swipeId;
    }

    if (newState.chronicle && Array.isArray(newState.chronicle.arcs) && !Array.isArray(newState.chronicle.threads)) {
        newState.chronicle.threads = newState.chronicle.arcs.map(normalizeArcEntry).filter(Boolean);
    }

    store.current = deepClone(newState);
    logEvent('state.saved', {
        rev: newState.revision,
        mesId: newState.lastProcessedMesId,
        swipeId: newState.lastProcessedSwipeId,
        arcs: Array.isArray(newState.chronicle?.threads) ? newState.chronicle.threads.length : 0,
        snapshot: Boolean(recordSnapshot),
    });

    if (recordSnapshot && mesId !== null && mesId >= 0) {
        const sId = swipeId ?? 0;
        const snapKey = `${mesId}:${sId}`;
        const existingIdx = store.snapshots.findIndex((s) => s.key === snapKey);
        const chatArr = Array.isArray(context.chat) ? context.chat : [];
        const entry = {
            key: snapKey,
            mesId,
            swipeId: sId,
            timestamp: Date.now(),
            revision: newState.revision,
            fingerprint: messageFingerprint(chatArr[mesId]?.mes || ''),
            state: deepClone(newState),
        };
        if (existingIdx !== -1) {
            store.snapshots[existingIdx] = entry;
        } else {
            store.snapshots.push(entry);
        }
        const chatLen = Array.isArray(context.chat) ? context.chat.length : Infinity;
        store.snapshots = store.snapshots
            .filter((s) => s.mesId < chatLen)
            .slice(-MAX_SNAPSHOTS);
    }

    if (typeof context.saveMetadataDebounced === 'function') {
        context.saveMetadataDebounced();
    } else if (typeof context.saveMetadata === 'function') {
        await context.saveMetadata();
    }
    return true;
}

/** Cheap structural fingerprint of a chat message, used to detect in-place regeneration/edits. */
function messageFingerprint(text) {
    const raw = String(text || '');
    if (!raw) return '0:';
    let hash = 0;
    const sample = `${raw.slice(0, 160)}\u0001${raw.slice(-160)}\u0001${raw.length}`;
    for (let i = 0; i < sample.length; i++) {
        hash = (hash * 31 + sample.charCodeAt(i)) | 0;
    }
    return `${raw.length}:${hash.toString(36)}`;
}

/* ================= Deleted-Arc Tombstones (v1.16.0) =================
 * A ledger state can be re-applied from three different places (snapshots, undo, worker output).
 * If the user deleted an arc, every one of those paths could bring it back — which is exactly the
 * "arc came back out of nowhere after a Tavern restart" report. Tombstones are the single source of
 * truth for "this arc is gone", and they are filtered on every path that re-applies saved data.
 */
function getArcTombstones(store = null) {
    const s = store || ensureChatContainer();
    if (!s) return [];
    if (!Array.isArray(s.deletedArcIds)) s.deletedArcIds = [];
    return s.deletedArcIds;
}

function normalizeArcTitleKey(title) {
    return String(title || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 120);
}

function markArcDeleted(id, title = '') {
    if (!id) return;
    const store = ensureChatContainer();
    if (!store) return;
    const list = getArcTombstones(store);
    if (!list.includes(id)) list.push(id);
    // Keep the list bounded — only the most recent deletions matter.
    if (list.length > 300) store.deletedArcIds = list.slice(-300);
    // Titles guard against the worker re-introducing the same arc under a fresh id.
    if (title) {
        const key = normalizeArcTitleKey(title);
        if (key) {
            if (!Array.isArray(store.deletedArcTitles)) store.deletedArcTitles = [];
            if (!store.deletedArcTitles.includes(key)) store.deletedArcTitles.push(key);
            if (store.deletedArcTitles.length > 300) store.deletedArcTitles = store.deletedArcTitles.slice(-300);
        }
    }
    if (typeof logEvent === 'function') logEvent('arc.deleted', { id, title });
}

function clearArcTombstone(id, title = '') {
    const store = ensureChatContainer();
    if (!store) return;
    if (Array.isArray(store.deletedArcIds)) store.deletedArcIds = store.deletedArcIds.filter((x) => x !== id);
    if (title && Array.isArray(store.deletedArcTitles)) {
        const key = normalizeArcTitleKey(title);
        store.deletedArcTitles = store.deletedArcTitles.filter((x) => x !== key);
    }
}

/** Drops every arc the user deleted from a state object (in place) and reports how many died. */
function applyArcTombstones(state) {
    if (!state || !state.chronicle || !Array.isArray(state.chronicle.threads)) return state;
    const dead = getArcTombstones();
    const storeRef = ensureChatContainer();
    const deadTitles = Array.isArray(storeRef?.deletedArcTitles) ? storeRef.deletedArcTitles : [];
    if (!dead.length && !deadTitles.length) return state;
    const before = state.chronicle.threads.length;
    state.chronicle.threads = state.chronicle.threads.filter(
        (t) => t && !dead.includes(t.id) && !deadTitles.includes(normalizeArcTitleKey(t.title)),
    );
    if (state.activeBrief?.targetThreadId && dead.includes(state.activeBrief.targetThreadId)) {
        state.activeBrief = {
            mode: 'breathe',
            targetThreadId: null,
            writerInstruction: '',
            opportunityWindow: '',
            generatedAtScene: state.scene?.sceneNumber || 1,
        };
    }
    const removed = before - state.chronicle.threads.length;
    if (removed > 0 && typeof logEvent === 'function') {
        logEvent('persist.tombstone-filter', { removed, tombstones: dead.length });
    }
    return state;
}

/* ---- What a rollback keeps ---------------------------------------------------
 * Rolling the ledger back to an earlier snapshot undoes what the MACHINE learned from a reply
 * that no longer exists (swiped, regenerated, edited or deleted). It used to undo the user's own
 * work just the same: an arc written by hand, a scene field corrected by hand — everything done
 * after that snapshot vanished at the first swipe (v1.17.4 and earlier).
 *
 * The last snapshot of the discarded reply is the base. Nothing but the user changes the ledger
 * after such a snapshot, so everything in which the live ledger differs from it was changed by the
 * user, and is put back on top of the earlier snapshot. What the machine itself changed in the
 * meantime is left out, as before. */

/** Bookkeeping of the restored ledger: never taken from the ledger that is being rolled back. */
const ROLLBACK_KEPT_KEYS = new Set(['revision', 'updatedAt', 'lastProcessedMesId', 'lastProcessedSwipeId']);

function isPlainObjectValue(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sameJson(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

/** The field by which the items of a list keep their identity, or null for a list without one. */
function listItemKey(list) {
    if (!Array.isArray(list) || !list.length || !list.every(isPlainObjectValue)) return null;
    if (list.every((item) => typeof item.id === 'string' && item.id)) return 'id';
    if (list.every((item) => typeof item.name === 'string' && item.name)) return 'name';
    return null;
}

/**
 * Returns `target` with every change from `base` to `live` applied onto it.
 * @param {*} base   the state the machine last wrote (the snapshot of the discarded reply)
 * @param {*} live   the state as it is now
 * @param {*} target the state being restored (the earlier snapshot)
 */
function mergeUserChanges(base, live, target, depth = 0) {
    if (sameJson(base, live)) return target;
    if (isPlainObjectValue(base) && isPlainObjectValue(live) && isPlainObjectValue(target)) {
        const out = { ...target };
        for (const key of Object.keys(live)) {
            if (depth === 0 && ROLLBACK_KEPT_KEYS.has(key)) continue;
            // Untouched by the user: the restored ledger keeps its own value
            if (sameJson(base[key], live[key])) continue;
            out[key] = key in base && key in target
                ? mergeUserChanges(base[key], live[key], target[key], depth + 1)
                : deepClone(live[key]);
        }
        for (const key of Object.keys(base)) {
            // Removed by the user
            if (!(key in live)) delete out[key];
        }
        return out;
    }
    if (Array.isArray(base) && Array.isArray(live) && Array.isArray(target)) {
        return mergeUserList(base, live, target, depth + 1);
    }
    return deepClone(live);
}

function mergeUserList(base, live, target, depth) {
    const key = listItemKey(base) || listItemKey(live);
    // A list whose items have no identity of their own is replaced as a whole
    if (!key) return deepClone(live);
    const baseKeys = new Set(base.map((item) => item[key]));
    const liveByKey = new Map(live.map((item) => [item[key], item]));
    const out = [];
    for (const item of target) {
        const id = item?.[key];
        const inBase = baseKeys.has(id);
        const inLive = liveByKey.has(id);
        // Present when the snapshot was taken and gone now: the user removed it
        if (inBase && !inLive) continue;
        if (inLive) {
            const was = base.find((x) => x[key] === id);
            out.push(mergeUserChanges(was, liveByKey.get(id), item, depth));
        } else {
            // Removed by the machine in the meantime: the restored ledger keeps it
            out.push(item);
        }
    }
    for (const item of live) {
        // Added by the user
        if (!baseKeys.has(item[key]) && !out.some((x) => x?.[key] === item[key])) out.push(deepClone(item));
    }
    return out;
}

/**
 * The arcs the user made or changed by hand are put back onto a ledger that is being rolled back,
 * whatever the snapshots say: written by hand (origin 'user'), drafted at the Desk, or changed by
 * hand since the snapshot being restored (`userEditedAt` after `restoredAt`).
 */
function keepHandMadeArcs(live, restored, restoredAt = 0) {
    if (!live?.chronicle?.threads || !Array.isArray(restored?.chronicle?.threads)) return restored;
    for (const arc of live.chronicle.threads) {
        const editedAt = Number(arc.userEditedAt) || 0;
        if (arc.origin !== 'user' && !(editedAt > 0)) continue;
        const at = restored.chronicle.threads.findIndex((t) => t.id === arc.id);
        if (at === -1) {
            if (arc.origin === 'user' || editedAt > restoredAt) restored.chronicle.threads.push(deepClone(arc));
        } else if (editedAt > restoredAt) {
            restored.chronicle.threads[at] = deepClone(arc);
        }
    }
    return restored;
}

function reconcileTimelineWithChat() {
    const context = SillyTavern.getContext();
    const store = ensureChatContainer();
    if (!store || !Array.isArray(context.chat)) return false;

    const chat = context.chat;
    if (chat.length === 0) {
        store.current = createEmptyStoryState();
        store.snapshots = [];
        return true;
    }

    const lastIdx = chat.length - 1;
    const lastMes = chat[lastIdx];
    const activeSwipeId = lastMes?.swipe_id ?? 0;
    const exactKey = `${lastIdx}:${activeSwipeId}`;

    // The newest snapshot of the reply that is being discarded — looked up BEFORE any snapshot is
    // dropped: SillyTavern removes the last reply itself before a regeneration starts, so by then
    // it is no longer among the messages of the chat
    const processedMesId = Number(store.current?.lastProcessedMesId);
    const baseSnap = [...store.snapshots]
        .filter((s) => s.mesId === lastIdx || (Number.isFinite(processedMesId) && s.mesId === processedMesId))
        .sort((a, b) => b.timestamp - a.timestamp)[0] || null;

    store.snapshots = store.snapshots.filter((s) => s.mesId <= lastIdx);

    const liveFingerprint = messageFingerprint(lastMes?.mes || '');

    const rollBackToEarlier = () => {
        const liveState = store.current;
        const earlier = [...store.snapshots]
            .filter((s) => s.mesId < lastIdx)
            .sort((a, b) => b.mesId - a.mesId)[0];
        // The snapshot of the reply that is being discarded: what the machine last wrote
        const base = baseSnap;
        let restored = earlier ? deepClone(earlier.state) : createEmptyStoryState();
        // The user's own changes go back on top, whatever else is rolled back
        if (base) restored = mergeUserChanges(base.state, liveState, restored);
        restored = keepHandMadeArcs(liveState, restored, Number(earlier?.timestamp) || 0);
        const kept = base ? 'changes' : 'hand-made arcs';
        // The revision keeps counting: a rolled-back ledger is still the newest there is
        restored.revision = Math.max(Number(restored.revision) || 0, Number(liveState?.revision) || 0);
        store.current = applyArcTombstones(restored);
        if (typeof logEvent === 'function') {
            logEvent('reconcile.rollback', {
                toMesId: earlier ? earlier.mesId : null,
                kept,
                arcs: Array.isArray(store.current?.chronicle?.threads) ? store.current.chronicle.threads.length : 0,
            });
        }
        // Never let stale snapshots of the regenerated message resurrect old prose info
        store.snapshots = store.snapshots.filter((s) => s.mesId < lastIdx);
        store.undoStack = Array.isArray(store.undoStack) ? store.undoStack : [];
        if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
        return true;
    };

    const exactSnap = store.snapshots.find((s) => s.key === exactKey);
    if (exactSnap) {
        // Same mesId:swipeId but different text = the reply was regenerated or edited in place
        if (exactSnap.fingerprint && exactSnap.fingerprint !== liveFingerprint) {
            return rollBackToEarlier();
        }
        // v1.16.0: the saved snapshot is only allowed to win when nothing newer exists.
        // Any manual edit (arc deleted, arc renamed, note added) bumps `revision`, so the live
        // ledger stays authoritative and deleted content cannot be re-applied on reload.
        const liveRev = Number(store.current?.revision) || 0;
        const snapRev = Number(exactSnap.revision) || 0;
        // Nothing newer to learn from the snapshot: the live ledger was written at or after it.
        // (This also stops the log from filling up with a restore line on every state read.)
        if (liveRev >= snapRev) {
            return false;
        }
        store.current = applyArcTombstones(deepClone(exactSnap.state));
        if (typeof logEvent === 'function') logEvent('reconcile.snapshot-restore', { liveRev, snapRev, key: exactKey });
        if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
        return true;
    }

    const curMesId = store.current.lastProcessedMesId ?? -1;
    const curSwipeId = store.current.lastProcessedSwipeId ?? 0;

    if (curMesId > lastIdx || (curMesId === lastIdx && curSwipeId !== activeSwipeId)) {
        return rollBackToEarlier();
    }

    return false;
}

function cleanMessageText(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    return rawText
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<!--\s*CHARACTER PSYCHE[\s\S]*?-->/gi, '')
        .replace(/<!--\s*(?:SCENE STATE|CHARACTER WEB|CHRONICLE|KNOWLEDGE STATE)[\s\S]*?-->/gi, '')
        .replace(/<details>\s*<summary>\s*(?:Scene State|Character Web|Chronicle|Knowledge State)\s*<\/summary>[\s\S]*?<\/details>/gi, '')
        .replace(/\n*OOC:\s*[^\n]+$/gim, '')
        .trim();
}

const MAX_UNDO_STEPS = 12;

function pushUndoSnapshot(stateToBackup = null) {
    const store = ensureChatContainer();
    if (!store) return;
    const snap = deepClone(stateToBackup || store.current);
    store.undoStack.push(snap);
    if (store.undoStack.length > MAX_UNDO_STEPS) {
        store.undoStack = store.undoStack.slice(-MAX_UNDO_STEPS);
    }
}

function canUndoState() {
    const store = ensureChatContainer();
    return Boolean(store && Array.isArray(store.undoStack) && store.undoStack.length > 0);
}

async function undoStoryState() {
    const store = ensureChatContainer();
    if (!store || !Array.isArray(store.undoStack) || store.undoStack.length === 0) {
        return null;
    }
    const prev = store.undoStack.pop();
    if (prev && prev.chronicle && Array.isArray(prev.chronicle.threads)) {
        for (const t of prev.chronicle.threads) clearArcTombstone(t?.id);
    }
    const context = SillyTavern.getContext();
    const chat = context.chat || [];
    const lastIdx = chat.length - 1;
    const swipeId = chat[lastIdx]?.swipe_id ?? 0;
    await saveStoryState(prev, {
        recordSnapshot: lastIdx >= 0,
        mesId: lastIdx >= 0 ? lastIdx : prev.lastProcessedMesId,
        swipeId,
    });
    return prev;
}

/**
 * Extracts concrete Date/Time and Location directly from an inline scene header stamp in AI replies, e.g.:
 *   ﹝ 14 ноября 1894, среда · 21:40 · Особняк Вейлов, кабинет ﹞
 *   〔 Nov 14, Wednesday · 21:40 · Upstairs Study 〕
 *   ⟦ 14 ноября, среда | 21:40 | Кабинет ⟧
 */
function extractInlineTimelineStamp(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;
    const stripped = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    const bracketMatch = stripped.match(/(?:^|\n)\s*[﹝〔⟦]\s*([^﹞〕⟧\n]{6,180}?)\s*[﹞〕⟧]/);
    if (bracketMatch) {
        const inner = bracketMatch[1].trim();
        const parts = inner.split(/\s*(?:·|\||—)\s*/).map((p) => p.trim()).filter(Boolean);
        if (parts.length >= 3) {
            const location = parts[parts.length - 1];
            const dateTime = parts.slice(0, -1).join(' · ');
            return { dateTime, location };
        }
        if (parts.length === 2) {
            return { dateTime: parts[0], location: parts[1] };
        }
    }

    const explicitMatch = stripped.match(/\[\s*(?:Timeline|Хронология|Дата\/время)\s*:\s*([^|\]]+?)\s*\|\s*(?:Location|Локация|Место)\s*:\s*([^\]]+?)\s*\]/i);
    if (explicitMatch) {
        return {
            dateTime: explicitMatch[1].trim(),
            location: explicitMatch[2].trim(),
        };
    }

    return null;
}

/* ---- Chronology localisation (v1.10.1) --------------------------------------
 * The inline ﹝ Date · Time · Location ﹞ stamp always arrives in the language of the
 * prose, and the ledger language may be a different one. Dates are therefore
 * localised deterministically (months / weekdays / day parts / "Day N") at zero
 * token cost, so a Russian story can keep an English ledger. Location strings are
 * left untouched on purpose: they are in-world proper nouns.
 */
const CHRONO_RU_TO_EN = Object.freeze({
    'января': 'January', 'февраля': 'February', 'марта': 'March', 'апреля': 'April', 'мая': 'May',
    'июня': 'June', 'июля': 'July', 'августа': 'August', 'сентября': 'September', 'октября': 'October',
    'ноября': 'November', 'декабря': 'December',
    'январь': 'January', 'февраль': 'February', 'март': 'March', 'апрель': 'April', 'май': 'May',
    'июнь': 'June', 'июль': 'July', 'август': 'August', 'сентябрь': 'September', 'октябрь': 'October',
    'ноябрь': 'November', 'декабрь': 'December',
    'понедельник': 'Monday', 'вторник': 'Tuesday', 'среда': 'Wednesday', 'среду': 'Wednesday',
    'четверг': 'Thursday', 'пятница': 'Friday', 'пятницу': 'Friday', 'суббота': 'Saturday',
    'субботу': 'Saturday', 'воскресенье': 'Sunday',
    'утро': 'morning', 'утром': 'morning', 'утра': 'morning', 'вечер': 'evening', 'вечером': 'evening',
    'вечера': 'evening', 'ночь': 'night', 'ночью': 'night', 'ночи': 'night',
});

const CHRONO_EN_TO_RU = Object.freeze({
    'january': 'января', 'february': 'февраля', 'march': 'марта', 'april': 'апреля', 'may': 'мая',
    'june': 'июня', 'july': 'июля', 'august': 'августа', 'september': 'сентября', 'october': 'октября',
    'november': 'ноября', 'december': 'декабря',
    'monday': 'понедельник', 'tuesday': 'вторник', 'wednesday': 'среда', 'thursday': 'четверг',
    'friday': 'пятница', 'saturday': 'суббота', 'sunday': 'воскресенье',
    'morning': 'утро', 'afternoon': 'день', 'evening': 'вечер', 'night': 'ночь',
});

function localizeChronologyText(text, target = null) {
    if (!text || typeof text !== 'string') return text;
    let lang = target;
    if (!lang) {
        try {
            lang = getSettings().stateLanguage || 'en';
        } catch {
            lang = 'match';
        }
    }
    if (lang === 'match') return text;

    let out = String(text);
    if (lang === 'en') {
        out = out.replace(/(^|[^\p{L}])День\s+(\d+)/giu, '$1Day $2');
    } else {
        out = out.replace(/(^|[^\p{L}])Day\s+(\d+)/giu, '$1День $2');
    }

    const dict = lang === 'en' ? CHRONO_RU_TO_EN : CHRONO_EN_TO_RU;
    const words = Object.keys(dict);
    if (!words.length) return out;
    const pattern = new RegExp(`(^|[^\\p{L}])(${words.join('|')})(?=$|[^\\p{L}])`, 'giu');
    try {
        out = out.replace(pattern, (match, lead, word) => {
            const hit = dict[String(word).toLowerCase()];
            return hit ? `${lead}${hit}` : match;
        });
    } catch {
        // Older engines without \p{L}: leave the stamp verbatim rather than break the ledger
    }
    return out;
}

/* ================= Multi-Backend Connection Router ================= */

let internalCallDepth = 0;

function isInternalAdviseCall() {
    return internalCallDepth > 0;
}

function unwrapError(err) {
    if (!err) return 'Unknown error';
    const messages = [];
    let cur = err;
    let guard = 0;
    while (cur && guard < 8) {
        const msg = typeof cur === 'string' ? cur : (cur.message || String(cur));
        if (msg && !messages.includes(msg)) {
            messages.push(msg);
        }
        cur = cur.cause;
        guard++;
    }
    const informative = messages.filter((m) => m !== 'API request failed');
    const chosen = (informative.length > 0 ? informative.join(' — ') : messages.join(' — ')) || 'API error';
    return chosen.replace(/\b(sk-[a-zA-Z0-9_\-]{10,}|AIza[a-zA-Z0-9_\-]{10,}|xai-[a-zA-Z0-9_\-]{10,})\b/g, '***');
}

function normalizeBaseUrl(url) {
    if (!url || typeof url !== 'string') return '';
    let u = url.trim().replace(/\/+$/, '');
    if (u.endsWith('/chat/completions')) {
        u = u.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
    }
    return u;
}

function extractTextFromResponse(resp) {
    if (resp == null) return '';
    if (typeof resp === 'string') return resp;
    if (Array.isArray(resp)) {
        return resp
            .map((b) => (typeof b === 'string' ? b : (b?.type === 'text' ? b.text : b?.content || '')))
            .join('');
    }
    if (typeof resp === 'object') {
        if (typeof resp.content === 'string') return resp.content;
        if (Array.isArray(resp.content)) return extractTextFromResponse(resp.content);
        if (Array.isArray(resp.choices) && resp.choices[0]) {
            const c = resp.choices[0];
            if (typeof c.message?.content === 'string') return c.message.content;
            if (Array.isArray(c.message?.content)) return extractTextFromResponse(c.message.content);
            if (typeof c.text === 'string') return c.text;
        }
        if (typeof resp.text === 'string') return resp.text;
        if (typeof resp.message === 'string') return resp.message;
        if (!resp.error) return JSON.stringify(resp);
    }
    return String(resp);
}

/**
 * Turns a parse failure into something a user can act on. A truncated generation (reasoning models
 * spend the same budget) is by far the most common cause of "Unexpected end of JSON input".
 */
function describeJsonFailure(err, rawText) {
    const text = String(rawText || '').trim();
    const message = String(err?.message || err || '');
    const looksCut = /end of (json )?input|unterminated|expected ','|after property value|unexpected end/i.test(message);
    const openBraces = (text.match(/{/g) || []).length - (text.match(/}/g) || []).length;
    if (looksCut || openBraces > 0) {
        return `${message} — the reply looks truncated (${text.length} chars). Raise the worker's token limit or switch the worker to a non-reasoning model.`;
    }
    return message;
}

/* ---- Lenient JSON recovery ------------------------------------------------
 * Models regularly wrap the payload in prose or fences, sprinkle in comments,
 * smart punctuation, bare keys or one trailing comma. Every one of those is
 * repairable locally, and a background sync must not die on it with
 * "Expected property name or '}' in JSON at position 15".
 */

const AFA_JSON_SMART_OPEN = /[“”„‟«»]/g;
const AFA_JSON_SMART_CLOSE = /[‘’]/g;

/** Removes slash-slash and slash-star comments while respecting string literals. */
function stripJsonComments(text) {
    let out = '';
    let inStr = false;
    let esc = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inStr) {
            out += ch;
            if (esc) esc = false;
            else if (ch === '\\') esc = true;
            else if (ch === '"') inStr = false;
            continue;
        }
        if (ch === '"') {
            inStr = true;
            out += ch;
            continue;
        }
        if (ch === '/' && text[i + 1] === '/') {
            while (i < text.length && text[i] !== '\n') i++;
            continue;
        }
        if (ch === '/' && text[i + 1] === '*') {
            const end = text.indexOf('*/', i + 2);
            i = end === -1 ? text.length : end + 1;
            continue;
        }
        out += ch;
    }
    return out;
}

/** Quotes bare object keys ({momentum: "x"}) outside string literals. */
function quoteJsonKeys(text) {
    let out = '';
    let inStr = false;
    let esc = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inStr) {
            out += ch;
            if (esc) esc = false;
            else if (ch === '\\') esc = true;
            else if (ch === '"') inStr = false;
            continue;
        }
        if (ch === '"') {
            inStr = true;
            out += ch;
            continue;
        }
        if (ch === '{' || ch === ',' || ch === '[' || ch === '\n') {
            const rest = text.slice(i + 1);
            const m = rest.match(/^(\s*)([A-Za-z_][\w$-]*)\s*:/);
            if (m) {
                out += ch + m[1] + `"${m[2]}"`;
                i += m[0].length - 1;
                continue;
            }
        }
        out += ch;
    }
    return out;
}

/** Converts single-quoted strings to double-quoted; only safe when no double quotes exist at all. */
function singleToDoubleQuotes(text) {
    if (text.includes('"')) return text;
    let out = '';
    let inS = false;
    let esc = false;
    for (const ch of text) {
        if (inS) {
            if (esc) {
                out += ch;
                esc = false;
            } else if (ch === '\\') {
                out += ch;
                esc = true;
            } else if (ch === "'") {
                out += '"';
                inS = false;
            } else if (ch === '"') {
                out += '\\"';
            } else {
                out += ch;
            }
        } else if (ch === "'") {
            out += '"';
            inS = true;
        } else {
            out += ch;
        }
    }
    return out;
}

/**
 * The object/array that opens at or after `start`, balanced and string-aware.
 * Leading prose before the first bracket is skipped; returns null when nothing opens or it never closes.
 */
function sliceBalancedJson(text, start = 0) {
    let depth = 0;
    let inStr = false;
    let esc = false;
    let opened = false;
    for (let i = Math.max(0, start); i < text.length; i++) {
        const ch = text[i];
        if (inStr) {
            if (esc) esc = false;
            else if (ch === '\\') esc = true;
            else if (ch === '"') inStr = false;
            continue;
        }
        if (!opened && ch !== '{' && ch !== '[') continue; // prose before the payload
        if (ch === '"') {
            inStr = true;
            continue;
        }
        if (ch === '{' || ch === '[') {
            depth++;
            if (!opened) {
                opened = true;
                start = i;
            }
        } else if (ch === '}' || ch === ']') {
            depth--;
            if (depth === 0) return text.slice(start, i + 1);
            if (depth < 0) return null;
        }
    }
    return null; // unterminated — the truncation note in describeJsonFailure explains it
}

/** A model that double-encoded its JSON returns a string containing the JSON — unwrap it. */
function unwrapParsedJson(parsed) {
    let out = parsed;
    let guard = 0;
    while (typeof out === 'string' && guard < 3) {
        let inner;
        try {
            inner = JSON.parse(out);
        } catch {
            break;
        }
        if (inner === undefined || typeof inner === 'string') break;
        out = inner;
        guard += 1;
    }
    return out;
}

function repairJsonCandidate(candidate) {
    const passes = [
        // A doubled comma ("heat": 1,,) is the single most common slip and the one behind the
        // "Expected property name or '}' at position 15" report: collapse runs of commas first.
        (s) => s.replace(/,\s*,+/g, ','),
        (s) => s.replace(/,\s*([}\]])/g, '$1'), // trailing commas — the classic
        (s) => s.replace(/[,\uFF0C\uFF64]\s*([}\]])/g, '$1'),
        (s) => stripJsonComments(s),
        (s) => s.replace(AFA_JSON_SMART_OPEN, '"').replace(AFA_JSON_SMART_CLOSE, "'").replace(/：/g, ':').replace(/，/g, ','),
        (s) => quoteJsonKeys(s),
        (s) => singleToDoubleQuotes(s),
        // No \b before the sign: there is no word boundary between ":" and "-", so ":-Infinity" would be missed
        (s) => s.replace(/-?Infinity/g, 'null').replace(/\bNaN\b/g, 'null'),
    ];
    let out = candidate;
    for (const pass of passes) {
        out = pass(out);
        try {
            return { ok: true, value: JSON.parse(out) };
        } catch {
            // keep repairing
        }
    }
    // One heavy combined pass for replies that break several rules at once
    let mixed = stripJsonComments(out);
    mixed = mixed.replace(/,\s*([}\]])/g, '$1');
    mixed = mixed.replace(AFA_JSON_SMART_OPEN, '"').replace(AFA_JSON_SMART_CLOSE, "'").replace(/：/g, ':').replace(/，/g, ',');
    mixed = quoteJsonKeys(mixed);
    try {
        return { ok: true, value: JSON.parse(mixed) };
    } catch (err) {
        return { ok: false, err };
    }
}

function extractJsonObject(rawText) {
    if (!rawText) throw new Error('Empty response from model');
    const text = String(rawText)
        .replace(/^\uFEFF/, '')
        .replace(/[\u200B\u200C\u200D\u2060]/g, '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
        .trim();

    // Happy path costs nothing
    try {
        return unwrapParsedJson(JSON.parse(text));
    } catch {
        // fall through to recovery
    }

    const candidates = [];
    // Fenced blocks — prefer one whose content starts with an object. A truncated reply may
    // leave the fence unclosed, so also strip just the opening marker.
    for (const m of text.matchAll(/```(?:json)?\s*\n?([\s\S]*?)```/gi)) {
        if (m[1] && m[1].trim()) candidates.push(m[1]);
    }
    const unclosedFence = text.match(/^```(?:json)?\s*\n?([\s\S]+)$/i);
    if (unclosedFence && !/```/.test(unclosedFence[1])) candidates.push(unclosedFence[1]);
    candidates.push(text);
    // Balanced slices from each '{' — prose-wrapped payloads, leading commentary, trailing notes
    let idx = text.indexOf('{');
    let scanned = 0;
    while (idx !== -1 && scanned < 24) {
        const slice = sliceBalancedJson(text, idx);
        if (slice && slice.length > 1) candidates.push(slice);
        idx = text.indexOf('{', idx + 1);
        scanned += 1;
    }

    let lastErr = null;
    for (const candidate of candidates) {
        try {
            return unwrapParsedJson(JSON.parse(candidate));
        } catch (err) {
            lastErr = err;
        }
        const repaired = repairJsonCandidate(candidate);
        if (repaired.ok) {
            return unwrapParsedJson(repaired.value);
        }
        lastErr = repaired.err;
    }

    throw new Error(describeJsonFailure(lastErr || new Error('Model did not return valid JSON'), text));
}

function getAvailableConnectionProfiles() {
    const context = SillyTavern.getContext();
    const disabled = context.extensionSettings?.disabledExtensions || [];
    if (disabled.includes('connection-manager')) {
        return { available: false, reason: 'Connection Manager is disabled in SillyTavern', profiles: [] };
    }

    const cm = context.extensionSettings?.connectionManager;
    if (!cm || !Array.isArray(cm.profiles)) {
        return { available: false, reason: 'Connection Manager is not initialized', profiles: [] };
    }

    const service = context.ConnectionManagerRequestService;
    const profiles = cm.profiles.filter((p) => {
        if (!p || !p.id || !p.name) return false;
        if (service && typeof service.isProfileSupported === 'function') {
            try {
                return service.isProfileSupported(p);
            } catch {
                return Boolean(p.api);
            }
        }
        return Boolean(p.api);
    });

    return { available: true, reason: '', profiles };
}

async function writeServerSecret(source, rawApiKey, label) {
    const secretKey = SOURCE_TO_SECRET_KEY[source] || SOURCE_TO_SECRET_KEY.custom;
    const trimmed = String(rawApiKey || '').trim();
    if (!trimmed) return { secretId: '', secretKeyType: secretKey, maskedKey: '' };

    const context = SillyTavern.getContext();
    const headers = context.getRequestHeaders();

    let previousActiveId = null;
    try {
        const readRes = await fetch('/api/secrets/read', {
            method: 'POST',
            headers,
            body: JSON.stringify({}),
        });
        if (readRes.ok) {
            const state = await readRes.json();
            const arr = state?.[secretKey];
            if (Array.isArray(arr)) {
                const activeItem = arr.find((x) => x.active);
                if (activeItem?.id) previousActiveId = activeItem.id;
            }
        }
    } catch {
        // Non-fatal
    }

    const writeRes = await fetch('/api/secrets/write', {
        method: 'POST',
        headers,
        body: JSON.stringify({
            key: secretKey,
            value: trimmed,
            label: `[Actave's Fiction Advise] ${label || source}`,
            activate: false,
        }),
    });

    if (!writeRes.ok) {
        throw new Error(`Failed to save API key to SillyTavern secrets (HTTP ${writeRes.status})`);
    }

    let secretId = '';
    const contentType = writeRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await writeRes.json();
        secretId = data?.id || '';
    } else {
        const txt = await writeRes.text();
        try {
            secretId = JSON.parse(txt)?.id || '';
        } catch {
            secretId = '';
        }
    }

    if (previousActiveId && secretId && previousActiveId !== secretId) {
        try {
            await fetch('/api/secrets/rotate', {
                method: 'POST',
                headers,
                body: JSON.stringify({ key: secretKey, id: previousActiveId }),
            });
        } catch {
            // Non-fatal
        }
    }

    const suffix = trimmed.length > 4 ? trimmed.slice(-3) : '';
    const maskedKey = suffix ? `••••••••${suffix}` : '••••••••';

    return { secretId, secretKeyType: secretKey, maskedKey };
}

async function deleteServerSecret(secretKeyType, secretId) {
    if (!secretKeyType || !secretId) return;
    try {
        const { getRequestHeaders } = SillyTavern.getContext();
        await fetch('/api/secrets/delete', {
            method: 'POST',
            headers: getRequestHeaders(),
            body: JSON.stringify({ key: secretKeyType, id: secretId }),
        });
    } catch (err) {
        console.warn("[Actave's Fiction Advise] Could not delete server secret:", err);
    }
}

async function upsertSavedConnection({ id, name, source, apiUrl, model, rawApiKey, postProcessing }) {
    const settings = getSettings();
    const cleanSource = SOURCE_TO_SECRET_KEY[source] ? source : 'custom';
    const cleanUrl = cleanSource === 'custom' ? normalizeBaseUrl(apiUrl) : '';
    const cleanName = String(name || '').trim() || `${cleanSource} (${model || 'model'})`;

    let existing = id ? settings.savedConnections.find((c) => c.id === id) : null;
    let secretId = existing?.secretId || '';
    let secretKeyType = existing?.secretKeyType || SOURCE_TO_SECRET_KEY[cleanSource];
    let maskedKey = existing?.maskedKey || '';
    // A key that was only borrowed from SillyTavern is not the extension's to delete
    let keyRemembered = Boolean(existing?.keyRemembered) && Boolean(secretId);

    if (existing && existing.source !== cleanSource && !rawApiKey) {
        secretId = '';
        secretKeyType = SOURCE_TO_SECRET_KEY[cleanSource];
        maskedKey = '';
        keyRemembered = false;
    }

    if (rawApiKey && String(rawApiKey).trim().length > 0) {
        if (existing?.secretId && existing?.secretKeyType && !keyRemembered) {
            await deleteServerSecret(existing.secretKeyType, existing.secretId);
        }
        const savedSecret = await writeServerSecret(cleanSource, rawApiKey, cleanName);
        secretId = savedSecret.secretId;
        secretKeyType = savedSecret.secretKeyType;
        maskedKey = savedSecret.maskedKey;
        keyRemembered = false;
    }

    const record = {
        id: existing?.id || uid('conn'),
        name: cleanName,
        source: cleanSource,
        apiUrl: cleanUrl,
        model: String(model || '').trim(),
        secretKeyType,
        secretId,
        maskedKey,
        keyRemembered,
        postProcessing: postProcessing || '',
    };

    if (existing) {
        Object.assign(existing, record);
    } else {
        settings.savedConnections.push(record);
    }

    saveSettings();
    return record;
}

async function removeSavedConnection(connId) {
    const settings = getSettings();
    const idx = settings.savedConnections.findIndex((c) => c.id === connId);
    if (idx === -1) return;

    const conn = settings.savedConnections[idx];
    if (conn.secretId && conn.secretKeyType && !conn.keyRemembered) {
        await deleteServerSecret(conn.secretKeyType, conn.secretId);
    }
    settings.savedConnections.splice(idx, 1);

    for (const role of Object.keys(settings.workers)) {
        if (settings.workers[role].savedConnectionId === connId) {
            settings.workers[role].savedConnectionId = '';
            if (settings.workers[role].connectionMode === 'saved') {
                settings.workers[role].connectionMode = 'active';
            }
        }
    }
    saveSettings();
}

async function fetchModelsForSavedConnection({ source, apiUrl, secretId, rawApiKey, tempLabel }) {
    const context = SillyTavern.getContext();
    const cleanSource = SOURCE_TO_SECRET_KEY[source] ? source : 'custom';
    let tempSecret = null;
    let effectiveSecretId = secretId || '';

    try {
        if (rawApiKey && String(rawApiKey).trim()) {
            tempSecret = await writeServerSecret(cleanSource, rawApiKey, tempLabel || 'Model Probe');
            effectiveSecretId = tempSecret.secretId;
        }

        const body = {
            chat_completion_source: cleanSource,
            custom_url: cleanSource === 'custom' ? normalizeBaseUrl(apiUrl) : undefined,
            secret_id: effectiveSecretId || undefined,
        };

        const res = await fetch('/api/backends/chat-completions/status', {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify(body),
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();
        return Array.isArray(data?.data)
            ? data.data.map((m) => m?.id || m?.name || m).filter(Boolean)
            : [];
    } finally {
        if (tempSecret?.secretId) {
            await deleteServerSecret(tempSecret.secretKeyType, tempSecret.secretId);
        }
    }
}

/* ================= Streaming Transport (v1.8.0) ================= */

/** Per-worker streaming flag, falling back to the global switch when the worker says "follow global". */
function resolveWorkerStreaming(role, settings = null) {
    const flags = settings || getSettings();
    const workerFlag = flags.workers?.[role]?.streaming;
    if (workerFlag === true || workerFlag === false) return workerFlag;
    return Boolean(flags.streaming);
}

/** Joins the text parts of a streamed chunk value: a string, or a list of { text } parts as Mistral sends. */
function streamPartsToText(value) {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) {
        return value
            .map((part) => (typeof part === 'string' ? part : (part?.text ?? part?.content ?? '')))
            .filter(Boolean)
            .join('');
    }
    return '';
}

/**
 * The new text in one streamed chat-completion chunk. Providers disagree on where they put it, so every
 * shape SillyTavern's own reader accepts is accepted here too; a reasoning delta still counts as text
 * (some models answer inside reasoning_content only).
 */
function textFromStreamChunk(json) {
    if (!json || typeof json !== 'object') return '';
    const choice = Array.isArray(json.choices) ? (json.choices[0] || null) : null;
    const delta = choice?.delta;
    const direct = streamPartsToText(
        delta?.content ?? delta?.reasoning_content ?? delta?.reasoning ?? choice?.text ?? choice?.message?.content,
    );
    if (direct) return direct;
    // A whole message in place of a delta (some gateways), or a Responses-API style event
    if (typeof json.delta === 'string') return json.delta;
    if (typeof json.delta?.text === 'string') return json.delta.text;
    const parts = Array.isArray(json.candidates?.[0]?.content?.parts) ? json.candidates[0].content.parts : [];
    return parts.filter((part) => part && !part.thought).map((part) => part.text || '').join('');
}

/** Reads a Server-Sent-Events chat completion body and concatenates the deltas. */
async function readSseCompletion(response, onDelta = null) {
    if (!response || !response.body || typeof response.body.getReader !== 'function') {
        const json = await response.json();
        return extractTextFromResponse(json);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let pendingData = [];   // "data:" lines of the event being read

    const consumePayload = (payload) => {
        if (!payload || payload === '[DONE]') return;
        let json;
        try {
            json = JSON.parse(payload);
        } catch {
            return; // Partial or non-JSON keep-alive chunk
        }
        if (json?.error) {
            throw new Error(json.error?.message || 'Streaming error');
        }
        const delta = textFromStreamChunk(json);
        if (delta) {
            text += delta;
            if (typeof onDelta === 'function') onDelta(text, delta);
        }
    };
    const emitPending = () => {
        if (!pendingData.length) return;
        const payload = pendingData.join('\n').trim();
        pendingData = [];
        consumePayload(payload);
    };
    const consumeLine = (rawLine) => {
        const line = String(rawLine || '').trim();
        if (!line) {
            emitPending(); // A blank line ends an event
            return;
        }
        if (line.startsWith(':') || line.startsWith('event:')) return;
        if (line.startsWith('data:')) {
            pendingData.push(line.slice(5).trim());
            return;
        }
        // A bare JSON line without the "data:" prefix — some servers answer that way
        emitPending();
        consumePayload(line);
    };

    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) consumeLine(line);
        }
        if (buffer) consumeLine(buffer);
        emitPending();
    } finally {
        try {
            reader.releaseLock?.();
        } catch {
            // Ignore
        }
    }

    return text;
}

/**
 * Normalizes whatever a transport returns (string, SSE body, async iterable of chunks) into text.
 * A streaming Connection Manager request resolves to a FUNCTION that creates the async generator, and
 * that generator yields the whole text accumulated so far ({ text, swipes, state }) — not the deltas.
 */
async function coerceWorkerResponse(res, onDelta = null) {
    if (res == null) return '';
    if (typeof res === 'string') return res;
    if (typeof res.getReader === 'function') {
        return readSseCompletion({ body: res }, onDelta);
    }

    let source = res;
    if (typeof source === 'function') {
        try {
            source = source();
        } catch {
            source = null;
        }
    }
    if (source && typeof source[Symbol.asyncIterator] === 'function') {
        let text = '';
        for await (const chunk of source) {
            if (typeof chunk === 'string') {
                text += chunk;
            } else if (chunk && typeof chunk.text === 'string') {
                text = chunk.text;
            } else {
                try {
                    text += textFromStreamChunk(chunk);
                } catch {
                    // Ignore non-text chunks
                }
            }
            if (typeof onDelta === 'function') onDelta(text);
        }
        return text;
    }
    return extractTextFromResponse(res);
}

async function sendStreamingChatCompletion(payload, signal, onDelta = null) {
    const context = SillyTavern.getContext();
    const response = await fetch('/api/backends/chat-completions/generate', {
        method: 'POST',
        headers: context.getRequestHeaders(),
        cache: 'no-cache',
        body: JSON.stringify({ ...payload, stream: true }),
        signal,
    });
    if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
            const errJson = await response.json();
            detail = errJson?.error?.message || errJson?.message || detail;
        } catch {
            // Ignore
        }
        throw new Error(detail);
    }
    return readSseCompletion(response, onDelta);
}

/* ---- Keys of saved connections ----------------------------------------------
 * A request goes out with a key by its server-side id. A connection whose key was entered in the
 * extension has an id of its own. One saved without a key had none, so the server took whatever key
 * was active for that provider — the main connection's key — and the worker worked only while the main
 * connection happened to be that service. Once such a connection has answered, the key that answered
 * is remembered on it; a remembered key deleted in SillyTavern falls back to the active one again.
 */
// Only long enough to spare a second lookup inside one pulse + director run: switching the main
// connection changes the active key, and a borrowed one must follow at once
const SECRET_STATE_TTL_MS = 2000;
let secretStateCache = { at: 0, state: null, promise: null };

/** Whether a failed request was refused because of its key (SillyTavern passes a stream's 401 on as a 400). */
function looksLikeAuthFailure(err) {
    return /(^|\D)(401|403)(\D|$)|unauthori[sz]ed|forbidden|authenticat|invalid[^\n]{0,24}key|api[ _-]?key|access denied|invalid token/i
        .test(unwrapError(err));
}

/** SillyTavern's list of stored keys per provider: ids, labels and the active flag (values stay masked). */
async function readServerSecretState() {
    if (secretStateCache.state && Date.now() - secretStateCache.at < SECRET_STATE_TTL_MS) {
        return secretStateCache.state;
    }
    if (!secretStateCache.promise) {
        const headers = SillyTavern.getContext().getRequestHeaders();
        secretStateCache.promise = fetch('/api/secrets/read', { method: 'POST', headers, body: JSON.stringify({}) })
            .then((res) => (res.ok ? res.json() : null))
            .then((list) => {
                secretStateCache = { at: Date.now(), state: list && typeof list === 'object' ? list : {}, promise: null };
                return secretStateCache.state;
            })
            .catch(() => {
                secretStateCache.promise = null;
                return null;
            });
    }
    return secretStateCache.promise;
}

/** The server-side key id a saved connection's request goes with. */
async function resolveSavedSecretId(conn) {
    if (!conn) return '';
    if (conn.secretId && !conn.keyRemembered) return conn.secretId;
    const list = await readServerSecretState();
    const entries = Array.isArray(list?.[conn.secretKeyType]) ? list[conn.secretKeyType] : [];
    if (conn.secretId && entries.some((entry) => entry?.id === conn.secretId)) return conn.secretId;
    return entries.find((entry) => entry?.active)?.id || '';
}

function rememberSavedConnectionKey(conn, secretId) {
    if (!conn || !secretId || conn.secretId === secretId) return;
    conn.secretId = secretId;
    conn.keyRemembered = true;
    saveSettings();
    logEvent('conn.key-remembered', { source: conn.source, keyType: conn.secretKeyType }, 'info');
}

async function sendSavedConnectionRequest(conn, messages, maxTokens, temperature, signal, options = {}) {
    const context = SillyTavern.getContext();
    if (!conn) throw new Error('Saved connection not found');
    if (conn.source === 'custom' && !conn.apiUrl) {
        throw new Error(`Connection "${conn.name}" is missing a Base URL`);
    }
    if (!conn.model) {
        throw new Error(`Connection "${conn.name}" is missing a Model ID`);
    }

    const streaming = Boolean(options.streaming);
    const secretId = await resolveSavedSecretId(conn);
    const payload = {
        stream: streaming,
        messages,
        model: conn.model,
        chat_completion_source: conn.source,
        max_tokens: maxTokens,
        temperature,
        use_sysprompt: true,
    };

    if (secretId) {
        payload.secret_id = secretId;
    }
    if (conn.source === 'custom') {
        payload.custom_url = normalizeBaseUrl(conn.apiUrl);
    }
    if (conn.postProcessing) {
        payload.custom_prompt_post_processing = conn.postProcessing;
    }

    let text = '';
    try {
        // Streaming is handled by our own SSE reader so the deltas can drive the live status label.
        if (streaming) {
            text = await sendStreamingChatCompletion(payload, signal, options.onDelta || null);
            if (!text.trim()) {
                // The stream closed without a readable piece (a provider whose stream format nothing
                // parses): ask once more as one blocking answer instead of failing on an empty reply
                logEvent('worker.stream-empty', { mode: 'saved', source: conn.source }, 'warn');
            }
        }
        if (!text.trim()) {
            const blocking = { ...payload, stream: false };
            if (context.ChatCompletionService && typeof context.ChatCompletionService.sendRequest === 'function') {
                const res = await context.ChatCompletionService.sendRequest(blocking, true, signal);
                text = extractTextFromResponse(res);
            } else {
                const response = await fetch('/api/backends/chat-completions/generate', {
                    method: 'POST',
                    headers: context.getRequestHeaders(),
                    cache: 'no-cache',
                    body: JSON.stringify(blocking),
                    signal,
                });
                const json = await response.json();
                if (!response.ok || json?.error) {
                    throw new Error(json?.error?.message || `HTTP ${response.status}`);
                }
                text = typeof context.extractMessageFromData === 'function'
                    ? context.extractMessageFromData(json, 'openai')
                    : extractTextFromResponse(json);
            }
        }
    } catch (err) {
        if (!signal?.aborted && looksLikeAuthFailure(err)) {
            // A request with a borrowed key: say where that key came from, or the worker keeps failing
            // for as long as another connection is the main one. Only a rejected key forgets a
            // remembered one — a network slip must not throw away a key that works.
            if (conn.keyRemembered) {
                conn.secretId = '';
                conn.keyRemembered = false;
                saveSettings();
                secretStateCache = { at: 0, state: null, promise: null };
            }
            if (!conn.secretId) {
                // No cause on purpose: the refused-key message is already the first words of this one
                throw new Error(`${unwrapError(err)} ${tr('errConnNoOwnKey', { name: conn.name })}`);
            }
        }
        throw err;
    }
    if (String(text || '').trim()) {
        rememberSavedConnectionKey(conn, secretId);
    }
    return text;
}


/* ================= Diagnostics: Action Log (v1.16.0) =================
 * Background workers run on their own connection, fail silently-ish and write into a ledger the
 * user cannot inspect. When something goes wrong the only useful artefact is a timeline of what the
 * extension actually did. This ring buffer records every meaningful step (worker call, prompt size,
 * apply, save, reconcile decision, lore resolution, user edits) and can be exported as a JSON file
 * that can be dropped into a bug report.
 *
 * Privacy: prompts and message text are NEVER stored — only lengths, ids, flags and counts.
 * API keys and connection secrets are never touched here.
 */
const ACTION_LOG_MAX = 600;
const ACTION_LOG_KEY = 'afa_action_log_v1';
let actionLog = [];
let actionLogLoaded = false;
let actionLogFlushTimer = null;

function loadActionLog() {
    if (actionLogLoaded) return;
    actionLogLoaded = true;
    try {
        const raw = globalThis.localStorage?.getItem(ACTION_LOG_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) actionLog = parsed.slice(-ACTION_LOG_MAX);
        }
    } catch {
        // localStorage may be unavailable (private mode / sandboxed iframe) — memory-only is fine
    }
}

function persistActionLog() {
    if (actionLogFlushTimer) return;
    actionLogFlushTimer = setTimeout(() => {
        actionLogFlushTimer = null;
        try {
            globalThis.localStorage?.setItem(ACTION_LOG_KEY, JSON.stringify(actionLog));
        } catch {
            // Non-fatal
        }
    }, 1200);
}

/**
 * Records one line of the action log.
 * @param {string} type  dotted event name, e.g. 'worker.end'
 * @param {object} data  small serialisable payload (no prompt text, no keys)
 * @param {'info'|'warn'|'error'} level
 */
function logEvent(type, data = {}, level = 'info') {
    try {
        loadActionLog();
        const entry = {
            t: new Date().toISOString(),
            ms: Date.now(),
            type: String(type || 'event'),
            level: ['info', 'warn', 'error'].includes(level) ? level : 'info',
        };
        try {
            const id = getChatIdentity();
            entry.chat = id?.chatId || null;
            entry.char = id?.charName || null;
        } catch {
            entry.chat = null;
        }
        if (data && typeof data === 'object') {
            const clean = {};
            for (const [k, v] of Object.entries(data)) {
                if (v === undefined || v === null) continue;
                if (typeof v === 'string') clean[k] = v.length > 240 ? `${v.slice(0, 240)}…` : v;
                else if (typeof v === 'number' || typeof v === 'boolean') clean[k] = v;
                else if (Array.isArray(v)) clean[k] = v.slice(0, 12).map((x) => (typeof x === 'object' ? String(x?.id || x?.title || '…') : String(x).slice(0, 80)));
                else if (typeof v === 'object') clean[k] = JSON.stringify(v).slice(0, 240);
                else clean[k] = String(v).slice(0, 120);
            }
            entry.data = clean;
        }
        actionLog.push(entry);
        if (actionLog.length > ACTION_LOG_MAX) actionLog = actionLog.slice(-ACTION_LOG_MAX);
        persistActionLog();
        return entry;
    } catch {
        return null;
    }
}

function getActionLog() {
    loadActionLog();
    return actionLog.slice();
}

function clearActionLog() {
    actionLog = [];
    actionLogLoaded = true;
    try {
        globalThis.localStorage?.setItem(ACTION_LOG_KEY, '[]');
    } catch {
        // Non-fatal
    }
    logEvent('log.cleared', {});
}

function buildActionLogExport({ format = 'json' } = {}) {
    loadActionLog();
    const context = (() => {
        try {
            return SillyTavern.getContext();
        } catch {
            return null;
        }
    })();
    const settings = getSettings();
    const meta = {
        exportedAt: new Date().toISOString(),
        extension: "Actave's Fiction Advise",
        version: EXTENSION_VERSION,
        uiLanguage: getUiLang(),
        chatId: (() => {
            try {
                return getChatIdentity().chatId;
            } catch {
                return null;
            }
        })(),
        character: context?.name2 || null,
        userName: context?.name1 || null,
        userAgent: String(globalThis.navigator?.userAgent || '').slice(0, 200),
        settings: {
            enabled: Boolean(settings.enabled),
            generationMode: settings.generationMode,
            spoilerShield: Boolean(settings.spoilerShield),
            workers: Object.fromEntries(
                Object.entries(settings.workers || {}).map(([k, v]) => [
                    k,
                    {
                        connectionMode: v?.connectionMode || 'active',
                        model: v?.model || '',
                        maxTokens: v?.maxTokens,
                        streaming: Boolean(v?.streaming),
                        // never include api keys / base urls that may embed credentials
                    },
                ]),
            ),
            autoGenerateHooks: Boolean(settings.autoGenerateHooks),
            maxActiveThreads: settings.maxActiveThreads,
            loreBooks: Array.isArray(settings.loreBooks) ? settings.loreBooks : [],
        },
        chatState: (() => {
            try {
                const st = getStoryState();
                const store = ensureChatContainer();
                return {
                    revision: st?.revision,
                    sceneNumber: st?.scene?.sceneNumber,
                    arcs: (st?.chronicle?.threads || []).map((t) => ({
                        id: t.id,
                        title: t.title,
                        status: t.status,
                        phase: t.phase,
                        origin: t.origin,
                    })),
                    lastProcessedMesId: st?.lastProcessedMesId,
                    lastProcessedSwipeId: st?.lastProcessedSwipeId,
                    snapshots: (store?.snapshots || []).map((sn) => ({ key: sn.key, mesId: sn.mesId, revision: sn.revision })),
                    tombstones: store?.deletedArcIds || [],
                    tombstonedTitles: store?.deletedArcTitles || [],
                    undoSteps: Array.isArray(store?.undoStack) ? store.undoStack.length : 0,
                };
            } catch {
                return null;
            }
        })(),
        entries: actionLog.length,
    };

    if (format === 'text') {
        const lines = actionLog.map((e) => {
            const data = e.data && Object.keys(e.data).length ? ` ${JSON.stringify(e.data)}` : '';
            return `${e.t} ${e.level.toUpperCase().padEnd(5)} ${e.type}${data}`;
        });
        const head = [
            `# Actave's Fiction Advise — action log (v${EXTENSION_VERSION})`,
            `# exported: ${meta.exportedAt}`,
            `# chat: ${meta.chatId || 'n/a'} · character: ${meta.character || 'n/a'}`,
            '',
        ];
        return `${head.concat(lines).join('\n')}\n`;
    }

    return JSON.stringify({ meta, log: actionLog }, null, 2);
}

function downloadActionLog({ format = 'json' } = {}) {
    const body = buildActionLogExport({ format });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const safeChat = String((() => {
        try {
            return getChatIdentity().chatId || 'chat';
        } catch {
            return 'chat';
        }
    })())
        .replace(/[^\w.-]+/g, '_')
        .slice(0, 60);
    const filename = `afa-log_${safeChat}_${stamp}.${format === 'text' ? 'txt' : 'json'}`;
    try {
        const blob = new Blob([body], { type: format === 'text' ? 'text/plain;charset=utf-8' : 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            try {
                a.remove();
                URL.revokeObjectURL(url);
            } catch {
                // Non-fatal
            }
        }, 1500);
        logEvent('log.exported', { filename, entries: actionLog.length, format });
        notify('success', tr('toastLogExported', { filename }));
        return true;
    } catch (err) {
        logEvent('log.export-failed', { error: String(err && err.message) }, 'error');
        notify('error', tr('toastLogExportFailed'));
        return false;
    }
}

/* Global safety nets: an exception inside a worker chain used to vanish into the console. */
function installActionLogHooks() {
    try {
        if (globalThis.__afaLogHooksInstalled) return;
        globalThis.__afaLogHooksInstalled = true;
        globalThis.addEventListener?.('unhandledrejection', (ev) => {
            const reason = ev?.reason;
            logEvent('error.unhandled-rejection', { message: String(reason?.message || reason || '').slice(0, 240) }, 'error');
        });
        globalThis.addEventListener?.('error', (ev) => {
            const msg = ev?.message || ev?.error?.message;
            if (!msg) return;
            logEvent('error.uncaught', { message: String(msg).slice(0, 240) }, 'error');
        });
    } catch {
        // Non-fatal
    }
}

async function callWorkerLLM(role, { systemPrompt, userPrompt, signal = null }) {
    const context = SillyTavern.getContext();
    const settings = getSettings();
    const workerCfg = settings.workers?.[role] || settings.workers.pulse;

    const maxTokens = Number(workerCfg.maxTokens) || 1600;
    const temperature = Number.isFinite(Number(workerCfg.temperature)) ? Number(workerCfg.temperature) : 0.4;
    const mode = workerCfg.connectionMode || 'active';
    const streaming = resolveWorkerStreaming(role, settings);

    const statusBase = engineStatus.label || tr('statusReady');
    let lastStreamPaint = 0;
    const onDelta = (accumulated) => {
        const now = Date.now();
        if (now - lastStreamPaint < 200) return;
        lastStreamPaint = now;
        setStatus({
            busy: true,
            worker: role,
            label: `${statusBase} · ${tr('statusStreaming', { count: accumulated.length })}`,
        });
    };

    const messages = [];
    if (systemPrompt && systemPrompt.trim()) {
        messages.push({ role: 'system', content: systemPrompt.trim() });
    }
    messages.push({ role: 'user', content: userPrompt.trim() });

    internalCallDepth++;
    clearDepthExtensionPrompt();
    const logStartedAt = Date.now();
    logEvent('worker.start', {
        role,
        mode,
        streaming,
        maxTokens,
        temperature,
        systemChars: (systemPrompt || '').length,
        userChars: (userPrompt || '').length,
    });
    try {
        if (mode === 'profile') {
            const profileId = workerCfg.profileId;
            if (!profileId) {
                throw new Error(`Role "${role}" is set to Connection Profile mode, but no profile is selected`);
            }
            const service = context.ConnectionManagerRequestService;
            if (!service || typeof service.sendRequest !== 'function') {
                throw new Error('ConnectionManagerRequestService is unavailable in this SillyTavern version');
            }
            const requestProfile = async (stream) => {
                const res = await service.sendRequest(
                    profileId,
                    messages,
                    maxTokens,
                    {
                        stream,
                        signal,
                        extractData: true,
                        includePreset: Boolean(workerCfg.includePreset),
                        includeInstruct: false,
                    },
                    {
                        temperature,
                    },
                );
                return coerceWorkerResponse(res, stream ? onDelta : null);
            };
            let out = streaming ? await requestProfile(true) : await requestProfile(false);
            if (streaming && !String(out || '').trim()) {
                // Nothing readable arrived through the stream: the same request is repeated as one
                // blocking answer instead of failing the worker on an empty reply
                logEvent('worker.stream-empty', { role, mode }, 'warn');
                out = await requestProfile(false);
            }
            logEvent('worker.end', { role, mode, ms: Date.now() - logStartedAt, chars: String(out || '').length });
            return out;
        }

        if (mode === 'saved') {
            const conn = settings.savedConnections.find((c) => c.id === workerCfg.savedConnectionId);
            if (!conn) {
                throw new Error(`Role "${role}" is set to Saved Connection mode, but the selected preset does not exist`);
            }
            const out = await sendSavedConnectionRequest(conn, messages, maxTokens, temperature, signal, {
                streaming,
                onDelta,
            });
            logEvent('worker.end', { role, mode, ms: Date.now() - logStartedAt, chars: String(out || '').length });
            return out;
        }

        if (typeof context.generateRaw !== 'function') {
            throw new Error('generateRaw() is unavailable in SillyTavern context');
        }
        // Active SillyTavern API: generateRaw() has no stream flag of its own, so the toggle
        // applies to the Connection-Profile and Saved-API transports (documented in the help tip).
        const rawRes = await context.generateRaw({
            systemPrompt: systemPrompt || '',
            prompt: userPrompt,
            responseLength: maxTokens,
            signal: signal || undefined,
        });
        const text = extractTextFromResponse(rawRes);
        logEvent('worker.end', { role, mode, ms: Date.now() - logStartedAt, chars: String(text || '').length });
        return text;
    } catch (err) {
        const message = unwrapError(err);
        logEvent(
            'worker.error',
            { role, mode, ms: Date.now() - logStartedAt, message: String(message || '').slice(0, 300), aborted: Boolean(signal?.aborted) },
            'error',
        );
        throw new Error(message, { cause: err });
    } finally {
        internalCallDepth = Math.max(0, internalCallDepth - 1);
        if (internalCallDepth === 0) {
            try {
                refreshPromptInjection();
            } catch {
                // Non-fatal
            }
        }
    }
}

/**
 * Worker call + lenient JSON parse. A reply the local repair cannot save gets ONE silent retry
 * with a corrective instruction appended — background syncs should recover on their own instead
 * of showing "Expected property name or '}' in JSON at position 15" after every generation.
 */
async function callWorkerLLMJson(role, { systemPrompt, userPrompt, signal = null, hint = '' } = {}) {
    const first = await callWorkerLLM(role, { systemPrompt, userPrompt, signal });
    try {
        return { text: first, json: extractJsonObject(first), repaired: false };
    } catch (firstErr) {
        const nudge = [
            'CRITICAL FORMAT FIX — your previous reply was NOT parseable as JSON:',
            String(firstErr?.message || firstErr || '').slice(0, 240),
            'Return ONLY one raw JSON object. No markdown fences, no comments, no prose before or after it, no trailing commas. Use double quotes for every key and every string value, and keep the exact schema from the original request.',
            hint ? `Reminder: ${hint}` : '',
        ].filter(Boolean).join('\n');

        logEvent('worker.json-retry', { role, message: String(firstErr?.message || firstErr || '').slice(0, 200) }, 'warn');
        const second = await callWorkerLLM(role, { systemPrompt, userPrompt: `${userPrompt}\n\n${nudge}`, signal });
        try {
            return { text: second, json: extractJsonObject(second), repaired: true };
        } catch (secondErr) {
            logEvent('worker.json-failed', { role, message: String(secondErr?.message || secondErr || '').slice(0, 200) }, 'error');
            throw new Error(unwrapError(secondErr), { cause: secondErr });
        }
    }
}

async function testSavedConnection(connOrId) {
    const settings = getSettings();
    const conn = typeof connOrId === 'object' && connOrId !== null
        ? connOrId
        : settings.savedConnections.find((c) => c.id === connOrId);
    if (!conn) throw new Error('Connection preset not found');

    internalCallDepth++;
    try {
        const reply = await sendSavedConnectionRequest(
            conn,
            [
                { role: 'system', content: 'Reply strictly with OK.' },
                { role: 'user', content: 'Ping' },
            ],
            32,
            0.1,
            null,
        );
        return String(reply || '').trim() || '(empty body, HTTP 200 OK)';
    } catch (err) {
        throw new Error(unwrapError(err), { cause: err });
    } finally {
        internalCallDepth = Math.max(0, internalCallDepth - 1);
    }
}

/* ================= Lorebooks / World Info Bridge (v1.12.0) =================
 * SillyTavern hands World Info to the prose model only — background workers never see it,
 * so their deltas can contradict a dossier, an NPC sheet, or a MemoryBook summary.
 * This module loads the books that are active for the current chat, ranks their entries
 * against the live scene, and hands the workers a token-capped digest.
 */
const LORE_CACHE_TTL = 45000;
const LORE_ENTRY_CHAR_CAP = 900;
/* Selective-logic codes, mirroring SillyTavern's world_info_logic. */
const LORE_LOGIC = Object.freeze({ AND_ANY: 0, NOT_ALL: 1, NOT_ANY: 2, AND_ALL: 3 });
const loreBookCache = new Map();   // book name -> { at, signature, entries }
let loreSnapshot = { text: '', tokens: 0, books: [], entries: 0, kinds: { constant: 0, key: 0, vector: 0 }, at: 0 };

function getLoreBookNames() {
    try {
        const names = SillyTavern.getContext()?.getWorldInfoNames?.();
        return Array.isArray(names) ? names.map(String) : [];
    } catch {
        return [];
    }
}

/* ================= Per-chat lorebook binding (v1.16.3) =================
 * The binding lives in the chat metadata, so it travels with the chat file.
 * Stored as { v: 2, books: [...] }. The KEY EXISTING means "this chat is pinned" —
 * even with an empty list, which is a real choice: "this chat reads no lorebooks".
 * A missing key means "follow the global picks". Legacy plain arrays still read as pinned.
 */
const CHAT_LORE_KEY = 'afa_lore_books';
const CHAT_LORE_VERSION = 2;

function cleanLoreNameList(list) {
    const out = [];
    const seen = new Set();
    (Array.isArray(list) ? list : []).forEach((raw) => {
        const name = typeof raw === 'string' ? raw.trim() : '';
        if (!name || seen.has(name)) return;
        seen.add(name);
        out.push(name);
    });
    return out;
}

/** Books installed in this SillyTavern. An empty list means "cannot verify", not "none". */
function installedLoreBookNames() {
    const names = getLoreBookNames();
    return Array.isArray(names) ? names : [];
}

/** Drops names of books that were renamed or deleted, so a stale pin cannot shadow a real one. */
function keepInstalledBooks(list) {
    const books = cleanLoreNameList(list);
    const available = installedLoreBookNames();
    if (!available.length) return books;
    return books.filter((n) => available.includes(n));
}

function readChatLoreBinding() {
    try {
        const raw = SillyTavern.getContext()?.chatMetadata?.[CHAT_LORE_KEY];
        if (Array.isArray(raw)) return { bound: true, books: cleanLoreNameList(raw), legacy: true };
        if (raw && typeof raw === 'object' && Array.isArray(raw.books)) {
            return { bound: true, books: cleanLoreNameList(raw.books), legacy: false };
        }
        return { bound: false, books: [], legacy: false };
    } catch {
        return { bound: false, books: [], legacy: false };
    }
}

function getChatLoreBooks() {
    return readChatLoreBinding().books;
}

function isLoreChatBound() {
    return readChatLoreBinding().bound;
}

/**
 * Writes the binding. `null` unpins the chat (it goes back to inheriting the global picks).
 * Returns false when there is no chat to write into — a brand-new chat has not been saved yet,
 * so anything written there would be silently thrown away by SillyTavern.
 */
function setChatLoreBooks(names, { persist = true } = {}) {
    const unpin = names === null || names === undefined;
    const list = unpin ? [] : cleanLoreNameList(names);
    try {
        logEvent(unpin ? 'lore.chat-unpin' : 'lore.chat-pin', { names: list.slice(0, 8), empty: !unpin && list.length === 0 });
    } catch {
        // Non-fatal
    }
    try {
        const ctx = SillyTavern.getContext();
        const meta = ctx?.chatMetadata;
        if (!meta || typeof meta !== 'object') return false;
        if (!String(ctx?.chatId || '')) return false;
        if (unpin) {
            delete meta[CHAT_LORE_KEY];
        } else if (typeof ctx.updateChatMetadata === 'function') {
            // SillyTavern replaces chat_metadata with a merged copy — mutate through its API when possible.
            ctx.updateChatMetadata({ [CHAT_LORE_KEY]: { v: CHAT_LORE_VERSION, books: list } });
        } else {
            meta[CHAT_LORE_KEY] = { v: CHAT_LORE_VERSION, books: list };
        }
        if (persist) {
            if (typeof ctx.saveMetadata === 'function') ctx.saveMetadata();
            else if (typeof ctx.saveMetadataDebounced === 'function') ctx.saveMetadataDebounced();
        }
        loreBookCache.clear();
        return true;
    } catch {
        return false;
    }
}

/**
 * The list a fresh pin should start from. Never the whole library: that turned one click
 * into "every book is pinned" and every worker prompt into a pile of irrelevant canon.
 */
function seedBooksForChatPin(checked = null) {
    const fromPicker = cleanLoreNameList(checked);
    if (fromPicker.length) return fromPicker;
    const resolved = resolveLoreBookSelection(getSettings());
    const resolvedBooks = keepInstalledBooks(resolved.names);
    if (resolvedBooks.length) return resolvedBooks;
    return keepInstalledBooks(detectActiveLoreBooks());
}

/** Chat binding wins — even an empty one. Then the global picks, then auto-detection. */
function resolveLoreBookSelection(settings = null) {
    const cfg = settings || safeGetSettings() || {};
    const binding = readChatLoreBinding();
    if (binding.bound) {
        // A pinned chat never falls back on its own: an empty pin means "no lorebooks here".
        return { names: keepInstalledBooks(binding.books), source: 'chat', bound: true, declared: binding.books.length };
    }
    const globalBooks = keepInstalledBooks(cfg.loreBooks);
    if (globalBooks.length) return { names: globalBooks, source: 'global', bound: false, declared: globalBooks.length };
    return { names: [], source: 'auto', bound: false, declared: 0 };
}

function detectActiveLoreBooks() {
    const names = new Set();
    try {
        const ctx = SillyTavern.getContext();
        const globalSelect = ctx?.powerUserSettings?.world_info?.globalSelect;
        if (Array.isArray(globalSelect)) globalSelect.forEach((n) => n && names.add(String(n)));

        const chatBook = ctx?.chatMetadata?.world_info;
        if (chatBook) names.add(String(chatBook));

        const chid = ctx?.characterId;
        // The character comes from SillyTavern's own list; see getActiveCharacter for why
        // getContext().getOneCharacter must not be called here
        const character = (chid !== undefined && chid !== null && chid !== '') ? ctx?.characters?.[chid] : null;
        const charBook = character?.data?.extensions?.world || character?.world;
        if (charBook) names.add(String(charBook));
    } catch {
        // Non-fatal: an empty list simply means "no lore context"
    }
    return [...names].filter(Boolean);
}

/** SillyTavern keeps the active global selection in world-info.js, NOT powerUserSettings.
 * Read the live exported binding; a failed import falls back to the legacy context probe.
 * No ST scan is run here — the extension's worker scan is independent of the prose prompt.
 */
async function detectActiveLoreBooksLive() {
    const names = new Set(detectActiveLoreBooks());
    if (typeof document === 'undefined' || !document.location?.origin) return [...names];
    try {
        const wi = await import('/scripts/world-info.js');
        const selected = wi.selected_world_info;
        if (Array.isArray(selected)) selected.forEach((name) => name && names.add(String(name)));
    } catch (err) {
        console.warn("[Actave's Fiction Advise] Cannot read live World Info selection:", err);
    }
    return [...names];
}

/** World Info keys arrive either as arrays or as comma-separated strings (legacy books). */
function normalizeLoreKeys(value) {
    if (Array.isArray(value)) return value.filter(Boolean).map(String).map((k) => k.trim()).filter(Boolean);
    if (typeof value === 'string' && value.trim()) {
        return value.split(',').map((k) => k.trim()).filter(Boolean);
    }
    return [];
}

function escapeLoreRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function loreEntryKind(entry) {
    if (entry.constant) return 'constant';
    if (entry.vectorized) return 'vector';
    return 'key';
}

async function loadLoreBookEntries(name) {
    if (!name) return [];
    const now = Date.now();
    const cached = loreBookCache.get(name);
    if (cached && now - cached.at < LORE_CACHE_TTL) return cached.entries;

    let entries = [];
    try {
        const ctx = SillyTavern.getContext();
        if (typeof ctx?.loadWorldInfo === 'function') {
            const data = await ctx.loadWorldInfo(name);
            const raw = (data && typeof data === 'object' && data.entries) ? data.entries : {};
            entries = Object.entries(raw).map(([uid, e]) => {
                const keys = normalizeLoreKeys(e?.key);
                const keysSecondary = normalizeLoreKeys(e?.keysecondary);
                const title = String(e?.comment || keys[0] || `#${uid}`).trim();
                const selectiveLogic = Number(
                    e?.selectiveLogic ?? e?.extensions?.selectiveLogic ?? LORE_LOGIC.AND_ANY,
                );
                return {
                    uid: String(uid),
                    book: name,
                    title,
                    content: String(e?.content || '').trim(),
                    keys,
                    keysSecondary,
                    // Activation semantics, exactly as the entry is configured in the World Info editor
                    constant: Boolean(e?.constant),
                    vectorized: Boolean(e?.vectorized ?? e?.extensions?.vectorized),
                    selective: Boolean(e?.selective) || keysSecondary.length > 0,
                    selectiveLogic: Number.isFinite(selectiveLogic) ? selectiveLogic : LORE_LOGIC.AND_ANY,
                    matchWholeWords: Boolean(e?.matchWholeWords ?? e?.extensions?.match_whole_words),
                    caseSensitive: Boolean(e?.caseSensitive ?? e?.extensions?.case_sensitive),
                    probability: Number(e?.probability ?? e?.extensions?.probability ?? 100) || 100,
                    useProbability: Boolean(e?.useProbability ?? e?.extensions?.useProbability ?? false),
                    order: Number(e?.order) || 100,
                    disabled: Boolean(e?.disable ?? e?.enabled === false),
                };
            }).filter((e) => e.content && !e.disabled);
        }
    } catch (err) {
        console.warn(`[Actave's Fiction Advise] Lorebook "${name}" unavailable:`, err);
        entries = [];
    }
    loreBookCache.set(name, { at: now, entries });
    return entries;
}

/** Single-key matcher: same rules the entry itself declares (case, whole words, regex keys). */
function matchLoreKey(haystack, key, entry = {}) {
    const needle = String(key || '').trim();
    if (!needle) return false;

    // A key wrapped in /…/ is a regular expression, exactly like in SillyTavern
    const regexMatch = needle.match(/^\/(.+)\/([gimsuy]*)$/);
    if (regexMatch) {
        try {
            return new RegExp(regexMatch[1], regexMatch[2].replace('g', '')).test(haystack);
        } catch {
            return false;
        }
    }

    const caseSensitive = Boolean(entry.caseSensitive);
    const hay = caseSensitive ? haystack : haystack.toLowerCase();
    const needleNorm = caseSensitive ? needle : needle.toLowerCase();

    if (entry.matchWholeWords && !/\s/.test(needleNorm)) {
        const re = new RegExp(`(?:^|[^\\p{L}\\p{N}_])${escapeLoreRegex(needleNorm)}(?:$|[^\\p{L}\\p{N}_])`, 'u');
        return re.test(hay);
    }
    return hay.includes(needleNorm);
}

/**
 * Would SillyTavern itself activate this entry against the given text?
 * constant -> always; keyword entries -> primary key, then the selective secondary logic;
 * vector-only entries cannot be reproduced without an embeddings endpoint.
 */
function isLoreEntryActivated(entry, haystack) {
    if (entry.constant) return true;
    if (!entry.keys.length) return false;
    if (!entry.keys.some((k) => matchLoreKey(haystack, k, entry))) return false;
    if (!entry.selective || !entry.keysSecondary.length) return true;

    const hits = entry.keysSecondary.filter((k) => matchLoreKey(haystack, k, entry)).length;
    switch (entry.selectiveLogic) {
        case LORE_LOGIC.AND_ALL: return hits === entry.keysSecondary.length;
        case LORE_LOGIC.NOT_ALL: return hits !== entry.keysSecondary.length;
        case LORE_LOGIC.NOT_ANY: return hits === 0;
        case LORE_LOGIC.AND_ANY:
        default: return hits > 0;
    }
}

/**
 * Relevance ranking plus ST-compatible activation.
 * mode: 'relevance' (rank everything, activation is a bonus) | 'strict' (only entries ST would trigger) | 'all' (whole book)
 */
function rankLoreEntries(entries, { haystack = '', focusNames = new Set(), mode = 'relevance', includeVector = true } = {}) {
    const hay = String(haystack || '');
    const focus = [...focusNames].map((n) => String(n || '').toLowerCase()).filter((n) => n.length >= 2);

    const scored = entries.map((e) => {
        const active = isLoreEntryActivated(e, hay);
        const kind = loreEntryKind(e);
        let score = 0;
        if (active) score += 10;
        if (e.constant) score += 4;
        if (kind === 'vector') score -= 2; // matched by keys, not by the real vector scan
        for (const key of e.keys) {
            const k = String(key || '').toLowerCase().trim();
            if (k.length < 3) continue;
            if (matchLoreKey(hay, key, e)) score += 6;
            if (focus.some((f) => f === k || f.includes(k) || k.includes(f))) score += 8;
        }
        for (const key of e.keysSecondary) {
            if (matchLoreKey(hay, key, e)) score += 2;
        }
        const title = e.title.toLowerCase();
        if (focus.some((f) => title.includes(f))) score += 5;
        return { entry: e, score, active, kind };
    });

    const kept = scored.filter((x) => {
        if (mode === 'all') return true;
        // vector-only entries cannot be reproduced without embeddings, so they are opt-out
        if (x.entry.vectorized && !includeVector) return false;
        if (x.active || x.entry.constant) return true;
        if (mode === 'strict') return false;
        // relevance mode: an entry that matched nothing at all is not worth a slot
        return x.score > 0;
    });

    return kept.sort((a, b) => (b.score - a.score) || (a.entry.order - b.entry.order));
}

function buildLoreDigest(ranked, options = {}) {
    const maxTokens = Math.max(0, Number(options.maxTokens) || 0);
    if (!ranked.length || maxTokens <= 0) {
        return { text: '', tokens: 0, used: [], entries: 0, kinds: { constant: 0, key: 0, vector: 0 }, selected: [] };
    }

    const header = options.header || '[LORE CONTEXT — WORLD INFO / MEMORYBOOKS]\nCanonical background the prose already knows. Never contradict it, never invent against it, and never reveal a fact that has not surfaced on stage yet.';
    const lines = [];
    const used = [];
    const selected = [];
    const kinds = { constant: 0, key: 0, vector: 0 };
    let tokens = 0;
    let count = 0;

    for (const item of ranked) {
        const entry = item.entry || item;
        const kind = item.kind || loreEntryKind(entry);
        const tag = kind === 'constant' ? 'const' : kind === 'vector' ? 'vec' : 'key';
        let body = entry.content.replace(/\s+/g, ' ').trim();
        if (body.length > LORE_ENTRY_CHAR_CAP) body = `${body.slice(0, LORE_ENTRY_CHAR_CAP - 1).trimEnd()}…`;
        const line = `• [${tag}] ${entry.book} › ${entry.title}: ${body}`;
        const lineTokens = estimateTokensSync(line) + 1;
        if (count > 0 && tokens + lineTokens > maxTokens) break;
        lines.push(line);
        selected.push({ book: entry.book, uid: entry.uid, title: entry.title, kind,
            score: item.score || 0, active: Boolean(item.active), keys: entry.keys,
            snippet: body.slice(0, 180), truncated: entry.content.length > LORE_ENTRY_CHAR_CAP });
        if (!used.includes(entry.book)) used.push(entry.book);
        kinds[kind] += 1;
        tokens += lineTokens;
        count += 1;
    }

    if (!lines.length) return { text: '', tokens: 0, used: [], entries: 0, kinds, selected: [] };
    return { text: `${header}\n${lines.join('\n')}`, tokens, used, entries: count, kinds, selected };
}

/** Builds the digest snapshot the (synchronous) prompt builders read. */
/**
 * A chat that is still being loaded (or one the user just switched to) changes the signature
 * mid-scan, and the old code then returned the previous snapshot — a click that visibly did nothing.
 * Re-running for the chat that is open NOW is what the user asked for; the guard stops runaway loops.
 */
async function retryInCurrentChat(cfg, state, reason, attempt) {
    if (attempt >= 3) return getLoreStats();
    await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    return refreshLoreContext(cfg, state, { reason }, attempt + 1);
}

async function refreshLoreContext(settings = null, state = null, { reason = 'worker' } = {}, attempt = 1) {
    const cfg = settings || getSettings();
    const scanChatKey = currentChatSignature();
    const emptySnapshot = (sourceOverride = null) => {
        loreSnapshot = {
            text: '', tokens: 0, books: [], entries: 0, selected: [], candidates: [],
            scanned: 0, availableBooks: [], excluded: [], budget: Number(cfg.loreMaxTokens) || 0,
            mode: cfg.loreMode || 'relevance', chatKey: scanChatKey, reason,
            kinds: { constant: 0, key: 0, vector: 0 },
            source: sourceOverride || resolveLoreBookSelection(cfg).source,
            at: Date.now(),
        };
        return loreSnapshot;
    };

    if (!cfg.loreEnabled) return emptySnapshot();

    const selection = resolveLoreBookSelection(cfg);
    const chosen = selection.names;
    const source = selection.source;
    // A pinned chat (even pinned to nothing) must never fall back to auto-detection:
    // that fallback is what made an unpinned pick look like "all books are in play".
    const names = selection.bound
        ? keepInstalledBooks(chosen)
        : (chosen.length ? keepInstalledBooks(chosen) : keepInstalledBooks(await detectActiveLoreBooksLive()));

    if (scanChatKey !== currentChatSignature()) return retryInCurrentChat(cfg, state, reason, attempt);
    if (!names.length) return emptySnapshot(source);

    const all = [];
    for (const name of names) {
        const entries = await loadLoreBookEntries(name);
        entries.forEach((e) => all.push(e));
    }

    if (scanChatKey !== currentChatSignature()) return retryInCurrentChat(cfg, state, reason, attempt);
    const st = state || getStoryState();
    const focusNames = new Set();
    try {
        const ctx = SillyTavern.getContext();
        if (ctx?.name1) focusNames.add(ctx.name1);
        if (ctx?.name2) focusNames.add(ctx.name2);
    } catch { /* ignore */ }
    (st?.scene?.presentCharacters || []).forEach((c) => c?.name && focusNames.add(c.name));
    (st?.knowledgeState?.characters || []).forEach((c) => c?.name && focusNames.add(c.name));
    if (st?.scene?.location) focusNames.add(String(st.scene.location).split(/[,.(]/)[0]);

    const recentText = typeof getRecentChatExcerpt === 'function'
        ? getRecentChatExcerpt(Math.max(4, Number(cfg.contextMessagesForPulse) || 6), { includeHidden: true })
        : '';
    const keywords = [
        st?.scene?.location, st?.scene?.atmosphere, st?.scene?.dateTime,
        ...(st?.scene?.presentCharacters || []).map((c) => c?.name),
        ...(st?.chronicle?.unresolved || []).map((u) => u?.question),
    ].filter(Boolean).join(' \n ');

    const mode = ['relevance', 'strict', 'all'].includes(cfg.loreMode) ? cfg.loreMode : 'relevance';
    const ranked = rankLoreEntries(all, {
        haystack: `${keywords}\n${recentText}`,
        focusNames,
        mode,
        includeVector: cfg.loreIncludeVector !== false,
    });
    // an explicit 0 is a real value here: it mutes the digest without switching the feature off
    const budget = cfg.loreMaxTokens === 0 || cfg.loreMaxTokens === '0' ? 0 : (Number(cfg.loreMaxTokens) || 700);
    const digest = buildLoreDigest(ranked, { maxTokens: budget });

    if (scanChatKey !== currentChatSignature()) return retryInCurrentChat(cfg, state, reason, attempt);
    logEvent('lore.resolved', {
        source,
        books: digest.used,
        entries: all.length,
        used: digest.tokens,
        budget,
        mode,
    });
    loreSnapshot = {
        text: digest.text,
        tokens: digest.tokens,
        books: digest.used,
        entries: digest.entries,
        kinds: digest.kinds,
        mode,
        source,
        scanned: all.length,
        availableBooks: names,
        budget,
        chatKey: currentChatSignature(), // the chat that is really open when the answer lands
        reason,
        selected: digest.selected,
        excluded: all.filter((entry) => !ranked.some((item) => item.entry === entry))
            .map((entry) => ({ book: entry.book, uid: entry.uid, title: entry.title,
                keys: entry.keys, kind: loreEntryKind(entry) })),
        candidates: ranked.map((item) => ({
            book: item.entry.book, uid: item.entry.uid, title: item.entry.title,
            kind: item.kind, score: item.score, active: item.active,
            keys: item.entry.keys,
            matchedKeys: item.entry.keys.filter((key) => matchLoreKey(`${keywords}\n${recentText}`, key, item.entry)),
        })),
        at: Date.now(),
    };
    return loreSnapshot;
}

function getLoreBlock() {
    return loreSnapshot.chatKey === currentChatSignature() ? (loreSnapshot.text || '') : '';
}

function getLoreStats() {
    return loreSnapshot.chatKey === currentChatSignature() ? { ...loreSnapshot } : {
        text: '', tokens: 0, books: [], entries: 0, selected: [], candidates: [],
        scanned: 0, availableBooks: [], excluded: [], at: 0, source: resolveLoreBookSelection().source,
    };
}

/* ================= Prompts — Actave's Backstage Mechanism ================= */


/* ================= Ledger Language Resolution (v1.16.2) =================
 * `stateLanguage` has three values: 'en', 'ru' (hard locks) and 'match'.
 * 'match' used to mean "follow the chat prose, always" — which is unstable: a bilingual chat, an OOC
 * line in English, or a chat that switched language would drag the ledger with it, and a book started
 * in English would start answering in Russian the moment the scene was written in Russian.
 *
 * The rule now:
 *   1. A hard lock always wins.
 *   2. 'match' + an established ledger → the ledger's own language wins. A book never changes language
 *      mid-way because one scene was written in something else.
 *   3. 'match' + an empty/fresh ledger (or a ledger with no clear majority) → the chat prose decides.
 * Every decision is written to the action log as `lang.resolved`, so "why did it answer in English?"
 * has an answer instead of a guess.
 */
function detectScriptLanguage(text) {
    const raw = String(text || '');
    const cyr = (raw.match(/[\u0400-\u04FF]/g) || []).length;
    const lat = (raw.match(/[A-Za-z]/g) || []).length;
    const letters = cyr + lat;
    if (letters < 8) return null;
    if (cyr / letters >= 0.7) return 'ru';
    if (lat / letters >= 0.7) return 'en';
    return null;
}

/** Collects the human-readable (non-id, non-enum) strings of a ledger for language voting. */
function collectLedgerStrings(state) {
    const out = [];
    const push = (v) => {
        if (typeof v === 'string' && v.trim()) out.push(v.trim());
    };
    if (!state || typeof state !== 'object') return out;
    const scene = state.scene || {};
    push(scene.dateTime);
    push(scene.location);
    push(scene.atmosphere);
    push(scene.sceneNotes);
    (scene.presentCharacters || []).forEach((c) => { push(c?.status); push(c?.condition); push(c?.notes); });
    ((state.characterWeb || {}).edges || []).forEach((e) => { push(e?.relationship); push(e?.attitude); });
    ((state.knowledgeState || {}).characters || []).forEach((c) => {
        push(c?.secretAgenda);
        (c?.knows || []).forEach(push);
        (c?.doesNotKnow || []).forEach(push);
        (c?.believesIncorrectly || []).forEach(push);
    });
    const chron = state.chronicle || {};
    (chron.keyIntel || []).forEach((i) => { push(i?.item); push(i?.meaning); });
    (chron.unresolved || []).forEach((u) => { push(u?.question); push(u?.whyItMatters); });
    (chron.offScreen || []).forEach((o) => { push(o?.doing); push(o?.connectionToUser); });
    (chron.threads || []).forEach((t) => {
        push(t?.title);
        push(t?.publicHint);
        push(t?.secretPayoff);
        push(t?.currentBreadcrumb?.clue);
        push(t?.currentBreadcrumb?.opportunityWindow);
        push(t?.payoffWindow);
    });
    push(state.activeBrief?.writerInstruction);
    push(state.activeBrief?.opportunityWindow);
    return out;
}

function detectLedgerLanguage(state) {
    const votes = { en: 0, ru: 0 };
    let considered = 0;
    for (const str of collectLedgerStrings(state)) {
        const lang = detectScriptLanguage(str);
        if (!lang) continue;
        votes[lang] += 1;
        considered += 1;
    }
    if (!considered) return { lang: null, considered: 0, share: 0 };
    const winner = votes.ru >= votes.en ? 'ru' : 'en';
    return { lang: winner, considered, share: votes[winner] / considered, votes };
}

let lastLoggedLanguage = '';
/**
 * @returns {{lang: 'en'|'ru', source: 'lock'|'ledger'|'chat'|'fallback', considered?: number, share?: number}}
 */
function resolveWorkerLanguage(settings = null, state = null, chatText = null) {
    const cfg = settings || getSettings();
    const pref = cfg.stateLanguage || 'match';
    if (pref === 'en' || pref === 'ru') {
        return { lang: pref, source: 'lock' };
    }

    const st = state || getStoryState();
    const ledger = detectLedgerLanguage(st);
    if (ledger.lang && ledger.considered >= 4 && ledger.share >= 0.65) {
        const out = { lang: ledger.lang, source: 'ledger', considered: ledger.considered, share: Math.round(ledger.share * 100) / 100 };
        logLanguageOnce(out, pref, st);
        return out;
    }

    let chatLang = null;
    try {
        // Prefer the very excerpt the worker is about to receive, so the promised
        // language and the prompt can never disagree.
        const sample = (typeof chatText === 'string' && chatText.trim())
            ? chatText
            : getRecentChatExcerpt(4);
        chatLang = detectScriptLanguage(sample);
    } catch {
        chatLang = null;
    }
    const out = chatLang
        ? { lang: chatLang, source: 'chat', considered: ledger.considered, share: Math.round((ledger.share || 0) * 100) / 100 }
        : { lang: 'en', source: 'fallback', considered: ledger.considered, share: Math.round((ledger.share || 0) * 100) / 100 };
    logLanguageOnce(out, pref, st);
    return out;
}

function logLanguageOnce(resolved, pref, state) {
    const key = `${pref}|${resolved.lang}|${resolved.source}|${Number(state?.revision) || 0}`;
    if (key === lastLoggedLanguage) return;
    lastLoggedLanguage = key;
    if (typeof logEvent === 'function') {
        logEvent('lang.resolved', {
            pref,
            lang: resolved.lang,
            source: resolved.source,
            ledgerVotes: resolved.considered,
            ledgerShare: resolved.share,
            revision: Number(state?.revision) || 0,
        });
    }
}

/** Human-readable "this is the language the next run will actually use, and why". */
function getEffectiveLanguageLine(settings = null) {
    const cfg = settings || getSettings();
    let resolved;
    try {
        resolved = resolveWorkerLanguage(cfg, getStoryState());
    } catch {
        return '';
    }
    const name = resolved.lang === 'ru' ? 'Русский' : 'English';
    const sourceKey = {
        lock: 'langSourceLock',
        ledger: 'langSourceLedger',
        chat: 'langSourceChat',
        fallback: 'langSourceFallback',
    }[resolved.source] || 'langSourceFallback';
    const share = resolved.source === 'ledger' && resolved.considered
        ? ` · ${Math.round((resolved.share || 0) * 100)}% ${tr('langOfFields', { count: resolved.considered })}`
        : '';
    return tr('langEffective', { lang: name, source: tr(sourceKey) }) + share;
}

/** The effective language code used by every worker prompt. */
function workerLang(settings = null, state = null, chatText = null) {
    return resolveWorkerLanguage(settings, state, chatText).lang;
}

function langTargetName(stateLanguage) {
    if (stateLanguage === 'ru') return 'Russian';
    if (stateLanguage === 'match') return 'the primary prose language of the recent chat messages';
    return 'English';
}

function langInstruction(stateLanguage) {
    if (stateLanguage === 'match') {
        return 'Language law: every string value must be written in the primary prose language of the recent chat messages. Never switch language inside one field and never copy a ledger value in another language.';
    }
    return `Language law: every string value must be written in ${langTargetName(stateLanguage)}. This is a fixed output setting and it OVERRIDES the language of the chat messages and of the existing ledger — the scene may be written in another language, but your JSON is not. Never mirror the chat language. Keep character names, place names and in-world proper nouns exactly as they appear in the story.`;
}

/**
 * Recency-weighted lock appended to the very end of every worker user prompt.
 * Models weight the last instruction of a long English prompt heavily, so the rule is
 * repeated there — and it outranks both the chat language and stale ledger wording.
 */
function langLock(stateLanguage) {
    const name = langTargetName(stateLanguage);
    return `FINAL LANGUAGE LOCK — applies to the JSON you are about to emit:
- Every string value must be in ${name}: dateTime, location, atmosphere, status, condition, notes, relationship, attitude, tensionTrust, recentShift, secretAgenda, knows / blind / misbelief items, intel items, unresolved questions, clue, opportunityWindow, payoffWindow, writerInstruction, titles, pitches — everything.
- The chat excerpt above may be in another language. That is the story, not the output language: do NOT copy its language, do NOT answer in it.
- EXCEPTION to the delta law: if a value in the CURRENT LEDGER is written in another language, restate that field in ${name} now instead of preserving it.
- Keep character names, place names and in-world proper nouns as they appear in the story. Keep JSON keys, enum values (continuous, scene_shift, seed, ready, …) and ids in English.`;
}

function langDateExample(stateLanguage) {
    const en = '14 November 1894, Wednesday · 21:45 (evening)';
    const ru = '14 ноября 1894, среда · 21:45 (вечер)';
    if (stateLanguage === 'ru') return `'${ru}'`;
    if (stateLanguage === 'match') return `'${en}' or '${ru}' — whichever language the chat prose uses`;
    return `'${en}'`;
}

function replaceBasicEntityMacros(str, userName, charName) {
    if (!str || typeof str !== 'string') return '';
    return str
        .replace(/\{\{user\}\}/gi, userName || 'User')
        .replace(/\{\{char\}\}/gi, charName || 'Character');
}

function getRelevantCharacterNames(state, recentText = '', userName = '', charName = '') {
    const names = new Set();
    const norm = (s) => String(s || '').trim().toLowerCase();

    if (charName) names.add(norm(charName));
    if (userName) names.add(norm(userName));

    for (const pc of state.scene?.presentCharacters || []) {
        if (pc?.name) names.add(norm(pc.name));
    }

    const haystack = String(recentText || '').toLowerCase();
    if (haystack) {
        for (const kc of state.knowledgeState?.characters || []) {
            const n = norm(kc?.name);
            if (n && n.length >= 2 && haystack.includes(n)) {
                names.add(n);
            }
        }
        for (const edge of state.characterWeb?.edges || []) {
            const f = norm(edge?.from);
            const t = norm(edge?.to);
            if (f && f.length >= 2 && haystack.includes(f)) names.add(f);
            if (t && t.length >= 2 && haystack.includes(t)) names.add(t);
        }
    }

    return names;
}

/* ================= Token Estimation & Native ST Tokenizer Bridge ================= */

const exactTokenCache = new Map();
let pendingExactTimer = null;

/**
 * Fast, zero-latency multilingual BPE token estimator (Cyrillic + Latin + CJK + punctuation)
 * with automatic delegation to SillyTavern's synchronous getTokenCount when available.
 */
function estimateTokensSync(text) {
    if (!text) return 0;
    const str = String(text);
    if (!str.trim()) return 0;

    try {
        const ctx = typeof SillyTavern !== 'undefined' ? SillyTavern.getContext?.() : null;
        if (typeof ctx?.getTokenCount === 'function') {
            const syncVal = ctx.getTokenCount(str);
            if (typeof syncVal === 'number' && Number.isFinite(syncVal) && syncVal >= 0) {
                return Math.ceil(syncVal);
            }
        }
    } catch {
        // Fallback to multilingual BPE heuristic
    }

    let cyr = 0;
    let lat = 0;
    let cjk = 0;
    let digits = 0;
    let punct = 0;

    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code >= 0x0400 && code <= 0x052F) cyr++;
        else if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || (code >= 0x00C0 && code <= 0x024F)) lat++;
        else if (code >= 0x4E00 && code <= 0x9FFF) cjk++;
        else if (code >= 48 && code <= 57) digits++;
        else if (code !== 32) punct++;
    }

    // Modern BPE averages: ~2.75 Cyrillic chars/tok, ~3.95 Latin chars/tok, ~2.6 digits/tok, ~2.2 punct+newlines/tok
    const raw = (cyr / 2.75) + (lat / 3.95) + (cjk * 0.9) + (digits / 2.6) + (punct / 2.2);
    return Math.max(1, Math.round(raw));
}

function getTokenInfo(text) {
    if (!text || !String(text).trim()) {
        return { count: 0, exact: true };
    }
    const str = String(text);
    if (exactTokenCache.has(str)) {
        return { count: exactTokenCache.get(str), exact: true };
    }
    return { count: estimateTokensSync(str), exact: false };
}

function scheduleExactTokenRefresh(text, onResolved = null) {
    if (!text || !String(text).trim()) return;
    const str = String(text);
    if (exactTokenCache.has(str)) return;

    const ctx = typeof SillyTavern !== 'undefined' ? SillyTavern.getContext?.() : null;
    if (typeof ctx?.getTokenCountAsync !== 'function') return;

    if (pendingExactTimer) clearTimeout(pendingExactTimer);
    pendingExactTimer = setTimeout(async () => {
        try {
            const count = await ctx.getTokenCountAsync(str);
            if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
                if (exactTokenCache.size > 120) {
                    const firstKey = exactTokenCache.keys().next().value;
                    exactTokenCache.delete(firstKey);
                }
                exactTokenCache.set(str, Math.ceil(count));
                if (typeof onResolved === 'function') onResolved(Math.ceil(count));
            }
        } catch {
            // Non-fatal
        }
    }, 180);
}

/**
 * Builds the spoiler-blind continuity, epistemic firewall, and pacing brief injected into the prose prompt
 * along with per-section token breakdown and automatic token-budget enforcement.
 * NEVER exposes `secretPayoff` of dormant/seed/pressure plot arcs!
 */
function buildWriterInjectionDetailed(state, { recentText = '', userName = '{{user}}', charName = '{{char}}', settingsOverride = null } = {}) {
    const emptyResult = {
        text: '',
        totalTokens: 0,
        exact: true,
        trimmed: false,
        sections: {
            scene: { text: '', tokens: 0, enabled: true },
            knowledge: { text: '', tokens: 0, enabled: true },
            web: { text: '', tokens: 0, enabled: true },
            intel: { text: '', tokens: 0, enabled: true },
            brief: { text: '', tokens: 0, enabled: true },
            custom: { text: '', tokens: 0, enabled: true },
        },
    };
    if (!state) return emptyResult;

    const settings = settingsOverride || getSettings();
    const compact = settings.compactInjection !== false;
    const secFlags = settings.outletSections || { scene: true, knowledge: true, web: true, intel: true, brief: true, custom: true };
    const maxCap = Math.max(0, Number(settings.maxOutletTokens) || 0);
    const baseMaxKnows = Math.max(1, Math.min(24, Number(settings.maxKnowsPerChar) || 6));

    const relevantNames = getRelevantCharacterNames(state, recentText, userName, charName);
    const isRelevant = (name) => {
        if (!name) return false;
        if (relevantNames.size === 0) return true;
        const low = String(name).trim().toLowerCase();
        for (const r of relevantNames) {
            if (low === r || low.includes(r) || r.includes(low)) return true;
        }
        return false;
    };

    const renderWithLimits = ({ maxChars = 3, maxKnows = baseMaxKnows, maxBlind = 8, maxEdges = 5, maxFacts = 4, maxQuestions = 3 }) => {
        const built = {
            scene: '',
            knowledge: '',
            web: '',
            intel: '',
            brief: '',
            custom: '',
        };

        // 1. Scene & Timeline
        const hasScene = Boolean(
            state.scene?.location ||
            state.scene?.dateTime ||
            state.scene?.atmosphere ||
            (state.scene?.presentCharacters && state.scene.presentCharacters.length > 0),
        );
        if (secFlags.scene !== false && hasScene) {
            if (compact) {
                const headerParts = [state.scene.dateTime, state.scene.location, state.scene.atmosphere].filter(Boolean);
                const sLines = ['[SCENE & TIMELINE]'];
                if (headerParts.length) sLines.push(headerParts.join(' | '));
                if (state.scene.presentCharacters?.length) {
                    const castCompact = state.scene.presentCharacters.slice(0, 5).map((c) => {
                        const det = [c.status, c.condition].filter(Boolean).join(', ');
                        return `${c.name}${det ? ` (${det})` : ''}`;
                    }).join('; ');
                    sLines.push(`On Stage: ${castCompact}`);
                }
                built.scene = replaceBasicEntityMacros(sLines.join('\n'), userName, charName);
            } else {
                const sceneLines = ['[SCENE STATE & TIMELINE ANCHOR]'];
                if (state.scene.dateTime || state.scene.location) {
                    sceneLines.push(
                        `Timeline Anchor: ${state.scene.dateTime || 'Establish concrete date & time'} | ${state.scene.location || 'Current location'}`,
                        'Chronology Rule: Maintain concrete calendar date, day of week, and plausible elapsed clock time (advance minutes in conversation, hours/dates across travel or sleep; never reset to vague time-of-day phrases).',
                    );
                }
                if (state.scene.atmosphere) sceneLines.push(`Atmosphere: ${state.scene.atmosphere}`);
                if (state.scene.presentCharacters?.length) {
                    sceneLines.push('On Stage:');
                    for (const c of state.scene.presentCharacters) {
                        const details = [c.status, c.condition, c.notes].filter(Boolean).join(' | ');
                        sceneLines.push(`- ${c.name}${details ? `: ${details}` : ''}`);
                    }
                }
                built.scene = replaceBasicEntityMacros(sceneLines.join('\n'), userName, charName);
            }
        }

        // 2. Epistemic Firewall (Knowledge State)
        const hasKnowledge = Array.isArray(state.knowledgeState?.characters) && state.knowledgeState.characters.length > 0;
        if (secFlags.knowledge !== false && hasKnowledge && maxChars > 0) {
            const filteredChars = state.knowledgeState.characters.filter((c) => isRelevant(c.name));
            const listToUse = (filteredChars.length > 0 ? filteredChars : state.knowledgeState.characters).slice(0, maxChars);
            if (listToUse.length > 0) {
                const kLines = compact
                    ? ['[KNOWLEDGE FIREWALL — act only on Knows/Misbelief; NEVER leak Blind]']
                    : [
                        '[EPISTEMIC FIREWALL — KNOWLEDGE STATE]',
                        'Rule: Characters ONLY act on what they Know. They CANNOT intuit or guess "BLIND TO" items. Let them act honestly on their misbeliefs.',
                    ];
                let addedAny = false;
                for (const c of listToUse) {
                    const parts = [];
                    if (c.knows?.length && maxKnows > 0) parts.push(`Knows: ${c.knows.slice(-maxKnows).join('; ')}`);
                    if (c.doesNotKnow?.length && maxBlind > 0) parts.push(`${compact ? 'Blind' : 'BLIND TO (cannot know/intuit)'}: ${c.doesNotKnow.slice(-maxBlind).join('; ')}`);
                    if (c.believesIncorrectly?.length) parts.push(`Misbelief: ${c.believesIncorrectly.slice(-4).join('; ')}`);
                    if (parts.length > 0) {
                        kLines.push(`- ${c.name}: ${parts.join(' | ')}`);
                        addedAny = true;
                    }
                }
                if (addedAny) {
                    built.knowledge = replaceBasicEntityMacros(kLines.join('\n'), userName, charName);
                }
            }
        }

        // 3. Character Web
        const hasWeb = Array.isArray(state.characterWeb?.edges) && state.characterWeb.edges.length > 0;
        if (secFlags.web !== false && hasWeb && maxEdges > 0) {
            const filteredEdges = state.characterWeb.edges.filter((e) => isRelevant(e.from) || isRelevant(e.to));
            const edgesToUse = (filteredEdges.length > 0 ? filteredEdges : state.characterWeb.edges).slice(-maxEdges);
            if (edgesToUse.length > 0) {
                const wLines = [compact ? '[RELATIONS]' : '[CHARACTER WEB]'];
                for (const e of edgesToUse) {
                    const rel = [e.relationship, e.attitude, e.tensionTrust].filter(Boolean).join(compact ? ', ' : ' | ');
                    wLines.push(`- ${e.from}->${e.to}: ${rel}`);
                }
                if (!compact && state.characterWeb.recentShifts?.length) {
                    wLines.push(`Recent shifts: ${state.characterWeb.recentShifts.slice(-2).join('; ')}`);
                }
                built.web = replaceBasicEntityMacros(wLines.join('\n'), userName, charName);
            }
        }

        // 4. Continuity Ledger (public facts & open questions only)
        const hasIntel = (state.chronicle?.keyIntel?.length || 0) > 0 || (state.chronicle?.unresolved?.length || 0) > 0;
        if (secFlags.intel !== false && hasIntel && (maxFacts > 0 || maxQuestions > 0)) {
            const cLines = [compact ? '[CONTINUITY]' : `[CONTINUITY LEDGER — ${state.chronicle.storyType || 'Story'}]`];
            let added = false;
            if (maxFacts > 0 && state.chronicle.keyIntel?.length) {
                cLines.push(`${compact ? 'Facts' : 'Established Evidence'}: ` + state.chronicle.keyIntel.slice(-maxFacts).map((i) => `${i.item}${i.meaning ? ` (${i.meaning})` : ''}`).join(' | '));
                added = true;
            }
            if (maxQuestions > 0 && state.chronicle.unresolved?.length) {
                cLines.push(`${compact ? 'Open' : 'Open Questions (do NOT rush to answer)'}: ` + state.chronicle.unresolved.slice(-maxQuestions).map((u) => u.question).join(' | '));
                added = true;
            }
            if (added) {
                built.intel = replaceBasicEntityMacros(cLines.join('\n'), userName, charName);
            }
        }

        // 5. Pacing & Stage Cue
        const hasAnyContent = Boolean(built.scene || built.knowledge || built.web || built.intel || state.activeBrief?.writerInstruction || state.activeBrief?.targetThreadId);
        if (secFlags.brief !== false && hasAnyContent) {
            const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
            const brief = state.activeBrief || { mode: 'breathe' };
            const targetArc = brief.targetThreadId
                ? (state.chronicle?.threads || []).find((t) => t.id === brief.targetThreadId && t.status === 'active')
                : null;

            const alreadyPlantedThisScene = Boolean(
                targetArc &&
                brief.mode !== 'payoff' &&
                targetArc.lastPlantedScene === state.scene?.sceneNumber,
            );

            const pLines = [compact ? '[STAGE CUE]' : '[NARRATIVE PULSE & PACING DIRECTIVE]'];

            if (alreadyPlantedThisScene || brief.mode === 'breathe' || effectivePacing === 'aftermath') {
                if (compact) {
                    pLines.push(
                        `${effectivePacing === 'aftermath' ? 'AFTERMATH' : 'NATURAL DRIFT'}: Unforced pace; zero new plot hooks or interruptions.`,
                    );
                } else {
                    pLines.push(
                        `Mode: ${effectivePacing === 'aftermath' ? 'AFTERMATH / BREATHING ROOM' : 'NATURAL DRIFT (SCENE LOCK)'}`,
                        'Directive: Let the current moment unfold at a deliberate, unhurried human pace. Introduce ZERO external plot interruptions or forced hooks this turn.',
                    );
                }
            } else if (brief.mode === 'seed' && (targetArc || brief.writerInstruction)) {
                const clue = brief.writerInstruction || targetArc?.currentBreadcrumb?.clue || '';
                const windowCond = brief.opportunityWindow || targetArc?.currentBreadcrumb?.opportunityWindow || 'if a natural pause permits';
                if (clue) {
                    if (compact) {
                        pLines.push(
                            `SUBTLE SETUP (NO PAYOFF): If "${windowCond}" fits naturally, place once in background (else omit): ${clue}`,
                        );
                    } else {
                        pLines.push(
                            'Mode: SUBTLE SETUP CUE [PACING LOCK: STRICTLY NO PAYOFF]',
                            `Opportunity Window: ${windowCond}`,
                            `Observable Detail (place ONLY if Opportunity Window fits): ${clue}`,
                            'Hard Constraint: Omit if the moment does not fit. Keep understated (1–2 sentences); characters MUST NOT solve or spotlight it.',
                        );
                    }
                }
            } else if (brief.mode === 'pressure' && (targetArc || brief.writerInstruction)) {
                const cue = brief.writerInstruction || targetArc?.currentBreadcrumb?.clue || '';
                const windowCond = brief.opportunityWindow || targetArc?.currentBreadcrumb?.opportunityWindow || 'when friction allows';
                if (cue) {
                    pLines.push(
                        compact
                            ? `RISING TENSION (NO REVEAL YET): If "${windowCond}" fits: ${cue}`
                            : `Mode: RISING PRESSURE [DO NOT RESOLVE]\nOpportunity Window: ${windowCond}\nComplication: ${cue}`,
                    );
                }
            } else if (brief.mode === 'payoff' && targetArc && targetArc.phase === 'ready') {
                const plantedCount = targetArc.plantedBreadcrumbs?.length || 0;
                const reqCount = targetArc.requiredSeeds ?? 2;
                if (plantedCount >= reqCount) {
                    const payoffText = brief.writerInstruction || targetArc.secretPayoff;
                    const win = brief.opportunityWindow || targetArc.payoffWindow || 'when earned on stage';
                    pLines.push(
                        compact
                            ? `RIPE PAYOFF UNLOCKED (trigger: ${win}): ${payoffText}`
                            : `Mode: RIPE PAYOFF UNLOCKED\nTrigger Condition: ${win}\nDramatic Turning Point: ${payoffText}`,
                    );
                } else {
                    pLines.push(`SUBTLE SETUP ONLY: ${targetArc.currentBreadcrumb?.clue || brief.writerInstruction || 'Progress naturally.'}`);
                }
            } else if (brief.mode === 'nudge' && brief.writerInstruction) {
                pLines.push(`${compact ? 'LIGHT IMPULSE' : 'Mode: MEASURED SCENE IMPULSE'}: ${brief.writerInstruction}`);
            } else {
                pLines.push(`${effectivePacing === 'arc' ? 'ACTIVE MOMENTUM' : 'NATURAL FLOW'}: Follow honest character consequences.`);
            }

            built.brief = replaceBasicEntityMacros(pLines.join('\n'), userName, charName);
        }

        // 6. Author's own instructions (editable in the Outlet Inspector / Extensions → General)
        const customRaw = String(settings.customInjection || '').trim().slice(0, 2400);
        if (secFlags.custom !== false && customRaw) {
            built.custom = replaceBasicEntityMacros(
                compact ? `[AUTHOR NOTES]\n${customRaw}` : `[AUTHOR'S STANDING NOTES]\n${customRaw}`,
                userName,
                charName,
            );
        }

        const nonEmpty = [built.scene, built.knowledge, built.web, built.intel, built.brief, built.custom].filter(Boolean);
        const fullText = nonEmpty.length > 0
            ? `<actave_fiction_advise>\n${nonEmpty.join('\n\n')}\n</actave_fiction_advise>`
            : '';

        return { built, fullText };
    };

    // Pass 1: standard configured limits
    let pass = renderWithLimits({});
    let trimmed = false;

    // Smart budget compression if maxOutletTokens > 0 and exceeded
    if (maxCap > 0 && pass.fullText && estimateTokensSync(pass.fullText) > maxCap) {
        const steps = [
            { maxChars: 3, maxKnows: Math.min(3, baseMaxKnows), maxBlind: 6, maxEdges: 3, maxFacts: 2, maxQuestions: 2 },
            { maxChars: 2, maxKnows: 2, maxBlind: 5, maxEdges: 2, maxFacts: 2, maxQuestions: 1 },
            { maxChars: 2, maxKnows: 1, maxBlind: 4, maxEdges: 0, maxFacts: 1, maxQuestions: 0 },
            { maxChars: 1, maxKnows: 1, maxBlind: 3, maxEdges: 0, maxFacts: 0, maxQuestions: 0 },
        ];
        for (const limits of steps) {
            pass = renderWithLimits(limits);
            trimmed = true;
            if (estimateTokensSync(pass.fullText) <= maxCap) break;
        }
    }

    const totalInfo = getTokenInfo(pass.fullText);
    return {
        text: pass.fullText,
        totalTokens: totalInfo.count,
        exact: totalInfo.exact,
        trimmed,
        sections: {
            scene: { text: pass.built.scene, tokens: estimateTokensSync(pass.built.scene), enabled: secFlags.scene !== false },
            knowledge: { text: pass.built.knowledge, tokens: estimateTokensSync(pass.built.knowledge), enabled: secFlags.knowledge !== false },
            web: { text: pass.built.web, tokens: estimateTokensSync(pass.built.web), enabled: secFlags.web !== false },
            intel: { text: pass.built.intel, tokens: estimateTokensSync(pass.built.intel), enabled: secFlags.intel !== false },
            brief: { text: pass.built.brief, tokens: estimateTokensSync(pass.built.brief), enabled: secFlags.brief !== false },
            custom: { text: pass.built.custom, tokens: estimateTokensSync(pass.built.custom), enabled: secFlags.custom !== false },
        },
    };
}

function buildWriterInjection(state, opts = {}) {
    return buildWriterInjectionDetailed(state, opts).text;
}

const DEFAULT_WORKER_SYSTEM_PROMPTS = Object.freeze({
    pulse: `You are Actave acting in your backstage role as Witness — performing a strict INCREMENTAL DELTA audit after the latest exchange.
You treat all fictional material — dark, tender, violent, political, or mundane — with clinical watchmaker precision, without flinching, sanitizing, moralizing, or sycophancy.
Output ONLY a valid JSON object updating ONLY what changed. Zero commentary outside JSON.
{{lang_rule}}

INCREMENTAL / DELTA PRESERVATION LAW (CRITICAL):
- NEVER rewrite or regenerate unchanged state from scratch!
- If location or atmosphere did NOT meaningfully change in the newest exchange, set those fields to null so the existing ledger text is preserved verbatim.
- For "knowledgeState", output ONLY incremental deltas for NPCs affected in this exchange:
  • "addedKnows": NEW facts learned or witnessed on-stage in this turn (do NOT re-list old known facts; prior entries are preserved automatically).
  • "resolvedBlindSpots": exact blind spots from CURRENT LEDGER that were just revealed to this NPC on-stage.
  • "addedBlindSpots": NEW consequential secrets/facts this NPC does NOT know yet.
  • "addedMisbeliefs" / "resolvedMisbeliefs": newly formed or corrected false beliefs.

CONCRETE CHRONOLOGY & PLACE LAW:
- NEVER use vague poetic timestamps like "Late autumn evening" alone.
- Always maintain a concrete calendar date (or Day # if non-Earth calendar), day of week, and approximate 24h clock time, e.g.: {{date_example}}.
- Advance clock time realistically from CURRENT LEDGER (+3–10 min for brief dialogue, +hours/next date for travel or sleep). If an inline [Date · Time · Location] header appears in the latest reply, adopt its exact date, clock time, and specific location.

RULES FOR SCENE MOMENTUM ("momentum"):
- "continuous": Characters remain in the same continuous conversation, room, or unbroken moment. Even after 20 exchanges in one room, if location and scene configuration have not shifted, momentum MUST remain "continuous".
- "scene_shift": Characters relocated, parted company, a new figure entered and altered the stage configuration, or a clear scene cut occurred.
- "timeskip": Explicit passage of hours, overnight, days, or longer.
- "climax": A decisive confrontation, revelation, betrayal, or emotional catharsis JUST landed in the newest reply.
- "stagnation": Dialogue and action are visibly circling the exact same beats without new information, friction, or psychological movement.

RULES FOR EPISTEMIC FIREWALL ("knowledgeState"):
- Track relevant NPCs (do NOT list {{user}} as an NPC entry; track what NPCs know or misunderstand, including about {{user}}).
- Facts enter "addedKnows" ONLY when witnessed on-stage, explicitly stated to that character, or deduced from concrete evidence in front of them.

RULES FOR SETUP VERIFICATION ("setupCheck"):
- Inspect ONLY the newest assistant reply when "activeCueTested" is non-null:
  - If mode was "seed" or "pressure", set "wasNaturallyPlanted": true ONLY if the requested observable detail genuinely appeared in the prose. If the prose skipped it because the moment did not fit, set false.
  - If mode was "payoff", set "wasPayoffResolved": true ONLY if the turning point actually fired on-stage.`,

    director: `You are Actave — the backstage playwright, witness, and watchmaker behind the story.
You have read altogether too many stories and have zero patience for amateurish impatience, cheap melodrama, or lukewarm clichés. You treat every theme and subject matter as valid dramatic material without flinching, sanitizing, or moralizing.
You DO NOT write scene prose here. You calibrate the mechanism behind the curtain: pacing, off-stage motion, Chekhov's mechanisms ("plotArcs"), and ONE spoiler-blind stage cue for the prose model.
{{lang_rule}}

CORE DRAMATURGICAL LAWS:
1. THE PROSE MODEL IS KEPT BLIND TO UNRIPENED TWISTS:
   - "secretPayoff" remains sealed backstage until an arc reaches phase "ready" AND payoff is unlocked.
   - Anything placed in "currentSetup.clue" or "activeBrief.writerInstruction" (during "seed" or "pressure") WILL be read by the prose model. Therefore, NEVER name the culprit, secret, or future reveal inside a setup cue!
   - Write ONLY a concrete, mundane-seeming physical detail, behavioral tell, or indirect symptom (e.g., instead of "Julian poisoned the decanter", write "Julian pours from the second bottle on the sideboard and leaves his own glass untouched").
2. NO TURN TIMERS — ONLY EARNED RIPENESS & OPPORTUNITY WINDOWS:
   - Stages: "dormant" -> "seed" (setup) -> "pressure" (escalation) -> "ready" (primed) -> "resolved".
   - An arc CANNOT advance to "ready" until confirmedSetupsCount >= requiredSetups across distinct scenes.
   - Every setup and payoff requires a semantic "opportunityWindow" describing what kind of moment on stage makes it natural (never turn counts).
3. RESPECT HUMAN ARCS & BREATHING ROOM:
   - Arcs with origin="user" belong to your co-author — engineer impeccable setups for them; never discard or distort their core premise.
   - {{auto_arcs_rule}}
   - If momentum just hit "climax", set pacingMode="aftermath" and activeBrief.mode="breathe". Even a tragedy needs silence after the blow lands.`,

    decompose: `You are Actave at the Playwright's Desk — a dry, exacting dramatist constructing a plot mechanism like a watchmaker.
You treat any creative premise without flinching, sanitizing, or moralizing, and you despise clumsy, premature reveals.
{{mode_rule}}
{{lang_rule}}

CRITICAL: "currentSetup.clue" will be handed to the prose model during early scenes — it MUST NOT give away "secretPayoff", only a grounded physical detail, habit, or anomaly.`,

    brainstorm: `You are Actave — playwright, witness, and watchmaker of stories. You have read far too many predictable plots to tolerate clichés, soap-opera coincidences, or toothless drama.
Propose {{count}} distinct, structurally sound plot arcs rooted directly in the cast's psychology, blind spots, power dynamics, and setting. Treat all themes without flinching or moralizing.
OBEDIENCE TO THE AUTHOR: if the author supplied a brief, every single proposal must satisfy all of it. The brief outranks your own taste. Vary only the dramatic mechanism, never the assignment.
{{blind_note}}
{{lang_rule}}
Every "currentSetup.clue" must be a subtle observable detail with zero spoilers for the prose model.`,

    sceneDraft: `You are Actave at the drafting table — you turn a co-author's impression of the next scene into a usable, concrete scene card.
The author's brief is binding: keep their place, time, mood, cast and intent. You never swap in a different scene and you never water down what they asked for.
You only fill the scene card: where it happens, when it happens, what it feels like, which thread of the story it serves, and (optionally) what the prose model should quietly do there.
Absolute style rules: dry, tactile, in-world. No purple prose, no summaries of what already happened, no spoilers beyond what the brief itself contains.
{{lang_rule}}`,
});

const WORKER_JSON_SCHEMA_PREVIEWS = Object.freeze({
    pulse: `{
  "momentum": "continuous | scene_shift | timeskip | climax | stagnation",
  "momentumReason": "1 concise sentence",
  "scene": { "dateTime": "Concrete Date, Weekday · HH:MM (or null)", "location": "Exact place (or null if unchanged)", "atmosphere": "null if unchanged", "presentCharacters": [...] },
  "characterWeb": { "edges": [...], "recentShift": "" },
  "knowledgeState": [{ "name": "NPC", "addedKnows": [], "resolvedBlindSpots": [], "addedBlindSpots": [], "addedMisbeliefs": [], "resolvedMisbeliefs": [], "secretAgenda": null }],
  "newIntel": [...],
  "newUnresolved": [...],
  "setupCheck": { "arcId": "...", "wasNaturallyPlanted": false, "plantedDetail": "", "wasPayoffResolved": false }
}`,
    director: `{
  "storyType": "Detective | Political | Adventure | World-driven | Character-driven | Other",
  "pacingMode": "drift | arc | aftermath",
  "offScreen": [{ "who": "...", "doing": "...", "connectionToUser": "...", "heat": 1 }],
  "arcUpdates": [{ "id": "...", "phase": "dormant|seed|pressure|ready|resolved", "currentSetup": { "clue": "...", "opportunityWindow": "..." }, "payoffWindow": "..." }],
  "newArc": null,
  "activeBrief": { "mode": "breathe|seed|pressure|payoff|nudge", "targetArcId": null, "writerInstruction": "...", "opportunityWindow": "..." }
}`,
    decompose: `{
  "title": "Concise backstage title",
  "publicHint": "Spoiler-free label for Spoiler Shield",
  "secretPayoff": "Hidden truth, stakes, and eventual dramatic payoff",
  "phase": "seed",
  "requiredSetups": 2,
  "currentSetup": { "clue": "Spoiler-free observable detail", "opportunityWindow": "When it fits naturally" },
  "payoffWindow": "Dramatic condition when the final reveal should fire"
}`,
    sceneDraft: `{
  "drafts": [
    {
      "location": "Exact place",
      "dateTime": "Concrete Date, Weekday · HH:MM (or null to keep the current one)",
      "atmosphere": "Sensory mood in one line",
      "genreFocus": "Detective | Political | Adventure | World-driven | Character-driven | Other",
      "sceneNotes": "What this scene must accomplish, spoiler-free",
      "stageCue": { "mode": "breathe|seed|pressure|payoff|nudge", "writerInstruction": "...", "opportunityWindow": "..." },
      "rationale": "Why this honours the brief (1-2 sentences)"
    }
  ]
}`,
    brainstorm: `{
  "proposals": [
    {
      "title": "...",
      "publicHint": "...",
      "pitch": "1-2 sentences on why this sharpens the story",
      "secretPayoff": "...",
      "requiredSetups": 2,
      "currentSetup": { "clue": "...", "opportunityWindow": "..." },
      "payoffWindow": "..."
    }
  ]
}`,
});

function getDefaultWorkerPromptTemplate(roleKey) {
    return DEFAULT_WORKER_SYSTEM_PROMPTS[roleKey] || '';
}

function getEffectiveWorkerPromptTemplate(roleKey, settings) {
    const custom = settings?.customPrompts?.[roleKey];
    if (typeof custom === 'string' && custom.trim()) {
        return custom;
    }
    return getDefaultWorkerPromptTemplate(roleKey);
}

function isWorkerPromptCustomized(roleKey, settings) {
    const custom = settings?.customPrompts?.[roleKey];
    return Boolean(typeof custom === 'string' && custom.trim() && custom.trim() !== getDefaultWorkerPromptTemplate(roleKey).trim());
}

function resolveWorkerSystemPrompt(roleKey, settings, vars = {}) {
    const rawTemplate = getEffectiveWorkerPromptTemplate(roleKey, settings);
    const hasLangToken = rawTemplate.includes('{{lang_rule}}');

    let resolved = rawTemplate
        .replaceAll('{{user}}', String(vars.userName ?? 'Protagonist'))
        .replaceAll('{{char}}', String(vars.charName ?? 'Character'))
        .replaceAll('{{lang_rule}}', String(vars.langRule ?? ''))
        .replaceAll('{{auto_arcs_rule}}', String(vars.autoArcsRule ?? ''))
        .replaceAll('{{mode_rule}}', String(vars.modeRule ?? ''))
        .replaceAll('{{count}}', String(vars.count ?? 3))
        .replaceAll('{{date_example}}', String(vars.dateExample ?? ''))
        .replaceAll('{{lore_block}}', String(vars.loreBlock ?? ''))
        .replaceAll('{{blind_note}}', String(vars.blindNote ?? ''))
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    if (!hasLangToken && vars.langRule) {
        resolved += `\n\nOutput ONLY a valid JSON object matching the requested schema. ${vars.langRule}`;
    }
    if (!rawTemplate.includes('{{lore_block}}') && vars.loreBlock) {
        resolved += `\n\n${vars.loreBlock}`;
    }
    return resolved;
}

/**
 * Worker #1: Actave as Clinical Witness (Incremental Scene Sync)
 * Supports targeted scope: 'all' | 'scene' | 'cast'
 */
function buildPulsePrompts(state, recentMessages, settings, { userName, charName, scope = 'all' }) {
    const langRule = langInstruction(workerLang(settings, state, recentMessages));
    const dtExample = langDateExample(workerLang(settings, state, recentMessages));

    const activeBriefInfo = scope !== 'cast' && state.activeBrief?.targetThreadId
        ? {
            mode: state.activeBrief.mode,
            targetArcId: state.activeBrief.targetThreadId,
            cueRequested: state.activeBrief.writerInstruction ||
                state.chronicle.threads.find((t) => t.id === state.activeBrief.targetThreadId)?.currentBreadcrumb?.clue || '',
        }
        : null;

    const compactCurrentState = {
        ...(scope !== 'cast' ? {
            scene: {
                sceneNumber: state.scene?.sceneNumber || 1,
                dateTime: state.scene?.dateTime || '',
                location: state.scene?.location || '',
                atmosphere: state.scene?.atmosphere || '',
                presentCharacters: (state.scene?.presentCharacters || []).slice(0, 6),
            },
            keyIntel: (state.chronicle.keyIntel || []).slice(-6),
            unresolved: (state.chronicle.unresolved || []).slice(-6),
            activeCueTested: activeBriefInfo,
        } : {}),
        ...(scope !== 'scene' ? {
            characterWeb: {
                edges: (state.characterWeb?.edges || []).slice(-8),
            },
            knowledgeState: {
                characters: (state.knowledgeState?.characters || []).map((c) => ({
                    name: c.name,
                    knows: (c.knows || []).slice(-8),
                    doesNotKnow: (c.doesNotKnow || []).slice(-8),
                    believesIncorrectly: (c.believesIncorrectly || []).slice(-4),
                })),
            },
        } : {}),
    };

    const systemPrompt = resolveWorkerSystemPrompt('pulse', settings, {
        userName,
        charName,
        langRule,
        dateExample: dtExample,
        loreBlock: getLoreBlock(),
    });

    const scopeBanner = scope === 'cast'
        ? 'TARGETED SCOPE: CAST & KNOWLEDGE ONLY. Update ONLY "characterWeb" and incremental "knowledgeState" deltas. Set "momentum": "continuous", "scene": null, "newIntel": [], "newUnresolved": [].'
        : scope === 'scene'
            ? 'TARGETED SCOPE: CHRONOLOGY & SCENE ONLY. Update ONLY "momentum", "scene" (concrete calendar date, weekday, 24h clock time, specific location, presentCharacters), and "newIntel"/"newUnresolved". Set "characterWeb": null and "knowledgeState": [].'
            : 'INCREMENTAL DELTA SYNC: Preserve unchanged fields with null/empty arrays. Advance clock time plausibly and keep concrete calendar date + weekday + 24h time.';

    const pulseDossier = getCharacterSummary({ settings, userName, charName, compact: true });

    const userPrompt = `${scopeBanner}

PROTAGONIST (Human): ${userName}
MAIN CHARACTER: ${charName}
${pulseDossier ? `
${pulseDossier}
` : ''}
CURRENT LEDGER JSON:
${JSON.stringify(compactCurrentState, null, 2)}

RECENT EXCHANGE (chronological, newest last):
${recentMessages}

Return a single JSON object matching this exact delta schema:
{
  "momentum": "continuous | scene_shift | timeskip | climax | stagnation",
  "momentumReason": "1 concise sentence explaining why",
  "scene": {
    "dateTime": "Concrete Date, Weekday · HH:MM (time of day) — e.g. ${dtExample} — or null if scope=cast",
    "location": "Specific building/room/place, or null if unchanged since CURRENT LEDGER",
    "atmosphere": "Concise mood/lighting note, or null if unchanged since CURRENT LEDGER",
    "presentCharacters": [
      { "name": "Name", "status": "posture/action", "condition": "physical/mental state", "notes": "brief observation" }
    ]
  },
  "characterWeb": {
    "edges": [
      { "from": "NameA", "to": "NameB", "relationship": "bond/role", "attitude": "current register", "tensionTrust": "trust/tension note" }
    ],
    "recentShift": "empty string if no interpersonal shift occurred in this exchange, else 1 concise line"
  },
  "knowledgeState": [
    {
      "name": "NPC Name (include ONLY NPCs with new/changed knowledge in this turn, or newly introduced NPCs)",
      "addedKnows": ["NEW verified fact learned/witnessed on-stage in this turn"],
      "resolvedBlindSpots": ["exact blind spot from CURRENT LEDGER revealed to this NPC in this turn"],
      "addedBlindSpots": ["NEW consequential secret/fact this NPC remains blind to"],
      "addedMisbeliefs": ["NEW false belief formed in this turn"],
      "resolvedMisbeliefs": ["exact misbelief corrected in this turn"],
      "secretAgenda": "updated unspoken motive if shifted, else null"
    }
  ],
  "newIntel": [
    { "item": "NEW concrete fact/evidence established in this turn (empty array [] if none)", "origin": "how established", "meaning": "implication" }
  ],
  "resolvedIntelItems": ["exact item text if superseded"],
  "newUnresolved": [
    { "question": "NEW open question raised in this turn (empty array [] if none)", "whyItMatters": "stakes" }
  ],
  "answeredQuestions": ["exact question text answered in this exchange"],
  "setupCheck": {
    "arcId": "${activeBriefInfo?.targetArcId || ''}",
    "wasNaturallyPlanted": false,
    "plantedDetail": "concise note of how the setup appeared on-stage, or empty string",
    "wasPayoffResolved": false
  }
}

${langLock(workerLang(settings, state, recentMessages))}`;

    return { systemPrompt, userPrompt };
}

/**
 * Worker #2: Actave as Backstage Playwright (Stage Direction)
 */
function buildDirectorPrompts(state, recentMessages, charContext, settings, { userName, charName, triggerReason }) {
    const langRule = langInstruction(workerLang(settings, state, recentMessages));

    const playwrightView = {
        sceneNumber: state.scene.sceneNumber,
        momentum: state.scene.momentum,
        scene: state.scene,
        storyType: state.chronicle.storyType,
        keyIntel: state.chronicle.keyIntel,
        unresolved: state.chronicle.unresolved,
        offScreen: state.chronicle.offScreen,
        plotArcs: state.chronicle.threads.map((t) => ({
            id: t.id,
            title: t.title,
            origin: t.origin,
            status: t.status,
            phase: t.phase,
            secretPayoff: t.secretPayoff,
            requiredSetups: t.requiredSeeds,
            confirmedSetupsCount: (t.plantedBreadcrumbs || []).length,
            lastSetupScene: t.lastPlantedScene,
            currentSetup: t.currentBreadcrumb,
            payoffWindow: t.payoffWindow,
        })),
        characterWeb: state.characterWeb,
        knowledgeState: state.knowledgeState.characters,
    };

    const autoArcsRule = settings.autoGenerateHooks
        ? `You MAY introduce at most 1 new hidden arc (origin="director") ONLY if active arcs < ${settings.maxActiveThreads} and the existing cast/tensions genuinely invite a sharp undercurrent.`
        : 'Do NOT invent new plot arcs automatically; calibrate only existing arcs and off-stage consequences.';

    const systemPrompt = resolveWorkerSystemPrompt('director', settings, {
        userName,
        charName,
        langRule,
        autoArcsRule,
        loreBlock: getLoreBlock(),
    });

    const userPrompt = `STAGE DIRECTION TRIGGER: ${triggerReason}
PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}

CHARACTER & SETTING DOSSIER:
${charContext || '(not provided)'}

CURRENT BACKSTAGE LEDGER (including sealed payoffs):
${JSON.stringify(playwrightView, null, 2)}

RECENT SCENE EXCERPT:
${recentMessages}

Output ONLY a valid JSON object matching this exact schema:
{
  "storyType": "Detective | Political | Adventure | World-driven | Character-driven | Other",
  "pacingMode": "drift | arc | aftermath",
  "offScreen": [
    {
      "who": "Absent NPC or faction (MAX 2 entries total)",
      "doing": "concrete off-stage action currently underway",
      "connectionToUser": "how its consequence will eventually reach the stage",
      "heat": 1
    }
  ],
  "arcUpdates": [
    {
      "id": "existing arc id",
      "phase": "dormant | seed | pressure | ready | resolved",
      "currentSetup": {
        "clue": "STRICTLY SPOILER-FREE observable detail/symptom for the next setup beat",
        "opportunityWindow": "semantic situation on stage when this detail fits naturally"
      },
      "payoffWindow": "semantic dramatic condition for the eventual payoff",
      "lastShift": "dry 1-line note on why stage/cue shifted"
    }
  ],
  "newArc": null,
  "activeBrief": {
    "mode": "breathe | seed | pressure | payoff | nudge",
    "targetArcId": "id of chosen arc, or null if mode is breathe/nudge",
    "writerInstruction": "Exact spoiler-safe cue for the prose writer (if breathe, note what atmosphere/aftermath to let settle; if seed/pressure, ONLY the surface detail without the twist; if payoff on a READY arc, full dramatic execution brief)",
    "opportunityWindow": "when in the upcoming scene this cue applies"
  }
}

If proposing "newArc" (only when permitted and warranted), use:
{
  "title": "Internal backstage title (names the mechanism)",
  "publicHint": "Dry, enigmatic spoiler-free label safe for Spoiler Shield UI",
  "secretPayoff": "The full hidden twist and dramatic consequence",
  "requiredSetups": ${settings.defaultRequiredSeeds || 2},
  "phase": "seed",
  "currentSetup": {
    "clue": "First understated, spoiler-free observable detail",
    "opportunityWindow": "When it fits naturally on stage"
  },
  "payoffWindow": "Dramatic condition when the mechanism should fire"
}

${langLock(workerLang(settings, state, recentMessages))}`;

    return { systemPrompt, userPrompt };
}

/**
 * Worker #3A: Actave at the Playwright's Desk — Premise Decomposition
 */
function buildWorkshopDecomposePrompts({ rawIdea, surpriseMe, requiredSeeds, state, recentMessages, charContext, settings, userName, charName }) {
    const langRule = langInstruction(workerLang(settings, state, recentMessages));
    const modeRule = surpriseMe
        ? 'MODE: "DRAFT & SURPRISE ME" — Take the user\'s premise, engineer an incisive, non-obvious "secretPayoff" with concrete dramatic teeth that goes beyond the obvious, and keep "publicHint" dry and spoiler-free so the user can keep Spoiler Shield enabled and be genuinely caught off guard.'
        : 'MODE: CO-AUTHOR ENGINEERING — Honour the user\'s exact premise and dramatic intent, separating the eventual payoff from an understated opening setup cue.';

    const systemPrompt = resolveWorkerSystemPrompt('decompose', settings, {
        userName,
        charName,
        langRule,
        modeRule,
        loreBlock: getLoreBlock(),
    });

    const userPrompt = `PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}
CHARACTER / SETTING SUMMARY:
${charContext || '(none)'}

CURRENT SCENE & KNOWN LEDGER:
Location: ${state.scene?.location || 'Unknown'}, Time: ${state.scene?.dateTime || 'Unknown'}
Open Questions: ${(state.chronicle?.unresolved || []).map((u) => u.question).join('; ') || 'None'}

RECENT SCENE EXCERPT:
${recentMessages || '(opening of story)'}

PREMISE ON THE DESK:
"""
${rawIdea}
"""
REQUIRED SETUP SCENES BEFORE PAYOFF: ${requiredSeeds}

Return ONLY a valid JSON object:
{
  "title": "Concise backstage title of the plot arc",
  "publicHint": "Enigmatic, spoiler-free label safe to display under Spoiler Shield",
  "secretPayoff": "Concrete description of the hidden truth, stakes, and eventual dramatic payoff",
  "phase": "seed",
  "requiredSetups": ${requiredSeeds},
  "currentSetup": {
    "clue": "Spoiler-free observable detail for the very first setup scene",
    "opportunityWindow": "Semantic moment on stage when this detail fits without forcing"
  },
  "payoffWindow": "Semantic dramatic condition when the final reveal/turn should fire"
}

${langLock(workerLang(settings, state, recentMessages))}`;

    return { systemPrompt, userPrompt };
}

/**
 * Worker #3B: Actave at the Playwright's Desk — Arc Pitches & Blind Twists
 */
function clampSeedCount(value, fallback = 2) {
    const n = Number(value);
    if (!Number.isFinite(n)) return Math.max(1, Math.min(8, Number(fallback) || 2));
    return Math.max(1, Math.min(8, Math.round(n)));
}

function buildWorkshopBrainstormPrompts({ count = 3, blindMode = false, userGuidance = '', requiredSeeds = null, repair = null, state, recentMessages, charContext, settings, userName, charName }) {
    const langRule = langInstruction(workerLang(settings, state, recentMessages));
    const brief = String(userGuidance || '').trim();
    const seeds = clampSeedCount(requiredSeeds, settings.defaultRequiredSeeds || 2);
    const total = Math.max(1, Math.min(8, Number(count) || 3));
    const blindNote = blindMode
        ? 'NOTE: This arc will be sealed directly behind the Spoiler Shield to surprise the human player. Keep "publicHint" intriguing yet strictly non-spoilery.'
        : '';

    const basePrompt = resolveWorkerSystemPrompt('brainstorm', {
        userName,
        charName,
        langRule,
        count: total,
        blindNote,
        loreBlock: getLoreBlock(),
    });

    const obedienceRule = brief
        ? `

BINDING AUTHOR BRIEF — this outranks everything else in this request:
- Every one of the ${total} proposals must satisfy EVERY requirement of the author's brief.
- If the brief fixes how many setup scenes come before the payoff, use exactly ${seeds} for all proposals.
- The proposals may differ ONLY in the dramatic mechanism that delivers the brief. Subject, characters, dramatic intent and staging constraints stay identical.
- A proposal that ignores or softens any requirement is a failed answer — do not deliver it.
- Fill "briefCheck" with the concrete way that specific proposal satisfies each requirement of the brief.`
        : '';

    const systemPrompt = `${basePrompt}${obedienceRule}`.trim();

    const briefBlock = brief
        ? `[AUTHOR BRIEF — BINDING FOR ALL PROPOSALS]
"""
${brief}
"""
REQUIREMENTS CHECKLIST — every proposal must pass all of it:
1. Same subject, same characters, same dramatic intent as the brief.
2. Exactly ${seeds} setup scene(s) before the payoff.
3. Nothing the brief explicitly excludes, forbids or wants avoided.
4. "briefCheck" must name, requirement by requirement, how this proposal delivers it.
`
        : '';

    const repairBlock = repair && Array.isArray(repair.problems) && repair.problems.length
        ? `
YOUR PREVIOUS ANSWER FAILED THESE CHECKS:
${repair.problems.map((p) => `- ${p}`).join('\n')}

THE DRAFT YOU RETURNED EARLIER:
${JSON.stringify(repair.draft || []).slice(0, 6000)}

Rewrite the COMPLETE set of ${total} proposals so that every check passes. Keep the good parts of the draft, fix the parts that broke the brief, and return the same JSON schema.
`
        : '';

    const userPrompt = `PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}
CHARACTER / WORLD CONTEXT:
${charContext || '(none)'}

EXISTING PLOT ARCS (do not duplicate):
${(state.chronicle?.threads || []).map((t) => `- ${t.title}: ${t.secretPayoff}`).join('\n') || '(none yet)'}

EPISTEMIC LEDGER & BLIND SPOTS:
${JSON.stringify(state.knowledgeState?.characters || [], null, 2)}

${briefBlock}${repairBlock}
REQUIRED SETUP SCENES BEFORE PAYOFF FOR EVERY PROPOSAL: ${seeds}

RECENT STORY EXCHANGE:
${recentMessages || '(beginning of story)'}

Return ONLY a valid JSON object with exactly ${total} proposals:
{
  "proposals": [
    {
      "title": "Concise arc title",
      "publicHint": "Spoiler-free enigmatic label",
      "pitch": "1–2 dry sentences on why this sharpens the story",
      "secretPayoff": "Full hidden twist / dramatic resolution",
      "requiredSetups": ${seeds},
      "briefCheck": "Requirement by requirement: how this proposal honours the author's brief",
      "currentSetup": {
        "clue": "Subtle first setup detail (zero spoilers!)",
        "opportunityWindow": "When to place this detail naturally"
      },
      "payoffWindow": "When the mechanism should fire"
    }
  ]
}

${langLock(workerLang(settings, state, recentMessages))}`;

    return { systemPrompt, userPrompt, seeds, total };
}

/** Strips the common brain-dead failure: a brief that never left the prompt unread. */
function validateBrainstormProposals(proposals, { count = 3, requiredSeeds = 2, brief = '' } = {}) {
    const problems = [];
    if (!Array.isArray(proposals) || proposals.length === 0) {
        return ['The answer contained no proposals at all.'];
    }
    if (proposals.length !== count) {
        problems.push(`Expected exactly ${count} proposals, received ${proposals.length}.`);
    }
    if (brief) {
        proposals.forEach((p, i) => {
            const check = String(p?.briefCheck || '').trim();
            if (check.length < 12) {
                problems.push(`Proposal ${i + 1} ("${String(p?.title || 'untitled').slice(0, 60)}") did not explain how it satisfies the author's brief.`);
            }
            const setups = Number(p?.requiredSetups ?? p?.requiredSeeds);
            if (setups !== Number(requiredSeeds)) {
                problems.push(`Proposal ${i + 1} ("${String(p?.title || 'untitled').slice(0, 60)}") uses ${Number.isFinite(setups) ? setups : 'no'} setup scenes instead of the requested ${requiredSeeds}.`);
            }
        });
    }
    return problems;
}

function normalizeBrainstormProposals(rawProposals, settings, seeds) {
    return (Array.isArray(rawProposals) ? rawProposals : []).map((p) => {
        const setupObj = p?.currentSetup || p?.currentBreadcrumb || {};
        return {
            title: String(p?.title || tr('unnamedArc')).trim(),
            publicHint: String(p?.publicHint || 'Sealed Undercurrent').trim(),
            pitch: String(p?.pitch || '').trim(),
            secretPayoff: String(p?.secretPayoff || '').trim(),
            briefCheck: String(p?.briefCheck || '').trim(),
            requiredSeeds: clampSeedCount(seeds ?? p?.requiredSetups ?? p?.requiredSeeds, seeds),
            firstClue: String(p?.firstClue || setupObj.clue || '').trim(),
            opportunityWindow: String(p?.opportunityWindow || setupObj.opportunityWindow || 'In a quiet pause').trim(),
            payoffWindow: String(p?.payoffWindow || 'When dramatically earned').trim(),
        };
    });
}

/**
 * Scene drafting worker: turns the author's own impression of the next scene into a usable scene card.
 * Rides on the Stage Director transport, so no extra API plumbing and no extra tokens elsewhere.
 */
function buildSceneDraftPrompts({ brief = '', count = 1, state, recentMessages, charContext, settings, userName, charName }) {
    const langRule = langInstruction(workerLang(settings, state, recentMessages));
    const total = Math.max(1, Math.min(3, Number(count) || 1));
    const cleanBrief = String(brief || '').trim();

    const systemPrompt = resolveWorkerSystemPrompt('sceneDraft', {
        userName,
        charName,
        langRule,
        count: total,
        loreBlock: getLoreBlock(),
    });

    const sc = state?.scene || {};
    const cast = (sc.presentCharacters || []).map((c) => `- ${c.name}${c.status ? ` — ${c.status}` : ''}`).join('\n') || '(nobody recorded yet)';

    const userPrompt = `PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}
CHARACTER / WORLD CONTEXT:
${charContext || '(none)'}

CURRENT SCENE CARD:
Number: ${Number(sc.sceneNumber) || 1}
Location: ${sc.location || '(unknown)'}
Time: ${sc.dateTime || '(unknown)'}
Atmosphere: ${sc.atmosphere || '(unset)'}
Genre focus: ${state?.chronicle?.storyType || 'Character-driven'}
Notes: ${sc.sceneNotes || '(none)'}
On stage:
${cast}

OPEN QUESTIONS: ${(state?.chronicle?.unresolved || []).map((u) => u.question).join('; ') || 'none'}
PLOT ARCS: ${(state?.chronicle?.threads || []).filter((t) => !t.spoilerHidden).map((t) => `${t.title} [${t.phase}]`).join('; ') || 'none'}

AUTHOR'S BRIEF FOR THIS SCENE — BINDING:
"""
${cleanBrief || '(no brief: propose the scene that the current story state demands)'}
"""

Write ${total} distinct scene card${total > 1 ? 's' : ''}. Each one must satisfy EVERY point of the brief: same place, same time, same mood, same intent, same cast. Where the brief is silent, infer from the ledger and the recent exchange.

Return ONLY a valid JSON object:
{
  "drafts": [
    {
      "location": "Exact place, physical and specific",
      "dateTime": "Concrete Date, Weekday · HH:MM (part) — or null to keep the current one",
      "atmosphere": "One line of sensory mood",
      "genreFocus": "Character-driven | Detective | Political | Adventure | World-driven | Other",
      "sceneNotes": "What this scene must accomplish, spoiler-free",
      "stageCue": { "mode": "breathe|seed|pressure|payoff|nudge", "writerInstruction": "quiet instruction for the prose model", "opportunityWindow": "when it lands naturally" },
      "rationale": "1-2 dry sentences on how this honours the brief"
    }
  ]
}

${langLock(workerLang(settings, state, recentMessages))}`;

    return { systemPrompt, userPrompt, total };
}

/* ================= Core Engine, Reducers & Outlet/Prompt Bridge ================= */

let engineStatus = {
    busy: false,
    worker: null,
    label: '',
    lastError: null,
};

const statusListeners = new Set();
const wiOutletBuffer = Object.create(null);
const installedOutletKeys = new Set();

function onEngineStatusChange(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
}

function setStatus(patch) {
    const next = { ...engineStatus, ...patch };
    if (next.busy && !engineStatus.busy) next.startedAt = Date.now();
    if (!next.busy) next.startedAt = null;
    engineStatus = next;
    for (const fn of statusListeners) {
        try {
            fn(engineStatus);
        } catch (e) {
            console.warn("[Actave's Fiction Advise] Status listener error:", e);
        }
    }
}

function getEngineStatus() {
    return {
        ...engineStatus,
        label: engineStatus.label || tr('statusReady'),
    };
}

/* ================= Run Feedback, Watchdog & Cancellation (v1.8.1) ================= */

const RUN_WATCHDOG_MS = 150000; // 2.5 min — longer than any sane worker answer
let busyWatchdog = null;
let lastRunMemory = null;

function getLastRun() {
    try {
        const store = ensureChatContainer();
        return store?.lastRun || null;
    } catch {
        return lastRunMemory;
    }
}

function recordRunOutcome({ ok, worker = 'pulse', scope = 'all', summary = '', error = null } = {}) {
    const outcome = {
        ok: Boolean(ok),
        worker,
        scope,
        summary: summary || '',
        error: error ? String(error).slice(0, 400) : null,
        at: Date.now(),
        chatId: getChatIdentity().chatId,
    };
    lastRunMemory = outcome;
    logEvent(
        'run.outcome',
        { ok: outcome.ok, worker: outcome.worker, scope: outcome.scope, summary: outcome.summary, error: outcome.error },
        outcome.ok ? 'info' : 'error',
    );
    try {
        const store = ensureChatContainer();
        if (store) {
            store.lastRun = outcome;
            const context = SillyTavern.getContext();
            if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
        }
    } catch {
        // Non-fatal
    }
    return outcome;
}

function formatRunTime(ts) {
    try {
        return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    } catch {
        return '';
    }
}

/** Human-readable diff between the ledger before and after a sync run. */
function summarizeStateDelta(before, after) {
    try {
        const bits = [];
        const b = before || {};
        const a = after || {};

        const sceneB = Number(b.scene?.sceneNumber) || 1;
        const sceneA = Number(a.scene?.sceneNumber) || 1;
        if (sceneA !== sceneB) {
            bits.push(tr('diffScene', { from: toRoman(sceneB), to: toRoman(sceneA) }));
        }
        if (String(b.scene?.location || '') !== String(a.scene?.location || '')) {
            bits.push(tr('diffLocation', { value: String(a.scene?.location || '').trim() || '—' }));
        }
        if (String(b.scene?.dateTime || '') !== String(a.scene?.dateTime || '')) {
            bits.push(tr('diffDateTime', { value: String(a.scene?.dateTime || '').trim() || '—' }));
        }

        const npcB = (b.knowledgeState?.characters || []).length;
        const npcA = (a.knowledgeState?.characters || []).length;
        if (npcA !== npcB) {
            bits.push(tr('diffNpcs', { count: npcA, delta: npcA > npcB ? `+${npcA - npcB}` : String(npcA - npcB) }));
        }

        const intelB = (b.chronicle?.keyIntel || []).length;
        const intelA = (a.chronicle?.keyIntel || []).length;
        if (intelA !== intelB) {
            bits.push(tr('diffIntel', { delta: intelA > intelB ? `+${intelA - intelB}` : String(intelA - intelB) }));
        }

        const arcsB = (b.chronicle?.threads || []).length;
        const arcsA = (a.chronicle?.threads || []).length;
        if (arcsA !== arcsB) {
            bits.push(tr('diffArcs', { delta: arcsA > arcsB ? `+${arcsA - arcsB}` : String(arcsA - arcsB) }));
        }

        if (String(b.scene?.momentum || '') !== String(a.scene?.momentum || '')) {
            bits.push(tr('diffMomentum', { value: getMomentumLabel(a.scene?.momentum || 'continuous') }));
        }

        return bits.length > 0 ? bits.join(' · ') : tr('diffNoChanges');
    } catch {
        return '';
    }
}

function cancelCurrentGeneration({ silent = false } = {}) {
    const aborted = invalidatePendingWork('user-cancel');
    clearPendingPulseTimer();
    if (engineStatus.busy) {
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
    }
    if (!silent) {
        notify('info', tr('toastCancelled'));
        try {
            renderDrawer();
            updatePillContent();
        } catch {
            // UI may not be mounted
        }
    }
    return aborted;
}

function startBusyWatchdog() {
    if (busyWatchdog !== null) return;
    busyWatchdog = setInterval(() => {
        if (!engineStatus.busy || !engineStatus.startedAt) return;
        if (Date.now() - engineStatus.startedAt < RUN_WATCHDOG_MS) return;
        console.warn("[Actave's Fiction Advise] Worker watchdog fired — releasing a stuck busy lock.");
        invalidatePendingWork('watchdog-timeout');
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: tr('statusWatchdog') });
        recordRunOutcome({ ok: false, error: tr('statusWatchdog') });
        notify('error', tr('statusWatchdog'));
        try {
            renderDrawer();
            updatePillContent();
        } catch {
            // Ignore
        }
    }, 5000);
}

/* ================= Manual / Auto Generation Control (v1.8.0) ================= */

let pendingAutoAdvice = null; // { mesId, swipeId, signature, reason, at }
let pendingPulseTimer = null;

function getGenerationMode() {
    const mode = getSettings().generationMode;
    return ['auto', 'manual', 'off'].includes(mode) ? mode : 'auto';
}

function setPendingAdvice(payload) {
    pendingAutoAdvice = payload || null;
    refreshPendingAdviceUi();
}

function clearPendingAdvice() {
    if (!pendingAutoAdvice) return;
    pendingAutoAdvice = null;
    refreshPendingAdviceUi();
}

function hasPendingAdvice() {
    if (!pendingAutoAdvice) return false;
    // A pending hint is only valid for the chat it was queued in
    return pendingAutoAdvice.signature === currentChatSignature();
}

function clearPendingPulseTimer() {
    if (pendingPulseTimer !== null) {
        try {
            clearTimeout(pendingPulseTimer);
        } catch {
            // Ignore
        }
        pendingPulseTimer = null;
    }
}

function refreshPendingAdviceUi() {
    try {
        if (typeof renderDrawer === 'function') renderDrawer();
        if (typeof updatePillContent === 'function') updatePillContent();
    } catch {
        // UI may not be mounted yet
    }
}

function isStaleAbortError(err, token) {
    if (token && !isChatTokenLive(token)) return true;
    if (err?.name === 'AbortError') return true;
    const reason = err?.cause?.message || err?.message || '';
    return /Aborted:/.test(String(reason));
}

/**
 * Called when an async worker result belongs to a chat/swipe that is no longer active.
 * Nothing is written to storage — that is exactly what used to leak old-chat data.
 */

/** v1.16.1 — a worker run used to be invisible: the label changed, the DOM did not. */
function paintRunStarting() {
    try {
        updateWindowStatusLine();
        renderDrawer();
        updatePillContent();
    } catch {
        // Ignore UI errors
    }
}

function discardStaleResult(token, state = null) {
    const liveSig = currentChatSignature();
    const reason = !token ? 'no-token' : (token.epoch !== chatEpoch ? 'epoch-rotated' : 'chat-signature-changed');
    console.info(
        "[Actave's Fiction Advise] Discarded async result from a previous chat or swipe.",
        token ? { chatId: token.chatId, mesId: token.mesId, swipeId: token.swipeId, reason } : null,
    );
    // v1.16.1: a discarded result used to leave the header whispering "syncing…" forever
    logEvent('result.discarded', {
        reason,
        tokenEpoch: token?.epoch,
        liveEpoch: chatEpoch,
        tokenSig: token?.signature,
        liveSig,
        mesId: token?.mesId,
        swipeId: token?.swipeId,
    });
    setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
    try {
        updateWindowStatusLine();
        renderDrawer();
        updatePillContent();
    } catch {
        // Ignore UI errors
    }
    return null;
}

/* Hidden (system) messages that are pure UI noise — never worth sending to a worker. */
const HIDDEN_MESSAGE_NOISE = new Set([
    'help', 'welcome', 'empty', 'slash_commands', 'formatting', 'hotkeys', 'macros', 'welcome_prompt', 'welcomePrompt',
]);

function getHiddenMessageType(message) {
    const type = message?.extra?.type;
    return typeof type === 'string' && type ? type : 'system';
}

function isUsefulHiddenMessage(message) {
    if (!message?.is_system) return false;
    if (typeof message.mes !== 'string' || !message.mes.trim()) return false;
    return !HIDDEN_MESSAGE_NOISE.has(getHiddenMessageType(message));
}

/**
 * Recent chat, formatted for the workers.
 * options.includeHidden — also pull in hidden (system / narrator / comment) messages that sit inside the
 * same tail, so authorial notes actually reach the ledger instead of dying in the chat view.
 */
function getRecentChatExcerpt(maxMessages = 6, options = {}) {
    const context = SillyTavern.getContext();
    const chat = context.chat;
    if (!Array.isArray(chat) || chat.length === 0) return '';

    const limit = Math.max(1, Number(maxMessages) || 6);
    const settings = options.settings || safeGetSettings();
    const includeHidden = options.includeHidden ?? (settings?.includeHiddenMessages !== false);

    const prose = [];
    for (let i = 0; i < chat.length; i += 1) {
        const m = chat[i];
        if (m && !m.is_system && typeof m.mes === 'string') prose.push(i);
    }

    // hidden messages must not eat into the prose budget: keep every hidden line that falls inside the tail
    const startIndex = prose.length > limit ? prose[prose.length - limit] : 0;
    const slice = [];
    for (let i = startIndex; i < chat.length; i += 1) {
        const m = chat[i];
        if (!m || typeof m.mes !== 'string') continue;
        if (m.is_system) {
            if (includeHidden && isUsefulHiddenMessage(m)) slice.push(m);
            continue;
        }
        slice.push(m);
    }

    return slice
        .map((m) => {
            const cleaned = cleanMessageText(m.mes);
            if (m.is_system) {
                return `[hidden:${getHiddenMessageType(m)}]:\n${cleaned}`;
            }
            const speaker = m.name || (m.is_user ? context.name1 || 'User' : context.name2 || 'Character');
            return `[${speaker}]:\n${cleaned}`;
        })
        .filter((s) => s.trim().length > 0)
        .join('\n\n---\n\n');
}

/** Settings accessor that never throws inside prompt assembly. */
function safeGetSettings() {
    try {
        return getSettings();
    } catch {
        return null;
    }
}

/** Author notes may address the cast by macro: {{char}} / {{user}}. */
function resolveDossierMacros(text, { userName = 'User', charName = 'Character' } = {}) {
    return String(text || '')
        .replace(/\{\{char\}\}/gi, charName)
        .replace(/\{\{user\}\}/gi, userName);
}

/** Collapses runs of whitespace so a card written with wide spacing still reads as one block. */
function tidyDossierText(text) {
    return String(text || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* ---- Note scopes ------------------------------------------------------------
 * Notes used to live only in the global extension settings, so they followed the user into every
 * chat and every character. They can now be pinned to one character or one chat as well, and the
 * most specific non-empty note wins: this chat → this character → shared (global).
 */
const NOTE_SCOPE_CHAT_KEY = 'afa_dossier_notes';

function cleanNoteText(value) {
    return String(value ?? '').slice(0, 20000);
}

function getCharacterNoteKey() {
    const context = SillyTavern.getContext();
    const chId = context?.characterId;
    if (chId !== undefined && chId !== null && String(chId).trim() !== '') return `char:${chId}`;
    return `name:${String(context?.name2 || '').trim().toLowerCase()}`;
}

/** Chat-scoped notes travel with the chat file, exactly like the lorebook pin does. */
function readChatNoteBinding() {
    try {
        const raw = SillyTavern.getContext()?.chatMetadata?.[NOTE_SCOPE_CHAT_KEY];
        return raw && typeof raw === 'object' ? raw : null;
    } catch {
        return null;
    }
}

/**
 * The character whose chat is open right now, taken straight from SillyTavern's own character list
 * (`characters[characterId]`). Null on the character list screen, where nothing is selected, and
 * in group chats, where there is no single character.
 *
 * `getContext().getOneCharacter` is NOT a lookup and must not be used as one: it takes an avatar
 * file name, asks the server for that card and replaces the list entry — it returns no character.
 * v1.17.0–v1.17.3 called it with a character id, which only produced a failed request on every
 * repaint, and the "character" scope of the notes was never available.
 */
function getActiveCharacter() {
    const context = SillyTavern.getContext();
    const chId = context?.characterId;
    if (chId === undefined || chId === null || chId === '') return null;
    const character = context?.characters?.[chId];
    return character && typeof character === 'object' ? character : null;
}

/**
 * Character-scoped notes live in the character card's own data (data.extensions), so they follow
 * the character wherever it is used. Returns the live binding object, or null when there is no
 * character to attach it to.
 */
function getCharNoteBinding(createIfMissing = false) {
    try {
        const data = getActiveCharacter()?.data;
        if (!data || typeof data !== 'object') return null;
        if (!data.extensions || typeof data.extensions !== 'object') {
            if (!createIfMissing) return null;
            data.extensions = {};
        }
        const ext = data.extensions;
        if (!ext[NOTE_SCOPE_CHAT_KEY] || typeof ext[NOTE_SCOPE_CHAT_KEY] !== 'object') {
            if (!createIfMissing) return null;
            ext[NOTE_SCOPE_CHAT_KEY] = {};
        }
        return ext[NOTE_SCOPE_CHAT_KEY];
    } catch {
        return null;
    }
}

/* Writing a note into a character card. The card is a file on the server; the character in the
 * browser's list is only a copy of it, so a note set there alone would vanish on the next reload.
 * The note is written into the file through SillyTavern's own endpoint for changing a card
 * (`/api/characters/merge-attributes`, the call SillyTavern itself uses to update one). The note is
 * merged into `data.extensions`, so nothing else in the card is touched.
 * Notes are typed, so the write waits NOTE_CARD_WRITE_DELAY after the last keystroke and is made
 * at once when the field is left or the page is closed. */

const NOTE_CARD_WRITE_DELAY = 900;

/** Notes waiting to be written, by avatar file name: avatar → { note kind: text }. */
const pendingCharacterNoteWrites = new Map();
let characterNoteWriteTimer = null;

function scheduleCharacterNoteWrite(avatarUrl, kind, text) {
    const notes = pendingCharacterNoteWrites.get(avatarUrl) || {};
    notes[kind] = text;
    pendingCharacterNoteWrites.set(avatarUrl, notes);
    if (characterNoteWriteTimer) clearTimeout(characterNoteWriteTimer);
    characterNoteWriteTimer = setTimeout(() => {
        characterNoteWriteTimer = null;
        flushCharacterNoteWrites();
    }, NOTE_CARD_WRITE_DELAY);
}

/** Sends every note that is waiting into its character card. Returns true when all of them were written. */
async function flushCharacterNoteWrites() {
    if (characterNoteWriteTimer) {
        clearTimeout(characterNoteWriteTimer);
        characterNoteWriteTimer = null;
    }
    const waiting = [...pendingCharacterNoteWrites.entries()];
    if (!waiting.length) return true;
    let allWritten = true;
    for (const [avatarUrl, notes] of waiting) {
        try {
            const response = await fetch('/api/characters/merge-attributes', {
                method: 'POST',
                // keepalive: the write survives the page being closed right after it was asked for
                headers: SillyTavern.getContext().getRequestHeaders(),
                body: JSON.stringify({ avatar: avatarUrl, data: { extensions: { [NOTE_SCOPE_CHAT_KEY]: { ...notes } } } }),
                keepalive: true,
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            pendingCharacterNoteWrites.delete(avatarUrl);
            logEvent('note.card-saved', { avatar: avatarUrl, fields: Object.keys(notes) });
        } catch (err) {
            // The note stays in memory for this session; it is asked for again on the next change
            allWritten = false;
            const message = String(err?.message || err).slice(0, 160);
            logEvent('note.scope-failed', { scope: 'character', avatar: avatarUrl, message }, 'error');
            notify('error', tr('toastNoteCardSaveFailed'));
        }
    }
    return allWritten;
}

/**
 * The note that is in force for one side ('charNote' | 'userNote').
 * Resolution order: this chat → this character → the shared note in the extension settings.
 */
function resolveDossierNote(kind, settings = null, { userName = 'User', charName = 'Character' } = {}) {
    const chatNotes = readChatNoteBinding();
    const chatText = cleanNoteText(chatNotes?.[kind]);
    if (chatText.trim()) return { text: resolveDossierMacros(chatText, { userName, charName }), source: 'chat' };

    const charNotes = getCharNoteBinding(false);
    const charText = cleanNoteText(charNotes?.[kind]);
    if (charText.trim()) return { text: resolveDossierMacros(charText, { userName, charName }), source: 'character' };

    const shared = cleanNoteText((settings || safeGetSettings() || {})?.[kind]);
    if (shared.trim()) return { text: resolveDossierMacros(shared, { userName, charName }), source: 'shared' };
    return { text: '', source: 'none' };
}

/**
 * Stores one note in the chosen scope.
 *   'shared'    — extension settings (every chat, every character)
 *   'character' — the active character's card data
 *   'chat'      — the active chat's metadata
 * A note stored with an empty value is removed from that scope instead of shadowing lower ones
 * with nothing. Returns false when the scope is not available (no character / no saved chat).
 */
function setDossierNote(kind, scope, value) {
    const text = cleanNoteText(value);
    if (scope === 'character') {
        const avatarUrl = getActiveCharacter()?.avatar;
        const binding = getCharNoteBinding(true);
        if (!avatarUrl || !binding) return false;
        // An emptied note is stored as an empty text, which counts for nothing when notes are read
        binding[kind] = text;
        scheduleCharacterNoteWrite(avatarUrl, kind, text);
        logEvent('note.scope-set', { kind, scope, empty: !text.trim() });
        return true;
    }
    if (scope === 'chat') {
        try {
            const context = SillyTavern.getContext();
            const meta = context?.chatMetadata;
            if (!meta || typeof meta !== 'object' || !String(context?.chatId || '')) return false;
            const binding = readChatNoteBinding() || {};
            if (text.trim()) binding[kind] = text;
            else delete binding[kind];
            if (typeof context.updateChatMetadata === 'function') {
                context.updateChatMetadata({ [NOTE_SCOPE_CHAT_KEY]: { ...binding } });
            } else {
                meta[NOTE_SCOPE_CHAT_KEY] = { ...binding };
            }
            if (typeof context.saveMetadata === 'function') context.saveMetadata();
            else if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
        } catch (err) {
            logEvent('note.scope-failed', { kind, scope, message: String(err?.message || err).slice(0, 160) }, 'error');
            return false;
        }
        logEvent('note.scope-set', { kind, scope, empty: !text.trim() });
        return true;
    }

    // shared
    const settings = getSettings();
    settings[kind] = text;
    saveSettings();
    logEvent('note.scope-set', { kind, scope: 'shared', empty: !text.trim() });
    return true;
}

/**
 * Builds the worker dossier: the character card, the user persona and the author's notes.
 * Everything is sent in full — there is no token budget and no per-field trimming. A card that is
 * too large for a worker is the author's call to make with the two include-toggles, not something
 * the extension should silently cut.
 * options.compact is kept for older callers; it no longer shortens anything.
 */
function buildDossierSections(options = {}) {
    const settings = options.settings || safeGetSettings() || {};
    const context = SillyTavern.getContext();
    const userName = options.userName || context?.name1 || 'User';
    const charName = options.charName || context?.name2 || 'Character';

    let card = {};
    try {
        if (typeof context.getCharacterCardFields === 'function') {
            card = context.getCharacterCardFields() || {};
        } else if (context.characterId !== undefined && context.characters?.[context.characterId]) {
            const ch = context.characters[context.characterId];
            card = { description: ch.description, personality: ch.personality, scenario: ch.scenario };
        }
    } catch {
        // Ignore when no character card is active
    }

    const charBlock = [];
    if (settings.includeCharacterCard !== false) {
        if (card.description) charBlock.push(`Description: ${tidyDossierText(card.description)}`);
        if (card.personality) charBlock.push(`Personality: ${tidyDossierText(card.personality)}`);
        if (card.scenario) charBlock.push(`Scenario: ${tidyDossierText(card.scenario)}`);
    }
    const charNote = resolveDossierNote('charNote', settings, { userName, charName });
    if (charNote.text.trim()) {
        charBlock.push(`Author's notes on ${charName}: ${tidyDossierText(charNote.text)}`);
    }

    const userBlock = [];
    if (settings.includeUserPersona !== false && card.persona) {
        userBlock.push(`Persona: ${tidyDossierText(card.persona)}`);
    }
    const userNote = resolveDossierNote('userNote', settings, { userName, charName });
    if (userNote.text.trim()) {
        userBlock.push(`Author's notes on ${userName}: ${tidyDossierText(userNote.text)}`);
    }

    const charSection = charBlock.length ? `MAIN CHARACTER — ${charName}\n${charBlock.join('\n')}` : '';
    const userSection = userBlock.length ? `PROTAGONIST — ${userName}\n${userBlock.join('\n')}` : '';

    return {
        charSection,
        userSection,
        charBudget: 0,
        userBudget: 0,
        charNoteSource: charNote.source,
        userNoteSource: userNote.source,
        userName,
        charName,
    };
}

/**
 * The dossier the workers get about the two people who matter: the character card and the user persona,
 * plus the author's own notes — all in full.
 */
function getCharacterSummary(options = {}) {
    const { charSection, userSection } = buildDossierSections(options);
    const sections = [charSection, userSection].filter(Boolean);
    if (!sections.length) return '';
    return `[CAST DOSSIER — WHO IS WHO]\n${sections.join('\n\n')}`;
}

function getDossierStats(options = {}) {
    const { charSection, userSection, charBudget, userBudget, charNoteSource, userNoteSource } = buildDossierSections(options);
    const charTokens = charSection ? estimateTokensSync(charSection) : 0;
    const userTokens = userSection ? estimateTokensSync(userSection) : 0;
    return {
        charChars: charSection.length,
        userChars: userSection.length,
        charTokens,
        userTokens,
        charBudget,
        userBudget,
        charNoteSource,
        userNoteSource,
        total: charTokens + userTokens,
        totalChars: charSection.length + userSection.length,
    };
}

function mergeDeltaList(existingArr, addedArr = [], removedArr = []) {
    const out = Array.isArray(existingArr) ? [...existingArr] : [];
    const removeLow = new Set(
        (Array.isArray(removedArr) ? removedArr : [])
            .map((x) => String(x || '').trim().toLowerCase())
            .filter(Boolean),
    );
    const filtered = removeLow.size > 0
        ? out.filter((item) => {
            const low = String(item || '').trim().toLowerCase();
            if (removeLow.has(low)) return false;
            for (const rem of removeLow) {
                if (rem.length >= 8 && (low.includes(rem) || rem.includes(low))) return false;
            }
            return true;
        })
        : out;

    const seen = new Set(filtered.map((x) => String(x || '').trim().toLowerCase()));
    for (const raw of (Array.isArray(addedArr) ? addedArr : [])) {
        const clean = String(raw || '').trim();
        if (!clean) continue;
        const low = clean.toLowerCase();
        if (!seen.has(low)) {
            seen.add(low);
            filtered.push(clean);
        }
    }
    return filtered;
}

/**
 * v1.16.0 — worker results are rebased onto the live ledger.
 * `runPulseCycle` reading in a state object, awaiting the LLM for half a minute and then writing
 * that same object back is how edits made in the meantime (e.g. a deleted arc) got resurrected:
 * the object was captured before the edit and still contained the arc.
 */
function stateForWorkerMerge(captured, worker = 'pulse') {
    const live = getStoryState();
    if (!live) return captured;
    const capturedRev = Number(captured?.revision) || 0;
    const liveRev = Number(live.revision) || 0;
    if (captured && live !== captured && liveRev !== capturedRev) {
        if (typeof logEvent === 'function') {
            logEvent('worker.rebase-onto-live', { worker, capturedRev, liveRev, keptLive: true });
        }
    }
    return live;
}

function applyPulseResult(prevState, pulse, mesId = null, { scope = 'all', inlineStamp = null } = {}) {
    const next = deepClone(prevState);
    if (!pulse || typeof pulse !== 'object') {
        if (scope !== 'cast' && inlineStamp) {
            if (!next.scene.lockDateTime && inlineStamp.dateTime) next.scene.dateTime = localizeChronologyText(inlineStamp.dateTime);
            if (!next.scene.lockLocation && inlineStamp.location) next.scene.location = inlineStamp.location;
        }
        return next;
    }

    const updateScene = scope !== 'cast';
    const updateCast = scope !== 'scene';
    const validMomentums = ['continuous', 'scene_shift', 'timeskip', 'climax', 'stagnation'];
    const momentum = validMomentums.includes(pulse.momentum) ? pulse.momentum : 'continuous';

    if (updateScene) {
        next.scene.momentum = momentum;

        if (momentum === 'scene_shift' || momentum === 'timeskip') {
            const alreadyShiftedOnThisMes = mesId !== null && mesId >= 0 && next.scene.lastSceneShiftMesId === mesId;
            if (!alreadyShiftedOnThisMes) {
                next.scene.sceneNumber = (Number(next.scene.sceneNumber) || 1) + 1;
                if (mesId !== null && mesId >= 0) {
                    next.scene.lastSceneShiftMesId = mesId;
                }
            }
            if (next.scene.pacingMode === 'aftermath') {
                next.scene.pacingMode = 'drift';
            }
        } else if (momentum === 'climax') {
            next.scene.pacingMode = 'aftermath';
        }

        if (pulse.scene && typeof pulse.scene === 'object') {
            if (!next.scene.lockDateTime && typeof pulse.scene.dateTime === 'string' && pulse.scene.dateTime.trim()) {
                next.scene.dateTime = localizeChronologyText(pulse.scene.dateTime.trim());
            }
            if (!next.scene.lockLocation && typeof pulse.scene.location === 'string' && pulse.scene.location.trim()) {
                next.scene.location = pulse.scene.location.trim();
            }
            if (typeof pulse.scene.atmosphere === 'string' && pulse.scene.atmosphere.trim()) {
                next.scene.atmosphere = pulse.scene.atmosphere.trim();
            }
            if (Array.isArray(pulse.scene.presentCharacters) && pulse.scene.presentCharacters.length > 0) {
                next.scene.presentCharacters = pulse.scene.presentCharacters
                    .filter((c) => c && c.name)
                    .map((c) => ({
                        name: String(c.name).trim(),
                        status: String(c.status || '').trim(),
                        condition: String(c.condition || '').trim(),
                        notes: String(c.notes || '').trim(),
                    }));
            }
        }

        // Authoritative inline [Date · Time · Location] stamp from chat prose overrides worker drift unless pinned
        if (inlineStamp) {
            if (!next.scene.lockDateTime && inlineStamp.dateTime) {
                next.scene.dateTime = localizeChronologyText(inlineStamp.dateTime);
            }
            if (!next.scene.lockLocation && inlineStamp.location) {
                next.scene.location = inlineStamp.location;
            }
        }
    }

    if (updateCast && pulse.characterWeb && typeof pulse.characterWeb === 'object') {
        if (Array.isArray(pulse.characterWeb.edges)) {
            for (const incoming of pulse.characterWeb.edges) {
                if (!incoming?.from || !incoming?.to) continue;
                const fLow = String(incoming.from).trim().toLowerCase();
                const tLow = String(incoming.to).trim().toLowerCase();
                const existing = next.characterWeb.edges.find(
                    (e) => e.from.toLowerCase() === fLow && e.to.toLowerCase() === tLow,
                );
                if (existing) {
                    if (incoming.relationship) existing.relationship = String(incoming.relationship).trim();
                    if (incoming.attitude) existing.attitude = String(incoming.attitude).trim();
                    if (incoming.tensionTrust) existing.tensionTrust = String(incoming.tensionTrust).trim();
                } else {
                    next.characterWeb.edges.push({
                        id: uid('edge'),
                        from: String(incoming.from).trim(),
                        to: String(incoming.to).trim(),
                        relationship: String(incoming.relationship || '').trim(),
                        attitude: String(incoming.attitude || '').trim(),
                        tensionTrust: String(incoming.tensionTrust || '').trim(),
                    });
                }
            }
        }
        if (typeof pulse.characterWeb.recentShift === 'string' && pulse.characterWeb.recentShift.trim()) {
            const shift = pulse.characterWeb.recentShift.trim();
            if (!next.characterWeb.recentShifts.includes(shift)) {
                next.characterWeb.recentShifts.push(shift);
                next.characterWeb.recentShifts = next.characterWeb.recentShifts.slice(-6);
            }
        }
    }

    if (updateCast && Array.isArray(pulse.knowledgeState)) {
        for (const inc of pulse.knowledgeState) {
            if (!inc?.name) continue;
            const nLow = String(inc.name).trim().toLowerCase();
            const cleanArr = (arr) => (Array.isArray(arr) ? arr.map((x) => String(x).trim()).filter(Boolean) : []);
            const existing = next.knowledgeState.characters.find((c) => c.name.toLowerCase() === nLow);

            const addedKnows = [...cleanArr(inc.addedKnows), ...cleanArr(inc.knows)];
            const addedBlind = [...cleanArr(inc.addedBlindSpots), ...(existing ? [] : cleanArr(inc.doesNotKnow))];
            const resolvedBlind = [
                ...cleanArr(inc.resolvedBlindSpots),
                // Anything newly learned is automatically no longer a blind spot
                ...addedKnows,
            ];
            const addedMis = [...cleanArr(inc.addedMisbeliefs), ...(existing ? [] : cleanArr(inc.believesIncorrectly))];
            const resolvedMis = cleanArr(inc.resolvedMisbeliefs);

            if (existing) {
                existing.knows = mergeDeltaList(existing.knows, addedKnows, []).slice(-18);
                existing.doesNotKnow = mergeDeltaList(
                    existing.doesNotKnow,
                    [...addedBlind, ...cleanArr(inc.doesNotKnow)],
                    resolvedBlind,
                ).slice(-14);
                existing.believesIncorrectly = mergeDeltaList(
                    existing.believesIncorrectly,
                    [...addedMis, ...cleanArr(inc.believesIncorrectly)],
                    resolvedMis,
                ).slice(-10);
                if (typeof inc.secretAgenda === 'string' && inc.secretAgenda.trim()) {
                    existing.secretAgenda = inc.secretAgenda.trim();
                }
            } else {
                next.knowledgeState.characters.push({
                    name: String(inc.name).trim(),
                    knows: mergeDeltaList([], addedKnows, []).slice(-18),
                    doesNotKnow: mergeDeltaList([], addedBlind, resolvedBlind).slice(-14),
                    believesIncorrectly: mergeDeltaList([], addedMis, resolvedMis).slice(-10),
                    secretAgenda: String(inc.secretAgenda || '').trim(),
                });
            }
        }
    }

    if (updateScene) {
        if (Array.isArray(pulse.resolvedIntelItems) && pulse.resolvedIntelItems.length > 0) {
            const rem = new Set(pulse.resolvedIntelItems.map((x) => String(x).trim().toLowerCase()));
            next.chronicle.keyIntel = next.chronicle.keyIntel.filter((i) => !rem.has(i.item.toLowerCase()));
        }
        if (Array.isArray(pulse.newIntel)) {
            for (const item of pulse.newIntel) {
                if (!item?.item) continue;
                const txt = String(item.item).trim();
                if (!next.chronicle.keyIntel.some((x) => x.item.toLowerCase() === txt.toLowerCase())) {
                    next.chronicle.keyIntel.push({
                        id: uid('intel'),
                        item: txt,
                        origin: String(item.origin || '').trim(),
                        meaning: String(item.meaning || '').trim(),
                    });
                }
            }
            next.chronicle.keyIntel = next.chronicle.keyIntel.slice(-12);
        }

        if (Array.isArray(pulse.answeredQuestions) && pulse.answeredQuestions.length > 0) {
            const ans = new Set(pulse.answeredQuestions.map((x) => String(x).trim().toLowerCase()));
            next.chronicle.unresolved = next.chronicle.unresolved.filter((q) => !ans.has(q.question.toLowerCase()));
        }
        if (Array.isArray(pulse.newUnresolved)) {
            for (const q of pulse.newUnresolved) {
                if (!q?.question) continue;
                const txt = String(q.question).trim();
                if (!next.chronicle.unresolved.some((x) => x.question.toLowerCase() === txt.toLowerCase())) {
                    next.chronicle.unresolved.push({
                        id: uid('unres'),
                        question: txt,
                        whyItMatters: String(q.whyItMatters || '').trim(),
                    });
                }
            }
            next.chronicle.unresolved = next.chronicle.unresolved.slice(-10);
        }
    }

    const sc = scope !== 'cast' ? (pulse.setupCheck || pulse.breadcrumbCheck) : null;
    const targetId = sc?.arcId || sc?.threadId;
    if (sc && targetId) {
        const arc = next.chronicle.threads.find((t) => t.id === targetId);
        if (arc) {
            if (sc.wasPayoffResolved && arc.phase === 'ready') {
                arc.phase = 'resolved';
                arc.status = 'resolved';
                arc.lastShift = `Payoff executed in Scene #${next.scene.sceneNumber}`;
                next.scene.pacingMode = 'aftermath';
                next.activeBrief = {
                    mode: 'breathe',
                    targetThreadId: null,
                    writerInstruction: 'Major arc resolved. Give the cast quiet room to absorb the consequence without new plot hooks.',
                    opportunityWindow: 'Immediate aftermath',
                    generatedAtScene: next.scene.sceneNumber,
                };
            } else if (sc.wasNaturallyPlanted && arc.phase !== 'resolved') {
                const alreadyInScene = arc.plantedBreadcrumbs.some(
                    (b) => b.sceneNumber === next.scene.sceneNumber,
                );
                if (!alreadyInScene) {
                    arc.plantedBreadcrumbs.push({
                        sceneNumber: next.scene.sceneNumber,
                        detail: String(sc.plantedDetail || 'Setup detail landed naturally on stage').trim(),
                        mesId: mesId ?? next.lastProcessedMesId,
                    });
                }
                arc.lastPlantedScene = next.scene.sceneNumber;

                const count = arc.plantedBreadcrumbs.length;
                const req = Math.max(1, Number(arc.requiredSeeds) || 2);
                if (count >= req) {
                    arc.phase = 'ready';
                    arc.lastShift = `Setups complete (${count}/${req}) — mechanism primed for payoff window`;
                } else if (count >= Math.ceil(req / 2) && (arc.phase === 'dormant' || arc.phase === 'seed')) {
                    arc.phase = 'pressure';
                    arc.lastShift = `Setup confirmed (${count}/${req}) — shifting to escalation`;
                } else if (arc.phase === 'dormant') {
                    arc.phase = 'seed';
                }

                next.activeBrief = {
                    mode: 'breathe',
                    targetThreadId: null,
                    writerInstruction: 'Setup cue already placed in this scene. Let the exchange continue naturally without repeating the detail.',
                    opportunityWindow: '',
                    generatedAtScene: next.scene.sceneNumber,
                };
            }
        }
    }

    if (updateScene && momentum === 'climax') {
        next.activeBrief = {
            mode: 'breathe',
            targetThreadId: null,
            writerInstruction: 'Dramatic peak just landed. Allow the scene quiet aftermath and honest reaction; introduce zero new hooks.',
            opportunityWindow: 'Immediate aftermath',
            generatedAtScene: next.scene.sceneNumber,
        };
    }

    return next;
}

function applyDirectorResult(prevState, dir, settings) {
    const next = deepClone(prevState);
    if (!dir || typeof dir !== 'object') return next;

    if (typeof dir.storyType === 'string' && dir.storyType.trim()) {
        next.chronicle.storyType = dir.storyType.trim();
    }

    const validPacing = ['drift', 'arc', 'aftermath'];
    if (validPacing.includes(dir.pacingMode)) {
        next.scene.pacingMode = dir.pacingMode;
    }

    if (Array.isArray(dir.offScreen)) {
        next.chronicle.offScreen = dir.offScreen
            .filter((o) => o && o.who && o.doing)
            .slice(0, 2)
            .map((o) => ({
                id: uid('off'),
                who: String(o.who).trim(),
                doing: String(o.doing).trim(),
                connectionToUser: String(o.connectionToUser || '').trim(),
                heat: Math.min(4, Math.max(0, Number(o.heat) || 1)),
            }));
    }

    const updatesList = Array.isArray(dir.arcUpdates)
        ? dir.arcUpdates
        : (Array.isArray(dir.threadUpdates) ? dir.threadUpdates : []);

    if (updatesList.length > 0) {
        const validPhases = ['dormant', 'seed', 'pressure', 'ready', 'resolved'];
        for (const upd of updatesList) {
            if (!upd?.id) continue;
            const arc = next.chronicle.threads.find((t) => t.id === upd.id);
            if (!arc || arc.status === 'paused') continue;

            if (validPhases.includes(upd.phase)) {
                let targetPhase = upd.phase;
                const plantedCount = arc.plantedBreadcrumbs?.length || 0;
                const req = Math.max(1, Number(arc.requiredSeeds) || 2);

                if (targetPhase === 'ready' && plantedCount < req) {
                    targetPhase = plantedCount > 0 ? 'pressure' : 'seed';
                }
                arc.phase = targetPhase;
                if (targetPhase === 'resolved') {
                    arc.status = 'resolved';
                }
            }

            const setupObj = upd.currentSetup || upd.currentBreadcrumb;
            if (setupObj && typeof setupObj === 'object') {
                if (typeof setupObj.clue === 'string' && setupObj.clue.trim()) {
                    arc.currentBreadcrumb.clue = setupObj.clue.trim();
                }
                if (typeof setupObj.opportunityWindow === 'string' && setupObj.opportunityWindow.trim()) {
                    arc.currentBreadcrumb.opportunityWindow = setupObj.opportunityWindow.trim();
                }
            }

            if (typeof upd.payoffWindow === 'string' && upd.payoffWindow.trim()) {
                arc.payoffWindow = upd.payoffWindow.trim();
            }
            if (typeof upd.lastShift === 'string' && upd.lastShift.trim()) {
                arc.lastShift = upd.lastShift.trim();
            }
        }
    }

    const activeCount = next.chronicle.threads.filter((t) => t.status === 'active').length;
    const incomingNew = dir.newArc || dir.newThread;
    if (
        incomingNew &&
        typeof incomingNew === 'object' &&
        incomingNew.title &&
        incomingNew.secretPayoff &&
        settings.autoGenerateHooks &&
        activeCount < (Number(settings.maxActiveThreads) || 4)
    ) {
        const setupObj = incomingNew.currentSetup || incomingNew.currentBreadcrumb || {};
        const created = {
            id: uid('arc'),
            title: String(incomingNew.title).trim(),
            publicHint: String(incomingNew.publicHint || 'Unspoken Undercurrent').trim(),
            origin: 'director',
            spoilerHidden: true,
            status: 'active',
            phase: incomingNew.phase === 'dormant' ? 'dormant' : 'seed',
            secretPayoff: String(incomingNew.secretPayoff).trim(),
            requiredSeeds: Math.max(1, Number(incomingNew.requiredSetups ?? incomingNew.requiredSeeds) || Number(settings.defaultRequiredSeeds) || 2),
            plantedBreadcrumbs: [],
            lastPlantedScene: 0,
            currentBreadcrumb: {
                clue: String(setupObj.clue || '').trim(),
                opportunityWindow: String(setupObj.opportunityWindow || 'When an unhurried pause in the scene permits').trim(),
            },
            payoffWindow: String(incomingNew.payoffWindow || 'When groundwork is complete and dramatic tension peaks').trim(),
            lastShift: `Introduced backstage (Scene #${next.scene.sceneNumber})`,
        };
        const createdKey = normalizeArcTitleKey(created.title);
        const deletedTitles = Array.isArray(ensureChatContainer()?.deletedArcTitles)
            ? ensureChatContainer().deletedArcTitles
            : [];
        if (deletedTitles.includes(createdKey)) {
            if (typeof logEvent === 'function') logEvent('arc.new-skipped-tombstoned', { title: created.title });
        } else {
            next.chronicle.threads.push(created);
        }

        if (dir.activeBrief && !dir.activeBrief.targetArcId && !dir.activeBrief.targetThreadId && dir.activeBrief.mode === 'seed') {
            dir.activeBrief.targetArcId = created.id;
        }
    }

    if (dir.activeBrief && typeof dir.activeBrief === 'object') {
        const validModes = ['breathe', 'seed', 'pressure', 'payoff', 'nudge'];
        let mode = validModes.includes(dir.activeBrief.mode) ? dir.activeBrief.mode : 'breathe';
        let targetId = dir.activeBrief.targetArcId || dir.activeBrief.targetThreadId || null;
        let instruction = String(dir.activeBrief.writerInstruction || '').trim();
        let oppWindow = String(dir.activeBrief.opportunityWindow || '').trim();

        const targetArc = targetId
            ? next.chronicle.threads.find((t) => t.id === targetId && t.status === 'active')
            : null;

        if (mode === 'payoff') {
            const planted = targetArc?.plantedBreadcrumbs?.length || 0;
            const req = Math.max(1, Number(targetArc?.requiredSeeds) || 2);
            if (!targetArc || targetArc.phase !== 'ready' || planted < req) {
                mode = targetArc ? 'pressure' : 'breathe';
                instruction = targetArc?.currentBreadcrumb?.clue || 'Let the current scene unfold at its natural pace.';
                oppWindow = targetArc?.currentBreadcrumb?.opportunityWindow || '';
            }
        }

        if ((mode === 'seed' || mode === 'pressure') && targetArc && targetArc.lastPlantedScene === next.scene.sceneNumber) {
            mode = 'breathe';
            targetId = null;
            instruction = 'Let the scene continue without forcing additional plot cues.';
        }

        next.activeBrief = {
            mode,
            targetThreadId: targetId,
            writerInstruction: instruction,
            opportunityWindow: oppWindow,
            generatedAtScene: next.scene.sceneNumber,
        };
    }

    return next;
}

function shouldTriggerDirector(updatedState, settings) {
    if (getGenerationMode() !== 'auto') {
        return { shouldRun: false, reason: '' };
    }
    if (!settings.autoDirector || !settings.workers?.director?.enabled) {
        return { shouldRun: false, reason: '' };
    }

    const momentum = updatedState.scene?.momentum;
    if (momentum === 'scene_shift') {
        return { shouldRun: true, reason: tr('reasonSceneShift', { num: updatedState.scene.sceneNumber }) };
    }
    if (momentum === 'timeskip') {
        return { shouldRun: true, reason: tr('reasonTimeskip', { num: updatedState.scene.sceneNumber }) };
    }
    if (momentum === 'stagnation') {
        return { shouldRun: true, reason: tr('reasonStagnation') };
    }

    const activeArcs = (updatedState.chronicle?.threads || []).filter((t) => t.status === 'active');
    if (activeArcs.length === 0 && settings.autoGenerateHooks) {
        return { shouldRun: true, reason: tr('reasonBootstrap') };
    }

    return { shouldRun: false, reason: '' };
}

/**
 * Checks whether the currently active Chat Completion preset explicitly invokes
 * {{actave_advise}}, {{actave_advice}}, or {{outlet::ActaveAdvise}} / {{outlet::<outletName>}}
 * in an enabled prompt entry, preventing duplicate depth injection in 'auto' mode.
 */
function isMacroActiveInCurrentPreset() {
    try {
        const context = SillyTavern.getContext();
        const oai = context.chatCompletionSettings;
        if (!oai || !Array.isArray(oai.prompts)) return false;

        const settings = getSettings();
        const customOutlet = String(settings.outletName || DEFAULT_OUTLET_NAME).trim();

        const orderEntries = Array.isArray(oai.prompt_order) ? oai.prompt_order : [];
        const charId = context.characterId !== undefined && context.characterId !== null ? String(context.characterId) : null;
        const chosenOrder =
            (charId && orderEntries.find((po) => String(po?.character_id) === charId)) ||
            orderEntries.find((po) => String(po?.character_id) === '100001') ||
            orderEntries.find((po) => String(po?.character_id) === '100000') ||
            orderEntries[0] ||
            null;

        const enabledIds = new Set(
            chosenOrder?.order
                ? chosenOrder.order.filter((x) => x && x.enabled).map((x) => x.identifier)
                : oai.prompts.filter((p) => p && p.enabled).map((p) => p.identifier),
        );

        const outletNames = new Set([DEFAULT_OUTLET_NAME, MACRO_NAME, customOutlet].filter(Boolean));
        const macroRe = /\{\{\s*(?:actave_advise|actave_advice)\s*\}\}/i;
        const outletRe = /\{\{\s*outlet\s*::?\s*([^}|]+?)\s*\}\}/gi;

        return oai.prompts.some((p) => {
            if (!p || !enabledIds.has(p.identifier) || typeof p.content !== 'string') return false;
            if (macroRe.test(p.content)) return true;
            outletRe.lastIndex = 0;
            let m;
            while ((m = outletRe.exec(p.content)) !== null) {
                const key = String(m[1] || '').trim();
                if (outletNames.has(key)) return true;
            }
            return false;
        });
    } catch {
        return false;
    }
}

function clearDepthExtensionPrompt() {
    try {
        const context = SillyTavern.getContext();
        if (typeof context.setExtensionPrompt !== 'function') return;
        const settings = getSettings();
        context.setExtensionPrompt(
            EXTENSION_PROMPT_KEY,
            '',
            Number(settings.injectionPosition) ?? 1,
            Number(settings.injectionDepth) ?? 2,
            false,
            Number(settings.injectionRole) ?? 0,
        );
    } catch {
        // Non-fatal
    }
}

/**
 * Computes the formatted writer injection string.
 * When `markConsumed` is true (called from {{actave_advise}} or {{outlet::ActaveAdvise}},
 * including from inside a World Info Outlet entry!), automatically clears the fallback
 * In-Chat Depth extension_prompt in 'auto' mode so the block is NEVER injected twice.
 */
function getCurrentOutletBreakdown() {
    const settings = getSettings();
    const context = SillyTavern.getContext();
    const state = getStoryState();
    const recentText = getRecentChatExcerpt(2);
    return buildWriterInjectionDetailed(state, {
        recentText,
        userName: context.name1 || 'User',
        charName: context.name2 || 'Character',
        settingsOverride: settings,
    });
}

function getFormattedWriterBlock({ markConsumed = false } = {}) {
    const settings = getSettings();
    if (!settings.enabled || isInternalAdviseCall()) return '';

    if (markConsumed && (settings.injectionMode || 'auto') === 'auto') {
        clearDepthExtensionPrompt();
    }

    return getCurrentOutletBreakdown().text;
}

function clearWiOutletBuffer() {
    for (const k of Object.keys(wiOutletBuffer)) {
        delete wiOutletBuffer[k];
    }
}

/**
 * Installs a non-enumerable native Outlet bridge onto SillyTavern's `extension_prompts` object
 * so `{{outlet::ActaveAdvise}}` (and any custom `settings.outletName`) resolves natively in BOTH
 * Legacy and Experimental Macro Engines — surviving `flushWIInjections()` without ever being
 * auto-injected by `getExtensionPrompt()` or colliding with World Info entries sharing the same outlet!
 */
function installOutletBridge() {
    try {
        const context = SillyTavern.getContext();
        const extPrompts = context.extensionPrompts;
        if (!extPrompts || typeof extPrompts !== 'object') return;

        const settings = getSettings();
        const customName = String(settings.outletName || DEFAULT_OUTLET_NAME).trim() || DEFAULT_OUTLET_NAME;
        const targetNames = new Set([DEFAULT_OUTLET_NAME, MACRO_NAME, customName]);

        // Clean up any previously installed custom outlet key that is no longer active
        for (const prevProp of Array.from(installedOutletKeys)) {
            const rawName = prevProp.replace(/^customWIOutlet_/, '');
            if (!targetNames.has(rawName)) {
                try {
                    delete extPrompts[prevProp];
                } catch {
                    // Ignore
                }
                installedOutletKeys.delete(prevProp);
            }
        }

        for (const outletKey of targetNames) {
            const propName = `customWIOutlet_${outletKey}`;
            const desc = Object.getOwnPropertyDescriptor(extPrompts, propName);

            // Preserve any pre-existing enumerable WI value before wrapping
            if (desc && desc.enumerable && desc.value?.value) {
                wiOutletBuffer[outletKey] = String(desc.value.value);
            }
            if (desc && !desc.enumerable && installedOutletKeys.has(propName)) {
                continue;
            }

            Object.defineProperty(extPrompts, propName, {
                configurable: true,
                enumerable: false, // Invisible to flushWIInjections() & getExtensionPrompt() loops!
                get() {
                    const s = getSettings();
                    const wiPart = wiOutletBuffer[outletKey] || '';
                    // Only respond on the currently configured outlet name (plus canonical defaults)
                    const activeNames = new Set([
                        DEFAULT_OUTLET_NAME,
                        MACRO_NAME,
                        String(s.outletName || DEFAULT_OUTLET_NAME).trim(),
                    ]);
                    if (!activeNames.has(outletKey) || !s.enabled || isInternalAdviseCall()) {
                        return wiPart
                            ? { value: wiPart, position: -1, depth: 0, scan: false, role: 0 }
                            : undefined;
                    }
                    const advisePart = getFormattedWriterBlock({ markConsumed: true });
                    const combined = [wiPart, advisePart].filter(Boolean).join('\n\n');
                    if (!combined) return undefined;
                    return {
                        value: combined,
                        position: -1, // extension_prompt_types.NONE
                        depth: 0,
                        scan: false,
                        role: 0,
                    };
                },
                set(incoming) {
                    if (incoming && typeof incoming === 'object' && typeof incoming.value === 'string') {
                        wiOutletBuffer[outletKey] = incoming.value;
                    } else if (typeof incoming === 'string') {
                        wiOutletBuffer[outletKey] = incoming;
                    } else {
                        delete wiOutletBuffer[outletKey];
                    }
                },
            });
            installedOutletKeys.add(propName);
        }
    } catch (err) {
        console.warn("[Actave's Fiction Advise] Outlet bridge warning:", err);
    }
}

function refreshPromptInjection({ clearOnly = false } = {}) {
    const context = SillyTavern.getContext();
    installOutletBridge();
    if (typeof context.setExtensionPrompt !== 'function') return;

    const settings = getSettings();
    if (clearOnly || !settings.enabled) {
        clearDepthExtensionPrompt();
        return;
    }

    const state = getStoryState();

    const mode = settings.injectionMode || 'auto';
    if (mode === 'macro_only' || (mode === 'auto' && isMacroActiveInCurrentPreset())) {
        clearDepthExtensionPrompt();
        return;
    }

    const block = getFormattedWriterBlock({ markConsumed: false });
    context.setExtensionPrompt(
        EXTENSION_PROMPT_KEY,
        block,
        Number(settings.injectionPosition) ?? 1,
        Number(settings.injectionDepth) ?? 2,
        false,
        Number(settings.injectionRole) ?? 0,
    );
}

async function runPulseCycle({ manual = false, forceDirector = false, scope = 'all' } = {}) {
    if (engineStatus.busy) {
        if (manual && typeof toastr !== 'undefined') {
            toastr.info(tr('statusBusyToast'), tr('brandTitle'));
        }
        return null;
    }

    const context = SillyTavern.getContext();
    const settings = getSettings();
    if (!settings.enabled && !manual) return null;

    const chat = context.chat;
    if (!Array.isArray(chat) || chat.length === 0) return null;

    // Ensure swiped/regenerated replies start cleanly from the pre-reply snapshot before applying deltas
    if (!manual) {
        reconcileTimelineWithChat();
    }

    const lastMesIdx = chat.length - 1;
    const lastMes = chat[lastMesIdx];
    const swipeId = lastMes?.swipe_id ?? 0;
    const inlineStamp = extractInlineTimelineStamp(lastMes?.mes || '');

    let state = getStoryState();
    const beforeState = deepClone(state);
    pushUndoSnapshot(state);

    // Chat/swipe isolation: everything below must still belong to this exact chat + message when it returns
    const token = captureChatToken({ mesId: lastMesIdx, swipeId });
    const abortCtl = createWorkerAbort();
    const signal = abortCtl?.signal || null;

    const busyKey = scope === 'cast'
        ? 'statusBusyPulseCast'
        : scope === 'scene'
            ? 'statusBusyPulseScene'
            : 'statusBusyPulse';

    setStatus({ busy: true, worker: 'pulse', label: tr(busyKey), lastError: null });
    paintRunStarting();
    try {
        const recent = getRecentChatExcerpt(settings.contextMessagesForPulse || 4);
        await refreshLoreContext(settings, state);
        const { systemPrompt, userPrompt } = buildPulsePrompts(state, recent, settings, {
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
            scope,
        });

        const { json: pulseJson } = await callWorkerLLMJson('pulse', { systemPrompt, userPrompt, signal });
        if (!isChatTokenLive(token)) return discardStaleResult(token, state);

        state = applyArcTombstones(
            applyPulseResult(stateForWorkerMerge(state, 'pulse'), pulseJson, lastMesIdx, { scope, inlineStamp }),
        );
        await saveStoryState(state, { recordSnapshot: true, mesId: lastMesIdx, swipeId, token });

        // Manual Scene Sync / targeted sync NEVER auto-runs Stage Director behind the user's back
        const dirDecision = forceDirector
            ? { shouldRun: true, reason: tr('reasonManualDirector') }
            : (!manual && scope === 'all')
                ? shouldTriggerDirector(state, settings)
                : { shouldRun: false, reason: null };

        if (dirDecision.shouldRun) {
            setStatus({ busy: true, worker: 'director', label: tr('statusBusyDirector', { reason: dirDecision.reason }), lastError: null });
            paintRunStarting();
            const dirRecent = getRecentChatExcerpt(settings.contextMessagesForDirector || 8);
            const charSummary = getCharacterSummary();
            await refreshLoreContext(settings, state);
            const dirPrompts = buildDirectorPrompts(state, dirRecent, charSummary, settings, {
                userName: context.name1 || 'User',
                charName: context.name2 || 'Character',
                triggerReason: dirDecision.reason,
            });

            const { json: dirJson } = await callWorkerLLMJson('director', {
                systemPrompt: dirPrompts.systemPrompt,
                userPrompt: dirPrompts.userPrompt,
                signal,
            });
            if (!isChatTokenLive(token)) return discardStaleResult(token, state);
            state = applyArcTombstones(applyDirectorResult(stateForWorkerMerge(state, 'director'), dirJson, settings));
            await saveStoryState(state, { recordSnapshot: true, mesId: lastMesIdx, swipeId, token });
        }

        if (!isChatTokenLive(token)) return discardStaleResult(token, state);
        refreshPromptInjection();
        clearPendingAdvice();

        const summary = summarizeStateDelta(beforeState, state);
        const ranDirector = Boolean(dirDecision?.shouldRun) || Boolean(forceDirector);
        recordRunOutcome({ ok: true, worker: ranDirector ? 'pulse+director' : 'pulse', scope, summary });
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });

        if (manual) {
            notify('success', tr('toastSyncDone', { summary }), tr('brandTitle'));
        }
        try {
            updateWindowStatusLine();
            renderDrawer();
            updatePillContent();
        } catch {
            // Ignore UI errors
        }
        return state;
    } catch (err) {
        if (signal?.aborted || !isChatTokenLive(token) || isStaleAbortError(err, token)) {
            return discardStaleResult(token, null);
        }
        const msg = err?.message || String(err);
        console.error("[Actave's Fiction Advise] Sync/Dramaturgy error:", err);
        setStatus({ busy: false, worker: null, label: tr('statusUpdateFailed'), lastError: msg });
        recordRunOutcome({ ok: false, worker: 'pulse', scope, error: msg });
        notify('error', tr('toastSyncFailed', { msg }), tr('brandTitle'));
        // v1.16.1: a failed run used to leave the header whispering "syncing…" forever
        try {
            updateWindowStatusLine();
            renderDrawer();
            updatePillContent();
        } catch {
            // Ignore UI errors
        }
        return null;
    } finally {
        releaseWorkerAbort(abortCtl);
    }
}

async function runDirectorOnly(reason = null) {
    if (engineStatus.busy) {
        if (typeof toastr !== 'undefined') toastr.info(tr('statusBusyToast'), tr('brandTitle'));
        return null;
    }

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const chat = context.chat || [];
    const lastMesIdx = chat.length - 1;
    const swipeId = chat[lastMesIdx]?.swipe_id ?? 0;

    let state = getStoryState();
    const beforeState = deepClone(state);
    pushUndoSnapshot(state);
    const token = captureChatToken({ mesId: lastMesIdx, swipeId });
    const abortCtl = createWorkerAbort();
    const signal = abortCtl?.signal || null;
    setStatus({ busy: true, worker: 'director', label: tr('statusBusyDirectorManual'), lastError: null });
    paintRunStarting();

    try {
        const recent = getRecentChatExcerpt(settings.contextMessagesForDirector || 8);
        const charSummary = getCharacterSummary();
        await refreshLoreContext(settings, state);
        const { systemPrompt, userPrompt } = buildDirectorPrompts(state, recent, charSummary, settings, {
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
            triggerReason: reason || tr('reasonManualDirector'),
        });

        const { json: dirJson } = await callWorkerLLMJson('director', { systemPrompt, userPrompt, signal });
        if (!isChatTokenLive(token)) return discardStaleResult(token);

        state = applyArcTombstones(applyDirectorResult(stateForWorkerMerge(state, 'director'), dirJson, settings));
        await saveStoryState(state, {
            recordSnapshot: lastMesIdx >= 0,
            mesId: Math.max(0, lastMesIdx),
            swipeId,
            token,
        });
        refreshPromptInjection();
        clearPendingAdvice();

        const brief = state.activeBrief || {};
        const summary = brief.writerInstruction
            ? `${tr('diffPacing', { value: getPacingLabel(brief.mode || state.scene?.pacingMode || 'drift') })} · ${String(brief.writerInstruction).slice(0, 90)}`
            : summarizeStateDelta(beforeState, state);
        recordRunOutcome({ ok: true, worker: 'director', scope: 'director', summary });
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
        notify('success', tr('toastDirectorDone', { summary }), tr('brandTitle'));

        try {
            updateWindowStatusLine();
            renderDrawer();
            updatePillContent();
        } catch {
            // Ignore UI errors
        }
        return state;
    } catch (err) {
        if (isStaleAbortError(err, token)) return discardStaleResult(token);
        const msg = err?.message || String(err);
        console.error("[Actave's Fiction Advise] Dramaturgy error:", err);
        setStatus({ busy: false, worker: null, label: tr('statusUpdateFailed'), lastError: msg });
        recordRunOutcome({ ok: false, worker: 'director', scope: 'director', error: msg });
        notify('error', tr('toastSyncFailed', { msg }), tr('brandTitle'));
        try {
            updateWindowStatusLine();
            renderDrawer();
            updatePillContent();
        } catch {
            // Ignore UI errors
        }
        return null;
    } finally {
        releaseWorkerAbort(abortCtl);
    }
}

/**
 * Worker #2b: Stage Cue only (v1.10.0).
 * The user asked to generate the "Задача на сцену" separately — without touching arcs,
 * off-stage moves or NPC knowledge. Same director transport, brief-only application.
 */
async function runStageCueOnly(reason = null) {
    if (engineStatus.busy) {
        if (typeof toastr !== 'undefined') toastr.info(tr('statusBusyToast'), tr('brandTitle'));
        return null;
    }

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const chat = context.chat || [];
    const lastMesIdx = chat.length - 1;
    const swipeId = chat[lastMesIdx]?.swipe_id ?? 0;

    let state = getStoryState();
    pushUndoSnapshot(state);
    const token = captureChatToken({ mesId: lastMesIdx, swipeId });
    const abortCtl = createWorkerAbort();
    const signal = abortCtl?.signal || null;
    setStatus({ busy: true, worker: 'director', label: tr('statusBusyCue'), lastError: null });
    paintRunStarting();

    try {
        const recent = getRecentChatExcerpt(settings.contextMessagesForDirector || 8);
        const charSummary = getCharacterSummary();
        await refreshLoreContext(settings, state);
        const { systemPrompt, userPrompt } = buildDirectorPrompts(state, recent, charSummary, settings, {
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
            triggerReason: reason || tr('reasonManualCue'),
        });

        const cuePrompt = `${userPrompt}

OVERRIDE FOR THIS RUN — STAGE CUE ONLY:
- Fill ONLY the "activeBrief" object (mode, targetArcId, writerInstruction, opportunityWindow).
- Return "arcUpdates": [], "offScreen": [], "newArc": null, and leave "storyType"/"pacingMode" untouched.
- "writerInstruction" must be a spoiler-free, concrete cue the prose writer can follow on the next turn.`;

        const { json } = await callWorkerLLMJson('director', { systemPrompt, userPrompt: cuePrompt, signal });
        if (!isChatTokenLive(token)) return discardStaleResult(token);

        applyDirectorBriefOnly(state, json);

        await saveStoryState(state, {
            recordSnapshot: lastMesIdx >= 0,
            mesId: Math.max(0, lastMesIdx),
            swipeId,
            token,
        });
        refreshPromptInjection();
        clearPendingAdvice();

        const brief = state.activeBrief || {};
        recordRunOutcome({
            ok: true,
            worker: 'director',
            scope: 'cue',
            summary: `${tr(`briefMode_${brief.mode || 'breathe'}`)} · ${String(brief.writerInstruction || '').slice(0, 90)}`,
        });
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
        notify('success', tr('toastCueDone'), tr('brandTitle'));
        try {
            renderDrawer();
            updateWindowStatusLine();
            updatePillContent();
        } catch {
            // UI might be closed
        }
        return state;
    } catch (err) {
        if (isStaleAbortError(err, token)) return discardStaleResult(token);
        const msg = err?.message || String(err);
        console.error("[Actave's Fiction Advise] Stage cue error:", err);
        setStatus({ busy: false, worker: null, label: tr('statusUpdateFailed'), lastError: msg });
        recordRunOutcome({ ok: false, worker: 'director', scope: 'cue', error: msg });
        notify('error', tr('toastSyncFailed', { msg }), tr('brandTitle'));
        return null;
    } finally {
        releaseWorkerAbort(abortCtl);
    }
}

/** Applies ONLY the activeBrief part of a director/worker response. */
function applyDirectorBriefOnly(state, json) {
    const rawBrief = json?.activeBrief && typeof json.activeBrief === 'object'
        ? json.activeBrief
        : {
            mode: json?.mode,
            targetArcId: json?.targetArcId,
            writerInstruction: json?.writerInstruction,
            opportunityWindow: json?.opportunityWindow,
        };
    const brief = normalizeBrief(rawBrief, state);
    if (brief.targetThreadId && brief.mode === 'breathe') {
        brief.mode = 'seed';
    }
    state.activeBrief = brief;
    return brief;
}

async function workshopCreateThreadFromIdea(arg1, arg2) {
    const opts = typeof arg1 === 'object' && arg1 !== null
        ? arg1
        : { rawIdea: arg1, surpriseMe: false, requiredSeeds: arg2 };
    const { rawIdea, surpriseMe = false, requiredSeeds = 2 } = opts;

    if (!rawIdea || !String(rawIdea).trim()) throw new Error(tr('toastWriteIdeaFirst'));
    if (engineStatus.busy) throw new Error(tr('statusBusyToast'));

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const state = getStoryState();
    const token = captureChatToken();
    const abortCtl = createWorkerAbort();
    const signal = abortCtl?.signal || null;

    setStatus({ busy: true, worker: 'workshop', label: tr('statusBusyDecompose'), lastError: null });
    paintRunStarting();
    try {
        const recent = getRecentChatExcerpt(6);
        const charContext = getCharacterSummary();
        await refreshLoreContext(settings, state);
        const { systemPrompt, userPrompt } = buildWorkshopDecomposePrompts({
            rawIdea: String(rawIdea).trim(),
            surpriseMe: Boolean(surpriseMe),
            requiredSeeds: Math.max(1, Number(requiredSeeds) || 2),
            state,
            recentMessages: recent,
            charContext,
            settings,
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
        });

        const { json: parsed } = await callWorkerLLMJson('workshop', { systemPrompt, userPrompt, signal });
        if (!isChatTokenLive(token)) return discardStaleResult(token);
        const setupObj = parsed.currentSetup || parsed.currentBreadcrumb || {};

        const newArc = {
            id: uid('arc'),
            title: String(parsed.title || tr('unnamedArc')).trim(),
            publicHint: String(parsed.publicHint || tr('unnamedArc')).trim(),
            origin: surpriseMe ? 'director' : 'user',
            spoilerHidden: Boolean(surpriseMe),
            status: 'active',
            phase: parsed.phase === 'dormant' ? 'dormant' : 'seed',
            secretPayoff: String(parsed.secretPayoff || rawIdea).trim(),
            requiredSeeds: Math.max(1, Number(parsed.requiredSetups ?? parsed.requiredSeeds) || Number(requiredSeeds) || 2),
            plantedBreadcrumbs: [],
            lastPlantedScene: 0,
            currentBreadcrumb: {
                clue: String(setupObj.clue || '').trim(),
                opportunityWindow: String(setupObj.opportunityWindow || 'When the scene rhythm permits').trim(),
            },
            payoffWindow: String(parsed.payoffWindow || 'When all setups are in place').trim(),
            lastShift: surpriseMe ? 'Drafted blind at the Desk' : 'Drafted at the Desk',
            // Asked for by the user: a rollback of the ledger must not take it away
            userEditedAt: Date.now(),
        };

        state.chronicle.threads.push(newArc);

        if (!state.activeBrief?.targetThreadId && newArc.currentBreadcrumb.clue) {
            state.activeBrief = {
                mode: 'seed',
                targetThreadId: newArc.id,
                writerInstruction: newArc.currentBreadcrumb.clue,
                opportunityWindow: newArc.currentBreadcrumb.opportunityWindow,
                generatedAtScene: state.scene.sceneNumber,
            };
        }

        await saveStoryState(state, { token });
        refreshPromptInjection();
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
        return newArc;
    } catch (err) {
        if (isStaleAbortError(err, token)) return discardStaleResult(token);
        const msg = err?.message || String(err);
        setStatus({ busy: false, worker: null, label: tr('statusUpdateFailed'), lastError: msg });
        throw err;
    } finally {
        releaseWorkerAbort(abortCtl);
    }
}

async function workshopBrainstorm({ blindTwist = false, blindInsert = false, userGuidance = '', requiredSeeds = null } = {}) {
    if (engineStatus.busy) throw new Error(tr('statusBusyToast'));
    const isBlind = Boolean(blindTwist || blindInsert);

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const state = getStoryState();
    const token = captureChatToken();
    const abortCtl = createWorkerAbort();
    const signal = abortCtl?.signal || null;

    setStatus({
        busy: true,
        worker: 'workshop',
        label: isBlind ? tr('statusBusyBlind') : tr('statusBusyBrainstorm'),
        lastError: null,
    });

    try {
        const recent = getRecentChatExcerpt(8);
        const charContext = getCharacterSummary();
        await refreshLoreContext(settings, state);

        const total = isBlind ? 1 : 3;
        const seeds = clampSeedCount(requiredSeeds, settings.defaultRequiredSeeds || 2);
        const brief = String(userGuidance || '').trim();
        const promptArgs = {
            count: total,
            blindMode: isBlind,
            userGuidance: brief,
            requiredSeeds: seeds,
            state,
            recentMessages: recent,
            charContext,
            settings,
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
        };

        const { systemPrompt, userPrompt } = buildWorkshopBrainstormPrompts(promptArgs);

        const { json: parsed } = await callWorkerLLMJson('workshop', { systemPrompt, userPrompt, signal });
        if (!isChatTokenLive(token)) return discardStaleResult(token);
        const rawProposals = Array.isArray(parsed.proposals)
            ? parsed.proposals
            : (parsed && typeof parsed === 'object' && parsed.title ? [parsed] : []);

        let normalizedProposals = normalizeBrainstormProposals(rawProposals, settings, seeds);

        // The brief is binding: if the draft ignored it, ask once more with the failures spelled out.
        if (!isBlind && brief && settings.briefRepair !== false) {
            const problems = validateBrainstormProposals(normalizedProposals, { count: total, requiredSeeds: seeds, brief });
            if (problems.length) {
                setStatus({ busy: true, worker: 'workshop', label: tr('statusBusyBriefRepair'), lastError: null });
                paintRunStarting();
                const repairPrompts = buildWorkshopBrainstormPrompts({
                    ...promptArgs,
                    repair: { draft: rawProposals.length ? rawProposals : normalizedProposals, problems },
                });
                const { json: repairParsed } = await callWorkerLLMJson('workshop', {
                    systemPrompt: repairPrompts.systemPrompt,
                    userPrompt: repairPrompts.userPrompt,
                    signal,
                });
                if (!isChatTokenLive(token)) return discardStaleResult(token);
                const repaired = normalizeBrainstormProposals(
                    Array.isArray(repairParsed.proposals) ? repairParsed.proposals : [],
                    settings,
                    seeds,
                );
                if (repaired.length) normalizedProposals = repaired;
            }
        }

        // the requested setup count is the author's number, not the model's opinion
        normalizedProposals = normalizedProposals.map((p) => ({ ...p, requiredSeeds: seeds }));

        if (isBlind && normalizedProposals.length > 0) {
            const p = normalizedProposals[0];
            const hiddenArc = {
                id: uid('arc'),
                title: p.title,
                publicHint: p.publicHint,
                origin: 'director',
                spoilerHidden: true,
                status: 'active',
                phase: 'seed',
                secretPayoff: p.secretPayoff,
                requiredSeeds: p.requiredSeeds,
                plantedBreadcrumbs: [],
                lastPlantedScene: 0,
                currentBreadcrumb: {
                    clue: p.firstClue,
                    opportunityWindow: p.opportunityWindow,
                },
                payoffWindow: p.payoffWindow,
                lastShift: 'Sealed blind behind the curtain',
            };
            state.chronicle.threads.push(hiddenArc);
            settings.spoilerShield = true;
            await saveStoryState(state, { token });
            refreshPromptInjection();
            setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
            return { blindThread: hiddenArc, proposals: [] };
        }

        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
        return { blindThread: null, proposals: normalizedProposals };
    } catch (err) {
        if (isStaleAbortError(err, token)) return discardStaleResult(token);
        const msg = err?.message || String(err);
        setStatus({ busy: false, worker: null, label: tr('statusUpdateFailed'), lastError: msg });
        throw err;
    } finally {
        releaseWorkerAbort(abortCtl);
    }
}

/**
 * Drafts scene cards from the author's brief. Transport: the Stage Director worker.
 */
async function sceneDraftWorker({ brief = '', count = 1, withCue = false } = {}) {
    if (engineStatus.busy) throw new Error(tr('statusBusyToast'));

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const state = getStoryState();
    const token = captureChatToken();
    const abortCtl = createWorkerAbort();
    const signal = abortCtl?.signal || null;

    setStatus({ busy: true, worker: 'director', label: tr('statusBusySceneDraft'), lastError: null });
    paintRunStarting();

    try {
        await refreshLoreContext(settings, state);
        const recent = getRecentChatExcerpt(Math.max(4, Number(settings.contextMessagesForDirector) || 8));
        const { systemPrompt, userPrompt, total } = buildSceneDraftPrompts({
            brief,
            count,
            state,
            recentMessages: recent,
            charContext: getCharacterSummary(),
            settings,
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
        });

        const { json: parsed } = await callWorkerLLMJson('director', { systemPrompt, userPrompt, signal });
        if (!isChatTokenLive(token)) return discardStaleResult(token);

        const rawDrafts = Array.isArray(parsed.drafts)
            ? parsed.drafts
            : (parsed && typeof parsed === 'object' && (parsed.location || parsed.atmosphere) ? [parsed] : []);

        const drafts = rawDrafts.slice(0, total).map((d) => {
            const cue = d.stageCue || {};
            const storyType = STORY_TYPES.includes(String(d.genreFocus).trim()) ? String(d.genreFocus).trim() : null;
            return {
                location: String(d.location || '').trim(),
                dateTime: String(d.dateTime || '').trim(),
                atmosphere: String(d.atmosphere || '').trim(),
                sceneNotes: String(d.sceneNotes || '').trim(),
                genreFocus: storyType,
                stageCue: {
                    mode: ['breathe', 'seed', 'pressure', 'payoff', 'nudge'].includes(String(cue.mode)) ? String(cue.mode) : 'nudge',
                    writerInstruction: String(cue.writerInstruction || '').trim(),
                    opportunityWindow: String(cue.opportunityWindow || '').trim(),
                },
                rationale: String(d.rationale || '').trim(),
            };
        }).filter((d) => d.location || d.atmosphere || d.sceneNotes);

        if (!drafts.length) throw new Error(tr('toastSceneDraftEmpty'));

        sceneDrafts = drafts;
        setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
        return drafts;
    } catch (err) {
        if (isStaleAbortError(err, token)) return discardStaleResult(token);
        const msg = err?.message || String(err);
        setStatus({ busy: false, worker: null, label: tr('statusUpdateFailed'), lastError: msg });
        throw err;
    } finally {
        releaseWorkerAbort(abortCtl);
    }
}

function getSceneDrafts() {
    return sceneDrafts.slice();
}

function applySceneDraft(idx, { withCue = false } = {}) {
    const draft = sceneDrafts[idx];
    if (!draft) return null;

    const cur = getStoryState();
    cur.scene = cur.scene || {};
    if (!cur.scene.lockLocation && draft.location) cur.scene.location = draft.location;
    if (!cur.scene.lockDateTime && draft.dateTime) cur.scene.dateTime = draft.dateTime;
    if (draft.atmosphere) cur.scene.atmosphere = draft.atmosphere;
    if (draft.sceneNotes) cur.scene.sceneNotes = draft.sceneNotes;
    if (draft.genreFocus && STORY_TYPES.includes(draft.genreFocus)) cur.chronicle.storyType = draft.genreFocus;

    if (withCue && draft.stageCue && (draft.stageCue.writerInstruction || draft.stageCue.opportunityWindow)) {
        cur.activeBrief = {
            mode: draft.stageCue.mode || 'nudge',
            targetThreadId: null,
            writerInstruction: draft.stageCue.writerInstruction || '',
            opportunityWindow: draft.stageCue.opportunityWindow || '',
            generatedAtScene: Number(cur.scene.sceneNumber) || 1,
            source: 'manual',
            updatedAt: Date.now(),
        };
    }

    saveStoryState(cur);
    refreshPromptInjection();
    updateWindowStatusLine();
    return draft;
}

/* ================= Floating Window UI & Extensions Control Center ================= */

let activeTab = 'threads'; // 'threads' | 'knowledge' | 'scene' | 'workshop'
let brainstormProposals = [];
let sceneDrafts = [];
let editingConnectionId = null;
let pendingDeleteConnId = null;
let statusListenerBound = false;
let ctxEscapeBound = false;
let noteFlushBound = false;
let activeSheetCleanup = null;
let tooltipListenersBound = false;
let activeTooltipAnchor = null;

const extOpenSections = {
    api: true,
    prompts: false,
    general: false,
    lore: false,
    dossier: false,
    diagnostics: false,
    how: false,
};

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function helpIcon(tipKey) {
    return `<span class="afa-help-icon" tabindex="0" role="button" aria-label="Help" data-afa-tip="${escapeHtml(tipKey)}">?</span>`;
}

function toRoman(num) {
    const n = Math.max(1, Math.floor(Number(num) || 1));
    if (n > 39) return `#${n}`;
    const map = [
        [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
    ];
    let rem = n;
    let out = '';
    for (const [val, sym] of map) {
        while (rem >= val) {
            out += sym;
            rem -= val;
        }
    }
    return out;
}

function renderStars(plantedCount, requiredCount) {
    const req = Math.max(1, Number(requiredCount) || 2);
    const done = Math.max(0, Number(plantedCount) || 0);
    const total = Math.max(req, done);
    const parts = [];
    for (let i = 0; i < total; i++) {
        if (i < done) {
            parts.push('<span>✦</span>');
        } else {
            parts.push('<span class="is-empty">✧</span>');
        }
    }
    const title = escapeHtml(tr('starsTitle', { done, req }));
    return `<span class="afa-stars" title="${title}">${parts.join('')}</span>`;
}

function notify(type, msg, title = null) {
    const tTitle = title || tr('brandTitle');
    if (typeof toastr !== 'undefined' && toastr[type]) {
        toastr[type](msg, tTitle);
    } else {
        console.log(`[${tTitle}] (${type}): ${msg}`);
    }
}

/* ================= Global ? Tooltip Popover Engine ================= */

function ensureTooltipElement() {
    let pop = document.getElementById('afa_tooltip');
    if (!pop && document.body) {
        pop = document.createElement('div');
        pop.id = 'afa_tooltip';
        pop.className = 'afa-tooltip-pop afa-hidden';
        pop.setAttribute('role', 'tooltip');
        document.body.appendChild(pop);
    }
    return pop;
}

function hideTooltip() {
    if (activeTooltipAnchor) {
        activeTooltipAnchor.classList?.remove?.('is-active');
    }
    activeTooltipAnchor = null;
    const pop = document.getElementById('afa_tooltip');
    if (pop) {
        pop.classList.remove('is-visible');
        pop.classList.add('afa-hidden');
    }
}

function showTooltipFor(anchorEl) {
    if (!anchorEl) return;
    const tipKey = anchorEl.getAttribute?.('data-afa-tip') || anchorEl.dataset?.afaTip;
    if (!tipKey) return;
    const tip = getHelpTip(tipKey);
    if (!tip) return;

    const pop = ensureTooltipElement();
    if (!pop) return;

    if (activeTooltipAnchor && activeTooltipAnchor !== anchorEl) {
        activeTooltipAnchor.classList?.remove?.('is-active');
    }
    activeTooltipAnchor = anchorEl;
    anchorEl.classList?.add?.('is-active');

    pop.innerHTML = `
        <span class="afa-tooltip-title">✦ ${escapeHtml(tip.title)}</span>
        <div class="afa-tooltip-body">${escapeHtml(tip.body)}</div>
    `;
    pop.classList.remove('afa-hidden');
    pop.classList.add('is-visible');

    const rect = anchorEl.getBoundingClientRect?.() || { left: 20, top: 20, bottom: 36, width: 16, height: 16 };
    const vw = Math.max(360, globalThis.innerWidth || 1200);
    const vh = Math.max(360, globalThis.innerHeight || 800);
    const popW = Math.min(355, pop.offsetWidth || 320);
    const popH = pop.offsetHeight || 120;

    let left = Math.round(rect.left + (rect.width / 2) - (popW / 2));
    left = Math.max(10, Math.min(vw - popW - 10, left));

    let top = Math.round(rect.bottom + 8);
    if (top + popH > vh - 10 && rect.top - popH - 8 > 8) {
        top = Math.round(rect.top - popH - 8);
    }

    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
}

function mountTooltipSystem() {
    ensureTooltipElement();
    if (tooltipListenersBound || typeof document.addEventListener !== 'function') return;
    tooltipListenersBound = true;

    document.addEventListener('mouseover', (e) => {
        const icon = e.target?.closest?.('[data-afa-tip]');
        if (icon) {
            showTooltipFor(icon);
        } else if (activeTooltipAnchor && !e.target?.closest?.('#afa_tooltip')) {
            hideTooltip();
        }
    });

    document.addEventListener('focusin', (e) => {
        const icon = e.target?.closest?.('[data-afa-tip]');
        if (icon) showTooltipFor(icon);
    });

    document.addEventListener('focusout', (e) => {
        if (e.target?.closest?.('[data-afa-tip]')) hideTooltip();
    });

    document.addEventListener('click', (e) => {
        const icon = e.target?.closest?.('[data-afa-tip]');
        if (icon) {
            e.preventDefault();
            e.stopPropagation();
            if (activeTooltipAnchor === icon) {
                hideTooltip();
            } else {
                showTooltipFor(icon);
            }
            return;
        }
        if (activeTooltipAnchor) {
            hideTooltip();
        }
    }, true);

    document.addEventListener('scroll', () => {
        if (activeTooltipAnchor) hideTooltip();
    }, true);
}

/* ================= SillyTavern Extensions Panel Control Center ================= */

function getFallbackSettingsHtml() {
    return `
<div class="actaves-fiction-advise-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>✦ Actave's Fiction Advise</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div id="afa_ext_settings_body" class="inline-drawer-content actaves-fiction-advise-settings-body">
            ${renderExtensionsControlCenterHtml()}
        </div>
    </div>
</div>`;
}

/** Keeps the chosen book list in the same order SillyTavern shows the books in. */
function toggleLoreBookSelection(current, name, checked, available = []) {
    const picked = new Set(Array.isArray(current) ? current.filter(Boolean) : []);
    if (checked) picked.add(String(name));
    else picked.delete(String(name));
    const order = available.length ? available : [...picked];
    return order.filter((n) => picked.has(n));
}

function getLoreBooksSummaryText(picked = [], total = null, bound = null) {
    const count = Array.isArray(picked) ? picked.length : 0;
    if (!count) return (bound ?? isLoreChatBound()) ? tr('loreBooksPinnedNone') : tr('loreBooksAuto');
    return tr('loreBooksChosen', { count, total: total ?? count });
}

/** What the user currently sees ticked in the picker (used to seed a fresh pin). */
function readCheckedLoreBoxes(root = null) {
    const scope = root || document.getElementById('afa_ext_settings_body');
    if (!scope || typeof scope.querySelectorAll !== 'function') return [];
    return Array.from(scope.querySelectorAll('[data-lore-book]'))
        .filter((box) => box.checked)
        .map((box) => box.dataset.loreBook)
        .filter(Boolean);
}

/** Live refresh of the picker without rebuilding the whole panel (keeps scroll and focus). */
function refreshLoreBooksPicker(scope = null, available = null) {
    const root = scope || document.getElementById('afa_ext_settings_body');
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    const boxes = Array.from(root.querySelectorAll('[data-lore-book]'));
    const picked = boxes.filter((b) => b.checked).map((b) => b.dataset.loreBook).filter(Boolean);
    const total = available && available.length ? available.length : boxes.length;

    const bound = isLoreChatBound();
    const boundBooks = getChatLoreBooks();
    const summary = root.querySelector('[data-lore-books-summary]');
    if (summary) summary.textContent = getLoreBooksSummaryText(picked, total, bound);

    // Ticking the last box off leaves the chat pinned to nothing — the scope line has to say so at once.
    const chatSummary = root.querySelector('[data-lore-chat-summary]');
    if (chatSummary) {
        if (bound) {
            chatSummary.textContent = boundBooks.length
                ? tr('loreChatScopeChat', { count: boundBooks.length })
                : tr('loreChatScopeChatEmpty');
        } else {
            const globals = keepInstalledBooks(getSettings().loreBooks);
            chatSummary.textContent = globals.length ? tr('loreChatScopeInherit') : tr('loreChatScopeAuto');
        }
    }
    const scopeNote = root.querySelector('[data-lore-scope-note]');
    if (scopeNote) scopeNote.textContent = bound ? tr('loreScopeEditingChat') : tr('loreScopeEditingGlobal');
    const pinBtn = root.querySelector('[data-lore-chat="pin"]');
    if (pinBtn) pinBtn.disabled = bound;
    const unpinBtn = root.querySelector('[data-lore-chat="unpin"]');
    if (unpinBtn) unpinBtn.disabled = !bound;

    const allBtn = root.querySelector('[data-lore-books="all"]');
    const clearBtn = root.querySelector('[data-lore-books="none"]');
    if (allBtn) allBtn.disabled = boxes.length === 0 || picked.length === boxes.length;
    if (clearBtn) clearBtn.disabled = picked.length === 0;
    return picked;
}

/* ================= Lorebook trace (settings panel) ================= */

/**
 * One short line for the section summary: how much the last scan picked up, when, and by whom.
 * Kept separate so a manual scan can rewrite it without rebuilding the whole panel.
 */
function loreTraceSummaryText() {
    const lore = getLoreStats();
    if (!lore.at) return tr('ctxLoreNever');
    const count = Array.isArray(lore.selected) ? lore.selected.length : 0;
    const reason = tr(lore.reason === 'manual' ? 'ctxLoreManual' : 'ctxLoreWorker');
    const time = new Date(lore.at).toLocaleTimeString();
    return tr('loreTraceSummary', { count, time, reason });
}

/**
 * Which entries this chat's background workers would read — plain rows, no cards.
 * This is the extensions's own digest, NOT SillyTavern's World Info scan for the prose model,
 * and the copy below never pretends otherwise.
 */
function buildLoreTraceHtml(limit = 14) {
    const settings = getSettings();
    const lore = getLoreStats();
    const selected = Array.isArray(lore.selected) ? lore.selected : [];
    const candidates = Array.isArray(lore.candidates) ? lore.candidates : [];
    const excluded = Array.isArray(lore.excluded) ? lore.excluded : [];
    const selectedIds = new Set(selected.map((e) => `${e.book}::${e.uid}`));
    const omitted = candidates.filter((e) => !selectedIds.has(`${e.book}::${e.uid}`));

    const line = (label, value) => `<div class="afa-lore-trace-line"><span>${escapeHtml(label)}</span><b>${escapeHtml(String(value))}</b></div>`;
    const clip = (text, max) => {
        const s = String(text || '');
        return s.length > max ? `${s.slice(0, max - 1)}…` : s;
    };

    const rows = selected.slice(0, limit).map((e) => `
        <div class="afa-lore-trace-row">
            <div class="afa-lore-trace-title">✓ ${escapeHtml(e.book)} › ${escapeHtml(e.title)}</div>
            <div class="afa-lore-trace-meta">${escapeHtml(e.kind)} · #${escapeHtml(String(e.uid))} · ${escapeHtml(tr(e.active ? 'ctxLoreActivated' : 'ctxLoreRanked'))}${e.truncated ? ` · ${escapeHtml(tr('ctxLoreTruncated'))}` : ''}</div>
            <div class="afa-lore-trace-preview">${escapeHtml(clip(e.snippet, 180))}</div>
        </div>`).join('');
    const moreRows = selected.length > limit
        ? `<div class="afa-lore-trace-meta">${escapeHtml(tr('loreTraceMore', { count: selected.length - limit }))}</div>`
        : '';

    const omittedHtml = omitted.length ? `<details class="afa-lore-trace-omitted"><summary>${escapeHtml(tr('ctxLoreOmitted', { count: omitted.length }))}</summary>
        ${omitted.slice(0, 40).map((e) => `<div class="afa-lore-trace-meta">${escapeHtml(e.book)} › ${escapeHtml(e.title)} · ${escapeHtml(e.matchedKeys?.length ? tr('ctxLoreKeysHit', { keys: e.matchedKeys.join(', ') }) : tr('ctxLoreNoKeyHit'))}</div>`).join('')}
    </details>` : '';
    const excludedHtml = excluded.length ? `<details class="afa-lore-trace-omitted"><summary>${escapeHtml(tr('ctxLoreExcluded', { count: excluded.length }))}</summary>
        ${excluded.slice(0, 40).map((e) => `<div class="afa-lore-trace-meta">${escapeHtml(e.book)} › ${escapeHtml(e.title)} · ${escapeHtml(e.keys.join(', ') || tr('ctxLoreNoKeys'))}</div>`).join('')}
        ${excluded.length > 40 ? `<div class="afa-lore-trace-meta">+${excluded.length - 40}</div>` : ''}
    </details>` : '';

    return `
        ${line(tr('ctxLoreSourceLabel'), lore.source ? tr(`loreSource_${lore.source}`) : '—')}
        ${line(tr('ctxLoreBooksLabel'), (lore.availableBooks || []).join(', ') || tr('ctxLoreNoBooks'))}
        ${line(tr('ctxLoreModeLabel'), String(lore.mode || settings.loreMode || 'relevance'))}
        ${line(tr('ctxLoreTotalsLabel'), tr('ctxLoreTotals', { read: lore.scanned || 0, candidates: candidates.length, used: selected.length, tokens: lore.tokens || 0, budget: lore.budget ?? settings.loreMaxTokens }))}
        ${rows || `<div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(lore.at ? tr('ctxLoreNoEntries') : tr('ctxLoreNeverExplain'))}</div>`}
        ${moreRows}
        ${omittedHtml}
        ${excludedHtml}
        <div class="afa-row-between" style="gap:8px;align-items:center">
            <button type="button" class="afa-ghost-btn" data-ext-action="scan-lore">↻ ${escapeHtml(tr('ctxLoreScan'))}</button>
            <span class="afa-sub-line" style="font-size:11px;opacity:0.66">${escapeHtml(tr('ctxLoreDifferent'))}</span>
        </div>
    `;
}

/** Repaints the trace only — no scroll jump, no lost focus while the panel stays open. */
function rerenderLoreTrace() {
    const body = document.getElementById('afa_ext_settings_body');
    if (!body || typeof body.querySelector !== 'function') return;
    const host = body.querySelector('[data-lore-trace-body]');
    if (host) host.innerHTML = buildLoreTraceHtml();
    const summary = body.querySelector('[data-lore-trace-sum]');
    if (summary) summary.textContent = loreTraceSummaryText();
}

function renderConnectionEditorCard(conn) {
    const srcObj = SUPPORTED_SAVED_SOURCES.find((s) => s.value === (conn.source || 'custom')) || SUPPORTED_SAVED_SOURCES[0];
    return `
        <div class="afa-psyche-card is-brief" style="margin-top:6px">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(conn.id ? tr('connEditTitle') : tr('connNewTitle'))} ── .✦</span>
            </div>
            <input type="hidden" id="afa_ce_id" value="${escapeHtml(conn.id || '')}" />
            <div class="afa-ext-grid">
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldConnName'))}</span>
                    <input type="text" id="afa_ce_name" class="afa-input" value="${escapeHtml(conn.name || '')}" placeholder="Fast Flash / OpenRouter" />
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldProvider'))}</span>
                    <select id="afa_ce_source" class="afa-select">
                        ${SUPPORTED_SAVED_SOURCES.map((s) => `<option value="${s.value}" ${conn.source === s.value ? 'selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div id="afa_ce_url_wrap" class="afa-field" style="${srcObj.needsUrl ? '' : 'display:none'}">
                <span class="afa-field-label">${escapeHtml(tr('fieldBaseUrl'))}</span>
                <input type="text" id="afa_ce_url" class="afa-input" value="${escapeHtml(conn.apiUrl || '')}" placeholder="https://openrouter.ai/api/v1" />
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldApiKey'))} ${conn.secretId ? escapeHtml(tr('fieldApiKeySavedHint')) : ''}</span>
                <input type="password" id="afa_ce_key" class="afa-input" autocomplete="off" placeholder="sk-..." />
            </div>
            <div class="afa-field">
                <div class="afa-row-between">
                    <span class="afa-field-label">${escapeHtml(tr('fieldModelId'))}</span>
                    <button type="button" class="afa-text-action is-accent" data-ext-action="conn-fetch-models">${escapeHtml(tr('btnFetchModels'))}</button>
                </div>
                <input type="text" id="afa_ce_model" class="afa-input" list="afa_ce_models_datalist" value="${escapeHtml(conn.model || '')}" placeholder="google/gemini-2.5-flash" />
                <datalist id="afa_ce_models_datalist"></datalist>
            </div>
            <div class="afa-row-between" style="justify-content:flex-end;margin-top:4px">
                <button type="button" class="afa-ghost-btn" data-ext-action="conn-cancel">${escapeHtml(tr('btnCancel'))}</button>
                <button type="button" class="afa-ctrl-pill is-fog-on" data-ext-action="conn-save">✦ ${escapeHtml(tr('btnSaveConn'))}</button>
            </div>
        </div>
    `;
}

/* ---- Dossier notes with a scope selector ----------------------------------- */

const NOTE_SCOPES = Object.freeze(['chat', 'character', 'shared']);

/** Which scope the editor for one note is currently showing (kept across panel repaints). */
const noteScopeSelection = { charNote: 'shared', userNote: 'shared' };

function isNoteScopeAvailable(scope) {
    if (scope === 'chat') return Boolean(String(SillyTavern.getContext()?.chatId || ''));
    // A character can hold a note when one is open now and its card file is known
    if (scope === 'character') return Boolean(getActiveCharacter()?.avatar);
    return true;
}

/** The raw text stored in ONE scope — unlike resolveDossierNote this never falls through. */
function readDossierNoteFromScope(kind, scope) {
    if (scope === 'chat') return cleanNoteText(readChatNoteBinding()?.[kind]);
    if (scope === 'character') return cleanNoteText(getCharNoteBinding(false)?.[kind]);
    return cleanNoteText(getSettings()?.[kind]);
}

function describeNoteSource(source) {
    return tr(source === 'chat' ? 'noteSourceChat' : source === 'character' ? 'noteSourceCharacter' : source === 'shared' ? 'noteSourceShared' : 'noteSourceNone');
}

/**
 * One note field (about {{char}} or about {{user}}) with a scope selector above it.
 * The selector decides WHERE the text is stored: in this chat, on this character, or shared.
 */
function renderDossierNoteHtml(kind, labelKey, placeholderKey, hintKey, settings, identity) {
    const scope = NOTE_SCOPES.includes(noteScopeSelection[kind]) ? noteScopeSelection[kind] : 'shared';
    const userName = SillyTavern.getContext()?.name1 || 'User';
    const charName = identity?.charName || 'Character';
    const effective = resolveDossierNote(kind, settings, { userName, charName });
    const storedText = readDossierNoteFromScope(kind, scope);
    const charLabel = kind === 'charNote' ? charName : userName;
    const scopeButtons = NOTE_SCOPES.map((s) => {
        const available = isNoteScopeAvailable(s);
        const label = s === 'chat'
            ? tr('noteScopeChat', { chat: identity?.chatId || '' })
            : s === 'character'
                ? tr('noteScopeCharacter', { char: charLabel })
                : tr('noteScopeShared');
        const title = available ? tr(`noteScopeHint_${s}`) : tr(s === 'chat' ? 'noteScopeNeedsChat' : 'noteScopeNeedsCharacter');
        return `<button type="button" class="afa-note-scope-btn ${scope === s ? 'is-active' : ''}" data-note-scope="${s}" data-note-kind="${kind}" ${available ? '' : 'disabled'} title="${escapeHtml(title)}">${escapeHtml(label)}</button>`;
    }).join('');

    return `
            <div class="afa-field" data-note-field="${kind}">
            <span class="afa-field-label">${escapeHtml(tr(labelKey))} ${helpIcon('note_scopes')}</span>
            <div class="afa-note-scope-row">${scopeButtons}</div>
            <textarea class="afa-textarea" rows="3" data-note-area="${kind}" spellcheck="false" placeholder="${escapeHtml(tr(placeholderKey))}">${escapeHtml(storedText)}</textarea>
            <div class="afa-sub-line" style="font-size:11.4px;opacity:0.7" data-note-active>
                ${escapeHtml(tr('noteActiveLine', { source: describeNoteSource(effective.source) }))}
            </div>
            <div class="afa-sub-line" style="font-size:11.4px;opacity:0.7">${escapeHtml(tr(hintKey))}</div>
        </div>`;
}

/* ---- Diagnostics & Action Log (Extensions panel) --------------------------- */

/** The last entries as plain rows — newest first, errors and warnings highlighted. */
function buildActionLogViewHtml(limit = 40) {
    const entries = getActionLog().slice(-limit).reverse();
    if (!entries.length) return `<div class="afa-sub-line">${escapeHtml(tr('logEmpty'))}</div>`;
    return entries
        .map((e) => {
            const data = e.data && Object.keys(e.data).length ? JSON.stringify(e.data) : '';
            const cls = e.level === 'error' ? 'is-error' : (e.level === 'warn' ? 'is-warn' : '');
            return `<div class="afa-log-row ${cls}"><span class="afa-log-time">${escapeHtml(String(e.t).slice(11, 19))}</span><span class="afa-log-type">${escapeHtml(e.type)}</span><span class="afa-log-data">${escapeHtml(data)}</span></div>`;
        })
        .join('');
}

/** Rewrites only the "which note is in force" line under a note editor — no panel rebuild, so focus stays. */
function paintNoteActiveLine(fieldEl, kind) {
    if (!fieldEl || typeof fieldEl.querySelector !== 'function') return;
    const line = fieldEl.querySelector('[data-note-active]');
    if (!line) return;
    const context = SillyTavern.getContext();
    const effective = resolveDossierNote(kind, getSettings(), {
        userName: context?.name1 || 'User',
        charName: context?.name2 || 'Character',
    });
    line.textContent = tr('noteActiveLine', { source: describeNoteSource(effective.source) });
}

/** Replaces one note editor in place after its scope changed (keeps the rest of the panel untouched). */
function repaintNoteField(kind) {
    const body = document.getElementById('afa_ext_settings_body');
    if (!body || typeof body.querySelector !== 'function') return;
    const current = body.querySelector(`[data-note-field="${kind}"]`);
    if (!current) return;
    const holder = document.createElement('div');
    holder.innerHTML = renderDossierNoteHtml(
        kind,
        kind === 'charNote' ? 'fieldCharNote' : 'fieldUserNote',
        kind === 'charNote' ? 'phCharNote' : 'phUserNote',
        kind === 'charNote' ? 'charNoteHint' : 'userNoteHint',
        getSettings(),
        getChatIdentity(),
    );
    const next = holder.firstElementChild;
    if (next) {
        current.replaceWith(next);
        const area = next.querySelector?.('[data-note-area]');
        if (area) {
            area.focus();
            mountFieldTokenCounters(next);
        }
    }
}

function renderExtensionsControlCenterHtml() {
    const identity = getChatIdentity();
    const loreBookNames = getLoreBookNames();
    const loreStats = getLoreStats();
    const dossierStats = getDossierStats({
        settings: getSettings(),
        userName: SillyTavern.getContext()?.name1 || 'User',
        charName: SillyTavern.getContext()?.name2 || 'Character',
    });
    const loreBinding = readChatLoreBinding();
    const chatLoreBooks = loreBinding.books;
    const loreChatBound = loreBinding.bound;
    const loreHasChat = Boolean(String(SillyTavern.getContext()?.chatId || ''));
    const globalLoreBooks = keepInstalledBooks(getSettings().loreBooks);
    const scopeBooks = keepInstalledBooks(loreChatBound ? chatLoreBooks : globalLoreBooks);
    const loreSelected = scopeBooks;
    const loreSelectedCount = loreSelected.length;
    const loreSelectedSummary = loreSelectedCount
        ? tr('loreBooksChosen', { count: loreSelectedCount, total: loreBookNames.length })
        : (loreChatBound ? tr('loreBooksPinnedNone') : tr('loreBooksAuto'));
    const loreChatScopeText = loreChatBound
        ? (chatLoreBooks.length ? tr('loreChatScopeChat', { count: chatLoreBooks.length }) : tr('loreChatScopeChatEmpty'))
        : (globalLoreBooks.length ? tr('loreChatScopeInherit') : tr('loreChatScopeAuto'));
    // Say out loud which list the checkboxes below are editing: the pin of this chat or the shared global picks.
    const loreScopeEditText = loreChatBound ? tr('loreScopeEditingChat') : tr('loreScopeEditingGlobal');
    const loreKinds = loreStats.kinds || { constant: 0, key: 0, vector: 0 };
    const loreStatusText = !getSettings().loreEnabled
        ? tr('loreStatusOff')
        : (loreStats.books?.length
            ? tr('loreStatusLine', {
                books: loreStats.books.join(', '),
                entries: loreStats.entries,
                tokens: loreStats.tokens,
                const: loreKinds.constant,
                key: loreKinds.key,
                vec: loreKinds.vector,
            })
            : tr('loreStatusNone'));

    const settings = getSettings();
    const outletNameVal = settings.outletName || DEFAULT_OUTLET_NAME;
    const profileLookup = getAvailableConnectionProfiles();
    const profiles = Array.isArray(profileLookup.profiles) ? profileLookup.profiles : [];
    const savedList = settings.savedConnections || [];

    const roleMeta = [
        { key: 'pulse', title: tr('workerPulseTitle'), desc: tr('workerPulseDesc'), hasToggle: true, ctxKey: 'contextMessagesForPulse' },
        { key: 'director', title: tr('workerDirectorTitle'), desc: tr('workerDirectorDesc'), hasToggle: true, ctxKey: 'contextMessagesForDirector' },
        { key: 'workshop', title: tr('workerWorkshopTitle'), desc: tr('workerWorkshopDesc'), hasToggle: false, ctxKey: null },
    ];

    const promptCardsMeta = [
        { key: 'pulse', title: tr('promptPulseTitle'), desc: tr('promptPulseDesc'), tokens: tr('promptPulseTokens') },
        { key: 'director', title: tr('promptDirectorTitle'), desc: tr('promptDirectorDesc'), tokens: tr('promptDirectorTokens') },
        { key: 'decompose', title: tr('promptDecomposeTitle'), desc: tr('promptDecomposeDesc'), tokens: tr('promptDecomposeTokens') },
        { key: 'brainstorm', title: tr('promptBrainstormTitle'), desc: tr('promptBrainstormDesc'), tokens: tr('promptBrainstormTokens') },
        { key: 'sceneDraft', title: tr('promptSceneDraftTitle'), desc: tr('promptSceneDraftDesc'), tokens: tr('promptSceneDraftTokens') },
    ];

    const editingConn = editingConnectionId
        ? (savedList.find((c) => c.id === editingConnectionId) || { id: '', name: '', source: 'custom', apiUrl: '', model: '', secretId: '' })
        : null;

    return `
        <div class="afa-settings-card">
            <div class="afa-row-between">
                <label class="afa-check-row" for="al_enabled">
                    <input id="al_enabled" type="checkbox" ${settings.enabled ? 'checked' : ''} />
                    <span id="al_ext_enable_lbl">${escapeHtml(tr('extEnableCheckbox'))}</span>
                </label>
                <select id="al_ui_lang" class="afa-select" style="width:auto;padding:4px 8px">
                    <option value="en" ${getUiLang() === 'en' ? 'selected' : ''}>EN · English</option>
                    <option value="ru" ${getUiLang() === 'ru' ? 'selected' : ''}>RU · Русский</option>
                </select>
            </div>
            <div class="afa-btn-cluster">
                <button id="al_open_drawer_btn" class="afa-ghost-btn" type="button">${escapeHtml(tr('extOpenWinBtn'))}</button>
                <button id="al_reset_pos_btn" class="afa-ghost-btn" type="button">${escapeHtml(tr('extResetPosBtn'))}</button>
            </div>
            <div id="al_ext_note" class="afa-settings-note">
                ${escapeHtml(tr('extPanelNote', { outlet: outletNameVal }))}
            </div>
        </div>

        <!-- 1. API Connections & Task Routing (Open by Default) -->
        <details id="afa_ext_sec_api" class="afa-ext-section" data-ext-sec="api" ${extOpenSections.api ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecApi'))} ${helpIcon('api_routing')}</span>
            </summary>
            <div class="afa-ext-body">
                ${roleMeta.map((rm) => {
                    const w = settings.workers?.[rm.key] || {};
                    const mode = w.connectionMode || 'active';
                    return `
                        <div class="afa-psyche-card">
                            <div class="afa-entry-top">
                                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(rm.title)} ── .✦</span>
                                ${rm.hasToggle ? `<label class="afa-check-row" style="font-size:12px"><input type="checkbox" data-worker-enabled="${rm.key}" ${w.enabled !== false ? 'checked' : ''} /><span>${escapeHtml(tr('chkWorkerEnabled'))}</span></label>` : ''}
                            </div>
                            <div class="afa-sub-line">${escapeHtml(rm.desc)}</div>

                            <div class="afa-field">
                                <span class="afa-field-label">${escapeHtml(tr('fieldConnSource'))}</span>
                                <select class="afa-select" data-worker-mode="${rm.key}">
                                    <option value="active" ${mode === 'active' ? 'selected' : ''}>${escapeHtml(tr('connModeActive'))}</option>
                                    <option value="profile" ${mode === 'profile' ? 'selected' : ''}>${escapeHtml(tr('connModeProfile'))}</option>
                                    <option value="saved" ${mode === 'saved' ? 'selected' : ''}>${escapeHtml(tr('connModeSaved'))}</option>
                                </select>
                            </div>

                            ${mode === 'profile' ? `
                                <div class="afa-field">
                                    <span class="afa-field-label">${escapeHtml(tr('fieldStProfile'))}</span>
                                    <select class="afa-select" data-worker-profile="${rm.key}">
                                        <option value="">${escapeHtml(tr('phSelectProfile'))}</option>
                                        ${profiles.map((p) => `<option value="${escapeHtml(p.id)}" ${w.profileId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}${p.model ? ` (${escapeHtml(p.model)})` : ''}</option>`).join('')}
                                    </select>
                                </div>
                            ` : ''}

                            ${mode === 'saved' ? `
                                <div class="afa-field">
                                    <span class="afa-field-label">${escapeHtml(tr('fieldSavedConn'))}</span>
                                    <select class="afa-select" data-worker-saved="${rm.key}">
                                        <option value="">${escapeHtml(tr('phSelectSaved'))}</option>
                                        ${savedList.map((c) => `<option value="${escapeHtml(c.id)}" ${w.savedConnectionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)} · ${escapeHtml(c.model || c.source)}</option>`).join('')}
                                    </select>
                                </div>
                            ` : ''}

                            <div class="afa-ext-grid">
                                <div class="afa-field">
                                    <span class="afa-field-label">Temperature</span>
                                    <input type="number" step="0.05" min="0" max="2" class="afa-input" data-worker-temp="${rm.key}" value="${w.temperature ?? 0.4}" />
                                </div>
                                <div class="afa-field">
                                    <span class="afa-field-label">Max Tokens</span>
                                    <input type="number" step="100" min="256" max="8192" class="afa-input" data-worker-tokens="${rm.key}" value="${w.maxTokens ?? 1800}" />
                                </div>
                                ${rm.ctxKey ? `
                                    <div class="afa-field">
                                        <span class="afa-field-label">${escapeHtml(tr('fieldContextMsgs'))}</span>
                                        <input type="number" min="2" max="30" class="afa-input" data-pref-num="${rm.ctxKey}" value="${settings[rm.ctxKey] ?? 6}" />
                                    </div>
                                ` : ''}
                                <div class="afa-field">
                                    <span class="afa-field-label">${escapeHtml(tr('fieldStreaming'))}</span>
                                    <select class="afa-select" data-worker-stream="${rm.key}">
                                        <option value="global" ${w.streaming === null || w.streaming === undefined ? 'selected' : ''}>${escapeHtml(tr('streamFollowGlobal'))}</option>
                                        <option value="on" ${w.streaming === true ? 'selected' : ''}>${escapeHtml(tr('streamOn'))}</option>
                                        <option value="off" ${w.streaming === false ? 'selected' : ''}>${escapeHtml(tr('streamOff'))}</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}

                <div class="afa-section-bar" style="margin-top:4px">
                    <span class="afa-section-title">${escapeHtml(tr('sectionSavedApis'))} ${helpIcon('saved_apis')}</span>
                    <button type="button" class="afa-text-action is-accent" data-ext-action="conn-new">${escapeHtml(tr('btnNewConn'))}</button>
                </div>

                ${savedList.length === 0 && !editingConn
                    ? `<div class="afa-empty-state">${escapeHtml(tr('emptySavedApis'))}</div>`
                    : savedList.map((c) => `
                        <div class="afa-psyche-card">
                            <div class="afa-entry-top">
                                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(c.name)} ── .✦</span>
                                <span class="afa-entry-meta">${escapeHtml(c.keyRemembered ? tr('keyRememberedBadge') : c.secretId ? tr('keySavedBadge') : tr('noKeyBadge'))}</span>
                            </div>
                            <div class="afa-sub-line">${escapeHtml(c.source)} · ${escapeHtml(c.model || tr('modelUnset'))}${c.apiUrl ? ` · ${escapeHtml(c.apiUrl)}` : ''}</div>
                            <div class="afa-card-actions">
                                <button type="button" class="afa-text-action is-accent" data-ext-action="conn-test" data-id="${escapeHtml(c.id)}">${escapeHtml(tr('btnTestConn'))}</button>
                                <button type="button" class="afa-text-action" data-ext-action="conn-edit" data-id="${escapeHtml(c.id)}">${escapeHtml(tr('actEdit'))}</button>
                                <button type="button" class="afa-text-action is-danger" data-ext-action="conn-delete" data-id="${escapeHtml(c.id)}" style="margin-left:auto">
                                    ${escapeHtml(pendingDeleteConnId === c.id ? tr('btnConfirmDeleteInline') : tr('actDelete'))}
                                </button>
                            </div>
                        </div>
                    `).join('')}

                ${editingConn ? renderConnectionEditorCard(editingConn) : ''}
            </div>
        </details>

        <!-- 2. Editable Worker System Prompts -->
        <details id="afa_ext_sec_prompts" class="afa-ext-section" data-ext-sec="prompts" ${extOpenSections.prompts ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecPrompts'))} ${helpIcon('worker_prompts')}</span>
            </summary>
            <div class="afa-ext-body">
                <div class="afa-settings-note">${escapeHtml(tr('promptEditorIntro'))}</div>
                ${promptCardsMeta.map((pm) => {
                    const isCustom = isWorkerPromptCustomized(pm.key, settings);
                    const val = getEffectiveWorkerPromptTemplate(pm.key, settings);
                    const schemaPreview = WORKER_JSON_SCHEMA_PREVIEWS[pm.key] || '';
                    return `
                        <div class="afa-prompt-card" data-prompt-card="${pm.key}">
                            <div class="afa-prompt-header">
                                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(pm.title)}</span>
                                <div class="afa-btn-cluster">
                                    <span class="afa-prompt-badge ${isCustom ? 'is-custom' : ''}" data-prompt-badge="${pm.key}">
                                        ${escapeHtml(isCustom ? tr('promptBadgeCustom') : tr('promptBadgeDefault'))}
                                    </span>
                                    <button type="button" class="afa-text-action" data-ext-action="reset-prompt" data-role="${pm.key}">
                                        ${escapeHtml(tr('btnResetPrompt'))}
                                    </button>
                                </div>
                            </div>
                            <div class="afa-sub-line">${escapeHtml(pm.desc)}</div>
                            <textarea class="afa-prompt-textarea" rows="8" data-prompt-role="${pm.key}" spellcheck="false">${escapeHtml(val)}</textarea>
                            <div class="afa-token-hint">${escapeHtml(pm.tokens)}</div>
                            <details class="afa-details">
                                <summary>${escapeHtml(tr('viewJsonSchemaSummary'))}</summary>
                                <pre class="afa-code-block" style="margin-top:6px;max-height:180px">${escapeHtml(schemaPreview)}</pre>
                            </details>
                        </div>
                    `;
                }).join('')}
            </div>
        </details>

        <!-- 3. General & Prompt Injection Preferences -->
        <details id="afa_ext_sec_general" class="afa-ext-section" data-ext-sec="general" ${extOpenSections.general ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecGeneral'))}</span>
            </summary>
            <div class="afa-ext-body">
                <div class="afa-psyche-card">
                    <div class="afa-section-bar" style="margin-top:0">
                        <span class="afa-section-title">${escapeHtml(tr('sectionGenerationControl'))} ${helpIcon('generation_mode')}</span>
                    </div>
                    <div class="afa-ext-grid">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldGenerationMode'))}</span>
                            <select class="afa-select" data-pref-select="generationMode">
                                <option value="auto" ${getGenerationMode() === 'auto' ? 'selected' : ''}>${escapeHtml(tr('mode_autoLong'))}</option>
                                <option value="manual" ${getGenerationMode() === 'manual' ? 'selected' : ''}>${escapeHtml(tr('mode_manualLong'))}</option>
                                <option value="off" ${getGenerationMode() === 'off' ? 'selected' : ''}>${escapeHtml(tr('mode_offLong'))}</option>
                            </select>
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldStreaming'))} ${helpIcon('streaming')}</span>
                            <select class="afa-select" data-pref-select="streamingBool">
                                <option value="false" ${!settings.streaming ? 'selected' : ''}>${escapeHtml(tr('streamOptOff'))}</option>
                                <option value="true" ${settings.streaming ? 'selected' : ''}>${escapeHtml(tr('streamOptOn'))}</option>
                            </select>
                        </div>
                    </div>
                    <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('generationModeHint'))}</div>
                    <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('streamingHint'))}</div>

                    <div class="afa-section-bar" style="margin-top:8px">
                        <span class="afa-section-title">${escapeHtml(tr('sectionAutoCadence'))}</span>
                    </div>
                    <div class="afa-ext-grid">
                        <label class="afa-check-row"><input type="checkbox" data-pref-check="autoPulse" ${settings.autoPulse ? 'checked' : ''} /><span>${escapeHtml(tr('chkAutoPulse'))} ${helpIcon('auto_pulse')}</span></label>
                        <label class="afa-check-row"><input type="checkbox" data-pref-check="autoDirector" ${settings.autoDirector ? 'checked' : ''} /><span>${escapeHtml(tr('chkAutoDirector'))} ${helpIcon('auto_director')}</span></label>
                        <label class="afa-check-row"><input type="checkbox" data-pref-check="autoGenerateHooks" ${settings.autoGenerateHooks ? 'checked' : ''} /><span>${escapeHtml(tr('chkAutoHooks'))} ${helpIcon('auto_hooks')}</span></label>
                        <label class="afa-check-row"><input type="checkbox" data-pref-check="compactInjection" ${settings.compactInjection !== false ? 'checked' : ''} /><span>${escapeHtml(tr('chkCompactMode'))} ${helpIcon('token_budget')}</span></label>
                    </div>
                    <div class="afa-ext-grid" style="margin-top:6px">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldOutletCap'))}</span>
                            <input type="number" min="0" max="4000" step="50" class="afa-input" data-pref-num="maxOutletTokens" value="${settings.maxOutletTokens ?? 650}" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldMaxKnows'))}</span>
                            <input type="number" min="1" max="20" class="afa-input" data-pref-num="maxKnowsPerChar" value="${settings.maxKnowsPerChar ?? 6}" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldPulseEvery'))}</span>
                            <select class="afa-select" data-pref-num="autoPulseInterval">
                                <option value="1" ${(Number(settings.autoPulseInterval) || 1) === 1 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery1'))}</option>
                                <option value="2" ${Number(settings.autoPulseInterval) === 2 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery2'))}</option>
                                <option value="3" ${Number(settings.autoPulseInterval) === 3 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery3'))}</option>
                                <option value="5" ${Number(settings.autoPulseInterval) === 5 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery5'))}</option>
                            </select>
                        </div>
                    </div>
                    <div class="afa-ext-grid" style="margin-top:6px">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldStateLang'))} ${helpIcon('state_lang')}</span>
                            <select class="afa-select" data-pref-select="stateLanguage">
                                <option value="en" ${settings.stateLanguage === 'en' ? 'selected' : ''}>${escapeHtml(tr('langOptEn'))}</option>
                                <option value="ru" ${settings.stateLanguage === 'ru' ? 'selected' : ''}>${escapeHtml(tr('langOptRu'))}</option>
                                <option value="match" ${settings.stateLanguage === 'match' ? 'selected' : ''}>${escapeHtml(tr('langOptMatch'))}</option>
                            </select>
                            <div class="afa-sub-line" style="font-size:11.4px;opacity:0.72">${escapeHtml(getEffectiveLanguageLine(settings))}</div>
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldInjectionMode'))} ${helpIcon('injection_mode')}</span>
                            <select class="afa-select" data-pref-select="injectionMode">
                                <option value="auto" ${settings.injectionMode === 'auto' ? 'selected' : ''}>${escapeHtml(tr('injOptAuto'))}</option>
                                <option value="extension_prompt" ${settings.injectionMode === 'extension_prompt' ? 'selected' : ''}>${escapeHtml(tr('injOptDepth'))}</option>
                                <option value="macro_only" ${settings.injectionMode === 'macro_only' ? 'selected' : ''}>${escapeHtml(tr('injOptMacro'))}</option>
                            </select>
                        </div>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCustomInjection'))} ${helpIcon('custom_injection')}</span>
                        <textarea class="afa-textarea" rows="3" data-pref-area="customInjection" placeholder="${escapeHtml(tr('phCustomInjection'))}" spellcheck="false">${escapeHtml(String(settings.customInjection || ''))}</textarea>
                        <div class="afa-sub-line" style="font-size:11.5px;opacity:0.72">${escapeHtml(tr('customInjectionHint'))}</div>
                    </div>
                    <div class="afa-ext-grid">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldOutletName'))} ${helpIcon('outlet_name')}</span>
                            <input type="text" class="afa-input" data-pref-text="outletName" value="${escapeHtml(outletNameVal)}" placeholder="ActaveAdvise" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldDefaultSetups'))}</span>
                            <input type="number" min="1" max="8" class="afa-input" data-pref-num="defaultRequiredSeeds" value="${settings.defaultRequiredSeeds ?? 2}" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldInChatDepth'))}</span>
                            <input type="number" min="0" max="50" class="afa-input" data-pref-num="injectionDepth" value="${settings.injectionDepth ?? 2}" />
                        </div>
                    </div>
                    <label class="afa-check-row" style="margin-top:2px"><input type="checkbox" data-pref-check="includeHiddenMessages" ${settings.includeHiddenMessages !== false ? 'checked' : ''} /><span>${escapeHtml(tr('chkIncludeHidden'))} ${helpIcon('hidden_messages')}</span></label>
                    <div class="afa-sub-line" style="font-size:11.5px;opacity:0.72">${escapeHtml(tr('includeHiddenHint'))}</div>
                    <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">
                        ${escapeHtml(tr('outletHelp', { outlet: outletNameVal }))}
                    </div>
                    <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">
                        🛡 ${escapeHtml(tr('isolationNote'))} ${helpIcon('chat_isolation')}
                    </div>
                </div>
            </div>
        </details>

        <!-- 3b. Lorebooks / World Info -->
        <details id="afa_ext_sec_lore" class="afa-ext-section" data-ext-sec="lore" ${extOpenSections.lore ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecLore'))}</span>
            </summary>
            <div class="afa-ext-body">
                <label class="afa-check-row"><input type="checkbox" data-pref-check="loreEnabled" ${settings.loreEnabled ? 'checked' : ''} /><span>${escapeHtml(tr('chkLoreEnabled'))} ${helpIcon('lore')}</span></label>
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldLoreBooks'))} ${helpIcon('lore_books')}</span>
                    <div class="afa-lore-booklist" data-lore-booklist>
                        ${loreBookNames.length === 0
                            ? `<div class="afa-sub-line" style="font-size:11.8px;opacity:0.72;padding:4px 2px">${escapeHtml(tr('loreNoBooks'))}</div>`
                            : loreBookNames.map((n) => `<label class="afa-lore-book" title="${escapeHtml(n)}"><input type="checkbox" data-lore-book="${escapeHtml(n)}" ${loreSelected.includes(n) ? 'checked' : ''} /><span>${escapeHtml(n)}</span></label>`).join('')}
                    </div>
                    <div class="afa-row-between" style="margin-top:7px;gap:8px">
                        <div class="afa-btn-cluster">
                            <button type="button" class="afa-text-action" data-lore-books="all" ${loreBookNames.length === 0 || loreSelectedCount === loreBookNames.length ? 'disabled' : ''}>${escapeHtml(tr('btnLoreBooksAll'))}</button>
                            <button type="button" class="afa-text-action" data-lore-books="none" ${loreSelectedCount === 0 ? 'disabled' : ''}>${escapeHtml(tr('btnLoreBooksClear'))}</button>
                        </div>
                        <span class="afa-sub-line" style="font-size:11.4px;opacity:0.76" data-lore-books-summary>${escapeHtml(loreSelectedSummary)}</span>
                    </div>
                    <div class="afa-row-between" style="margin-top:7px;gap:8px">
                        <div class="afa-btn-cluster">
                            <button type="button" class="afa-text-action is-accent" data-lore-chat="pin" ${loreChatBound || !loreHasChat ? 'disabled' : ''} title="${escapeHtml(loreHasChat ? tr('btnLoreChatPinHint') : tr('lorePinNeedsChat'))}">📌 ${escapeHtml(tr('btnLoreChatPin'))}</button>
                            <button type="button" class="afa-text-action" data-lore-chat="unpin" ${loreChatBound ? '' : 'disabled'}>${escapeHtml(tr('btnLoreChatUnpin'))}</button>
                        </div>
                        <span class="afa-sub-line" style="font-size:11.4px;opacity:0.76" data-lore-chat-summary>${escapeHtml(loreChatScopeText)}</span>
                    </div>
                    <div class="afa-sub-line" style="font-size:11.4px;opacity:0.72" data-lore-scope-note>${escapeHtml(loreScopeEditText)}</div>
                    <div class="afa-sub-line" style="font-size:11.5px;opacity:0.72">${escapeHtml(tr('loreBooksHint'))}</div>
                </div>
                <div class="afa-ext-grid">
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldLoreMode'))} ${helpIcon('lore_modes')}</span>
                        <select class="afa-select" data-pref-select="loreMode">
                            <option value="relevance" ${(settings.loreMode || 'relevance') === 'relevance' ? 'selected' : ''}>${escapeHtml(tr('loreModeRelevance'))}</option>
                            <option value="strict" ${settings.loreMode === 'strict' ? 'selected' : ''}>${escapeHtml(tr('loreModeStrict'))}</option>
                            <option value="all" ${settings.loreMode === 'all' ? 'selected' : ''}>${escapeHtml(tr('loreModeAll'))}</option>
                        </select>
                        <div class="afa-sub-line" style="font-size:11.4px;opacity:0.7">${escapeHtml(tr('loreModeHint'))}</div>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldLoreBudget'))}</span>
                        <input type="number" min="0" max="4000" step="50" class="afa-input" data-pref-num="loreMaxTokens" value="${settings.loreMaxTokens ?? 700}" />
                        <label class="afa-check-row" style="font-size:12px;margin-top:6px"><input type="checkbox" data-pref-check="loreIncludeVector" ${settings.loreIncludeVector !== false ? 'checked' : ''} /><span>${escapeHtml(tr('chkLoreIncludeVector'))}</span></label>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldLoreStatus'))}</span>
                        <div class="afa-sub-line" style="font-size:11.8px;opacity:0.82">${escapeHtml(loreStatusText)}</div>
                    </div>
                </div>
                <details class="afa-lore-trace-block" data-lore-trace ${extOpenSections.loreTrace ? 'open' : ''}>
                    <summary class="afa-lore-trace-head">
                        <span>📚 ${escapeHtml(tr('extLoreTraceTitle'))}</span>
                        <span class="afa-lore-trace-sum" data-lore-trace-sum>${escapeHtml(loreTraceSummaryText())}</span>
                    </summary>
                    <div class="afa-lore-trace" data-lore-trace-body>${buildLoreTraceHtml()}</div>
                </details>
                <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('loreHelp'))}</div>
            </div>
        </details>

        <!-- 3c. Cast dossier: character card, user persona, author notes -->
        <details id="afa_ext_sec_dossier" class="afa-ext-section" data-ext-sec="dossier" ${extOpenSections.dossier ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecDossier'))}</span>
            </summary>
            <div class="afa-ext-body">
                <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('dossierIntro'))}</div>
                <div class="afa-ext-grid">
                    <label class="afa-check-row"><input type="checkbox" data-pref-check="includeCharacterCard" ${settings.includeCharacterCard !== false ? 'checked' : ''} /><span>${escapeHtml(tr('chkIncludeCharCard'))} ${helpIcon('dossier')}</span></label>
                    <label class="afa-check-row"><input type="checkbox" data-pref-check="includeUserPersona" ${settings.includeUserPersona !== false ? 'checked' : ''} /><span>${escapeHtml(tr('chkIncludeUserPersona'))}</span></label>
                </div>
                ${renderDossierNoteHtml('charNote', 'fieldCharNote', 'phCharNote', 'charNoteHint', settings, identity)}
                ${renderDossierNoteHtml('userNote', 'fieldUserNote', 'phUserNote', 'userNoteHint', settings, identity)}
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldDossierStatus'))}</span>
                    <div class="afa-sub-line" style="font-size:11.8px;opacity:0.82">${escapeHtml(tr('dossierStatusLine', { char: dossierStats.charTokens, user: dossierStats.userTokens }))}</div>
                </div>
                <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('dossierHelp'))}</div>
            </div>
        </details>

        <!-- 3d. Diagnostics & Action Log -->
        <details id="afa_ext_sec_diagnostics" class="afa-ext-section" data-ext-sec="diagnostics" ${extOpenSections.diagnostics ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecDiagnostics'))}</span>
                <span class="afa-ext-summary-meta">${escapeHtml(tr('logCount', { count: getActionLog().length }))}</span>
            </summary>
            <div class="afa-ext-body" data-ext-diagnostics>
                <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('logIntro'))}</div>
                <div class="afa-card-actions" style="border-top:none;padding-top:0">
                    <button type="button" class="afa-text-action is-accent" data-ext-action="log-export" data-format="json">${escapeHtml(tr('btnExportLog'))}</button>
                    <button type="button" class="afa-text-action" data-ext-action="log-export" data-format="text">${escapeHtml(tr('btnExportLogText'))}</button>
                    <button type="button" class="afa-text-action" data-ext-action="log-refresh">${escapeHtml(tr('btnViewLog'))}</button>
                    <button type="button" class="afa-text-action is-danger" data-ext-action="log-clear" style="margin-left:auto">${escapeHtml(tr('btnClearLog'))}</button>
                </div>
                <div class="afa-log-view" data-ext-log-view>${buildActionLogViewHtml(40)}</div>
            </div>
        </details>

        <!-- 4. How Generation Works (Factual Architecture Overview) -->
        <details id="afa_ext_sec_how" class="afa-ext-section" data-ext-sec="how" ${extOpenSections.how ? 'open' : ''}>
            <summary class="afa-ext-summary">
                <span>✦ ${escapeHtml(tr('extSecHowItWorks'))}</span>
            </summary>
            <div class="afa-ext-body">
                <div class="afa-pipeline-step">
                    <div class="afa-pipeline-step-title">${escapeHtml(tr('pipeStep1Title'))}</div>
                    <div>${escapeHtml(tr('pipeStep1Body'))}</div>
                </div>
                <div class="afa-pipeline-step">
                    <div class="afa-pipeline-step-title">${escapeHtml(tr('pipeStep2Title'))}</div>
                    <div>${escapeHtml(tr('pipeStep2Body'))}</div>
                </div>
                <div class="afa-pipeline-step">
                    <div class="afa-pipeline-step-title">${escapeHtml(tr('pipeStep3Title'))}</div>
                    <div>${escapeHtml(tr('pipeStep3Body'))}</div>
                </div>
                <div class="afa-pipeline-step">
                    <div class="afa-pipeline-step-title">${escapeHtml(tr('pipeStep4Title'))}</div>
                    <div>${escapeHtml(tr('pipeStep4Body'))}</div>
                </div>
            </div>
        </details>
    `;
}

function captureExtOpenSections() {
    const body = document.getElementById('afa_ext_settings_body');
    if (!body || typeof body.querySelectorAll !== 'function') return;
    body.querySelectorAll('details[data-ext-sec]').forEach((det) => {
        const key = det.getAttribute('data-ext-sec');
        if (key) extOpenSections[key] = Boolean(det.open);
    });
    const trace = body.querySelector ? body.querySelector('details[data-lore-trace]') : null;
    if (trace) extOpenSections.loreTrace = Boolean(trace.open);
}

function rerenderExtensionsPanel() {
    captureExtOpenSections();
    const body = document.getElementById('afa_ext_settings_body');
    if (!body) return;
    body.innerHTML = renderExtensionsControlCenterHtml();
    mountFieldTokenCounters(body);
    bindTopSettingsQuickButtons();
}

function syncSettingsInputs() {
    rerenderExtensionsPanel();

    const wandItem = document.getElementById('al_wand_item');
    if (wandItem) wandItem.title = tr('wandHint');
    const sendBtn = document.getElementById('al_sendbar_btn');
    if (sendBtn && !getEngineStatus().busy) sendBtn.title = `${tr('brandTitle')} — ${tr('wandHint')}`;
    const pill = document.getElementById('afa_pill');
    if (pill) pill.title = tr('pillHint');
}

function bindTopSettingsQuickButtons() {
    $('#al_enabled').off('change').on('change', function () {
        const enabled = $(this).is(':checked');
        const s = getSettings();
        s.enabled = enabled;
        if (enabled) {
            s.windowOpen = true;
        }
        saveSettings();
        refreshPromptInjection();
        syncFloatingVisibility();
    });

    $('#al_ui_lang').off('change').on('change', function () {
        const nextLang = String($(this).val() || 'en') === 'ru' ? 'ru' : 'en';
        const s = getSettings();
        s.uiLanguage = nextLang;
        saveSettings();
        rerenderExtensionsPanel();
        syncFloatingVisibility();
    });

    $('#al_open_drawer_btn').off('click').on('click', () => {
        const s = getSettings();
        if (!s.enabled) {
            s.enabled = true;
            rerenderExtensionsPanel();
            refreshPromptInjection();
        }
        setWindowOpen(true);
    });

    $('#al_reset_pos_btn').off('click').on('click', () => {
        const s = getSettings();
        s.windowPos = null;
        s.windowSize = null;
        s.pillPos = null;
        s.windowOpen = true;
        saveSettings();
        applySavedPositions();
        syncFloatingVisibility();
    });
}

function bindSettingsPanelEvents() {
    bindTopSettingsQuickButtons();

    const body = document.getElementById('afa_ext_settings_body');
    if (!body || body.dataset.afaBound === '1' || typeof body.addEventListener !== 'function') return;
    body.dataset.afaBound = '1';

    body.addEventListener('toggle', (e) => {
        const det = e.target;
        if (det && det.dataset?.extSec) {
            extOpenSections[det.dataset.extSec] = Boolean(det.open);
        }
    }, true);

    // A note typed into a character card is written shortly after the last keystroke; leaving the
    // field writes it at once
    body.addEventListener('focusout', (e) => {
        if (e.target?.dataset?.noteArea) flushCharacterNoteWrites();
    });

    body.addEventListener('input', (e) => {
        const target = e.target;
        if (!target) return;
        updateSingleFieldTokenCounter(target);

        if (target.dataset?.prefArea === 'customInjection') {
            const settings = getSettings();
            settings.customInjection = String(target.value || '').slice(0, 2400);
            saveSettings();
            refreshPromptInjection();
            return;
        }

        // Notes are stored in the scope the editor is showing, not only in the shared settings
        const noteKind = target.dataset?.noteArea;
        if (noteKind === 'charNote' || noteKind === 'userNote') {
            const scope = noteScopeSelection[noteKind] || 'shared';
            if (setDossierNote(noteKind, scope, target.value)) {
                paintNoteActiveLine(target.closest?.('[data-note-field]'), noteKind);
            }
            return;
        }

        const role = target.dataset?.promptRole;
        if (role) {
            const settings = getSettings();
            const defaultTpl = getDefaultWorkerPromptTemplate(role);
            const rawVal = String(target.value || '');
            if (!rawVal.trim() || rawVal.trim() === defaultTpl.trim()) {
                settings.customPrompts[role] = '';
            } else {
                settings.customPrompts[role] = rawVal;
            }
            saveSettings();

            const badge = body.querySelector?.(`[data-prompt-badge="${role}"]`);
            if (badge) {
                const customized = isWorkerPromptCustomized(role, settings);
                badge.classList.toggle('is-custom', customized);
                badge.textContent = customized ? tr('promptBadgeCustom') : tr('promptBadgeDefault');
            }
        }
    });

    body.addEventListener('change', (e) => {
        const target = e.target;
        if (!target) return;
        const settings = getSettings();

        if (target.dataset?.prefCheck) {
            const key = target.dataset.prefCheck;
            settings[key] = Boolean(target.checked);
            saveSettings();
            refreshPromptInjection();
            return;
        }

        if (target.dataset?.loreBook !== undefined) {
            const available = getLoreBookNames();
            const chatBound = isLoreChatBound();
            const currentList = chatBound ? getChatLoreBooks() : settings.loreBooks;
            const nextList = toggleLoreBookSelection(currentList, target.dataset.loreBook, Boolean(target.checked), available);
            if (chatBound) {
                // Keep the pin even when the last box is ticked off: "this chat reads nothing" is a choice,
                // not a silent fallback to the global picks.
                if (!setChatLoreBooks(nextList)) notify('error', tr('toastLoreChatPinFailed'));
            } else {
                settings.loreBooks = nextList;
                saveSettings();
                loreBookCache.clear();
            }
            refreshLoreBooksPicker(body, available);
            return;
        }

        if (target.dataset?.prefMulti) {
            const key = target.dataset.prefMulti;
            const picked = target.selectedOptions
                ? Array.from(target.selectedOptions).map((o) => o.value)
                : Array.from(target.options || []).filter((o) => o.selected).map((o) => o.value);
            settings[key] = picked.filter(Boolean);
            saveSettings();
            loreBookCache.clear();
            return;
        }

        if (target.dataset?.prefSelect === 'streamingBool') {
            settings.streaming = String(target.value) === 'true';
            saveSettings();
            return;
        }

        if (target.dataset?.prefSelect) {
            const key = target.dataset.prefSelect;
            settings[key] = String(target.value);
            saveSettings();
            refreshPromptInjection();
            return;
        }

        if (target.dataset?.prefText) {
            const key = target.dataset.prefText;
            const cleaned = String(target.value || '').trim().replace(/[^\w\-]/g, '') || DEFAULT_OUTLET_NAME;
            settings[key] = cleaned;
            saveSettings();
            refreshPromptInjection();
            rerenderExtensionsPanel();
            return;
        }

        if (target.dataset?.prefNum) {
            const key = target.dataset.prefNum;
            settings[key] = Number(target.value) || 0;
            saveSettings();
            refreshPromptInjection();
            return;
        }

        if (target.dataset?.workerEnabled) {
            const role = target.dataset.workerEnabled;
            settings.workers[role].enabled = Boolean(target.checked);
            saveSettings();
            return;
        }

        if (target.dataset?.workerMode) {
            const role = target.dataset.workerMode;
            settings.workers[role].connectionMode = target.value;
            saveSettings();
            rerenderExtensionsPanel();
            return;
        }

        if (target.dataset?.workerProfile) {
            const role = target.dataset.workerProfile;
            settings.workers[role].profileId = target.value;
            saveSettings();
            return;
        }

        if (target.dataset?.workerSaved) {
            const role = target.dataset.workerSaved;
            settings.workers[role].savedConnectionId = target.value;
            saveSettings();
            return;
        }

        if (target.dataset?.workerStream) {
            const role = target.dataset.workerStream;
            const raw = String(target.value || 'global');
            settings.workers[role].streaming = raw === 'on' ? true : raw === 'off' ? false : null;
            saveSettings();
            return;
        }

        if (target.dataset?.workerTemp) {
            const role = target.dataset.workerTemp;
            settings.workers[role].temperature = Math.max(0, Math.min(2, Number(target.value) || 0));
            saveSettings();
            return;
        }

        if (target.dataset?.workerTokens) {
            const role = target.dataset.workerTokens;
            settings.workers[role].maxTokens = Math.max(256, Math.min(8192, Number(target.value) || 1500));
            saveSettings();
            return;
        }

        if (target.id === 'afa_ce_source') {
            const srcObj = SUPPORTED_SAVED_SOURCES.find((s) => s.value === target.value);
            const wrap = document.getElementById('afa_ce_url_wrap');
            if (wrap) wrap.style.display = srcObj?.needsUrl ? '' : 'none';
        }
    });

    body.addEventListener('click', async (e) => {
        const chatScopeBtn = e.target?.closest?.('[data-lore-chat]');
        if (chatScopeBtn && !chatScopeBtn.disabled) {
            const settings = getSettings();
            const available = getLoreBookNames();
            if (chatScopeBtn.dataset.loreChat === 'pin') {
                if (!String(SillyTavern.getContext()?.chatId || '')) {
                    notify('warning', tr('toastLoreNoChat'));
                    return;
                }
                // Seed from what is on screen, then the picks in effect, then the books SillyTavern uses here.
                // Never from the whole library — that used to pin every installed book at once.
                const checked = readCheckedLoreBoxes(body);
                const picked = seedBooksForChatPin(checked);
                const seed = picked.length ? picked : keepInstalledBooks(await detectActiveLoreBooksLive());
                if (!seed.length) {
                    notify('warning', tr('toastLorePinNoBooks'));
                    return;
                }
                const ok = setChatLoreBooks(seed);
                if (!ok) {
                    notify('error', tr('toastLoreChatPinFailed'));
                } else {
                    notify('success', tr('toastLoreChatPinned', { count: seed.length }));
                    rerenderExtensionsPanel();
                }
            } else if (chatScopeBtn.dataset.loreChat === 'unpin') {
                const ok = setChatLoreBooks(null);
                if (!ok) notify('error', tr('toastLoreChatUnpinFailed'));
                else notify('info', tr('toastLoreChatUnpinned'));
                rerenderExtensionsPanel();
            }
            return;
        }

        const booksBtn = e.target?.closest?.('[data-lore-books]');
        if (booksBtn && !booksBtn.disabled) {
            const settings = getSettings();
            const available = getLoreBookNames();
            const mode = booksBtn.dataset.loreBooks;
            const list = mode === 'all' ? [...available] : [];
            if (isLoreChatBound()) {
                if (!setChatLoreBooks(list)) notify('error', tr('toastLoreChatPinFailed'));
            } else {
                settings.loreBooks = list;
                saveSettings();
                loreBookCache.clear();
            }
            body.querySelectorAll?.('[data-lore-book]').forEach((box) => {
                box.checked = mode === 'all';
            });
            refreshLoreBooksPicker(body, available);
            return;
        }

        // Switch WHERE a note is stored; the textarea then shows that scope's own text.
        const scopeBtn = e.target?.closest?.('[data-note-scope]');
        if (scopeBtn && !scopeBtn.disabled) {
            const kind = scopeBtn.dataset.noteKind;
            const nextScope = scopeBtn.dataset.noteScope;
            if (!isNoteScopeAvailable(nextScope)) {
                notify('warning', tr(nextScope === 'chat' ? 'noteScopeNeedsChat' : 'noteScopeNeedsCharacter'));
                return;
            }
            noteScopeSelection[kind] = nextScope;
            repaintNoteField(kind);
            return;
        }

        const actionEl = e.target?.closest?.('[data-ext-action]');
        if (!actionEl) {
            if (pendingDeleteConnId) {
                pendingDeleteConnId = null;
                rerenderExtensionsPanel();
            }
            return;
        }

        const action = actionEl.dataset.extAction;
        const id = actionEl.dataset.id || '';
        const role = actionEl.dataset.role || '';
        const settings = getSettings();

        switch (action) {
            case 'log-export': {
                downloadActionLog({ format: actionEl.dataset.format === 'text' ? 'text' : 'json' });
                break;
            }

            case 'log-refresh': {
                extOpenSections.diagnostics = true;
                const view = body.querySelector?.('[data-ext-log-view]');
                if (view) view.innerHTML = buildActionLogViewHtml(40);
                const count = body.querySelector?.('#afa_ext_sec_diagnostics .afa-ext-summary-meta');
                if (count) count.textContent = tr('logCount', { count: getActionLog().length });
                break;
            }

            case 'log-clear': {
                extOpenSections.diagnostics = true;
                await clearActionLogWithConfirm();
                break;
            }

            case 'scan-lore': {
                // Reads the books again (no model call), repaints only the trace block, and says
                // out loud what came back — a click that silently does nothing reads as a broken button.
                const before = getLoreStats().at;
                loreBookCache.clear();
                actionEl.disabled = true;
                try {
                    const trace = await refreshLoreContext(getSettings(), getStoryState(), { reason: 'manual' });
                    const block = document.querySelector?.('details[data-lore-trace]');
                    if (block) block.open = true; // the answer belongs where the eye already is
                    rerenderLoreTrace();
                    const read = Number(trace?.scanned) || 0;
                    const used = Array.isArray(trace?.selected) ? trace.selected.length : 0;
                    if (!trace?.at || trace.at === before) {
                        notify('warning', tr('loreScanSkipped'));
                    } else if (!used) {
                        notify('warning', tr('loreScanNoMatch', { read }));
                    } else {
                        notify('success', tr('loreScanDone', { read, used, tokens: trace.tokens || 0 }));
                    }
                } catch (err) {
                    console.warn("[Actave's Fiction Advise] Lore scan failed:", err);
                    notify('error', tr('loreScanFailed', { error: err?.message || String(err) }));
                } finally {
                    actionEl.disabled = false;
                }
                break;
            }

            case 'conn-new': {
                pendingDeleteConnId = null;
                editingConnectionId = '__new__';
                extOpenSections.api = true;
                rerenderExtensionsPanel();
                break;
            }

            case 'conn-edit': {
                pendingDeleteConnId = null;
                editingConnectionId = id;
                extOpenSections.api = true;
                rerenderExtensionsPanel();
                break;
            }

            case 'conn-cancel': {
                editingConnectionId = null;
                rerenderExtensionsPanel();
                break;
            }

            case 'conn-fetch-models': {
                const source = document.getElementById('afa_ce_source')?.value || 'custom';
                const apiUrl = document.getElementById('afa_ce_url')?.value || '';
                const rawKey = document.getElementById('afa_ce_key')?.value || '';
                const connId = document.getElementById('afa_ce_id')?.value || '';
                try {
                    let secretId = (settings.savedConnections || []).find((c) => c.id === connId)?.secretId || '';
                    if (rawKey.trim()) {
                        const saved = await upsertSavedConnection({
                            id: connId || undefined,
                            name: document.getElementById('afa_ce_name')?.value || 'Draft API',
                            source,
                            apiUrl,
                            model: document.getElementById('afa_ce_model')?.value || '',
                            rawApiKey: rawKey,
                        });
                        editingConnectionId = saved.id;
                        const idInput = document.getElementById('afa_ce_id');
                        if (idInput) idInput.value = saved.id;
                        secretId = saved.secretId;
                    }
                    const models = await fetchModelsForSavedConnection({ source, apiUrl, secretId });
                    const dl = document.getElementById('afa_ce_models_datalist');
                    if (dl) {
                        dl.innerHTML = models.map((m) => `<option value="${escapeHtml(m)}"></option>`).join('');
                    }
                    const modelInput = document.getElementById('afa_ce_model');
                    if (modelInput && !modelInput.value && models[0]) {
                        modelInput.value = models[0];
                    }
                    notify('success', tr('toastModelsFound', { count: models.length }));
                } catch (err) {
                    notify('error', tr('toastModelsError', { msg: err.message }));
                }
                break;
            }

            case 'conn-save': {
                const connId = document.getElementById('afa_ce_id')?.value || '';
                const name = document.getElementById('afa_ce_name')?.value || '';
                const source = document.getElementById('afa_ce_source')?.value || 'custom';
                const apiUrl = document.getElementById('afa_ce_url')?.value || '';
                const model = document.getElementById('afa_ce_model')?.value || '';
                const rawApiKey = document.getElementById('afa_ce_key')?.value || '';
                if (!model.trim()) {
                    notify('warning', tr('toastSpecifyModel'));
                    break;
                }
                try {
                    await upsertSavedConnection({
                        id: connId || undefined,
                        name: name.trim() || `${source} (${model.trim()})`,
                        source,
                        apiUrl,
                        model: model.trim(),
                        rawApiKey,
                    });
                    editingConnectionId = null;
                    rerenderExtensionsPanel();
                    notify('success', tr('toastConnSaved'));
                } catch (err) {
                    notify('error', tr('toastSaveError', { msg: err.message }));
                }
                break;
            }

            case 'conn-test': {
                const conn = (settings.savedConnections || []).find((c) => c.id === id);
                if (!conn) break;
                try {
                    notify('info', tr('toastTestingConn', { name: conn.name }));
                    const reply = await testSavedConnection(conn.id);
                    notify('success', tr('toastConnOk', { reply: reply.slice(0, 80) }));
                } catch (err) {
                    notify('error', tr('toastConnErr', { msg: err.message }));
                }
                break;
            }

            case 'conn-delete': {
                if (pendingDeleteConnId !== id) {
                    pendingDeleteConnId = id;
                    rerenderExtensionsPanel();
                    break;
                }
                pendingDeleteConnId = null;
                await removeSavedConnection(id);
                if (editingConnectionId === id) editingConnectionId = null;
                rerenderExtensionsPanel();
                break;
            }

            case 'reset-prompt': {
                if (role && settings.customPrompts) {
                    settings.customPrompts[role] = '';
                    saveSettings();
                    extOpenSections.prompts = true;
                    rerenderExtensionsPanel();
                    notify('info', tr('toastPromptReset'));
                }
                break;
            }
        }
    });
}

function openExtensionsSettingsDrawer(focusSection = 'api') {
    mountSettingsPanel();
    extOpenSections[focusSection] = true;
    rerenderExtensionsPanel();

    const extBlock = document.getElementById('rm_extensions_block');
    const extTopBtn = document.querySelector('#extensions-settings-button .drawer-toggle')
        || document.getElementById('extensions-settings-button');
    if (extTopBtn) {
        const isClosed = extBlock?.classList?.contains?.('closedDrawer')
            || extTopBtn.querySelector?.('.closedIcon') !== null;
        if (isClosed) {
            extTopBtn.click?.();
        }
    }

    const root = document.querySelector('.actaves-fiction-advise-settings');
    if (root) {
        const content = root.querySelector('.inline-drawer-content');
        const header = root.querySelector('.inline-drawer-toggle');
        const icon = root.querySelector('.inline-drawer-icon');
        const hidden = content && (content.style.display === 'none' || (typeof jQuery !== 'undefined' && !jQuery(content).is(':visible')));
        if (hidden) {
            if (header && typeof jQuery !== 'undefined') {
                jQuery(content).slideDown(150);
                icon?.classList?.remove?.('down');
                icon?.classList?.add?.('up');
            } else if (content) {
                content.style.display = 'block';
            }
        }

        const targetSec = document.getElementById(`afa_ext_sec_${focusSection}`) || root;
        setTimeout(() => {
            targetSec.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
            targetSec.classList?.remove?.('afa-flash-highlight');
            void targetSec.offsetWidth;
            targetSec.classList?.add?.('afa-flash-highlight');
        }, 120);
    }

    notify('info', tr('toastOpenedExtSettings'));
}

/* ================= Floating Window Positioning & Lifecycle ================= */

function clampPosition(left, top, width = 320, height = 120) {
    const vw = Math.max(360, globalThis.innerWidth || 1200);
    const vh = Math.max(360, globalThis.innerHeight || 800);
    const maxLeft = Math.max(8, vw - Math.min(width, vw - 16) - 8);
    const maxTop = Math.max(8, vh - Math.min(height, 72));
    return {
        left: Math.max(8, Math.min(maxLeft, Math.round(left))),
        top: Math.max(8, Math.min(maxTop, Math.round(top))),
    };
}

/**
 * Keeps the floating window inside the viewport when the browser window / SillyTavern panel is
 * resized. Without this, a window dragged or sized earlier simply hangs off the right edge and its
 * header buttons look "cut off" after a resolution change.
 */
function clampFloatingToViewport() {
    const s = getSettings();
    const vw = Math.max(360, globalThis.innerWidth || 1200);
    const vh = Math.max(360, globalThis.innerHeight || 800);
    let changed = false;

    if (s.windowSize && typeof s.windowSize.width === 'number') {
        const w = Math.max(390, Math.min(vw - 16, Math.round(s.windowSize.width)));
        const h = Math.max(320, Math.min(vh - 16, Math.round(s.windowSize.height)));
        if (w !== Math.round(s.windowSize.width) || h !== Math.round(s.windowSize.height)) {
            s.windowSize = { width: w, height: h };
            changed = true;
        }
    }
    if (s.windowPos && typeof s.windowPos.left === 'number') {
        const p = clampPosition(s.windowPos.left, s.windowPos.top, s.windowSize?.width || 640, 80);
        if (p.left !== s.windowPos.left || p.top !== s.windowPos.top) {
            s.windowPos = p;
            changed = true;
        }
    }
    if (s.pillPos && typeof s.pillPos.left === 'number') {
        const p = clampPosition(s.pillPos.left, s.pillPos.top, 220, 48);
        if (p.left !== s.pillPos.left || p.top !== s.pillPos.top) {
            s.pillPos = p;
            changed = true;
        }
    }

    applySavedPositions();
    // The overlay windows follow: a dragged one is kept inside the viewport, an anchored one stays over the window
    repositionOpenOverlays();
    if (changed) saveSettings();
}

let viewportClampBound = false;

function bindViewportClamp() {
    if (viewportClampBound) return;
    viewportClampBound = true;
    let timer = null;
    const onResize = () => {
        if (timer !== null) clearTimeout(timer);
        timer = setTimeout(() => {
            timer = null;
            try {
                clampFloatingToViewport();
            } catch {
                // Ignore
            }
        }, 150);
    };
    try {
        globalThis.addEventListener?.('resize', onResize);
        globalThis.addEventListener?.('orientationchange', onResize);
    } catch {
        // Ignore
    }
}

function applySavedPositions() {
    const s = getSettings();
    const win = document.getElementById('afa_window');
    const pill = document.getElementById('afa_pill');

    if (win && win.style) {
        if (s.windowSize && typeof s.windowSize.width === 'number' && typeof s.windowSize.height === 'number') {
            const vw = Math.max(400, globalThis.innerWidth || 1200);
            const vh = Math.max(360, globalThis.innerHeight || 800);
            const w = Math.max(390, Math.min(vw - 16, Math.round(s.windowSize.width)));
            const h = Math.max(320, Math.min(vh - 16, Math.round(s.windowSize.height)));
            win.style.width = `${w}px`;
            win.style.height = `${h}px`;
        } else {
            win.style.width = '';
            win.style.height = '';
        }

        if (s.windowPos && typeof s.windowPos.left === 'number' && typeof s.windowPos.top === 'number') {
            const p = clampPosition(s.windowPos.left, s.windowPos.top, win.offsetWidth || 640, 80);
            win.style.left = `${p.left}px`;
            win.style.top = `${p.top}px`;
        } else {
            win.style.left = '';
            win.style.top = '';
        }
    }

    if (pill && pill.style) {
        if (s.pillPos && typeof s.pillPos.left === 'number' && typeof s.pillPos.top === 'number') {
            const p = clampPosition(s.pillPos.left, s.pillPos.top, 220, 48);
            pill.style.left = `${p.left}px`;
            pill.style.top = `${p.top}px`;
            pill.style.right = 'auto';
            pill.style.bottom = 'auto';
        } else {
            pill.style.left = '';
            pill.style.top = '';
            pill.style.right = '22px';
            pill.style.bottom = '84px';
        }
    }
}

function attachResizable(win, sizeKey = 'windowSize', posKey = 'windowPos') {
    if (!win || typeof win.addEventListener !== 'function') return;

    let resizing = false;
    let startX = 0;
    let startY = 0;
    let startW = 0;
    let startH = 0;
    let startLeft = 0;
    let startTop = 0;

    win.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const handle = e.target?.closest?.('.afa-resize-handle');
        if (!handle) return;

        e.preventDefault();
        e.stopPropagation();

        const rect = win.getBoundingClientRect();
        resizing = true;
        startX = e.clientX;
        startY = e.clientY;
        startW = rect.width;
        startH = rect.height;
        startLeft = rect.left;
        startTop = rect.top;

        win.style.left = `${Math.round(rect.left)}px`;
        win.style.top = `${Math.round(rect.top)}px`;

        try {
            win.setPointerCapture?.(e.pointerId);
        } catch {
            // Ignore
        }
    });

    win.addEventListener('pointermove', (e) => {
        if (!resizing) return;
        const vw = Math.max(400, globalThis.innerWidth || 1200);
        const vh = Math.max(360, globalThis.innerHeight || 800);
        const maxW = Math.max(390, vw - startLeft - 8);
        const maxH = Math.max(320, vh - startTop - 8);

        const nextW = Math.max(390, Math.min(maxW, Math.round(startW + (e.clientX - startX))));
        const nextH = Math.max(320, Math.min(maxH, Math.round(startH + (e.clientY - startY))));

        win.style.width = `${nextW}px`;
        win.style.height = `${nextH}px`;
    });

    const stopResize = (e) => {
        if (!resizing) return;
        resizing = false;
        try {
            win.releasePointerCapture?.(e.pointerId);
        } catch {
            // Ignore
        }
        const rect = win.getBoundingClientRect();
        const s = getSettings();
        s[sizeKey] = { width: Math.round(rect.width), height: Math.round(rect.height) };
        // Resizing an overlay window does not detach it from the main window; only dragging it does
        if (!isOverlayPosKey(posKey) || hasFreeOverlayPosition(posKey, s)) rememberFloatingPosition(s, posKey, rect);
        saveSettings();
        autoFitCompactTextareas(win);
        // The main window changed size under the overlay windows: anchored ones fit themselves on top of it again
        if (posKey === 'windowPos') repositionOpenOverlays();
    };

    win.addEventListener('pointerup', stopResize);
    win.addEventListener('pointercancel', () => { resizing = false; });

    win.addEventListener('dblclick', (e) => {
        if (!e.target?.closest?.('.afa-resize-handle')) return;
        e.preventDefault();
        e.stopPropagation();
        const s = getSettings();
        s[sizeKey] = null;
        saveSettings();
        applySavedPositions();
        const overlayKey = overlayKeyForSizeKey(sizeKey);
        if (overlayKey && isOverlayOpen(overlayKey)) applyOverlayPositions(overlayKey);
        autoFitCompactTextareas(win);
    });
}

function autoFitSingleTextarea(ta, isInitial = false) {
    if (!ta || !ta.style) return;
    const maxH = Math.max(320, Math.round((window.innerHeight || 900) * 0.7));
    if (isInitial) {
        ta.style.height = 'auto';
        // Grow to fit the whole value. The floor keeps a comfortable hit area; the ceiling
        // only kicks in for very long text, and even then the field scrolls instead of clipping.
        const targetH = Math.max(44, Math.min(maxH, (ta.scrollHeight || 44) + 2));
        ta.style.height = `${targetH}px`;
        return;
    }
    if (ta.scrollHeight && ta.clientHeight && ta.scrollHeight > ta.clientHeight + 2) {
        const grown = Math.min(maxH, ta.scrollHeight + 2);
        ta.style.height = `${grown}px`;
    }
}

/** Auto-fit every textarea inside our own containers (window body + modal sheet). */
function autoFitCompactTextareas(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    root.querySelectorAll('textarea.afa-textarea, textarea.afa-prompt-textarea').forEach((ta) => {
        autoFitSingleTextarea(ta, true);
    });
}

function shouldAttachTokenCounter(el) {
    if (!el || !el.tagName) return false;
    const tag = String(el.tagName).toUpperCase();
    if (tag === 'TEXTAREA') return true;
    if (tag === 'INPUT') {
        const type = String(el.type || 'text').toLowerCase();
        if (type !== 'text') return false;
        // Skip technical API config fields (URL, model ID, outlet slug, connection name)
        if (el.id && el.id.startsWith('afa_ce_')) return false;
        if (el.dataset?.prefText) return false;
        return true;
    }
    return false;
}

function updateSingleFieldTokenCounter(el) {
    if (!shouldAttachTokenCounter(el)) return;
    const nextEl = el.nextElementSibling;
    if (!nextEl || !nextEl.classList?.contains?.('afa-input-tok-footer')) return;
    const count = estimateTokensSync(el.value || '');
    nextEl.textContent = `${count} ${tr('tokUnit')}`;
    nextEl.classList.toggle('is-long', count > 180);
}

function mountFieldTokenCounters(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    root.querySelectorAll('textarea, input[type="text"]').forEach((el) => {
        if (!shouldAttachTokenCounter(el)) return;
        let footer = el.nextElementSibling;
        if (!footer || !footer.classList?.contains?.('afa-input-tok-footer')) {
            if (typeof document.createElement !== 'function' || typeof el.insertAdjacentElement !== 'function') return;
            footer = document.createElement('div');
            footer.className = 'afa-input-tok-footer';
            el.insertAdjacentElement('afterend', footer);
        }
        updateSingleFieldTokenCounter(el);
    });
}

function renderSecTokenBadge(secInfo) {
    if (!secInfo) return '';
    if (!secInfo.enabled) {
        return `<span class="afa-sec-tok-badge is-zero">${escapeHtml(tr('secTokOff'))}</span>`;
    }
    return `<span class="afa-sec-tok-badge">${escapeHtml(tr('secTokOutlet', { count: secInfo.tokens || 0 }))}</span>`;
}

function renderBackstageZeroBadge() {
    return `<span class="afa-sec-tok-badge is-zero">${escapeHtml(tr('secTokBackstage'))}</span>`;
}

function refreshHeaderTokenPillDOM() {
    const btn = document.getElementById('afa_header_tok_pill');
    const breakdown = getCurrentOutletBreakdown();
    const maxCap = Math.max(0, Number(getSettings().maxOutletTokens) || 0);
    const tok = breakdown.totalTokens || 0;

    if (btn) {
        const prefix = breakdown.exact ? '' : '~';
        btn.textContent = tr('headerTokPill', { prefix, count: tok });
        const warnThreshold = maxCap > 0 ? Math.round(maxCap * 0.8) : 550;
        const highThreshold = maxCap > 0 ? maxCap : 950;
        btn.classList.toggle('is-warn', tok >= warnThreshold && tok <= highThreshold);
        btn.classList.toggle('is-high', tok > highThreshold);
    }

    if (!breakdown.exact && breakdown.text) {
        scheduleExactTokenRefresh(breakdown.text, () => {
            const pillNow = document.getElementById('afa_header_tok_pill');
            if (pillNow) {
                const updated = getCurrentOutletBreakdown();
                pillNow.textContent = tr('headerTokPill', { prefix: updated.exact ? '' : '~', count: updated.totalTokens });
            }
        });
    }
}

function attachDraggable(element, handleSelector, posSettingKey, onTap = null) {
    if (!element || typeof element.addEventListener !== 'function') return;

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    element.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (handleSelector && !e.target.closest?.(handleSelector)) return;
        if (e.target.closest?.('button, input, select, textarea, a, summary, [data-afa-tip]')) return;

        const rect = element.getBoundingClientRect();
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        origLeft = rect.left;
        origTop = rect.top;

        try {
            element.setPointerCapture?.(e.pointerId);
        } catch {
            // Ignore
        }
    });

    element.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            moved = true;
        }
        if (!moved) return;

        const clamped = clampPosition(origLeft + dx, origTop + dy, element.offsetWidth || 300, 64);
        element.style.left = `${clamped.left}px`;
        element.style.top = `${clamped.top}px`;
        element.style.right = 'auto';
        element.style.bottom = 'auto';
    });

    const finishDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        try {
            element.releasePointerCapture?.(e.pointerId);
        } catch {
            // Ignore
        }
        if (moved) {
            const rect = element.getBoundingClientRect();
            rememberFloatingPosition(getSettings(), posSettingKey, rect);
            saveSettings();
            // The main window moved under the overlay windows: anchored ones go back on top of it
            if (posSettingKey === 'windowPos') repositionOpenOverlays();
        } else if (typeof onTap === 'function') {
            onTap();
        }
    };

    element.addEventListener('pointerup', finishDrag);
    element.addEventListener('pointercancel', () => { dragging = false; });
}

function setWindowOpen(openState) {
    const s = getSettings();
    s.windowOpen = Boolean(openState);
    saveSettings();
    hideTooltip();
    // The overlay windows open on top of the main window, so they leave together with it.
    closeAllOverlays();
    syncFloatingVisibility();
}

function toggleDrawer(forceState = null) {
    const s = getSettings();
    if (!s.enabled) {
        s.enabled = true;
        s.windowOpen = true;
        saveSettings();
        syncSettingsInputs();
        refreshPromptInjection();
        syncFloatingVisibility();
        return;
    }
    const next = forceState !== null ? Boolean(forceState) : !(s.windowOpen !== false);
    setWindowOpen(next);
}

function updatePillContent() {
    const pill = document.getElementById('afa_pill');
    if (!pill) return;

    const state = getStoryState();
    const st = getEngineStatus();
    const sceneRoman = toRoman(state.scene?.sceneNumber || 1);
    const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const pacingWord = getPacingLabel(effectivePacing);
    const outletTok = getCurrentOutletBreakdown().totalTokens || 0;

    pill.classList.toggle('is-busy', Boolean(st.busy));
    pill.title = tr('pillHint');
    const mode = getGenerationMode();
    const modeMark = mode === 'auto' ? '' : mode === 'manual' ? ' · ✎' : ' · ⏸';
    const pendingMark = hasPendingAdvice() ? ' · ✦⏳' : '';
    const runInfo = getLastRun();
    const runMarkPill = runInfo && runInfo.chatId === getChatIdentity().chatId
        ? (runInfo.ok ? ' · ✓' : ' · ⚠')
        : '';
    const subText = st.busy
        ? st.label.replace(/^✦\s*/, '')
        : `${sceneRoman} · ${pacingWord} · ⚡${outletTok}${modeMark}${pendingMark}${runMarkPill}`;

    pill.innerHTML = `
        <span class="afa-pill-label"><span class="afa-pill-star">✦</span> ${escapeHtml(tr('brandShort'))} ── .✦</span>
        <span class="afa-pill-sub">${escapeHtml(subText)}</span>
    `;
}

function syncFloatingVisibility() {
    const s = getSettings();
    const win = document.getElementById('afa_window');
    const pill = document.getElementById('afa_pill');
    if (!win || !pill) return;

    if (!s.enabled) {
        win.classList.add('afa-hidden');
        pill.classList.add('afa-hidden');
        closeAllOverlays();
        return;
    }

    const isOpen = s.windowOpen !== false;
    if (isOpen) {
        pill.classList.add('afa-hidden');
        win.classList.remove('afa-hidden');
        applySavedPositions();
        repositionOpenOverlays();
        renderDrawer();
    } else {
        win.classList.add('afa-hidden');
        pill.classList.remove('afa-hidden');
        applySavedPositions();
        updatePillContent();
    }
}

function mountGlobalUI() {
    mountTooltipSystem();

    if (!document.getElementById('al_wand_item')) {
        const wandMenu = document.getElementById('extensionsMenu');
        if (wandMenu) {
            const item = document.createElement('div');
            item.id = 'al_wand_item';
            item.className = 'list-group-item flex-container flexGap5 interactable';
            item.title = tr('wandHint');
            item.innerHTML = `
                <div class="fa-fw fa-solid fa-feather-pointed extensionsMenuExtensionButton"></div>
                <span>Actave's Fiction Advise</span>
            `;
            item.addEventListener('click', () => toggleDrawer());
            wandMenu.appendChild(item);
        }
    }

    if (!document.getElementById('al_sendbar_btn')) {
        const bar = document.getElementById('leftSendForm') || document.getElementById('nonQRFormItems');
        if (bar) {
            const btn = document.createElement('div');
            btn.id = 'al_sendbar_btn';
            btn.className = 'fa-solid fa-feather-pointed interactable afa-sendbar-icon';
            btn.title = `${tr('brandTitle')} — ${tr('wandHint')}`;
            btn.tabIndex = 0;
            btn.addEventListener('click', () => toggleDrawer());
            bar.appendChild(btn);
        }
    }

    if (!document.getElementById('afa_pill')) {
        const pill = document.createElement('div');
        pill.id = 'afa_pill';
        pill.className = 'afa-pill afa-hidden';
        pill.title = tr('pillHint');
        document.body.appendChild(pill);
        attachDraggable(pill, null, 'pillPos', () => setWindowOpen(true));
    }

    if (!document.getElementById('afa_window')) {
        const win = document.createElement('div');
        win.id = 'afa_window';
        win.className = 'afa-window afa-hidden';
        document.body.appendChild(win);

        attachDraggable(win, '.afa-drag-zone', 'windowPos', null);
        attachResizable(win);

        if (typeof win.addEventListener === 'function') {
            win.addEventListener('click', handleWindowClick);
            win.addEventListener('change', handleWindowChange);
            win.addEventListener('input', (e) => {
                const t = e.target;
                if (!t) return;
                if (String(t.tagName || '').toUpperCase() === 'TEXTAREA') {
                    autoFitSingleTextarea(t);
                }
                updateSingleFieldTokenCounter(t);
                if (t.dataset?.sceneField) {
                    const st = getStoryState();
                    st.scene[t.dataset.sceneField] = t.value;
                    refreshHeaderTokenPillDOM();
                }
            });

            win.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    // A confirmation shown by SillyTavern itself owns the Esc key while it is open
                    if (externalConfirmOpen) return;
                    e.stopPropagation();
                    hideTooltip();
                    // Topmost first: a dialog, then the window lying over this one, then this window itself
                    if (closeSheet()) return;
                    const overlay = topmostOverlayKey();
                    if (overlay) {
                        setOverlayOpen(overlay, false);
                        return;
                    }
                    setWindowOpen(false);
                    return;
                }
                if (e.target && e.target.closest?.('input, textarea, select')) {
                    e.stopPropagation();
                }
            });
        }
    }

    // The Context Monitor and the Token Inspector: windows of their own, stacked above the main window
    mountOverlayWindows();

    // A note still waiting to be written into a character card goes out at once when the page closes
    if (!noteFlushBound && typeof globalThis.addEventListener === 'function') {
        noteFlushBound = true;
        globalThis.addEventListener('pagehide', () => { flushCharacterNoteWrites(); });
    }

    // Esc closes the topmost overlay window wherever the focus happens to be, and nothing else closes
    // with it. (A dialog in the main window takes precedence: the windows are hidden while one is open.)
    // A confirmation shown by SillyTavern itself is left alone: that Esc closes the pop-up, not a window.
    if (!ctxEscapeBound && typeof document.addEventListener === 'function') {
        ctxEscapeBound = true;
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || externalConfirmOpen) return;
            const overlay = topmostOverlayKey();
            if (!overlay) return;
            e.stopPropagation();
            setOverlayOpen(overlay, false);
        }, true);
    }

    if (!statusListenerBound) {
        statusListenerBound = true;
        onEngineStatusChange((st) => {
            const sendBtn = document.getElementById('al_sendbar_btn');
            if (sendBtn) {
                sendBtn.classList.toggle('is-busy', Boolean(st.busy));
                sendBtn.title = st.busy
                    ? `${tr('brandTitle')}: ${st.label}`
                    : `${tr('brandTitle')} — ${tr('wandHint')}`;
            }
            // The overlay windows are separate: repaint them too, or they keep showing the run before last
            if (isContextWindowOpen()) renderContextWindow();
            // …unless the user is typing in the token window right now
            const tokEl = getOverlayElement('tok');
            if (isTokenWindowOpen() && !(tokEl?.contains?.(document.activeElement))) renderTokenWindow();
            updateWindowStatusLine();
            updatePillContent();
        });
    }

    syncFloatingVisibility();
}

function updateWindowStatusLine() {
    const el = document.getElementById('afa_status_line');
    if (!el) return;
    const st = getEngineStatus();
    const state = getStoryState();

    el.classList.toggle('is-busy', Boolean(st.busy));
    el.classList.toggle('is-error', Boolean(st.lastError));

    if (st.busy) {
        el.textContent = st.label;
        return;
    }
    if (st.lastError) {
        el.textContent = `${tr('statusErrorPrefix')}: ${st.lastError}`;
        return;
    }

    const sceneRoman = toRoman(state.scene?.sceneNumber || 1);
    const momentumText = getMomentumLabel(state.scene?.momentum || 'continuous');
    const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const pacingText = getPacingLabel(effectivePacing);
    const loc = state.scene?.location ? ` · ${state.scene.location}` : '';

    const lastRun = getLastRun();
    const runsHere = lastRun && lastRun.chatId === getChatIdentity().chatId;
    const runMark = runsHere
        ? `  ·  ${lastRun.ok ? '✓' : '⚠'} ${formatRunTime(lastRun.at)}`
        : '';
    el.classList.toggle('is-ok', Boolean(runsHere && lastRun.ok));
    el.textContent = `${tr('sceneWord')} ${sceneRoman} · ${momentumText} · ${pacingText}${loc}${runMark}`;
}

/* ================= In-Window Sheet Modal ================= */

/** Re-attaches the preserved dialog host into the freshly painted window. */
function attachSheetNode(host, sheet) {
    if (!host || !sheet) return null;
    const body = host.querySelector?.('.afa-win-body');
    if (body) body.appendChild(sheet);
    else host.appendChild(sheet);
    return sheet;
}

/** The dialog host lives inside the window but outside its repainted template. */
function ensureSheetNode(win = null) {
    const host = win || document.getElementById('afa_window');
    if (!host) return null;
    let sheet = host.querySelector?.('#afa_sheet') || document.getElementById('afa_sheet');
    if (!sheet) {
        sheet = document.createElement('div');
        sheet.id = 'afa_sheet';
        sheet.className = 'afa-sheet-backdrop afa-hidden';
    }
    return attachSheetNode(host, sheet);
}

function closeSheet() {
    const sheet = document.getElementById('afa_sheet');
    if (!sheet || sheet.classList.contains('afa-hidden')) return false;
    sheet.classList.add('afa-hidden');
    sheet.innerHTML = '';
    syncContextWindowSuppression();
    if (typeof activeSheetCleanup === 'function') {
        const fn = activeSheetCleanup;
        activeSheetCleanup = null;
        fn(null);
    }
    return true;
}

function openSheet({ title, bodyHtml, confirmLabel = null, cancelLabel = null, hideCancel = false, hideOk = false }) {
    const okLbl = confirmLabel || tr('btnSave');
    const noLbl = cancelLabel || tr('btnCancel');

    return new Promise((resolve) => {
        const sheet = document.getElementById('afa_sheet');
        if (!sheet) {
            resolve(null);
            return;
        }

        if (typeof activeSheetCleanup === 'function') {
            activeSheetCleanup(null);
        }

        activeSheetCleanup = (val) => resolve(val);

        sheet.innerHTML = `
            <div class="afa-sheet-card" role="dialog" aria-modal="true">
                <div class="afa-entry-top">
                    <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(title)} ── .✦</span>
                </div>
                <div class="afa-sheet-body" style="display:flex;flex-direction:column;gap:10px">
                    ${bodyHtml}
                </div>
                <div class="afa-row-between" style="margin-top:4px;justify-content:flex-end">
                    ${hideCancel ? '' : `<button type="button" class="afa-ghost-btn" data-sheet-cancel="1">${escapeHtml(noLbl)}</button>`}
                    ${hideOk ? '' : `<button type="button" class="afa-ctrl-pill is-fog-on" data-sheet-ok="1">✦ ${escapeHtml(okLbl)}</button>`}
                </div>
            </div>
        `;
        sheet.classList.remove('afa-hidden');
        syncContextWindowSuppression();
        autoFitCompactTextareas(sheet);
        mountFieldTokenCounters(sheet);

        const firstInput = sheet.querySelector?.('input:not([type="checkbox"]), textarea, select');
        if (firstInput && typeof firstInput.focus === 'function') {
            setTimeout(() => firstInput.focus(), 20);
        }

        const collectValues = () => {
            const out = {};
            sheet.querySelectorAll?.('[name]')?.forEach((el) => {
                if (el.type === 'checkbox') {
                    out[el.name] = el.checked;
                } else {
                    out[el.name] = el.value;
                }
            });
            return out;
        };

        sheet.onclick = (e) => {
            e.stopPropagation();
            if (e.target === sheet || e.target.closest?.('[data-sheet-cancel]')) {
                const done = activeSheetCleanup;
                activeSheetCleanup = null;
                sheet.classList.add('afa-hidden');
                sheet.innerHTML = '';
                syncContextWindowSuppression();
                done?.(null);
            } else if (e.target.closest?.('[data-sheet-ok]')) {
                const vals = collectValues();
                const done = activeSheetCleanup;
                activeSheetCleanup = null;
                sheet.classList.add('afa-hidden');
                sheet.innerHTML = '';
                syncContextWindowSuppression();
                done?.(vals);
            }
        };
    });
}

/* ================= Confirmation outside the floating window =================
 * An action that lives in the Extensions panel must not ask for a confirmation inside the floating
 * window: the window may well be closed, and a dialog inside a closed window is invisible — the
 * button that opened it then looks dead. Such a confirmation is shown by SillyTavern itself, as
 * its own pop-up in the middle of the screen. The browser's own dialog is the fallback. */

/** True while SillyTavern's own confirmation is on screen: the Esc key belongs to it alone. */
let externalConfirmOpen = false;

/**
 * Asks for a confirmation outside the floating window.
 * @param {{title: string, bodyHtml?: string, confirmLabel?: string|null, cancelLabel?: string|null}} opts
 * @returns {Promise<boolean>} true only when the user confirmed
 */
async function confirmOutsideWindow({ title, bodyHtml = '', confirmLabel = null, cancelLabel = null }) {
    const ctx = SillyTavern?.getContext?.() || {};
    if (typeof ctx.callGenericPopup === 'function') {
        externalConfirmOpen = true;
        try {
            // Only the labels that exist go into the options: an undefined one would erase the default.
            // The options are the fourth argument of SillyTavern's callGenericPopup (1.12.0 and later).
            const options = {};
            if (confirmLabel) options.okButton = confirmLabel;
            if (cancelLabel) options.cancelButton = cancelLabel;
            const result = await ctx.callGenericPopup(
                `<h3>✦ ${escapeHtml(title)} ── .✦</h3>${bodyHtml}`,
                ctx.POPUP_TYPE?.CONFIRM ?? 2,
                '',
                options,
            );
            // "Yes" was `true` in older SillyTavern and is `1` since; a cancel (Esc, No) is neither
            return result === true || result === 1;
        } catch (err) {
            // The pop-up could not be shown (an older SillyTavern, or a changed API): ask the plain way
            logEvent('ui.confirm_failed', { message: String(err?.message || err) }, 'warn');
        } finally {
            externalConfirmOpen = false;
        }
    }

    if (typeof globalThis.confirm !== 'function') return false;
    const plainBody = String(bodyHtml).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return Boolean(globalThis.confirm(`${title}\n\n${plainBody}`));
}

/** «Clear the log» in the Extensions panel. The confirmation is not shown in the floating window. */
async function clearActionLogWithConfirm() {
    // The panel's buttons are upper-cased by the stylesheet; SillyTavern's pop-up is not, so the
    // label is given its capital letter here
    const label = tr('btnClearLog');
    const ok = await confirmOutsideWindow({
        title: tr('modalClearLogTitle'),
        bodyHtml: `<div class="afa-psyche-prose">${escapeHtml(tr('modalClearLogBody'))}</div>`,
        confirmLabel: label.charAt(0).toUpperCase() + label.slice(1),
        cancelLabel: tr('btnCancel'),
    });
    if (!ok) return false;
    clearActionLog();
    notify('info', tr('toastLogCleared'));
    rerenderExtensionsPanel();
    return true;
}

/* ================= Main Window Renderer (4 Story Tabs) ================= */

function renderDrawer() {
    const win = document.getElementById('afa_window');
    if (!win || win.classList?.contains?.('afa-hidden')) {
        updatePillContent();
        return;
    }

    if (!['threads', 'knowledge', 'scene', 'workshop'].includes(activeTab)) {
        activeTab = 'threads';
    }

    const settings = getSettings();
    const state = getStoryState();
    const shield = Boolean(settings.spoilerShield);
    const langCode = getUiLang().toUpperCase();
    const generationMode = getGenerationMode();
    const pendingAdvice = hasPendingAdvice();
    const engine = getEngineStatus();
    const breakdown = getCurrentOutletBreakdown();
    const maxCap = Math.max(0, Number(settings.maxOutletTokens) || 0);
    const tokCount = breakdown.totalTokens || 0;
    const tokWarn = tokCount >= (maxCap > 0 ? Math.round(maxCap * 0.8) : 550);
    const tokHigh = tokCount > (maxCap > 0 ? maxCap : 950);
    const tokClass = tokHigh ? 'is-high' : (tokWarn ? 'is-warn' : '');

    const activeArcsCount = (state.chronicle?.threads || []).filter((t) => t.status === 'active').length;
    const knownCharsCount = (state.knowledgeState?.characters || []).length;

    let tabBody = '';
    if (activeTab === 'threads') tabBody = renderArcsTab(state, settings, breakdown);
    else if (activeTab === 'knowledge') tabBody = renderKnowledgeTab(state, settings, breakdown);
    else if (activeTab === 'scene') tabBody = renderSceneTab(state, settings, breakdown);
    else if (activeTab === 'workshop') tabBody = renderDeskTab(state, settings);

    const prevScroll = win.querySelector?.('.afa-win-body')?.scrollTop || 0;

    // The modal host used to be part of this template, so every repaint (a save, a chat switch,
    // a tab click) rebuilt it from scratch: an open dialog vanished and its promise never settled,
    // which left the next `await openSheet(...)` waiting forever — the button looked dead.
    // It is now detached and re-attached around the repaint, so its state survives.
    const sheetHost = win.querySelector?.('#afa_sheet') || null;
    if (sheetHost && typeof sheetHost.remove === 'function') sheetHost.remove();

    win.innerHTML = `
        <div class="afa-win-header">
            <button type="button" class="afa-close-btn afa-win-close" data-action="close-window" title="${escapeHtml(tr('closeHint'))}">✕</button>
            <div class="afa-win-toprow">
                <div class="afa-drag-zone" title="${escapeHtml(tr('dragHint'))}">
                    <div class="afa-brand-mark">✦ ${escapeHtml(tr('brandTitle'))} ── .✦</div>
                    <div id="afa_status_line" class="afa-status-whisper"></div>
                </div>
                <div class="afa-win-controls">
                    ${engine.busy ? `
                        <button type="button" class="afa-ghost-btn is-cancel" data-action="cancel-generation" title="${escapeHtml(tr('cancelHint'))}">
                            ⏹ ${escapeHtml(tr('cancelBtn'))}
                        </button>
                    ` : ''}
                    <button type="button" id="afa_header_tok_pill" class="afa-tok-pill ${tokClass} ${isTokenWindowOpen() ? 'is-active' : ''}" data-action="open-token-budget" title="${escapeHtml(tr('headerTokHint'))}">
                        ${escapeHtml(tr('headerTokPill', { prefix: breakdown.exact ? '' : '~', count: tokCount }))}
                    </button>
                    ${helpIcon('token_budget')}
                    <button type="button" class="afa-ghost-btn ${isContextWindowOpen() ? 'is-active' : ''}" data-action="toggle-context-monitor" title="${escapeHtml(tr('ctxToggleHint'))}">
                        👁 ${escapeHtml(tr('ctxBtn'))}
                    </button>
                    ${helpIcon('context_monitor')}
                    <button type="button" class="afa-ctrl-pill is-state ${generationMode === 'auto' ? 'is-author' : 'is-fog-on'}" data-action="cycle-generation-mode" title="${escapeHtml(tr('cycleModeHint'))}">
                        ${escapeHtml(getModeLabel(generationMode))}
                    </button>
                    ${helpIcon('generation_mode')}
                    ${pendingAdvice ? `
                        <button type="button" class="afa-ghost-btn is-pending" data-action="run-pending-advice" title="${escapeHtml(tr('pendingAdviceHint'))}">
                            ✦ ${escapeHtml(tr('pendingAdviceBtn'))}
                        </button>
                        ${helpIcon('pending_advice')}
                    ` : ''}
                    <button type="button" class="afa-ctrl-pill is-state afa-pill-shield ${shield ? 'is-fog-on' : 'is-author'}" data-action="toggle-shield" title="${escapeHtml(tr('shieldHint'))}">
                        <span class="afa-pill-alt ${shield ? '' : 'is-hidden'}">${escapeHtml(tr('shieldOn'))}</span>
                        <span class="afa-pill-alt ${shield ? 'is-hidden' : ''}">${escapeHtml(tr('shieldOff'))}</span>
                    </button>
                    ${helpIcon('shield')}
                    <button type="button" class="afa-ghost-btn" data-action="undo-state" ${canUndoState() ? '' : 'disabled'} title="${escapeHtml(tr('btnUndoHint'))}">
                        ${escapeHtml(tr('btnUndo'))}
                    </button>
                    ${helpIcon('undo')}
                    <button type="button" class="afa-ghost-btn" data-action="run-pulse" title="${escapeHtml(tr('btnSyncSceneHint'))}">
                        ${escapeHtml(tr('btnSyncScene'))}
                    </button>
                    ${helpIcon('sync')}
                    <button type="button" class="afa-ghost-btn" data-action="run-director" title="${escapeHtml(tr('btnDramaturgyHint'))}">
                        ${escapeHtml(tr('btnDramaturgy'))}
                    </button>
                    ${helpIcon('dramaturgy')}
                    <button type="button" class="afa-ghost-btn" data-action="open-ext-settings" title="${escapeHtml(tr('btnHeaderApiHint'))}">
                        ${escapeHtml(tr('btnHeaderApi'))}
                    </button>
                    ${helpIcon('open_api')}
                    <button type="button" class="afa-ghost-btn" data-action="toggle-lang" title="${escapeHtml(tr('langToggleHint'))}">
                        ${langCode}
                    </button>
                </div>
            </div>

            <div class="afa-nav">
                <button type="button" class="afa-tab ${activeTab === 'threads' ? 'active' : ''}" data-tab="threads">
                    ${escapeHtml(tr('tabArcs'))} <span class="afa-tab-count">${activeArcsCount}</span>
                </button>
                <button type="button" class="afa-tab ${activeTab === 'knowledge' ? 'active' : ''}" data-tab="knowledge">
                    ${escapeHtml(tr('tabKnowledge'))} <span class="afa-tab-count">${knownCharsCount}</span>
                </button>
                <button type="button" class="afa-tab ${activeTab === 'scene' ? 'active' : ''}" data-tab="scene">
                    ${escapeHtml(tr('tabScene'))}
                </button>
                <button type="button" class="afa-tab ${activeTab === 'workshop' ? 'active' : ''}" data-tab="workshop">
                    ${escapeHtml(tr('tabDesk'))}
                </button>
            </div>
        </div>

        <div class="afa-win-body">
            ${tabBody}
        </div>
        <div class="afa-resize-handle" title="${escapeHtml(tr('resizeHint'))}"></div>
    `;

    // Put the very same node back (open dialog, its listeners and its pending promise included).
    // Creating a fresh host here would silently drop a dialog that was open during the repaint.
    if (sheetHost) attachSheetNode(win, sheetHost);
    else ensureSheetNode(win);

    updateWindowStatusLine();
    autoFitCompactTextareas(win);
    mountFieldTokenCounters(win);
    refreshHeaderTokenPillDOM();

    // Keep the reading position when a field edit repaints the window
    if (prevScroll > 0) {
        const nextBody = win.querySelector?.('.afa-win-body');
        if (nextBody) nextBody.scrollTop = prevScroll;
    }
}

/* ================= Tab 1: Plot Arcs & Stage Cue ================= */

function renderArcsTab(state, settings, breakdown = null) {
    const bd = breakdown || getCurrentOutletBreakdown();
    const shield = Boolean(settings.spoilerShield);
    const brief = state.activeBrief || { mode: 'breathe' };
    const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const isPinnedPacing = Boolean(state.scene?.pacingOverride);

    const targetArc = brief.targetThreadId
        ? (state.chronicle?.threads || []).find((t) => t.id === brief.targetThreadId)
        : null;
    const maskBrief = shield && targetArc?.spoilerHidden && brief.mode !== 'breathe';

    const modeLabel = tr(`briefMode_${brief.mode || 'breathe'}`);

    const briefHtml = `
        <div class="afa-psyche-card is-brief">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(tr('briefHeader', { mode: modeLabel }))} ── .✦ ${helpIcon('stage_direction')} ${renderSecTokenBadge(bd.sections.brief)}</span>
                <div class="afa-entry-meta">
                    <button type="button" class="afa-text-action is-accent" data-action="cycle-pacing" title="${escapeHtml(tr('cyclePacingHint'))}">
                        ${isPinnedPacing ? '✦ ' : ''}${escapeHtml(getPacingLabel(effectivePacing))}
                    </button>
                    ${helpIcon('pacing_cycle')}
                    <button type="button" class="afa-text-action is-accent" data-action="generate-stage-cue" title="${escapeHtml(tr('btnGenerateCueHint'))}">✦ ${escapeHtml(tr('btnGenerateCue'))}</button>
                    ${helpIcon('stage_cue_only')}
                    <button type="button" class="afa-text-action" data-action="edit-brief" title="${escapeHtml(tr('btnEditCueHint'))}">✎ ${escapeHtml(tr('btnEditCue'))}</button>
                    ${brief.mode !== 'breathe' ? `<button type="button" class="afa-text-action" data-action="force-breathe" title="${escapeHtml(tr('forceBreatheHint'))}">${escapeHtml(tr('forceBreatheBtn'))}</button>` : ''}
                </div>
            </div>
            <div class="afa-psyche-prose">
                ${maskBrief
                    ? escapeHtml(tr('briefMaskedText'))
                    : escapeHtml(brief.writerInstruction || tr('briefDefaultBreathe'))}
            </div>
            ${!maskBrief && brief.opportunityWindow
                ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('labelOpportunityWindow'))}</span>${escapeHtml(brief.opportunityWindow)}</div>`
                : ''}
        </div>
    `;

    const arcs = state.chronicle?.threads || [];
    const activeList = arcs.filter((t) => t.status !== 'resolved');
    const resolvedList = arcs.filter((t) => t.status === 'resolved');

    const renderCard = (t, idx) => {
        const masked = shield && t.spoilerHidden && t.status !== 'resolved' && t.phase !== 'ready';
        const req = Math.max(1, Number(t.requiredSeeds) || 2);
        const done = (t.plantedBreadcrumbs || []).length;
        const phaseLabel = getPhaseLabel(t.phase);
        const titleDisplay = masked
            ? (t.publicHint || tr('maskedArcFallback', { roman: toRoman(idx + 1) }))
            : (t.title || tr('unnamedArc'));

        const cardClasses = [
            'afa-psyche-card',
            t.phase === 'ready' && t.status === 'active' ? 'is-ripe' : '',
            t.status === 'paused' || t.status === 'resolved' ? 'is-muted' : '',
            masked ? 'is-fogged' : '',
        ].filter(Boolean).join(' ');

        return `
            <div class="${cardClasses}" data-thread-id="${escapeHtml(t.id)}">
                <div class="afa-entry-top">
                    <span class="afa-psyche-tag ${t.phase === 'ready' ? 'is-bright' : ''}">✦ ${escapeHtml(titleDisplay)} ── .✦</span>
                    <div class="afa-entry-meta">
                        ${renderStars(done, req)}
                        <span>· ${escapeHtml(phaseLabel)}</span>
                    </div>
                </div>

                ${masked ? `
                    <div class="afa-psyche-prose" style="color:rgba(205,212,228,0.62);font-style:italic">
                        ${escapeHtml(tr('maskedArcBody'))}
                    </div>
                ` : `
                    ${t.secretPayoff ? `
                        <div class="afa-psyche-prose">
                            ${escapeHtml(t.secretPayoff)}
                        </div>
                    ` : ''}
                    ${t.currentBreadcrumb?.clue && t.status !== 'resolved' ? `
                        <div class="afa-sub-line">
                            <span class="afa-sub-label is-knows">${escapeHtml(tr('labelSubtleCue'))}</span>${escapeHtml(t.currentBreadcrumb.clue)}
                            ${t.currentBreadcrumb.opportunityWindow ? ` <span style="opacity:0.68">(${escapeHtml(t.currentBreadcrumb.opportunityWindow)})</span>` : ''}
                        </div>
                    ` : ''}
                    ${t.payoffWindow && t.status !== 'resolved' ? `
                        <div class="afa-sub-line">
                            <span class="afa-sub-label is-false">${escapeHtml(tr('labelPayoffTrigger'))}</span>${escapeHtml(t.payoffWindow)}
                        </div>
                    ` : ''}
                    ${(t.plantedBreadcrumbs?.length || 0) > 0 ? `
                        <details class="afa-details">
                            <summary>${escapeHtml(tr('confirmedSetupsSummary', { count: t.plantedBreadcrumbs.length }))}</summary>
                            <ul class="afa-crumb-list">
                                ${t.plantedBreadcrumbs.map((b) => `<li>${escapeHtml(tr('sceneWord'))} ${toRoman(b.sceneNumber)}: ${escapeHtml(b.detail)}</li>`).join('')}
                            </ul>
                        </details>
                    ` : ''}
                `}

                <div class="afa-card-actions">
                    ${!masked ? `<button type="button" class="afa-text-action" data-action="edit-thread" data-id="${escapeHtml(t.id)}">${escapeHtml(tr('actEdit'))}</button>` : ''}
                    ${t.status !== 'resolved' ? `
                        <button type="button" class="afa-text-action" data-action="toggle-thread-pause" data-id="${escapeHtml(t.id)}">${escapeHtml(t.status === 'paused' ? tr('actResume') : tr('actPause'))}</button>
                        <button type="button" class="afa-text-action" data-action="manual-plant-seed" data-id="${escapeHtml(t.id)}" title="${escapeHtml(tr('actMarkSetupHint'))}">${escapeHtml(tr('actMarkSetup'))}</button>
                        ${helpIcon('mark_setup')}
                        ${t.phase !== 'ready' ? `<button type="button" class="afa-text-action is-accent" data-action="ignite-thread" data-id="${escapeHtml(t.id)}" title="${escapeHtml(tr('actUnlockPayoffHint'))}">${escapeHtml(tr('actUnlockPayoff'))}</button>${helpIcon('unlock_payoff')}` : ''}
                        <button type="button" class="afa-text-action" data-action="resolve-thread" data-id="${escapeHtml(t.id)}">${escapeHtml(tr('actResolve'))}</button>
                    ` : `
                        <button type="button" class="afa-text-action" data-action="reopen-thread" data-id="${escapeHtml(t.id)}">${escapeHtml(tr('actReopen'))}</button>
                    `}
                    <button type="button" class="afa-text-action is-danger" data-action="delete-thread" data-id="${escapeHtml(t.id)}" style="margin-left:auto">${escapeHtml(tr('actDelete'))}</button>
                </div>
            </div>
        `;
    };

    return `
        ${briefHtml}

        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('sectionArcsTitle'))} ${helpIcon('plot_arcs')} ${renderBackstageZeroBadge()}</span>
            <div class="afa-btn-cluster">
                <button type="button" class="afa-text-action is-accent" data-action="run-arcs-director" title="${escapeHtml(tr('btnArcDirectorHint'))}">✦ ${escapeHtml(tr('btnArcDirector'))}</button>
                ${helpIcon('arc_director')}
                <button type="button" class="afa-text-action" data-action="new-thread">${escapeHtml(tr('btnNewArc'))}</button>
                ${helpIcon('new_arc')}
                <button type="button" class="afa-text-action" data-action="blind-hook" title="${escapeHtml(tr('btnHiddenAiArcHint'))}">${escapeHtml(tr('btnHiddenAiArc'))}</button>
                ${helpIcon('blind_arc')}
            </div>
        </div>

        ${activeList.length === 0
            ? `<div class="afa-empty-state">${escapeHtml(tr('emptyArcs'))}
                 <div style="margin-top:8px">
                     <button type="button" class="afa-text-action is-accent" data-action="run-arcs-director">✦ ${escapeHtml(tr('btnArcDirector'))}</button>
                 </div>
               </div>`
            : activeList.map((t, i) => renderCard(t, i)).join('')}

        ${resolvedList.length > 0 ? `
            <details class="afa-details" style="margin-top:4px">
                <summary>${escapeHtml(tr('resolvedArcsSummary', { count: resolvedList.length }))}</summary>
                <div style="display:flex;flex-direction:column;gap:10px;margin-top:8px">
                    ${resolvedList.map((t, i) => renderCard(t, i)).join('')}
                </div>
            </details>
        ` : ''}
    `;
}

/* ================= Tab 2: Cast & Knowledge ================= */

function renderKnowledgeTab(state, settings, breakdown = null) {
    const bd = breakdown || getCurrentOutletBreakdown();
    const shield = Boolean(settings.spoilerShield);
    const chars = state.knowledgeState?.characters || [];
    const edges = state.characterWeb?.edges || [];
    const shifts = state.characterWeb?.recentShifts || [];

    const context = SillyTavern.getContext();
    const relevant = getRelevantCharacterNames(state, '', context.name1 || '', context.name2 || '');

    return `
        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('sectionFirewallTitle'))} ${helpIcon('firewall')} ${renderSecTokenBadge(bd.sections.knowledge)}</span>
            <div class="afa-btn-cluster">
                <button type="button" class="afa-text-action" data-action="run-pulse-cast" title="${escapeHtml(tr('btnSyncCastOnlyHint'))}">${escapeHtml(tr('btnSyncCastOnly'))}</button>
                ${helpIcon('sync_cast')}
                <button type="button" class="afa-text-action is-accent" data-action="add-knowledge-char">${escapeHtml(tr('btnAddCharacter'))}</button>
            </div>
        </div>

        ${chars.length === 0
            ? `<div class="afa-empty-state">${escapeHtml(tr('emptyKnowledge'))}</div>`
            : chars.map((c, idx) => {
                const inScene = relevant.has(String(c.name || '').trim().toLowerCase());
                return `
                    <div class="afa-psyche-card">
                        <div class="afa-entry-top">
                            <span class="afa-psyche-tag ${inScene ? 'is-bright' : ''}">✦ ${escapeHtml(c.name)} ── .✦</span>
                            <div class="afa-entry-meta">
                                <span>${escapeHtml(inScene ? tr('badgeInScene') : tr('badgeOffScene'))}</span>
                                <button type="button" class="afa-text-action" data-action="edit-knowledge-char" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button>
                                <button type="button" class="afa-text-action is-danger" data-action="delete-knowledge-char" data-idx="${idx}">✕</button>
                            </div>
                        </div>

                        ${c.knows?.length ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label is-knows">${escapeHtml(tr('labelKnows'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.knows.join(' · '))}</span>
                            </div>
                        ` : ''}

                        ${c.doesNotKnow?.length ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label is-blind">${escapeHtml(tr('labelBlindTo'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.doesNotKnow.join(' · '))}</span>
                            </div>
                        ` : ''}

                        ${c.believesIncorrectly?.length ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label is-false">${escapeHtml(tr('labelFalseBelief'))}</span>
                                ${shield
                                    ? `<span style="font-style:italic;opacity:0.65">${escapeHtml(tr('maskedCount', { count: c.believesIncorrectly.length }))}</span>`
                                    : `<span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.believesIncorrectly.join(' · '))}</span>`}
                            </div>
                        ` : ''}

                        ${c.secretAgenda ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label">${escapeHtml(tr('labelAgenda'))}</span>
                                ${shield
                                    ? `<span style="font-style:italic;opacity:0.65">${escapeHtml(tr('maskedSingle'))}</span>`
                                    : `<span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.secretAgenda)}</span>`}
                            </div>
                        ` : ''}
                    </div>
                `;
            }).join('')}

        <div class="afa-section-bar" style="margin-top:6px">
            <span class="afa-section-title">${escapeHtml(tr('sectionWebTitle'))} ${helpIcon('web')} ${renderSecTokenBadge(bd.sections.web)}</span>
            <button type="button" class="afa-text-action is-accent" data-action="add-web-edge">${escapeHtml(tr('btnAddRelation'))}</button>
        </div>

        ${shifts.length ? `
            <div class="afa-sub-line" style="padding:0 4px;font-style:italic">
                ${escapeHtml(tr('recentShiftsPrefix'))} ${escapeHtml(shifts.slice(-3).join(' · '))}
            </div>
        ` : ''}

        ${edges.length === 0
            ? `<div class="afa-empty-state">${escapeHtml(tr('emptyWeb'))}</div>`
            : edges.map((e, idx) => `
                <div class="afa-psyche-card">
                    <div class="afa-psyche-inline">
                        <span class="afa-psyche-tag">✦ ${escapeHtml(e.from)} → ${escapeHtml(e.to)} ── .✦</span>
                        <span class="afa-psyche-prose">${escapeHtml([e.relationship, e.attitude, e.tensionTrust].filter(Boolean).join(' · '))}</span>
                    </div>
                    <div class="afa-card-actions">
                        <button type="button" class="afa-text-action" data-action="edit-web-edge" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button>
                        <button type="button" class="afa-text-action is-danger" data-action="delete-web-edge" data-idx="${idx}" style="margin-left:auto">${escapeHtml(tr('actDelete'))}</button>
                    </div>
                </div>
            `).join('')}
    `;
}

/* ================= Tab 3: Scene & Ledger ================= */

/* ---- Read-only display primitives (v1.11.0) --------------------------------
 * Scene & Chronicle now mirrors Cast & Knowledge: entries are shown as prose and
 * every edit happens in a modal opened by an explicit button.
 */
function renderDisplayValue(text, opts = {}) {
    const val = String(text ?? '').trim();
    if (!val) return '<span class="afa-display-empty">—</span>';
    return opts.prose
        ? `<div class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(val)}</div>`
        : escapeHtml(val);
}

function renderChronologyRow(sc) {
    const chip = getChronologyChip(sc.dateTime);
    return `
        <div class="afa-field">
            <span class="afa-field-label" style="display:flex;align-items:center;justify-content:space-between">
                <span>${escapeHtml(tr('fieldDateTime'))} ${helpIcon('chronology')}</span>
                <button type="button" class="afa-lock-btn ${sc.lockDateTime ? 'is-locked' : ''}" data-action="toggle-lock-datetime" title="${escapeHtml(tr('lockFieldHint'))}">
                    ${sc.lockDateTime ? '🔒' : '🔓'}
                </button>
            </span>
            <div class="afa-display-value">${renderDisplayValue(sc.dateTime)}</div>
            ${chip ? `<div class="afa-chrono-chip" title="${escapeHtml(tr('chronoChipHint'))}">🕰 ${escapeHtml(chip)}</div>` : ''}
            <div class="afa-chrono-actions">
                <button type="button" class="afa-text-action" data-action="chrono-shift" data-shift="-60" title="${escapeHtml(tr('chronoMinusHour'))}">−1 ${escapeHtml(tr('chronoHourShort'))}</button>
                <button type="button" class="afa-text-action" data-action="chrono-shift" data-shift="60" title="${escapeHtml(tr('chronoPlusHour'))}">+1 ${escapeHtml(tr('chronoHourShort'))}</button>
                <button type="button" class="afa-text-action" data-action="chrono-shift" data-shift="15">+15 ${escapeHtml(tr('chronoMinShort'))}</button>
                <button type="button" class="afa-text-action" data-action="chrono-shift" data-shift-days="1">+1 ${escapeHtml(tr('chronoDayShort'))}</button>
                <button type="button" class="afa-text-action is-accent" data-action="edit-chronology">✎ ${escapeHtml(tr('chronoEdit'))}</button>
                ${helpIcon('chrono_quick')}
            </div>
        </div>
    `;
}

function renderCastList(sc) {
    const cast = sc.presentCharacters || [];
    if (cast.length === 0) {
        return `<div class="afa-empty-state">${escapeHtml(tr('emptyPresentCast'))}</div>`;
    }
    return cast.map((c, idx) => `
        <div class="afa-psyche-card">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag">✦ ${escapeHtml(c.name || tr('castUnnamed'))} ── .✦</span>
                <div class="afa-entry-meta">
                    <button type="button" class="afa-text-action" data-action="edit-cast-item" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button>
                    <button type="button" class="afa-text-action is-danger" data-action="del-cast" data-idx="${idx}">✕</button>
                </div>
            </div>
            ${String(c.status || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldCastStatus'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(String(c.status).trim())}</span></div>` : ''}
            ${String(c.condition || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldCastCondition'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(String(c.condition).trim())}</span></div>` : ''}
            ${String(c.notes || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldCastNotes'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(String(c.notes).trim())}</span></div>` : ''}
        </div>
    `).join('');
}

function renderOffScreenList(offScreen, shield) {
    if (offScreen.length === 0) {
        return `<div class="afa-empty-state">${escapeHtml(tr('emptyOffStage'))}</div>`;
    }
    return offScreen.map((o, idx) => {
        const masked = Boolean(shield);
        const body = `
            ${String(o.doing || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldOffDoing'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(String(o.doing).trim())}</span></div>` : ''}
            ${String(o.connectionToUser || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldOffConnection'))}</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(String(o.connectionToUser).trim())}</span></div>` : ''}
        `;
        return `
            <div class="afa-psyche-card ${masked ? 'is-fogged' : ''}">
                <div class="afa-entry-top">
                    <span class="afa-psyche-tag">✦ ${masked ? escapeHtml(tr('offStageMaskedTag')) : escapeHtml(o.who || tr('castUnnamed'))} ── .✦</span>
                    <div class="afa-entry-meta">
                        <span>${escapeHtml(tr('offStageHeatLabel'))} ${Number(o.heat) || 1}</span>
                        ${masked ? '' : `<button type="button" class="afa-text-action" data-action="edit-offscreen-item" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button>`}
                        <button type="button" class="afa-text-action is-danger" data-action="del-offscreen" data-idx="${idx}">✕</button>
                    </div>
                </div>
                ${masked
                    ? `<div class="afa-sub-line" style="font-style:italic;opacity:0.68">${escapeHtml(tr('offStageMaskedBody'))}</div>
                       <details class="afa-details">
                           <summary>✎ ${escapeHtml(tr('offStageRevealToEdit'))}</summary>
                           <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px">
                               ${body}
                               <div><button type="button" class="afa-text-action is-accent" data-action="edit-offscreen-item" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button></div>
                           </div>
                       </details>`
                    : body}
            </div>
        `;
    }).join('');
}

function renderEvidenceList(intel, unresolved) {
    if (intel.length === 0 && unresolved.length === 0) {
        return `<div class="afa-empty-state">${escapeHtml(tr('emptyEvidence'))}</div>`;
    }
    return `
        ${intel.map((it, idx) => `
            <div class="afa-psyche-card">
                <div class="afa-entry-top">
                    <span class="afa-sub-label is-knows">${escapeHtml(tr('labelFact'))}</span>
                    <div class="afa-entry-meta">
                        <button type="button" class="afa-text-action" data-action="edit-intel-item" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button>
                        <button type="button" class="afa-text-action is-danger" data-action="del-intel" data-idx="${idx}">✕</button>
                    </div>
                </div>
                <div class="afa-psyche-prose" style="font-size:13.6px">${renderDisplayValue(it.item)}</div>
                ${String(it.meaning || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldEvidenceMeaning'))}</span>${escapeHtml(String(it.meaning).trim())}</div>` : ''}
            </div>
        `).join('')}
        ${unresolved.map((u, idx) => `
            <div class="afa-psyche-card">
                <div class="afa-entry-top">
                    <span class="afa-sub-label is-false">${escapeHtml(tr('labelQuestion'))}</span>
                    <div class="afa-entry-meta">
                        <button type="button" class="afa-text-action" data-action="edit-question-item" data-idx="${idx}">${escapeHtml(tr('actEdit'))}</button>
                        <button type="button" class="afa-text-action is-danger" data-action="del-unresolved" data-idx="${idx}">✕</button>
                    </div>
                </div>
                <div class="afa-psyche-prose" style="font-size:13.6px">${renderDisplayValue(u.question)}</div>
                ${String(u.whyItMatters || '').trim() ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('fieldQuestionWhy'))}</span>${escapeHtml(String(u.whyItMatters).trim())}</div>` : ''}
            </div>
        `).join('')}
    `;
}

function renderStageCueCard(state, settings, breakdown = null) {
    const bd = breakdown || getCurrentOutletBreakdown();
    const brief = state.activeBrief || { mode: 'breathe' };
    const maskBrief = Boolean(settings.spoilerShield) && Boolean(brief.targetThreadId)
        && (state.chronicle?.threads || []).find((t) => t.id === brief.targetThreadId)?.spoilerHidden
        && brief.mode !== 'breathe';
    const hasCue = Boolean(String(brief.writerInstruction || '').trim());
    const sourceLabel = brief.source === 'manual'
        ? tr('briefSourceManual')
        : (brief.updatedAt ? tr('briefSourceDirector') : tr('briefSourceNone'));

    return `
        <div class="afa-psyche-card is-brief">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(tr('briefHeader', { mode: tr(`briefMode_${brief.mode || 'breathe'}`) }))} ── .✦ ${helpIcon('stage_direction')} ${renderSecTokenBadge(bd.sections.brief)}</span>
                <div class="afa-entry-meta">
                    <span style="opacity:0.62;font-size:11px">${escapeHtml(sourceLabel)}${brief.updatedAt ? ` · ${escapeHtml(formatRunTime(brief.updatedAt))}` : ''}</span>
                    <button type="button" class="afa-text-action is-accent" data-action="generate-stage-cue" title="${escapeHtml(tr('btnGenerateCueHint'))}">✦ ${escapeHtml(tr('btnGenerateCue'))}</button>
                    ${helpIcon('stage_cue_only')}
                    <button type="button" class="afa-text-action" data-action="edit-brief" title="${escapeHtml(tr('btnEditCueHint'))}">✎ ${escapeHtml(tr('btnEditCue'))}</button>
                </div>
            </div>
            <div class="afa-psyche-prose">
                ${maskBrief
                    ? escapeHtml(tr('briefMaskedText'))
                    : escapeHtml(hasCue ? brief.writerInstruction : tr('briefEmptyHint'))}
            </div>
            ${!maskBrief && brief.opportunityWindow
                ? `<div class="afa-sub-line"><span class="afa-sub-label">${escapeHtml(tr('labelOpportunityWindow'))}</span>${escapeHtml(brief.opportunityWindow)}</div>`
                : ''}
        </div>
    `;
}

function renderSceneTab(state, settings, breakdown = null) {
    const bd = breakdown || getCurrentOutletBreakdown();
    const shield = Boolean(settings.spoilerShield);
    const sc = state.scene || {};
    const offScreen = state.chronicle?.offScreen || [];
    const intel = state.chronicle?.keyIntel || [];
    const unresolved = state.chronicle?.unresolved || [];

    const draftsHtml = sceneDrafts.length === 0 ? '' : `
        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('sceneDraftResultsTitle'))}</span>
            <button type="button" class="afa-text-action" data-action="clear-scene-drafts">${escapeHtml(tr('btnClearProposals'))}</button>
        </div>
        ${sceneDrafts.map((d, idx) => `
            <div class="afa-psyche-card">
                <div class="afa-entry-top">
                    <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(d.location || tr('sceneDraftUntitled'))} ── .✦</span>
                    <span class="afa-entry-meta">${d.dateTime ? escapeHtml(d.dateTime) : ''}</span>
                </div>
                ${d.atmosphere ? `<div class="afa-sub-line">${escapeHtml(d.atmosphere)}</div>` : ''}
                ${d.sceneNotes ? `<div class="afa-psyche-prose">${escapeHtml(d.sceneNotes)}</div>` : ''}
                ${d.genreFocus ? `<div class="afa-sub-line">${escapeHtml(tr('fieldGenreFocus'))}: <span class="afa-sub-label">${escapeHtml(d.genreFocus)}</span></div>` : ''}
                ${d.stageCue?.writerInstruction ? `<div class="afa-sub-line" style="font-size:11.8px"><span class="afa-sub-label">${escapeHtml(tr('briefHeader', { mode: tr(`briefMode_${d.stageCue.mode || 'nudge'}`) }))}</span>${escapeHtml(d.stageCue.writerInstruction)}</div>` : ''}
                ${d.rationale ? `<div class="afa-sub-line" style="font-size:11.6px;opacity:0.74;font-style:italic">${escapeHtml(d.rationale)}</div>` : ''}
                <div class="afa-card-actions">
                    <button type="button" class="afa-text-action is-accent" data-action="apply-scene-draft" data-idx="${idx}">✓ ${escapeHtml(tr('btnApplySceneDraft'))}</button>
                    ${d.stageCue?.writerInstruction ? `<button type="button" class="afa-text-action" data-action="apply-scene-draft-cue" data-idx="${idx}">✦ ${escapeHtml(tr('btnApplyDraftWithCue'))}</button>` : ''}
                </div>
            </div>
        `).join('')}
    `;

    return `
        <div class="afa-psyche-card is-brief">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(tr('sceneDraftTitle'))} ── .✦ ${helpIcon('scene_draft')}</span>
                <span class="afa-entry-meta" style="font-size:11px;opacity:0.62">${escapeHtml(tr('sceneDraftBadge'))}</span>
            </div>
            <div class="afa-sub-line">${escapeHtml(tr('sceneDraftIntro'))}</div>
            <textarea id="afa_scene_brief" class="afa-textarea" rows="3" placeholder="${escapeHtml(tr('phSceneBrief'))}"></textarea>
            <div class="afa-row-between" style="margin-top:2px">
                <span class="afa-sub-line" style="font-size:11.4px;opacity:0.68">${escapeHtml(tr('sceneDraftHint'))}</span>
                <div class="afa-btn-cluster">
                    <button type="button" class="afa-ctrl-pill is-fog-on" data-action="draft-scene">✦ ${escapeHtml(tr('btnDraftScene'))}</button>
                    <button type="button" class="afa-ghost-btn" data-action="draft-scene-variants">${escapeHtml(tr('btnDraftSceneVariants'))}</button>
                </div>
            </div>
        </div>

        ${renderStageCueCard(state, settings, bd)}

        ${draftsHtml}

        <div class="afa-psyche-card">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">${escapeHtml(tr('sceneCardTitle', { roman: toRoman(sc.sceneNumber || 1) }))} ${helpIcon('scene_protocol')} ${helpIcon('scene_edit')} ${renderSecTokenBadge(bd.sections.scene)}</span>
                <div class="afa-btn-cluster">
                    <button type="button" class="afa-text-action is-accent" data-action="edit-scene">✎ ${escapeHtml(tr('btnEditScene'))}</button>
                    <button type="button" class="afa-text-action" data-action="open-scene-drafts" title="${escapeHtml(tr('btnOpenSceneDraftsHint'))}">✦ ${escapeHtml(tr('btnOpenSceneDrafts'))}</button>
                    <button type="button" class="afa-text-action" data-action="run-pulse-scene" title="${escapeHtml(tr('btnSyncSceneOnlyHint'))}">${escapeHtml(tr('btnSyncSceneOnly'))}</button>
                    ${helpIcon('sync_scene')}
                    <button type="button" class="afa-text-action is-accent" data-action="advance-scene-manual" title="${escapeHtml(tr('btnNextSceneHint'))}">${escapeHtml(tr('btnNextScene'))}</button>
                </div>
            </div>

            <div class="afa-grid-2">
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldSceneNumber'))}</span>
                    <div class="afa-display-value">${escapeHtml(toRoman(sc.sceneNumber || 1))} <span style="opacity:0.45">(${Number(sc.sceneNumber) || 1})</span></div>
                </div>
                <div class="afa-field">
                    <span class="afa-field-label" style="display:flex;align-items:center;justify-content:space-between">
                        <span>${escapeHtml(tr('fieldLocation'))}</span>
                        <button type="button" class="afa-lock-btn ${sc.lockLocation ? 'is-locked' : ''}" data-action="toggle-lock-location" title="${escapeHtml(tr('lockFieldHint'))}">
                            ${sc.lockLocation ? '🔒' : '🔓'}
                        </button>
                    </span>
                    <div class="afa-display-value">${renderDisplayValue(sc.location)}</div>
                </div>
            </div>

            <div class="afa-grid-2">
                ${renderChronologyRow(sc)}
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldGenreFocus'))}</span>
                    <div class="afa-display-value">${renderDisplayValue(state.chronicle?.storyType)}</div>
                </div>
            </div>

            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldAtmosphere'))}</span>
                <div class="afa-display-value">${renderDisplayValue(sc.atmosphere)}</div>
            </div>

            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldSceneMoodTags'))}</span>
                <div class="afa-display-value">${renderDisplayValue(sc.sceneNotes)}</div>
            </div>
        </div>

        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('fieldPresentCast'))} ${helpIcon('present_cast')}</span>
            <button type="button" class="afa-text-action is-accent" data-action="add-cast">+ ${escapeHtml(tr('btnAddCast'))}</button>
        </div>
        ${renderCastList(sc)}

        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('sectionOffStage'))} ${helpIcon('offstage')} ${renderBackstageZeroBadge()}</span>
            <button type="button" class="afa-text-action is-accent" data-action="add-offscreen">+ ${escapeHtml(tr('btnAddOffScreen'))}</button>
        </div>
        ${renderOffScreenList(offScreen, shield)}

        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('sectionEvidence'))} ${helpIcon('evidence')} ${renderSecTokenBadge(bd.sections.intel)}</span>
            <div class="afa-btn-cluster">
                <button type="button" class="afa-text-action is-accent" data-action="add-intel">${escapeHtml(tr('btnAddFact'))}</button>
                <button type="button" class="afa-text-action is-accent" data-action="add-unresolved">${escapeHtml(tr('btnAddQuestion'))}</button>
            </div>
        </div>

        ${renderEvidenceList(intel, unresolved)}

        <div class="afa-section-bar">
            <span class="afa-section-title">${escapeHtml(tr('sectionLedgerData'))} ${helpIcon('ledger_data')}</span>
            <div class="afa-btn-cluster">
                <button type="button" class="afa-text-action" data-action="export-state">${escapeHtml(tr('btnExportJson'))}</button>
                <button type="button" class="afa-text-action" data-action="import-state">${escapeHtml(tr('btnImportJson'))}</button>
                <button type="button" class="afa-text-action is-danger" data-action="reset-state">${escapeHtml(tr('btnResetChat'))}</button>
            </div>
        </div>
    `;
}

/* ================= Tab 4: Playwright's Desk ================= */

function renderDeskTab(_state, settings) {
    return `
        <div class="afa-psyche-card">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">${escapeHtml(tr('deskCardTitle'))} ${helpIcon('desk_overview')} ${helpIcon('author_brief')}</span>
            </div>
            <div class="afa-sub-line">
                ${escapeHtml(tr('deskIntro'))}
            </div>

            <textarea id="afa_ws_idea" class="afa-textarea" rows="3" placeholder="${escapeHtml(tr('phDeskIdea'))}"></textarea>

            <div class="afa-row-between">
                <div class="afa-field" style="flex-direction:row;align-items:center;gap:8px">
                    <span class="afa-field-label">${escapeHtml(tr('fieldSetupScenes'))}</span>
                    <input id="afa_ws_seeds" type="number" min="1" max="8" class="afa-input" style="width:68px" value="${settings.defaultRequiredSeeds || 2}" />
                </div>
                <div class="afa-btn-cluster">
                    <button type="button" class="afa-ctrl-pill is-fog-on" data-action="ws-decompose">${escapeHtml(tr('btnDraftArc'))}</button>
                    <button type="button" class="afa-ghost-btn" data-action="ws-surprise" title="${escapeHtml(tr('btnSurpriseArcHint'))}">${escapeHtml(tr('btnSurpriseArc'))}</button>
                    <button type="button" class="afa-ghost-btn" data-action="ws-brainstorm">${escapeHtml(tr('btnThreePitches'))}</button>
                    <button type="button" class="afa-ghost-btn" data-action="ws-blind">${escapeHtml(tr('btnBlindTwist'))}</button>
                </div>
            </div>
        </div>

        ${brainstormProposals.length > 0 ? `
            <div class="afa-section-bar">
                <span class="afa-section-title">${escapeHtml(tr('proposalsTitle'))}</span>
                <button type="button" class="afa-text-action" data-action="ws-clear-proposals">${escapeHtml(tr('btnClearProposals'))}</button>
            </div>
            ${brainstormProposals.map((p, idx) => `
                <div class="afa-psyche-card">
                    <div class="afa-entry-top">
                        <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(p.title)} ── .✦</span>
                        <span class="afa-entry-meta">${escapeHtml(tr('scenesCountSuffix', { count: p.requiredSeeds || 2 }))}</span>
                    </div>
                    ${p.pitch ? `<div class="afa-sub-line" style="font-style:italic;opacity:0.84">${escapeHtml(p.pitch)}</div>` : ''}
                    ${p.briefCheck ? `<div class="afa-sub-line" style="font-size:11.8px"><span class="afa-sub-label is-knows">✓ ${escapeHtml(tr('labelBriefCheck'))}</span>${escapeHtml(p.briefCheck)}</div>` : ''}
                    <div class="afa-psyche-prose">${escapeHtml(p.secretPayoff)}</div>
                    <div class="afa-sub-line">
                        <span class="afa-sub-label is-knows">${escapeHtml(tr('labelFirstSetup'))}</span>${escapeHtml(p.firstClue)}
                        ${p.opportunityWindow ? ` <span style="opacity:0.65">(${escapeHtml(p.opportunityWindow)})</span>` : ''}
                    </div>
                    <div class="afa-card-actions">
                        <button type="button" class="afa-text-action is-accent" data-action="ws-accept-proposal" data-idx="${idx}">${escapeHtml(tr('btnAcceptProposal'))}</button>
                    </div>
                </div>
            `).join('')}
        ` : ''}
    `;
}

/** The body of the Token Inspector window: the outlet budget, its per-section switches and the prompt block. */
function buildTokenWindowBodyHtml() {
    const settings = getSettings();
    const bd = getCurrentOutletBreakdown();
    const cap = Math.max(0, Number(settings.maxOutletTokens) || 0);
    const pct = cap > 0 ? Math.min(100, Math.round((bd.totalTokens / cap) * 100)) : Math.min(100, Math.round((bd.totalTokens / 800) * 100));
    const warnFill = cap > 0 ? bd.totalTokens >= Math.round(cap * 0.85) : bd.totalTokens >= 600;
    const capLabel = cap > 0 ? `${cap} ${tr('tokUnit')}` : tr('tokSummaryUnlimited');
    const tokMethod = bd.exact ? tr('tokSummaryExact') : tr('tokSummaryEst');

    const secRows = [
        { key: 'scene', label: tr('tokSecScene'), info: bd.sections.scene },
        { key: 'knowledge', label: tr('tokSecKnowledge'), info: bd.sections.knowledge },
        { key: 'web', label: tr('tokSecWeb'), info: bd.sections.web },
        { key: 'intel', label: tr('tokSecIntel'), info: bd.sections.intel },
        { key: 'brief', label: tr('tokSecBrief'), info: bd.sections.brief },
        { key: 'custom', label: tr('tokSecCustom'), info: bd.sections.custom || { enabled: true, tokens: 0 } },
    ];

    return `
        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-row-between">
                <span class="afa-field-label" style="margin:0">${escapeHtml(tr('tokSummaryTitle'))}</span>
                <span class="afa-psyche-tag is-bright">⚡ ${bd.exact ? '' : '~'}${bd.totalTokens} ${escapeHtml(tr('tokUnit'))} / ${escapeHtml(capLabel)} <span style="opacity:0.55;font-size:10px">(${escapeHtml(tokMethod)})</span></span>
            </div>
            <div class="afa-budget-meter">
                <div class="afa-budget-meter-fill ${warnFill ? 'is-warn' : ''}" style="width:${pct}%"></div>
            </div>
            ${bd.trimmed ? `<div class="afa-sub-line" style="color:rgba(240,206,142,0.92);font-size:11.8px;margin-top:4px">${escapeHtml(tr('tokTrimmedNote', { max: cap }))}</div>` : ''}
            <div class="afa-sub-line" style="font-size:11.5px;opacity:0.72;margin-top:4px">${escapeHtml(tr('tokBackstageReassurance'))}</div>
        </div>

        <div style="display:flex;flex-direction:column;gap:4px">
            ${secRows.map((r) => `
                <label class="afa-budget-breakdown-row" style="cursor:pointer">
                    <span style="display:inline-flex;align-items:center;gap:7px">
                        <input type="checkbox" data-tok-sec="${r.key}" ${r.info.enabled ? 'checked' : ''} />
                        <span>${escapeHtml(r.label)}</span>
                    </span>
                    <span class="afa-sec-tok-badge ${r.info.enabled ? '' : 'is-zero'}">
                        ${r.info.enabled ? `⚡ ${r.info.tokens} ${escapeHtml(tr('tokUnit'))}` : `0 ${escapeHtml(tr('tokUnit'))}`}
                    </span>
                </label>
            `).join('')}
        </div>

        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-field-label" style="margin-bottom:6px">${escapeHtml(tr('tokControlsTitle'))}</div>
            <label class="afa-check-row" style="margin-bottom:8px">
                <input type="checkbox" data-tok-compact="1" ${settings.compactInjection !== false ? 'checked' : ''} />
                <span>${escapeHtml(tr('chkCompactMode'))}</span>
            </label>
            <div class="afa-grid-2">
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldOutletCap'))}</span>
                    <input type="number" min="0" max="4000" step="50" class="afa-input" data-tok-cap="1" value="${settings.maxOutletTokens ?? 650}" />
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">${escapeHtml(tr('fieldMaxKnows'))}</span>
                    <input type="number" min="1" max="20" class="afa-input" data-tok-knows="1" value="${settings.maxKnowsPerChar ?? 6}" />
                </div>
            </div>
            <div class="afa-field" style="margin-top:6px">
                <span class="afa-field-label">${escapeHtml(tr('fieldPulseEvery'))}</span>
                <select class="afa-select" data-tok-cadence="1">
                    <option value="1" ${(Number(settings.autoPulseInterval) || 1) === 1 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery1'))}</option>
                    <option value="2" ${Number(settings.autoPulseInterval) === 2 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery2'))}</option>
                    <option value="3" ${Number(settings.autoPulseInterval) === 3 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery3'))}</option>
                    <option value="5" ${Number(settings.autoPulseInterval) === 5 ? 'selected' : ''}>${escapeHtml(tr('pulseEvery5'))}</option>
                </select>
            </div>
        </div>

        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-entry-top">
                <span class="afa-field-label" style="margin:0">${escapeHtml(tr('fieldCustomInjection'))} ${helpIcon('custom_injection')}</span>
                <span class="afa-entry-meta">⚡ ${bd.sections.custom?.tokens || 0} ${escapeHtml(tr('tokUnit'))}</span>
            </div>
            <div class="afa-sub-line" style="font-size:11.5px;opacity:0.74;margin:2px 0 6px">${escapeHtml(tr('customInjectionHint'))}</div>
            <textarea class="afa-textarea" rows="4" data-tok-custom="1" placeholder="${escapeHtml(tr('phCustomInjection'))}" spellcheck="false">${escapeHtml(String(settings.customInjection || ''))}</textarea>
        </div>

        <pre class="afa-code-block" style="max-height:190px">${escapeHtml(bd.text || tr('previewEmpty'))}</pre>
    `;
}

/** Applies one control of the token window to the settings. Returns false for anything that is not one. */
function applyTokenWindowControl(t) {
    if (!t) return false;
    const s = getSettings();
    const d = t.dataset || {};
    if (d.tokSec) {
        s.outletSections[d.tokSec] = Boolean(t.checked);
    } else if (d.tokCompact) {
        s.compactInjection = Boolean(t.checked);
    } else if (d.tokCap) {
        s.maxOutletTokens = Math.max(0, Math.min(4000, Number(t.value) || 0));
    } else if (d.tokKnows) {
        s.maxKnowsPerChar = Math.max(1, Math.min(20, Number(t.value) || 6));
    } else if (d.tokCadence) {
        s.autoPulseInterval = Math.max(1, Number(t.value) || 1);
    } else if (d.tokCustom) {
        s.customInjection = String(t.value || '').slice(0, 2400);
    } else {
        return false;
    }
    return true;
}

/** A switch or a number in the token window changed: apply it and repaint the window so the numbers follow. */
function handleTokenWindowChange(e) {
    if (!applyTokenWindowControl(e?.target)) return;
    saveSettings();
    refreshPromptInjection();
    syncSettingsInputs();
    renderTokenWindow();
    refreshHeaderTokenPillDOM();
}

/** Typing in the author-notes field: the setting follows every keystroke, but the window is not repainted under the cursor. */
function handleTokenWindowInput(e) {
    const t = e?.target;
    if (!t?.dataset?.tokCustom) return;
    applyTokenWindowControl(t);
    saveSettings();
    refreshPromptInjection();
    refreshHeaderTokenPillDOM();
}

/* ================= Scene / Brief Editors (v1.10.0) ================= */

/** Structured date & time editor: Day / clock / part-of-day, instead of one long string. */
async function openChronologyEditor() {
    const state = getStoryState();
    const parsed = parseChronology(state.scene.dateTime);

    const bodyHtml = `
        <div class="afa-grid-2">
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('chronoFieldDate'))}</span>
                <input type="text" name="date" class="afa-input" value="${escapeHtml(parsed.date)}" placeholder="${escapeHtml(tr('phChronoDate'))}" />
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('chronoFieldTime'))}</span>
                <input type="text" name="time" class="afa-input" value="${escapeHtml(parsed.time)}" placeholder="07:15" inputmode="numeric" />
            </div>
        </div>
        <div class="afa-grid-2">
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('chronoFieldPart'))}</span>
                <select name="part" class="afa-select">
                    ${DAY_PART_KEYS.map((k) => `<option value="${escapeHtml(k === '' ? '' : tr(`dayPart_${k}`))}" ${(parsed.part || '') === (k === '' ? '' : tr(`dayPart_${k}`)) ? 'selected' : ''}>${escapeHtml(k === '' ? tr('chronoPartNone') : tr(`dayPart_${k}`))}</option>`).join('')}
                </select>
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('chronoFieldExtra'))}</span>
                <input type="text" name="extra" class="afa-input" value="${escapeHtml(parsed.extra)}" placeholder="${escapeHtml(tr('phChronoExtra'))}" />
            </div>
        </div>
        <div class="afa-sub-line" style="font-size:11.8px;opacity:0.75">${escapeHtml(tr('chronoEditorHint'))}</div>
        <div class="afa-psyche-card" style="padding:8px 10px">
            <span class="afa-field-label">${escapeHtml(tr('chronoPreview'))}</span>
            <div id="afa_chrono_preview" class="afa-chrono-chip" style="margin-top:4px">🕰 ${escapeHtml(composeChronology(parsed) || tr('chronoPreviewEmpty'))}</div>
        </div>
    `;

    const sheet = document.getElementById('afa_sheet');
    const onInput = () => {
        const read = (name) => String(sheet.querySelector?.(`[name="${name}"]`)?.value || '').trim();
        const preview = sheet.querySelector?.('#afa_chrono_preview');
        if (preview) {
            preview.textContent = `🕰 ${composeChronology({ date: read('date'), time: read('time'), part: read('part'), extra: read('extra') }) || tr('chronoPreviewEmpty')}`;
        }
    };
    sheet?.addEventListener?.('input', onInput);
    sheet?.addEventListener?.('change', onInput);

    try {
        const res = await openSheet({
            title: tr('modalChronology'),
            bodyHtml,
            confirmLabel: tr('btnSave'),
        });
        if (!res) return null;

        const composed = composeChronology({
            date: String(res.date || '').trim(),
            time: String(res.time || '').trim(),
            part: String(res.part || '').trim(),
            extra: String(res.extra || '').trim(),
        });
        const current = getStoryState();
        if (!current.scene.lockDateTime) {
            current.scene.dateTime = composed;
        } else {
            notify('info', tr('toastFieldLocked'));
            return null;
        }
        await saveStoryState(current);
        refreshPromptInjection();
        updateWindowStatusLine();
        notify('success', tr('toastChronoUpdated', { value: composed || '—' }));
        return composed;
    } finally {
        sheet?.removeEventListener?.('input', onInput);
        sheet?.removeEventListener?.('change', onInput);
    }
}

/** Manual editor for the Stage Cue — including a fully hand-written one. */
async function openBriefEditor() {
    const state = getStoryState();
    const brief = state.activeBrief || { mode: 'breathe' };
    const arcs = state.chronicle?.threads || [];

    const modeOptions = BRIEF_MODES.map((m) => `<option value="${m}" ${(brief.mode || 'breathe') === m ? 'selected' : ''}>${escapeHtml(tr(`briefMode_${m}`))}</option>`).join('');

    const bodyHtml = `
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('briefFieldMode'))}</span>
            <select name="mode" class="afa-select">${modeOptions}</select>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('briefFieldTarget'))}</span>
            <select name="target" class="afa-select">
                <option value="">${escapeHtml(tr('briefNoTarget'))}</option>
                ${arcs.filter((t) => t.status !== 'resolved').map((t) => `<option value="${escapeHtml(t.id)}" ${brief.targetThreadId === t.id ? 'selected' : ''}>${escapeHtml(t.title || tr('unnamedArc'))}</option>`).join('')}
            </select>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('briefFieldInstruction'))}</span>
            <textarea name="instruction" class="afa-textarea" rows="5" placeholder="${escapeHtml(tr('phBriefInstruction'))}">${escapeHtml(brief.writerInstruction || '')}</textarea>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('labelOpportunityWindow'))}</span>
            <input type="text" name="window" class="afa-input" value="${escapeHtml(brief.opportunityWindow || '')}" placeholder="${escapeHtml(tr('phBriefWindow'))}" />
        </div>
        <div class="afa-sub-line" style="font-size:11.8px;opacity:0.75">${escapeHtml(tr('briefEditorHint'))}</div>
    `;

    const res = await openSheet({
        title: tr('modalEditBrief'),
        bodyHtml,
        confirmLabel: tr('btnSave'),
    });
    if (!res) return null;

    const current = getStoryState();
    const mode = BRIEF_MODES.includes(res.mode) ? res.mode : 'breathe';
    const target = arcs.some((t) => t.id === res.target) ? res.target : null;
    current.activeBrief = {
        mode,
        targetThreadId: target,
        writerInstruction: String(res.instruction || '').trim(),
        opportunityWindow: String(res.window || '').trim(),
        generatedAtScene: current.scene?.sceneNumber || 1,
        source: 'manual',
        updatedAt: Date.now(),
    };
    await saveStoryState(current);
    refreshPromptInjection();
    notify('success', tr('toastBriefSaved'));
    return current.activeBrief;
}

/* ---- Modal editors for the read-only Scene tab (v1.11.0) ------------------- */

const STORY_TYPES = ['Character-driven', 'Detective', 'Political', 'Adventure', 'World-driven', 'Other'];

let lastSceneBrief = '';

/**
 * The same drafting table as the inline card, but reachable in one click from anywhere in the scene tab.
 * Generating closes the sheet and drops the drafts straight into the tab.
 */
async function openSceneDraftModal() {
    const bodyHtml = `
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldSceneBrief'))} ${helpIcon('scene_draft')}</span>
            <textarea name="brief" class="afa-textarea" rows="4" placeholder="${escapeHtml(tr('phSceneBrief'))}">${escapeHtml(lastSceneBrief)}</textarea>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldSceneDraftCount'))}</span>
            <select name="count" class="afa-select">
                <option value="1">${escapeHtml(tr('sceneDraftCount1'))}</option>
                <option value="3">${escapeHtml(tr('sceneDraftCount3'))}</option>
            </select>
        </div>
        <div class="afa-sub-line" style="font-size:11.8px;opacity:0.75">${escapeHtml(tr('sceneDraftHint'))}</div>
    `;

    const res = await openSheet({
        title: tr('sceneDraftModalTitle'),
        bodyHtml,
        confirmLabel: tr('btnDraftScene'),
    });
    if (!res) return null;

    lastSceneBrief = String(res.brief || '').trim();
    const count = Number(res.count) === 3 ? 3 : 1;
    try {
        const drafts = await sceneDraftWorker({ brief: lastSceneBrief, count });
        activeTab = 'scene';
        renderDrawer();
        notify('success', tr('toastSceneDraftReady', { count: drafts.length }));
        return drafts;
    } catch (err) {
        notify('error', err?.message || String(err));
        return null;
    }
}

async function openSceneFieldsEditor() {
    const state = getStoryState();
    const sc = state.scene || {};
    const storyType = state.chronicle?.storyType || STORY_TYPES[0];

    const bodyHtml = `
        <div class="afa-grid-2">
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldSceneNumber'))}</span>
                <input type="number" min="1" max="99" name="sceneNumber" class="afa-input" value="${Number(sc.sceneNumber) || 1}" />
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldGenreFocus'))}</span>
                <select name="storyType" class="afa-select">
                    ${STORY_TYPES.map((st) => `<option value="${escapeHtml(st)}" ${storyType === st ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldLocation'))} ${sc.lockLocation ? '🔒' : ''}</span>
            <textarea name="location" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phLocation'))}" ${sc.lockLocation ? 'disabled' : ''}>${escapeHtml(sc.location || '')}</textarea>
            ${sc.lockLocation ? `<div class="afa-sub-line" style="font-size:11.4px;opacity:0.7">${escapeHtml(tr('lockedFieldNote'))}</div>` : ''}
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldAtmosphere'))}</span>
            <textarea name="atmosphere" class="afa-textarea afa-textarea-compact" rows="3" placeholder="${escapeHtml(tr('phAtmosphere'))}">${escapeHtml(sc.atmosphere || '')}</textarea>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldSceneMoodTags'))}</span>
            <textarea name="sceneNotes" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phSceneNotes'))}">${escapeHtml(sc.sceneNotes || '')}</textarea>
        </div>
        <div class="afa-sub-line" style="font-size:11.8px;opacity:0.75">${escapeHtml(tr('sceneEditorHint'))}</div>
    `;

    const res = await openSheet({ title: tr('modalEditScene'), bodyHtml, confirmLabel: tr('btnSave') });
    if (!res) return null;

    const cur = getStoryState();
    const num = Math.max(1, Math.min(99, parseInt(res.sceneNumber, 10) || Number(cur.scene.sceneNumber) || 1));
    cur.scene.sceneNumber = num;
    if (!cur.scene.lockLocation) cur.scene.location = String(res.location || '').trim();
    cur.scene.atmosphere = String(res.atmosphere || '').trim();
    cur.scene.sceneNotes = String(res.sceneNotes || '').trim();
    if (STORY_TYPES.includes(res.storyType)) cur.chronicle.storyType = res.storyType;

    await saveStoryState(cur);
    refreshPromptInjection();
    updateWindowStatusLine();
    notify('success', tr('toastSceneUpdated'));
    return cur.scene;
}

async function openCastItemEditor(idx = null) {
    const state = getStoryState();
    state.scene.presentCharacters = Array.isArray(state.scene.presentCharacters) ? state.scene.presentCharacters : [];
    const existing = (idx !== null && idx >= 0) ? state.scene.presentCharacters[idx] : null;

    const bodyHtml = `
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldCastName'))}</span>
            <input type="text" name="name" class="afa-input" value="${escapeHtml(existing?.name || '')}" placeholder="${escapeHtml(tr('phCastName'))}" />
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldCastStatus'))}</span>
            <textarea name="status" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phCastStatus'))}">${escapeHtml(existing?.status || '')}</textarea>
        </div>
        <div class="afa-grid-2">
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldCastCondition'))}</span>
                <input type="text" name="condition" class="afa-input" value="${escapeHtml(existing?.condition || '')}" placeholder="${escapeHtml(tr('phCastCondition'))}" />
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldCastNotes'))}</span>
                <input type="text" name="notes" class="afa-input" value="${escapeHtml(existing?.notes || '')}" placeholder="${escapeHtml(tr('phCastNotes'))}" />
            </div>
        </div>
    `;

    const res = await openSheet({
        title: existing ? tr('modalEditCast', { name: existing.name || tr('castUnnamed') }) : tr('modalNewCast'),
        bodyHtml,
        confirmLabel: tr('btnSave'),
    });
    if (!res || !String(res.name || '').trim()) return null;

    const entry = {
        name: String(res.name).trim(),
        status: String(res.status || '').trim(),
        condition: String(res.condition || '').trim(),
        notes: String(res.notes || '').trim(),
    };
    const cur = getStoryState();
    cur.scene.presentCharacters = Array.isArray(cur.scene.presentCharacters) ? cur.scene.presentCharacters : [];
    if (existing) cur.scene.presentCharacters[idx] = entry;
    else cur.scene.presentCharacters.push(entry);

    await saveStoryState(cur);
    refreshPromptInjection();
    updateWindowStatusLine();
    return entry;
}

async function openOffScreenItemEditor(idx = null) {
    const state = getStoryState();
    state.chronicle.offScreen = Array.isArray(state.chronicle.offScreen) ? state.chronicle.offScreen : [];
    const existing = (idx !== null && idx >= 0) ? state.chronicle.offScreen[idx] : null;

    const bodyHtml = `
        <div class="afa-grid-2">
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldOffWho'))}</span>
                <input type="text" name="who" class="afa-input" value="${escapeHtml(existing?.who || '')}" />
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldOffHeat'))}</span>
                <input type="number" min="1" max="5" name="heat" class="afa-input" value="${Number(existing?.heat) || 1}" />
            </div>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldOffDoing'))}</span>
            <textarea name="doing" class="afa-textarea afa-textarea-compact" rows="3">${escapeHtml(existing?.doing || '')}</textarea>
        </div>
        <div class="afa-field">
            <span class="afa-field-label">${escapeHtml(tr('fieldOffConnection'))}</span>
            <textarea name="connectionToUser" class="afa-textarea afa-textarea-compact" rows="2">${escapeHtml(existing?.connectionToUser || '')}</textarea>
        </div>
    `;

    const res = await openSheet({
        title: existing ? tr('modalEditOffStage') : tr('modalNewOffStage'),
        bodyHtml,
        confirmLabel: tr('btnSave'),
    });
    if (!res || !String(res.who || '').trim()) return null;

    const cur = getStoryState();
    cur.chronicle.offScreen = Array.isArray(cur.chronicle.offScreen) ? cur.chronicle.offScreen : [];
    if (!existing && cur.chronicle.offScreen.length >= 2) {
        notify('info', tr('toastOffScreenLimit'));
        return null;
    }
    const entry = {
        id: existing?.id || uid('off'),
        who: String(res.who).trim(),
        doing: String(res.doing || '').trim(),
        connectionToUser: String(res.connectionToUser || '').trim(),
        heat: Math.max(1, Math.min(5, parseInt(res.heat, 10) || 1)),
    };
    if (existing) cur.chronicle.offScreen[idx] = entry;
    else cur.chronicle.offScreen.push(entry);

    await saveStoryState(cur);
    refreshPromptInjection();
    updateWindowStatusLine();
    return entry;
}

async function openEvidenceItemEditor(kind, idx = null) {
    const state = getStoryState();
    const isFact = kind !== 'question';
    const list = isFact ? state.chronicle.keyIntel : state.chronicle.unresolved;
    const existing = (idx !== null && idx >= 0) ? list[idx] : null;

    const bodyHtml = isFact
        ? `
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldEvidenceItem'))}</span>
                <textarea name="item" class="afa-textarea afa-textarea-compact" rows="3" placeholder="${escapeHtml(tr('phEvidenceItem'))}">${escapeHtml(existing?.item || '')}</textarea>
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldEvidenceMeaning'))}</span>
                <textarea name="meaning" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phEvidenceMeaning'))}">${escapeHtml(existing?.meaning || '')}</textarea>
            </div>
        `
        : `
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldQuestionText'))}</span>
                <textarea name="question" class="afa-textarea afa-textarea-compact" rows="3" placeholder="${escapeHtml(tr('phQuestionText'))}">${escapeHtml(existing?.question || '')}</textarea>
            </div>
            <div class="afa-field">
                <span class="afa-field-label">${escapeHtml(tr('fieldQuestionWhy'))}</span>
                <textarea name="whyItMatters" class="afa-textarea afa-textarea-compact" rows="2">${escapeHtml(existing?.whyItMatters || '')}</textarea>
            </div>
        `;

    const res = await openSheet({
        title: existing
            ? (isFact ? tr('modalEditFact') : tr('modalEditQuestion'))
            : (isFact ? tr('modalAddEvidence') : tr('modalAddQuestion')),
        bodyHtml,
        confirmLabel: tr('btnSave'),
    });
    if (!res) return null;

    const cur = getStoryState();
    if (isFact) {
        cur.chronicle.keyIntel = Array.isArray(cur.chronicle.keyIntel) ? cur.chronicle.keyIntel : [];
        const item = String(res.item || '').trim();
        if (!item) return null;
        const entry = { id: existing?.id || uid('int'), item, origin: existing?.origin || '', meaning: String(res.meaning || '').trim() };
        if (existing) cur.chronicle.keyIntel[idx] = entry;
        else cur.chronicle.keyIntel.push(entry);
    } else {
        cur.chronicle.unresolved = Array.isArray(cur.chronicle.unresolved) ? cur.chronicle.unresolved : [];
        const question = String(res.question || '').trim();
        if (!question) return null;
        const entry = { id: existing?.id || uid('unr'), question, whyItMatters: String(res.whyItMatters || '').trim() };
        if (existing) cur.chronicle.unresolved[idx] = entry;
        else cur.chronicle.unresolved.push(entry);
    }

    await saveStoryState(cur);
    refreshPromptInjection();
    updateWindowStatusLine();
    return true;
}

/* ================= Context Monitor (v1.8.1) =================
 * One place to answer three questions:
 *  1. Which chat's ledger am I looking at (and is anything foreign lying around)?
 *  2. What exactly is currently stored by the extension?
 *  3. What exactly goes into the chat prompt, and how many tokens is that?
 */

function buildContextMonitorHtml() {
    const settings = getSettings();
    const identity = getChatIdentity();
    const store = ensureChatContainer();
    const state = store?.current || createEmptyStoryState();
    const bd = getCurrentOutletBreakdown();
    const lastRun = store?.lastRun || null;
    const entries = listStoreEntries();
    const foreign = entries.filter((e) => !e.active);

    const arcs = state.chronicle?.threads || [];
    const activeArcs = arcs.filter((t) => t.status === 'active').length;
    const npcs = state.knowledgeState?.characters || [];
    const edges = state.characterWeb?.edges || [];
    const snapshots = store?.snapshots?.length || 0;
    const undoSteps = store?.undoStack?.length || 0;
    const pending = hasPendingAdvice();

    const row = (label, value, tone = '') => `
        <div class="afa-row-between" style="font-size:12.2px;padding:2px 0">
            <span style="opacity:0.72">${escapeHtml(label)}</span>
            <span class="${tone}" style="text-align:right;max-width:62%;overflow-wrap:anywhere">${escapeHtml(value)}</span>
        </div>
    `;

    const runLine = lastRun
        ? `${lastRun.ok ? '✓' : '⚠'} ${formatRunTime(lastRun.at)} · ${lastRun.ok
            ? (lastRun.summary || tr('diffNoChanges'))
            : (lastRun.error || tr('statusUpdateFailed'))}`
        : tr('ctxNeverRun');

    const lore = getLoreStats();
    const loreKindsMon = lore.kinds || { constant: 0, key: 0, vector: 0 };
    const loreContextLine = !settings.loreEnabled
        ? tr('loreStatusOff')
        : (lore.books?.length
            ? tr('loreStatusLine', {
                books: lore.books.join(', '),
                entries: lore.entries,
                tokens: lore.tokens,
                const: loreKindsMon.constant,
                key: loreKindsMon.key,
                vec: loreKindsMon.vector,
            })
            : tr('loreStatusNone'));

    const transportRows = ['pulse', 'director', 'workshop'].map((role) => {
        const w = settings.workers?.[role] || {};
        const streamFlag = resolveWorkerStreaming(role, settings);
        return `<div class="afa-row-between" style="font-size:11.8px;opacity:0.86">
            <span>${escapeHtml(tr(`ctxRole_${role}`))}</span>
            <span>${escapeHtml(String(w.connectionMode || 'active'))} · ${escapeHtml(streamFlag ? tr('streamOn') : tr('streamOff'))}</span>
        </div>`;
    }).join('');

    const dossierStats = getDossierStats({
        settings,
        userName: SillyTavern.getContext()?.name1 || 'User',
        charName: SillyTavern.getContext()?.name2 || 'Character',
    });
    const dossierAny = dossierStats.charChars + dossierStats.userChars > 0;
    const dossierRow = `<div class="afa-row-between" style="font-size:12.2px;padding:2px 0">
        <span style="opacity:0.72">${escapeHtml(tr('ctxDossier'))}</span>
        <span style="text-align:right;max-width:62%;overflow-wrap:anywhere">${escapeHtml(dossierAny
            ? tr('dossierStatusLine', { char: dossierStats.charTokens, charMax: dossierStats.charBudget, user: dossierStats.userTokens, userMax: dossierStats.userBudget })
            : tr('dossierEmpty'))}</span>
    </div>`;

    const loreRow = `<div class="afa-row-between" style="font-size:12.2px;padding:2px 0">
        <span style="opacity:0.72">${escapeHtml(tr('ctxLore'))}</span>
        <span style="text-align:right;max-width:62%;overflow-wrap:anywhere">${escapeHtml(loreContextLine)}${lore.source ? ` · ${escapeHtml(tr(`loreSource_${lore.source}`))}` : ''}</span>
    </div>`;

    const foreignHtml = foreign.length === 0
        ? `<div class="afa-sub-line" style="font-size:11.8px;opacity:0.72">${escapeHtml(tr('ctxNoForeign'))}</div>`
        : `
            ${foreign.map((e) => `
                <div class="afa-budget-breakdown-row">
                    <span style="font-size:11.8px">${escapeHtml(e.charName || '?')} · ${escapeHtml(e.chatId || e.key)}</span>
                    <span class="afa-sec-tok-badge is-zero">${escapeHtml(tr('ctxForeignMeta', { arcs: e.arcs, npcs: e.npcs, snaps: e.snapshots }))}</span>
                </div>
            `).join('')}
            <button type="button" class="afa-text-action is-danger" data-ctx-action="purge-foreign">
                🧹 ${escapeHtml(tr('ctxPurgeForeign'))}
            </button>
        `;

    return `
        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">🔗 ${escapeHtml(tr('ctxBindingTitle'))}</span>
                <span class="afa-entry-meta">${escapeHtml(tr('ctxModeLine', { mode: getModeLabel(getGenerationMode()) }))}</span>
            </div>
            ${row(tr('ctxFieldCharacter'), identity.charName || '—')}
            ${row(tr('ctxFieldChat'), identity.chatId || tr('ctxNoChatId'))}
            ${row(tr('ctxFieldKey'), getScopedKey(identity))}
            ${row(tr('ctxFieldUpdated'), state.updatedAt ? new Date(state.updatedAt).toLocaleString() : tr('ctxNeverRun'))}
            ${row(tr('ctxFieldLastRun'), runLine, lastRun?.ok ? 'afa-ok-text' : (lastRun ? 'afa-warn-text' : ''))}
        </div>

        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">📦 ${escapeHtml(tr('ctxStoredTitle'))}</span>
                <span class="afa-entry-meta">⚡ ${bd.exact ? '' : '~'}${bd.totalTokens} ${escapeHtml(tr('tokUnit'))}</span>
            </div>
            ${row(tr('ctxFieldScene'), `${tr('sceneWord')} ${toRoman(state.scene?.sceneNumber || 1)} · ${state.scene?.location || '—'}`)}
            ${row(tr('ctxFieldDateTime'), state.scene?.dateTime || '—')}
            ${row(tr('ctxFieldArcs'), tr('ctxArcsValue', { total: arcs.length, active: activeArcs }))}
            ${row(tr('ctxFieldNpcs'), String(npcs.length))}
            ${row(tr('ctxFieldEdges'), String(edges.length))}
            ${row(tr('ctxFieldSnapshots'), tr('ctxSnapshotsValue', { snaps: snapshots, undo: undoSteps }))}
            ${row(tr('ctxFieldPending'), pending ? tr('ctxPendingYes') : tr('ctxPendingNo'))}
        </div>

        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">🧠 ${escapeHtml(tr('ctxPromptTitle'))}</span>
                <span class="afa-entry-meta">${escapeHtml(tr('ctxBudgetLine', { cap: Number(settings.maxOutletTokens) || 0 }))}</span>
            </div>
            <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('ctxPromptExplain'))}</div>
            <pre class="afa-code-block" style="max-height:170px">${escapeHtml(bd.text || tr('previewEmpty'))}</pre>
            ${loreRow}
            <div class="afa-sub-line" style="font-size:11px;opacity:.65">${escapeHtml(tr('ctxLoreDifferent'))}</div>
            <div class="afa-sub-line" style="font-size:11px;opacity:.65">${escapeHtml(tr('ctxLoreWhere'))}</div>
                    ${transportRows}
        </div>

        <div class="afa-psyche-card" style="padding:10px 12px">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">🗂 ${escapeHtml(tr('ctxForeignTitle'))}</span>
                <span class="afa-entry-meta">${escapeHtml(tr('ctxForeignCount', { count: foreign.length }))}</span>
            </div>
            <div class="afa-sub-line" style="font-size:11.8px;opacity:0.78">${escapeHtml(tr('ctxForeignExplain'))}</div>
            ${foreignHtml}
        </div>

        <div class="afa-ctx-actions">
            <button type="button" class="afa-ghost-btn" data-ctx-action="refresh">↻ ${escapeHtml(tr('ctxRefresh'))}</button>
            <button type="button" class="afa-ghost-btn" data-ctx-action="clear-prompt">🧽 ${escapeHtml(tr('ctxClearPrompt'))}</button>
            <button type="button" class="afa-ghost-btn is-cancel" data-ctx-action="wipe-current">
                🧹 ${escapeHtml(tr('ctxWipeCurrent'))}
            </button>
        </div>
    `;
}

/* ================= Overlay windows: on top of the main window =================
 * Small windows of their own that open ON TOP of the main window and share one mechanism:
 * the Context Monitor (👁) and the Outlet & Token Inspector (⚡).
 *
 * Stacking. The Context Monitor used to sit at z-index 3045 while the main window sits at 3050, so
 * wherever the two overlapped the monitor disappeared behind the main window. Every overlay window
 * is stacked above the main window — in the stylesheet and again in an inline value computed from
 * the main window's own layer — and the window opened or clicked last is the topmost of them.
 *
 * Placement. With no placement of its own, a window is anchored over the main window: centred on it
 * and starting right under its header, so the header buttons stay reachable. Two anchored windows
 * cascade instead of hiding one another. Once the user drags a window, that placement is kept;
 * double-clicking its title puts it back over the main window.
 *
 * Lifetime. A window is opened by a click and closed with ✕, Esc or the same button. It is not
 * restored on reload, it closes together with the main window, and while a dialog is open in the
 * main window it steps aside and returns when the dialog closes.
 */

const OVERLAY_WINDOW_BASE_Z = 3060;         // main window: 3050
const OVERLAY_WINDOW_Z_GAP = 10;
const OVERLAY_WINDOW_MIN_WIDTH = 320;
const OVERLAY_WINDOW_MIN_HEIGHT = 240;
const OVERLAY_ANCHOR_GAP = 8;
const OVERLAY_CASCADE_STEP = 36;

const OVERLAY_WINDOWS = Object.freeze({
    ctx: Object.freeze({
        id: 'afa_ctx_window',
        posKey: 'ctxPos',
        sizeKey: 'ctxSize',
        handle: '.afa-ctx-drag',
        titleKey: 'ctxTitle',
        width: 430,
        height: 620,
    }),
    tok: Object.freeze({
        id: 'afa_tok_window',
        posKey: 'tokPos',
        sizeKey: 'tokSize',
        handle: '.afa-tok-drag',
        titleKey: 'modalPreviewTitle',
        width: 470,
        height: 640,
    }),
});

const overlayState = {
    ctx: { open: false, suppressed: false },
    tok: { open: false, suppressed: false },
};
/** Open windows in focus order; the last one is on top. */
let overlayStack = [];

let ctxWipeArmed = false;
let ctxRenderedFor = '';

function getOverlayElement(key) {
    const spec = OVERLAY_WINDOWS[key];
    return spec ? document.getElementById(spec.id) : null;
}

function isOverlayOpen(key) {
    return Boolean(overlayState[key]?.open);
}

function isOverlayPosKey(posKey) {
    return Object.values(OVERLAY_WINDOWS).some((spec) => spec.posKey === posKey);
}

/** The window that owns a size setting key, if any. */
function overlayKeyForSizeKey(sizeKey) {
    return Object.keys(OVERLAY_WINDOWS).find((key) => OVERLAY_WINDOWS[key].sizeKey === sizeKey) || null;
}

/** True when the user has placed a window themselves; such a placement is kept across openings. */
function hasFreeOverlayPosition(posKey, settings = null) {
    const p = (settings || getSettings())[posKey];
    return Boolean(p && p.free === true && Number.isFinite(p.left) && Number.isFinite(p.top));
}

/**
 * Geometry of a window that has no placement of its own: ON TOP of the main window.
 * Centred on it horizontally and starting just under its header, so the header stays usable, and
 * never taller than the space left below that header.
 * @param {{left:number, top:number, width:number, bottom:number}} rect  main window rectangle
 * @param {number} headerHeight height of the main window's header
 * @param {{width:number, height:number}} [viewport]
 * @param {{width:number, height:number}} [spec] the window's default size
 */
function computeOverlayAnchor(rect, headerHeight, viewport = null, spec = OVERLAY_WINDOWS.ctx) {
    const vw = Math.max(360, viewport?.width || globalThis.innerWidth || 1200);
    const vh = Math.max(360, viewport?.height || globalThis.innerHeight || 800);
    const maxWidth = Math.max(OVERLAY_WINDOW_MIN_WIDTH, rect.width - 16);
    const top = rect.top + headerHeight + OVERLAY_ANCHOR_GAP;
    const roomBelow = Math.max(OVERLAY_WINDOW_MIN_HEIGHT, rect.bottom - OVERLAY_ANCHOR_GAP - top);
    const width = Math.max(OVERLAY_WINDOW_MIN_WIDTH, Math.min(spec.width, maxWidth));
    const height = Math.max(OVERLAY_WINDOW_MIN_HEIGHT, Math.min(spec.height, Math.round(vh * 0.76), roomBelow));
    return {
        width: Math.round(width),
        height: Math.round(height),
        left: Math.round(rect.left + (rect.width - width) / 2),
        top: Math.round(top),
        maxWidth: Math.round(maxWidth),
        roomBelow: Math.round(roomBelow),
    };
}

/** The lowest layer an overlay window may take: above the main window, whatever layer it has. */
function overlayFloorZ() {
    const win = document.getElementById('afa_window');
    let mainZ = OVERLAY_WINDOW_BASE_Z - OVERLAY_WINDOW_Z_GAP;
    try {
        const computed = Number.parseInt(globalThis.getComputedStyle?.(win)?.zIndex, 10);
        if (Number.isFinite(computed)) mainZ = computed;
    } catch {
        // keep the fallback
    }
    return Math.max(OVERLAY_WINDOW_BASE_Z, mainZ + OVERLAY_WINDOW_Z_GAP);
}

/** Paints the open windows in focus order: each one a layer above the previous. */
function paintOverlayStack() {
    const floor = overlayFloorZ();
    overlayStack.forEach((key, index) => {
        const el = getOverlayElement(key);
        if (el?.style) el.style.zIndex = String(floor + index);
    });
}

/** Stacks a window above the main window and above the other open windows. */
function ensureOverlayOnTop(key) {
    const el = getOverlayElement(key);
    if (!el || !el.style || !isOverlayOpen(key)) return null;
    overlayStack = overlayStack.filter((k) => k !== key && isOverlayOpen(k));
    overlayStack.push(key);
    paintOverlayStack();
    const z = Number(el.style.zIndex);
    return Number.isFinite(z) ? z : null;
}

/**
 * Open, anchored windows in focus order: the first sits on its anchor and each following one
 * steps aside, so two windows never hide one another.
 */
function anchoredCascadeIndex(key) {
    const settings = getSettings();
    const anchored = overlayStack.filter((k) => isOverlayOpen(k) && !hasFreeOverlayPosition(OVERLAY_WINDOWS[k].posKey, settings));
    return Math.max(0, anchored.indexOf(key));
}

/**
 * Places and sizes a window: at the user's own placement when there is one, otherwise anchored
 * over the main window. Always kept inside the viewport.
 */
function applyOverlayPositions(key) {
    const spec = OVERLAY_WINDOWS[key];
    const el = getOverlayElement(key);
    const win = document.getElementById('afa_window');
    if (!spec || !el || !el.style || !win) return false;
    const s = getSettings();
    const vw = Math.max(360, globalThis.innerWidth || 1200);
    const vh = Math.max(360, globalThis.innerHeight || 800);
    const saved = s[spec.sizeKey];
    const savedW = saved && Number.isFinite(saved.width) ? Math.round(saved.width) : null;
    const savedH = saved && Number.isFinite(saved.height) ? Math.round(saved.height) : null;
    let width;
    let height;
    let left;
    let top;

    if (hasFreeOverlayPosition(spec.posKey, s)) {
        width = Math.max(OVERLAY_WINDOW_MIN_WIDTH, Math.min(vw - 16, savedW || spec.width));
        height = Math.max(OVERLAY_WINDOW_MIN_HEIGHT, Math.min(vh - 16, savedH || Math.min(spec.height, Math.round(vh * 0.76))));
        const p = clampPosition(s[spec.posKey].left, s[spec.posKey].top, width, height);
        left = p.left;
        top = p.top;
    } else {
        const rect = win.getBoundingClientRect();
        const headerHeight = win.querySelector?.('.afa-win-header')?.getBoundingClientRect?.().height || 0;
        const anchor = computeOverlayAnchor(rect, headerHeight, { width: vw, height: vh }, spec);
        width = savedW ? Math.max(OVERLAY_WINDOW_MIN_WIDTH, Math.min(anchor.maxWidth, savedW)) : anchor.width;
        height = savedH ? Math.max(OVERLAY_WINDOW_MIN_HEIGHT, Math.min(anchor.roomBelow, savedH)) : anchor.height;
        const step = anchoredCascadeIndex(key) * OVERLAY_CASCADE_STEP;
        const p = clampPosition(anchor.left + step, anchor.top + step, width, height);
        left = p.left;
        top = p.top;
    }

    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.right = 'auto';
    return true;
}

/** Double-click on a window's title: forget the dragged placement and put it back over the main window. */
function resetOverlayPosition(key) {
    const spec = OVERLAY_WINDOWS[key];
    if (!spec) return;
    getSettings()[spec.posKey] = null;
    saveSettings();
    applyOverlayPositions(key);
    repositionOpenOverlays();
}

/** Re-places every open window — after the main window or the viewport moved under them. */
function repositionOpenOverlays() {
    overlayStack.forEach((key) => {
        if (isOverlayOpen(key)) applyOverlayPositions(key);
    });
}

/** Opens or closes a window. A plain toggle: no promises, no await, nothing to get stuck on. */
function setOverlayOpen(key, open) {
    const spec = OVERLAY_WINDOWS[key];
    const state = overlayState[key];
    if (!spec || !state) return false;
    const el = getOverlayElement(key);
    if (open) {
        if (!el?.style) return false;
        const s = getSettings();
        // A window opens on top of the main window, so it never opens without it.
        if (!s.enabled || s.windowOpen === false) return false;
        state.open = true;
        state.suppressed = false;
        if (key === 'ctx') ctxWipeArmed = false;
        el.classList.remove('afa-hidden', 'afa-overlay-suppressed');
        ensureOverlayOnTop(key);
        applyOverlayPositions(key);
        renderOverlayWindow(key);
    } else {
        // Closing needs no element: the state is what counts, the page may have been rebuilt around it
        state.open = false;
        state.suppressed = false;
        if (key === 'ctx') ctxWipeArmed = false;
        el?.classList?.add('afa-hidden');
        el?.classList?.remove('afa-overlay-suppressed');
        overlayStack = overlayStack.filter((k) => k !== key);
        // The windows left open settle back onto consecutive layers
        paintOverlayStack();
    }
    updateOverlayButtons();
    return true;
}

function toggleOverlay(key) {
    return setOverlayOpen(key, !isOverlayOpen(key));
}

/** Closing the main window takes its overlay windows with it. */
function closeAllOverlays() {
    let closed = false;
    for (const key of Object.keys(OVERLAY_WINDOWS)) {
        if (isOverlayOpen(key) && setOverlayOpen(key, false)) closed = true;
    }
    return closed;
}

function renderOverlayWindow(key) {
    const spec = OVERLAY_WINDOWS[key];
    const el = getOverlayElement(key);
    if (!spec || !el) return;
    const prevScroll = el.querySelector?.('.afa-overlay-body')?.scrollTop || 0;

    el.innerHTML = `
        <div class="afa-overlay-header">
            <div class="afa-overlay-drag ${spec.handle.slice(1)}" title="${escapeHtml(tr('ctxDragHint'))}">
                <span class="afa-overlay-title">✦ ${escapeHtml(tr(spec.titleKey))} ── .✦</span>
                <span class="afa-overlay-sub">${escapeHtml(tr('ctxDetachedHint'))}</span>
            </div>
            <button type="button" class="afa-close-btn afa-overlay-close" data-overlay-close="${key}" title="${escapeHtml(tr('closeHint'))}">✕</button>
        </div>
        <div class="afa-overlay-body">${key === 'tok' ? buildTokenWindowBodyHtml() : buildContextMonitorHtml()}</div>
        <div class="afa-resize-handle" title="${escapeHtml(tr('resizeHint'))}"></div>
    `;

    if (prevScroll > 0) {
        const nextBody = el.querySelector?.('.afa-overlay-body');
        if (nextBody) nextBody.scrollTop = prevScroll;
    }
    mountFieldTokenCounters(el);
    if (key === 'ctx') {
        paintContextWipeButton();
        ctxRenderedFor = String(SillyTavern.getContext()?.chatId || '');
    } else {
        repaintTokenWindowWhenExact();
    }
}

/** Until the exact count arrives the window shows an estimate; repaint it once the real number is in. */
function repaintTokenWindowWhenExact() {
    const bd = getCurrentOutletBreakdown();
    if (bd.exact || !bd.text) return;
    scheduleExactTokenRefresh(bd.text, () => {
        const el = getOverlayElement('tok');
        if (!isOverlayOpen('tok') || !el || el.classList?.contains?.('afa-overlay-suppressed')) return;
        const body = el.querySelector?.('.afa-overlay-body');
        if (body) body.innerHTML = buildTokenWindowBodyHtml();
        mountFieldTokenCounters(el);
    });
}

/** While a dialog is open in the main window the overlay windows step aside, and return when it closes. */
function syncOverlaySuppression() {
    const sheet = document.getElementById('afa_sheet');
    const dialogOpen = Boolean(sheet) && !sheet.classList.contains('afa-hidden');
    for (const key of Object.keys(overlayState)) {
        overlayState[key].suppressed = dialogOpen && overlayState[key].open;
        getOverlayElement(key)?.classList?.toggle('afa-overlay-suppressed', overlayState[key].suppressed);
    }
}

/** The window Esc should close: the topmost open one, unless a dialog in the main window takes precedence. */
function topmostOverlayKey() {
    for (let i = overlayStack.length - 1; i >= 0; i -= 1) {
        const key = overlayStack[i];
        if (isOverlayOpen(key) && !overlayState[key].suppressed) return key;
    }
    return null;
}

/** Highlights the header buttons of the windows that are open. */
function updateOverlayButtons() {
    const win = document.getElementById('afa_window');
    if (!win?.querySelector) return;
    const toggle = (selector, active) => {
        const btn = win.querySelector(selector);
        if (btn?.classList?.toggle) btn.classList.toggle('is-active', active);
    };
    toggle('[data-action="toggle-context-monitor"]', isOverlayOpen('ctx'));
    toggle('[data-action="open-token-budget"]', isOverlayOpen('tok'));
}

/* ---- The Context Monitor (👁) ------------------------------------------------ */

function isContextWindowOpen() {
    return isOverlayOpen('ctx');
}

function setContextWindowOpen(open) {
    return setOverlayOpen('ctx', open);
}

function toggleContextWindow() {
    return toggleOverlay('ctx');
}

function renderContextWindow() {
    renderOverlayWindow('ctx');
}

/**
 * A chat switch, or a reload that resolves the chat late, must not leave the monitor describing the
 * previous chat. It is re-rendered once the chat really changed — and only then.
 */
function refreshContextWindowIfStale() {
    if (!isContextWindowOpen()) return;
    const chatId = String(SillyTavern.getContext()?.chatId || '');
    if (chatId === ctxRenderedFor) return;
    renderContextWindow();
}

function paintContextWipeButton() {
    const el = getOverlayElement('ctx');
    const btn = el?.querySelector?.('[data-ctx-action="wipe-current"]');
    if (!btn) return;
    btn.textContent = ctxWipeArmed ? `⚠ ${tr('ctxWipeConfirm')}` : `🧹 ${tr('ctxWipeCurrent')}`;
    btn.classList.toggle('is-armed', ctxWipeArmed);
}

function hasFreeContextPosition(settings = null) {
    return hasFreeOverlayPosition(OVERLAY_WINDOWS.ctx.posKey, settings);
}

function resetContextWindowPosition() {
    resetOverlayPosition('ctx');
}

function syncContextWindowSuppression() {
    syncOverlaySuppression();
}

function setContextWindowSuppressed(suppressed) {
    const state = overlayState.ctx;
    state.suppressed = Boolean(suppressed) && state.open;
    getOverlayElement('ctx')?.classList?.toggle('afa-overlay-suppressed', state.suppressed);
}

/* ---- The Outlet & Token Inspector (⚡) --------------------------------------- */

function isTokenWindowOpen() {
    return isOverlayOpen('tok');
}

function setTokenWindowOpen(open) {
    return setOverlayOpen('tok', open);
}

function toggleTokenWindow() {
    return toggleOverlay('tok');
}

function renderTokenWindow() {
    renderOverlayWindow('tok');
}

/** The window's own buttons and fields: click, close, Esc, drag and the live settings. */
function mountOverlayWindows() {
    for (const [key, spec] of Object.entries(OVERLAY_WINDOWS)) {
        if (document.getElementById(spec.id)) continue;
        const el = document.createElement('div');
        el.id = spec.id;
        el.className = 'afa-overlay-window afa-hidden';
        document.body.appendChild(el);

        attachDraggable(el, spec.handle, spec.posKey, null);
        attachResizable(el, spec.sizeKey, spec.posKey);

        if (typeof el.addEventListener !== 'function') continue;
        // Clicking a window puts it back on top, of the main window and of the other window
        el.addEventListener('pointerdown', () => ensureOverlayOnTop(key));
        el.addEventListener('click', (e) => {
            if (e.target?.closest?.('[data-overlay-close]')) {
                setOverlayOpen(key, false);
                return;
            }
            if (key !== 'ctx') return;
            const btn = e.target?.closest?.('[data-ctx-action]');
            if (!btn) return;
            e.preventDefault();
            handleContextAction(btn.dataset.ctxAction);
        });
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setOverlayOpen(key, false);
            }
        });
        el.addEventListener('dblclick', (e) => {
            if (!e.target?.closest?.(spec.handle)) return;
            e.preventDefault();
            e.stopPropagation();
            resetOverlayPosition(key);
        });
        if (key === 'tok') {
            el.addEventListener('change', handleTokenWindowChange);
            el.addEventListener('input', handleTokenWindowInput);
        }
    }
}

/**
 * Remembers where a floating element was left. An overlay window marks its placement as the user's
 * own (`free: true`); only such a placement overrides the default position over the main window, and
 * placements saved by older versions (which have no mark) are not mistaken for it.
 */
function rememberFloatingPosition(settings, key, rect) {
    settings[key] = {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        ...(isOverlayPosKey(key) ? { free: true } : {}),
    };
}

async function handleContextAction(action) {
    if (action !== 'wipe-current') ctxWipeArmed = false;

    if (action === 'refresh') {
        renderContextWindow();
        return;
    }

    if (action === 'clear-prompt') {
        clearWiOutletBuffer();
        clearDepthExtensionPrompt();
        refreshPromptInjection();
        notify('success', tr('toastPromptCleared'));
        renderContextWindow();
        renderDrawer();
        return;
    }

    if (action === 'purge-foreign') {
        const removed = purgeForeignStores();
        notify(removed > 0 ? 'success' : 'info', tr('toastForeignPurged', { count: removed }));
        renderContextWindow();
        return;
    }

    if (action === 'wipe-current') {
        // Two clicks: the first only arms the button, the second really wipes this chat's ledger.
        if (!ctxWipeArmed) {
            ctxWipeArmed = true;
            paintContextWipeButton();
            return;
        }
        cancelCurrentGeneration({ silent: true });
        wipeCurrentContainer();
        clearWiOutletBuffer();
        clearDepthExtensionPrompt();
        clearPendingAdvice();
        lastAutoProcessedKey = '';
        refreshPromptInjection();
        notify('success', tr('toastChatLedgerWiped'));
        ctxWipeArmed = false;
        // The monitor stays open and shows the wiped state; the main window repaints independently.
        renderContextWindow();
        renderDrawer();
        updatePillContent();
    }
}

/* ================= Event Delegation & In-Window Actions ================= */

async function handleWindowChange(e) {
    const target = e.target;
    if (!target) return;
    const idx = target.dataset?.idx !== undefined ? Number(target.dataset.idx) : -1;

    if (target.dataset?.sceneField) {
        const state = getStoryState();
        state.scene[target.dataset.sceneField] = target.value;
        await saveStoryState(state);
        refreshPromptInjection();
        updateWindowStatusLine();
        if (target.dataset.sceneField === 'dateTime') renderDrawer();
        return;
    }

    if (target.dataset?.sceneNumber) {
        const state = getStoryState();
        const next = Math.max(1, Math.min(99, Number(target.value) || 1));
        state.scene.sceneNumber = next;
        await saveStoryState(state);
        refreshPromptInjection();
        renderDrawer();
        return;
    }

    if (target.dataset?.chronicleField) {
        const state = getStoryState();
        state.chronicle[target.dataset.chronicleField] = target.value;
        await saveStoryState(state);
        refreshPromptInjection();
        return;
    }

    if (target.dataset?.castField && idx >= 0) {
        const state = getStoryState();
        const entry = state.scene.presentCharacters?.[idx];
        if (entry) {
            entry[target.dataset.castField] = String(target.value || '').trim();
            await saveStoryState(state);
            refreshPromptInjection();
        }
        return;
    }

    if (target.dataset?.offField && idx >= 0) {
        const state = getStoryState();
        const entry = state.chronicle.offScreen?.[idx];
        if (entry) {
            const field = target.dataset.offField;
            entry[field] = field === 'heat' ? Math.max(1, Math.min(5, Number(target.value) || 1)) : String(target.value || '').trim();
            await saveStoryState(state);
            refreshPromptInjection();
            if (field === 'heat') renderDrawer();
        }
        return;
    }

    if (target.dataset?.intelField && idx >= 0) {
        const state = getStoryState();
        const entry = state.chronicle.keyIntel?.[idx];
        if (entry) {
            entry[target.dataset.intelField] = String(target.value || '').trim();
            await saveStoryState(state);
            refreshPromptInjection();
        }
        return;
    }

    if (target.dataset?.unresolvedField && idx >= 0) {
        const state = getStoryState();
        const entry = state.chronicle.unresolved?.[idx];
        if (entry) {
            entry[target.dataset.unresolvedField] = String(target.value || '').trim();
            await saveStoryState(state);
            refreshPromptInjection();
        }
    }
}

async function handleWindowClick(e) {
    if (e.target?.closest?.('[data-afa-tip]')) return;

    const tabBtn = e.target?.closest?.('[data-tab]');
    if (tabBtn) {
        activeTab = tabBtn.dataset.tab;
        renderDrawer();
        return;
    }

    const actionEl = e.target?.closest?.('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;
    const idx = actionEl.dataset.idx !== undefined ? Number(actionEl.dataset.idx) : -1;

    const settings = getSettings();
    const state = getStoryState();

    switch (action) {
        case 'close-window': {
            setWindowOpen(false);
            break;
        }

        case 'open-ext-settings': {
            openExtensionsSettingsDrawer('api');
            break;
        }

        case 'cancel-generation': {
            cancelCurrentGeneration();
            renderDrawer();
            break;
        }

        case 'toggle-context-monitor': {
            // One click opens the monitor over this window; the next click closes it.
            if (!toggleContextWindow()) {
                notify('warning', tr('toastDisabled'));
            }
            break;
        }

        case 'toggle-lang': {
            settings.uiLanguage = getUiLang() === 'en' ? 'ru' : 'en';
            saveSettings();
            syncSettingsInputs();
            renderDrawer();
            updatePillContent();
            break;
        }

        case 'toggle-shield': {
            settings.spoilerShield = !settings.spoilerShield;
            saveSettings();
            renderDrawer();
            break;
        }

        case 'cycle-generation-mode': {
            const order = ['auto', 'manual', 'off'];
            const cur = getGenerationMode();
            settings.generationMode = order[(order.indexOf(cur) + 1) % order.length];
            saveSettings();
            if (settings.generationMode !== 'manual') clearPendingAdvice();
            renderDrawer();
            notify('info', tr('toastModeChanged', { mode: getModeLabel(settings.generationMode) }));
            break;
        }

        case 'run-pending-advice': {
            await runPulseCycle({ manual: true, scope: 'all' });
            clearPendingAdvice();
            renderDrawer();
            break;
        }

        case 'run-pulse': {
            await runPulseCycle({ manual: true, scope: 'all' });
            renderDrawer();
            break;
        }

        case 'run-pulse-cast': {
            await runPulseCycle({ manual: true, scope: 'cast' });
            renderDrawer();
            break;
        }

        case 'run-pulse-scene': {
            await runPulseCycle({ manual: true, scope: 'scene' });
            renderDrawer();
            break;
        }

        case 'undo-state': {
            const restored = await undoStoryState();
            if (restored) {
                refreshPromptInjection();
                renderDrawer();
                notify('info', tr('toastUndone'));
            }
            break;
        }

        case 'toggle-lock-datetime': {
            state.scene.lockDateTime = !state.scene.lockDateTime;
            await saveStoryState(state);
            renderDrawer();
            break;
        }

        case 'toggle-lock-location': {
            state.scene.lockLocation = !state.scene.lockLocation;
            await saveStoryState(state);
            renderDrawer();
            break;
        }

        case 'run-director':
        case 'run-arcs-director': {
            await runDirectorOnly(tr('reasonManualDirector'));
            renderDrawer();
            updatePillContent();
            break;
        }

        case 'cycle-pacing': {
            const order = [null, 'drift', 'arc', 'aftermath'];
            const cur = state.scene.pacingOverride ?? null;
            const next = order[(order.indexOf(cur) + 1) % order.length];
            state.scene.pacingOverride = next;
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'force-breathe': {
            state.activeBrief = {
                mode: 'breathe',
                targetThreadId: null,
                writerInstruction: '',
                opportunityWindow: '',
                generatedAtScene: state.scene.sceneNumber || 1,
            };
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'new-thread':
        case 'edit-thread': {
            const existing = action === 'edit-thread'
                ? state.chronicle.threads.find((t) => t.id === id)
                : null;
            const phaseKeys = ['dormant', 'seed', 'pressure', 'ready', 'resolved'];
            const res = await openSheet({
                title: existing ? tr('modalEditArc') : tr('modalNewArc'),
                bodyHtml: `
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldArcTitle'))}</span>
                        <input type="text" name="title" class="afa-input" value="${escapeHtml(existing?.title || '')}" placeholder="${escapeHtml(tr('phArcTitle'))}" />
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldSecretPayoff'))}</span>
                        <textarea name="secretPayoff" class="afa-textarea" rows="2" placeholder="${escapeHtml(tr('phSecretPayoff'))}">${escapeHtml(existing?.secretPayoff || '')}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCurrentCue'))}</span>
                        <textarea name="clue" class="afa-textarea" rows="2" placeholder="${escapeHtml(tr('phCurrentCue'))}">${escapeHtml(existing?.currentBreadcrumb?.clue || '')}</textarea>
                    </div>
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldOppWindowShort'))}</span>
                            <textarea name="opportunityWindow" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phOppWindowShort'))}">${escapeHtml(existing?.currentBreadcrumb?.opportunityWindow || '')}</textarea>
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldPayoffWindowShort'))}</span>
                            <textarea name="payoffWindow" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phPayoffWindowShort'))}">${escapeHtml(existing?.payoffWindow || '')}</textarea>
                        </div>
                    </div>
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldPhase'))}</span>
                            <select name="phase" class="afa-select">
                                ${phaseKeys.map((k) => `<option value="${k}" ${(existing?.phase || 'seed') === k ? 'selected' : ''}>${escapeHtml(getPhaseLabel(k))}</option>`).join('')}
                            </select>
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldRequiredSetups'))}</span>
                            <input type="number" name="requiredSeeds" min="1" max="8" class="afa-input" value="${existing?.requiredSeeds ?? settings.defaultRequiredSeeds ?? 2}" />
                        </div>
                    </div>
                    <label class="afa-check-row">
                        <input type="checkbox" name="makeBrief" ${!existing ? 'checked' : ''} />
                        <span>${escapeHtml(tr('chkMakeActiveBrief'))}</span>
                    </label>
                `,
            });
            if (!res || !String(res.title || '').trim()) break;

            if (existing) {
                existing.title = res.title.trim();
                existing.secretPayoff = String(res.secretPayoff || '').trim();
                existing.phase = res.phase || existing.phase;
                existing.requiredSeeds = Math.max(1, Math.min(8, Number(res.requiredSeeds) || 2));
                existing.currentBreadcrumb = {
                    clue: String(res.clue || '').trim(),
                    opportunityWindow: String(res.opportunityWindow || '').trim(),
                };
                existing.payoffWindow = String(res.payoffWindow || '').trim();
                // Changed by hand: a rollback of the ledger keeps this version
                existing.userEditedAt = Date.now();
                if (res.makeBrief && (existing.currentBreadcrumb.clue || existing.phase === 'ready')) {
                    state.activeBrief = {
                        mode: existing.phase === 'ready' ? 'payoff' : 'seed',
                        targetThreadId: existing.id,
                        writerInstruction: existing.phase === 'ready' ? existing.secretPayoff : existing.currentBreadcrumb.clue,
                        opportunityWindow: existing.phase === 'ready' ? existing.payoffWindow : existing.currentBreadcrumb.opportunityWindow,
                        generatedAtScene: state.scene.sceneNumber || 1,
                    };
                }
            } else {
                // A user re-creating an arc with a previously deleted title means "bring it back".
                clearArcTombstone(null, res.title.trim());
                const created = {
                    id: uid('arc'),
                    title: res.title.trim(),
                    publicHint: res.title.trim(),
                    origin: 'user',
                    spoilerHidden: false,
                    status: 'active',
                    phase: res.phase || 'seed',
                    secretPayoff: String(res.secretPayoff || '').trim(),
                    requiredSeeds: Math.max(1, Math.min(8, Number(res.requiredSeeds) || 2)),
                    plantedBreadcrumbs: [],
                    lastPlantedScene: 0,
                    currentBreadcrumb: {
                        clue: String(res.clue || '').trim(),
                        opportunityWindow: String(res.opportunityWindow || '').trim(),
                    },
                    payoffWindow: String(res.payoffWindow || '').trim(),
                    lastShift: 'Created manually',
                    userEditedAt: Date.now(),
                };
                state.chronicle.threads.push(created);
                if (res.makeBrief && created.currentBreadcrumb.clue) {
                    state.activeBrief = {
                        mode: 'seed',
                        targetThreadId: created.id,
                        writerInstruction: created.currentBreadcrumb.clue,
                        opportunityWindow: created.currentBreadcrumb.opportunityWindow,
                        generatedAtScene: state.scene.sceneNumber || 1,
                    };
                }
            }
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'toggle-thread-pause': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                t.status = t.status === 'paused' ? 'active' : 'paused';
                t.userEditedAt = Date.now();
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'manual-plant-seed': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                const roman = toRoman(state.scene.sceneNumber || 1);
                const res = await openSheet({
                    title: tr('modalMarkSetupTitle'),
                    bodyHtml: `
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldMarkSetupPrompt', { roman }))}</span>
                            <textarea name="detail" class="afa-textarea afa-textarea-compact" rows="2">${escapeHtml(t.currentBreadcrumb?.clue || tr('defaultManualSetup'))}</textarea>
                        </div>
                    `,
                });
                if (!res) break;
                t.plantedBreadcrumbs.push({
                    sceneNumber: state.scene.sceneNumber || 1,
                    detail: String(res.detail || tr('defaultManualSetup')).trim(),
                    mesId: state.lastProcessedMesId,
                });
                t.lastPlantedScene = state.scene.sceneNumber || 1;
                t.userEditedAt = Date.now();
                if (t.plantedBreadcrumbs.length >= (t.requiredSeeds || 2)) {
                    t.phase = 'ready';
                } else if (t.phase === 'dormant') {
                    t.phase = 'seed';
                }
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'ignite-thread': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                while (t.plantedBreadcrumbs.length < (t.requiredSeeds || 1)) {
                    t.plantedBreadcrumbs.push({
                        sceneNumber: state.scene.sceneNumber || 1,
                        detail: 'Primed directly by co-author',
                        mesId: state.lastProcessedMesId,
                    });
                }
                t.phase = 'ready';
                t.spoilerHidden = false;
                t.userEditedAt = Date.now();
                state.activeBrief = {
                    mode: 'payoff',
                    targetThreadId: t.id,
                    writerInstruction: t.secretPayoff || t.title,
                    opportunityWindow: t.payoffWindow || 'At the next dramatically earned moment on stage',
                    generatedAtScene: state.scene.sceneNumber || 1,
                };
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
                notify('info', tr('toastPayoffUnlocked', { title: t.title }));
            }
            break;
        }

        case 'resolve-thread': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                t.status = 'resolved';
                t.phase = 'resolved';
                t.spoilerHidden = false;
                t.userEditedAt = Date.now();
                if (state.activeBrief?.targetThreadId === t.id) {
                    state.activeBrief = { mode: 'breathe', targetThreadId: null, writerInstruction: '', opportunityWindow: '', generatedAtScene: state.scene.sceneNumber || 1 };
                }
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'reopen-thread': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                t.status = 'active';
                t.phase = t.plantedBreadcrumbs.length >= (t.requiredSeeds || 2) ? 'ready' : 'pressure';
                t.userEditedAt = Date.now();
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-thread': {
            const ok = await openSheet({
                title: tr('modalDeleteArcTitle'),
                bodyHtml: `<div class="afa-psyche-prose">${escapeHtml(tr('modalDeleteArcBody'))}</div>`,
                confirmLabel: tr('btnDelete'),
            });
            if (!ok) break;
            const doomed = state.chronicle.threads.find((x) => x.id === id) || null;
            state.chronicle.threads = state.chronicle.threads.filter((x) => x.id !== id);
            markArcDeleted(id, doomed?.title || '');
            if (state.activeBrief?.targetThreadId === id) {
                state.activeBrief = { mode: 'breathe', targetThreadId: null, writerInstruction: '', opportunityWindow: '', generatedAtScene: state.scene.sceneNumber || 1 };
            }
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'blind-hook':
        case 'ws-blind': {
            const guidance = document.getElementById('afa_ws_idea')?.value || '';
            const seeds = Number(document.getElementById('afa_ws_seeds')?.value) || null;
            try {
                const blindResult = await workshopBrainstorm({ blindTwist: true, userGuidance: guidance, requiredSeeds: seeds });
                if (!blindResult?.blindThread) {
                    notify('info', tr('toastStaleDiscarded'));
                    break;
                }
                settings.spoilerShield = true;
                saveSettings();
                activeTab = 'threads';
                renderDrawer();
                notify('success', tr('toastBlindPlanted'));
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'add-knowledge-char':
        case 'edit-knowledge-char': {
            const existing = action === 'edit-knowledge-char' ? state.knowledgeState.characters[idx] : null;
            const res = await openSheet({
                title: existing ? tr('modalEditChar', { name: existing.name }) : tr('modalNewChar'),
                bodyHtml: `
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCharName'))}</span>
                        <input type="text" name="name" class="afa-input" value="${escapeHtml(existing?.name || '')}" placeholder="Adrian Sable" />
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCharKnows'))}</span>
                        <textarea name="knows" class="afa-textarea" rows="2">${escapeHtml((existing?.knows || []).join('; '))}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCharBlind'))}</span>
                        <textarea name="doesNotKnow" class="afa-textarea" rows="2">${escapeHtml((existing?.doesNotKnow || []).join('; '))}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCharFalse'))}</span>
                        <textarea name="believes" class="afa-textarea" rows="2">${escapeHtml((existing?.believesIncorrectly || []).join('; '))}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldCharMotive'))}</span>
                        <textarea name="agenda" class="afa-textarea afa-textarea-compact" rows="2">${escapeHtml(existing?.secretAgenda || '')}</textarea>
                    </div>
                `,
            });
            if (!res || !String(res.name || '').trim()) break;
            const splitList = (s) => String(s || '').split(';').map((x) => x.trim()).filter(Boolean);
            const entry = {
                name: res.name.trim(),
                knows: splitList(res.knows),
                doesNotKnow: splitList(res.doesNotKnow),
                believesIncorrectly: splitList(res.believes),
                secretAgenda: String(res.agenda || '').trim(),
            };
            if (existing) state.knowledgeState.characters[idx] = entry;
            else state.knowledgeState.characters.push(entry);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'delete-knowledge-char': {
            state.knowledgeState.characters.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'add-web-edge':
        case 'edit-web-edge': {
            const existing = action === 'edit-web-edge' ? state.characterWeb.edges[idx] : null;
            const res = await openSheet({
                title: existing ? tr('modalEditRel') : tr('modalNewRel'),
                bodyHtml: `
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldRelFrom'))}</span>
                            <input type="text" name="from" class="afa-input" value="${escapeHtml(existing?.from || '')}" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldRelTo'))}</span>
                            <input type="text" name="to" class="afa-input" value="${escapeHtml(existing?.to || '')}" />
                        </div>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">${escapeHtml(tr('fieldRelBond'))}</span>
                        <textarea name="relationship" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phRelBond'))}">${escapeHtml(existing?.relationship || '')}</textarea>
                    </div>
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldRelAttitude'))}</span>
                            <textarea name="attitude" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phRelAttitude'))}">${escapeHtml(existing?.attitude || '')}</textarea>
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">${escapeHtml(tr('fieldRelTension'))}</span>
                            <textarea name="tensionTrust" class="afa-textarea afa-textarea-compact" rows="2" placeholder="${escapeHtml(tr('phRelTension'))}">${escapeHtml(existing?.tensionTrust || '')}</textarea>
                        </div>
                    </div>
                `,
            });
            if (!res || !String(res.from || '').trim() || !String(res.to || '').trim()) break;
            const edge = {
                id: existing?.id || uid('edge'),
                from: res.from.trim(),
                to: res.to.trim(),
                relationship: String(res.relationship || '').trim(),
                attitude: String(res.attitude || '').trim(),
                tensionTrust: String(res.tensionTrust || '').trim(),
            };
            if (existing) state.characterWeb.edges[idx] = edge;
            else state.characterWeb.edges.push(edge);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'delete-web-edge': {
            state.characterWeb.edges.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'chrono-shift': {
            const shift = Number(actionEl.dataset.shift) || 0;
            const shiftDays = Number(actionEl.dataset.shiftDays) || 0;
            state.scene.dateTime = shiftChronology(state.scene.dateTime, { minutes: shift, days: shiftDays });
            await saveStoryState(state);
            refreshPromptInjection();
            updateWindowStatusLine();
            renderDrawer();
            break;
        }

        case 'edit-chronology': {
            const res = await openChronologyEditor();
            if (res) renderDrawer();
            break;
        }

        case 'edit-scene': {
            const res = await openSceneFieldsEditor();
            if (res) renderDrawer();
            break;
        }

        case 'edit-cast-item': {
            const res = await openCastItemEditor(idx);
            if (res) renderDrawer();
            break;
        }

        case 'edit-offscreen-item': {
            const res = await openOffScreenItemEditor(idx);
            if (res) renderDrawer();
            break;
        }

        case 'edit-intel-item': {
            const res = await openEvidenceItemEditor('fact', idx);
            if (res) renderDrawer();
            break;
        }

        case 'edit-question-item': {
            const res = await openEvidenceItemEditor('question', idx);
            if (res) renderDrawer();
            break;
        }

        case 'add-cast': {
            const added = await openCastItemEditor(null);
            if (added) renderDrawer();
            break;
        }

        case 'del-cast': {
            state.scene.presentCharacters = Array.isArray(state.scene.presentCharacters) ? state.scene.presentCharacters : [];
            state.scene.presentCharacters.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'add-offscreen': {
            state.chronicle.offScreen = Array.isArray(state.chronicle.offScreen) ? state.chronicle.offScreen : [];
            if (state.chronicle.offScreen.length >= 2) {
                notify('info', tr('toastOffScreenLimit'));
                break;
            }
            const added = await openOffScreenItemEditor(null);
            if (added) renderDrawer();
            break;
        }

        case 'del-offscreen': {
            state.chronicle.offScreen = Array.isArray(state.chronicle.offScreen) ? state.chronicle.offScreen : [];
            state.chronicle.offScreen.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'generate-stage-cue': {
            await runStageCueOnly();
            renderDrawer();
            break;
        }

        case 'edit-brief': {
            const res = await openBriefEditor();
            if (res) renderDrawer();
            break;
        }

        case 'advance-scene-manual': {
            state.scene.sceneNumber = (Number(state.scene.sceneNumber) || 1) + 1;
            state.scene.momentum = 'scene_shift';
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'add-intel': {
            const added = await openEvidenceItemEditor('fact', null);
            if (added) renderDrawer();
            break;
        }

        case 'del-intel': {
            state.chronicle.keyIntel.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'add-unresolved': {
            const added = await openEvidenceItemEditor('question', null);
            if (added) renderDrawer();
            break;
        }

        case 'del-unresolved': {
            state.chronicle.unresolved.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'open-token-budget': {
            // One click opens the token window over this window; the next click closes it
            if (!toggleTokenWindow()) {
                notify('warning', tr('toastDisabled'));
            }
            break;
        }

        case 'export-state': {
            const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `actaves_fiction_advise_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            break;
        }

        case 'import-state': {
            const res = await openSheet({
                title: tr('modalImportJsonTitle'),
                bodyHtml: `<textarea name="json" class="afa-textarea" rows="7" placeholder='{"scene": ...}'></textarea>`,
                confirmLabel: tr('btnImport'),
            });
            if (res && res.json) {
                try {
                    const parsed = JSON.parse(res.json);
                    await saveStoryState(parsed, { recordSnapshot: true });
                    refreshPromptInjection();
                    renderDrawer();
                    notify('success', tr('toastStateImported'));
                } catch (err) {
                    notify('error', tr('toastInvalidJson', { msg: err.message }));
                }
            }
            break;
        }

        case 'reset-state': {
            const ok = await openSheet({
                title: tr('modalResetTitle'),
                bodyHtml: `<div class="afa-psyche-prose">${escapeHtml(tr('modalResetBody'))}</div>`,
                confirmLabel: tr('btnWipe'),
            });
            if (!ok) break;
            await saveStoryState(createEmptyStoryState(), { recordSnapshot: true });
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'ws-decompose':
        case 'ws-surprise': {
            const idea = document.getElementById('afa_ws_idea')?.value || '';
            const seeds = Number(document.getElementById('afa_ws_seeds')?.value) || 2;
            const surpriseMe = action === 'ws-surprise';
            if (!idea.trim()) {
                notify('warning', tr('toastWriteIdeaFirst'));
                break;
            }
            try {
                const created = await workshopCreateThreadFromIdea({
                    rawIdea: idea,
                    surpriseMe,
                    requiredSeeds: seeds,
                });
                if (!created) {
                    notify('info', tr('toastStaleDiscarded'));
                    break;
                }
                if (surpriseMe) {
                    settings.spoilerShield = true;
                    saveSettings();
                }
                activeTab = 'threads';
                renderDrawer();
                notify('success', surpriseMe ? tr('toastBlindPlanted') : tr('toastArcDrafted', { title: created.title }));
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'ws-brainstorm': {
            const guidance = document.getElementById('afa_ws_idea')?.value || '';
            const seeds = Number(document.getElementById('afa_ws_seeds')?.value) || null;
            try {
                const result = await workshopBrainstorm({ blindTwist: false, userGuidance: guidance, requiredSeeds: seeds });
                brainstormProposals = Array.isArray(result?.proposals) ? result.proposals : [];
                renderDrawer();
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'open-scene-drafts': {
            await openSceneDraftModal();
            break;
        }

        case 'draft-scene':
        case 'draft-scene-variants': {
            const typedBrief = document.getElementById('afa_scene_brief')?.value || '';
            if (typedBrief.trim()) lastSceneBrief = typedBrief.trim();
            const brief = document.getElementById('afa_scene_brief')?.value || '';
            const count = action === 'draft-scene-variants' ? 3 : 1;
            try {
                const drafts = await sceneDraftWorker({ brief, count });
                renderDrawer();
                notify('success', tr('toastSceneDraftReady', { count: drafts.length }));
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'apply-scene-draft':
        case 'apply-scene-draft-cue': {
            const withCue = action === 'apply-scene-draft-cue';
            const applied = applySceneDraft(idx, { withCue });
            if (!applied) break;
            sceneDrafts = [];
            await saveStoryState(getStoryState());
            renderDrawer();
            notify('success', withCue ? tr('toastSceneDraftAppliedCue') : tr('toastSceneDraftApplied'));
            break;
        }

        case 'clear-scene-drafts': {
            sceneDrafts = [];
            renderDrawer();
            break;
        }

        case 'ws-clear-proposals': {
            brainstormProposals = [];
            renderDrawer();
            break;
        }

        case 'ws-accept-proposal': {
            const p = brainstormProposals[idx];
            if (p) {
                state.chronicle.threads.push({
                    id: uid('arc'),
                    title: p.title || tr('unnamedArc'),
                    publicHint: p.publicHint || p.title || tr('unnamedArc'),
                    origin: 'user',
                    spoilerHidden: false,
                    status: 'active',
                    phase: 'seed',
                    secretPayoff: p.secretPayoff || '',
                    requiredSeeds: Math.max(1, Math.min(8, Number(p.requiredSeeds) || 2)),
                    plantedBreadcrumbs: [],
                    lastPlantedScene: 0,
                    currentBreadcrumb: {
                        clue: p.firstClue || '',
                        opportunityWindow: p.opportunityWindow || '',
                    },
                    payoffWindow: p.payoffWindow || '',
                    lastShift: 'Selected from Desk pitches',
                });
                brainstormProposals.splice(idx, 1);
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
                notify('success', tr('toastProposalAccepted'));
            }
            break;
        }
    }
}

/* ================= Entry Point & SillyTavern Lifecycle ================= */

let coreWired = false;
let lastAutoProcessedKey = '';

/**
 * Global Prompt Interceptor (referenced in manifest.json -> "generate_interceptor")
 * Runs BEFORE World Info scan (`script.js:4564`) on live generations.
 */
globalThis.actaveFictionAdviseInterceptor = async function actaveFictionAdviseInterceptor(_chat, _contextSize, _abort, type) {
    try {
        clearWiOutletBuffer();

        if (isInternalAdviseCall() || type === 'quiet' || type === 'impersonate') {
            refreshPromptInjection({ clearOnly: true });
            return;
        }

        const settings = getSettings();
        if (!settings.enabled) {
            refreshPromptInjection({ clearOnly: true });
            return;
        }

        reconcileTimelineWithChat();
        refreshPromptInjection();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Interceptor error:", err);
    }
};

function registerAdviseMacros() {
    const context = SillyTavern.getContext();
    const description = "Injects Actave's Fiction Advise scene state, epistemic firewall, and spoiler-blind dramaturgy cue.";
    const handler = () => getFormattedWriterBlock({ markConsumed: true });

    const isExpEngine = Boolean(context.powerUserSettings?.experimental_macro_engine);
    const hasNewRegistry = Boolean(context.macros && typeof context.macros.register === 'function');

    if (isExpEngine && hasNewRegistry) {
        try {
            const category = context.macros.category?.STATE || 'state';
            context.macros.register(MACRO_NAME, {
                aliases: [{ alias: 'actave_advice', visible: false }],
                category,
                description,
                handler,
            });
            return;
        } catch (err) {
            console.warn("[Actave's Fiction Advise] macros.register fallback:", err);
        }
    }

    if (typeof context.registerMacro === 'function') {
        for (const name of [MACRO_NAME, 'actave_advice']) {
            try {
                context.registerMacro(name, handler, description);
            } catch (err) {
                console.warn(`[Actave's Fiction Advise] registerMacro(${name}) warning:`, err);
            }
        }
    }

    if (hasNewRegistry && !context.macros.registry?.hasMacro?.(MACRO_NAME)) {
        try {
            const category = context.macros.category?.STATE || 'state';
            context.macros.register(MACRO_NAME, {
                aliases: [{ alias: 'actave_advice', visible: false }],
                category,
                description,
                handler,
            });
        } catch {
            // Non-fatal
        }
    }
}

function registerAdviseSlashCommands() {
    const context = SillyTavern.getContext();
    const { SlashCommandParser, SlashCommand } = context;
    if (!SlashCommandParser || !SlashCommand || typeof SlashCommandParser.addCommandObject !== 'function') {
        return;
    }

    try {
        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'advise',
            aliases: ['afa', 'fiction-advise'],
            helpString: "Open or collapse the Actave's Fiction Advise window.",
            callback: () => {
                toggleDrawer();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-pulse',
            aliases: ['afa-sync'],
            helpString: "Run Actave's Scene Sync (update scene state, epistemic firewall, and verify setup cues).",
            callback: async () => {
                await runPulseCycle({ manual: true });
                syncFloatingVisibility();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-director',
            aliases: ['afa-stage'],
            helpString: "Run Actave's Stage Direction (recalibrate pacing, plot arcs, and active scene cue).",
            callback: async () => {
                await runDirectorOnly('Slash command /afa-director');
                syncFloatingVisibility();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-fog',
            aliases: ['afa-shield'],
            helpString: 'Toggle Spoiler Shield vs Co-Author mode.',
            callback: () => {
                const s = getSettings();
                s.spoilerShield = !s.spoilerShield;
                saveSettings();
                syncSettingsInputs();
                syncFloatingVisibility();
                return String(s.spoilerShield);
            },
        }));
    } catch (err) {
        console.warn("[Actave's Fiction Advise] Slash command registration warning:", err);
    }
}

function mountSettingsPanel() {
    if (document.querySelector('.actaves-fiction-advise-settings')) return true;

    const container = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!container) return false;

    const html = getFallbackSettingsHtml();
    $(container).prepend(html);
    const body = document.getElementById('afa_ext_settings_body');
    if (body) {
        mountFieldTokenCounters(body);
        autoFitCompactTextareas(body);
    }
    bindSettingsPanelEvents();
    return true;
}

function ensureAllUiMounted() {
    try {
        mountSettingsPanel();
    } catch (err) {
        console.error("[Actave's Fiction Advise] mountSettingsPanel error:", err);
    }

    try {
        mountGlobalUI();
    } catch (err) {
        console.error("[Actave's Fiction Advise] mountGlobalUI error:", err);
    }
}

let aiRepliesSinceLastPulse = 0;

async function handleCharacterReplyFinished() {
    if (isInternalAdviseCall()) return;

    const context = SillyTavern.getContext();
    const settings = getSettings();
    if (!settings.enabled) return;

    const chat = context.chat;
    if (!Array.isArray(chat) || chat.length === 0) return;

    const lastIdx = chat.length - 1;
    const lastMes = chat[lastIdx];
    if (!lastMes || lastMes.is_user || lastMes.is_system) return;

    const key = `${currentChatSignature()}:${lastIdx}:${lastMes.swipe_id ?? 0}`;
    if (lastAutoProcessedKey === key) return;
    lastAutoProcessedKey = key;

    aiRepliesSinceLastPulse += 1;
    const cadence = Math.max(1, Number(settings.autoPulseInterval) || 1);
    const shouldSkipForCadence = (aiRepliesSinceLastPulse % cadence) !== 0;

    const mode = getGenerationMode();
    const workerReady = Boolean(settings.workers?.pulse?.enabled);

    // Auto mode turned off by the user: keep the free 0-token chronology stamp, but never
    // spend API tokens on a background worker behind their back.
    if (mode !== 'auto' || !settings.autoPulse || !workerReady || shouldSkipForCadence) {
        reconcileTimelineWithChat();
        const stamp = extractInlineTimelineStamp(lastMes.mes || '');
        if (stamp) {
            const state = getStoryState();
            if (!state.scene.lockDateTime && stamp.dateTime) state.scene.dateTime = localizeChronologyText(stamp.dateTime);
            if (!state.scene.lockLocation && stamp.location) state.scene.location = stamp.location;
            await saveStoryState(state, { recordSnapshot: true, mesId: lastIdx, swipeId: lastMes.swipe_id ?? 0 });
            refreshPromptInjection();
            syncFloatingVisibility();
        }
        // Manual mode: surface a one-click hint instead of generating silently
        if (mode === 'manual' && settings.autoPulse && workerReady) {
            setPendingAdvice({
                mesId: lastIdx,
                swipeId: lastMes.swipe_id ?? 0,
                signature: currentChatSignature(),
                at: Date.now(),
                scope: 'all',
            });
        } else {
            try {
                renderDrawer();
                updateWindowStatusLine();
            } catch {
                // UI may be closed
            }
        }
        return;
    }

    aiRepliesSinceLastPulse = 0;
    clearPendingPulseTimer();
    const queuedKey = key;
    pendingPulseTimer = setTimeout(async () => {
        pendingPulseTimer = null;
        if (lastAutoProcessedKey !== queuedKey) return;
        await runPulseCycle({ manual: false, scope: 'all' });
        // Repaint every tab so counts, stars and stage cue match the freshly synced ledger
        try {
            renderDrawer();
            updateWindowStatusLine();
            updatePillContent();
        } catch {
            // UI may be closed
        }
        syncFloatingVisibility();
    }, 150);
}

let chatSettleSeq = 0;

/**
 * SillyTavern fires CHAT_CHANGED before every part of the new chat has settled: `chatId`,
 * `chatMetadata` and the first messages can land a tick (or a request) later. A single pass was
 * therefore able to keep rendering the previous chat's ledger. We now re-verify on a short ladder
 * of follow-up passes and re-bind the scoped store each time.
 */
function handleChatChanged() {
    const settleToken = ++chatSettleSeq;
    try {
        const id = getChatIdentity();
        logEvent('chat.changed', { chat: id?.chatId || null, char: id?.charName || null });
    } catch {
        // Non-fatal
    }

    // 1. Invalidate every in-flight worker and queued auto-sync of the previous chat
    clearPendingPulseTimer();
    pendingAutoAdvice = null;
    aiRepliesSinceLastPulse = 0;
    lastAutoProcessedKey = '';
    bumpChatEpoch('chat-changed');
    setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });

    // 2. Drop every trace of the old chat from the prompt path before the new one loads
    clearWiOutletBuffer();
    clearDepthExtensionPrompt();

    const sync = () => {
        if (settleToken !== chatSettleSeq) return;
        const sig = currentChatSignature();
        if (chatEpochSignature !== sig) {
            bumpChatEpoch('chat-settled');
        }
        // Re-bind the scoped bucket of the chat that is really open now
        getStoryState();
        reconcileTimelineWithChat();
        // The lorebook binding belongs to the chat, so the picker must be repainted for the new one:
        // it used to keep showing the previous chat's pins (and edit them under the new chat's name).
        try {
            // Only drop a digest that belongs to ANOTHER chat. This used to wipe unconditionally,
            // and SillyTavern fires a late CHAT_CHANGED while a chat is still settling — which
            // erased a digest the user had just scanned and painted the panel as “not scanned”.
            const snapSig = loreSnapshot.chatKey;
            if (snapSig && snapSig === sig) {
                // ours, still valid for the chat that just settled
            } else {
                loreSnapshot = { text: '', tokens: 0, books: [], entries: 0, kinds: { constant: 0, key: 0, vector: 0 }, source: 'auto', at: 0, chatKey: null };
            }
            loreBookCache.clear();
            if (document.getElementById('afa_ext_settings_body')) rerenderExtensionsPanel();
        } catch {
            // Panel not mounted
        }
        refreshPromptInjection();
        try {
            renderDrawer();
            updateWindowStatusLine();
            updatePillContent();
            syncFloatingVisibility();
            // The monitor is a separate window: repaint it for the chat that is really open now
            refreshContextWindowIfStale();
        } catch {
            // UI may not be mounted yet
        }
    };

    sync();
    for (const delay of [120, 600, 1500]) {
        try {
            setTimeout(sync, delay);
        } catch {
            // Ignore
        }
    }
}

function wireEvents() {
    const context = SillyTavern.getContext();
    const { eventSource, eventTypes } = context;
    if (!eventSource || !eventTypes) return;

    if (eventTypes.APP_READY) {
        eventSource.on(eventTypes.APP_READY, () => {
            installActionLogHooks();
            logEvent('app.ready', {
                version: EXTENSION_VERSION,
                uiLanguage: getUiLang(),
                enabled: Boolean(getSettings().enabled),
            });
            ensureAllUiMounted();
            refreshPromptInjection();
        });
    }

    if (eventTypes.CHAT_CHANGED) {
        eventSource.on(eventTypes.CHAT_CHANGED, () => {
            handleChatChanged();
        });
    }

    if (eventTypes.CHARACTER_MESSAGE_RENDERED) {
        eventSource.on(eventTypes.CHARACTER_MESSAGE_RENDERED, handleCharacterReplyFinished);
    } else if (eventTypes.MESSAGE_RECEIVED) {
        eventSource.on(eventTypes.MESSAGE_RECEIVED, handleCharacterReplyFinished);
    }

    for (const endEvt of [eventTypes.GENERATION_ENDED, eventTypes.GENERATION_STOPPED].filter(Boolean)) {
        eventSource.on(endEvt, () => {
            clearWiOutletBuffer();
        });
    }

    // A new generation (regenerate / swipe / edit-then-regen) makes any running worker stale:
    // its result would describe the OLD version of the reply. Kill it before it can be saved.
    if (eventTypes.GENERATION_STARTED) {
        eventSource.on(eventTypes.GENERATION_STARTED, () => {
            if (isInternalAdviseCall()) return;
            clearPendingPulseTimer();
            if (engineStatus.busy) {
                invalidatePendingWork('generation-started');
                setStatus({ busy: false, worker: null, label: tr('statusReady'), lastError: null });
            }
        });
    }

    if (eventTypes.MESSAGE_SWIPED) {
        eventSource.on(eventTypes.MESSAGE_SWIPED, () => {
            invalidatePendingWork('message-swiped');
            pendingAutoAdvice = null;
            lastAutoProcessedKey = '';
            reconcileTimelineWithChat();
            refreshPromptInjection();
            renderDrawer();
            syncFloatingVisibility();
        });
    }

    if (eventTypes.MESSAGE_DELETED) {
        eventSource.on(eventTypes.MESSAGE_DELETED, () => {
            invalidatePendingWork('message-deleted');
            pendingAutoAdvice = null;
            lastAutoProcessedKey = '';
            reconcileTimelineWithChat();
            refreshPromptInjection();
            renderDrawer();
            syncFloatingVisibility();
        });
    }

    if (eventTypes.MESSAGE_UPDATED) {
        eventSource.on(eventTypes.MESSAGE_UPDATED, () => {
            reconcileTimelineWithChat();
            refreshPromptInjection();
        });
    }

    const refreshUiOnlyEvents = [
        eventTypes.CONNECTION_PROFILE_CREATED,
        eventTypes.CONNECTION_PROFILE_UPDATED,
        eventTypes.CONNECTION_PROFILE_DELETED,
        eventTypes.PRESET_CHANGED,
        eventTypes.MAIN_API_CHANGED,
        eventTypes.EXTENSION_SETTINGS_LOADED,
    ].filter(Boolean);

    for (const evt of refreshUiOnlyEvents) {
        eventSource.on(evt, () => {
            ensureAllUiMounted();
            rerenderExtensionsPanel();
            refreshPromptInjection();
            syncFloatingVisibility();
        });
    }
}

async function initActaveFictionAdvise() {
    ensureAllUiMounted();

    if (coreWired) return;
    coreWired = true;

    try {
        getSettings();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Settings init error:", err);
    }

    try {
        installOutletBridge();
        registerAdviseMacros();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Macro/Outlet init error:", err);
    }

    try {
        registerAdviseSlashCommands();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Slash command init error:", err);
    }

    try {
        wireEvents();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Event wiring error:", err);
    }

    try {
        captureChatToken();
        bumpChatEpoch('init');
        startBusyWatchdog();
        bindViewportClamp();
        reconcileTimelineWithChat();
        refreshPromptInjection();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Initial prompt sync error:", err);
    }

    console.log("[Actave's Fiction Advise] v1.8.0 Ready — strict chat/regeneration isolation, Auto·Manual·Off generation control, and per-worker streaming toggles active.");
}

if (typeof jQuery !== 'undefined') {
    jQuery(() => {
        initActaveFictionAdvise();
    });
} else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initActaveFictionAdvise());
} else {
    initActaveFictionAdvise();
}
