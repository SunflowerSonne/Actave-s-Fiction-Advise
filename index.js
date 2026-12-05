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
    dormant: '💤 Спящая (не в промпте)',
    seed: '🌱 Посев (только симптом)',
    pressure: '🌩️ Нагнетание (тени и слухи)',
    ready: '🔥 Созрела (ждёт окна развязки)',
    resolved: '✅ Сыграла / Завершена',
});

const MOMENTUM_LABELS = Object.freeze({
    continuous: '🔒 Сцена длится',
    scene_shift: '🚪 Смена сцены',
    timeskip: '⏳ Скачок времени',
    climax: '⚡ Пик / Кульминация',
    stagnation: '🕯️ Застой (нужен импульс)',
});

const PACING_LABELS = Object.freeze({
    drift: '🌊 Drift (Атмосфера)',
    arc: '🏹 Arc (Движение)',
    aftermath: '🕯️ Aftermath (Передышка)',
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

    setStatus({ busy: true, worker: 'pulse', label: '⏳ Архивариус обновляет память...', lastError: null });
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
            setStatus({ busy: true, worker: 'director', label: `🎬 Шоураннер: ${dirDecision.reason}...`, lastError: null });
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
    setStatus({ busy: true, worker: 'director', label: '🎬 Шоураннер строит план сцены...', lastError: null });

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

    setStatus({ busy: true, worker: 'workshop', label: '✨ Мастерская раскладывает ружьё по фазам...', lastError: null });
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
        label: blindTwist ? '🎭 Шоураннер прячет тайное ружьё...' : '🎲 Мастерская ищет сюжетные крючки...',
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
 * Actave's Fiction Advise — Interactive Drawer UI, Settings Bindings & Editors
 */





let activeTab = 'threads'; // 'threads' | 'knowledge' | 'scene' | 'workshop' | 'connections'
let drawerOpen = false;
let brainstormProposals = [];
let editingConnectionId = null;
let statusListenerBound = false;

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function notify(type, msg, title = "Actave's Fiction Advise") {
    if (typeof toastr !== 'undefined' && toastr[type]) {
        toastr[type](msg, title);
    } else {
        console.log(`[${title}] (${type}): ${msg}`);
    }
}

/**
 * Fallback HTML if renderExtensionTemplateAsync fails due to custom folder mount name.
 */
function getFallbackSettingsHtml() {
    return `
<div class="actaves-fiction-advise-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>✒️ Actave's Fiction Advise — Story Director &amp; Trackers</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content actaves-fiction-advise-settings-body">
            <div class="al-settings-hero">
                <button id="al_open_drawer_btn" class="menu_button menu_button_icon al-primary-btn" type="button">
                    <i class="fa-solid fa-feather-pointed"></i>
                    <span>Открыть панель Actave's Fiction Advise</span>
                </button>
            </div>
            <label class="checkbox_label" for="al_enabled"><input id="al_enabled" type="checkbox" /><span>Включить Actave's Fiction Advise</span></label>
            <label class="checkbox_label" for="al_spoiler_shield"><input id="al_spoiler_shield" type="checkbox" /><span>🛡️ Туман войны (без спойлеров)</span></label>
            <label class="checkbox_label" for="al_auto_pulse"><input id="al_auto_pulse" type="checkbox" /><span>Авто-Архивариус после ответа ИИ</span></label>
            <label class="checkbox_label" for="al_auto_director"><input id="al_auto_director" type="checkbox" /><span>Авто-Шоураннер на смене сцен</span></label>
            <label class="checkbox_label" for="al_auto_hooks"><input id="al_auto_hooks" type="checkbox" /><span>Разрешить скрытые нити от Шоураннера</span></label>
            <label class="checkbox_label" for="al_sync_narrative_var"><input id="al_sync_narrative_var" type="checkbox" /><span>Синхронизировать narrative_shape</span></label>
            <hr class="sysHR" />
            <div class="al-field-grid">
                <div class="al-field">
                    <label for="al_state_language">Язык записей</label>
                    <select id="al_state_language" class="text_pole">
                        <option value="ru">Русский</option>
                        <option value="en">English</option>
                        <option value="match">Подстраивать под язык чата</option>
                    </select>
                </div>
                <div class="al-field">
                    <label for="al_injection_mode">Способ инъекции</label>
                    <select id="al_injection_mode" class="text_pole">
                        <option value="auto">Авто ({{actave_advise}} или глубина)</option>
                        <option value="extension_prompt">Всегда на глубину чата</option>
                        <option value="macro_only">Только макрос {{actave_advise}}</option>
                    </select>
                </div>
                <div class="al-field">
                    <label for="al_injection_depth">Глубина (Depth)</label>
                    <input id="al_injection_depth" type="number" min="0" max="50" class="text_pole" />
                </div>
                <div class="al-field">
                    <label for="al_default_seeds">Мин. сцен подводки</label>
                    <input id="al_default_seeds" type="number" min="1" max="8" class="text_pole" />
                </div>
                <div class="al-field">
                    <label for="al_max_threads">Макс. активных нитей</label>
                    <input id="al_max_threads" type="number" min="1" max="10" class="text_pole" />
                </div>
            </div>
        </div>
    </div>
</div>`;
}

function syncSettingsInputs() {
    const s = getSettings();
    $('#al_enabled').prop('checked', Boolean(s.enabled));
    $('#al_spoiler_shield').prop('checked', Boolean(s.spoilerShield));
    $('#al_auto_pulse').prop('checked', Boolean(s.autoPulse));
    $('#al_auto_director').prop('checked', Boolean(s.autoDirector));
    $('#al_auto_hooks').prop('checked', Boolean(s.autoGenerateHooks));
    $('#al_sync_narrative_var').prop('checked', Boolean(s.syncPresetNarrativeVar));
    $('#al_state_language').val(s.stateLanguage || 'ru');
    $('#al_injection_mode').val(s.injectionMode || 'auto');
    $('#al_injection_depth').val(s.injectionDepth ?? 2);
    $('#al_default_seeds').val(s.defaultRequiredSeeds ?? 2);
    $('#al_max_threads').val(s.maxActiveThreads ?? 4);
}

function bindSettingsPanelEvents() {
    syncSettingsInputs();

    $('#al_open_drawer_btn').off('click').on('click', () => toggleDrawer(true));

    $('#al_enabled').off('change').on('change', function () {
        getSettings().enabled = $(this).is(':checked');
        saveSettings();
        refreshPromptInjection();
        renderDrawer();
    });

    $('#al_spoiler_shield').off('change').on('change', function () {
        getSettings().spoilerShield = $(this).is(':checked');
        saveSettings();
        renderDrawer();
    });

    $('#al_auto_pulse').off('change').on('change', function () {
        getSettings().autoPulse = $(this).is(':checked');
        saveSettings();
    });

    $('#al_auto_director').off('change').on('change', function () {
        getSettings().autoDirector = $(this).is(':checked');
        saveSettings();
    });

    $('#al_auto_hooks').off('change').on('change', function () {
        getSettings().autoGenerateHooks = $(this).is(':checked');
        saveSettings();
    });

    $('#al_sync_narrative_var').off('change').on('change', function () {
        getSettings().syncPresetNarrativeVar = $(this).is(':checked');
        saveSettings();
        refreshPromptInjection();
    });

    $('#al_state_language').off('change').on('change', function () {
        getSettings().stateLanguage = String($(this).val() || 'ru');
        saveSettings();
    });

    $('#al_injection_mode').off('change').on('change', function () {
        getSettings().injectionMode = String($(this).val() || 'auto');
        saveSettings();
        refreshPromptInjection();
    });

    $('#al_injection_depth').off('change').on('change', function () {
        getSettings().injectionDepth = Math.max(0, Math.min(50, Number($(this).val()) || 0));
        saveSettings();
        refreshPromptInjection();
    });

    $('#al_default_seeds').off('change').on('change', function () {
        getSettings().defaultRequiredSeeds = Math.max(1, Math.min(8, Number($(this).val()) || 2));
        saveSettings();
    });

    $('#al_max_threads').off('change').on('change', function () {
        getSettings().maxActiveThreads = Math.max(1, Math.min(10, Number($(this).val()) || 4));
        saveSettings();
    });
}

/**
 * Mounts quick-launch buttons in SillyTavern's Magic Wand menu & Send Bar, plus the slide-over Drawer.
 */
function mountGlobalUI() {
    // 1. Magic Wand (#extensionsMenu) item
    if (!document.getElementById('al_wand_item')) {
        const wandMenu = document.getElementById('extensionsMenu');
        if (wandMenu) {
            const item = document.createElement('div');
            item.id = 'al_wand_item';
            item.className = 'list-group-item flex-container flexGap5 interactable';
            item.title = "Открыть панель Actave's Fiction Advise (Сюжетные нити, Знания и Режиссура)";
            item.innerHTML = `
                <div class="fa-fw fa-solid fa-feather-pointed extensionsMenuExtensionButton"></div>
                <span>Actave's Fiction Advise — Сюжет и Трекеры</span>
            `;
            item.addEventListener('click', () => toggleDrawer());
            wandMenu.appendChild(item);
        }
    }

    // 2. Compact Feather button in Send Bar (#leftSendForm or #nonQRFormItems)
    if (!document.getElementById('al_sendbar_btn')) {
        const bar = document.getElementById('leftSendForm') || document.getElementById('nonQRFormItems');
        if (bar) {
            const btn = document.createElement('div');
            btn.id = 'al_sendbar_btn';
            btn.className = 'fa-solid fa-feather-pointed interactable al-sendbar-icon';
            btn.title = "Actave's Fiction Advise — Панель сюжета и трекеров";
            btn.tabIndex = 0;
            btn.addEventListener('click', () => toggleDrawer());
            bar.appendChild(btn);
        }
    }

    // 3. Slide-out Drawer container
    if (!document.getElementById('actaves_fiction_advise_drawer')) {
        const drawer = document.createElement('div');
        drawer.id = 'actaves_fiction_advise_drawer';
        drawer.className = 'al-drawer al-hidden';
        document.body.appendChild(drawer);

        // Delegate events cleanly on the drawer
        drawer.addEventListener('click', handleDrawerClick);
        drawer.addEventListener('change', handleDrawerChange);
    }

    if (!statusListenerBound) {
        statusListenerBound = true;
        onEngineStatusChange((st) => {
            const sendBtn = document.getElementById('al_sendbar_btn');
            if (sendBtn) {
                sendBtn.classList.toggle('al-spinning-pulse', Boolean(st.busy));
                sendBtn.title = st.busy ? `Actave's Fiction Advise: ${st.label}` : "Actave's Fiction Advise — Панель сюжета и трекеров";
            }
            if (drawerOpen) {
                updateDrawerStatusBar();
            }
        });
    }
}

function toggleDrawer(forceState = null) {
    const drawer = document.getElementById('actaves_fiction_advise_drawer');
    if (!drawer) return;
    drawerOpen = forceState !== null ? Boolean(forceState) : !drawerOpen;
    drawer.classList.toggle('al-hidden', !drawerOpen);
    if (drawerOpen) {
        renderDrawer();
    }
}

function updateDrawerStatusBar() {
    const pill = document.getElementById('al_status_pill');
    if (!pill) return;
    const st = getEngineStatus();
    pill.textContent = st.lastError ? `⚠️ ${st.lastError.slice(0, 48)}` : st.label;
    pill.title = st.lastError || st.label;
    pill.className = `al-status-pill ${st.busy ? 'is-busy' : ''} ${st.lastError ? 'is-error' : ''}`;
}

function renderRipenessDots(plantedCount, requiredCount) {
    const req = Math.max(1, Number(requiredCount) || 2);
    const cur = Math.max(0, Number(plantedCount) || 0);
    const total = Math.max(req, cur);
    let dots = '';
    for (let i = 0; i < total; i++) {
        dots += `<span class="al-dot ${i < cur ? 'filled' : ''}" title="Подводка ${Math.min(cur, req)}/${req}"></span>`;
    }
    return `<span class="al-dots-wrap">${dots} <small>${cur}/${req} сцен</small></span>`;
}

function renderDrawer() {
    const drawer = document.getElementById('actaves_fiction_advise_drawer');
    if (!drawer || !drawerOpen) return;

    const settings = getSettings();
    const state = getStoryState();
    const status = getEngineStatus();

    const momentumKey = state.scene?.momentum || 'continuous';
    const momentumLabel = MOMENTUM_LABELS[momentumKey] || momentumKey;
    const effPacing = state.scene?.pacingOverride || state.scene?.pacingMode || 'drift';
    const pacingLabel = PACING_LABELS[effPacing] || effPacing;
    const isPacingPinned = Boolean(state.scene?.pacingOverride);

    const activeThreadsCount = (state.chronicle?.threads || []).filter((t) => t.status === 'active').length;
    const npcCount = (state.knowledgeState?.characters || []).length;

    drawer.innerHTML = `
        <div class="al-drawer-header">
            <div class="al-header-top">
                <div class="al-brand">
                    <span class="al-logo">✒️</span>
                    <div>
                        <div class="al-title">Actave's Fiction Advise</div>
                        <div id="al_status_pill" class="al-status-pill ${status.busy ? 'is-busy' : ''} ${status.lastError ? 'is-error' : ''}" title="${escapeHtml(status.lastError || status.label)}">
                            ${escapeHtml(status.lastError ? `⚠️ ${status.lastError.slice(0, 42)}` : status.label)}
                        </div>
                    </div>
                </div>
                <div class="al-header-actions">
                    <button type="button" class="al-chip-btn ${settings.spoilerShield ? 'is-shield-on' : 'is-shield-off'}" data-action="toggle-shield" title="Туман войны: скрывает от тебя будущие твисты Шоураннера и тайные мотивы NPC, чтобы играть без спойлеров">
                        ${settings.spoilerShield ? '🛡️ Игрок (без спойлеров)' : '👁️ Соавтор (все тайны)'}
                    </button>
                    <button type="button" class="al-icon-btn" data-action="close-drawer" title="Закрыть панель">✕</button>
                </div>
            </div>

            <div class="al-pulse-strip">
                <span class="al-badge al-badge-scene" title="Номер сцены увеличивается только при реальной смене сцены или скачке времени, а не от числа сообщений">
                    🎬 Сцена #${Number(state.scene?.sceneNumber) || 1}
                </span>
                <span class="al-badge al-badge-momentum">${escapeHtml(momentumLabel)}</span>
                <button type="button" class="al-badge al-badge-pacing ${isPacingPinned ? 'is-pinned' : ''}" data-action="cycle-pacing" title="Нажми, чтобы переключить темпоритм вручную (Авто → Drift → Arc → Aftermath)">
                    ${escapeHtml(pacingLabel)}${isPacingPinned ? ' 📌' : ''}
                </button>
                <button type="button" class="al-mini-btn" data-action="run-pulse" title="Обновить состояние сцены и знаний (Pulse)">🔄</button>
                <button type="button" class="al-mini-btn" data-action="run-director" title="Вызвать Шоураннера (обновить арки и бриф)">🎭</button>
            </div>

            <div class="al-tabs">
                <button type="button" class="al-tab ${activeTab === 'threads' ? 'active' : ''}" data-tab="threads">
                    Нити <span class="al-count">${activeThreadsCount}</span>
                </button>
                <button type="button" class="al-tab ${activeTab === 'knowledge' ? 'active' : ''}" data-tab="knowledge">
                    Знания <span class="al-count">${npcCount}</span>
                </button>
                <button type="button" class="al-tab ${activeTab === 'scene' ? 'active' : ''}" data-tab="scene">
                    Сцена и Связи
                </button>
                <button type="button" class="al-tab ${activeTab === 'workshop' ? 'active' : ''}" data-tab="workshop">
                    ✨ Мастерская
                </button>
                <button type="button" class="al-tab ${activeTab === 'connections' ? 'active' : ''}" data-tab="connections">
                    🔌 API
                </button>
            </div>
        </div>

        <div class="al-drawer-body">
            ${renderActiveTabContent(state, settings)}
        </div>
    `;
}

function renderActiveTabContent(state, settings) {
    switch (activeTab) {
        case 'threads':
            return renderThreadsTab(state, settings);
        case 'knowledge':
            return renderKnowledgeTab(state, settings);
        case 'scene':
            return renderSceneAndWebTab(state, settings);
        case 'workshop':
            return renderWorkshopTab(state, settings);
        case 'connections':
            return renderConnectionsTab(settings);
        default:
            return renderThreadsTab(state, settings);
    }
}

/* ============================================================================
 * TAB 1: THREADS & CHRONICLE (Сюжетные нити, Чеховские ружья и Хроника)
 * ============================================================================ */
function renderThreadsTab(state, settings) {
    const shield = Boolean(settings.spoilerShield);
    const brief = state.activeBrief || { mode: 'breathe' };
    const targetThread = brief.targetThreadId
        ? (state.chronicle?.threads || []).find((t) => t.id === brief.targetThreadId)
        : null;
    const hideBriefDetails = shield && targetThread && targetThread.spoilerHidden;

    let briefHtml = '';
    if (hideBriefDetails) {
        briefHtml = `
            <div class="al-brief-card is-masked">
                <div class="al-brief-head">
                    <span>🎴 Активный бриф для Актавы</span>
                    <span class="al-tag">🛡️ Скрыто от спойлеров</span>
                </div>
                <p class="al-muted">Шоураннер подготовил тонкую деталь для нити «${escapeHtml(targetThread.publicHint || 'Скрытая линия')}». Она вплетётся только если в сцене возникнет уместная пауза.</p>
                <div class="al-row-actions">
                    <button type="button" class="al-small-btn" data-action="set-breathe">🌊 Отменить и дать сцене подышать</button>
                </div>
            </div>
        `;
    } else {
        const modeTitles = {
            breathe: '🌊 Дыхание сцены (без новых крючков)',
            seed: '🌱 Тонкий посев (строго без развязки)',
            pressure: '🌩️ Нагнетание (косвенные тени)',
            payoff: '🔥 Развязка разблокирована!',
            nudge: '🕯️ Мягкий импульс от застоя',
        };
        briefHtml = `
            <div class="al-brief-card">
                <div class="al-brief-head">
                    <span>🎴 Бриф Актаве: <b>${escapeHtml(modeTitles[brief.mode] || brief.mode)}</b></span>
                    <div class="al-inline-btns">
                        <button type="button" class="al-small-btn" data-action="preview-injection" title="Посмотреть точный текст инъекции в промпт">👁️ Промпт</button>
                        <button type="button" class="al-small-btn" data-action="edit-brief" title="Изменить инструкцию на ход">✏️</button>
                        <button type="button" class="al-small-btn" data-action="set-breathe" title="Переключить в спокойный режим передышки">🌊 Передышка</button>
                    </div>
                </div>
                ${brief.writerInstruction
                    ? `<div class="al-brief-text">${escapeHtml(brief.writerInstruction)}</div>`
                    : `<div class="al-muted">Нет принудительного крючка — сцена движется в естественном ритме персонажей.</div>`}
                ${brief.opportunityWindow
                    ? `<div class="al-window-line">⏱️ <b>Окно уместности:</b> ${escapeHtml(brief.opportunityWindow)}</div>`
                    : ''}
            </div>
        `;
    }

    const threads = state.chronicle?.threads || [];
    const threadsHtml = threads.length === 0
        ? `<div class="al-empty">Пока нет сюжетных нитей. Создай своё чеховское ружьё во вкладке <b>«✨ Мастерская»</b> или нажми <b>🎭</b> сверху, чтобы Шоураннер предложил завязку!</div>`
        : threads.map((t) => renderThreadCard(t, state, shield)).join('');

    // Off-screen section
    const offScreen = state.chronicle?.offScreen || [];
    const offHtml = shield && offScreen.length > 0
        ? `<div class="al-spoiler-box">🛡️ За кадром движутся события (${offScreen.length}). Отключи «Туман войны» сверху, если хочешь подсмотреть как соавтор.</div>`
        : offScreen.length === 0
            ? `<div class="al-muted">За кадром пока тихо.</div>`
            : offScreen.map((o, idx) => `
                <div class="al-mini-card">
                    <div class="al-mini-card-top">
                        <b>${escapeHtml(o.who)}</b>
                        <div class="al-inline-btns">
                            <span class="al-tag">Накал: ${'◆'.repeat(Math.max(1, o.heat || 1))}</span>
                            <button type="button" class="al-icon-btn" data-action="delete-offscreen" data-idx="${idx}" title="Удалить">🗑️</button>
                        </div>
                    </div>
                    <div>${escapeHtml(o.doing)}</div>
                    ${o.connectionToUser ? `<div class="al-muted">↳ Связь с историей: ${escapeHtml(o.connectionToUser)}</div>` : ''}
                </div>
            `).join('');

    // Continuity: Story Type, Intel, Unresolved
    const storyTypes = ['Detective', 'Political', 'Adventure', 'World-driven', 'Character-driven', 'Other'];
    const stOptions = storyTypes
        .map((st) => `<option value="${st}" ${state.chronicle?.storyType === st ? 'selected' : ''}>${st}</option>`)
        .join('');

    const intelHtml = (state.chronicle?.keyIntel || []).map((i) => `
        <div class="al-list-row">
            <div><b>${escapeHtml(i.item)}</b>${i.meaning ? ` — <span class="al-muted">${escapeHtml(i.meaning)}</span>` : ''}</div>
            <button type="button" class="al-icon-btn" data-action="delete-intel" data-id="${escapeHtml(i.id)}">✕</button>
        </div>
    `).join('') || `<div class="al-muted">Пока пусто.</div>`;

    const unresHtml = (state.chronicle?.unresolved || []).map((u) => `
        <div class="al-list-row">
            <div><b>❓ ${escapeHtml(u.question)}</b>${u.whyItMatters ? ` <span class="al-muted">(${escapeHtml(u.whyItMatters)})</span>` : ''}</div>
            <button type="button" class="al-icon-btn" data-action="delete-unresolved" data-id="${escapeHtml(u.id)}">✕</button>
        </div>
    `).join('') || `<div class="al-muted">Нет открытых вопросов.</div>`;

    return `
        ${briefHtml}

        <div class="al-section">
            <div class="al-section-head">
                <span>🏹 Сюжетные нити и Чеховские ружья</span>
                <button type="button" class="al-small-btn" data-action="new-manual-thread">+ Вручную</button>
            </div>
            ${threadsHtml}
        </div>

        <div class="al-section">
            <div class="al-section-head">
                <span>🌍 Движение за кадром (Off-screen, макс. 2)</span>
                ${!shield ? `<button type="button" class="al-small-btn" data-action="add-offscreen">+ Добавить</button>` : ''}
            </div>
            ${offHtml}
        </div>

        <div class="al-section">
            <div class="al-section-head">
                <span>📜 Хроника (Жанр: <select id="al_story_type_select" class="al-inline-select">${stOptions}</select>)</span>
            </div>
            <div class="al-subsection-title">Ключевые зацепки (Key Intel) <button type="button" class="al-link-btn" data-action="add-intel">+ добавить</button></div>
            ${intelHtml}
            <div class="al-subsection-title" style="margin-top:8px;">Открытые вопросы (Unresolved) <button type="button" class="al-link-btn" data-action="add-unresolved">+ добавить</button></div>
            ${unresHtml}
        </div>
    `;
}

function renderThreadCard(t, state, shield) {
    const isMasked = shield && Boolean(t.spoilerHidden) && t.phase !== 'resolved';
    const plantedCount = t.plantedBreadcrumbs?.length || 0;
    const reqCount = Math.max(1, Number(t.requiredSeeds) || 2);
    const phaseLabel = THREAD_PHASE_LABELS[t.phase] || t.phase;
    const isQueued = state.activeBrief?.targetThreadId === t.id;

    if (isMasked) {
        return `
            <div class="al-thread-card is-masked ${t.status === 'paused' ? 'is-paused' : ''}">
                <div class="al-thread-top">
                    <div>
                        <span class="al-origin-tag is-director">🎭 Тайная нить</span>
                        <b class="al-thread-title">🕯️ ${escapeHtml(t.publicHint || 'Что-то назревает...')}</b>
                    </div>
                    ${renderRipenessDots(plantedCount, reqCount)}
                </div>
                <div class="al-thread-meta">
                    <span class="al-phase-pill phase-${escapeHtml(t.phase)}">${escapeHtml(phaseLabel)}</span>
                    ${isQueued ? `<span class="al-tag is-active">В брифе</span>` : ''}
                </div>
                <div class="al-muted" style="margin-top:4px;">Детали скрыты Туманом войны, чтобы сохранить интригу для игрока.</div>
                <div class="al-row-actions">
                    <button type="button" class="al-small-btn" data-action="reveal-one-thread" data-id="${escapeHtml(t.id)}">👁️ Раскрыть спойлер</button>
                    <button type="button" class="al-small-btn" data-action="toggle-thread-pause" data-id="${escapeHtml(t.id)}">
                        ${t.status === 'paused' ? '▶️ Разморозить' : '⏸️ Заморозить'}
                    </button>
                </div>
            </div>
        `;
    }

    const crumbsHtml = plantedCount > 0
        ? `<details class="al-crumbs-details"><summary>Посаженные в тексте подводки (${plantedCount})</summary><ul>${t.plantedBreadcrumbs
            .map((b) => `<li><b>Сцена #${b.sceneNumber}:</b> ${escapeHtml(b.detail)}</li>`)
            .join('')}</ul></details>`
        : '';

    return `
        <div class="al-thread-card ${t.status === 'paused' ? 'is-paused' : ''} ${t.phase === 'resolved' ? 'is-resolved' : ''}">
            <div class="al-thread-top">
                <div>
                    <span class="al-origin-tag ${t.origin === 'director' ? 'is-director' : 'is-user'}">
                        ${t.origin === 'director' ? '🎭 Шоураннер' : '✍️ Авторская'}
                    </span>
                    <b class="al-thread-title">${escapeHtml(t.title)}</b>
                </div>
                ${renderRipenessDots(plantedCount, reqCount)}
            </div>

            <div class="al-thread-meta">
                <span class="al-phase-pill phase-${escapeHtml(t.phase)}">${escapeHtml(phaseLabel)}</span>
                ${t.status === 'paused' ? `<span class="al-tag">⏸️ На паузе</span>` : ''}
                ${isQueued ? `<span class="al-tag is-active">🎴 В активном брифе</span>` : ''}
                <button type="button" class="al-icon-btn" data-action="toggle-thread-spoiler" data-id="${escapeHtml(t.id)}" title="${t.spoilerHidden ? 'Прячется под Туманом войны (нажми, чтобы всегда показывать)' : 'Всегда видна (нажми, чтобы прятать под Туманом войны)'}">
                    ${t.spoilerHidden ? '🛡️' : '👁️'}
                </button>
            </div>

            <div class="al-thread-body">
                <div><b>🎯 Замысел / Выстрел (скрыт от Актавы до созревания):</b> ${escapeHtml(t.secretPayoff)}</div>
                ${t.phase !== 'resolved' && t.currentBreadcrumb?.clue ? `
                    <div class="al-clue-box">
                        <div><b>🌱 Текущий симптом (без спойлера):</b> ${escapeHtml(t.currentBreadcrumb.clue)}</div>
                        <div class="al-muted">⏱️ Окно уместности: ${escapeHtml(t.currentBreadcrumb.opportunityWindow || 'По ситуации')}</div>
                    </div>
                ` : ''}
                ${t.payoffWindow && t.phase !== 'resolved' ? `<div class="al-muted">🔥 <b>Условие выстрела:</b> ${escapeHtml(t.payoffWindow)}</div>` : ''}
                ${crumbsHtml}
            </div>

            <div class="al-row-actions">
                ${t.phase !== 'resolved' ? `
                    <button type="button" class="al-small-btn" data-action="queue-thread-seed" data-id="${escapeHtml(t.id)}" title="Поставить текущий намёк этой нити в бриф Актаве">🌱 В бриф</button>
                    <button type="button" class="al-small-btn al-ignite-btn" data-action="ignite-thread" data-id="${escapeHtml(t.id)}" title="Принудительно разблокировать развязку прямо сейчас">🔥 Выстрел!</button>
                ` : ''}
                <button type="button" class="al-small-btn" data-action="toggle-thread-pause" data-id="${escapeHtml(t.id)}">
                    ${t.status === 'paused' ? '▶️ Включить' : '⏸️ Пауза'}
                </button>
                <button type="button" class="al-small-btn" data-action="edit-thread" data-id="${escapeHtml(t.id)}">✏️</button>
                <button type="button" class="al-small-btn" data-action="delete-thread" data-id="${escapeHtml(t.id)}">🗑️</button>
            </div>
        </div>
    `;
}

/* ============================================================================
 * TAB 2: KNOWLEDGE STATE (Эпистемический фаервол)
 * ============================================================================ */
function renderKnowledgeTab(state, settings) {
    const context = SillyTavern.getContext();
    const shield = Boolean(settings.spoilerShield);
    const relevant = getRelevantCharacterNames(state, '', context.name1 || '', context.name2 || '');

    const chars = state.knowledgeState?.characters || [];
    const cardsHtml = chars.length === 0
        ? `<div class="al-empty">Знания NPC появятся автоматически после ответа ИИ (или нажми <b>🔄</b> сверху / импортируй из старого чата во вкладке Мастерская).</div>`
        : chars.map((c, idx) => {
            const isActive = relevant.has(String(c.name).trim().toLowerCase());
            return `
                <div class="al-npc-card ${isActive ? 'is-in-scene' : ''}">
                    <div class="al-npc-head">
                        <div>
                            <b>${escapeHtml(c.name)}</b>
                            ${isActive ? `<span class="al-tag is-active" title="Присутствует в сцене — инжектится в промпт">🟢 В сцене</span>` : `<span class="al-tag">За кадром</span>`}
                        </div>
                        <div class="al-inline-btns">
                            <button type="button" class="al-icon-btn" data-action="edit-knowledge" data-idx="${idx}" title="Редактировать знания NPC">✏️</button>
                            <button type="button" class="al-icon-btn" data-action="delete-knowledge" data-idx="${idx}" title="Удалить карточку">🗑️</button>
                        </div>
                    </div>

                    <div class="al-k-row">
                        <span class="al-k-label ok">✅ Знает:</span>
                        <span>${c.knows?.length ? escapeHtml(c.knows.join(' • ')) : '<i class="al-muted">—</i>'}</span>
                    </div>
                    <div class="al-k-row">
                        <span class="al-k-label blind">❓ Не знает (фаервол):</span>
                        <span>${c.doesNotKnow?.length ? escapeHtml(c.doesNotKnow.join(' • ')) : '<i class="al-muted">—</i>'}</span>
                    </div>
                    <div class="al-k-row">
                        <span class="al-k-label warn">⚠️ Заблуждается:</span>
                        <span>${c.believesIncorrectly?.length
                            ? (shield ? '<i class="al-spoiler-inline" title="Скрыто Туманом войны">🛡️ Скрыто от спойлеров</i>' : escapeHtml(c.believesIncorrectly.join(' • ')))
                            : '<i class="al-muted">—</i>'}</span>
                    </div>
                    ${c.secretAgenda ? `
                        <div class="al-k-row">
                            <span class="al-k-label secret">🗝️ Скрытый мотив:</span>
                            <span>${shield ? '<i class="al-spoiler-inline">🛡️ Скрыто Туманом войны</i>' : escapeHtml(c.secretAgenda)}</span>
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

    return `
        <div class="al-section">
            <div class="al-section-head">
                <span>🧠 Эпистемический фаервол (Кто что знает)</span>
                <button type="button" class="al-small-btn" data-action="add-knowledge">+ Добавить NPC</button>
            </div>
            <p class="al-hint-line">В промпт Актавы попадают только персонажи, присутствующие в текущей сцене или упомянутые в диалоге — далёкие NPC не засоряют контекст.</p>
            ${cardsHtml}
        </div>
    `;
}

/* ============================================================================
 * TAB 3: SCENE STATE & CHARACTER WEB
 * ============================================================================ */
function renderSceneAndWebTab(state) {
    const sc = state.scene || {};
    const presHtml = (sc.presentCharacters || []).length === 0
        ? `<div class="al-muted">Список присутствующих пока пуст.</div>`
        : sc.presentCharacters.map((p, idx) => `
            <div class="al-list-row">
                <div>
                    <b>${escapeHtml(p.name)}</b>
                    ${[p.status, p.condition, p.notes].filter(Boolean).length
                        ? ` — <span>${escapeHtml([p.status, p.condition, p.notes].filter(Boolean).join(' | '))}</span>`
                        : ''}
                </div>
                <button type="button" class="al-icon-btn" data-action="delete-present" data-idx="${idx}">✕</button>
            </div>
        `).join('');

    const edges = state.characterWeb?.edges || [];
    const webHtml = edges.length === 0
        ? `<div class="al-muted">Взаимоотношения появятся после обновления Архивариуса.</div>`
        : edges.map((e, idx) => `
            <div class="al-mini-card">
                <div class="al-mini-card-top">
                    <b>${escapeHtml(e.from)} → ${escapeHtml(e.to)}</b>
                    <div class="al-inline-btns">
                        <button type="button" class="al-icon-btn" data-action="edit-edge" data-idx="${idx}">✏️</button>
                        <button type="button" class="al-icon-btn" data-action="delete-edge" data-idx="${idx}">🗑️</button>
                    </div>
                </div>
                <div>${escapeHtml([e.relationship, e.attitude, e.tensionTrust].filter(Boolean).join(' | '))}</div>
            </div>
        `).join('');

    const shiftsHtml = (state.characterWeb?.recentShifts || []).length
        ? `<ul class="al-shifts-list">${state.characterWeb.recentShifts.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
        : `<div class="al-muted">Пока не зафиксировано недавних сдвигов.</div>`;

    return `
        <div class="al-section">
            <div class="al-section-head">
                <span>📍 Текущая сцена (Scene State)</span>
                <button type="button" class="al-small-btn" data-action="save-scene-fields">💾 Сохранить</button>
            </div>
            <div class="al-form-stack">
                <label>Дата / Время в мире
                    <input type="text" id="al_scene_dt" class="text_pole" value="${escapeHtml(sc.dateTime || '')}" placeholder="Например: Поздний вечер, 14 ноября" />
                </label>
                <label>Локация
                    <input type="text" id="al_scene_loc" class="text_pole" value="${escapeHtml(sc.location || '')}" placeholder="Например: Кабинет на втором этаже" />
                </label>
                <label>Атмосфера
                    <input type="text" id="al_scene_atm" class="text_pole" value="${escapeHtml(sc.atmosphere || '')}" placeholder="Натянутая тишина, запах сырости и воска" />
                </label>
            </div>

            <div class="al-subsection-title" style="margin-top:10px;">
                Персонажи в сцене <button type="button" class="al-link-btn" data-action="add-present">+ добавить</button>
            </div>
            ${presHtml}
        </div>

        <div class="al-section">
            <div class="al-section-head">
                <span>🕸️ Паутина отношений (Character Web)</span>
                <button type="button" class="al-small-btn" data-action="add-edge">+ Связь</button>
            </div>
            ${webHtml}
            <div class="al-subsection-title" style="margin-top:8px;">Недавние сдвиги</div>
            ${shiftsHtml}
        </div>
    `;
}

/* ============================================================================
 * TAB 4: CO-AUTHOR WORKSHOP (Мастерская и управление)
 * ============================================================================ */
function renderWorkshopTab(state, settings) {
    const proposalsHtml = brainstormProposals.length === 0
        ? ''
        : `<div class="al-proposals-list">
            ${brainstormProposals.map((p, idx) => `
                <div class="al-mini-card al-proposal-card">
                    <div class="al-mini-card-top">
                        <b>💡 ${escapeHtml(p.title)}</b>
                        <button type="button" class="al-small-btn al-primary-btn" data-action="accept-proposal" data-idx="${idx}">+ Взять в историю</button>
                    </div>
                    ${p.pitch ? `<div class="al-muted" style="margin-bottom:4px;">${escapeHtml(p.pitch)}</div>` : ''}
                    <div><b>Развязка:</b> ${escapeHtml(p.secretPayoff)}</div>
                    <div class="al-muted"><b>Первый намёк:</b> ${escapeHtml(p.currentBreadcrumb?.clue || '')}</div>
                </div>
            `).join('')}
        </div>`;

    return `
        <div class="al-section">
            <div class="al-section-head"><span>✨ Заложить Чеховское ружьё (через ИИ-драматурга)</span></div>
            <p class="al-hint-line">Напиши идею в свободной форме — Мастерская сама отделит финальный спойлер от безопасных первых симптомов и пропишет окна уместности.</p>
            <textarea id="al_ws_idea" class="text_pole al-textarea" rows="3" placeholder="Например: Хочу, чтобы выяснилось, что куратор экспедиции уже терял здесь отряд пять лет назад, но пока он просто слишком хорошо ориентируется в коридорах..."></textarea>
            <div class="al-ws-controls">
                <label class="checkbox_label">
                    <input type="checkbox" id="al_ws_surprise" />
                    <span>🛡️ «Удиви меня» (додумать твист и сразу скрыть под Туман войны)</span>
                </label>
                <div class="al-inline-field">
                    <span>Сцен подводки до созревания:</span>
                    <input type="number" id="al_ws_seeds" class="text_pole" style="width:64px;" min="1" max="8" value="${Number(settings.defaultRequiredSeeds) || 2}" />
                </div>
                <button type="button" class="menu_button al-primary-btn" data-action="ws-decompose">✨ Разложить и добавить нить</button>
            </div>
        </div>

        <div class="al-section">
            <div class="al-section-head"><span>🎲 Генератор интриги и Брейншторм</span></div>
            <div class="al-btn-row">
                <button type="button" class="menu_button" data-action="ws-brainstorm">💡 Предложить 3 идеи на выбор</button>
                <button type="button" class="menu_button al-mystery-btn" data-action="ws-blind-twist" title="Шоураннер придумает 1 логичное ружьё из истории и спрячет его от тебя под Туманом войны!">
                    🎭 Тайное ружьё вслепую (без спойлеров)
                </button>
            </div>
            ${proposalsHtml}
        </div>

        <div class="al-section">
            <div class="al-section-head"><span>🧰 Инструменты чата и миграция</span></div>
            <div class="al-btn-grid">
                <button type="button" class="menu_button" data-action="import-legacy" title="Спарсить последние блоки SCENE STATE, CHARACTER WEB, CHRONICLE и KNOWLEDGE STATE прямо из сообщений чата">
                    📥 Импорт старых трекеров из чата
                </button>
                <button type="button" class="menu_button" data-action="export-state">📤 Экспорт JSON состояния</button>
                <button type="button" class="menu_button" data-action="import-state">📂 Импорт JSON состояния</button>
                <button type="button" class="menu_button al-danger-btn" data-action="reset-state">🧹 Очистить состояние чата</button>
            </div>
        </div>
    `;
}

/* ============================================================================
 * TAB 5: MULTI-CONNECTION HUB (Connection Profiles & Saved Endpoints)
 * ============================================================================ */
function renderConnectionsTab(settings) {
    const profInfo = getAvailableConnectionProfiles();
    const saved = settings.savedConnections || [];

    const rolesMeta = [
        {
            key: 'pulse',
            title: '1. Архивариус (Pulse)',
            desc: 'Быстрое фоновое обновление сцены, фаервола знаний и проверка подводок после ответа.',
        },
        {
            key: 'director',
            title: '2. Шоураннер (Director)',
            desc: 'Глубокое планирование арок, мира за кадром и брифа (вызывается на смене сцен / застое).',
        },
        {
            key: 'workshop',
            title: '3. Мастерская (Workshop)',
            desc: 'Декомпозиция твоих идей и брейншторм по кнопке.',
        },
    ];

    const workersHtml = rolesMeta.map((rm) => {
        const cfg = settings.workers?.[rm.key] || {};
        const mode = cfg.connectionMode || 'active';

        const profileOpts = [
            `<option value="">— Выбери Connection Profile ST —</option>`,
            ...profInfo.profiles.map(
                (p) => `<option value="${escapeHtml(p.id)}" ${cfg.profileId === p.id ? 'selected' : ''}>${escapeHtml(p.name)} (${escapeHtml(p.api || '')}${p.model ? ` · ${escapeHtml(p.model)}` : ''})</option>`,
            ),
        ].join('');

        const savedOpts = [
            `<option value="">— Выбери сохранённое подключение —</option>`,
            ...saved.map(
                (c) => `<option value="${escapeHtml(c.id)}" ${cfg.savedConnectionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.source)} · ${escapeHtml(c.model || 'no-model')})</option>`,
            ),
        ].join('');

        return `
            <div class="al-worker-card">
                <div class="al-worker-title"><b>${rm.title}</b></div>
                <div class="al-muted" style="margin-bottom:6px;">${rm.desc}</div>

                <div class="al-field-grid">
                    <div class="al-field">
                        <label>Источник API</label>
                        <select class="text_pole" data-worker-field="connectionMode" data-role="${rm.key}">
                            <option value="active" ${mode === 'active' ? 'selected' : ''}>Текущее подключение чата</option>
                            <option value="profile" ${mode === 'profile' ? 'selected' : ''}>Connection Profile (SillyTavern)</option>
                            <option value="saved" ${mode === 'saved' ? 'selected' : ''}>Сохранённое в Actave's Fiction Advise</option>
                        </select>
                    </div>

                    ${mode === 'profile' ? `
                        <div class="al-field">
                            <label>Профиль Connection Manager</label>
                            ${profInfo.available
                                ? `<select class="text_pole" data-worker-field="profileId" data-role="${rm.key}">${profileOpts}</select>`
                                : `<div class="al-warn-note">${escapeHtml(profInfo.reason)}</div>`}
                        </div>
                    ` : ''}

                    ${mode === 'saved' ? `
                        <div class="al-field">
                            <label>Сохранённое подключение</label>
                            <select class="text_pole" data-worker-field="savedConnectionId" data-role="${rm.key}">${savedOpts}</select>
                        </div>
                    ` : ''}

                    <div class="al-field-row">
                        <div class="al-field">
                            <label>Max Tokens</label>
                            <input type="number" class="text_pole" min="256" max="16000" value="${Number(cfg.maxTokens) || 1600}" data-worker-field="maxTokens" data-role="${rm.key}" />
                        </div>
                        <div class="al-field">
                            <label>Temperature</label>
                            <input type="number" class="text_pole" step="0.05" min="0" max="2" value="${cfg.temperature ?? 0.4}" data-worker-field="temperature" data-role="${rm.key}" />
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    // Saved Connection form (new or editing)
    const editConn = editingConnectionId ? saved.find((c) => c.id === editingConnectionId) : null;
    const selectedSource = editConn?.source || 'custom';
    const needsUrl = SUPPORTED_SAVED_SOURCES.find((x) => x.value === selectedSource)?.needsUrl ?? true;

    const sourceOptions = SUPPORTED_SAVED_SOURCES.map(
        (s) => `<option value="${s.value}" ${selectedSource === s.value ? 'selected' : ''}>${escapeHtml(s.label)}</option>`,
    ).join('');

    const savedListHtml = saved.length === 0
        ? `<div class="al-muted">Ещё нет отдельных подключений, сохранённых внутри расширения.</div>`
        : saved.map((c) => `
            <div class="al-mini-card">
                <div class="al-mini-card-top">
                    <div>
                        <b>${escapeHtml(c.name)}</b>
                        <span class="al-tag">${escapeHtml(c.source)}</span>
                    </div>
                    <div class="al-inline-btns">
                        <button type="button" class="al-small-btn" data-action="test-saved-conn" data-id="${escapeHtml(c.id)}">⚡ Тест</button>
                        <button type="button" class="al-icon-btn" data-action="edit-saved-conn" data-id="${escapeHtml(c.id)}">✏️</button>
                        <button type="button" class="al-icon-btn" data-action="delete-saved-conn" data-id="${escapeHtml(c.id)}">🗑️</button>
                    </div>
                </div>
                <div class="al-muted">
                    Модель: <code>${escapeHtml(c.model || 'не указана')}</code>
                    ${c.apiUrl ? ` • URL: <code>${escapeHtml(c.apiUrl)}</code>` : ''}
                    ${c.maskedKey ? ` • Ключ в ST Secrets: <code>${escapeHtml(c.maskedKey)}</code>` : ' • Без отд. ключа (активный слот ST)'}
                </div>
            </div>
        `).join('');

    return `
        <div class="al-section">
            <div class="al-section-head"><span>🧭 Маршрутизация запросов по ролям</span></div>
            <p class="al-hint-line">Можно повесить быстрый дешёвый профиль на Архивариуса, а умную рассуждающую модель — на Шоураннера, не переключая основную модель чата.</p>
            ${workersHtml}
        </div>

        <div class="al-section">
            <div class="al-section-head">
                <span>🔐 Сохранённые подключения в расширении</span>
                ${editConn ? `<button type="button" class="al-small-btn" data-action="cancel-edit-conn">Отмена ред.</button>` : ''}
            </div>
            <p class="al-hint-line">API-ключи сохраняются напрямую в серверный <code>secrets.json</code> SillyTavern (<code>/api/secrets/write</code>) и никогда не лежат в открытом виде в настройках браузера.</p>

            ${savedListHtml}

            <div class="al-conn-editor">
                <div class="al-subsection-title">${editConn ? `✏️ Редактирование: ${escapeHtml(editConn.name)}` : '➕ Новое подключение'}</div>
                <div class="al-form-stack">
                    <label>Название
                        <input type="text" id="al_conn_name" class="text_pole" value="${escapeHtml(editConn?.name || '')}" placeholder="Например: Gemini Flash (Pulse) или DeepSeek Director" />
                    </label>
                    <label>Провайдер (Chat Completion)
                        <select id="al_conn_source" class="text_pole">${sourceOptions}</select>
                    </label>
                    <label id="al_conn_url_wrap" style="${needsUrl ? '' : 'display:none;'}">Base URL (без /chat/completions)
                        <input type="text" id="al_conn_url" class="text_pole" value="${escapeHtml(editConn?.apiUrl || '')}" placeholder="https://openrouter.ai/api/v1 или http://127.0.0.1:11434/v1" />
                    </label>
                    <label>API Ключ ${editConn?.maskedKey ? `(сохранён ${escapeHtml(editConn.maskedKey)} — оставь пустым, чтобы не менять)` : '(оставь пустым для локалки или общего ключа ST)'}
                        <input type="password" id="al_conn_key" class="text_pole" value="" autocomplete="off" placeholder="sk-..." />
                    </label>
                    <label>Model ID
                        <div class="al-input-with-btn">
                            <input type="text" id="al_conn_model" list="al_conn_models_datalist" class="text_pole" value="${escapeHtml(editConn?.model || '')}" placeholder="google/gemini-2.5-flash / deepseek-chat / claude-sonnet-4-5..." />
                            <button type="button" class="menu_button" data-action="fetch-conn-models" title="Запросить список доступных моделей с эндпоинта">🔍 Модели</button>
                        </div>
                        <datalist id="al_conn_models_datalist"></datalist>
                    </label>
                    <label>Prompt Post-Processing (опционально для Custom)
                        <select id="al_conn_pp" class="text_pole">
                            <option value="" ${!editConn?.postProcessing ? 'selected' : ''}>По умолчанию (None)</option>
                            <option value="merge" ${editConn?.postProcessing === 'merge' ? 'selected' : ''}>Merge consecutive roles</option>
                            <option value="semi" ${editConn?.postProcessing === 'semi' ? 'selected' : ''}>Semi-strict alternation</option>
                            <option value="strict" ${editConn?.postProcessing === 'strict' ? 'selected' : ''}>Strict alternation</option>
                        </select>
                    </label>
                    <button type="button" class="menu_button al-primary-btn" data-action="save-conn">
                        💾 ${editConn ? 'Обновить подключение' : 'Сохранить подключение'}
                    </button>
                </div>
            </div>
        </div>
    `;
}

/* ============================================================================
 * POPUP DIALOG HELPERS (Uses SillyTavern's native callGenericPopup when available)
 * ============================================================================ */
async function openHtmlFormPopup(titleHtml, bodyHtml) {
    const context = SillyTavern.getContext();
    const wrapper = document.createElement('div');
    wrapper.className = 'al-popup-form';
    wrapper.innerHTML = `<h3 style="margin-top:0;">${titleHtml}</h3>${bodyHtml}`;

    if (typeof context.callGenericPopup === 'function' && context.POPUP_TYPE) {
        const res = await context.callGenericPopup(wrapper, context.POPUP_TYPE.CONFIRM, '', {
            okButton: 'Сохранить',
            cancelButton: 'Отмена',
            wide: true,
        });
        return res ? wrapper : null;
    }

    // Fallback minimal modal if callGenericPopup signature differs
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'al-modal-overlay';
        overlay.innerHTML = `
            <div class="al-modal-box">
                <div class="al-modal-content"></div>
                <div class="al-modal-footer">
                    <button type="button" class="menu_button" data-modal="cancel">Отмена</button>
                    <button type="button" class="menu_button al-primary-btn" data-modal="ok">Сохранить</button>
                </div>
            </div>
        `;
        overlay.querySelector('.al-modal-content').appendChild(wrapper);
        overlay.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-modal]');
            if (!btn) return;
            const ok = btn.dataset.modal === 'ok';
            overlay.remove();
            resolve(ok ? wrapper : null);
        });
        document.body.appendChild(overlay);
    });
}

/* ============================================================================
 * EVENT DELEGATION FOR DRAWER ACTIONS
 * ============================================================================ */
async function handleDrawerChange(e) {
    const target = e.target;
    if (!target) return;

    // Story Type change
    if (target.id === 'al_story_type_select') {
        const state = getStoryState();
        state.chronicle.storyType = target.value;
        await saveStoryState(state);
        refreshPromptInjection();
        return;
    }

    // Connection source toggle URL visibility
    if (target.id === 'al_conn_source') {
        const info = SUPPORTED_SAVED_SOURCES.find((s) => s.value === target.value);
        const wrap = document.getElementById('al_conn_url_wrap');
        if (wrap) wrap.style.display = info?.needsUrl ? '' : 'none';
        return;
    }

    // Worker configuration bindings
    const workerField = target.dataset?.workerField;
    const role = target.dataset?.role;
    if (workerField && role) {
        const settings = getSettings();
        const cfg = settings.workers[role];
        if (!cfg) return;

        if (workerField === 'maxTokens' || workerField === 'temperature') {
            cfg[workerField] = Number(target.value);
        } else {
            cfg[workerField] = target.value;
        }
        saveSettings();
        if (workerField === 'connectionMode') {
            renderDrawer();
        }
    }
}

async function handleDrawerClick(e) {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
        activeTab = tabBtn.dataset.tab;
        renderDrawer();
        return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;
    const idx = actionEl.dataset.idx !== undefined ? Number(actionEl.dataset.idx) : -1;
    const settings = getSettings();
    const state = getStoryState();

    switch (action) {
        case 'close-drawer':
            toggleDrawer(false);
            break;

        case 'toggle-shield':
            settings.spoilerShield = !settings.spoilerShield;
            saveSettings();
            syncSettingsInputs();
            renderDrawer();
            break;

        case 'cycle-pacing': {
            const order = [null, 'drift', 'arc', 'aftermath'];
            const cur = state.scene.pacingOverride ?? null;
            const nextVal = order[(order.indexOf(cur) + 1) % order.length];
            state.scene.pacingOverride = nextVal;
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'run-pulse':
            await runPulseCycle({ manual: true });
            renderDrawer();
            break;

        case 'run-director':
            await runDirectorOnly('Ручной запуск Шоураннера из панели');
            renderDrawer();
            break;

        case 'set-breathe':
            state.activeBrief = {
                mode: 'breathe',
                targetThreadId: null,
                writerInstruction: 'Give the current scene quiet breathing room; follow natural character reactions without introducing external plot hooks.',
                opportunityWindow: '',
                generatedAtScene: state.scene.sceneNumber,
            };
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;

        case 'preview-injection': {
            const block = getFormattedWriterBlock() || '(Пусто — состояние истории ещё не заполнено или расширение выключено)';
            await openHtmlFormPopup(
                '👁️ Текущая инъекция для Актавы (без спойлеров развязки)',
                `<pre class="al-code-preview">${escapeHtml(block)}</pre>`,
            );
            break;
        }

        case 'edit-brief': {
            const b = state.activeBrief || { mode: 'breathe', writerInstruction: '', opportunityWindow: '' };
            const form = await openHtmlFormPopup('🎴 Редактировать режиссёрский бриф на сцену', `
                <label>Режим
                    <select id="al_pop_bmode" class="text_pole">
                        <option value="breathe" ${b.mode === 'breathe' ? 'selected' : ''}>🌊 Передышка (Breathe / Drift)</option>
                        <option value="seed" ${b.mode === 'seed' ? 'selected' : ''}>🌱 Тонкий посев (Seed — без развязки)</option>
                        <option value="pressure" ${b.mode === 'pressure' ? 'selected' : ''}>🌩️ Нагнетание (Pressure)</option>
                        <option value="nudge" ${b.mode === 'nudge' ? 'selected' : ''}>🕯️ Мягкий импульс (Nudge)</option>
                        <option value="payoff" ${b.mode === 'payoff' ? 'selected' : ''}>🔥 Развязка созревшей нити (Payoff)</option>
                    </select>
                </label>
                <label>Инструкция для Актавы (помни: не пиши сюда спойлер на ранних стадиях!)
                    <textarea id="al_pop_binst" class="text_pole al-textarea" rows="3">${escapeHtml(b.writerInstruction || '')}</textarea>
                </label>
                <label>Окно уместности
                    <input type="text" id="al_pop_bwin" class="text_pole" value="${escapeHtml(b.opportunityWindow || '')}" />
                </label>
            `);
            if (form) {
                state.activeBrief.mode = form.querySelector('#al_pop_bmode').value;
                state.activeBrief.writerInstruction = form.querySelector('#al_pop_binst').value.trim();
                state.activeBrief.opportunityWindow = form.querySelector('#al_pop_bwin').value.trim();
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'reveal-one-thread': {
            const thr = state.chronicle.threads.find((t) => t.id === id);
            if (thr) {
                thr.spoilerHidden = false;
                await saveStoryState(state);
                renderDrawer();
            }
            break;
        }

        case 'toggle-thread-spoiler': {
            const thr = state.chronicle.threads.find((t) => t.id === id);
            if (thr) {
                thr.spoilerHidden = !thr.spoilerHidden;
                await saveStoryState(state);
                renderDrawer();
            }
            break;
        }

        case 'toggle-thread-pause': {
            const thr = state.chronicle.threads.find((t) => t.id === id);
            if (thr) {
                thr.status = thr.status === 'paused' ? 'active' : 'paused';
                if (thr.status === 'paused' && state.activeBrief?.targetThreadId === thr.id) {
                    state.activeBrief = { mode: 'breathe', targetThreadId: null, writerInstruction: '', opportunityWindow: '', generatedAtScene: state.scene.sceneNumber };
                }
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'queue-thread-seed': {
            const thr = state.chronicle.threads.find((t) => t.id === id);
            if (thr) {
                if (thr.phase === 'dormant') thr.phase = 'seed';
                state.activeBrief = {
                    mode: thr.phase === 'pressure' ? 'pressure' : (thr.phase === 'ready' ? 'payoff' : 'seed'),
                    targetThreadId: thr.id,
                    writerInstruction: thr.phase === 'ready' ? thr.secretPayoff : (thr.currentBreadcrumb?.clue || ''),
                    opportunityWindow: thr.phase === 'ready' ? thr.payoffWindow : (thr.currentBreadcrumb?.opportunityWindow || ''),
                    generatedAtScene: state.scene.sceneNumber,
                };
                // Allow planting in current scene if explicitly queued by user
                if (thr.lastPlantedScene === state.scene.sceneNumber) {
                    thr.lastPlantedScene = Math.max(0, state.scene.sceneNumber - 1);
                }
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
                notify('success', `Нить «${thr.title}» поставлена в активный бриф сцены.`);
            }
            break;
        }

        case 'ignite-thread': {
            const thr = state.chronicle.threads.find((t) => t.id === id);
            if (thr) {
                const req = Math.max(1, Number(thr.requiredSeeds) || 2);
                while ((thr.plantedBreadcrumbs?.length || 0) < req) {
                    thr.plantedBreadcrumbs.push({
                        sceneNumber: state.scene.sceneNumber,
                        detail: 'Разблокировано соавтором вручную',
                        mesId: state.lastProcessedMesId,
                    });
                }
                thr.phase = 'ready';
                thr.status = 'active';
                state.activeBrief = {
                    mode: 'payoff',
                    targetThreadId: thr.id,
                    writerInstruction: thr.secretPayoff,
                    opportunityWindow: thr.payoffWindow || 'В подходящий драматический момент текущей сцены',
                    generatedAtScene: state.scene.sceneNumber,
                };
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
                notify('info', `Ружьё «${thr.title}» снято с предохранителя и передано Актаве на выстрел!`);
            }
            break;
        }

        case 'new-manual-thread':
        case 'edit-thread': {
            const existing = action === 'edit-thread' ? state.chronicle.threads.find((t) => t.id === id) : null;
            const form = await openHtmlFormPopup(
                existing ? '✏️ Редактировать сюжетную нить' : '🏹 Новая сюжетная нить / Чеховское ружьё',
                `
                <label>Название (для режима Соавтора)
                    <input type="text" id="al_t_title" class="text_pole" value="${escapeHtml(existing?.title || '')}" placeholder="Тайна пропавшего письма" />
                </label>
                <label>Загадочная подпись (для Тумана войны без спойлеров)
                    <input type="text" id="al_t_hint" class="text_pole" value="${escapeHtml(existing?.publicHint || '')}" placeholder="Странная печать в архиве" />
                </label>
                <label>Фаза зрелости
                    <select id="al_t_phase" class="text_pole">
                        <option value="dormant" ${existing?.phase === 'dormant' ? 'selected' : ''}>💤 Спящая (не подаётся в промпт)</option>
                        <option value="seed" ${!existing || existing?.phase === 'seed' ? 'selected' : ''}>🌱 Посев (только безопасный симптом)</option>
                        <option value="pressure" ${existing?.phase === 'pressure' ? 'selected' : ''}>🌩️ Нагнетание</option>
                        <option value="ready" ${existing?.phase === 'ready' ? 'selected' : ''}>🔥 Созрела к выстрелу</option>
                        <option value="resolved" ${existing?.phase === 'resolved' ? 'selected' : ''}>✅ Завершена</option>
                    </select>
                </label>
                <label>Сцен с подводкой до созревания (Required Seeds)
                    <input type="number" id="al_t_req" class="text_pole" min="1" max="10" value="${existing?.requiredSeeds ?? settings.defaultRequiredSeeds ?? 2}" />
                </label>
                <label>🎯 Полный замысел / Выстрел ружья (СКРЫТ от Актавы до фазы «Созрела»!)
                    <textarea id="al_t_payoff" class="text_pole al-textarea" rows="3" placeholder="Что на самом деле происходит и чем это выстрелит в кульминации">${escapeHtml(existing?.secretPayoff || '')}</textarea>
                </label>
                <label>🌱 Текущий симптом / Хлебная крошка (видит Актава на стадии Посева — БЕЗ СПОЙЛЕРА!)
                    <textarea id="al_t_clue" class="text_pole al-textarea" rows="2" placeholder="Мелкая бытовая деталь, оговорка или странность">${escapeHtml(existing?.currentBreadcrumb?.clue || '')}</textarea>
                </label>
                <label>⏱️ Окно уместности для симптома
                    <input type="text" id="al_t_cwin" class="text_pole" value="${escapeHtml(existing?.currentBreadcrumb?.opportunityWindow || 'Когда в сцене спокойная пауза')}" />
                </label>
                <label>🔥 Окно уместности для финального выстрела
                    <input type="text" id="al_t_pwin" class="text_pole" value="${escapeHtml(existing?.payoffWindow || 'Когда накопятся улики и совпадут декорации')}" />
                </label>
                `,
            );
            if (form) {
                const title = form.querySelector('#al_t_title').value.trim() || 'Сюжетная нить';
                const record = {
                    id: existing?.id || uid('thr'),
                    title,
                    publicHint: form.querySelector('#al_t_hint').value.trim() || title,
                    origin: existing?.origin || 'user',
                    spoilerHidden: existing?.spoilerHidden ?? false,
                    status: form.querySelector('#al_t_phase').value === 'resolved' ? 'resolved' : (existing?.status || 'active'),
                    phase: form.querySelector('#al_t_phase').value,
                    secretPayoff: form.querySelector('#al_t_payoff').value.trim(),
                    requiredSeeds: Math.max(1, Number(form.querySelector('#al_t_req').value) || 2),
                    plantedBreadcrumbs: existing?.plantedBreadcrumbs || [],
                    lastPlantedScene: existing?.lastPlantedScene || 0,
                    currentBreadcrumb: {
                        clue: form.querySelector('#al_t_clue').value.trim(),
                        opportunityWindow: form.querySelector('#al_t_cwin').value.trim(),
                    },
                    payoffWindow: form.querySelector('#al_t_pwin').value.trim(),
                    lastShift: 'Отредактировано соавтором',
                };
                if (existing) {
                    Object.assign(existing, record);
                } else {
                    state.chronicle.threads.push(record);
                }
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-thread': {
            state.chronicle.threads = state.chronicle.threads.filter((t) => t.id !== id);
            if (state.activeBrief?.targetThreadId === id) {
                state.activeBrief = { mode: 'breathe', targetThreadId: null, writerInstruction: '', opportunityWindow: '', generatedAtScene: state.scene.sceneNumber };
            }
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;
        }

        case 'add-offscreen': {
            if ((state.chronicle.offScreen?.length || 0) >= 2) {
                notify('warning', 'В Хронике действует лимит макс. 2 активных события за кадром, чтобы мир оставался сфокусированным.');
                break;
            }
            const form = await openHtmlFormPopup('🌍 Добавить движение за кадром (Off-screen)', `
                <label>Кто (Фракция или отсутствующий NPC)<input type="text" id="al_off_who" class="text_pole" /></label>
                <label>Что делает сейчас за кадром<textarea id="al_off_doing" class="text_pole al-textarea" rows="2"></textarea></label>
                <label>Как это связано с историей / игроком<input type="text" id="al_off_conn" class="text_pole" /></label>
            `);
            if (form && form.querySelector('#al_off_who').value.trim()) {
                state.chronicle.offScreen.push({
                    id: uid('off'),
                    who: form.querySelector('#al_off_who').value.trim(),
                    doing: form.querySelector('#al_off_doing').value.trim(),
                    connectionToUser: form.querySelector('#al_off_conn').value.trim(),
                    heat: 1,
                });
                await saveStoryState(state);
                renderDrawer();
            }
            break;
        }

        case 'delete-offscreen':
            if (idx >= 0) {
                state.chronicle.offScreen.splice(idx, 1);
                await saveStoryState(state);
                renderDrawer();
            }
            break;

        case 'add-intel': {
            const form = await openHtmlFormPopup('🔎 Добавить зацепку / факт (Key Intel)', `
                <label>Факт / Улика<input type="text" id="al_i_item" class="text_pole" /></label>
                <label>Откуда известно<input type="text" id="al_i_orig" class="text_pole" /></label>
                <label>Что это значит для сюжета<input type="text" id="al_i_mean" class="text_pole" /></label>
            `);
            if (form && form.querySelector('#al_i_item').value.trim()) {
                state.chronicle.keyIntel.push({
                    id: uid('intel'),
                    item: form.querySelector('#al_i_item').value.trim(),
                    origin: form.querySelector('#al_i_orig').value.trim(),
                    meaning: form.querySelector('#al_i_mean').value.trim(),
                });
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-intel':
            state.chronicle.keyIntel = state.chronicle.keyIntel.filter((x) => x.id !== id);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;

        case 'add-unresolved': {
            const form = await openHtmlFormPopup('❓ Добавить открытый вопрос', `
                <label>Вопрос / Неясность<input type="text" id="al_u_q" class="text_pole" /></label>
                <label>Почему это важно<input type="text" id="al_u_w" class="text_pole" /></label>
            `);
            if (form && form.querySelector('#al_u_q').value.trim()) {
                state.chronicle.unresolved.push({
                    id: uid('unres'),
                    question: form.querySelector('#al_u_q').value.trim(),
                    whyItMatters: form.querySelector('#al_u_w').value.trim(),
                });
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-unresolved':
            state.chronicle.unresolved = state.chronicle.unresolved.filter((x) => x.id !== id);
            await saveStoryState(state);
            refreshPromptInjection();
            renderDrawer();
            break;

        /* ---- KNOWLEDGE STATE ACTIONS ---- */
        case 'add-knowledge':
        case 'edit-knowledge': {
            const cur = action === 'edit-knowledge' ? state.knowledgeState.characters[idx] : null;
            const form = await openHtmlFormPopup(cur ? `🧠 Знания: ${escapeHtml(cur.name)}` : '🧠 Добавить NPC в фаервол знаний', `
                <label>Имя персонажа
                    <input type="text" id="al_k_name" class="text_pole" value="${escapeHtml(cur?.name || '')}" />
                </label>
                <label>✅ Знает (по одному факту на строку)
                    <textarea id="al_k_knows" class="text_pole al-textarea" rows="3">${escapeHtml((cur?.knows || []).join('\n'))}</textarea>
                </label>
                <label>❓ Не знает — слепая зона (не может интуичить!)
                    <textarea id="al_k_blind" class="text_pole al-textarea" rows="3">${escapeHtml((cur?.doesNotKnow || []).join('\n'))}</textarea>
                </label>
                <label>⚠️ Заблуждается / Верит в ложь (по одному на строку)
                    <textarea id="al_k_false" class="text_pole al-textarea" rows="2">${escapeHtml((cur?.believesIncorrectly || []).join('\n'))}</textarea>
                </label>
                <label>🗝️ Скрытый мотив (Secret Agenda)
                    <input type="text" id="al_k_secret" class="text_pole" value="${escapeHtml(cur?.secretAgenda || '')}" />
                </label>
            `);
            if (form && form.querySelector('#al_k_name').value.trim()) {
                const splitLines = (sel) => form.querySelector(sel).value.split('\n').map((s) => s.trim()).filter(Boolean);
                const entry = {
                    name: form.querySelector('#al_k_name').value.trim(),
                    knows: splitLines('#al_k_knows'),
                    doesNotKnow: splitLines('#al_k_blind'),
                    believesIncorrectly: splitLines('#al_k_false'),
                    secretAgenda: form.querySelector('#al_k_secret').value.trim(),
                };
                if (cur) {
                    state.knowledgeState.characters[idx] = entry;
                } else {
                    state.knowledgeState.characters.push(entry);
                }
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-knowledge':
            if (idx >= 0) {
                state.knowledgeState.characters.splice(idx, 1);
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;

        /* ---- SCENE & WEB ACTIONS ---- */
        case 'save-scene-fields': {
            state.scene.dateTime = document.getElementById('al_scene_dt')?.value.trim() || '';
            state.scene.location = document.getElementById('al_scene_loc')?.value.trim() || '';
            state.scene.atmosphere = document.getElementById('al_scene_atm')?.value.trim() || '';
            await saveStoryState(state);
            refreshPromptInjection();
            notify('success', 'Параметры сцены сохранены');
            break;
        }

        case 'add-present': {
            const form = await openHtmlFormPopup('👤 Добавить персонажа в сцену', `
                <label>Имя<input type="text" id="al_p_name" class="text_pole" /></label>
                <label>Статус / Действие<input type="text" id="al_p_stat" class="text_pole" /></label>
                <label>Состояние<input type="text" id="al_p_cond" class="text_pole" /></label>
                <label>Заметки<input type="text" id="al_p_note" class="text_pole" /></label>
            `);
            if (form && form.querySelector('#al_p_name').value.trim()) {
                state.scene.presentCharacters.push({
                    name: form.querySelector('#al_p_name').value.trim(),
                    status: form.querySelector('#al_p_stat').value.trim(),
                    condition: form.querySelector('#al_p_cond').value.trim(),
                    notes: form.querySelector('#al_p_note').value.trim(),
                });
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-present':
            if (idx >= 0) {
                state.scene.presentCharacters.splice(idx, 1);
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;

        case 'add-edge':
        case 'edit-edge': {
            const cur = action === 'edit-edge' ? state.characterWeb.edges[idx] : null;
            const form = await openHtmlFormPopup(cur ? '🕸️ Изменить связь' : '🕸️ Новая связь в Character Web', `
                <label>От кого (Имя)<input type="text" id="al_e_from" class="text_pole" value="${escapeHtml(cur?.from || '')}" /></label>
                <label>К кому (Имя)<input type="text" id="al_e_to" class="text_pole" value="${escapeHtml(cur?.to || '')}" /></label>
                <label>Кем приходятся (Relationship)<input type="text" id="al_e_rel" class="text_pole" value="${escapeHtml(cur?.relationship || '')}" /></label>
                <label>Отношение (Attitude)<input type="text" id="al_e_att" class="text_pole" value="${escapeHtml(cur?.attitude || '')}" /></label>
                <label>Напряжение / Доверие<input type="text" id="al_e_tt" class="text_pole" value="${escapeHtml(cur?.tensionTrust || '')}" /></label>
            `);
            if (form && form.querySelector('#al_e_from').value.trim() && form.querySelector('#al_e_to').value.trim()) {
                const edge = {
                    id: cur?.id || uid('edge'),
                    from: form.querySelector('#al_e_from').value.trim(),
                    to: form.querySelector('#al_e_to').value.trim(),
                    relationship: form.querySelector('#al_e_rel').value.trim(),
                    attitude: form.querySelector('#al_e_att').value.trim(),
                    tensionTrust: form.querySelector('#al_e_tt').value.trim(),
                };
                if (cur) state.characterWeb.edges[idx] = edge;
                else state.characterWeb.edges.push(edge);
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;
        }

        case 'delete-edge':
            if (idx >= 0) {
                state.characterWeb.edges.splice(idx, 1);
                await saveStoryState(state);
                refreshPromptInjection();
                renderDrawer();
            }
            break;

        /* ---- WORKSHOP ACTIONS ---- */
        case 'ws-decompose': {
            const rawIdea = document.getElementById('al_ws_idea')?.value || '';
            const surpriseMe = Boolean(document.getElementById('al_ws_surprise')?.checked);
            const requiredSeeds = Number(document.getElementById('al_ws_seeds')?.value) || 2;
            try {
                const created = await workshopCreateThreadFromIdea({ rawIdea, surpriseMe, requiredSeeds });
                if (surpriseMe) {
                    settings.spoilerShield = true;
                    saveSettings();
                    syncSettingsInputs();
                    notify('success', `Скрытая нить «${created.publicHint}» заложена под Туман войны!`);
                } else {
                    notify('success', `Нить «${created.title}» разложена по фазам и добавлена!`);
                }
                activeTab = 'threads';
                renderDrawer();
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'ws-brainstorm': {
            try {
                const res = await workshopBrainstorm({ blindTwist: false });
                brainstormProposals = res.proposals || [];
                renderDrawer();
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'ws-blind-twist': {
            try {
                const res = await workshopBrainstorm({ blindTwist: true });
                syncSettingsInputs();
                if (res.blindThread) {
                    notify('success', `Тайное ружьё «${res.blindThread.publicHint}» спрятано под Туманом войны! Шоураннер начнёт готовить к нему подводки.`);
                    activeTab = 'threads';
                }
                renderDrawer();
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'accept-proposal': {
            const prop = brainstormProposals[idx];
            if (prop) {
                state.chronicle.threads.push({
                    id: uid('thr'),
                    title: String(prop.title || 'Сюжетная нить').trim(),
                    publicHint: String(prop.publicHint || prop.title || 'Сюжетная нить').trim(),
                    origin: 'user',
                    spoilerHidden: false,
                    status: 'active',
                    phase: 'seed',
                    secretPayoff: String(prop.secretPayoff || '').trim(),
                    requiredSeeds: Math.max(1, Number(prop.requiredSeeds) || settings.defaultRequiredSeeds || 2),
                    plantedBreadcrumbs: [],
                    lastPlantedScene: 0,
                    currentBreadcrumb: {
                        clue: String(prop.currentBreadcrumb?.clue || '').trim(),
                        opportunityWindow: String(prop.currentBreadcrumb?.opportunityWindow || 'В естественной паузе').trim(),
                    },
                    payoffWindow: String(prop.payoffWindow || 'Когда созреет момент').trim(),
                    lastShift: 'Выбрано из брейншторма Мастерской',
                });
                brainstormProposals.splice(idx, 1);
                await saveStoryState(state);
                refreshPromptInjection();
                notify('success', `Нить «${prop.title}» добавлена!`);
                renderDrawer();
            }
            break;
        }

        case 'import-legacy': {
            const context = SillyTavern.getContext();
            const imported = importLegacyTrackersFromChat(context.chat || []);
            if (!imported) {
                notify('warning', 'В сообщениях текущего чата не найдено старых блоков SCENE STATE / CHRONICLE / KNOWLEDGE STATE.');
                break;
            }
            await saveStoryState(imported, { recordSnapshot: true, mesId: (context.chat?.length || 1) - 1, swipeId: 0 });
            refreshPromptInjection();
            notify('success', "Старые текстовые трекеры успешно перенесены в базу Actave's Fiction Advise!");
            activeTab = 'threads';
            renderDrawer();
            break;
        }

        case 'export-state': {
            const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `actave_fiction_advise_state_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            break;
        }

        case 'import-state': {
            const form = await openHtmlFormPopup("📂 Импорт JSON состояния Actave's Fiction Advise", `
                <label>Вставь экспортированный JSON:
                    <textarea id="al_imp_json" class="text_pole al-textarea" rows="8"></textarea>
                </label>
            `);
            if (form) {
                try {
                    const parsed = JSON.parse(form.querySelector('#al_imp_json').value);
                    await saveStoryState(parsed);
                    refreshPromptInjection();
                    notify('success', 'Состояние успешно импортировано!');
                    renderDrawer();
                } catch (err) {
                    notify('error', `Некорректный JSON: ${err.message}`);
                }
            }
            break;
        }

        case 'reset-state': {
            const form = await openHtmlFormPopup('🧹 Сбросить трекеры этого чата?', `
                <p>Все сюжетные нити, знания NPC и история сцен для <b>текущего чата</b> будут очищены.</p>
            `);
            if (form) {
                await saveStoryState(createEmptyStoryState());
                refreshPromptInjection();
                renderDrawer();
                notify('info', 'Состояние текущего чата очищено.');
            }
            break;
        }

        /* ---- SAVED CONNECTIONS ACTIONS ---- */
        case 'fetch-conn-models': {
            const source = document.getElementById('al_conn_source')?.value || 'custom';
            const apiUrl = document.getElementById('al_conn_url')?.value || '';
            const rawApiKey = document.getElementById('al_conn_key')?.value || '';
            const existing = editingConnectionId ? settings.savedConnections.find((c) => c.id === editingConnectionId) : null;
            try {
                notify('info', 'Запрашиваю список моделей через сервер SillyTavern...');
                const models = await fetchModelsForSavedConnection({
                    source,
                    apiUrl,
                    secretId: existing?.secretId || '',
                    rawApiKey,
                    tempLabel: document.getElementById('al_conn_name')?.value || source,
                });
                const dl = document.getElementById('al_conn_models_datalist');
                if (dl) {
                    dl.innerHTML = models.map((m) => `<option value="${escapeHtml(m)}"></option>`).join('');
                }
                const modelInput = document.getElementById('al_conn_model');
                if (models.length > 0 && modelInput && !modelInput.value) {
                    modelInput.value = models[0];
                }
                notify('success', `Найдено моделей: ${models.length}. Выбери в поле Model ID!`);
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'save-conn': {
            const name = document.getElementById('al_conn_name')?.value || '';
            const source = document.getElementById('al_conn_source')?.value || 'custom';
            const apiUrl = document.getElementById('al_conn_url')?.value || '';
            const rawApiKey = document.getElementById('al_conn_key')?.value || '';
            const model = document.getElementById('al_conn_model')?.value || '';
            const postProcessing = document.getElementById('al_conn_pp')?.value || '';

            if (!model.trim()) {
                notify('warning', 'Укажи ID модели перед сохранением');
                break;
            }
            if (source === 'custom' && !apiUrl.trim()) {
                notify('warning', 'Для Custom (OpenAI-compatible) укажи Base URL');
                break;
            }

            try {
                await upsertSavedConnection({
                    id: editingConnectionId,
                    name,
                    source,
                    apiUrl,
                    model,
                    rawApiKey,
                    postProcessing,
                });
                editingConnectionId = null;
                notify('success', 'Подключение сохранено (ключ защищён в серверном secrets.json)');
                renderDrawer();
            } catch (err) {
                notify('error', err?.message || String(err));
            }
            break;
        }

        case 'edit-saved-conn':
            editingConnectionId = id;
            renderDrawer();
            break;

        case 'cancel-edit-conn':
            editingConnectionId = null;
            renderDrawer();
            break;

        case 'delete-saved-conn':
            await removeSavedConnection(id);
            if (editingConnectionId === id) editingConnectionId = null;
            notify('info', 'Подключение и связанный ключ удалены');
            renderDrawer();
            break;

        case 'test-saved-conn': {
            try {
                notify('info', 'Проверяю соединение...');
                const reply = await testSavedConnection(id);
                notify('success', `Ответ модели: ${reply}`);
            } catch (err) {
                notify('error', `Ошибка теста: ${err?.message || String(err)}`);
            }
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
                renderDrawer();
                return '';
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'afa-director',
            helpString: 'Запустить Шоураннера (Director) для пересмотра сюжетных арок и брифа сцены.',
            callback: async () => {
                await runDirectorOnly('Slash command /afa-director');
                renderDrawer();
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
                renderDrawer();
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
        renderDrawer();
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
            renderDrawer();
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
            renderDrawer();
        });
    }

    if (eventTypes.MESSAGE_DELETED) {
        eventSource.on(eventTypes.MESSAGE_DELETED, () => {
            reconcileTimelineWithChat();
            refreshPromptInjection();
            renderDrawer();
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
            renderDrawer();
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
