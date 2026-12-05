/**
 * ============================================================================
 * Actave's Fiction Advise — Story Director, Epistemic Firewall & Scene Trackers
 * Single-file self-contained SillyTavern UI Extension (Zero-Subfolder Edition)
 * ============================================================================
 */


/* ================= src/constants.js ================= */
/**
 * Actave's Fiction Advise — Constants & Default Configurations
 */

const MODULE_NAME = 'actaves_fiction_advise';
const EXTENSION_PROMPT_KEY = 'actaves_fiction_advise_prompt';
const METADATA_KEY = 'actaves_fiction_advise_state_v1';
const MACRO_NAME = 'actave_advise';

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
    { value: 'custom', label: 'Custom (OpenAI-compatible URL)', needsUrl: true },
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

const THREAD_PHASES = Object.freeze({
    DORMANT: 'dormant',
    SEED: 'seed',
    PRESSURE: 'pressure',
    READY: 'ready',
    RESOLVED: 'resolved',
});

const THREAD_PHASE_LABELS = Object.freeze({
    dormant: 'Спящая',
    seed: 'Посев',
    pressure: 'Нагнетание',
    ready: 'Созрела',
    resolved: 'Завершена',
});

const MOMENTUM_LABELS = Object.freeze({
    continuous: 'Сцена длится',
    scene_shift: 'Смена сцены',
    timeskip: 'Скачок времени',
    climax: 'Кульминация',
    stagnation: 'Затишье',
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
    },
    director: {
        enabled: true,
        connectionMode: 'active', // 'active' | 'profile' | 'saved'
        profileId: '',
        savedConnectionId: '',
        maxTokens: 2400,
        temperature: 0.65,
        includePreset: false,
    },
    workshop: {
        connectionMode: 'active', // 'active' | 'profile' | 'saved'
        profileId: '',
        savedConnectionId: '',
        maxTokens: 2200,
        temperature: 0.75,
        includePreset: false,
    },
});

const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    windowOpen: true,
    windowPos: null,
    pillPos: null,
    spoilerShield: true,
    autoPulse: true,
    autoDirector: true,
    autoGenerateHooks: true,
    maxActiveThreads: 4,
    defaultRequiredSeeds: 2,
    stateLanguage: 'ru', // 'ru' | 'en' | 'match'
    injectionMode: 'auto', // 'auto' | 'extension_prompt' | 'macro_only'
    injectionPosition: 1, // 1 = IN_CHAT, 0 = IN_PROMPT, 2 = BEFORE_PROMPT
    injectionDepth: 2,
    injectionRole: 0, // 0 = SYSTEM
    syncPresetNarrativeVar: false,
    contextMessagesForPulse: 4,
    contextMessagesForDirector: 8,
    workers: DEFAULT_WORKER_SETTINGS,
    savedConnections: [],
});

function createEmptyStoryState() {
    return {
        version: 1,
        updatedAt: null,
        lastProcessedMesId: -1,
        lastProcessedSwipeId: 0,
        scene: {
            sceneNumber: 1,
            dateTime: '',
            location: '',
            atmosphere: '',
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
            threads: [],
            /*
              Thread schema:
              {
                id: string,
                title: string,
                publicHint: string, // non-spoilery label shown when Spoiler Shield is ON
                origin: 'user' | 'director',
                spoilerHidden: boolean,
                status: 'active' | 'paused' | 'resolved',
                phase: 'dormant' | 'seed' | 'pressure' | 'ready' | 'resolved',
                secretPayoff: string, // NEVER sent to Writer on dormant/seed/pressure!
                requiredSeeds: number, // distinct scenes with confirmed breadcrumbs before 'ready' is unlocked
                plantedBreadcrumbs: [], // { sceneNumber, detail, mesId }
                lastPlantedScene: 0,
                currentBreadcrumb: {
                  clue: string, // symptom-only micro-detail without the spoiler
                  opportunityWindow: string, // semantic condition when it fits naturally
                },
                payoffWindow: string, // semantic condition for climax once phase === 'ready'
                lastShift: string,
              }
            */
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


/* ================= src/state.js ================= */
/**
 * Actave's Fiction Advise — Settings, Swipe-Safe Per-Chat State & Legacy Importer
 */

function uid(prefix = 'al') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function deepClone(obj) {
    if (typeof structuredClone === 'function') {
        return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Retrieve and initialize global extension settings safely via SillyTavern.getContext()
 */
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

    return s;
}

function saveSettings() {
    const { saveSettingsDebounced } = SillyTavern.getContext();
    if (typeof saveSettingsDebounced === 'function') {
        saveSettingsDebounced();
    }
}

/**
 * Ensure chatMetadata container exists for the active chat.
 * Always accesses SillyTavern.getContext().chatMetadata fresh (never cached across chats).
 */
function ensureChatContainer() {
    const context = SillyTavern.getContext();
    const { chatMetadata } = context;
    if (!chatMetadata) return null;

    if (!chatMetadata[METADATA_KEY] || typeof chatMetadata[METADATA_KEY] !== 'object') {
        chatMetadata[METADATA_KEY] = {
            version: 1,
            current: createEmptyStoryState(),
            snapshots: [], // [{ key: "mesId:swipeId", mesId, swipeId, timestamp, state }]
        };
    }

    const store = chatMetadata[METADATA_KEY];
    if (!store.current || typeof store.current !== 'object') {
        store.current = createEmptyStoryState();
    }
    if (!Array.isArray(store.snapshots)) {
        store.snapshots = [];
    }

    // Normalize sub-structures in case of older/imported versions
    const empty = createEmptyStoryState();
    store.current.scene = { ...empty.scene, ...(store.current.scene || {}) };
    store.current.characterWeb = { ...empty.characterWeb, ...(store.current.characterWeb || {}) };
    store.current.knowledgeState = { ...empty.knowledgeState, ...(store.current.knowledgeState || {}) };
    store.current.chronicle = { ...empty.chronicle, ...(store.current.chronicle || {}) };
    store.current.activeBrief = { ...empty.activeBrief, ...(store.current.activeBrief || {}) };

    if (!Array.isArray(store.current.scene.presentCharacters)) store.current.scene.presentCharacters = [];
    if (!Array.isArray(store.current.characterWeb.edges)) store.current.characterWeb.edges = [];
    if (!Array.isArray(store.current.characterWeb.recentShifts)) store.current.characterWeb.recentShifts = [];
    if (!Array.isArray(store.current.knowledgeState.characters)) store.current.knowledgeState.characters = [];
    if (!Array.isArray(store.current.chronicle.keyIntel)) store.current.chronicle.keyIntel = [];
    if (!Array.isArray(store.current.chronicle.unresolved)) store.current.chronicle.unresolved = [];
    if (!Array.isArray(store.current.chronicle.offScreen)) store.current.chronicle.offScreen = [];
    if (!Array.isArray(store.current.chronicle.threads)) store.current.chronicle.threads = [];

    return store;
}

function getStoryState() {
    const store = ensureChatContainer();
    return store ? store.current : createEmptyStoryState();
}

async function saveStoryState(newState, { recordSnapshot = false, mesId = null, swipeId = null } = {}) {
    const context = SillyTavern.getContext();
    const store = ensureChatContainer();
    if (!store) return;

    newState.updatedAt = new Date().toISOString();
    if (mesId !== null && mesId !== undefined) {
        newState.lastProcessedMesId = mesId;
    }
    if (swipeId !== null && swipeId !== undefined) {
        newState.lastProcessedSwipeId = swipeId;
    }

    store.current = deepClone(newState);

    if (recordSnapshot && mesId !== null && mesId >= 0) {
        const sId = swipeId ?? 0;
        const snapKey = `${mesId}:${sId}`;
        const existingIdx = store.snapshots.findIndex((s) => s.key === snapKey);
        const entry = {
            key: snapKey,
            mesId,
            swipeId: sId,
            timestamp: Date.now(),
            state: deepClone(newState),
        };
        if (existingIdx !== -1) {
            store.snapshots[existingIdx] = entry;
        } else {
            store.snapshots.push(entry);
        }
        // Prune snapshots from deleted future messages or excess history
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
}

/**
 * Reconciles state on swipe or message deletion so trackers roll back cleanly with the timeline.
 * @returns {boolean} true if state was rolled back/changed
 */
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

    // Purge any snapshots strictly beyond current chat end
    store.snapshots = store.snapshots.filter((s) => s.mesId <= lastIdx);

    // 1. Exact snapshot match for this (message, swipe)
    const exactSnap = store.snapshots.find((s) => s.key === exactKey);
    if (exactSnap) {
        store.current = deepClone(exactSnap.state);
        if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
        return true;
    }

    // 2. If current state came from a future message (deleted) or a different swipe on the same message,
    // roll back to the closest earlier snapshot strictly before lastIdx!
    const curMesId = store.current.lastProcessedMesId ?? -1;
    const curSwipeId = store.current.lastProcessedSwipeId ?? 0;

    if (curMesId > lastIdx || (curMesId === lastIdx && curSwipeId !== activeSwipeId)) {
        const earlier = [...store.snapshots]
            .filter((s) => s.mesId < lastIdx)
            .sort((a, b) => b.mesId - a.mesId)[0];

        if (earlier) {
            store.current = deepClone(earlier.state);
        } else {
            store.current = createEmptyStoryState();
        }
        if (typeof context.saveMetadataDebounced === 'function') context.saveMetadataDebounced();
        return true;
    }

    return false;
}

/**
 * Strips reasoning blocks (<think>), Character Psyche blocks, OOC, and legacy HTML-comment trackers
 * from message text so background workers receive clean narrative prose.
 */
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

/**
 * Extracts legacy Sunflower's Jumble trackers from existing chat history
 * (supports both raw <!--SCENE STATE ... --> comments and regex-baked <details><summary>...).
 */
function importLegacyTrackersFromChat(chatArray) {
    if (!Array.isArray(chatArray) || chatArray.length === 0) return null;

    let rawScene = null;
    let rawWeb = null;
    let rawChronicle = null;
    let rawKnowledge = null;

    const extractBlock = (text, commentLabel, summaryLabel) => {
        const cRe = new RegExp(`<!--\\s*${commentLabel}([\\s\\S]*?)-->`, 'i');
        const cMatch = text.match(cRe);
        if (cMatch) return cMatch[1].trim();

        const dRe = new RegExp(`<details>\\s*<summary>\\s*${summaryLabel}\\s*<\\/summary>\\s*<pre[^>]*>([\\s\\S]*?)<\\/pre>\\s*<\\/details>`, 'i');
        const dMatch = text.match(dRe);
        if (dMatch) return dMatch[1].trim();
        return null;
    };

    for (let i = chatArray.length - 1; i >= 0; i--) {
        const text = chatArray[i]?.mes || '';
        if (!text) continue;
        if (!rawScene) rawScene = extractBlock(text, 'SCENE STATE', 'Scene State');
        if (!rawWeb) rawWeb = extractBlock(text, 'CHARACTER WEB', 'Character Web');
        if (!rawChronicle) rawChronicle = extractBlock(text, 'CHRONICLE', 'Chronicle');
        if (!rawKnowledge) rawKnowledge = extractBlock(text, 'KNOWLEDGE STATE', 'Knowledge State');
        if (rawScene && rawWeb && rawChronicle && rawKnowledge) break;
    }

    if (!rawScene && !rawWeb && !rawChronicle && !rawKnowledge) {
        return null;
    }

    const imported = createEmptyStoryState();

    // Parse Scene State
    if (rawScene) {
        const dt = rawScene.match(/\[Date\/Time\]:\s*(.*)/i);
        const loc = rawScene.match(/\[Location\]:\s*(.*)/i);
        const atm = rawScene.match(/\[Atmosphere\]:\s*(.*)/i);
        if (dt) imported.scene.dateTime = dt[1].trim();
        if (loc) imported.scene.location = loc[1].trim();
        if (atm) imported.scene.atmosphere = atm[1].trim();

        const presBlock = rawScene.split(/\[Characters Present\]:/i)[1];
        if (presBlock) {
            const lines = presBlock.split('\n').map((l) => l.trim()).filter((l) => l && l !== '--' && !l.startsWith('Name |'));
            for (const line of lines) {
                const parts = line.split('|').map((p) => p.trim());
                if (parts[0]) {
                    imported.scene.presentCharacters.push({
                        name: parts[0],
                        status: parts[1] || '',
                        condition: parts[2] || '',
                        notes: parts.slice(3).join(' | ') || '',
                    });
                }
            }
        }
    }

    // Parse Character Web
    if (rawWeb) {
        const lines = rawWeb.split('\n').map((l) => l.trim()).filter(Boolean);
        let inShifts = false;
        for (const line of lines) {
            if (/^\[Recent Shifts\]/i.test(line)) {
                inShifts = true;
                const inline = line.replace(/^\[Recent Shifts\]:?/i, '').trim();
                if (inline && !/^any relationship/i.test(inline)) {
                    imported.characterWeb.recentShifts.push(inline);
                }
                continue;
            }
            if (inShifts) {
                if (line !== '--') imported.characterWeb.recentShifts.push(line.replace(/^[-•]\s*/, ''));
                continue;
            }
            const edgeMatch = line.match(/^\[?([^\]\->]+?)\s*->\s*([^\]:]+?)\]?:\s*(.+)$/);
            if (edgeMatch) {
                const [, from, to, rest] = edgeMatch;
                if (from.trim().toLowerCase() === 'name') continue;
                const cols = rest.split('|').map((c) => c.trim());
                imported.characterWeb.edges.push({
                    id: uid('edge'),
                    from: from.trim(),
                    to: to.trim(),
                    relationship: cols[0] || '',
                    attitude: cols[1] || '',
                    tensionTrust: cols[2] || '',
                });
            }
        }
    }

    // Parse Knowledge State
    if (rawKnowledge) {
        const lines = rawKnowledge.split('\n').map((l) => l.trim()).filter((l) => l && l !== '--' && !/^\[Characters\]/i.test(l) && !/^Name\s*\|/i.test(l));
        for (const line of lines) {
            const parts = line.split('|').map((p) => p.trim());
            if (parts.length >= 2 && parts[0]) {
                const splitItems = (s) => (s ? s.split(/;\s*|\s*\/\s*/).map((x) => x.trim()).filter((x) => x && x !== '-' && x.toLowerCase() !== 'none') : []);
                imported.knowledgeState.characters.push({
                    name: parts[0],
                    knows: splitItems(parts[1]),
                    doesNotKnow: splitItems(parts[2]),
                    believesIncorrectly: splitItems(parts[3]),
                    secretAgenda: '',
                });
            }
        }
    }

    // Parse Chronicle
    if (rawChronicle) {
        const stMatch = rawChronicle.match(/\[Story Type\]:\s*(.*)/i);
        if (stMatch && stMatch[1].trim()) {
            imported.chronicle.storyType = stMatch[1].trim();
        }

        const parseSectionLines = (headerRegex) => {
            const match = rawChronicle.match(headerRegex);
            if (!match) return [];
            return match[1]
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l && l !== '--' && !/^(?:Arc|Item|Question|Who)\s*\|/i.test(l));
        };

        const activeLines = parseSectionLines(/\[Active\]:([\s\S]*?)(?=\n\[|$)/i);
        for (const line of activeLines) {
            const parts = line.split('|').map((p) => p.trim());
            if (parts[0]) {
                imported.chronicle.threads.push({
                    id: uid('thr'),
                    title: parts[0],
                    publicHint: parts[0],
                    origin: 'user',
                    spoilerHidden: false,
                    status: 'active',
                    phase: 'seed',
                    secretPayoff: parts[1] || '',
                    requiredSeeds: 2,
                    plantedBreadcrumbs: [],
                    lastPlantedScene: 0,
                    currentBreadcrumb: {
                        clue: parts[2] || parts[1] || parts[0],
                        opportunityWindow: 'Когда позволит темп сцены',
                    },
                    payoffWindow: 'Когда накопятся предпосылки и наступит драматически уместный момент',
                    lastShift: parts[2] || '',
                });
            }
        }

        const intelLines = parseSectionLines(/\[Key Intel\]:([\s\S]*?)(?=\n\[|$)/i);
        for (const line of intelLines) {
            const parts = line.split('|').map((p) => p.trim());
            if (parts[0]) {
                imported.chronicle.keyIntel.push({
                    id: uid('intel'),
                    item: parts[0],
                    origin: parts[1] || '',
                    meaning: parts[2] || '',
                });
            }
        }

        const unresLines = parseSectionLines(/\[Unresolved\]:([\s\S]*?)(?=\n\[|$)/i);
        for (const line of unresLines) {
            const parts = line.split('|').map((p) => p.trim());
            if (parts[0]) {
                imported.chronicle.unresolved.push({
                    id: uid('unres'),
                    question: parts[0],
                    whyItMatters: parts[1] || '',
                });
            }
        }

        const offLines = parseSectionLines(/\[Off-screen[^\]]*\]:([\s\S]*?)(?=\n\[|$)/i);
        for (const line of offLines.slice(0, 2)) {
            const parts = line.split('|').map((p) => p.trim());
            if (parts[0]) {
                imported.chronicle.offScreen.push({
                    id: uid('off'),
                    who: parts[0],
                    doing: parts[1] || '',
                    connectionToUser: parts[2] || '',
                    heat: 1,
                });
            }
        }
    }

    imported.lastProcessedMesId = chatArray.length - 1;
    imported.lastProcessedSwipeId = chatArray[chatArray.length - 1]?.swipe_id ?? 0;
    return imported;
}


/* ================= src/connections.js ================= */
/**
 * Actave's Fiction Advise — Multi-Backend Connection Router & Server-Side Secret Storage
 *
 * Supports three independent connection modes per worker role (Pulse, Director, Workshop):
 *  1. 'active'  — Current active chat API via SillyTavern.getContext().generateRaw()
 *  2. 'profile' — SillyTavern Connection Manager Profile via ConnectionManagerRequestService.sendRequest()
 *                 (never switches or mutates the active chat profile!)
 *  3. 'saved'   — Named connections saved inside Actave's Fiction Advise, routing through SillyTavern's backend
 *                 (ChatCompletionService / /api/backends/chat-completions/generate) with API keys stored
 *                 exclusively in SillyTavern's server-side secrets.json (/api/secrets/write).
 */


let internalCallDepth = 0;

function isInternalAdviseCall() {
    return internalCallDepth > 0;
}

/**
 * Unwraps nested Error.cause chains (e.g., from ConnectionManagerRequestService.sendRequest)
 * while masking anything resembling an API key.
 */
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
    // Prefer the deepest informative message if top-level is generic "API request failed"
    const informative = messages.filter((m) => m !== 'API request failed');
    const chosen = (informative.length > 0 ? informative.join(' — ') : messages.join(' — ')) || 'API error';
    return chosen.replace(/\b(sk-[a-zA-Z0-9_-]{10,}|AIza[a-zA-Z0-9_-]{10,}|xai-[a-zA-Z0-9_-]{10,})\b/g, '***');
}

function normalizeBaseUrl(url) {
    if (!url || typeof url !== 'string') return '';
    let u = url.trim().replace(/\/+$/, '');
    if (u.endsWith('/chat/completions')) {
        u = u.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
    }
    return u;
}

/**
 * Extracts plain text from diverse SillyTavern backend return shapes.
 */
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
        // If structured output already parsed an object
        if (!resp.error) return JSON.stringify(resp);
    }
    return String(resp);
}

/**
 * Strips <think>...</think> blocks and parses JSON leniently.
 */
function extractJsonObject(rawText) {
    if (!rawText) throw new Error('Empty response from model');
    let cleaned = String(rawText)
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
        .trim();

    // Strip markdown fences if present
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) {
        cleaned = fenceMatch[1].trim();
    }

    // Try direct parse first
    try {
        return JSON.parse(cleaned);
    } catch {
        // Locate outermost JSON object or array
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            const slice = cleaned.slice(firstBrace, lastBrace + 1);
            try {
                return JSON.parse(slice);
            } catch {
                // Remove trailing commas before } or ]
                const fixed = slice.replace(/,\s*([}\]])/g, '$1');
                return JSON.parse(fixed);
            }
        }
        throw new Error('Model did not return valid JSON');
    }
}

/**
 * Returns list of usable SillyTavern Connection Manager profiles.
 */
function getAvailableConnectionProfiles() {
    const context = SillyTavern.getContext();
    const disabled = context.extensionSettings?.disabledExtensions || [];
    if (disabled.includes('connection-manager')) {
        return { available: false, reason: 'Connection Manager отключён в SillyTavern', profiles: [] };
    }

    const cm = context.extensionSettings?.connectionManager;
    if (!cm || !Array.isArray(cm.profiles)) {
        return { available: false, reason: 'Connection Manager не инициализирован', profiles: [] };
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

/**
 * Writes an API key securely to SillyTavern's server-side SecretManager (/api/secrets/write)
 * without storing plaintext keys in extensionSettings or mutating the user's active key!
 */
async function writeServerSecret(source, rawApiKey, label) {
    const secretKey = SOURCE_TO_SECRET_KEY[source] || SOURCE_TO_SECRET_KEY.custom;
    const trimmed = String(rawApiKey || '').trim();
    if (!trimmed) return { secretId: '', secretKeyType: secretKey, maskedKey: '' };

    const context = SillyTavern.getContext();
    const headers = context.getRequestHeaders();

    // Snapshot currently active secret ID for this provider slot (fallback safety for ST < 1.19)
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

    // Restore previous active secret if an older ST build activated the newly written secret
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

/**
 * Saves or updates a named connection inside extensionSettings.actaves_fiction_advise.savedConnections
 * (storing ONLY metadata + server secretId, never the raw key).
 */
async function upsertSavedConnection({ id, name, source, apiUrl, model, rawApiKey, postProcessing }) {
    const settings = getSettings();
    const cleanSource = SOURCE_TO_SECRET_KEY[source] ? source : 'custom';
    const cleanUrl = cleanSource === 'custom' ? normalizeBaseUrl(apiUrl) : '';
    const cleanName = String(name || '').trim() || `${cleanSource} (${model || 'model'})`;

    let existing = id ? settings.savedConnections.find((c) => c.id === id) : null;
    let secretId = existing?.secretId || '';
    let secretKeyType = existing?.secretKeyType || SOURCE_TO_SECRET_KEY[cleanSource];
    let maskedKey = existing?.maskedKey || '';

    // If source changed, discard old secret binding unless a new key is provided
    if (existing && existing.source !== cleanSource && !rawApiKey) {
        secretId = '';
        secretKeyType = SOURCE_TO_SECRET_KEY[cleanSource];
        maskedKey = '';
    }

    if (rawApiKey && String(rawApiKey).trim().length > 0) {
        if (existing?.secretId && existing?.secretKeyType) {
            await deleteServerSecret(existing.secretKeyType, existing.secretId);
        }
        const savedSecret = await writeServerSecret(cleanSource, rawApiKey, cleanName);
        secretId = savedSecret.secretId;
        secretKeyType = savedSecret.secretKeyType;
        maskedKey = savedSecret.maskedKey;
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
    if (conn.secretId && conn.secretKeyType) {
        await deleteServerSecret(conn.secretKeyType, conn.secretId);
    }
    settings.savedConnections.splice(idx, 1);

    // Reset any worker referencing the deleted connection back to 'active'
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

/**
 * Fetches available models for a Saved Connection configuration via SillyTavern's backend status route.
 */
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
            throw new Error(`HTTP ${res.status} при запросе списка моделей`);
        }

        const data = await res.json();
        const list = Array.isArray(data?.data)
            ? data.data.map((m) => m?.id || m?.name || m).filter(Boolean)
            : [];
        return list;
    } finally {
        if (tempSecret?.secretId) {
            await deleteServerSecret(tempSecret.secretKeyType, tempSecret.secretId);
        }
    }
}

/**
 * Sends a direct Chat Completion call using a Saved Extension Connection
 */
async function sendSavedConnectionRequest(conn, messages, maxTokens, temperature, signal) {
    const context = SillyTavern.getContext();
    if (!conn) throw new Error('Сохранённое подключение не найдено');
    if (conn.source === 'custom' && !conn.apiUrl) {
        throw new Error(`В подключении "${conn.name}" не указан Base URL`);
    }
    if (!conn.model) {
        throw new Error(`В подключении "${conn.name}" не указан ID модели`);
    }

    const payload = {
        stream: false,
        messages,
        model: conn.model,
        chat_completion_source: conn.source,
        max_tokens: maxTokens,
        temperature,
        use_sysprompt: true,
    };

    if (conn.secretId) {
        payload.secret_id = conn.secretId;
    }
    if (conn.source === 'custom') {
        payload.custom_url = normalizeBaseUrl(conn.apiUrl);
    }
    if (conn.postProcessing) {
        payload.custom_prompt_post_processing = conn.postProcessing;
    }

    if (context.ChatCompletionService && typeof context.ChatCompletionService.sendRequest === 'function') {
        const res = await context.ChatCompletionService.sendRequest(payload, true, signal);
        return extractTextFromResponse(res);
    }

    // Fallback direct call to SillyTavern's chat-completions endpoint
    const response = await fetch('/api/backends/chat-completions/generate', {
        method: 'POST',
        headers: context.getRequestHeaders(),
        cache: 'no-cache',
        body: JSON.stringify(payload),
        signal,
    });
    const json = await response.json();
    if (!response.ok || json?.error) {
        throw new Error(json?.error?.message || `HTTP ${response.status}`);
    }
    if (typeof context.extractMessageFromData === 'function') {
        return context.extractMessageFromData(json, 'openai');
    }
    return extractTextFromResponse(json);
}

/**
 * Executes an isolated LLM request for a specific worker role ('pulse' | 'director' | 'workshop').
 */
async function callWorkerLLM(role, { systemPrompt, userPrompt, signal = null }) {
    const context = SillyTavern.getContext();
    const settings = getSettings();
    const workerCfg = settings.workers?.[role] || settings.workers.pulse;

    const maxTokens = Number(workerCfg.maxTokens) || 1600;
    const temperature = Number.isFinite(Number(workerCfg.temperature)) ? Number(workerCfg.temperature) : 0.4;
    const mode = workerCfg.connectionMode || 'active';

    const messages = [];
    if (systemPrompt && systemPrompt.trim()) {
        messages.push({ role: 'system', content: systemPrompt.trim() });
    }
    messages.push({ role: 'user', content: userPrompt.trim() });

    internalCallDepth++;
    try {
        if (mode === 'profile') {
            const profileId = workerCfg.profileId;
            if (!profileId) {
                throw new Error(`Для роли "${role}" выбран режим Connection Profile, но профиль не указан`);
            }
            const service = context.ConnectionManagerRequestService;
            if (!service || typeof service.sendRequest !== 'function') {
                throw new Error('ConnectionManagerRequestService недоступен в этой версии SillyTavern');
            }
            const res = await service.sendRequest(
                profileId,
                messages,
                maxTokens,
                {
                    stream: false,
                    signal,
                    extractData: true,
                    includePreset: Boolean(workerCfg.includePreset),
                    includeInstruct: false,
                },
                {
                    temperature,
                },
            );
            return extractTextFromResponse(res);
        }

        if (mode === 'saved') {
            const conn = settings.savedConnections.find((c) => c.id === workerCfg.savedConnectionId);
            if (!conn) {
                throw new Error(`Для роли "${role}" выбрано сохранённое подключение, но оно не найдено`);
            }
            return await sendSavedConnectionRequest(conn, messages, maxTokens, temperature, signal);
        }

        // Default: 'active' — uses SillyTavern.getContext().generateRaw()
        if (typeof context.generateRaw !== 'function') {
            throw new Error('generateRaw() недоступен в контексте SillyTavern');
        }
        const rawRes = await context.generateRaw({
            systemPrompt: systemPrompt || '',
            prompt: userPrompt,
            responseLength: maxTokens,
        });
        return extractTextFromResponse(rawRes);
    } catch (err) {
        throw new Error(unwrapError(err), { cause: err });
    } finally {
        internalCallDepth = Math.max(0, internalCallDepth - 1);
    }
}

/**
 * Tests any Saved Connection quickly with a minimal ping.
 */
async function testSavedConnection(connId) {
    const settings = getSettings();
    const conn = settings.savedConnections.find((c) => c.id === connId);
    if (!conn) throw new Error('Подключение не найдено');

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
        return String(reply || '').trim() || '(пустой ответ, но соединение успешно)';
    } catch (err) {
        throw new Error(unwrapError(err), { cause: err });
    } finally {
        internalCallDepth = Math.max(0, internalCallDepth - 1);
    }
}


/* ================= src/prompts.js ================= */
/**
 * Actave's Fiction Advise — Prompt Builders for Writer Injection, Pulse (Archivist), Director (Showrunner), and Workshop
 */

function langInstruction(stateLanguage) {
    if (stateLanguage === 'en') {
        return 'Write all descriptive fields, notes, clues, and summaries in English.';
    }
    if (stateLanguage === 'match') {
        return 'Write all descriptive fields, notes, clues, and summaries in the primary narrative language of the recent chat messages.';
    }
    return 'Пиши все описания, заметки, улики, отношения и формулировки на русском языке (имена персонажей оставляй так, как они пишутся в истории).';
}

/**
 * Determines which characters are relevant to the current scene so we don't bloat context
 * with Knowledge State / Character Web of absent, unmentioned NPCs.
 */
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

/**
 * Builds the compact, spoiler-filtered memory & pacing block injected into Actave's prompt.
 * CRITICAL RULE: Never leaks `secretPayoff` of dormant/seed/pressure threads to the prose model!
 */
function buildWriterInjection(state, { recentText = '', userName = '{{user}}', charName = '{{char}}' } = {}) {
    if (!state) return '';

    const hasScene = Boolean(
        state.scene?.location ||
        state.scene?.dateTime ||
        (state.scene?.presentCharacters && state.scene.presentCharacters.length > 0),
    );
    const hasKnowledge = Array.isArray(state.knowledgeState?.characters) && state.knowledgeState.characters.length > 0;
    const hasWeb = Array.isArray(state.characterWeb?.edges) && state.characterWeb.edges.length > 0;
    const hasIntel = (state.chronicle?.keyIntel?.length || 0) > 0 || (state.chronicle?.unresolved?.length || 0) > 0;
    const hasBrief = Boolean(state.activeBrief?.writerInstruction || state.activeBrief?.mode);

    if (!hasScene && !hasKnowledge && !hasWeb && !hasIntel && !hasBrief) {
        return '';
    }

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

    const sections = [];
    sections.push('<actave_fiction_advise>');

    // 1. Immediate Scene State
    if (hasScene) {
        const sceneLines = ['[SCENE STATE]'];
        if (state.scene.dateTime) sceneLines.push(`Date/Time: ${state.scene.dateTime}`);
        if (state.scene.location) sceneLines.push(`Location: ${state.scene.location}`);
        if (state.scene.atmosphere) sceneLines.push(`Atmosphere: ${state.scene.atmosphere}`);
        if (state.scene.presentCharacters?.length) {
            sceneLines.push('Present:');
            for (const c of state.scene.presentCharacters) {
                const details = [c.status, c.condition, c.notes].filter(Boolean).join(' | ');
                sceneLines.push(`- ${c.name}${details ? `: ${details}` : ''}`);
            }
        }
        sections.push(sceneLines.join('\n'));
    }

    // 2. Epistemic Firewall (Knowledge State — filtered to present/mentioned NPCs!)
    if (hasKnowledge) {
        const filteredChars = state.knowledgeState.characters.filter((c) => isRelevant(c.name));
        const listToUse = filteredChars.length > 0 ? filteredChars : state.knowledgeState.characters.slice(0, 4);
        if (listToUse.length > 0) {
            const kLines = [
                '[EPISTEMIC FIREWALL — KNOWLEDGE STATE]',
                'Rule: Characters ONLY react to what they Know. They CANNOT intuit "Does NOT know" items. Act honestly on their false beliefs.',
            ];
            for (const c of listToUse) {
                const parts = [];
                if (c.knows?.length) parts.push(`Knows: ${c.knows.join('; ')}`);
                if (c.doesNotKnow?.length) parts.push(`BLIND TO (cannot know/guess): ${c.doesNotKnow.join('; ')}`);
                if (c.believesIncorrectly?.length) parts.push(`False belief: ${c.believesIncorrectly.join('; ')}`);
                if (parts.length > 0) {
                    kLines.push(`- ${c.name} -> ${parts.join(' | ')}`);
                }
            }
            sections.push(kLines.join('\n'));
        }
    }

    // 3. Character Web (filtered to relevant pairs)
    if (hasWeb) {
        const filteredEdges = state.characterWeb.edges.filter((e) => isRelevant(e.from) || isRelevant(e.to));
        const edgesToUse = filteredEdges.length > 0 ? filteredEdges : state.characterWeb.edges.slice(0, 6);
        if (edgesToUse.length > 0) {
            const wLines = ['[CHARACTER WEB]'];
            for (const e of edgesToUse) {
                const rel = [e.relationship, e.attitude, e.tensionTrust].filter(Boolean).join(' | ');
                wLines.push(`- ${e.from} -> ${e.to}: ${rel}`);
            }
            if (state.characterWeb.recentShifts?.length) {
                wLines.push(`Recent shifts: ${state.characterWeb.recentShifts.slice(-2).join('; ')}`);
            }
            sections.push(wLines.join('\n'));
        }
    }

    // 4. Established Continuity (Key Intel & Open Questions — public/narrative memory only, NO secret payoffs!)
    if (hasIntel) {
        const cLines = [`[CONTINUITY — ${state.chronicle.storyType || 'Story'}]`];
        if (state.chronicle.keyIntel?.length) {
            cLines.push('Established Intel: ' + state.chronicle.keyIntel.slice(-4).map((i) => `${i.item}${i.meaning ? ` (${i.meaning})` : ''}`).join(' | '));
        }
        if (state.chronicle.unresolved?.length) {
            cLines.push('Open Questions (do NOT rush to answer unless earned): ' + state.chronicle.unresolved.slice(-4).map((u) => u.question).join(' | '));
        }
        sections.push(cLines.join('\n'));
    }

    // 5. Pacing Pulse & Blind Foreshadowing Brief
    const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const brief = state.activeBrief || { mode: 'breathe' };
    const targetThread = brief.targetThreadId
        ? (state.chronicle?.threads || []).find((t) => t.id === brief.targetThreadId && t.status === 'active')
        : null;

    // Guardrail: if thread already had a breadcrumb planted in THIS exact sceneNumber, downgrade to 'breathe'
    const alreadyPlantedThisScene = Boolean(
        targetThread &&
        brief.mode !== 'payoff' &&
        targetThread.lastPlantedScene === state.scene?.sceneNumber,
    );

    const pLines = ['[NARRATIVE PULSE & PACING DIRECTIVE]'];

    if (alreadyPlantedThisScene || brief.mode === 'breathe' || effectivePacing === 'aftermath') {
        pLines.push(
            `Mode: ${effectivePacing === 'aftermath' ? 'AFTERMATH / BREATHING ROOM' : 'NATURAL DRIFT (SCENE LOCK)'}`,
            'Directive: Let the current moment breathe at its natural human pace. Deepen atmosphere, subtext, or emotional aftermath of what just occurred. Do NOT inject external plot interruptions, sudden couriers, or new narrative hooks this turn.',
        );
    } else if (brief.mode === 'seed' && (targetThread || brief.writerInstruction)) {
        const clue = brief.writerInstruction || targetThread?.currentBreadcrumb?.clue || '';
        const windowCond = brief.opportunityWindow || targetThread?.currentBreadcrumb?.opportunityWindow || 'only if a quiet, natural pause allows it';
        if (clue) {
            pLines.push(
                'Mode: SUBTLE FORESHADOWING SEED [PACING LOCK: STRICTLY NO PAYOFF]',
                `Opportunity Window: ${windowCond}`,
                `Micro-detail to plant (ONLY if the Opportunity Window fits this exact moment): ${clue}`,
                'Hard Constraint: If the current dialogue/action is too intense or does not fit the Opportunity Window, IGNORE this seed completely for now. If you weave it in, treat it as an unemphasized background detail (1–2 sentences max). Characters MUST NOT deduce its hidden meaning, interrogate it into a plot reveal, or escalate it.',
            );
        }
    } else if (brief.mode === 'pressure' && (targetThread || brief.writerInstruction)) {
        const cue = brief.writerInstruction || targetThread?.currentBreadcrumb?.clue || '';
        const windowCond = brief.opportunityWindow || targetThread?.currentBreadcrumb?.opportunityWindow || 'when tension naturally permits';
        if (cue) {
            pLines.push(
                'Mode: RISING PRESSURE [COMPLICATION ONLY — DO NOT RESOLVE]',
                `Opportunity Window: ${windowCond}`,
                `Complication / Shadow: ${cue}`,
                'Hard Constraint: Let the friction or indirect consequence be felt if the Opportunity Window fits, but DO NOT trigger the final revelation or climax yet.',
            );
        }
    } else if (brief.mode === 'payoff' && targetThread && targetThread.phase === 'ready') {
        const plantedCount = targetThread.plantedBreadcrumbs?.length || 0;
        const reqCount = targetThread.requiredSeeds ?? 2;
        if (plantedCount >= reqCount) {
            const payoffText = brief.writerInstruction || targetThread.secretPayoff;
            const win = brief.opportunityWindow || targetThread.payoffWindow || 'when dramatically earned in the scene';
            pLines.push(
                'Mode: RIPE PAYOFF UNLOCKED',
                `Trigger Condition: ${win}`,
                `Dramatic Turning Point (execute ONLY if Trigger Condition is met in this scene): ${payoffText}`,
            );
        } else {
            // Safety clamp if payoff was somehow set prematurely
            pLines.push(
                'Mode: SUBTLE BUILDUP ONLY (Payoff locked — needs more groundwork)',
                `Micro-detail (optional): ${targetThread.currentBreadcrumb?.clue || brief.writerInstruction || 'Let scene flow naturally.'}`,
            );
        }
    } else if (brief.mode === 'nudge' && brief.writerInstruction) {
        pLines.push(
            'Mode: GENTLE SCENE IMPULSE',
            `Optional Nudge (to prevent stagnation, without derailing character agency): ${brief.writerInstruction}`,
        );
    } else {
        pLines.push(
            `Mode: ${effectivePacing === 'arc' ? 'ACTIVE MOMENTUM' : 'NATURAL FLOW'}`,
            'Directive: Follow the organic consequences of the scene without forcing artificial plot turns.',
        );
    }

    sections.push(pLines.join('\n'));
    sections.push('</actave_fiction_advise>');

    return sections.join('\n\n');
}

/**
 * Builds prompts for Worker #1: PULSE (Archivist)
 * Runs quickly after an AI response to update Scene, Knowledge, Web, and verify Breadcrumbs + Scene Momentum.
 */
function buildPulsePrompts(state, recentMessages, settings, { userName, charName }) {
    const langRule = langInstruction(settings.stateLanguage);

    const activeBriefInfo = state.activeBrief?.targetThreadId
        ? {
            mode: state.activeBrief.mode,
            targetThreadId: state.activeBrief.targetThreadId,
            clueRequested: state.activeBrief.writerInstruction ||
                state.chronicle.threads.find((t) => t.id === state.activeBrief.targetThreadId)?.currentBreadcrumb?.clue || '',
        }
        : null;

    const compactCurrentState = {
        scene: state.scene,
        characterWeb: state.characterWeb,
        knowledgeState: state.knowledgeState,
        keyIntel: state.chronicle.keyIntel,
        unresolved: state.chronicle.unresolved,
        activeBriefTested: activeBriefInfo,
    };

    const systemPrompt = `You are PULSE (The Archivist) for an interactive literary roleplay engine.
Your job is to read the latest exchange and output ONLY a valid JSON object updating the immediate story state. No markdown commentary outside JSON.
${langRule}

CRITICAL RULES FOR SCENE MOMENTUM ("momentum"):
- "continuous": The characters are STILL in the same continuous scene/conversation/moment. Even if 20 messages pass on a balcony, if they haven't changed location, skipped time, hit a major climax, or stalled in repetitive loops, momentum MUST be "continuous".
- "scene_shift": Characters moved to a new location, parted ways, someone new entered and changed the scene configuration, or a distinct scene cut occurred.
- "timeskip": Explicit passage of hours, night-to-morning, days, or longer.
- "climax": A major emotional catharsis, confrontation, betrayal, or pivotal reveal JUST happened in this latest message (meaning the story will need breathing room next).
- "stagnation": Characters are visibly looping the exact same beats/phrases with zero new information, emotion, or forward motion.

CRITICAL RULES FOR EPISTEMIC FIREWALL ("knowledgeState"):
- Track every relevant NPC (NEVER include ${userName} as an NPC row unless tracking what NPCs know about ${userName}).
- Information ONLY enters "knows" if the character witnessed it, was explicitly told in-scene, or deduced it from direct evidence shown on-screen.
- Keep "doesNotKnow" for important story facts/secrets present in the narrative that this NPC is still blind to.
- Keep "believesIncorrectly" for active misunderstandings, lies they believed, or false assumptions.
- "secretAgenda": private goal or hidden motive of this NPC (if implied by their behavior/card; keep concise).

CRITICAL RULES FOR BREADCRUMB VERIFICATION ("breadcrumbCheck"):
- If "activeBriefTested" is non-null, check the LATEST assistant reply ONLY:
  - Did the prose organically include the requested clue/symptom (if mode was "seed" or "pressure")? Set "wasNaturallyPlanted": true ONLY if it actually appeared in the text! If the writer skipped it because the scene was busy, set false.
  - If mode was "payoff", did the major turning point actually happen in the latest reply? Set "wasPayoffResolved": true ONLY if it genuinely happened.`;

    const userPrompt = `PROTAGONIST (Human): ${userName}
MAIN CHARACTER: ${charName}

CURRENT STATE JSON:
${JSON.stringify(compactCurrentState, null, 2)}

RECENT CHAT EXCHANGE (chronological, newest last):
${recentMessages}

Return a single JSON object matching this exact structure:
{
  "momentum": "continuous | scene_shift | timeskip | climax | stagnation",
  "momentumReason": "1 short sentence explaining why",
  "scene": {
    "dateTime": "updated in-world date/time",
    "location": "updated specific location",
    "atmosphere": "concise mood/sensory tone",
    "presentCharacters": [
      { "name": "Name", "status": "current action/posture", "condition": "physical/emotional state", "notes": "short relevant note" }
    ]
  },
  "characterWeb": {
    "edges": [
      { "from": "NameA", "to": "NameB", "relationship": "role/bond", "attitude": "current attitude", "tensionTrust": "e.g. High tension / Cautious trust" }
    ],
    "recentShift": "empty string if nothing changed this turn, OR 1 concise line describing a relationship shift that just occurred"
  },
  "knowledgeState": [
    {
      "name": "NPC Name",
      "knows": ["fact 1", "fact 2"],
      "doesNotKnow": ["important thing they don't know"],
      "believesIncorrectly": ["false assumption if any"],
      "secretAgenda": "hidden motive if any, else empty string"
    }
  ],
  "newIntel": [
    { "item": "new important fact surfaced (if any)", "origin": "how learned", "meaning": "why it matters" }
  ],
  "resolvedIntelItems": ["exact item text if obsolete"],
  "newUnresolved": [
    { "question": "new open question/mystery raised (if any)", "whyItMatters": "stakes" }
  ],
  "answeredQuestions": ["exact question text that got answered in this exchange"],
  "breadcrumbCheck": {
    "threadId": "${activeBriefInfo?.targetThreadId || ''}",
    "wasNaturallyPlanted": false,
    "plantedDetail": "short quote/summary of how it was planted, or empty string",
    "wasPayoffResolved": false
  }
}`;

    return { systemPrompt, userPrompt };
}

/**
 * Builds prompts for Worker #2: DIRECTOR (Showrunner)
 * Runs ONLY on scene shifts, timeskips, stagnation, bootstrap, or manual user request!
 */
function buildDirectorPrompts(state, recentMessages, charContext, settings, { userName, charName, triggerReason }) {
    const langRule = langInstruction(settings.stateLanguage);

    const directorStateView = {
        sceneNumber: state.scene.sceneNumber,
        momentum: state.scene.momentum,
        scene: state.scene,
        storyType: state.chronicle.storyType,
        keyIntel: state.chronicle.keyIntel,
        unresolved: state.chronicle.unresolved,
        offScreen: state.chronicle.offScreen,
        threads: state.chronicle.threads,
        characterWeb: state.characterWeb,
        knowledgeState: state.knowledgeState.characters,
    };

    const systemPrompt = `You are THE SHOWRUNNER (Narrative Director) working behind the curtain of a literary roleplay.
You DO NOT write story prose. You manage long-term dramatic structure, off-screen world movement, Chekhov's guns ("threads"), and prepare ONE spoiler-free micro-brief for the scene writer.
${langRule}

CORE LITERARY PHILOSOPHY — SOLVING THE "IMPATIENT CHEKHOV'S GUN" PROBLEM:
1. The prose writer is BLIND to future twists. Anything you put in "secretPayoff" is HIDDEN from the prose writer until a thread reaches phase "ready" AND payoff is unlocked!
2. Anything you put in "currentBreadcrumb.clue" or "activeBrief.writerInstruction" (for "seed" / "pressure") WILL be read by the prose writer. Therefore:
   - NEVER reveal the twist, culprit, or future climax inside "clue" or "seed/pressure writerInstruction"!
   - Write ONLY an observable, mundane-seeming symptom, sensory detail, behavioral quirk, or indirect echo (e.g., instead of "Marcus is a spy who stole the cipher", write "Marcus casually moves his ledger over an ink stain when someone walks past his desk").
3. NO TURN TIMERS — USE RIPENESS & OPPORTUNITY WINDOWS:
   - A thread progresses: "dormant" -> "seed" -> "pressure" -> "ready" -> "resolved".
   - A thread CANNOT advance to "ready" until its confirmed "plantedBreadcrumbs" count is >= "requiredSeeds" (distinct scenes of buildup!).
   - Every breadcrumb and payoff MUST specify an "opportunityWindow" — a semantic situation when it fits organically (e.g., "When characters have a quiet moment indoors or discuss travel plans", NOT "in 3 turns").
4. RESPECT USER THREADS & PACING WAVE:
   - Threads with origin="user" are the human co-author's cherished plans — nurture them with great buildup, never delete or contradict them.
   - ${settings.autoGenerateHooks ? `You MAY create at most 1 new hidden thread (origin="director", spoilerHidden=true) ONLY if active threads < ${settings.maxActiveThreads} and the story naturally invites an intriguing undercurrent.` : 'Do NOT invent new threads automatically; only manage existing threads and off-screen world consistency.'}
   - If momentum just hit "climax", set pacingMode="aftermath" and activeBrief.mode="breathe" so characters get emotional room to breathe without new hooks!`;

    const userPrompt = `TRIGGER FOR SHOWRUNNER: ${triggerReason}
PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}

CHARACTER & WORLD CARD SUMMARY:
${charContext || '(not provided)'}

CURRENT FULL DIRECTOR STATE (including hidden payoffs):
${JSON.stringify(directorStateView, null, 2)}

RECENT STORY CONTEXT:
${recentMessages}

Output ONLY a valid JSON object with this structure:
{
  "storyType": "Detective | Political | Adventure | World-driven | Character-driven | Other",
  "pacingMode": "drift | arc | aftermath",
  "offScreen": [
    {
      "who": "Faction or absent NPC (MAX 2 entries total)",
      "doing": "what they are actively doing off-screen right now",
      "connectionToUser": "how this will eventually touch the story",
      "heat": 1
    }
  ],
  "threadUpdates": [
    {
      "id": "existing thread id",
      "phase": "dormant | seed | pressure | ready | resolved",
      "currentBreadcrumb": {
        "clue": "STRICTLY SPOILER-FREE observable symptom/detail for next buildup step",
        "opportunityWindow": "semantic situation when this clue fits naturally"
      },
      "payoffWindow": "semantic dramatic condition for the eventual climax",
      "lastShift": "short note on why phase/clue updated"
    }
  ],
  "newThread": null,
  "activeBrief": {
    "mode": "breathe | seed | pressure | payoff | nudge",
    "targetThreadId": "id of chosen thread, or null if mode is breathe/nudge",
    "writerInstruction": "Exact spoiler-safe instruction for the scene writer (if mode=breathe, explain what emotional/atmospheric beat to let breathe; if seed/pressure, ONLY the symptom without revealing secretPayoff; if payoff on a READY thread, full dramatic instruction)",
    "opportunityWindow": "when in the upcoming scene this instruction applies"
  }
}

Note: If proposing "newThread" (only when allowed and needed), format it as:
{
  "title": "Full director title (can name twist)",
  "publicHint": "Mysterious non-spoilery teaser label for Player UI (e.g. 'Тихий интерес архивариуса')",
  "secretPayoff": "The full hidden twist/arc resolution",
  "requiredSeeds": ${settings.defaultRequiredSeeds || 2},
  "phase": "seed",
  "currentBreadcrumb": {
    "clue": "First subtle, spoiler-free symptom",
    "opportunityWindow": "When it fits naturally"
  },
  "payoffWindow": "Semantic condition when the gun should eventually fire"
}`;

    return { systemPrompt, userPrompt };
}

/**
 * Workshop #1: Decomposes a raw user idea into a multi-stage Chekhov's Gun Thread.
 */
function buildWorkshopDecomposePrompts({ rawIdea, surpriseMe, requiredSeeds, state, recentMessages, charContext, settings, userName, charName }) {
    const langRule = langInstruction(settings.stateLanguage);

    const systemPrompt = `You are a master literary dramaturg in the Co-Author Workshop.
The user wants to plant a future plot arc or Chekhov's gun into their interactive story.
${surpriseMe
        ? 'MODE: "SURPRISE ME" — Take the user\'s seed direction and flesh out a rich, twisty, emotionally resonant "secretPayoff" with concrete details they didn\'t explicitly specify, while keeping "publicHint" enigmatic and spoiler-free so the user can turn on Spoiler Shield and be genuinely surprised!'
        : 'MODE: CO-AUTHOR — Faithfully structure the user\'s exact narrative vision into clean dramatic stages without distorting their intent.'}
${langRule}

Remember: "currentBreadcrumb.clue" will be shown to the prose model during early buildup, so it MUST NOT contain the spoiler/payoff — only an intriguing, grounded first symptom, detail, or behavioral tell!`;

    const userPrompt = `PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}
CHARACTER / SETTING SUMMARY:
${charContext || '(none)'}

CURRENT SCENE & KNOWN FACTS:
Location: ${state.scene?.location || 'Unknown'}, Time: ${state.scene?.dateTime || 'Unknown'}
Unresolved Questions: ${(state.chronicle?.unresolved || []).map((u) => u.question).join('; ') || 'None'}

RECENT MESSAGES:
${recentMessages || '(start of story)'}

USER'S RAW IDEA / WISH:
"""
${rawIdea}
"""
REQUIRED BUILDUP SCENES: ${requiredSeeds}

Return ONLY a valid JSON object:
{
  "title": "Concise internal title of the arc",
  "publicHint": "Atmospheric, non-spoilery label safe to show under Fog of War",
  "secretPayoff": "Detailed description of the true secret, stakes, and how it pays off when ripe",
  "phase": "seed",
  "requiredSeeds": ${requiredSeeds},
  "currentBreadcrumb": {
    "clue": "Spoiler-free concrete symptom/detail for the very first foreshadowing beat",
    "opportunityWindow": "Semantic situation when this first hint fits organically"
  },
  "payoffWindow": "Semantic dramatic condition when the final reveal/turning point should trigger"
}`;

    return { systemPrompt, userPrompt };
}

/**
 * Workshop #2: Brainstorms 3 narrative arc ideas (or 1 blind hidden twist) from the current story.
 */
function buildWorkshopBrainstormPrompts({ count = 3, blindMode = false, state, recentMessages, charContext, settings, userName, charName }) {
    const langRule = langInstruction(settings.stateLanguage);

    const systemPrompt = `You are Actave's Story Workshop — an inventive, literary narrative designer who despises clichés and cheap melodrama.
Propose ${count} distinct, compelling future story threads / Chekhov's guns rooted organically in the characters' psychology, blind spots, setting, and recent events.
${blindMode ? 'IMPORTANT: This will be injected directly behind a Spoiler Shield to surprise the player! Make "publicHint" intriguing but completely non-spoilery.' : ''}
${langRule}
Ensure every "currentBreadcrumb.clue" is strictly a subtle symptom (zero spoilers for the prose model!).`;

    const userPrompt = `PROTAGONIST: ${userName} | MAIN CHARACTER: ${charName}
CHARACTER / WORLD CONTEXT:
${charContext || '(none)'}

EXISTING THREADS (avoid duplicating these):
${(state.chronicle?.threads || []).map((t) => `- ${t.title}: ${t.secretPayoff}`).join('\n') || '(none yet)'}

KNOWLEDGE STATE & BLIND SPOTS:
${JSON.stringify(state.knowledgeState?.characters || [], null, 2)}

RECENT STORY EXCHANGE:
${recentMessages || '(beginning of story)'}

Return ONLY a valid JSON object:
{
  "proposals": [
    {
      "title": "Arc title",
      "publicHint": "Spoiler-free mysterious label",
      "pitch": "1-2 sentence pitch explaining why this makes the story richer",
      "secretPayoff": "Full hidden twist / dramatic resolution",
      "requiredSeeds": ${settings.defaultRequiredSeeds || 2},
      "currentBreadcrumb": {
        "clue": "Subtle first foreshadowing detail (no spoilers!)",
        "opportunityWindow": "When to slip this detail in naturally"
      },
      "payoffWindow": "When the arc should climax"
    }
  ]
}`;

    return { systemPrompt, userPrompt };
}


/* ================= src/engine.js ================= */
/**
 * Actave's Fiction Advise — Core Narrative Engine, Deterministic Reducers & Prompt Injection
 */




let engineStatus = {
    busy: false,
    worker: null, // 'pulse' | 'director' | 'workshop' | null
    label: 'Готов',
    lastError: null,
};

const statusListeners = new Set();

function onEngineStatusChange(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
}

function setStatus(patch) {
    engineStatus = { ...engineStatus, ...patch };
    for (const fn of statusListeners) {
        try {
            fn(engineStatus);
        } catch (e) {
            console.warn("[Actave's Fiction Advise] Status listener error:", e);
        }
    }
}

function getEngineStatus() {
    return engineStatus;
}

/**
 * Formats the last N chat messages cleanly (stripping <think>, psyche HTML, old trackers).
 */
function getRecentChatExcerpt(maxMessages = 6) {
    const context = SillyTavern.getContext();
    const chat = context.chat;
    if (!Array.isArray(chat) || chat.length === 0) return '';

    const slice = chat
        .filter((m) => m && !m.is_system && typeof m.mes === 'string')
        .slice(-Math.max(1, maxMessages));

    return slice
        .map((m) => {
            const speaker = m.name || (m.is_user ? context.name1 || 'User' : context.name2 || 'Character');
            const cleaned = cleanMessageText(m.mes);
            return `[${speaker}]:\n${cleaned}`;
        })
        .filter((s) => s.trim().length > 0)
        .join('\n\n---\n\n');
}

function getCharacterSummary() {
    const context = SillyTavern.getContext();
    const parts = [];
    try {
        if (typeof context.getCharacterCardFields === 'function') {
            const fields = context.getCharacterCardFields();
            if (fields?.description) parts.push(`Description: ${fields.description.slice(0, 1800)}`);
            if (fields?.personality) parts.push(`Personality: ${fields.personality.slice(0, 800)}`);
            if (fields?.scenario) parts.push(`Scenario: ${fields.scenario.slice(0, 800)}`);
            if (fields?.persona) parts.push(`User Persona: ${fields.persona.slice(0, 600)}`);
        } else if (context.characterId !== undefined && context.characters?.[context.characterId]) {
            const ch = context.characters[context.characterId];
            if (ch.description) parts.push(`Description: ${ch.description.slice(0, 1800)}`);
            if (ch.personality) parts.push(`Personality: ${ch.personality.slice(0, 800)}`);
            if (ch.scenario) parts.push(`Scenario: ${ch.scenario.slice(0, 800)}`);
        }
    } catch {
        // Ignore in group chats or when no card selected
    }
    return parts.join('\n\n');
}

/**
 * Pure deterministic reducer applying PULSE (Archivist) delta to StoryState.
 */
function applyPulseResult(prevState, pulse, mesId = null) {
    const next = deepClone(prevState);
    if (!pulse || typeof pulse !== 'object') return next;

    const validMomentums = ['continuous', 'scene_shift', 'timeskip', 'climax', 'stagnation'];
    const momentum = validMomentums.includes(pulse.momentum) ? pulse.momentum : 'continuous';
    next.scene.momentum = momentum;

    // Advance sceneNumber ONLY on genuine scene boundary or timeskip (never on mere message count!)
    if (momentum === 'scene_shift' || momentum === 'timeskip') {
        next.scene.sceneNumber = (Number(next.scene.sceneNumber) || 1) + 1;
        // Clear automatic aftermath lock once a new scene begins
        if (next.scene.pacingMode === 'aftermath') {
            next.scene.pacingMode = 'drift';
        }
    } else if (momentum === 'climax') {
        next.scene.pacingMode = 'aftermath';
    }

    // Update immediate Scene State
    if (pulse.scene && typeof pulse.scene === 'object') {
        if (typeof pulse.scene.dateTime === 'string' && pulse.scene.dateTime.trim()) {
            next.scene.dateTime = pulse.scene.dateTime.trim();
        }
        if (typeof pulse.scene.location === 'string' && pulse.scene.location.trim()) {
            next.scene.location = pulse.scene.location.trim();
        }
        if (typeof pulse.scene.atmosphere === 'string' && pulse.scene.atmosphere.trim()) {
            next.scene.atmosphere = pulse.scene.atmosphere.trim();
        }
        if (Array.isArray(pulse.scene.presentCharacters)) {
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

    // Merge Character Web edges (preserving off-screen pairs!)
    if (pulse.characterWeb && typeof pulse.characterWeb === 'object') {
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

    // Merge Knowledge State (Epistemic Firewall — preserving absent NPCs!)
    if (Array.isArray(pulse.knowledgeState)) {
        for (const inc of pulse.knowledgeState) {
            if (!inc?.name) continue;
            const nLow = String(inc.name).trim().toLowerCase();
            const cleanArr = (arr) => (Array.isArray(arr) ? arr.map((x) => String(x).trim()).filter(Boolean) : []);
            const existing = next.knowledgeState.characters.find((c) => c.name.toLowerCase() === nLow);
            if (existing) {
                if (Array.isArray(inc.knows)) existing.knows = cleanArr(inc.knows);
                if (Array.isArray(inc.doesNotKnow)) existing.doesNotKnow = cleanArr(inc.doesNotKnow);
                if (Array.isArray(inc.believesIncorrectly)) existing.believesIncorrectly = cleanArr(inc.believesIncorrectly);
                if (typeof inc.secretAgenda === 'string' && inc.secretAgenda.trim()) {
                    existing.secretAgenda = inc.secretAgenda.trim();
                }
            } else {
                next.knowledgeState.characters.push({
                    name: String(inc.name).trim(),
                    knows: cleanArr(inc.knows),
                    doesNotKnow: cleanArr(inc.doesNotKnow),
                    believesIncorrectly: cleanArr(inc.believesIncorrectly),
                    secretAgenda: String(inc.secretAgenda || '').trim(),
                });
            }
        }
    }

    // Update Key Intel & Unresolved Questions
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

    // Verify Breadcrumb / Payoff execution
    const bc = pulse.breadcrumbCheck;
    if (bc && bc.threadId) {
        const thread = next.chronicle.threads.find((t) => t.id === bc.threadId);
        if (thread) {
            if (bc.wasPayoffResolved && thread.phase === 'ready') {
                thread.phase = 'resolved';
                thread.status = 'resolved';
                thread.lastShift = `Развязка сыграла в сцене #${next.scene.sceneNumber}`;
                next.scene.pacingMode = 'aftermath';
                next.activeBrief = {
                    mode: 'breathe',
                    targetThreadId: null,
                    writerInstruction: 'Major thread resolved. Let characters process the aftermath without new plot hooks.',
                    opportunityWindow: 'Immediate aftermath',
                    generatedAtScene: next.scene.sceneNumber,
                };
            } else if (bc.wasNaturallyPlanted && thread.phase !== 'resolved') {
                const alreadyInScene = thread.plantedBreadcrumbs.some(
                    (b) => b.sceneNumber === next.scene.sceneNumber,
                );
                if (!alreadyInScene) {
                    thread.plantedBreadcrumbs.push({
                        sceneNumber: next.scene.sceneNumber,
                        detail: String(bc.plantedDetail || 'Деталь подводки органично вплетена').trim(),
                        mesId: mesId ?? next.lastProcessedMesId,
                    });
                }
                thread.lastPlantedScene = next.scene.sceneNumber;

                const count = thread.plantedBreadcrumbs.length;
                const req = Math.max(1, Number(thread.requiredSeeds) || 2);
                if (count >= req) {
                    thread.phase = 'ready';
                    thread.lastShift = `Накоплено подводок (${count}/${req}) — нить созрела для окна развязки`;
                } else if (count >= Math.ceil(req / 2) && (thread.phase === 'dormant' || thread.phase === 'seed')) {
                    thread.phase = 'pressure';
                    thread.lastShift = `Посев закреплён (${count}/${req}) — переход к мягкому нагнетанию`;
                } else if (thread.phase === 'dormant') {
                    thread.phase = 'seed';
                }

                // Switch activeBrief to 'breathe' for the rest of THIS scene so the hint isn't repeated!
                next.activeBrief = {
                    mode: 'breathe',
                    targetThreadId: null,
                    writerInstruction: 'Foreshadowing seed already planted in this scene. Let the conversation flow naturally without repeating the clue.',
                    opportunityWindow: '',
                    generatedAtScene: next.scene.sceneNumber,
                };
            }
        }
    }

    // If climax occurred, enforce aftermath breathing room immediately
    if (momentum === 'climax') {
        next.activeBrief = {
            mode: 'breathe',
            targetThreadId: null,
            writerInstruction: 'Emotional/dramatic peak just occurred. Give characters quiet room to react and breathe; introduce zero external hooks.',
            opportunityWindow: 'Immediate aftermath',
            generatedAtScene: next.scene.sceneNumber,
        };
    }

    return next;
}

/**
 * Pure deterministic reducer applying DIRECTOR (Showrunner) plan with hard anti-rush guardrails.
 */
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

    // Off-screen world movements (strictly max 2!)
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

    // Apply updates to existing threads WITH hard ripeness guardrail
    if (Array.isArray(dir.threadUpdates)) {
        const validPhases = ['dormant', 'seed', 'pressure', 'ready', 'resolved'];
        for (const upd of dir.threadUpdates) {
            if (!upd?.id) continue;
            const thread = next.chronicle.threads.find((t) => t.id === upd.id);
            if (!thread || thread.status === 'paused') continue;

            if (validPhases.includes(upd.phase)) {
                let targetPhase = upd.phase;
                const plantedCount = thread.plantedBreadcrumbs?.length || 0;
                const req = Math.max(1, Number(thread.requiredSeeds) || 2);

                // HARD GUARDRAIL: Director LLM CANNOT jump a thread to 'ready' before requiredSeeds are planted!
                if (targetPhase === 'ready' && plantedCount < req) {
                    targetPhase = plantedCount > 0 ? 'pressure' : 'seed';
                }
                thread.phase = targetPhase;
                if (targetPhase === 'resolved') {
                    thread.status = 'resolved';
                }
            }

            if (upd.currentBreadcrumb && typeof upd.currentBreadcrumb === 'object') {
                if (typeof upd.currentBreadcrumb.clue === 'string' && upd.currentBreadcrumb.clue.trim()) {
                    thread.currentBreadcrumb.clue = upd.currentBreadcrumb.clue.trim();
                }
                if (typeof upd.currentBreadcrumb.opportunityWindow === 'string' && upd.currentBreadcrumb.opportunityWindow.trim()) {
                    thread.currentBreadcrumb.opportunityWindow = upd.currentBreadcrumb.opportunityWindow.trim();
                }
            }

            if (typeof upd.payoffWindow === 'string' && upd.payoffWindow.trim()) {
                thread.payoffWindow = upd.payoffWindow.trim();
            }
            if (typeof upd.lastShift === 'string' && upd.lastShift.trim()) {
                thread.lastShift = upd.lastShift.trim();
            }
        }
    }

    // Optionally add 1 new Showrunner thread if within limits
    const activeCount = next.chronicle.threads.filter((t) => t.status === 'active').length;
    if (
        dir.newThread &&
        typeof dir.newThread === 'object' &&
        dir.newThread.title &&
        dir.newThread.secretPayoff &&
        settings.autoGenerateHooks &&
        activeCount < (Number(settings.maxActiveThreads) || 4)
    ) {
        const nt = dir.newThread;
        const created = {
            id: uid('thr'),
            title: String(nt.title).trim(),
            publicHint: String(nt.publicHint || 'Скрытое течение сюжета').trim(),
            origin: 'director',
            spoilerHidden: true,
            status: 'active',
            phase: nt.phase === 'dormant' ? 'dormant' : 'seed',
            secretPayoff: String(nt.secretPayoff).trim(),
            requiredSeeds: Math.max(1, Number(nt.requiredSeeds) || Number(settings.defaultRequiredSeeds) || 2),
            plantedBreadcrumbs: [],
            lastPlantedScene: 0,
            currentBreadcrumb: {
                clue: String(nt.currentBreadcrumb?.clue || '').trim(),
                opportunityWindow: String(nt.currentBreadcrumb?.opportunityWindow || 'Когда в сцене возникнет естественная пауза').trim(),
            },
            payoffWindow: String(nt.payoffWindow || 'Когда накопятся улики и наступит подходящий драматический момент').trim(),
            lastShift: `Создано Шоураннером (Сцена #${next.scene.sceneNumber})`,
        };
        next.chronicle.threads.push(created);

        // If activeBrief targeted the newly created thread without an ID, link it
        if (!dir.activeBrief?.targetThreadId && (dir.activeBrief?.mode === 'seed')) {
            dir.activeBrief.targetThreadId = created.id;
        }
    }

    // Set Active Brief (with hard spoiler protection!)
    if (dir.activeBrief && typeof dir.activeBrief === 'object') {
        const validModes = ['breathe', 'seed', 'pressure', 'payoff', 'nudge'];
        let mode = validModes.includes(dir.activeBrief.mode) ? dir.activeBrief.mode : 'breathe';
        let targetId = dir.activeBrief.targetThreadId || null;
        let instruction = String(dir.activeBrief.writerInstruction || '').trim();
        let oppWindow = String(dir.activeBrief.opportunityWindow || '').trim();

        const targetThread = targetId
            ? next.chronicle.threads.find((t) => t.id === targetId && t.status === 'active')
            : null;

        // Prevent premature payoff leak!
        if (mode === 'payoff') {
            const planted = targetThread?.plantedBreadcrumbs?.length || 0;
            const req = Math.max(1, Number(targetThread?.requiredSeeds) || 2);
            if (!targetThread || targetThread.phase !== 'ready' || planted < req) {
                mode = targetThread ? 'pressure' : 'breathe';
                instruction = targetThread?.currentBreadcrumb?.clue || 'Let the current scene unfold naturally.';
                oppWindow = targetThread?.currentBreadcrumb?.opportunityWindow || '';
            }
        }

        // Prevent repeating a seed in the exact same scene where it was already planted
        if ((mode === 'seed' || mode === 'pressure') && targetThread && targetThread.lastPlantedScene === next.scene.sceneNumber) {
            mode = 'breathe';
            targetId = null;
            instruction = 'Let the scene continue naturally without forcing additional plot hooks.';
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

/**
 * Decides if DIRECTOR (Showrunner) should run automatically after Pulse — ZERO message-count timers!
 */
function shouldTriggerDirector(updatedState, settings) {
    if (!settings.autoDirector || !settings.workers?.director?.enabled) {
        return { shouldRun: false, reason: '' };
    }

    const momentum = updatedState.scene?.momentum;
    if (momentum === 'scene_shift') {
        return { shouldRun: true, reason: `Смена сцены (переход к Сцене #${updatedState.scene.sceneNumber})` };
    }
    if (momentum === 'timeskip') {
        return { shouldRun: true, reason: `Скачок времени в мире (Сцена #${updatedState.scene.sceneNumber})` };
    }
    if (momentum === 'stagnation') {
        return { shouldRun: true, reason: 'Обнаружен застой в сцене — нужен деликатный импульс' };
    }

    const activeThreads = (updatedState.chronicle?.threads || []).filter((t) => t.status === 'active');
    if (activeThreads.length === 0 && settings.autoGenerateHooks) {
        return { shouldRun: true, reason: 'Инициализация первых сюжетных нитей истории' };
    }

    return { shouldRun: false, reason: '' };
}

/**
 * Checks whether the currently active Chat Completion preset uses the {{actave_advise}} macro
 * in an enabled prompt entry, to prevent duplicate prompt injection in 'auto' mode.
 */
function isMacroActiveInCurrentPreset() {
    try {
        const context = SillyTavern.getContext();
        const oai = context.chatCompletionSettings;
        if (!oai || !Array.isArray(oai.prompts)) return false;

        const orderEntry = Array.isArray(oai.prompt_order)
            ? (oai.prompt_order.find((po) => po.character_id === 100001) || oai.prompt_order[0])
            : null;
        const enabledIds = new Set(
            orderEntry?.order
                ? orderEntry.order.filter((x) => x.enabled).map((x) => x.identifier)
                : oai.prompts.filter((p) => p.enabled).map((p) => p.identifier),
        );

        return oai.prompts.some(
            (p) =>
                enabledIds.has(p.identifier) &&
                typeof p.content === 'string' &&
                (p.content.includes(`{{${MACRO_NAME}}}`) || p.content.includes('{{actave_advice}}')),
        );
    } catch {
        return false;
    }
}

/**
 * Computes the formatted writer injection string for the current chat state.
 */
function getFormattedWriterBlock() {
    const settings = getSettings();
    if (!settings.enabled || isInternalAdviseCall()) return '';

    const context = SillyTavern.getContext();
    const state = getStoryState();
    const recentText = getRecentChatExcerpt(2);
    return buildWriterInjection(state, {
        recentText,
        userName: context.name1 || '{{user}}',
        charName: context.name2 || '{{char}}',
    });
}

/**
 * Synchronizes Actave's Fiction Advise's prompt injection with SillyTavern's extension_prompts & optional preset variable.
 */
function refreshPromptInjection({ clearOnly = false } = {}) {
    const context = SillyTavern.getContext();
    if (typeof context.setExtensionPrompt !== 'function') return;

    const settings = getSettings();
    if (clearOnly || !settings.enabled) {
        context.setExtensionPrompt(EXTENSION_PROMPT_KEY, '', settings.injectionPosition, settings.injectionDepth, false, settings.injectionRole);
        return;
    }

    const state = getStoryState();

    // Optional integration with Sunflower's Jumble {{getvar::narrative_shape}}
    if (settings.syncPresetNarrativeVar && typeof context.executeSlashCommandsWithOptions === 'function') {
        const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
        const shapeText = effectivePacing === 'arc'
            ? "Arc (via Actave's Fiction Advise). Stakes and consequences shift organically."
            : effectivePacing === 'aftermath'
                ? "Aftermath Drift (via Actave's Fiction Advise). Quiet emotional processing; zero forced turning points."
                : "Drift (via Actave's Fiction Advise). Atmosphere over destination; let mood and detail breathe.";
        try {
            // Use ST's direct local variable setter if exposed on context or silent STscript
            if (typeof context.chatMetadata?.variables === 'object') {
                context.chatMetadata.variables.narrative_shape = shapeText;
            }
        } catch {
            // Non-fatal
        }
    }

    const mode = settings.injectionMode || 'auto';
    if (mode === 'macro_only' || (mode === 'auto' && isMacroActiveInCurrentPreset())) {
        // Preset already places {{actave_advise}} explicitly — clear extension_prompt to avoid duplication!
        context.setExtensionPrompt(EXTENSION_PROMPT_KEY, '', settings.injectionPosition, settings.injectionDepth, false, settings.injectionRole);
        return;
    }

    const block = getFormattedWriterBlock();
    context.setExtensionPrompt(
        EXTENSION_PROMPT_KEY,
        block,
        Number(settings.injectionPosition) ?? 1,
        Number(settings.injectionDepth) ?? 2,
        false,
        Number(settings.injectionRole) ?? 0,
    );
}

/**
 * Runs PULSE (Archivist) on the latest chat state, then conditionally triggers DIRECTOR (Showrunner).
 */
async function runPulseCycle({ manual = false, forceDirector = false } = {}) {
    if (engineStatus.busy) {
        if (manual && typeof toastr !== 'undefined') {
            toastr.info("Actave's Fiction Advise уже обрабатывает запрос...");
        }
        return null;
    }

    const context = SillyTavern.getContext();
    const settings = getSettings();
    if (!settings.enabled && !manual) return null;

    const chat = context.chat;
    if (!Array.isArray(chat) || chat.length === 0) return null;

    const lastMesIdx = chat.length - 1;
    const lastMes = chat[lastMesIdx];
    const swipeId = lastMes?.swipe_id ?? 0;

    let state = getStoryState();

    setStatus({ busy: true, worker: 'pulse', label: '✦ Архивариус сверяет сцену…', lastError: null });
    try {
        const recent = getRecentChatExcerpt(settings.contextMessagesForPulse || 4);
        const { systemPrompt, userPrompt } = buildPulsePrompts(state, recent, settings, {
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
        });

        const rawReply = await callWorkerLLM('pulse', { systemPrompt, userPrompt });
        const pulseJson = extractJsonObject(rawReply);

        state = applyPulseResult(state, pulseJson, lastMesIdx);
        await saveStoryState(state, { recordSnapshot: true, mesId: lastMesIdx, swipeId });

        // Check if Showrunner should wake up (Scene Shift, Timeskip, Stagnation, Bootstrap, or Forced)
        const dirDecision = forceDirector
            ? { shouldRun: true, reason: 'Ручной вызов Шоураннера' }
            : shouldTriggerDirector(state, settings);

        if (dirDecision.shouldRun) {
            setStatus({ busy: true, worker: 'director', label: `✦ Режиссура: ${dirDecision.reason}…`, lastError: null });
            const dirRecent = getRecentChatExcerpt(settings.contextMessagesForDirector || 8);
            const charSummary = getCharacterSummary();
            const dirPrompts = buildDirectorPrompts(state, dirRecent, charSummary, settings, {
                userName: context.name1 || 'User',
                charName: context.name2 || 'Character',
                triggerReason: dirDecision.reason,
            });

            const rawDirReply = await callWorkerLLM('director', {
                systemPrompt: dirPrompts.systemPrompt,
                userPrompt: dirPrompts.userPrompt,
            });
            const dirJson = extractJsonObject(rawDirReply);
            state = applyDirectorResult(state, dirJson, settings);
            await saveStoryState(state, { recordSnapshot: true, mesId: lastMesIdx, swipeId });
        }

        refreshPromptInjection();
        setStatus({ busy: false, worker: null, label: 'Готов', lastError: null });
        return state;
    } catch (err) {
        const msg = err?.message || String(err);
        console.error("[Actave's Fiction Advise] Pulse/Director error:", err);
        setStatus({ busy: false, worker: null, label: 'Ошибка обновления', lastError: msg });
        if (manual && typeof toastr !== 'undefined') {
            toastr.error(msg, "Actave's Fiction Advise");
        }
        return null;
    }
}

/**
 * Runs ONLY the Director (Showrunner) pass on current state.
 */
async function runDirectorOnly(reason = 'Ручной пересмотр арок Шоураннером') {
    if (engineStatus.busy) {
        if (typeof toastr !== 'undefined') toastr.info("Actave's Fiction Advise уже занят...");
        return null;
    }

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const chat = context.chat || [];
    const lastMesIdx = chat.length - 1;
    const swipeId = chat[lastMesIdx]?.swipe_id ?? 0;

    let state = getStoryState();
    setStatus({ busy: true, worker: 'director', label: '✦ Режиссёр выстраивает темп сцены…', lastError: null });

    try {
        const recent = getRecentChatExcerpt(settings.contextMessagesForDirector || 8);
        const charSummary = getCharacterSummary();
        const { systemPrompt, userPrompt } = buildDirectorPrompts(state, recent, charSummary, settings, {
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
            triggerReason: reason,
        });

        const rawReply = await callWorkerLLM('director', { systemPrompt, userPrompt });
        const dirJson = extractJsonObject(rawReply);

        state = applyDirectorResult(state, dirJson, settings);
        await saveStoryState(state, { recordSnapshot: lastMesIdx >= 0, mesId: Math.max(0, lastMesIdx), swipeId });
        refreshPromptInjection();

        setStatus({ busy: false, worker: null, label: 'Готов', lastError: null });
        return state;
    } catch (err) {
        const msg = err?.message || String(err);
        console.error("[Actave's Fiction Advise] Director error:", err);
        setStatus({ busy: false, worker: null, label: 'Ошибка Шоураннера', lastError: msg });
        if (typeof toastr !== 'undefined') toastr.error(msg, "Actave's Fiction Advise — Шоураннер");
        return null;
    }
}

/**
 * Workshop: Decomposes a user's raw idea into a structured Chekhov's Gun thread and adds it to Chronicle.
 */
async function workshopCreateThreadFromIdea({ rawIdea, surpriseMe = false, requiredSeeds = 2 }) {
    if (!rawIdea || !rawIdea.trim()) throw new Error('Опиши идею хотя бы в одном предложении');
    if (engineStatus.busy) throw new Error("Подожди завершения текущего запроса Actave's Fiction Advise");

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const state = getStoryState();

    setStatus({ busy: true, worker: 'workshop', label: '✦ Ателье раскладывает замысел по фазам…', lastError: null });
    try {
        const recent = getRecentChatExcerpt(6);
        const charContext = getCharacterSummary();
        const { systemPrompt, userPrompt } = buildWorkshopDecomposePrompts({
            rawIdea: rawIdea.trim(),
            surpriseMe,
            requiredSeeds: Math.max(1, Number(requiredSeeds) || 2),
            state,
            recentMessages: recent,
            charContext,
            settings,
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
        });

        const rawReply = await callWorkerLLM('workshop', { systemPrompt, userPrompt });
        const parsed = extractJsonObject(rawReply);

        const newThread = {
            id: uid('thr'),
            title: String(parsed.title || 'Новая сюжетная нить').trim(),
            publicHint: String(parsed.publicHint || 'Задуманная сюжетная линия').trim(),
            origin: surpriseMe ? 'director' : 'user',
            spoilerHidden: Boolean(surpriseMe),
            status: 'active',
            phase: parsed.phase === 'dormant' ? 'dormant' : 'seed',
            secretPayoff: String(parsed.secretPayoff || rawIdea).trim(),
            requiredSeeds: Math.max(1, Number(parsed.requiredSeeds) || Number(requiredSeeds) || 2),
            plantedBreadcrumbs: [],
            lastPlantedScene: 0,
            currentBreadcrumb: {
                clue: String(parsed.currentBreadcrumb?.clue || '').trim(),
                opportunityWindow: String(parsed.currentBreadcrumb?.opportunityWindow || 'Когда позволит ритм сцены').trim(),
            },
            payoffWindow: String(parsed.payoffWindow || 'Когда созреют предпосылки').trim(),
            lastShift: surpriseMe ? 'Создано в режиме «Удиви меня»' : 'Создано соавтором через Мастерскую',
        };

        state.chronicle.threads.push(newThread);

        // If currently in neutral breathe mode, gently queue the first seed!
        if (!state.activeBrief?.targetThreadId && newThread.currentBreadcrumb.clue) {
            state.activeBrief = {
                mode: 'seed',
                targetThreadId: newThread.id,
                writerInstruction: newThread.currentBreadcrumb.clue,
                opportunityWindow: newThread.currentBreadcrumb.opportunityWindow,
                generatedAtScene: state.scene.sceneNumber,
            };
        }

        await saveStoryState(state);
        refreshPromptInjection();
        setStatus({ busy: false, worker: null, label: 'Готов', lastError: null });
        return newThread;
    } catch (err) {
        const msg = err?.message || String(err);
        setStatus({ busy: false, worker: null, label: 'Ошибка Мастерской', lastError: msg });
        throw err;
    }
}

/**
 * Workshop: Generates 3 brainstormed arc proposals OR plants 1 blind hidden twist directly behind Fog of War!
 */
async function workshopBrainstorm({ blindTwist = false } = {}) {
    if (engineStatus.busy) throw new Error("Подожди завершения текущего запроса Actave's Fiction Advise");

    const context = SillyTavern.getContext();
    const settings = getSettings();
    const state = getStoryState();

    setStatus({
        busy: true,
        worker: 'workshop',
        label: blindTwist ? '✦ Режиссёр закладывает скрытую нить…' : '✦ Ателье подбирает сюжетные эскизы…',
        lastError: null,
    });

    try {
        const recent = getRecentChatExcerpt(8);
        const charContext = getCharacterSummary();
        const { systemPrompt, userPrompt } = buildWorkshopBrainstormPrompts({
            count: blindTwist ? 1 : 3,
            blindMode: blindTwist,
            state,
            recentMessages: recent,
            charContext,
            settings,
            userName: context.name1 || 'User',
            charName: context.name2 || 'Character',
        });

        const rawReply = await callWorkerLLM('workshop', { systemPrompt, userPrompt });
        const parsed = extractJsonObject(rawReply);
        const proposals = Array.isArray(parsed.proposals) ? parsed.proposals : [];

        if (blindTwist && proposals.length > 0) {
            const p = proposals[0];
            const hiddenThread = {
                id: uid('thr'),
                title: String(p.title || 'Тайная нить').trim(),
                publicHint: String(p.publicHint || 'Что-то тихо назревает в тени...').trim(),
                origin: 'director',
                spoilerHidden: true,
                status: 'active',
                phase: 'seed',
                secretPayoff: String(p.secretPayoff || '').trim(),
                requiredSeeds: Math.max(1, Number(p.requiredSeeds) || Number(settings.defaultRequiredSeeds) || 2),
                plantedBreadcrumbs: [],
                lastPlantedScene: 0,
                currentBreadcrumb: {
                    clue: String(p.currentBreadcrumb?.clue || '').trim(),
                    opportunityWindow: String(p.currentBreadcrumb?.opportunityWindow || 'В спокойной паузе').trim(),
                },
                payoffWindow: String(p.payoffWindow || 'Когда созреет драматический момент').trim(),
                lastShift: 'Тайное ружьё заложено вслепую',
            };
            state.chronicle.threads.push(hiddenThread);
            settings.spoilerShield = true;
            await saveStoryState(state);
            refreshPromptInjection();
            setStatus({ busy: false, worker: null, label: 'Готов', lastError: null });
            return { blindThread: hiddenThread, proposals: [] };
        }

        setStatus({ busy: false, worker: null, label: 'Готов', lastError: null });
        return { blindThread: null, proposals };
    } catch (err) {
        const msg = err?.message || String(err);
        setStatus({ busy: false, worker: null, label: 'Ошибка Мастерской', lastError: msg });
        throw err;
    }
}


/* ================= src/ui.js ================= */
/**
 * Actave's Fiction Advise — Floating Window UI inspired by Character Psyche
 */

let activeTab = 'threads'; // 'threads' | 'knowledge' | 'scene' | 'workshop' | 'connections'
let brainstormProposals = [];
let editingConnectionId = null;
let statusListenerBound = false;
let activeSheetCleanup = null;

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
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
    return `<span class="afa-stars" title="Подводки по сценам: ${done} из ${req}">${parts.join('')}</span>`;
}

function notify(type, msg, title = "Actave's Fiction Advise") {
    if (typeof toastr !== 'undefined' && toastr[type]) {
        toastr[type](msg, title);
    } else {
        console.log(`[${title}] (${type}): ${msg}`);
    }
}

/**
 * Settings drawer HTML inside SillyTavern's Extensions tab.
 */
function getFallbackSettingsHtml() {
    return `
<div class="actaves-fiction-advise-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>✦ Actave's Fiction Advise</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content actaves-fiction-advise-settings-body">
            <div class="afa-settings-card">
                <label class="afa-check-row" for="al_enabled">
                    <input id="al_enabled" type="checkbox" />
                    <span>Включить Actave's Fiction Advise (всплывающее окно и память сцены)</span>
                </label>
                <div class="afa-btn-cluster">
                    <button id="al_open_drawer_btn" class="afa-ghost-btn" type="button">✦ Открыть окно</button>
                    <button id="al_reset_pos_btn" class="afa-ghost-btn" type="button">Сбросить позицию окна</button>
                </div>
                <div class="afa-settings-note">
                    Все сюжетные нити, туман войны, фаервол знаний, подключения API и настройки темпа доступны прямо во всплывающем окне расширения.
                </div>
            </div>
        </div>
    </div>
</div>`;
}

function syncSettingsInputs() {
    const s = getSettings();
    $('#al_enabled').prop('checked', Boolean(s.enabled));
}

function bindSettingsPanelEvents() {
    syncSettingsInputs();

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

    $('#al_open_drawer_btn').off('click').on('click', () => {
        const s = getSettings();
        if (!s.enabled) {
            s.enabled = true;
            syncSettingsInputs();
            refreshPromptInjection();
        }
        setWindowOpen(true);
    });

    $('#al_reset_pos_btn').off('click').on('click', () => {
        const s = getSettings();
        s.windowPos = null;
        s.pillPos = null;
        s.windowOpen = true;
        saveSettings();
        applySavedPositions();
        syncFloatingVisibility();
    });
}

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

function applySavedPositions() {
    const s = getSettings();
    const win = document.getElementById('afa_window');
    const pill = document.getElementById('afa_pill');

    if (win && win.style) {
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
        if (e.target.closest?.('button, input, select, textarea, a, summary')) return;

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
            const s = getSettings();
            s[posSettingKey] = { left: Math.round(rect.left), top: Math.round(rect.top) };
            saveSettings();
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
    const pacingWord = PACING_LABELS[effectivePacing] || effectivePacing;

    pill.classList.toggle('is-busy', Boolean(st.busy));
    const subText = st.busy ? st.label.replace(/^✦\s*/, '') : `${sceneRoman} · ${pacingWord}`;

    pill.innerHTML = `
        <span class="afa-pill-label"><span class="afa-pill-star">✦</span> Actave's Advise ── .✦</span>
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
        return;
    }

    const isOpen = s.windowOpen !== false;
    if (isOpen) {
        pill.classList.add('afa-hidden');
        win.classList.remove('afa-hidden');
        applySavedPositions();
        renderDrawer();
    } else {
        win.classList.add('afa-hidden');
        pill.classList.remove('afa-hidden');
        applySavedPositions();
        updatePillContent();
    }
}

/**
 * Mounts global UI elements: Floating Window, Floating Pill, Magic Wand item, and Send Bar icon.
 */
function mountGlobalUI() {
    if (!document.getElementById('al_wand_item')) {
        const wandMenu = document.getElementById('extensionsMenu');
        if (wandMenu) {
            const item = document.createElement('div');
            item.id = 'al_wand_item';
            item.className = 'list-group-item flex-container flexGap5 interactable';
            item.title = "Открыть или скрыть окно Actave's Fiction Advise";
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
            btn.title = "Actave's Fiction Advise — Открыть / закрыть окно";
            btn.tabIndex = 0;
            btn.addEventListener('click', () => toggleDrawer());
            bar.appendChild(btn);
        }
    }

    if (!document.getElementById('afa_pill')) {
        const pill = document.createElement('div');
        pill.id = 'afa_pill';
        pill.className = 'afa-pill afa-hidden';
        pill.title = "Нажми, чтобы раскрыть окно Actave's Fiction Advise (можно перетаскивать)";
        document.body.appendChild(pill);
        attachDraggable(pill, null, 'pillPos', () => setWindowOpen(true));
    }

    if (!document.getElementById('afa_window')) {
        const win = document.createElement('div');
        win.id = 'afa_window';
        win.className = 'afa-window afa-hidden';
        document.body.appendChild(win);

        attachDraggable(win, '.afa-drag-zone', 'windowPos', null);

        if (typeof win.addEventListener === 'function') {
            win.addEventListener('click', handleWindowClick);
            win.addEventListener('change', handleWindowChange);

            win.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    e.stopPropagation();
                    if (closeSheet()) return;
                    setWindowOpen(false);
                    return;
                }
                if (e.target && e.target.closest?.('input, textarea, select')) {
                    e.stopPropagation();
                }
            });
        }
    }

    if (!statusListenerBound) {
        statusListenerBound = true;
        onEngineStatusChange((st) => {
            const sendBtn = document.getElementById('al_sendbar_btn');
            if (sendBtn) {
                sendBtn.classList.toggle('is-busy', Boolean(st.busy));
                sendBtn.title = st.busy ? `Actave's Fiction Advise: ${st.label}` : "Actave's Fiction Advise — Открыть / закрыть окно";
            }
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
        el.textContent = `Ошибка: ${st.lastError}`;
        return;
    }

    const sceneRoman = toRoman(state.scene?.sceneNumber || 1);
    const momentumText = MOMENTUM_LABELS[state.scene?.momentum || 'continuous'] || 'Сцена длится';
    const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const pacingText = PACING_LABELS[effectivePacing] || effectivePacing;
    const loc = state.scene?.location ? ` · ${state.scene.location}` : '';
    el.textContent = `Сцена ${sceneRoman} · ${momentumText} · ${pacingText}${loc}`;
}

/* ================= In-Window Sheet Modal ================= */

function closeSheet() {
    const sheet = document.getElementById('afa_sheet');
    if (!sheet || sheet.classList.contains('afa-hidden')) return false;
    sheet.classList.add('afa-hidden');
    sheet.innerHTML = '';
    if (typeof activeSheetCleanup === 'function') {
        const fn = activeSheetCleanup;
        activeSheetCleanup = null;
        fn(null);
    }
    return true;
}

function openSheet({ title, bodyHtml, confirmLabel = 'Сохранить', cancelLabel = 'Отмена', hideCancel = false }) {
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
                    ${hideCancel ? '' : `<button type="button" class="afa-ghost-btn" data-sheet-cancel="1">${escapeHtml(cancelLabel)}</button>`}
                    <button type="button" class="afa-ctrl-pill is-fog-on" data-sheet-ok="1">✦ ${escapeHtml(confirmLabel)}</button>
                </div>
            </div>
        `;
        sheet.classList.remove('afa-hidden');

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
                done?.(null);
            } else if (e.target.closest?.('[data-sheet-ok]')) {
                const vals = collectValues();
                const done = activeSheetCleanup;
                activeSheetCleanup = null;
                sheet.classList.add('afa-hidden');
                sheet.innerHTML = '';
                done?.(vals);
            }
        };
    });
}

/* ================= Main Window Renderer ================= */

function renderDrawer() {
    const win = document.getElementById('afa_window');
    if (!win || win.classList?.contains?.('afa-hidden')) {
        updatePillContent();
        return;
    }

    const settings = getSettings();
    const state = getStoryState();
    const shield = Boolean(settings.spoilerShield);

    const activeThreadsCount = (state.chronicle?.threads || []).filter((t) => t.status === 'active').length;
    const knownCharsCount = (state.knowledgeState?.characters || []).length;

    let tabBody = '';
    if (activeTab === 'threads') tabBody = renderThreadsTab(state, settings);
    else if (activeTab === 'knowledge') tabBody = renderKnowledgeTab(state, settings);
    else if (activeTab === 'scene') tabBody = renderSceneTab(state, settings);
    else if (activeTab === 'workshop') tabBody = renderWorkshopTab(state, settings);
    else if (activeTab === 'connections') tabBody = renderConnectionsTab(settings);

    win.innerHTML = `
        <div class="afa-win-header">
            <div class="afa-win-toprow">
                <div class="afa-drag-zone" title="Перетащи за заголовок, чтобы передвинуть окно">
                    <div class="afa-brand-mark">✦ Actave's Fiction Advise ── .✦</div>
                    <div id="afa_status_line" class="afa-status-whisper"></div>
                </div>
                <div class="afa-win-controls">
                    <button type="button" class="afa-ctrl-pill ${shield ? 'is-fog-on' : 'is-author'}" data-action="toggle-shield" title="Переключить режим защиты от спойлеров («Туман войны») / полный доступ Соавтора">
                        ${shield ? '✦ Туман войны' : '✧ Соавтор'}
                    </button>
                    <button type="button" class="afa-ghost-btn" data-action="run-pulse" title="Сверить сцену, фаервол знаний и подводки по последним сообщениям">
                        Архивариус
                    </button>
                    <button type="button" class="afa-ghost-btn" data-action="run-director" title="Попросить Режиссёра обновить темп, закулисье и бриф сцены">
                        Режиссура
                    </button>
                    <button type="button" class="afa-close-btn" data-action="close-window" title="Свернуть окно в мини-плашку (Esc)">✕</button>
                </div>
            </div>

            <div class="afa-nav">
                <button type="button" class="afa-tab ${activeTab === 'threads' ? 'active' : ''}" data-tab="threads">
                    Нити <span class="afa-tab-count">${activeThreadsCount}</span>
                </button>
                <button type="button" class="afa-tab ${activeTab === 'knowledge' ? 'active' : ''}" data-tab="knowledge">
                    Психика и знания <span class="afa-tab-count">${knownCharsCount}</span>
                </button>
                <button type="button" class="afa-tab ${activeTab === 'scene' ? 'active' : ''}" data-tab="scene">
                    Сцена и мир
                </button>
                <button type="button" class="afa-tab ${activeTab === 'workshop' ? 'active' : ''}" data-tab="workshop">
                    Ателье
                </button>
                <button type="button" class="afa-tab ${activeTab === 'connections' ? 'active' : ''}" data-tab="connections">
                    API и опции
                </button>
            </div>
        </div>

        <div class="afa-win-body">
            ${tabBody}
            <div id="afa_sheet" class="afa-sheet-backdrop afa-hidden"></div>
        </div>
    `;

    updateWindowStatusLine();
}

/* ================= Tab 1: Story Threads & Brief ================= */

function renderThreadsTab(state, settings) {
    const shield = Boolean(settings.spoilerShield);
    const brief = state.activeBrief || { mode: 'breathe' };
    const effectivePacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const isPinnedPacing = Boolean(state.scene?.pacingOverride);

    const targetThread = brief.targetThreadId
        ? (state.chronicle?.threads || []).find((t) => t.id === brief.targetThreadId)
        : null;
    const maskBrief = shield && targetThread?.spoilerHidden && brief.mode !== 'breathe';

    const modeTitles = {
        breathe: 'Тишина и дыхание сцены',
        seed: 'Тонкая подводка (посев)',
        pressure: 'Сгущение атмосферы',
        payoff: 'Развязка созрела',
        nudge: 'Мягкий импульс',
    };

    const briefHtml = `
        <div class="afa-psyche-card is-brief">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ Директива для Actave · ${escapeHtml(modeTitles[brief.mode] || 'Дыхание сцены')} ── .✦</span>
                <div class="afa-entry-meta">
                    <button type="button" class="afa-text-action is-accent" data-action="cycle-pacing" title="Нажми, чтобы переключить или зафиксировать режим темпа (Авто / Drift / Arc / Aftermath)">
                        ${isPinnedPacing ? '✦ ' : ''}${escapeHtml(PACING_LABELS[effectivePacing] || effectivePacing)}
                    </button>
                    ${brief.mode !== 'breathe' ? `<button type="button" class="afa-text-action" data-action="force-breathe" title="Отменить подсказку и дать текущей сцене спокойно подышать">тишина</button>` : ''}
                </div>
            </div>
            <div class="afa-psyche-prose">
                ${maskBrief
                    ? 'Скрытая директива подготовлена за кулисами. В промпт передана только безопасная атмосферная деталь без спойлера развязки.'
                    : escapeHtml(brief.writerInstruction || 'Никаких внешних крючков не форсируется — сцена развивается в естественном ритме персонажей.')}
            </div>
            ${!maskBrief && brief.opportunityWindow
                ? `<div class="afa-sub-line"><span class="afa-sub-label">Окно уместности</span>${escapeHtml(brief.opportunityWindow)}</div>`
                : ''}
        </div>
    `;

    const threads = state.chronicle?.threads || [];
    const activeList = threads.filter((t) => t.status !== 'resolved');
    const resolvedList = threads.filter((t) => t.status === 'resolved');

    const renderCard = (t, idx) => {
        const masked = shield && t.spoilerHidden && t.status !== 'resolved' && t.phase !== 'ready';
        const req = Math.max(1, Number(t.requiredSeeds) || 2);
        const done = (t.plantedBreadcrumbs || []).length;
        const phaseLabel = THREAD_PHASE_LABELS[t.phase] || t.phase;
        const titleDisplay = masked
            ? (t.publicHint || `Незримая нить ${toRoman(idx + 1)}`)
            : (t.title || 'Без названия');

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
                        Замысел скрыт туманом войны, пока история копит предпосылки в разных сценах.
                    </div>
                ` : `
                    ${t.secretPayoff ? `
                        <div class="afa-psyche-prose">
                            ${escapeHtml(t.secretPayoff)}
                        </div>
                    ` : ''}
                    ${t.currentBreadcrumb?.clue && t.status !== 'resolved' ? `
                        <div class="afa-sub-line">
                            <span class="afa-sub-label is-knows">Текущий симптом</span>${escapeHtml(t.currentBreadcrumb.clue)}
                            ${t.currentBreadcrumb.opportunityWindow ? ` <span style="opacity:0.68">(${escapeHtml(t.currentBreadcrumb.opportunityWindow)})</span>` : ''}
                        </div>
                    ` : ''}
                    ${t.payoffWindow && t.status !== 'resolved' ? `
                        <div class="afa-sub-line">
                            <span class="afa-sub-label is-false">Условие развязки</span>${escapeHtml(t.payoffWindow)}
                        </div>
                    ` : ''}
                    ${(t.plantedBreadcrumbs?.length || 0) > 0 ? `
                        <details class="afa-details">
                            <summary>Вплетённые предпосылки (${t.plantedBreadcrumbs.length})</summary>
                            <ul class="afa-crumb-list">
                                ${t.plantedBreadcrumbs.map((b) => `<li>Сцена ${toRoman(b.sceneNumber)}: ${escapeHtml(b.detail)}</li>`).join('')}
                            </ul>
                        </details>
                    ` : ''}
                `}

                <div class="afa-card-actions">
                    ${!masked ? `<button type="button" class="afa-text-action" data-action="edit-thread" data-id="${escapeHtml(t.id)}">править</button>` : ''}
                    ${t.status !== 'resolved' ? `
                        <button type="button" class="afa-text-action" data-action="toggle-thread-pause" data-id="${escapeHtml(t.id)}">${t.status === 'paused' ? 'возобновить' : 'пауза'}</button>
                        <button type="button" class="afa-text-action" data-action="manual-plant-seed" data-id="${escapeHtml(t.id)}" title="Засчитать подводку в текущей сцене вручную">+ предпосылка</button>
                        ${t.phase !== 'ready' ? `<button type="button" class="afa-text-action is-accent" data-action="ignite-thread" data-id="${escapeHtml(t.id)}" title="Немедленно открыть развязку для писателя">развязка</button>` : ''}
                        <button type="button" class="afa-text-action" data-action="resolve-thread" data-id="${escapeHtml(t.id)}">завершить</button>
                    ` : `
                        <button type="button" class="afa-text-action" data-action="reopen-thread" data-id="${escapeHtml(t.id)}">вернуть в игру</button>
                    `}
                    <button type="button" class="afa-text-action is-danger" data-action="delete-thread" data-id="${escapeHtml(t.id)}" style="margin-left:auto">удалить</button>
                </div>
            </div>
        `;
    };

    return `
        ${briefHtml}

        <div class="afa-section-bar">
            <span class="afa-section-title">✦ Сюжетные линии и чеховские ружья</span>
            <div class="afa-btn-cluster">
                <button type="button" class="afa-text-action is-accent" data-action="new-thread">+ создать нить</button>
                <button type="button" class="afa-text-action" data-action="blind-hook" title="Поручить ИИ заложить скрытую сюжетную нить без спойлеров">+ тайная нить ИИ</button>
            </div>
        </div>

        ${activeList.length === 0
            ? `<div class="afa-empty-state">Активных сюжетных нитей пока нет. Создай свою линию, загляни в «Ателье» или нажми «Режиссура», чтобы Actave наметил первые подводки по чату.</div>`
            : activeList.map((t, i) => renderCard(t, i)).join('')}

        ${resolvedList.length > 0 ? `
            <details class="afa-details" style="margin-top:4px">
                <summary>✦ Завершённые линии (${resolvedList.length}) ── .✦</summary>
                <div style="display:flex;flex-direction:column;gap:10px;margin-top:8px">
                    ${resolvedList.map((t, i) => renderCard(t, i)).join('')}
                </div>
            </details>
        ` : ''}
    `;
}

/* ================= Tab 2: Character Psyche / Knowledge & Web ================= */

function renderKnowledgeTab(state, settings) {
    const shield = Boolean(settings.spoilerShield);
    const chars = state.knowledgeState?.characters || [];
    const edges = state.characterWeb?.edges || [];
    const shifts = state.characterWeb?.recentShifts || [];

    const context = SillyTavern.getContext();
    const relevant = getRelevantCharacterNames(state, '', context.name1 || '', context.name2 || '');

    return `
        <div class="afa-section-bar">
            <span class="afa-section-title">✦ Фаервол знаний (защита от всеведения NPC)</span>
            <button type="button" class="afa-text-action is-accent" data-action="add-knowledge-char">+ персонаж</button>
        </div>

        ${chars.length === 0
            ? `<div class="afa-empty-state">Список знаний пока пуст — нажми «Архивариус» в шапке окна или отправь сообщение в чат.</div>`
            : chars.map((c, idx) => {
                const inScene = relevant.has(String(c.name || '').trim().toLowerCase());
                return `
                    <div class="afa-psyche-card">
                        <div class="afa-entry-top">
                            <span class="afa-psyche-tag ${inScene ? 'is-bright' : ''}">✦ ${escapeHtml(c.name)} ── .✦</span>
                            <div class="afa-entry-meta">
                                <span>${inScene ? 'в сцене' : 'вне кадра'}</span>
                                <button type="button" class="afa-text-action" data-action="edit-knowledge-char" data-idx="${idx}">править</button>
                                <button type="button" class="afa-text-action is-danger" data-action="delete-knowledge-char" data-idx="${idx}">✕</button>
                            </div>
                        </div>

                        ${c.knows?.length ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label is-knows">Знает</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.knows.join(' · '))}</span>
                            </div>
                        ` : ''}

                        ${c.doesNotKnow?.length ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label is-blind">Не знает</span><span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.doesNotKnow.join(' · '))}</span>
                            </div>
                        ` : ''}

                        ${c.believesIncorrectly?.length ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label is-false">Заблуждение</span>
                                ${shield
                                    ? `<span style="font-style:italic;opacity:0.65">скрыто туманом войны (${c.believesIncorrectly.length})</span>`
                                    : `<span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.believesIncorrectly.join(' · '))}</span>`}
                            </div>
                        ` : ''}

                        ${c.secretAgenda ? `
                            <div class="afa-sub-line">
                                <span class="afa-sub-label">Мотив</span>
                                ${shield
                                    ? `<span style="font-style:italic;opacity:0.65">скрыто туманом войны</span>`
                                    : `<span class="afa-psyche-prose" style="font-size:13.6px">${escapeHtml(c.secretAgenda)}</span>`}
                            </div>
                        ` : ''}
                    </div>
                `;
            }).join('')}

        <div class="afa-section-bar" style="margin-top:6px">
            <span class="afa-section-title">✦ Переплетение отношений (Character Web)</span>
            <button type="button" class="afa-text-action is-accent" data-action="add-web-edge">+ связь</button>
        </div>

        ${shifts.length ? `
            <div class="afa-sub-line" style="padding:0 4px;font-style:italic">
                Недавние сдвиги: ${escapeHtml(shifts.slice(-3).join(' · '))}
            </div>
        ` : ''}

        ${edges.length === 0
            ? `<div class="afa-empty-state">Связи персонажей появятся после первого прохода Архивариуса.</div>`
            : edges.map((e, idx) => `
                <div class="afa-psyche-card">
                    <div class="afa-psyche-inline">
                        <span class="afa-psyche-tag">✦ ${escapeHtml(e.from)} → ${escapeHtml(e.to)} ── .✦</span>
                        <span class="afa-psyche-prose">${escapeHtml([e.relationship, e.attitude, e.tensionTrust].filter(Boolean).join(' · '))}</span>
                    </div>
                    <div class="afa-card-actions">
                        <button type="button" class="afa-text-action" data-action="edit-web-edge" data-idx="${idx}">править</button>
                        <button type="button" class="afa-text-action is-danger" data-action="delete-web-edge" data-idx="${idx}" style="margin-left:auto">удалить</button>
                    </div>
                </div>
            `).join('')}
    `;
}

/* ================= Tab 3: Scene State, Off-Screen & Continuity ================= */

function renderSceneTab(state, settings) {
    const shield = Boolean(settings.spoilerShield);
    const sc = state.scene || {};
    const offScreen = state.chronicle?.offScreen || [];
    const intel = state.chronicle?.keyIntel || [];
    const unresolved = state.chronicle?.unresolved || [];

    const storyTypes = ['Character-driven', 'Detective', 'Political', 'Adventure', 'World-driven', 'Other'];

    return `
        <div class="afa-psyche-card">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ Состояние текущей сцены · ${toRoman(sc.sceneNumber || 1)} ── .✦</span>
                <button type="button" class="afa-text-action is-accent" data-action="advance-scene-manual" title="Вручную зафиксировать переход к следующей сцене">+ новая сцена</button>
            </div>

            <div class="afa-grid-2">
                <div class="afa-field">
                    <span class="afa-field-label">Время / Дата</span>
                    <input type="text" class="afa-input" data-scene-field="dateTime" value="${escapeHtml(sc.dateTime || '')}" placeholder="Поздний вечер, дождь…" />
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">Локация</span>
                    <input type="text" class="afa-input" data-scene-field="location" value="${escapeHtml(sc.location || '')}" placeholder="Кабинет на втором этаже…" />
                </div>
            </div>

            <div class="afa-grid-2">
                <div class="afa-field">
                    <span class="afa-field-label">Атмосфера</span>
                    <input type="text" class="afa-input" data-scene-field="atmosphere" value="${escapeHtml(sc.atmosphere || '')}" placeholder="Приглушённый свет, неловкая пауза…" />
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">Жанровый фокус</span>
                    <select class="afa-select" data-chronicle-field="storyType">
                        ${storyTypes.map((st) => `<option value="${st}" ${state.chronicle?.storyType === st ? 'selected' : ''}>${st}</option>`).join('')}
                    </select>
                </div>
            </div>

            ${(sc.presentCharacters || []).length > 0 ? `
                <div style="display:flex;flex-direction:column;gap:5px;margin-top:4px;padding-top:8px;border-top:1px solid rgba(210,214,238,0.07)">
                    <span class="afa-field-label">Присутствуют в кадре</span>
                    ${sc.presentCharacters.map((c) => `
                        <div class="afa-psyche-inline">
                            <span class="afa-psyche-tag">✦ ${escapeHtml(c.name)} ── .✦</span>
                            <span class="afa-psyche-prose" style="font-size:13.5px">${escapeHtml([c.status, c.condition, c.notes].filter(Boolean).join(' · '))}</span>
                        </div>
                    `).join('')}
                </div>
            ` : ''}
        </div>

        <div class="afa-section-bar">
            <span class="afa-section-title">✦ За кадром (Off-screen · макс. 2)</span>
        </div>
        ${offScreen.length === 0
            ? `<div class="afa-empty-state">Закулисных перемещений пока не зафиксировано.</div>`
            : offScreen.map((o) => `
                <div class="afa-psyche-card ${shield ? 'is-fogged' : ''}">
                    ${shield ? `
                        <div class="afa-psyche-inline">
                            <span class="afa-psyche-tag">✦ За кулисами ── .✦</span>
                            <span class="afa-psyche-prose" style="font-style:italic;opacity:0.68">Мир продолжает двигаться вне поля зрения (скрыто туманом войны).</span>
                        </div>
                    ` : `
                        <div class="afa-psyche-inline">
                            <span class="afa-psyche-tag">✦ ${escapeHtml(o.who)} ── .✦</span>
                            <span class="afa-psyche-prose">${escapeHtml(o.doing)}${o.connectionToUser ? ` <span style="opacity:0.6">(${escapeHtml(o.connectionToUser)})</span>` : ''}</span>
                        </div>
                    `}
                </div>
            `).join('')}

        <div class="afa-section-bar">
            <span class="afa-section-title">✦ Улики и открытые вопросы</span>
            <div class="afa-btn-cluster">
                <button type="button" class="afa-text-action is-accent" data-action="add-intel">+ деталь</button>
                <button type="button" class="afa-text-action is-accent" data-action="add-unresolved">+ вопрос</button>
            </div>
        </div>

        ${(intel.length === 0 && unresolved.length === 0)
            ? `<div class="afa-empty-state">Ключевые находки и неразгаданные вопросы будут накапливаться по ходу сцен.</div>`
            : `
                <div class="afa-psyche-card">
                    ${intel.map((it, idx) => `
                        <div class="afa-row-between">
                            <div class="afa-sub-line"><span class="afa-sub-label is-knows">Улика</span><span class="afa-psyche-prose" style="font-size:13.5px">${escapeHtml(it.item)}${it.meaning ? ` — ${escapeHtml(it.meaning)}` : ''}</span></div>
                            <button type="button" class="afa-text-action is-danger" data-action="del-intel" data-idx="${idx}">✕</button>
                        </div>
                    `).join('')}
                    ${unresolved.map((u, idx) => `
                        <div class="afa-row-between">
                            <div class="afa-sub-line"><span class="afa-sub-label is-false">Вопрос</span><span class="afa-psyche-prose" style="font-size:13.5px">${escapeHtml(u.question)}</span></div>
                            <button type="button" class="afa-text-action is-danger" data-action="del-unresolved" data-idx="${idx}">✕</button>
                        </div>
                    `).join('')}
                </div>
            `}

        <div class="afa-psyche-card" style="margin-top:4px">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag">✦ Инструменты хроники и миграция ── .✦</span>
            </div>
            <div class="afa-card-actions" style="border-top:none;padding-top:0">
                <button type="button" class="afa-text-action is-accent" data-action="import-legacy">импорт старых трекеров из чата</button>
                <button type="button" class="afa-text-action" data-action="preview-injection">предпросмотр промпта</button>
                <button type="button" class="afa-text-action" data-action="export-state">экспорт json</button>
                <button type="button" class="afa-text-action" data-action="import-state">импорт json</button>
                <button type="button" class="afa-text-action is-danger" data-action="reset-state" style="margin-left:auto">очистить память чата</button>
            </div>
        </div>
    `;
}

/* ================= Tab 4: Story Atelier (Workshop) ================= */

function renderWorkshopTab(_state, settings) {
    return `
        <div class="afa-psyche-card">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ Литературное ателье · Постановка нитей ── .✦</span>
            </div>
            <div class="afa-sub-line">
                Опиши сырую задумку или будущий поворот — Ателье разобьёт его на скрытую развязку (которую Actave не увидит раньше времени) и тонкую бытовую предпосылку с окном уместности.
            </div>

            <textarea id="afa_ws_idea" class="afa-textarea" rows="3" placeholder="Например: шкатулка покойной матери на самом деле с двойным дном, и Адриан давно догадывается, что письмо внутри адресовано не ему…"></textarea>

            <div class="afa-row-between">
                <div class="afa-field" style="flex-direction:row;align-items:center;gap:8px">
                    <span class="afa-field-label">Сцен подводки до развязки</span>
                    <input id="afa_ws_seeds" type="number" min="1" max="8" class="afa-input" style="width:68px" value="${settings.defaultRequiredSeeds || 2}" />
                </div>
                <div class="afa-btn-cluster">
                    <button type="button" class="afa-ctrl-pill is-fog-on" data-action="ws-decompose">✦ Оформить в нить</button>
                    <button type="button" class="afa-ghost-btn" data-action="ws-brainstorm">3 идеи на выбор</button>
                    <button type="button" class="afa-ghost-btn" data-action="ws-blind">Тайная нить вслепую</button>
                </div>
            </div>
        </div>

        ${brainstormProposals.length > 0 ? `
            <div class="afa-section-bar">
                <span class="afa-section-title">✦ Предложенные эскизы</span>
                <button type="button" class="afa-text-action" data-action="ws-clear-proposals">скрыть</button>
            </div>
            ${brainstormProposals.map((p, idx) => `
                <div class="afa-psyche-card">
                    <div class="afa-entry-top">
                        <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(p.title)} ── .✦</span>
                        <span class="afa-entry-meta">${p.requiredSeeds || 2} сцен</span>
                    </div>
                    <div class="afa-psyche-prose">${escapeHtml(p.secretPayoff)}</div>
                    <div class="afa-sub-line">
                        <span class="afa-sub-label is-knows">Первая предпосылка</span>${escapeHtml(p.firstClue)}
                        ${p.opportunityWindow ? ` <span style="opacity:0.65">(${escapeHtml(p.opportunityWindow)})</span>` : ''}
                    </div>
                    <div class="afa-card-actions">
                        <button type="button" class="afa-text-action is-accent" data-action="ws-accept-proposal" data-idx="${idx}">✦ вплести в хронику</button>
                    </div>
                </div>
            `).join('')}
        ` : ''}
    `;
}

/* ================= Tab 5: API Connections & Preferences ================= */

function renderConnectionsTab(settings) {
    const profiles = getAvailableConnectionProfiles();
    const savedList = settings.savedConnections || [];

    const roleMeta = [
        { key: 'pulse', title: 'Архивариус · Pulse', desc: 'Обновляет сцену, фаервол знаний и проверяет вплетённые намёки после реплик.', hasToggle: true },
        { key: 'director', title: 'Режиссёр · Director', desc: 'Просыпается только на смене сцен, таймскипах или застое.', hasToggle: true },
        { key: 'workshop', title: 'Ателье · Workshop', desc: 'Помогает раскладывать твои задумки и придумывать новые крючки по запросу.', hasToggle: false },
    ];

    const editingConn = editingConnectionId
        ? (savedList.find((c) => c.id === editingConnectionId) || { id: '', name: '', source: 'custom', apiUrl: '', model: '', secretId: '' })
        : null;

    return `
        <div class="afa-psyche-card">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ Режимы работы и инъекции ── .✦</span>
            </div>
            <div class="afa-grid-2">
                <label class="afa-check-row"><input type="checkbox" data-pref-check="autoPulse" ${settings.autoPulse ? 'checked' : ''} /><span>Авто-Архивариус после ответа ИИ</span></label>
                <label class="afa-check-row"><input type="checkbox" data-pref-check="autoDirector" ${settings.autoDirector ? 'checked' : ''} /><span>Авто-Режиссёр на смене сцен</span></label>
                <label class="afa-check-row"><input type="checkbox" data-pref-check="autoGenerateHooks" ${settings.autoGenerateHooks ? 'checked' : ''} /><span>Разрешить скрытые нити от ИИ</span></label>
                <label class="afa-check-row"><input type="checkbox" data-pref-check="syncPresetNarrativeVar" ${settings.syncPresetNarrativeVar ? 'checked' : ''} /><span>Синхронизировать narrative_shape</span></label>
            </div>
            <div class="afa-grid-2" style="margin-top:4px">
                <div class="afa-field">
                    <span class="afa-field-label">Язык записей</span>
                    <select class="afa-select" data-pref-select="stateLanguage">
                        <option value="ru" ${settings.stateLanguage === 'ru' ? 'selected' : ''}>Русский</option>
                        <option value="en" ${settings.stateLanguage === 'en' ? 'selected' : ''}>English</option>
                        <option value="match" ${settings.stateLanguage === 'match' ? 'selected' : ''}>Под язык чата</option>
                    </select>
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">Инъекция в промпт</span>
                    <select class="afa-select" data-pref-select="injectionMode">
                        <option value="auto" ${settings.injectionMode === 'auto' ? 'selected' : ''}>Авто ({{actave_advise}} или глубина)</option>
                        <option value="extension_prompt" ${settings.injectionMode === 'extension_prompt' ? 'selected' : ''}>Всегда на глубину чата</option>
                        <option value="macro_only" ${settings.injectionMode === 'macro_only' ? 'selected' : ''}>Только макрос {{actave_advise}}</option>
                    </select>
                </div>
            </div>
            <div class="afa-grid-2">
                <div class="afa-field">
                    <span class="afa-field-label">Мин. сцен подводки</span>
                    <input type="number" min="1" max="8" class="afa-input" data-pref-num="defaultRequiredSeeds" value="${settings.defaultRequiredSeeds ?? 2}" />
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">Глубина (In-Chat Depth)</span>
                    <input type="number" min="0" max="50" class="afa-input" data-pref-num="injectionDepth" value="${settings.injectionDepth ?? 2}" />
                </div>
            </div>
        </div>

        <div class="afa-section-bar">
            <span class="afa-section-title">✦ Маршрутизация API по ролям</span>
        </div>

        ${roleMeta.map((rm) => {
            const w = settings.workers?.[rm.key] || {};
            const mode = w.connectionMode || 'active';
            return `
                <div class="afa-psyche-card">
                    <div class="afa-entry-top">
                        <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(rm.title)} ── .✦</span>
                        ${rm.hasToggle ? `<label class="afa-check-row" style="font-size:12px"><input type="checkbox" data-worker-enabled="${rm.key}" ${w.enabled !== false ? 'checked' : ''} /><span>активен</span></label>` : ''}
                    </div>
                    <div class="afa-sub-line">${escapeHtml(rm.desc)}</div>

                    <div class="afa-field">
                        <span class="afa-field-label">Источник подключения</span>
                        <select class="afa-select" data-worker-mode="${rm.key}">
                            <option value="active" ${mode === 'active' ? 'selected' : ''}>Текущее активное подключение чата</option>
                            <option value="profile" ${mode === 'profile' ? 'selected' : ''}>Connection Profile из SillyTavern</option>
                            <option value="saved" ${mode === 'saved' ? 'selected' : ''}>Сохранённое подключение расширения</option>
                        </select>
                    </div>

                    ${mode === 'profile' ? `
                        <div class="afa-field">
                            <span class="afa-field-label">Профиль SillyTavern</span>
                            <select class="afa-select" data-worker-profile="${rm.key}">
                                <option value="">— Выбери Connection Profile —</option>
                                ${profiles.map((p) => `<option value="${escapeHtml(p.id)}" ${w.profileId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}${p.model ? ` (${escapeHtml(p.model)})` : ''}</option>`).join('')}
                            </select>
                        </div>
                    ` : ''}

                    ${mode === 'saved' ? `
                        <div class="afa-field">
                            <span class="afa-field-label">Сохранённый пресет API</span>
                            <select class="afa-select" data-worker-saved="${rm.key}">
                                <option value="">— Выбери сохранённое подключение —</option>
                                ${savedList.map((c) => `<option value="${escapeHtml(c.id)}" ${w.savedConnectionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)} · ${escapeHtml(c.model || c.source)}</option>`).join('')}
                            </select>
                        </div>
                    ` : ''}

                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">Temperature</span>
                            <input type="number" step="0.05" min="0" max="2" class="afa-input" data-worker-temp="${rm.key}" value="${w.temperature ?? 0.4}" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">Max Tokens</span>
                            <input type="number" step="100" min="256" max="8192" class="afa-input" data-worker-tokens="${rm.key}" value="${w.maxTokens ?? 1800}" />
                        </div>
                    </div>
                </div>
            `;
        }).join('')}

        <div class="afa-section-bar">
            <span class="afa-section-title">✦ Собственные сохранённые подключения (серверный secrets.json)</span>
            <button type="button" class="afa-text-action is-accent" data-action="conn-new">+ добавить api</button>
        </div>

        ${savedList.length === 0 && !editingConn
            ? `<div class="afa-empty-state">Здесь можно сохранить отдельный быстрый/бюджетный API (OpenRouter, Custom /v1, DeepSeek, Gemini и др.) специально для трекеров. Ключи хранятся только на сервере Таверны.</div>`
            : savedList.map((c) => `
                <div class="afa-psyche-card">
                    <div class="afa-entry-top">
                        <span class="afa-psyche-tag is-bright">✦ ${escapeHtml(c.name)} ── .✦</span>
                        <span class="afa-entry-meta">${c.secretId ? 'ключ сохранён' : 'без ключа'}</span>
                    </div>
                    <div class="afa-sub-line">${escapeHtml(c.source)} · ${escapeHtml(c.model || 'модель не указана')}${c.apiUrl ? ` · ${escapeHtml(c.apiUrl)}` : ''}</div>
                    <div class="afa-card-actions">
                        <button type="button" class="afa-text-action is-accent" data-action="conn-test" data-id="${escapeHtml(c.id)}">проверить связь</button>
                        <button type="button" class="afa-text-action" data-action="conn-edit" data-id="${escapeHtml(c.id)}">править</button>
                        <button type="button" class="afa-text-action is-danger" data-action="conn-delete" data-id="${escapeHtml(c.id)}" style="margin-left:auto">удалить</button>
                    </div>
                </div>
            `).join('')}

        ${editingConn ? renderConnectionEditorCard(editingConn) : ''}
    `;
}

function renderConnectionEditorCard(conn) {
    const srcObj = SUPPORTED_SAVED_SOURCES.find((s) => s.value === (conn.source || 'custom')) || SUPPORTED_SAVED_SOURCES[0];
    return `
        <div class="afa-psyche-card is-brief">
            <div class="afa-entry-top">
                <span class="afa-psyche-tag is-bright">✦ ${conn.id ? 'Редактирование подключения' : 'Новое подключение API'} ── .✦</span>
            </div>
            <input type="hidden" id="afa_ce_id" value="${escapeHtml(conn.id || '')}" />
            <div class="afa-grid-2">
                <div class="afa-field">
                    <span class="afa-field-label">Название</span>
                    <input type="text" id="afa_ce_name" class="afa-input" value="${escapeHtml(conn.name || '')}" placeholder="Fast Flash / OpenRouter" />
                </div>
                <div class="afa-field">
                    <span class="afa-field-label">Провайдер</span>
                    <select id="afa_ce_source" class="afa-select">
                        ${SUPPORTED_SAVED_SOURCES.map((s) => `<option value="${s.value}" ${conn.source === s.value ? 'selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div id="afa_ce_url_wrap" class="afa-field" style="${srcObj.needsUrl ? '' : 'display:none'}">
                <span class="afa-field-label">Base URL (OpenAI-совместимый /v1)</span>
                <input type="text" id="afa_ce_url" class="afa-input" value="${escapeHtml(conn.apiUrl || '')}" placeholder="https://openrouter.ai/api/v1" />
            </div>
            <div class="afa-field">
                <span class="afa-field-label">API-ключ ${conn.secretId ? '(уже сохранён — оставь пустым, чтобы не менять)' : ''}</span>
                <input type="password" id="afa_ce_key" class="afa-input" autocomplete="off" placeholder="sk-..." />
            </div>
            <div class="afa-field">
                <div class="afa-row-between">
                    <span class="afa-field-label">ID модели</span>
                    <button type="button" class="afa-text-action is-accent" data-action="conn-fetch-models">загрузить список моделей</button>
                </div>
                <input type="text" id="afa_ce_model" class="afa-input" list="afa_ce_models_datalist" value="${escapeHtml(conn.model || '')}" placeholder="google/gemini-2.5-flash" />
                <datalist id="afa_ce_models_datalist"></datalist>
            </div>
            <div class="afa-row-between" style="justify-content:flex-end;margin-top:4px">
                <button type="button" class="afa-ghost-btn" data-action="conn-cancel">Отмена</button>
                <button type="button" class="afa-ctrl-pill is-fog-on" data-action="conn-save">✦ Сохранить подключение</button>
            </div>
        </div>
    `;
}

/* ================= Event Delegation & In-Window Actions ================= */

async function handleWindowChange(e) {
    const target = e.target;
    if (!target) return;

    const settings = getSettings();

    if (target.dataset.prefCheck) {
        const key = target.dataset.prefCheck;
        settings[key] = Boolean(target.checked);
        saveSettings();
        refreshPromptInjection();
        return;
    }

    if (target.dataset.prefSelect) {
        const key = target.dataset.prefSelect;
        settings[key] = String(target.value);
        saveSettings();
        refreshPromptInjection();
        return;
    }

    if (target.dataset.prefNum) {
        const key = target.dataset.prefNum;
        settings[key] = Number(target.value) || 0;
        saveSettings();
        refreshPromptInjection();
        return;
    }

    if (target.dataset.sceneField) {
        const state = getStoryState();
        state.scene[target.dataset.sceneField] = target.value;
        await saveStoryState(state);
        refreshPromptInjection();
        updateWindowStatusLine();
        return;
    }

    if (target.dataset.chronicleField) {
        const state = getStoryState();
        state.chronicle[target.dataset.chronicleField] = target.value;
        await saveStoryState(state);
        refreshPromptInjection();
        return;
    }

    if (target.dataset.workerEnabled) {
        const role = target.dataset.workerEnabled;
        settings.workers[role].enabled = Boolean(target.checked);
        saveSettings();
        return;
    }
    if (target.dataset.workerMode) {
        const role = target.dataset.workerMode;
        settings.workers[role].connectionMode = target.value;
        saveSettings();
        renderDrawer();
        return;
    }
    if (target.dataset.workerProfile) {
        const role = target.dataset.workerProfile;
        settings.workers[role].profileId = target.value;
        saveSettings();
        return;
    }
    if (target.dataset.workerSaved) {
        const role = target.dataset.workerSaved;
        settings.workers[role].savedConnectionId = target.value;
        saveSettings();
        return;
    }
    if (target.dataset.workerTemp) {
        const role = target.dataset.workerTemp;
        settings.workers[role].temperature = Math.max(0, Math.min(2, Number(target.value) || 0));
        saveSettings();
        return;
    }
    if (target.dataset.workerTokens) {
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
}

async function handleWindowClick(e) {
    const tabBtn = e.target.closest?.('[data-tab]');
    if (tabBtn) {
        activeTab = tabBtn.dataset.tab;
        renderDrawer();
        return;
    }

    const actionEl = e.target.closest?.('[data-action]');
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

        case 'toggle-shield': {
            settings.spoilerShield = !settings.spoilerShield;
            saveSettings();
            renderDrawer();
            break;
        }

        case 'run-pulse': {
            await runPulseCycle({ manual: true });
            renderDrawer();
            break;
        }

        case 'run-director': {
            await runDirectorOnly('Ручной вызов Режиссёра');
            renderDrawer();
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
                writerInstruction: 'Дай текущей сцене спокойно подышать без новых внешних поворотов.',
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
            const res = await openSheet({
                title: existing ? 'Редактирование сюжетной нити' : 'Новая сюжетная нить',
                bodyHtml: `
                    <div class="afa-field">
                        <span class="afa-field-label">Название линии</span>
                        <input type="text" name="title" class="afa-input" value="${escapeHtml(existing?.title || '')}" placeholder="Двойное дно шкатулки" />
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Скрытая развязка (не попадёт в промпт до созревания)</span>
                        <textarea name="secretPayoff" class="afa-textarea" rows="2" placeholder="Что именно вскроется в кульминации…">${escapeHtml(existing?.secretPayoff || '')}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Текущий безопасный симптом / намёк для писателя</span>
                        <textarea name="clue" class="afa-textarea" rows="2" placeholder="Лёгкое несовпадение резьбы на внутренней крышке…">${escapeHtml(existing?.currentBreadcrumb?.clue || '')}</textarea>
                    </div>
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">Окно уместности намёка</span>
                            <input type="text" name="opportunityWindow" class="afa-input" value="${escapeHtml(existing?.currentBreadcrumb?.opportunityWindow || '')}" placeholder="Когда персонаж возьмёт предмет в руки" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">Условие финальной развязки</span>
                            <input type="text" name="payoffWindow" class="afa-input" value="${escapeHtml(existing?.payoffWindow || '')}" placeholder="Когда замок попытаются вскрыть" />
                        </div>
                    </div>
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">Фаза</span>
                            <select name="phase" class="afa-select">
                                ${Object.entries(THREAD_PHASE_LABELS).map(([k, lbl]) => `<option value="${k}" ${(existing?.phase || 'seed') === k ? 'selected' : ''}>${escapeHtml(lbl)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">Сцен с предпосылками до развязки</span>
                            <input type="number" name="requiredSeeds" min="1" max="8" class="afa-input" value="${existing?.requiredSeeds ?? settings.defaultRequiredSeeds ?? 2}" />
                        </div>
                    </div>
                    <label class="afa-check-row">
                        <input type="checkbox" name="makeBrief" ${!existing ? 'checked' : ''} />
                        <span>Сделать этот намёк активной директивой для следующей реплики</span>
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
                if (res.makeBrief && existing.currentBreadcrumb.clue) {
                    state.activeBrief = {
                        mode: existing.phase === 'ready' ? 'payoff' : 'seed',
                        targetThreadId: existing.id,
                        writerInstruction: existing.phase === 'ready' ? existing.secretPayoff : existing.currentBreadcrumb.clue,
                        opportunityWindow: existing.phase === 'ready' ? existing.payoffWindow : existing.currentBreadcrumb.opportunityWindow,
                        generatedAtScene: state.scene.sceneNumber || 1,
                    };
                }
            } else {
                const created = {
                    id: uid('thr'),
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
                    lastShift: 'Создано вручную',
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
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'manual-plant-seed': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                const res = await openSheet({
                    title: 'Отметить вплетённую предпосылку',
                    bodyHtml: `
                        <div class="afa-field">
                            <span class="afa-field-label">Какая деталь прозвучала в сцене ${toRoman(state.scene.sceneNumber || 1)}?</span>
                            <input type="text" name="detail" class="afa-input" value="${escapeHtml(t.currentBreadcrumb?.clue || 'Симптом отмечен вручную')}" />
                        </div>
                    `,
                });
                if (!res) break;
                t.plantedBreadcrumbs.push({
                    sceneNumber: state.scene.sceneNumber || 1,
                    detail: String(res.detail || 'Отмечено вручную').trim(),
                    mesId: state.lastProcessedMesId,
                });
                t.lastPlantedScene = state.scene.sceneNumber || 1;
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
                        detail: 'Разблокировано автором',
                        mesId: state.lastProcessedMesId,
                    });
                }
                t.phase = 'ready';
                t.spoilerHidden = false;
                state.activeBrief = {
                    mode: 'payoff',
                    targetThreadId: t.id,
                    writerInstruction: t.secretPayoff || t.title,
                    opportunityWindow: t.payoffWindow || 'В ближайший драматически уместный момент сцены',
                    generatedAtScene: state.scene.sceneNumber || 1,
                };
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
                notify('info', `Развязка «${t.title}» открыта для следующей реплики.`);
            }
            break;
        }

        case 'resolve-thread': {
            const t = state.chronicle.threads.find((x) => x.id === id);
            if (t) {
                t.status = 'resolved';
                t.phase = 'resolved';
                t.spoilerHidden = false;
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
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-thread': {
            const ok = await openSheet({
                title: 'Удаление сюжетной нити',
                bodyHtml: `<div class="afa-psyche-prose">Удалить эту сюжетную линию из хроники чата?</div>`,
                confirmLabel: 'Удалить',
            });
            if (!ok) break;
            state.chronicle.threads = state.chronicle.threads.filter((x) => x.id !== id);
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
            try {
                await workshopBrainstorm({ blindInsert: true });
                settings.spoilerShield = true;
                saveSettings();
                activeTab = 'threads';
                renderDrawer();
                notify('success', 'Скрытая сюжетная линия заложена под защитой Тумана войны.');
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'add-knowledge-char':
        case 'edit-knowledge-char': {
            const existing = action === 'edit-knowledge-char' ? state.knowledgeState.characters[idx] : null;
            const res = await openSheet({
                title: existing ? `Психика и знания · ${existing.name}` : 'Добавить персонажа в фаервол знаний',
                bodyHtml: `
                    <div class="afa-field">
                        <span class="afa-field-label">Имя персонажа</span>
                        <input type="text" name="name" class="afa-input" value="${escapeHtml(existing?.name || '')}" placeholder="Adrian Sable" />
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Знает (через точку с запятой ;)</span>
                        <textarea name="knows" class="afa-textarea" rows="2">${escapeHtml((existing?.knows || []).join('; '))}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Слепая зона — НЕ знает и не может угадать (;)</span>
                        <textarea name="doesNotKnow" class="afa-textarea" rows="2">${escapeHtml((existing?.doesNotKnow || []).join('; '))}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Ложные убеждения (;)</span>
                        <textarea name="believes" class="afa-textarea" rows="2">${escapeHtml((existing?.believesIncorrectly || []).join('; '))}</textarea>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Скрытый внутренний мотив</span>
                        <input type="text" name="agenda" class="afa-input" value="${escapeHtml(existing?.secretAgenda || '')}" />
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
                title: existing ? 'Редактировать связь' : 'Новая связь между персонажами',
                bodyHtml: `
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">От кого</span>
                            <input type="text" name="from" class="afa-input" value="${escapeHtml(existing?.from || '')}" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">К кому</span>
                            <input type="text" name="to" class="afa-input" value="${escapeHtml(existing?.to || '')}" />
                        </div>
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Кем приходятся</span>
                        <input type="text" name="relationship" class="afa-input" value="${escapeHtml(existing?.relationship || '')}" placeholder="Соперники за столом" />
                    </div>
                    <div class="afa-grid-2">
                        <div class="afa-field">
                            <span class="afa-field-label">Отношение</span>
                            <input type="text" name="attitude" class="afa-input" value="${escapeHtml(existing?.attitude || '')}" placeholder="Холодный азарт" />
                        </div>
                        <div class="afa-field">
                            <span class="afa-field-label">Напряжение / Доверие</span>
                            <input type="text" name="tensionTrust" class="afa-input" value="${escapeHtml(existing?.tensionTrust || '')}" placeholder="Доверие шаткое, интерес растёт" />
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

        case 'advance-scene-manual': {
            state.scene.sceneNumber = (Number(state.scene.sceneNumber) || 1) + 1;
            state.scene.momentum = 'scene_shift';
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'add-intel': {
            const res = await openSheet({
                title: 'Добавить установленную деталь / улику',
                bodyHtml: `
                    <div class="afa-field">
                        <span class="afa-field-label">Предмет или факт</span>
                        <input type="text" name="item" class="afa-input" placeholder="Сургучная печать с трещиной" />
                    </div>
                    <div class="afa-field">
                        <span class="afa-field-label">Значение для истории</span>
                        <input type="text" name="meaning" class="afa-input" placeholder="Конверт вскрывали до вручения" />
                    </div>
                `,
            });
            if (res && String(res.item || '').trim()) {
                state.chronicle.keyIntel.push({ id: uid('int'), item: res.item.trim(), origin: '', meaning: String(res.meaning || '').trim() });
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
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
            const res = await openSheet({
                title: 'Добавить открытый вопрос',
                bodyHtml: `
                    <div class="afa-field">
                        <span class="afa-field-label">Неразгаданный вопрос</span>
                        <input type="text" name="question" class="afa-input" placeholder="Почему Адриан умышленно уступил первую партию?" />
                    </div>
                `,
            });
            if (res && String(res.question || '').trim()) {
                state.chronicle.unresolved.push({ id: uid('unr'), question: res.question.trim(), whyItMatters: '' });
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'del-unresolved': {
            state.chronicle.unresolved.splice(idx, 1);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'import-legacy': {
            const context = SillyTavern.getContext();
            const imported = importLegacyTrackersFromChat(context.chat);
            if (!imported) {
                notify('warning', 'В текущем чате не найдено старых блоков SCENE STATE / CHRONICLE.');
                break;
            }
            await saveStoryState(imported, { recordSnapshot: true });
            refreshPromptInjection();
            renderDrawer();
            notify('success', 'Старые трекеры успешно перенесены в хронику.');
            break;
        }

        case 'preview-injection': {
            const block = getFormattedWriterBlock() || '(Пока пусто — память ещё не заполнена)';
            await openSheet({
                title: 'Блок промпта для писателя (Actave)',
                bodyHtml: `<pre class="afa-code-block">${escapeHtml(block)}</pre>`,
                confirmLabel: 'Закрыть',
                hideCancel: true,
            });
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
                title: 'Импорт JSON состояния истории',
                bodyHtml: `<textarea name="json" class="afa-textarea" rows="7" placeholder='{"scene": ...}'></textarea>`,
                confirmLabel: 'Импортировать',
            });
            if (res && res.json) {
                try {
                    const parsed = JSON.parse(res.json);
                    await saveStoryState(parsed, { recordSnapshot: true });
                    refreshPromptInjection();
                    renderDrawer();
                    notify('success', 'Состояние истории импортировано.');
                } catch (err) {
                    notify('error', `Некорректный JSON: ${err.message}`);
                }
            }
            break;
        }

        case 'reset-state': {
            const ok = await openSheet({
                title: 'Очистить хронику чата',
                bodyHtml: `<div class="afa-psyche-prose">Сбросить все сюжетные нити, знания и сцену только для текущего чата?</div>`,
                confirmLabel: 'Очистить',
            });
            if (!ok) break;
            await saveStoryState(createEmptyStoryState(), { recordSnapshot: true });
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'ws-decompose': {
            const idea = document.getElementById('afa_ws_idea')?.value || '';
            const seeds = Number(document.getElementById('afa_ws_seeds')?.value) || 2;
            if (!idea.trim()) {
                notify('warning', 'Сначала опиши задумку в поле выше.');
                break;
            }
            try {
                const created = await workshopCreateThreadFromIdea(idea, seeds);
                activeTab = 'threads';
                renderDrawer();
                notify('success', `Линия «${created.title}» оформлена и добавлена.`);
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'ws-brainstorm': {
            const guidance = document.getElementById('afa_ws_idea')?.value || '';
            try {
                brainstormProposals = await workshopBrainstorm({ userGuidance: guidance, blindInsert: false });
                renderDrawer();
            } catch (err) {
                notify('error', err?.message || String(err));
            }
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
                    id: uid('thr'),
                    title: p.title || 'Сюжетная линия',
                    publicHint: p.publicHint || 'Назревающий мотив',
                    origin: 'user',
                    spoilerHidden: false,
                    status: 'active',
                    phase: 'seed',
                    secretPayoff: p.secretPayoff || '',
                    requiredSeeds: Math.max(1, Math.min(6, Number(p.requiredSeeds) || 2)),
                    plantedBreadcrumbs: [],
                    lastPlantedScene: 0,
                    currentBreadcrumb: {
                        clue: p.firstClue || '',
                        opportunityWindow: p.opportunityWindow || '',
                    },
                    payoffWindow: p.payoffWindow || '',
                    lastShift: 'Выбрано в Ателье',
                });
                brainstormProposals.splice(idx, 1);
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
                notify('success', 'Линия добавлена во вкладку «Нити».');
            }
            break;
        }

        case 'conn-new': {
            editingConnectionId = '__new__';
            renderDrawer();
            break;
        }

        case 'conn-edit': {
            editingConnectionId = id;
            renderDrawer();
            break;
        }

        case 'conn-cancel': {
            editingConnectionId = null;
            renderDrawer();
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
                notify('success', `Найдено моделей: ${models.length}`);
            } catch (err) {
                notify('error', `Не удалось получить список моделей: ${err.message}`);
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
                notify('warning', 'Укажи ID модели (например, google/gemini-2.5-flash).');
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
                renderDrawer();
                notify('success', 'Подключение сохранено.');
            } catch (err) {
                notify('error', `Ошибка сохранения: ${err.message}`);
            }
            break;
        }

        case 'conn-test': {
            const conn = (settings.savedConnections || []).find((c) => c.id === id);
            if (!conn) break;
            try {
                notify('info', `Проверка ${conn.name}…`);
                const reply = await testSavedConnection(conn);
                notify('success', `Ответ получен: ${reply.slice(0, 80)}`);
            } catch (err) {
                notify('error', `Ошибка подключения: ${err.message}`);
            }
            break;
        }

        case 'conn-delete': {
            const ok = await openSheet({
                title: 'Удалить сохранённое подключение',
                bodyHtml: `<div class="afa-psyche-prose">Удалить это подключение и его серверный ключ?</div>`,
                confirmLabel: 'Удалить',
            });
            if (!ok) break;
            await removeSavedConnection(id);
            if (editingConnectionId === id) editingConnectionId = null;
            renderDrawer();
            break;
        }
    }
}


/* ================= Entry Point & Lifecycle ================= */

let coreWired = false;
let lastAutoProcessedKey = '';

/**
 * Global Prompt Interceptor (referenced in manifest.json -> "generate_interceptor")
 */
globalThis.actaveFictionAdviseInterceptor = async function actaveFictionAdviseInterceptor(_chat, _contextSize, _abort, type) {
    try {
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
    const macroNames = [MACRO_NAME, 'actave_advice'];
    const description = "Injects Actave's Fiction Advise filtered scene state, epistemic firewall, and spoiler-free pacing brief.";

    for (const name of macroNames) {
        if (typeof context.registerMacro === 'function') {
            try {
                context.registerMacro(name, () => getFormattedWriterBlock(), description);
            } catch (err) {
                console.warn(`[Actave's Fiction Advise] registerMacro(${name}) warning:`, err);
            }
        }

        if (context.macros && typeof context.macros.register === 'function') {
            try {
                context.macros.register(name, {
                    description,
                    handler: () => getFormattedWriterBlock(),
                });
            } catch (err) {
                console.warn(`[Actave's Fiction Advise] macros.register(${name}) warning:`, err);
            }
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
            helpString: "Открыть или закрыть панель Actave's Fiction Advise.",
            callback: () => {
                toggleDrawer();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-pulse',
            helpString: 'Запустить Архивариуса (Pulse) для обновления сцены, фаервола знаний и проверки подводок.',
            callback: async () => {
                await runPulseCycle({ manual: true });
                syncFloatingVisibility();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-director',
            helpString: 'Запустить Шоураннера (Director) для пересмотра сюжетных арок и брифа сцены.',
            callback: async () => {
                await runDirectorOnly('Slash command /afa-director');
                syncFloatingVisibility();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-fog',
            helpString: 'Переключить режим «Туман войны» (защита игрока от спойлеров Шоураннера).',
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

async function handleCharacterReplyFinished() {
    if (isInternalAdviseCall()) return;

    const context = SillyTavern.getContext();
    const settings = getSettings();
    if (!settings.enabled || !settings.autoPulse || !settings.workers?.pulse?.enabled) return;

    const chat = context.chat;
    if (!Array.isArray(chat) || chat.length === 0) return;

    const lastIdx = chat.length - 1;
    const lastMes = chat[lastIdx];
    if (!lastMes || lastMes.is_user || lastMes.is_system) return;

    const key = `${context.chatId || 'chat'}:${lastIdx}:${lastMes.swipe_id ?? 0}`;
    if (lastAutoProcessedKey === key) return;
    lastAutoProcessedKey = key;

    setTimeout(async () => {
        await runPulseCycle({ manual: false });
        syncFloatingVisibility();
    }, 150);
}

function wireEvents() {
    const context = SillyTavern.getContext();
    const { eventSource, eventTypes } = context;
    if (!eventSource || !eventTypes) return;

    if (eventTypes.APP_READY) {
        eventSource.on(eventTypes.APP_READY, () => {
            ensureAllUiMounted();
            refreshPromptInjection();
        });
    }

    if (eventTypes.CHAT_CHANGED) {
        eventSource.on(eventTypes.CHAT_CHANGED, () => {
            lastAutoProcessedKey = '';
            getStoryState();
            reconcileTimelineWithChat();
            refreshPromptInjection();
            syncFloatingVisibility();
        });
    }

    if (eventTypes.CHARACTER_MESSAGE_RENDERED) {
        eventSource.on(eventTypes.CHARACTER_MESSAGE_RENDERED, handleCharacterReplyFinished);
    } else if (eventTypes.MESSAGE_RECEIVED) {
        eventSource.on(eventTypes.MESSAGE_RECEIVED, handleCharacterReplyFinished);
    }

    if (eventTypes.MESSAGE_SWIPED) {
        eventSource.on(eventTypes.MESSAGE_SWIPED, () => {
            reconcileTimelineWithChat();
            refreshPromptInjection();
            syncFloatingVisibility();
        });
    }

    if (eventTypes.MESSAGE_DELETED) {
        eventSource.on(eventTypes.MESSAGE_DELETED, () => {
            reconcileTimelineWithChat();
            refreshPromptInjection();
            syncFloatingVisibility();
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
        registerAdviseMacros();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Macro init error:", err);
    }

    try {
        registerAdviseSlashCommands();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Slash commands init error:", err);
    }

    try {
        wireEvents();
        refreshPromptInjection();
    } catch (err) {
        console.error("[Actave's Fiction Advise] Event wiring error:", err);
    }

    // Self-healing retries for slow/mobile DOM containers
    for (const delayMs of [250, 800, 2000, 5000]) {
        setTimeout(() => {
            ensureAllUiMounted();
        }, delayMs);
    }

    console.log("[Actave's Fiction Advise] Initialized successfully.");
}

if (typeof jQuery === 'function') {
    jQuery(() => {
        initActaveFictionAdvise();
    });
} else {
    initActaveFictionAdvise();
}

export {
    createEmptyStoryState,
    getSettings,
    getStoryState,
    saveStoryState,
    reconcileTimelineWithChat,
    importLegacyTrackersFromChat,
    upsertSavedConnection,
    callWorkerLLM,
    extractJsonObject,
    buildWriterInjection,
    applyPulseResult,
    applyDirectorResult,
    shouldTriggerDirector,
};
