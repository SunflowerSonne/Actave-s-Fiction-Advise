/**
 * Actave's Fiction Advise — Settings, Swipe-Safe Per-Chat State & Legacy Importer
 */

import {
    MODULE_NAME,
    METADATA_KEY,
    MAX_SNAPSHOTS,
    DEFAULT_SETTINGS,
    DEFAULT_WORKER_SETTINGS,
    createEmptyStoryState,
} from './constants.js';

export function uid(prefix = 'al') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function deepClone(obj) {
    if (typeof structuredClone === 'function') {
        return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Retrieve and initialize global extension settings safely via SillyTavern.getContext()
 */
export function getSettings() {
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

export function saveSettings() {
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

export function getStoryState() {
    const store = ensureChatContainer();
    return store ? store.current : createEmptyStoryState();
}

export async function saveStoryState(newState, { recordSnapshot = false, mesId = null, swipeId = null } = {}) {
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
export function reconcileTimelineWithChat() {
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
export function cleanMessageText(rawText) {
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
export function importLegacyTrackersFromChat(chatArray) {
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
