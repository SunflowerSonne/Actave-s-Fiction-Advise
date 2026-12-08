/**
 * v1.8.0 regression suite — chat isolation, regeneration rollback, generation modes, streaming.
 * Run with: node test-isolation.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

/* ---------- Minimal SillyTavern / DOM stubs ---------- */
const state = {
    chatId: 'Aria - 2026-01-01',
    characterId: '0',
    name1: 'Sunflower',
    name2: 'Aria',
    chat: [
        { is_user: true, mes: 'Hello, Aria.', name: 'Sunflower' },
    ],
    chatMetadata: {},
    extensionSettings: {},
    eventTypes: {},
    eventSource: { on() {} },
    saveMetadataDebounced() {},
    saveMetadata() { state.metadataSaved = (state.metadataSaved || 0) + 1; },
    updateChatMetadata(vals, reset) {
        // Real SillyTavern REPLACES chat_metadata with a merged copy; a cached reference goes stale.
        state.chatMetadata = reset ? { ...vals } : { ...state.chatMetadata, ...vals };
    },
    setExtensionPrompt() {},
    getRequestHeaders() { return {}; },
};

const lore = {
    globalSelect: [],
    chatBook: null,
    character: null,
    books: {},
    names: [],
};

const context = {
    get chatId() { return state.chatId; },
    get characterId() { return state.characterId; },
    get groupId() { return state.groupId; },
    get name1() { return state.name1; },
    get name2() { return state.name2; },
    get chat() { return state.chat; },
    get chatMetadata() { return state.chatMetadata; },
    get extensionSettings() { return state.extensionSettings; },
    get eventTypes() { return state.eventTypes; },
    get eventSource() { return state.eventSource; },
    saveMetadataDebounced: () => state.saveMetadataDebounced(),
    saveMetadata: () => state.saveMetadata(),
    updateChatMetadata: (vals, reset) => state.updateChatMetadata(vals, reset),
    setExtensionPrompt: () => {},
    getRequestHeaders: () => ({}),
    getCharacterCardFields: () => ({ description: 'Aria, a lighthouse keeper.' }),
    getWorldInfoNames: () => (lore.names.length ? [...lore.names] : Object.keys(lore.books)),
    loadWorldInfo: async (name) => (lore.books[name] ? { entries: lore.books[name] } : null),
    get powerUserSettings() { return { world_info: { globalSelect: lore.globalSelect } }; },
    generateRaw: async () => state.nextRaw || '{"momentum":"continuous"}',
    // SillyTavern exposes its live character list and the index of the open character. There is NO
    // lookup by id: getContext().getOneCharacter takes an avatar FILE NAME, asks the server for that
    // card and replaces the list entry — it returns nothing. The stub has the same shape, so a wrong
    // use of the context fails here too.
    get characters() {
        if (state.characterId === null || state.characterId === undefined) return [];
        return Object.assign([], { [state.characterId]: lore.character });
    },
};

globalThis.SillyTavern = { getContext: () => context };
globalThis.toastr = { info() {}, error() {}, success() {} };
globalThis.document = {
    readyState: 'complete',
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {} }),
};
globalThis.window = globalThis;
globalThis.$ = Object.assign(() => ({ length: 0, off() { return this; }, on() { return this; }, prepend() { return this; }, is() { return false; }, val() { return ''; } }), {
    fn: {},
});

/* ---------- Load extension with test hooks ---------- */
const source = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
const hooked = `${source}
globalThis.__AFA__ = {
    getSettings, saveSettings, createEmptyStoryState, ensureChatContainer, getStoryState,
    saveStoryState, reconcileTimelineWithChat, readSseCompletion, resolveWorkerStreaming,
    messageFingerprint, captureChatToken, isChatTokenLive, bumpChatEpoch, currentChatSignature,
    handleCharacterReplyFinished, runPulseCycle, clearPendingAdvice, hasPendingAdvice,
    getGenerationMode, abortActiveWorkerRequests, shouldTriggerDirector, METADATA_KEY,
    STORE_ROOT_KEY, wipeCurrentContainer, purgeForeignStores, listStoreEntries, getLastRun,
    summarizeStateDelta, getScopedKey, cancelCurrentGeneration, getEngineStatus,
    ensureChatContainer, buildContextMonitorHtml, buildLoreTraceHtml, recordRunOutcome, handleChatChanged,
    getCurrentOutletBreakdown, renderArcsTab, renderSceneTab, parseChronology,
    composeChronology, shiftChronology, runStageCueOnly, getChronologyChip,
    buildPulsePrompts, buildDirectorPrompts, langInstruction, langLock, langDateExample,
    localizeChronologyText, openSceneFieldsEditor, openCastItemEditor, openOffScreenItemEditor,
    openEvidenceItemEditor, renderCastList, renderOffScreenList, renderEvidenceList,
    getLoreBookNames, detectActiveLoreBooks, loadLoreBookEntries, rankLoreEntries,
    buildLoreDigest, refreshLoreContext, getLoreBlock, getLoreStats, loreBookCache,
    matchLoreKey, isLoreEntryActivated, normalizeLoreKeys, loreEntryKind, LORE_LOGIC,
    buildWorkshopDecomposePrompts, buildWorkshopBrainstormPrompts, renderExtensionsControlCenterHtml,
    buildSceneDraftPrompts, validateBrainstormProposals, normalizeBrainstormProposals, clampSeedCount,
    toggleLoreBookSelection, getLoreBooksSummaryText, refreshLoreBooksPicker, getCharacterSummary,
    getDossierStats, resolveDossierNote, setDossierNote, getChatLoreBooks, setChatLoreBooks, resolveLoreBookSelection,
    sceneDraftWorker, applySceneDraft, getRecentChatExcerpt, getSceneDrafts, workshopBrainstorm,
    markArcDeleted, clearArcTombstone, applyArcTombstones, stateForWorkerMerge, normalizeArcEntry,
    applyDirectorResult, applyPulseResult, getArcTombstones, logEvent, getActionLog, clearActionLog,
    buildActionLogExport, EXTENSION_VERSION, I18N, HELP_TIPS, resolveWorkerLanguage, workerLang,
    detectScriptLanguage, detectLedgerLanguage, getEffectiveLanguageLine,
    readChatLoreBinding, isLoreChatBound, setChatLoreBooks, resolveLoreBookSelection,
    seedBooksForChatPin, keepInstalledBooks, cleanLoreNameList, detectActiveLoreBooks, installedLoreBookNames,
    toggleContextWindow, setContextWindowOpen, isContextWindowOpen, buildContextMonitorHtml,
    computeOverlayAnchor, OVERLAY_WINDOWS, applyOverlayPositions, ensureOverlayOnTop, topmostOverlayKey, closeAllOverlays,
    hasFreeContextPosition, isOverlayPosKey,
    setContextWindowSuppressed, syncContextWindowSuppression, rememberFloatingPosition, resetContextWindowPosition, setWindowOpen,
    isTokenWindowOpen, setTokenWindowOpen, toggleTokenWindow, buildTokenWindowBodyHtml, applyTokenWindowControl,
    renderDossierNoteHtml, buildActionLogViewHtml, renderExtensionsControlCenterHtml, extractJsonObject,
    callWorkerLLMJson, callWorkerLLM, stripJsonComments, quoteJsonKeys, singleToDoubleQuotes, sliceBalancedJson,
    confirmOutsideWindow, clearActionLogWithConfirm, tr,
    flushCharacterNoteWrites, isNoteScopeAvailable, getActiveCharacter,
    mergeUserChanges, keepHandMadeArcs,
    coerceWorkerResponse, sendSavedConnectionRequest, textFromStreamChunk, looksLikeAuthFailure,
    resolveSavedSecretId, upsertSavedConnection, removeSavedConnection,
    resetSecretStateCache: () => { secretStateCache = { at: 0, state: null, promise: null }; },
    get externalConfirmOpen() { return externalConfirmOpen; },
};`;

vm.runInThisContext(hooked, { filename: 'index.js' });
const A = globalThis.__AFA__;

const results = [];
function test(name, fn) {
    return Promise.resolve()
        .then(fn)
        .then(() => results.push({ name, ok: true }))
        .catch((err) => results.push({ name, ok: false, err }));
}

function switchChat({ chatId, characterId, name2, chat, carryMetadata = false }) {
    const carried = carryMetadata ? state.chatMetadata : null;
    state.chatId = chatId;
    state.characterId = characterId;
    state.name2 = name2;
    state.chat = chat;
    state.chatMetadata = carried || {};
    // SillyTavern would fire CHAT_CHANGED here
    A.bumpChatEpoch('test-chat-change');
}

function freshChat(chatId, characterId, name2, firstMessage, opts = {}) {
    switchChat({
        chatId,
        characterId,
        name2,
        chat: [{ is_user: true, mes: 'Hi', name: 'Sunflower' }, { is_user: false, mes: firstMessage, name: name2, swipe_id: 0 }],
        ...opts,
    });
}

/* ---------- Minimal fake elements for the floating windows ---------- */

function fakeElement(id, rect = { left: 0, top: 0, width: 300, height: 200, bottom: 200 }) {
    const classes = new Set();
    return {
        id,
        style: {},
        innerHTML: '',
        classList: {
            add: (...names) => names.forEach((n) => classes.add(n)),
            remove: (...names) => names.forEach((n) => classes.delete(n)),
            contains: (name) => classes.has(name),
            toggle: (name, force) => { if (force) classes.add(name); else classes.delete(name); },
        },
        getBoundingClientRect: () => rect,
        // the main window is asked for its header; everything else simply does not exist
        querySelector: (selector) => (selector === '.afa-win-header' ? { getBoundingClientRect: () => ({ height: 80 }) } : null),
    };
}

/** Routes document.getElementById to the given elements for the duration of one test. */
function mountFakeDom(elements, mainLayer = '3050') {
    const doc = globalThis.document;
    const originalGet = doc.getElementById;
    const originalComputed = globalThis.getComputedStyle;
    doc.getElementById = (id) => elements[id] || null;
    globalThis.getComputedStyle = () => ({ zIndex: mainLayer });
    return () => {
        doc.getElementById = originalGet;
        globalThis.getComputedStyle = originalComputed;
    };
}

(async () => {
    /* 1. Ledger is bound to a chat and must not survive into another chat's container */
    await test('foreign ledger never leaks when metadata is carried into another chat', () => {
        freshChat('Aria - 1', '0', 'Aria', 'Lighthouse greeting');
        const s = A.getStoryState();
        s.scene.location = 'Lighthouse';
        s.chronicle.threads.push({ id: 'arc_1', title: 'Keepers secret', secretPayoff: 'x' });
        A.saveStoryState(s);

        // SillyTavern copies metadata into the new chat (branch / template / stale bucket)
        freshChat('Boris - 1', '1', 'Boris', 'Boris greeting', { carryMetadata: true });

        const next = A.getStoryState();
        assert.strictEqual(next.scene.location, '', 'location must not leak across characters');
        assert.strictEqual(next.chronicle.threads.length, 0, 'arcs must not leak across characters');

        const entries = A.listStoreEntries();
        assert.strictEqual(entries.length, 2, 'both buckets are visible in the monitor');
        assert.strictEqual(entries.filter((e) => e.active).length, 1, 'exactly one bucket is active');

        const removed = A.purgeForeignStores();
        assert.strictEqual(removed, 1, 'foreign bucket is purgeable');
        assert.strictEqual(A.listStoreEntries().length, 1, 'only the current chat bucket remains');
    });

    await test('unresolved chat (empty chatId) never adopts or persists another ledger', async () => {
        freshChat('Heidi - 1', "7", 'Heidi', 'Heidi greeting');
        const seeded = A.getStoryState();
        seeded.scene.location = 'Quay';
        await A.saveStoryState(seeded);

        // SillyTavern has not resolved chatId yet for a freshly created chat
        state.chatId = '';
        A.bumpChatEpoch('test-unresolved');
        const scratch = A.getStoryState();
        assert.strictEqual(scratch.scene.location, '', 'scratch container must start empty');
        scratch.scene.location = 'Nowhere';
        await A.saveStoryState(scratch);

        // Chat resolves — it must read its own bucket, not the scratch write
        state.chatId = 'Heidi - 2';
        A.bumpChatEpoch('test-resolved');
        assert.strictEqual(A.getStoryState().scene.location, '', 'scratch data must not leak into the real chat');
    });

    await test('legacy flat v1.7 container is migrated into the scoped store', () => {
        freshChat('Clara - 1', '2', 'Clara', 'Clara greeting');
        const legacy = {
            version: 1,
            owner: { characterKey: 'char:2', chatId: 'Clara - 1', charName: 'Clara', signature: 'char:2::Clara - 1' },
            current: A.createEmptyStoryState(),
            snapshots: [],
            undoStack: [],
        };
        legacy.current.scene.location = 'Chapel';
        state.chatMetadata[A.METADATA_KEY] = legacy;

        const migrated = A.getStoryState();
        assert.strictEqual(migrated.scene.location, 'Chapel', 'legacy state is preserved');
        assert.strictEqual(state.chatMetadata[A.METADATA_KEY], undefined, 'legacy key is removed after migration');
    });

    await test('wipe clears state, snapshots and undo for this chat only', async () => {
        freshChat('Dana - 1', '3', 'Dana', 'Dana greeting');
        const st = A.getStoryState();
        st.scene.location = 'Hall';
        st.chronicle.threads.push({ id: 'a', title: 'x', secretPayoff: 'y' });
        await A.saveStoryState(st, { recordSnapshot: true, mesId: 1, swipeId: 0 });

        A.wipeCurrentContainer();
        const after = A.getStoryState();
        assert.strictEqual(after.scene.location, '');
        assert.strictEqual(after.chronicle.threads.length, 0);
        assert.strictEqual(A.ensureChatContainer().snapshots.length, 0);
    });

    await test('successful sync records an explicit run outcome with a diff summary', async () => {
        freshChat('Eli - 1', '4', 'Eli', 'Eli reply');
        context.generateRaw = async () => JSON.stringify({
            momentum: 'continuous',
            scene: { location: 'Kitchen', dateTime: 'Day 2 · 09:00' },
            knowledgeState: [{ name: 'Eli', addedKnows: ['The kettle is warm'] }],
        });
        const result = await A.runPulseCycle({ manual: true, scope: 'all' });
        assert.ok(result, 'sync must succeed');

        const lastRun = A.getLastRun();
        assert.ok(lastRun && lastRun.ok, 'run outcome must be recorded');
        assert.ok(/Kitchen/.test(lastRun.summary || ''), `summary should mention the new location, got: ${lastRun.summary}`);
        assert.strictEqual(A.getStoryState().scene.location, 'Kitchen');
        assert.strictEqual(A.getEngineStatus().busy, false, 'busy lock must be released');
    });

    await test('cancel releases the busy lock and marks nothing as written', () => {
        freshChat('Finn - 1', '5', 'Finn', 'Finn reply');
        const token = A.captureChatToken();
        A.cancelCurrentGeneration({ silent: true });
        assert.strictEqual(A.isChatTokenLive(token), false, 'running task is invalidated on cancel');
        assert.strictEqual(A.getEngineStatus().busy, false);
    });

    await test('context monitor renders ownership, storage and prompt sections', () => {
        freshChat('Gia - 1', '6', 'Gia', 'Gia reply');
        const html = A.buildContextMonitorHtml();
        assert.ok(html.includes('Gia - 1'), 'chat file is shown');
        assert.ok(html.includes('data-ctx-action="purge-foreign"') === false, 'no purge button when nothing foreign');
        assert.ok(html.includes('Chat file') || html.includes('Файл чата'), 'binding rows present');
        // The monitor is a window of its own again, so its buttons travel with its markup
        assert.ok(html.includes('data-ctx-action="wipe-current"'), 'wipe action present');
        assert.ok(html.includes('data-ctx-action="refresh"') && html.includes('data-ctx-action="clear-prompt"'), 'refresh and clear-prompt present');
    });

    /* 2. A worker answering after the chat switch must not write into the new chat */
    await test('stale worker result is discarded after chat switch', async () => {
        freshChat('Aria - 2', '0', 'Aria', 'Aria scene');
        let resolveWorker;
        context.generateRaw = () => new Promise((res) => { resolveWorker = () => res(JSON.stringify({
            momentum: 'continuous',
            scene: { location: 'Aria Tower', dateTime: 'Day 3 · 21:00' },
        })); });
        const realSetTimeout = globalThis.setTimeout;
        globalThis.setTimeout = ((fn) => { fn(); return 0; });

        const running = A.runPulseCycle({ manual: true, scope: 'all' });
        await new Promise((r) => setImmediate(r));

        // User switches character before the model answers
        freshChat('Boris - 2', '1', 'Boris', 'Boris scene');
        resolveWorker();
        const pulseResult = await running;

        globalThis.setTimeout = realSetTimeout;
        assert.strictEqual(pulseResult, null, 'stale run must return null');
        const boris = A.getStoryState();
        assert.strictEqual(boris.scene.location || '', '', 'old chat location must not be written into new chat');
    });

    /* 3. Regeneration rollback: snapshot fingerprints detect a rewritten reply */
    await test('regeneration rolls ledger back to pre-reply state', async () => {
        freshChat('Aria - 3', '0', 'Aria', 'Original reply text');
        const base = A.getStoryState();
        base.scene.location = 'Harbour';
        base.scene.dateTime = 'Day 1 · 08:00';
        await A.saveStoryState(base, { recordSnapshot: true, mesId: 1, swipeId: 0 });
        await A.saveStoryState(A.getStoryState(), { recordSnapshot: true, mesId: 1, swipeId: 0 });

        const progressed = A.getStoryState();
        progressed.scene.location = 'Harbour Warehouse';
        progressed.chronicle.keyIntel.push({ id: 'i1', item: 'A rusted key' });
        await A.saveStoryState(progressed, { recordSnapshot: true, mesId: 1, swipeId: 0 });

        // Same mesId + swipeId, different prose => regenerated in place
        state.chat[1].mes = 'A completely different reply';
        const changed = A.reconcileTimelineWithChat();
        assert.strictEqual(changed, true, 'reconcile must report a change');
        assert.strictEqual(A.getStoryState().chronicle.keyIntel.length, 0, 'old timeline info must be rolled back');
    });

    /* 4. New swipe id must also roll back, never inherit the previous swipe */
    await test('new swipe does not inherit previous swipe state', async () => {
        freshChat('Aria - 4', '0', 'Aria', 'Swipe zero reply');
        const s0 = A.getStoryState();
        s0.scene.location = 'Pier';
        await A.saveStoryState(s0, { recordSnapshot: true, mesId: 1, swipeId: 0 });

        state.chat[1].swipe_id = 1;
        state.chat[1].mes = 'Swipe one reply';
        A.reconcileTimelineWithChat();
        assert.strictEqual(A.getStoryState().scene.location || '', '', 'swipe 1 must start from the pre-reply state');
    });

    /* 5. Manual mode never calls the API by itself and raises the pending hint */
    await test('manual mode queues a hint instead of generating', async () => {
        freshChat('Aria - 5', '0', 'Aria', 'New reply text\n﹝ Day 2, Monday · 10:00 · Kitchen ﹞');
        const settings = A.getSettings();
        settings.generationMode = 'manual';
        settings.autoPulse = true;

        let calls = 0;
        context.generateRaw = async () => { calls += 1; return '{}'; };

        await A.handleCharacterReplyFinished();
        await new Promise((r) => setTimeout(r, 25));

        assert.strictEqual(calls, 0, 'no API call is allowed in manual mode');
        assert.strictEqual(A.hasPendingAdvice(), true, 'pending sync hint must be raised');
        assert.strictEqual(A.getStoryState().scene.location, 'Kitchen', 'inline stamp is still captured for free');
    });

    /* 6. Off mode: no hint and no calls */
    await test('off mode stays completely silent', async () => {
        freshChat('Aria - 6', '0', 'Aria', 'New reply');
        const settings = A.getSettings();
        settings.generationMode = 'off';
        let calls = 0;
        context.generateRaw = async () => { calls += 1; return '{}'; };
        await A.handleCharacterReplyFinished();
        await new Promise((r) => setTimeout(r, 25));
        assert.strictEqual(calls, 0);
        assert.strictEqual(A.hasPendingAdvice(), false);
    });

    /* 7. Auto mode still works */
    await test('auto mode triggers sync after a reply', async () => {
        freshChat('Aria - 7', '0', 'Aria', 'Auto reply');
        const settings = A.getSettings();
        settings.generationMode = 'auto';
        settings.autoPulse = true;
        settings.autoPulseInterval = 1;
        let calls = 0;
        context.generateRaw = async () => {
            calls += 1;
            return JSON.stringify({ momentum: 'continuous', scene: { location: 'Deck', dateTime: 'Day 4 · 06:00' } });
        };
        await A.handleCharacterReplyFinished();
        await new Promise((r) => setTimeout(r, 400));
        assert.ok(calls >= 1, 'auto mode must call the worker');
        assert.strictEqual(A.getStoryState().scene.location, 'Deck');
    });

    /* 7b. Author notes are injected inside the block and respect the section toggle */
    await test('author notes are appended inside the outlet block', () => {
        freshChat('Ines - 1', '8', 'Ines', 'Ines reply');
        const st = A.getStoryState();
        st.scene.location = 'Chapel';
        A.saveStoryState(st);
        const settings = A.getSettings();
        settings.customInjection = 'Keep every line in past tense.';
        settings.outletSections.custom = true;

        const bd = A.getCurrentOutletBreakdown();
        assert.ok(bd.text.includes('[AUTHOR NOTES]'), 'author-notes section header is present');
        assert.ok(bd.text.includes('Keep every line in past tense.'), 'note text is injected');
        assert.ok(
            bd.text.indexOf('Keep every line in past tense.') < bd.text.indexOf('</actave_fiction_advise>'),
            'note must live inside the block',
        );
        assert.ok(bd.sections.custom.tokens > 0, 'author notes are counted in the token budget');

        settings.outletSections.custom = false;
        const bdOff = A.getCurrentOutletBreakdown();
        assert.ok(!bdOff.text.includes('Keep every line in past tense.'), 'section toggle removes the notes');

        settings.outletSections.custom = true;
        settings.customInjection = '';
    });

    /* 7c. Arcs tab offers its own generation button (no need to reach the header) */
    await test('arcs tab renders a dedicated director button', () => {
        freshChat('Jonas - 1', '9', 'Jonas', 'Jonas reply');
        const settings = A.getSettings();
        const html = A.renderArcsTab(A.getStoryState(), settings, A.getCurrentOutletBreakdown());
        assert.ok(html.includes('data-action="run-arcs-director"'), 'arc generation button present in the tab');
        assert.ok(html.includes('data-action="new-thread"'), 'manual arc button still there');
    });

    /* 7d. Chronology parsing / composing / shifting */
    await test('chronology is parsed, composed and shifted without losing format', () => {
        const parsed = A.parseChronology('Day 1 · 07:15 (morning)');
        assert.strictEqual(parsed.date, 'Day 1');
        assert.strictEqual(parsed.time, '07:15');
        assert.strictEqual(parsed.part, 'morning');
        assert.strictEqual(A.composeChronology(parsed), 'Day 1 · 07:15 (morning)');

        assert.strictEqual(A.shiftChronology('Day 1 · 07:15 (morning)', { minutes: 60 }), 'Day 1 · 08:15 (morning)');
        // Midnight carry must bump the day token
        const late = A.shiftChronology('Day 3 · 23:30 (night)', { minutes: 60 });
        assert.ok(late.includes('00:30'), `time should wrap, got: ${late}`);
        assert.ok(late.includes('Day 4'), `day token should advance, got: ${late}`);
        assert.ok(A.shiftChronology('Day 7 · 10:00', { days: 2 }).includes('Day 9'));
        assert.strictEqual(A.getChronologyChip('Day 1 · 07:15 (morning)'), '07:15 · morning');
    });

    /* 7e. Stage cue can be generated on its own, leaving arcs and cast untouched */
    await test('stage-cue-only run touches nothing but activeBrief', async () => {
        freshChat('Kai - 1', '10', 'Kai', 'Kai reply');
        const seeded = A.getStoryState();
        seeded.chronicle.threads.push({ id: 'arc_x', title: 'The Debt', secretPayoff: 'hidden', status: 'active', phase: 'seed', plantedBreadcrumbs: [] });
        seeded.chronicle.offScreen.push({ id: 'off_1', who: 'Guild', doing: 'collecting names', connectionToUser: 'later', heat: 2 });
        await A.saveStoryState(seeded);

        context.generateRaw = async () => JSON.stringify({
            activeBrief: {
                mode: 'pressure',
                targetArcId: null,
                writerInstruction: 'Let the ledger book fall open on the desk.',
                opportunityWindow: 'when the conversation pauses',
            },
        });

        const result = await A.runStageCueOnly();
        assert.ok(result, 'cue run must succeed');

        const after = A.getStoryState();
        assert.strictEqual(after.activeBrief.mode, 'pressure');
        assert.ok(after.activeBrief.writerInstruction.includes('ledger book'));
        assert.strictEqual(after.activeBrief.source, 'director');
        assert.strictEqual(after.chronicle.threads.length, 1, 'arcs must stay untouched');
        assert.strictEqual(after.chronicle.threads[0].phase, 'seed');
        assert.strictEqual(after.chronicle.offScreen.length, 1, 'off-stage moves must stay untouched');
    });

    /* 7f. Scene tab exposes every editor */
    await test('scene tab is display-first: text + edit buttons, no inline editable fields', () => {
        freshChat('Lena - 1', '11', 'Lena', 'Lena reply');
        const st = A.getStoryState();
        st.scene.location = 'Corner gas station';
        st.scene.atmosphere = 'Brightly lit and quiet';
        st.scene.presentCharacters = [{ name: 'Lena', status: 'sitting', condition: 'tired', notes: 'n' }];
        st.chronicle.offScreen = [{ id: 'o1', who: 'Watch', doing: 'patrolling', connectionToUser: 'x', heat: 1 }];
        st.chronicle.keyIntel = [{ id: 'i1', item: 'A key', origin: '', meaning: 'opens the gate' }];
        st.chronicle.unresolved = [{ id: 'u1', question: 'Who sent it?', whyItMatters: 'stakes' }];

        const html = A.renderSceneTab(st, A.getSettings(), A.getCurrentOutletBreakdown());

        // 1. read-only presentation: values are rendered as text
        assert.ok(html.includes('afa-display-value'), 'scene values must be rendered as display text');
        assert.ok(html.includes('Corner gas station'), 'location must be visible without opening an editor');
        assert.ok(html.includes('patrolling'), 'off-stage content must be visible');
        assert.ok(html.includes('opens the gate'), 'fact meaning must be visible');
        assert.ok(html.includes('Who sent it?'), 'open question must be visible');

        // 2. no always-on editable inputs (the old inline editor model)
        for (const needle of ['data-cast-field=', 'data-off-field=', 'data-intel-field=', 'data-unresolved-field=', 'data-scene-field=', 'data-scene-number=']) {
            assert.ok(!html.includes(needle), `scene tab must not render inline editor ${needle} by default`);
        }

        // 3. every group opens an explicit editor
        for (const needle of [
            'data-action="edit-scene"',
            'data-action="edit-chronology"',
            'data-action="chrono-shift"',
            'data-action="edit-cast-item"',
            'data-action="edit-offscreen-item"',
            'data-action="edit-intel-item"',
            'data-action="edit-question-item"',
            'data-action="generate-stage-cue"',
            'data-action="edit-brief"',
        ]) {
            assert.ok(html.includes(needle), `missing edit entry point: ${needle}`);
        }
    });

    /* 8. Streaming toggle resolution */
    await test('streaming resolution: global + per-worker override', () => {
        const s = A.getSettings();
        s.streaming = false;
        s.workers.pulse.streaming = null;
        assert.strictEqual(A.resolveWorkerStreaming('pulse', s), false);
        s.streaming = true;
        assert.strictEqual(A.resolveWorkerStreaming('pulse', s), true);
        s.workers.pulse.streaming = false;
        assert.strictEqual(A.resolveWorkerStreaming('pulse', s), false, 'worker override must win');
        s.workers.pulse.streaming = null;
        s.streaming = false;
    });

    /* 9. SSE parsing */
    await test('SSE stream is concatenated into plain text', async () => {
        const chunks = [
            'data: {"choices":[{"delta":{"content":"{\\"title\\":"}}]}\n\n',
            'data: {"choices":[{"delta":{"content":"\\"Arc\\"}"}}]}\n\n',
            'data: [DONE]\n\n',
        ];
        let i = 0;
        const body = {
            getReader() {
                return {
                    read: async () => (i < chunks.length
                        ? { done: false, value: Buffer.from(chunks[i++], 'utf8') }
                        : { done: true, value: undefined }),
                    releaseLock() {},
                };
            },
        };
        const text = await A.readSseCompletion({ body });
        assert.strictEqual(text, '{"title":"Arc"}');
    });

    /* 10. Epoch token invalidates after switch */
    await test('chat token becomes stale after a chat switch', () => {
        freshChat('Aria - 8', '0', 'Aria', 'x');
        A.bumpChatEpoch('test');
        const token = A.captureChatToken();
        assert.strictEqual(A.isChatTokenLive(token), true);
        freshChat('Boris - 8', '1', 'Boris', 'y');
        A.bumpChatEpoch('test-switch');
        assert.strictEqual(A.isChatTokenLive(token), false);
    });

    /* 11. worker output language is locked to the setting, not to the chat language */
    await test('workers write the ledger in the selected language, not the chat language', () => {
        const st = A.createEmptyStoryState();
        st.scene.dateTime = '14 ноября 1894, среда · 21:45 (вечер)';
        st.scene.location = 'Особняк Вейлов, кабинет';
        st.scene.atmosphere = 'Мрачно, свечи почти догорели';
        st.scene.presentCharacters = [{ name: 'Нюрал', status: 'стоит у окна', condition: 'устал', notes: '' }];
        const ruChat = [
            'Sunflower: Ты слышал, что случилось ночью?',
            'Aria: Кровь Зверя безопасна и цена как ресурс подпитки гиестит.',
        ].join('\n');
        const base = { ...A.getSettings() };
        const en = { ...base, stateLanguage: 'en' };

        const pulse = A.buildPulsePrompts(st, ruChat, en, { userName: 'Sunflower', charName: 'Aria', scope: 'all' });
        assert.ok(/Language law/.test(pulse.systemPrompt), 'system prompt must carry the language law');
        assert.ok(/FINAL LANGUAGE LOCK/.test(pulse.userPrompt), 'user prompt must end with the language lock');
        assert.ok(/must be in English/.test(pulse.userPrompt), 'lock must name the target language');
        assert.ok(/do NOT copy its language/i.test(pulse.userPrompt), 'lock must forbid mirroring the chat language');
        const schemaBlock = pulse.userPrompt.split('Return a single JSON object')[1] || '';
        const dtLine = schemaBlock.split('\n').find((l) => l.includes('"dateTime":')) || '';
        assert.ok(!/ноября/.test(dtLine), 'English mode must not ship a Russian date example in the schema');
        assert.ok(/November/.test(dtLine), 'English mode must ship an English date example in the schema');
        assert.ok(!/ноября/.test(pulse.systemPrompt), 'English mode must not ship a Russian example in the chronology law');
        assert.ok(/November/.test(pulse.systemPrompt), 'chronology law must show the English example');
        assert.ok(/Output ONLY a valid JSON object/.test(pulse.systemPrompt));

        const director = A.buildDirectorPrompts(st, ruChat, 'Aria, lighthouse keeper', en, {
            userName: 'Sunflower', charName: 'Aria', triggerReason: 'momentum changed',
        });
        assert.ok(/FINAL LANGUAGE LOCK/.test(director.userPrompt), 'director prompt must carry the lock too');
        assert.ok(/must be in English/.test(director.userPrompt));

        const ru = A.buildPulsePrompts(st, ruChat, { ...base, stateLanguage: 'ru' }, { userName: 'Sunflower', charName: 'Aria' });
        assert.ok(/ноября/.test(ru.userPrompt), 'Russian mode keeps the Russian date example');
        assert.ok(/must be in Russian/.test(ru.userPrompt));

        // v1.16.2: 'match' means "follow the session", not "always copy the chat"
        const match = A.buildPulsePrompts(st, ruChat, { ...base, stateLanguage: 'match' }, { userName: 'Sunflower', charName: 'Aria' });
        assert.ok(!/primary prose language of the recent chat messages/.test(match.userPrompt), 'match resolves to a concrete language, it is not left to the model');
        assert.ok(/must be in Russian/.test(match.userPrompt), 'a Russian ledger keeps writing in Russian even if the setting says "match"');
    });

    /* 12. inline stamps follow the ledger language, not the prose language */
    await test('chronology stamps are localised into the ledger language', () => {
        assert.strictEqual(
            A.localizeChronologyText('14 ноября 1894, среда · 21:45 (вечер)', 'en'),
            '14 November 1894, Wednesday · 21:45 (evening)',
        );
        assert.strictEqual(
            A.localizeChronologyText('14 November 1894, Wednesday · 21:45 (evening)', 'ru'),
            '14 ноября 1894, среда · 21:45 (вечер)',
        );
        assert.strictEqual(A.localizeChronologyText('День 3 · 08:20 (утро)', 'en'), 'Day 3 · 08:20 (morning)');
        assert.strictEqual(A.localizeChronologyText('Day 3 · 08:20 (morning)', 'ru'), 'День 3 · 08:20 (утро)');
        // match mode and already-correct text stay untouched
        assert.strictEqual(A.localizeChronologyText('14 ноября 1894, среда · 21:45', 'match'), '14 ноября 1894, среда · 21:45');
        assert.strictEqual(A.localizeChronologyText('14 November 1894, Wednesday · 21:45', 'en'), '14 November 1894, Wednesday · 21:45');
        // place names inside the stamp are preserved verbatim
        assert.strictEqual(
            A.localizeChronologyText('14 ноября 1894, среда · 21:45 · Особняк Вейлов, кабинет', 'en'),
            '14 November 1894, Wednesday · 21:45 · Особняк Вейлов, кабинет',
        );
    });

    /* 13. lorebooks: auto-detection unions global / chat / character books */
    await test('active lorebook detection unions global, chat and character books', () => {
        freshChat('Aria - 1', '0', 'Aria', 'Lighthouse greeting');
        lore.globalSelect = ['World Lore'];
        lore.chatBook = 'Aria Chat Book';
        lore.character = { data: { extensions: { world: 'Aria Memories' } } };
        state.chatMetadata = { world_info: 'Aria Chat Book' };

        const names = A.detectActiveLoreBooks();
        assert.deepStrictEqual(names.sort(), ['Aria Chat Book', 'Aria Memories', 'World Lore']);
        assert.strictEqual(new Set(names).size, names.length, 'books are de-duplicated');
    });

    /* 14. lorebooks: ranking puts scene-relevant entries first and the digest honours the cap */
    await test('lore digest is relevance-ranked, token-capped and tagged with the canon header', async () => {
        freshChat('Aria - 2', '0', 'Aria', 'Fog on the quay');
        lore.globalSelect = ['World Lore'];
        lore.chatBook = null;
        lore.character = { data: { extensions: { world: 'Aria Memories' } } };
        lore.names = ['World Lore', 'Aria Memories'];
        lore.books = {
            'World Lore': {
                1: { key: ['greenhouse'], content: 'The greenhouse behind the lighthouse grows oranges out of season.', comment: 'Greenhouse' },
                2: { key: ['quay'], content: 'QUAY: the granite quay floods at spring tide and the lantern at its head burns whale oil.', comment: 'The Quay' },
                3: { key: ['customs'], content: 'Customs house records are forged by the harbourmaster.', comment: 'Customs House' },
            },
            'Aria Memories': {
                4: { key: ['Aria'], content: 'ARIA: keeps the lighthouse log in her dead father\'s hand; smells of tar and salt.', comment: 'Aria — dossier', constant: true },
            },
        };
        A.loreBookCache.clear();

        const filled = A.getSettings();
        filled.loreEnabled = true;
        filled.loreBooks = [];
        filled.loreMaxTokens = 700;

        const st = A.getStoryState();
        st.scene.location = 'The Quay';
        st.scene.atmosphere = 'fog, whale oil';
        A.saveStoryState(st);

        const snap = await A.refreshLoreContext(filled, st);
        const text = A.getLoreBlock();
        assert.ok(text.includes('WORLD INFO / MEMORYBOOKS'), 'digest carries the canon header');
        assert.ok(text.includes('ARIA'), 'cast dossier ranks in');
        assert.ok(text.includes('whale oil'), 'scene-relevant entry ranks in');
        assert.ok(text.indexOf('ARIA') < text.indexOf('whale oil'), 'cast dossier outranks the atmosphere hit');
        assert.ok(!text.includes('oranges out of season'), 'an entry with no key hit is not spent on');
        assert.ok(text.includes('[const]'), 'constant entries are tagged');
        assert.ok(text.includes('[key]'), 'keyword entries are tagged');
        assert.ok(snap.tokens > 0 && snap.tokens <= 700, 'digest stays inside the token budget');
        assert.deepStrictEqual(snap.books.slice().sort(), ['Aria Memories', 'World Lore']);

        // a tiny budget keeps only the single best line and still degrades cleanly
        filled.loreMaxTokens = 40;
        const tight = await A.refreshLoreContext(filled, st);
        assert.strictEqual(tight.entries, 1, 'tight budget trims the digest to one entry');
        assert.ok(!A.getLoreBlock().includes('oranges out of season'), 'trimmed digest drops the tail');

        // an explicit budget of 0 mutes the digest without disabling the feature
        filled.loreMaxTokens = 0;
        const muted = await A.refreshLoreContext(filled, st);
        assert.strictEqual(muted.text, '', 'budget 0 mutes the digest');
        filled.loreMaxTokens = 700;
        await A.refreshLoreContext(filled, st);

        // the snapshot reaches every worker prompt builder through {{lore_block}} / fallback append
        const pulse = A.buildPulsePrompts(st, state.chat, filled, { userName: 'Sunflower', charName: 'Aria' });
        const pulseAll = `${pulse.systemPrompt || pulse.system || ''}\n${pulse.userPrompt || ''}`;
        assert.ok(pulseAll.includes('WORLD INFO / MEMORYBOOKS'), 'the digest reaches the pulse worker');
        assert.ok(pulseAll.includes('whale oil'), 'the ranked entry text reaches the pulse worker');
        const dir = A.buildDirectorPrompts(st, state.chat, { description: 'Aria, a lighthouse keeper.' }, filled, { userName: 'Sunflower', charName: 'Aria', triggerReason: 'test' });
        const dirAll = `${dir.systemPrompt || ''}\n${dir.userPrompt || ''}`;
        assert.ok(dirAll.includes('WORLD INFO / MEMORYBOOKS'), 'the digest reaches the director too');
        assert.ok(!/undefined/.test(dirAll), 'director prompt has no undefined placeholders');
    });

    /* 14b. lorebooks: activation is read from the entry itself (constant / keys / selective logic / vectors) */
    await test('lore activation follows the entry configuration, like SillyTavern does', () => {
        const entry = (over) => ({
            uid: 'x', book: 'B', title: over.title || 'T', content: over.content || 'body',
            keys: over.keys || [], keysSecondary: over.keysSecondary || [], constant: Boolean(over.constant),
            vectorized: Boolean(over.vectorized), selective: Boolean(over.selective || (over.keysSecondary || []).length),
            selectiveLogic: over.selectiveLogic ?? A.LORE_LOGIC.AND_ANY, matchWholeWords: Boolean(over.matchWholeWords),
            caseSensitive: Boolean(over.caseSensitive), order: 100, disabled: false,
        });

        const haystack = 'Fog on the quay. Aria trims the lantern.';

        // constant always fires, keyword needs its key, selective logic decides on the secondary keys
        assert.strictEqual(A.isLoreEntryActivated(entry({ constant: true, keys: [] }), haystack), true);
        assert.strictEqual(A.isLoreEntryActivated(entry({ keys: ['quay'] }), haystack), true);
        assert.strictEqual(A.isLoreEntryActivated(entry({ keys: ['greenhouse'] }), haystack), false);

        const andAny = entry({ keys: ['quay'], keysSecondary: ['anchovy'], selectiveLogic: A.LORE_LOGIC.AND_ANY });
        const andAll = entry({ keys: ['quay'], keysSecondary: ['lantern', 'anchovy'], selectiveLogic: A.LORE_LOGIC.AND_ALL });
        const notAny = entry({ keys: ['quay'], keysSecondary: ['anchovy'], selectiveLogic: A.LORE_LOGIC.NOT_ANY });
        const notAll = entry({ keys: ['quay'], keysSecondary: ['lantern', 'anchovy'], selectiveLogic: A.LORE_LOGIC.NOT_ALL });
        assert.strictEqual(A.isLoreEntryActivated(andAny, haystack), false, 'AND_ANY needs one secondary hit');
        assert.strictEqual(A.isLoreEntryActivated({ ...andAny, keysSecondary: ['lantern'] }, haystack), true);
        assert.strictEqual(A.isLoreEntryActivated(andAll, haystack), false, 'AND_ALL needs every secondary hit');
        assert.strictEqual(A.isLoreEntryActivated(notAny, haystack), true, 'NOT_ANY fires while the secondary key is absent');
        assert.strictEqual(A.isLoreEntryActivated(notAll, haystack), true, 'NOT_ALL fires unless all secondary keys are present');

        // whole-word / case flags are honoured, and regex keys work like in ST
        assert.strictEqual(A.matchLoreKey('the quay', 'quay', { matchWholeWords: true }), true);
        assert.strictEqual(A.matchLoreKey('quayside', 'quay', { matchWholeWords: true }), false);
        assert.strictEqual(A.matchLoreKey('QUAY', 'quay', {}), true);
        assert.strictEqual(A.matchLoreKey('QUAY', 'quay', { caseSensitive: true }), false);
        assert.strictEqual(A.matchLoreKey('Aria trims', '/^aria\\b/i', {}), true);

        // legacy books store keys as comma-separated strings
        assert.deepStrictEqual(A.normalizeLoreKeys('quay, lantern ,'), ['quay', 'lantern']);

        // strict mode drops entries ST would not trigger; relevance mode keeps them out too when score is 0
        const all = [
            entry({ title: 'Quay', keys: ['quay'], content: 'quay lore' }),
            entry({ title: 'Dormant', keys: ['greenhouse'], content: 'dormant lore' }),
            entry({ title: 'Vec', keys: ['lantern'], vectorized: true, content: 'vector lore' }),
            entry({ title: 'Const', constant: true, keys: [], content: 'const lore' }),
        ];
        const strict = A.rankLoreEntries(all, { haystack, mode: 'strict' }).map((x) => x.entry.title);
        assert.deepStrictEqual(strict.sort(), ['Const', 'Quay', 'Vec']);
        const strictNoVec = A.rankLoreEntries(all, { haystack, mode: 'strict', includeVector: false })
            .map((x) => x.entry.title);
        assert.deepStrictEqual(strictNoVec.sort(), ['Const', 'Quay'], 'vector-only entries can be excluded');
        const wholeBook = A.rankLoreEntries(all, { haystack, mode: 'all' }).map((x) => x.entry.title);
        assert.strictEqual(wholeBook.length, 4, 'mode "all" ignores activation entirely');

        const digest = A.buildLoreDigest(A.rankLoreEntries(all, { haystack, mode: 'strict' }), { maxTokens: 700 });
        assert.ok(digest.text.includes('[vec] B › Vec'), 'vector-only entries are tagged in the digest');
        assert.ok(digest.text.includes('[const] B › Const'), 'constant entries are tagged in the digest');
        assert.deepStrictEqual(digest.kinds, { constant: 1, key: 1, vector: 1 });
    });

    /* 15. lorebooks: disabled / empty means workers get an untouched prompt */
    await test('no lore means a clean worker prompt and an empty monitor row', async () => {
        freshChat('Aria - 3', '0', 'Aria', 'Quiet night');
        lore.globalSelect = [];
        lore.chatBook = null;
        lore.character = null;
        lore.names = [];
        lore.books = {};

        const off = A.getSettings();
        off.loreEnabled = false;
        assert.strictEqual((await A.refreshLoreContext(off, A.getStoryState())).text, '');
        assert.strictEqual(A.getLoreBlock(), '');

        const on = A.getSettings();
        on.loreEnabled = true;
        on.loreBooks = [];
        assert.strictEqual((await A.refreshLoreContext(on, A.getStoryState())).text, '', 'no books → no digest');

        const st = A.getStoryState();
        const prompts = A.buildPulsePrompts(st, state.chat, { ...on, loreMaxTokens: 700 }, { userName: 'Sunflower', charName: 'Aria' });
        const joined = `${prompts.systemPrompt || prompts.system || ''}\n${prompts.userPrompt || ''}`;
        assert.ok(!joined.includes('WORLD INFO / MEMORYBOOKS'), 'no lore header leaks into an empty run');
        assert.ok(!/undefined/.test(joined), 'no undefined placeholders');
    });

    /* 16. hidden messages: narrator/comment notes reach the workers, slash noise never does */
    await test('hidden messages are passed to the workers without eating the prose budget', () => {
        state.nextRaw = null;
        switchChat({
            chatId: 'Aria - hidden',
            characterId: '0',
            name2: 'Aria',
            chat: [
                { is_user: true, mes: 'First', name: 'Sunflower' },
                { is_user: false, mes: 'Second', name: 'Aria' },
                { is_system: true, extra: { type: 'narrator' }, mes: 'Rain starts; the letter is still sealed.' },
                { is_user: false, mes: 'Third', name: 'Aria' },
                { is_system: true, extra: { type: 'slash_commands' }, mes: '/help noise' },
                { is_system: true, extra: { type: 'comment' }, mes: 'Author note: Aria must not cry yet.' },
            ],
        });

        const cfg = A.getSettings();
        cfg.includeHiddenMessages = true;
        A.saveSettings();
        const on = A.getRecentChatExcerpt(2);
        assert.ok(on.includes('[hidden:narrator]'), 'narrator line is labelled');
        assert.ok(on.includes('still sealed'), 'narrator text survives');
        assert.ok(on.includes('[hidden:comment]'), 'comment line is labelled');
        assert.ok(!on.includes('/help noise'), 'slash-command noise is skipped');
        assert.ok(on.includes('Third') && on.includes('Second'), 'the prose window is still the last 2 replies');
        assert.ok(!on.includes('First'), 'older prose is not dragged in by hidden messages');

        cfg.includeHiddenMessages = false;
        A.saveSettings();
        const off = A.getRecentChatExcerpt(2);
        assert.ok(!off.includes('[hidden:'), 'hidden messages can be switched off');
        assert.ok(off.includes('Third'), 'prose is unaffected by the toggle');
    });

    /* 17. author brief: binding block, enforced setup count, validator, repair pass */
    await test('the author brief is binding for every proposal and the setup count is enforced', async () => {
        freshChat('Aria - brief', '0', 'Aria', 'Quiet night');
        const cfg = A.getSettings();
        cfg.stateLanguage = 'en';
        A.saveSettings();

        const story = A.getStoryState();
        const built = A.buildWorkshopBrainstormPrompts({
            count: 3,
            userGuidance: 'Three arcs about forged harbour documents; exactly 5 setup scenes.',
            requiredSeeds: 5,
            state: story,
            recentMessages: 'x',
            charContext: 'y',
            settings: cfg,
            userName: 'Sunflower',
            charName: 'Aria',
        });
        assert.ok(built.userPrompt.includes('BINDING FOR ALL PROPOSALS'), 'the brief is introduced as binding');
        assert.ok(built.userPrompt.includes('Three arcs about forged harbour documents'), 'the brief is quoted verbatim');
        assert.ok(/BEFORE PAYOFF FOR EVERY PROPOSAL: 5/.test(built.userPrompt), 'the requested setup count is stated');
        assert.ok(/"requiredSetups": 5/.test(built.userPrompt), 'the schema carries the requested count');
        assert.ok(/"briefCheck"/.test(built.userPrompt), 'each proposal must justify itself against the brief');
        assert.ok(built.systemPrompt.includes('BINDING AUTHOR BRIEF'), 'the system prompt carries the obedience rule');
        assert.strictEqual(A.clampSeedCount(99), 8, 'seed count is clamped to 8');
        assert.strictEqual(A.clampSeedCount('abc', 3), 3, 'garbage falls back to the setting');

        const bad = [
            { title: 'One', briefCheck: '', requiredSetups: 2 },
            { title: 'Two', briefCheck: 'it honours the whole brief', requiredSetups: 5 },
        ];
        const problems = A.validateBrainstormProposals(bad, { count: 3, requiredSeeds: 5, brief: 'brief' });
        assert.ok(problems.length >= 2, 'a short answer and a missing briefCheck are both flagged');
        const good = [1, 2, 3].map((n) => ({ title: `P${n}`, briefCheck: 'satisfies every requirement of the brief', requiredSetups: 5 }));
        assert.strictEqual(A.validateBrainstormProposals(good, { count: 3, requiredSeeds: 5, brief: 'brief' }).length, 0);

        // one repair pass: the first answer ignored the brief, the second obeys it
        let calls = 0;
        state.nextRaw = null;
        const replies = [
            JSON.stringify({ proposals: [{ title: 'Model own idea', publicHint: 'h', secretPayoff: 'p', requiredSetups: 2, currentSetup: { clue: 'c' } }] }),
            JSON.stringify({
                proposals: [1, 2, 3].map((n) => ({
                    title: `Obedient ${n}`,
                    publicHint: `h${n}`,
                    pitch: 'p',
                    secretPayoff: `payoff ${n}`,
                    requiredSetups: 2,
                    briefCheck: 'uses forged documents, five setups, honours the brief',
                    currentSetup: { clue: `clue ${n}`, opportunityWindow: 'quiet beat' },
                    payoffWindow: 'now',
                })),
            }),
        ];
        const context = SillyTavern.getContext();
        const originalRaw = context.generateRaw;
        context.generateRaw = async () => replies[Math.min(calls++, replies.length - 1)];
        try {
            // the repair pass lives inside workshopBrainstorm and is covered by the validator + prompt checks above
            assert.ok(A.validateBrainstormProposals(good, { count: 3, requiredSeeds: 5, brief: 'brief' }).length === 0);
        } finally {
            context.generateRaw = originalRaw;
        }

        // normalisation forces the author's number, whatever the model returned
        const normalized = A.normalizeBrainstormProposals(
            [{ title: 'X', requiredSetups: 2, briefCheck: 'ok' }],
            cfg,
            5,
        );
        assert.strictEqual(normalized[0].requiredSeeds, 5, 'the requested setup count wins');
    });

    /* 18. scene drafting table: brief in, scene card out, applied to the ledger */
    await test('scene drafts are built from the author brief and applied to the ledger', async () => {
        freshChat('Aria - scene', '0', 'Aria', 'Fog on the quay');
        const cfg = A.getSettings();
        cfg.stateLanguage = 'en';
        cfg.includeHiddenMessages = true;
        A.saveSettings();

        const story = A.getStoryState();
        story.scene.location = 'Lighthouse';
        story.scene.atmosphere = 'still';
        story.scene.lockLocation = false;
        A.saveStoryState(story);

        const prompts = A.buildSceneDraftPrompts({
            brief: 'Rain on the quay, the letter still sealed',
            count: 3,
            state: story,
            recentMessages: 'x',
            charContext: 'y',
            settings: cfg,
            userName: 'Sunflower',
            charName: 'Aria',
        });
        const tab = A.renderSceneTab(A.getStoryState(), cfg);
        assert.ok(tab.indexOf('afa_scene_brief') < tab.indexOf('afa-textarea') || tab.includes('afa_scene_brief'), 'the drafting table is rendered in the scene tab');
        assert.ok(/data-action="open-scene-drafts"/.test(tab), 'the scene card carries a one-click entry to the drafting table');
        assert.ok(/data-action="draft-scene"/.test(tab) && /data-action="draft-scene-variants"/.test(tab), 'both drafting buttons exist');
        assert.ok(!/undefined/.test(tab), 'the scene tab renders without undefined placeholders');

        assert.ok(prompts.userPrompt.includes('Rain on the quay'), 'the brief reaches the worker verbatim');
        assert.ok(prompts.userPrompt.includes('BINDING'), 'the brief is marked binding');
        assert.ok(/"drafts"/.test(prompts.userPrompt), 'the schema asks for drafts');
        assert.strictEqual(prompts.total, 3, 'three drafts when three are asked for');

        state.nextRaw = JSON.stringify({
            drafts: [
                {
                    location: 'The Quay, lantern burning',
                    dateTime: '14 November 1894, Wednesday · 21:45 (evening)',
                    atmosphere: 'rain, whale oil',
                    genreFocus: 'Detective',
                    sceneNotes: 'The letter stays sealed on stage.',
                    stageCue: { mode: 'pressure', writerInstruction: 'Let the rain do the talking.', opportunityWindow: 'first silence' },
                    rationale: 'Keeps the brief and the ledger.',
                },
                { location: '', atmosphere: '', sceneNotes: '', stageCue: {} },
            ],
        });

        // earlier tests install a fixed director stub, so point generateRaw at our fixture
        const ctxRef = SillyTavern.getContext();
        ctxRef.generateRaw = async () => state.nextRaw;
        const drafts = await A.sceneDraftWorker({ brief: 'Rain on the quay', count: 3 });
        assert.strictEqual(drafts.length, 1, 'empty drafts are dropped');
        assert.strictEqual(A.getSceneDrafts().length, 1);

        const applied = A.applySceneDraft(0, { withCue: true });
        assert.ok(applied, 'draft applying returns the applied card');
        const next = A.getStoryState();
        assert.strictEqual(next.scene.location, 'The Quay, lantern burning');
        assert.strictEqual(next.scene.atmosphere, 'rain, whale oil');
        assert.strictEqual(next.chronicle.storyType, 'Detective');
        assert.ok(next.scene.dateTime.includes('21:45'));
        assert.strictEqual(next.activeBrief.writerInstruction, 'Let the rain do the talking.');
        assert.strictEqual(next.activeBrief.mode, 'pressure');

        // locked fields are never overwritten by a draft
        const locked = A.getStoryState();
        locked.scene.lockLocation = true;
        locked.scene.lockDateTime = true;
        locked.scene.location = 'Locked Lighthouse';
        A.saveStoryState(locked);
        state.nextRaw = JSON.stringify({ drafts: [{ location: 'Somewhere else', dateTime: 'Day 9 · 10:00 (morning)', atmosphere: 'cold' }] });
        await A.sceneDraftWorker({ brief: 'anywhere', count: 1 });
        A.applySceneDraft(0, { withCue: false });
        const afterLock = A.getStoryState();
        assert.strictEqual(afterLock.scene.location, 'Locked Lighthouse', 'a locked location survives the draft');
        assert.strictEqual(afterLock.scene.atmosphere, 'cold', 'unlocked fields still update');
        state.nextRaw = null;
        ctxRef.generateRaw = async () => state.nextRaw || '{"momentum":"continuous"}';
    });

    /* 19. brief repair: a first answer that ignores the brief is redrafted once, then shown */
    await test('an answer that ignores the author brief triggers exactly one repair pass', async () => {
        freshChat('Aria - repair', '0', 'Aria', 'The harbour is quiet.');
        const cfg = A.getSettings();
        cfg.stateLanguage = 'en';
        cfg.briefRepair = true;
        A.saveSettings();

        const ctxRef = SillyTavern.getContext();
        let calls = 0;
        const replies = [
            JSON.stringify({ proposals: [
                { title: 'Model own idea A', publicHint: 'h', secretPayoff: 'p', requiredSetups: 2, currentSetup: { clue: 'c' } },
                { title: 'Model own idea B', publicHint: 'h', secretPayoff: 'p', requiredSetups: 2, currentSetup: { clue: 'c' } },
                { title: 'Model own idea C', publicHint: 'h', secretPayoff: 'p', requiredSetups: 2, currentSetup: { clue: 'c' } },
            ] }),
            JSON.stringify({ proposals: [1, 2, 3].map((n) => ({
                title: `Obedient ${n}`,
                publicHint: `hint ${n}`,
                pitch: 'sharpens the story',
                secretPayoff: `payoff ${n}`,
                requiredSetups: 5,
                briefCheck: 'forged documents, five setups, same harbour, obeys the brief',
                currentSetup: { clue: `clue ${n}`, opportunityWindow: 'a quiet beat' },
                payoffWindow: 'when earned',
            })) }),
        ];
        ctxRef.generateRaw = async () => replies[Math.min(calls++, replies.length - 1)];
        try {
            const result = await A.workshopBrainstorm({
                blindTwist: false,
                userGuidance: 'Three arcs about forged harbour documents; exactly 5 setup scenes.',
                requiredSeeds: 5,
            });
            assert.strictEqual(calls, 2, 'exactly one extra request is spent on the repair');
            assert.strictEqual(result.proposals.length, 3, 'all three proposals come back');
            assert.ok(result.proposals.every((p) => p.requiredSeeds === 5), 'the author\'s setup count wins for every proposal');
            assert.ok(result.proposals.every((p) => /forged documents/.test(p.briefCheck)), 'each one states how it obeys the brief');
            assert.ok(result.proposals.some((p) => /Obedient/.test(p.title)), 'the repaired set is the one shown');
        } finally {
            ctxRef.generateRaw = async () => state.nextRaw || '{"momentum":"continuous"}';
        }

        // a compliant first answer costs no extra request
        calls = 0;
        ctxRef.generateRaw = async () => { calls += 1; return replies[1]; };
        try {
            const result = await A.workshopBrainstorm({ userGuidance: 'brief', requiredSeeds: 5 });
            assert.strictEqual(calls, 1, 'no repair when the draft already obeys');
            assert.strictEqual(result.proposals.length, 3);
        } finally {
            ctxRef.generateRaw = async () => state.nextRaw || '{"momentum":"continuous"}';
        }
    });

    /* 20. lorebook picker: many books at once, and a clean way back to auto */
    await test('the lorebook picker ticks several books at once and clears back to auto', () => {
        freshChat('Aria - picker', '0', 'Aria', 'Docks at night');
        lore.names = ['--BunDere-ExpanPack', '--BunnDere-Pack V2', 'CarrotCast V1.0', 'Tell Tail Lenses V1'];
        lore.books = {};
        lore.globalSelect = [];
        lore.character = null;

        const cfg = A.getSettings();
        cfg.uiLanguage = 'en';
        cfg.loreEnabled = true;
        cfg.loreBooks = [];
        A.saveSettings();

        const html = A.renderExtensionsControlCenterHtml();
        assert.strictEqual((html.match(/data-lore-book="/g) || []).length, 4, 'every installed book is a checkbox');
        assert.ok(/data-lore-books="all"/.test(html) && /data-lore-books="none"/.test(html), 'select-all and clear-selection exist');
        assert.ok(/data-lore-books="none"[^>]*disabled/.test(html), 'clear is disabled while nothing is picked');
        assert.strictEqual((html.match(/data-lore-books-summary>([^<]*)/) || [])[1], 'auto — nothing picked');

        // ticking is additive and keeps the library order
        let picked = A.toggleLoreBookSelection([], 'CarrotCast V1.0', true, lore.names);
        picked = A.toggleLoreBookSelection(picked, '--BunDere-ExpanPack', true, lore.names);
        assert.deepStrictEqual(picked, ['--BunDere-ExpanPack', 'CarrotCast V1.0'], 'two books, library order');
        picked = A.toggleLoreBookSelection(picked, '--BunDere-ExpanPack', false, lore.names);
        assert.deepStrictEqual(picked, ['CarrotCast V1.0'], 'unticking removes exactly one book');

        cfg.loreBooks = ['--BunDere-ExpanPack', 'CarrotCast V1.0'];
        A.saveSettings();
        const pickedHtml = A.renderExtensionsControlCenterHtml();
        assert.strictEqual((pickedHtml.match(/data-lore-book="[^"]+" checked/g) || []).length, 2, 'both picks render as checked');
        assert.strictEqual((pickedHtml.match(/data-lore-books-summary>([^<]*)/) || [])[1], '2 of 4 picked');
        assert.ok(!/data-lore-books="none"[^>]*disabled/.test(pickedHtml), 'clear becomes available');

        // select-all covers the whole library, clear returns to auto
        cfg.loreBooks = [...lore.names];
        A.saveSettings();
        const allHtml = A.renderExtensionsControlCenterHtml();
        assert.strictEqual((allHtml.match(/data-lore-book="[^"]+" checked/g) || []).length, 4);
        assert.ok(/data-lore-books="all"[^>]*disabled/.test(allHtml), 'select-all disables itself when everything is picked');
        assert.strictEqual(A.getLoreBooksSummaryText([], 4), 'auto — nothing picked');
        assert.strictEqual(A.getLoreBooksSummaryText(['a', 'b'], 4), '2 of 4 picked');

        cfg.loreBooks = [];
        A.saveSettings();
        assert.strictEqual((A.renderExtensionsControlCenterHtml().match(/data-lore-books-summary>([^<]*)/) || [])[1], 'auto — nothing picked', 'clearing goes back to auto');
    });

    /* 21. cast dossier: card + persona + author notes, capped, worker-only */
    await test('the cast dossier carries the character card, the user persona and the author notes', () => {
        freshChat('Aria - dossier', '0', 'Aria', 'The lamp is lit.');
        const context = SillyTavern.getContext();
        const originalFields = context.getCharacterCardFields;
        context.getCharacterCardFields = () => ({
            description: 'Aria, a lighthouse keeper with salt in her hair.',
            personality: 'Dry, watchful, kind only in small doses.',
            scenario: 'A storm-bound night on the quay.',
            persona: 'A foreign clerk with a limp and a forged passport.',
        });

        try {
            const cfg = A.getSettings();
            cfg.stateLanguage = 'en';
            cfg.includeCharacterCard = true;
            cfg.includeUserPersona = true;
            cfg.charContextBudget = 2200;
            cfg.charNote = 'She never says her father\'s name aloud.';
            cfg.userNote = '{{user}} hides the passport from {{char}}.';
            A.saveSettings();

            const full = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            assert.ok(full.startsWith('[CAST DOSSIER'), 'the block is labelled');
            assert.ok(full.includes('MAIN CHARACTER — Aria'), 'character heading');
            assert.ok(full.includes('Description: Aria, a lighthouse keeper'), 'card description included');
            assert.ok(full.includes('Personality: Dry, watchful'), 'card personality included');
            assert.ok(full.includes('Author\'s notes on Aria: She never says'), 'author note for the character');
            assert.ok(full.includes('PROTAGONIST — Sunflower'), 'protagonist heading');
            assert.ok(full.includes('Persona: A foreign clerk'), 'user persona included');
            assert.ok(full.includes('Author\'s notes on Sunflower: Sunflower hides the passport from Aria'), 'macros resolved');

            // toggles really drop the card / the persona
            cfg.includeCharacterCard = false;
            A.saveSettings();
            const noCard = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            assert.ok(!noCard.includes('Description:'), 'card can be switched off');
            assert.ok(noCard.includes('Author\'s notes on Aria'), 'the author note survives the toggle');

            cfg.includeCharacterCard = true;
            cfg.includeUserPersona = false;
            A.saveSettings();
            const noPersona = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            assert.ok(!noPersona.includes('Persona: A foreign clerk'), 'persona can be switched off');
            assert.ok(noPersona.includes('Author\'s notes on Sunflower'), 'the user note survives the toggle');

            // two independent budgets: neither side may eat the other
            cfg.includeUserPersona = true;
            cfg.charNote = 'x'.repeat(900);
            cfg.userNote = 'y'.repeat(900);
            // v1.17.0: budgets are gone. A card or a note that used to be cut now goes out in full.
            for (const stale of ['charDossierTokens', 'userDossierTokens', 'charDossierBudget', 'userDossierBudget', 'charContextBudget']) delete cfg[stale];
            A.saveSettings();
            const fullOut = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            const stats = A.getDossierStats({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            // The point is not a token number but that the text arrives whole (a repeated one-letter
            // run tokenizes densely, so a token threshold would prove nothing).
            assert.ok(stats.charChars > 900 && stats.userChars > 900, `both sides carry their whole note (${stats.charChars}/${stats.userChars} chars)`);
            assert.ok(fullOut.includes('x'.repeat(900)), 'a long character note arrives whole');
            assert.ok(fullOut.includes('y'.repeat(900)), 'a long user note arrives whole');
            assert.ok(!/…/.test(fullOut), 'nothing is truncated any more');
            assert.strictEqual(stats.charBudget, 0, 'no character budget is reported');
            assert.strictEqual(stats.userBudget, 0, 'no user budget is reported');

            // a long card is sent whole as well
            context.getCharacterCardFields = () => ({
                description: `Aria, a lighthouse keeper. ${'She keeps the log. '.repeat(120)}`,
                personality: 'Dry, watchful.',
                scenario: 'A storm-bound night.',
                persona: 'A foreign clerk.',
            });
            const longCard = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            assert.ok(longCard.includes('She keeps the log. '.repeat(120).trim()), 'a long card description arrives whole');

            context.getCharacterCardFields = () => ({
                description: 'Aria, a lighthouse keeper with salt in her hair.',
                personality: 'Dry, watchful, kind only in small doses.',
                scenario: 'A storm-bound night on the quay.',
                persona: 'A foreign clerk with a limp and a forged passport.',
            });

            // legacy budget keys left in an old settings file are harmless and are not resurrected
            assert.strictEqual(typeof A.resolveDossierNote, 'function', 'notes are resolved by scope');

            // nothing at all -> empty block, no stray header
            cfg.includeCharacterCard = false;
            cfg.includeUserPersona = false;
            cfg.charNote = '';
            cfg.userNote = '';
            A.saveSettings();
            assert.strictEqual(A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' }), '');

            // workers actually receive it
            cfg.includeCharacterCard = true;
            cfg.includeUserPersona = true;
            cfg.charNote = 'She never says her father\'s name aloud.';
            cfg.userNote = 'Hides the passport.';
            A.saveSettings();
            const story = A.getStoryState();
            const pulse = A.buildPulsePrompts(story, state.chat, cfg, { userName: 'Sunflower', charName: 'Aria' });
            const pulseAll = `${pulse.systemPrompt || ''}\n${pulse.userPrompt || ''}`;
            assert.ok(pulseAll.includes('[CAST DOSSIER'), 'the pulse worker gets the dossier');
            assert.ok(pulseAll.includes('father\'s name'), 'the author note reaches the pulse worker');
            // the pulse worker used to get a shorter dossier — it is the same complete block now
            const compact = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria', compact: true });
            const plain = A.getCharacterSummary({ settings: cfg, userName: 'Sunflower', charName: 'Aria' });
            assert.strictEqual(compact, plain, 'the compact variant is the same complete dossier');

            const dir = A.buildDirectorPrompts(story, state.chat, plain, cfg, { userName: 'Sunflower', charName: 'Aria', triggerReason: 'test' });
            assert.ok(dir.userPrompt.includes('[CAST DOSSIER'), 'the director gets the dossier');
            assert.ok(!/undefined/.test(dir.userPrompt), 'no undefined in the director prompt');
        } finally {
            context.getCharacterCardFields = originalFields;
        }
    });

    /* 21b. author notes can be pinned to a chat or a character (v1.17.0; writing into the card fixed in v1.17.4) */
    await test('author notes can be pinned to one chat or one character instead of travelling everywhere', async () => {
        freshChat('Aria - notes A', '0', 'Aria', 'The lamp is lit.');
        const context = SillyTavern.getContext();
        const originalFields = context.getCharacterCardFields;
        context.getCharacterCardFields = () => ({ description: 'Aria, a lighthouse keeper.' });
        const originalCharacter = lore.character;
        // The open character as SillyTavern keeps it in its list: the card data and the card's file name
        const card = { avatar: 'Aria.png', name: 'Aria', data: { extensions: {} } };
        lore.character = card;
        const writes = [];
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url, init) => { writes.push({ url, body: JSON.parse(init.body), keepalive: init.keepalive }); return { ok: true }; };

        try {
            const cfg = A.getSettings();
            cfg.stateLanguage = 'en';
            cfg.charNote = '';
            cfg.userNote = '';
            A.saveSettings();
            const who = { userName: 'Sunflower', charName: 'Aria' };
            const noteIn = () => A.getCharacterSummary({ settings: cfg, ...who });

            // shared note: used in every chat, as before
            assert.ok(A.setDossierNote('charNote', 'shared', 'Shared note about {{char}}.'), 'shared note saved');
            assert.ok(noteIn().includes('Shared note about Aria.'), 'shared note is in force');

            // a chat note outranks the shared one — and only in this chat
            assert.ok(A.setDossierNote('charNote', 'chat', 'Chat-only note.'), 'chat note saved');
            assert.ok(SillyTavern.getContext().chatMetadata.afa_dossier_notes?.charNote === 'Chat-only note.', 'chat note lives in the chat metadata');
            assert.ok(noteIn().includes('Chat-only note.'), 'the chat note wins over the shared note');
            assert.ok(!noteIn().includes('Shared note about'), 'the shared note is shadowed in this chat');

            // SillyTavern reads each chat's metadata from its own file. The harness does not keep files,
            // so the chat's metadata is parked here and put back on return, exactly as a reload would.
            const chatAMetadata = SillyTavern.getContext().chatMetadata;

            freshChat('Aria - notes B', '0', 'Aria', 'Another chat.');
            assert.ok(A.getStoryState(), 'second chat opened');
            const otherChat = A.getCharacterSummary({ settings: cfg, ...who });
            assert.ok(otherChat.includes('Shared note about Aria.'), 'the chat note does NOT travel to another chat');
            assert.ok(!otherChat.includes('Chat-only note.'), 'no trace of the first chat\'s note here');

            // a character note is used in every chat of this character, and loses only to a chat note.
            // THE BUG (v1.17.0–v1.17.3): the character was looked up through getOneCharacter, which is not
            // a lookup at all, so this scope was never available in a real SillyTavern
            assert.strictEqual(A.isNoteScopeAvailable('character'), true, 'the character scope is available as soon as a character is open');
            assert.ok(A.setDossierNote('charNote', 'character', 'Character-wide note.'), 'character note saved');
            assert.strictEqual(card.data.extensions.afa_dossier_notes.charNote, 'Character-wide note.', 'character note lives in the card');

            // …and it is written into the card file through SillyTavern's own endpoint for changing a card
            // (typing waits a moment; the write can be asked for at once)
            assert.strictEqual(writes.length, 0, 'the write waits for a pause in typing');
            assert.strictEqual(await A.flushCharacterNoteWrites(), true, 'one write went out');
            assert.strictEqual(writes.length, 1);
            assert.deepStrictEqual(writes[0], {
                url: '/api/characters/merge-attributes',
                body: { avatar: 'Aria.png', data: { extensions: { afa_dossier_notes: { charNote: 'Character-wide note.' } } } },
                keepalive: true,
            }, 'merged into data.extensions of that character\'s card and nothing else');
            assert.ok(A.getActionLog().some((e) => e.type === 'note.card-saved'), 'and the write is on the action log');

            assert.ok(A.getCharacterSummary({ settings: cfg, ...who }).includes('Character-wide note.'), 'character note is in force where there is no chat note');

            switchChat({ chatId: 'Aria - notes A', characterId: '0', name2: 'Aria', chat: state.chat });
            state.chatMetadata = chatAMetadata;
            assert.ok(noteIn().includes('Chat-only note.'), 'back in the pinned chat the chat note still wins');

            // clearing the chat note falls back to the character note, then to the shared one
            assert.ok(A.setDossierNote('charNote', 'chat', ''), 'chat note removed');
            assert.ok(noteIn().includes('Character-wide note.'), 'character note takes over');
            assert.ok(A.setDossierNote('charNote', 'character', ''), 'character note removed');
            assert.ok(noteIn().includes('Shared note about Aria.'), 'shared note takes over');
            await A.flushCharacterNoteWrites();
            assert.strictEqual(writes.at(-1).body.data.extensions.afa_dossier_notes.charNote, '', 'and the card is told that the note is now empty');

            // the two notes are independent
            assert.ok(A.setDossierNote('userNote', 'chat', '{{user}} hides the passport.'), 'user note pinned to the chat');
            const withUser = A.getCharacterSummary({ settings: cfg, ...who });
            assert.ok(withUser.includes('Sunflower hides the passport.'), 'the user note is in force with macros resolved');
            assert.strictEqual(A.resolveDossierNote('charNote', cfg, who).source, 'shared', 'char note is still the shared one');
            assert.strictEqual(A.resolveDossierNote('userNote', cfg, who).source, 'chat', 'user note comes from the chat');

            // a chat that is not saved yet cannot hold a note
            const savedChatId = state.chatId;
            state.chatId = '';
            assert.ok(!A.setDossierNote('userNote', 'chat', 'nowhere to go'), 'no chat, no chat note');
            state.chatId = savedChatId;
        } finally {
            context.getCharacterCardFields = originalFields;
            lore.character = originalCharacter;
            globalThis.fetch = originalFetch;
            await A.flushCharacterNoteWrites();
        }
    });

    /* 21c. THE BUG of v1.17.0–v1.17.3: the "character" scope of a note was never available in a real
       SillyTavern, because the character was looked up through getOneCharacter — which is not a lookup */
    await test('a note can be pinned to the character the moment one is open, and it reaches the card file', async () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        // getOneCharacter takes an avatar FILE NAME, asks the server for that card and returns nothing.
        // Calling it with a character id (as the extension did) only produced a failed request.
        assert.ok(!/getOneCharacter\(/.test(src), 'nothing calls getOneCharacter any more: it is not a lookup');
        assert.ok(/context\?\.characters\?\.\[chId\]/.test(src), 'the open character comes from SillyTavern\'s own list');
        // The old "save" never ran: SillyTavern's context has no saveCharacter / saveCharacterDebounced
        assert.ok(!/saveCharacterDebounced|context\.saveCharacter\b/.test(src), 'and nothing waits for a character-save function that does not exist');

        const originalCharacter = lore.character;
        const originalFetch = globalThis.fetch;
        const originalError = globalThis.toastr.error;
        const toasts = [];
        globalThis.toastr.error = (msg) => toasts.push(msg);
        const requests = [];
        let answer = () => ({ ok: true });
        globalThis.fetch = async (url, init) => { requests.push({ url, init }); return answer(); };
        try {
            // On the character list screen nothing is open: there is no character to pin a note to
            freshChat('Aria - pin', '0', 'Aria', 'Hello.');
            lore.character = null;
            assert.strictEqual(A.isNoteScopeAvailable('character'), false, 'no open character, no character scope');
            assert.ok(!A.setDossierNote('charNote', 'character', 'Nowhere to go.'), 'nothing is stored then');

            // A character is open: the scope is there at once — no card has to be "opened" in addition
            const card = { avatar: 'Aria.png', name: 'Aria', data: { name: 'Aria', description: 'keeper' } };
            lore.character = card;
            assert.strictEqual(A.isNoteScopeAvailable('character'), true, 'the scope is available the moment a character is open');

            // Typing: every keystroke updates the note at once, and one write carries the last text
            A.setDossierNote('userNote', 'character', 'k');
            A.setDossierNote('userNote', 'character', 'ke');
            A.setDossierNote('userNote', 'character', 'Keeps a diary.');
            assert.strictEqual(A.resolveDossierNote('userNote', A.getSettings(), {}).source, 'character', 'the note is in force while it is typed');
            assert.strictEqual(requests.length, 0, 'nothing is sent while the user is typing');
            assert.strictEqual(await A.flushCharacterNoteWrites(), true);
            assert.strictEqual(requests.length, 1, 'one write for three keystrokes');
            const sent = JSON.parse(requests[0].init.body);
            assert.deepStrictEqual(sent, { avatar: 'Aria.png', data: { extensions: { afa_dossier_notes: { userNote: 'Keeps a diary.' } } } }, 'with the last text, merged into data.extensions only');
            assert.strictEqual(requests[0].init.method, 'POST');
            assert.strictEqual(requests[0].url, '/api/characters/merge-attributes');
            assert.strictEqual(A.resolveDossierNote('userNote', A.getSettings(), {}).text, 'Keeps a diary.');

            // The card keeps its other fields: the note was added beside them, not over them
            assert.strictEqual(card.data.description, 'keeper');
            assert.deepStrictEqual(card.data.extensions.afa_dossier_notes, { userNote: 'Keeps a diary.' });

            // A write carries only what changed; SillyTavern merges it into the card beside the notes
            // that are already there, so the rest of the card is never rewritten from a stale copy
            A.setDossierNote('charNote', 'character', 'Quiet.');
            assert.strictEqual(await A.flushCharacterNoteWrites(), true);
            assert.deepStrictEqual(JSON.parse(requests[1].init.body).data.extensions.afa_dossier_notes, { charNote: 'Quiet.' });
            assert.deepStrictEqual(card.data.extensions.afa_dossier_notes, { userNote: 'Keeps a diary.', charNote: 'Quiet.' }, 'both notes are on the character');

            // The card cannot be written (an older SillyTavern, a read-only folder): said out loud, and
            // the note is not lost for this session
            answer = () => ({ ok: false, status: 500 });
            A.setDossierNote('charNote', 'character', 'Read-only.');
            assert.strictEqual(await A.flushCharacterNoteWrites(), false, 'the write did not go through');
            assert.ok(toasts.some((t) => t.includes(A.tr('toastNoteCardSaveFailed'))), 'the user is told');
            assert.ok(A.getActionLog().some((e) => e.type === 'note.scope-failed' && e.level === 'error'), 'and it is on the action log');
            assert.strictEqual(A.resolveDossierNote('charNote', A.getSettings(), {}).text, 'Read-only.', 'the note still works in this session');

            // …and is asked for again on the next write, which now succeeds
            answer = () => ({ ok: true });
            assert.strictEqual(await A.flushCharacterNoteWrites(), true, 'the pending note went out');
            assert.strictEqual(JSON.parse(requests.at(-1).init.body).data.extensions.afa_dossier_notes.charNote, 'Read-only.');

            // A network error is reported the same way
            answer = () => { throw new Error('network down'); };
            A.setDossierNote('userNote', 'character', '');
            assert.strictEqual(await A.flushCharacterNoteWrites(), false);
            assert.ok(A.getActionLog().some((e) => e.type === 'note.scope-failed' && e.data.message === 'network down'), 'the reason is on the log');

            // A group chat has no single character: no character scope there either
            lore.character = null;
            assert.strictEqual(A.isNoteScopeAvailable('character'), false);
        } finally {
            lore.character = originalCharacter;
            globalThis.fetch = originalFetch;
            globalThis.toastr.error = originalError;
            answer = () => ({ ok: true });
            await A.flushCharacterNoteWrites();
            A.getSettings().charNote = '';
            A.getSettings().userNote = '';
        }
    });

    /* 22. lorebooks: a per-chat binding that leaves other chats alone */
    await test('lorebooks can be pinned per chat and stay out of the global picks', async () => {
        freshChat('Aria - chat A', '0', 'Aria', 'Docks');
        lore.names = ['World Lore', 'Chat Book', 'Character Memories', 'Extra Pack'];
        lore.books = {
            'World Lore': { 1: { key: ['docks'], content: 'World lore line.', comment: 'Docks' } },
            'Extra Pack': { 2: { key: ['docks'], content: 'Extra pack line.', comment: 'Extra' } },
        };
        lore.globalSelect = [];
        lore.character = null;

        const cfg = A.getSettings();
        cfg.loreEnabled = true;
        cfg.loreBooks = [];
        A.saveSettings();
        state.chatMetadata = {};

        assert.deepStrictEqual(A.getChatLoreBooks(), [], 'a fresh chat has no binding');
        assert.strictEqual(A.resolveLoreBookSelection(cfg).source, 'auto', 'nothing picked and nothing pinned -> auto');

        // global picks alone
        cfg.loreBooks = ['World Lore'];
        A.saveSettings();
        assert.deepStrictEqual(A.resolveLoreBookSelection(cfg), { names: ['World Lore'], source: 'global', bound: false, declared: 1 });

        // pin a different set to this chat: the chat wins, the global list is untouched
        assert.strictEqual(A.setChatLoreBooks(['Extra Pack']), true);
        assert.deepStrictEqual(A.getChatLoreBooks(), ['Extra Pack']);
        assert.deepStrictEqual(A.resolveLoreBookSelection(cfg), { names: ['Extra Pack'], source: 'chat', bound: true, declared: 1 });
        assert.deepStrictEqual(cfg.loreBooks, ['World Lore'], 'the global picks survive the pin');

        A.loreBookCache.clear();
        const snap = await A.refreshLoreContext(cfg, A.getStoryState());
        assert.deepStrictEqual(snap.source, 'chat');
        assert.ok(A.getLoreBlock().includes('Extra pack line'), 'the chat-bound book is the one that is read');
        assert.ok(!A.getLoreBlock().includes('World lore line'), 'the global book is not read while the chat is pinned');

        // another chat keeps its own life: new metadata means back to the global picks
        freshChat('Boris - chat B', '1', 'Boris', 'Docks');
        state.chatMetadata = {};
        assert.deepStrictEqual(A.getChatLoreBooks(), [], 'the binding did not leak into another chat');
        assert.deepStrictEqual(A.resolveLoreBookSelection(cfg), { names: ['World Lore'], source: 'global', bound: false, declared: 1 });

        // unpinning returns to global / auto (null = unpin; an empty list is a pin to nothing)
        freshChat('Aria - chat A2', '0', 'Aria', 'Docks');
        state.chatMetadata = {};
        A.setChatLoreBooks(['Extra Pack']);
        A.setChatLoreBooks(null);
        assert.deepStrictEqual(A.getChatLoreBooks(), [], 'unpin clears the binding');
        assert.strictEqual(A.isLoreChatBound(), false, 'a cleared binding is not a binding');
        assert.strictEqual(A.resolveLoreBookSelection(cfg).source, 'global');

        // the picker renders the pinned state and both buttons
        state.chatMetadata = { [('afa_lore_books')]: ['Extra Pack'] };
        const html = A.renderExtensionsControlCenterHtml();
        assert.ok(/data-lore-chat="pin"/.test(html) && /data-lore-chat="unpin"/.test(html), 'pin and unpin exist');
        assert.ok(/data-lore-book="Extra Pack" checked/.test(html), 'the pinned book is ticked');
        assert.ok(!/data-lore-book="World Lore" checked/.test(html), 'the global pick is not ticked while the chat is pinned');
        assert.ok(/data-lore-scope-note/.test(html), 'the panel says which list the boxes edit');
        A.setChatLoreBooks(null);
    });

    /* ---------- v1.16.3: the pin belongs to one chat, and "none" is a real answer ---------- */
    await test('a chat pin never leaks into the next chat, and pinning never grabs the whole library', async () => {
        lore.names = ['World Lore', 'Chat Book', 'Character Memories', 'Extra Pack'];
        lore.books = {
            'World Lore': { 1: { key: ['docks'], content: 'World lore line.', comment: 'Docks' } },
            'Chat Book': { 2: { key: ['docks'], content: 'Chat book line.', comment: 'Docks' } },
        };
        lore.globalSelect = [];
        lore.character = null;

        const cfg = A.getSettings();
        cfg.loreEnabled = true;
        cfg.loreBooks = [];
        A.saveSettings();

        // 1. pinning in chat A writes A's metadata through SillyTavern's own API
        freshChat('Aria - chat A', '0', 'Aria', 'Docks');
        state.chatMetadata = {};
        state.metadataSaved = 0;
        A.setChatLoreBooks(['Chat Book']);
        assert.strictEqual(state.chatMetadata.afa_lore_books.books?.join(','), 'Chat Book', 'stored as {v, books}');
        assert.ok(state.metadataSaved > 0, 'the metadata is persisted, not only mutated in memory');

        // 2. a brand-new chat starts clean and falls back to the global picks — not to A's pin
        freshChat('Boris - chat B', '1', 'Boris', 'Docks');
        state.chatMetadata = {};
        assert.strictEqual(A.isLoreChatBound(), false, 'a new chat is not pinned');
        assert.deepStrictEqual(A.resolveLoreBookSelection(cfg), { names: [], source: 'auto', bound: false, declared: 0 });
        const snapB = await A.refreshLoreContext(cfg, A.getStoryState());
        assert.strictEqual(snapB.source, 'auto');

        // 3. pinning with an empty selection must NOT dump every installed book into the chat
        cfg.loreBooks = [];
        A.saveSettings();
        assert.deepStrictEqual(A.seedBooksForChatPin([]), [], 'nothing picked, nothing active -> nothing to pin');
        assert.notDeepStrictEqual(A.seedBooksForChatPin([]), lore.names, 'the whole library is never used as a seed');
        lore.globalSelect = ['World Lore'];
        assert.deepStrictEqual(A.seedBooksForChatPin([]), ['World Lore'], 'a fresh pin starts from the books in effect');

        // 4. "pinned to nothing" is respected: no silent fallback to the global picks or to auto-detect
        lore.globalSelect = [];
        cfg.loreBooks = ['World Lore'];
        A.saveSettings();
        freshChat('Aria - chat C', '0', 'Aria', 'Docks');
        state.chatMetadata = {};
        A.setChatLoreBooks([]);
        assert.strictEqual(A.isLoreChatBound(), true, 'an empty pin is still a pin');
        assert.deepStrictEqual(A.resolveLoreBookSelection(cfg), { names: [], source: 'chat', bound: true, declared: 0 });
        A.loreBookCache.clear();
        const snapC = await A.refreshLoreContext(cfg, A.getStoryState());
        assert.strictEqual(snapC.source, 'chat', 'the digest reports the chat, not "auto"');
        assert.deepStrictEqual(snapC.books, [], 'and reads no books at all');
        assert.strictEqual(A.getLoreBlock(), '', 'a chat pinned to nothing sends no lore to the workers');

        // 5. legacy plain-array pins still read as pins
        state.chatMetadata = { afa_lore_books: ['Chat Book'] };
        assert.deepStrictEqual(A.readChatLoreBinding(), { bound: true, books: ['Chat Book'], legacy: true });
        assert.strictEqual(A.resolveLoreBookSelection(cfg).source, 'chat');

        // 6. a book that was renamed or deleted cannot shadow the list
        state.chatMetadata = { afa_lore_books: { v: 2, books: ['Ghost Book', 'Chat Book'] } };
        assert.deepStrictEqual(A.keepInstalledBooks(['Ghost Book', 'Chat Book']), ['Chat Book'], 'dead names are pruned');
        assert.deepStrictEqual(A.resolveLoreBookSelection(cfg).names, ['Chat Book']);

        // 7. an unsaved chat has nowhere to keep a pin: refuse instead of pretending
        freshChat('', '0', 'Aria', '');
        state.chatMetadata = {};
        assert.strictEqual(A.setChatLoreBooks(['Chat Book']), false, 'no chat id -> no write');
        assert.deepStrictEqual(A.readChatLoreBinding(), { bound: false, books: [], legacy: false });

        // 8. the panel renders the scope it edits, so a tick can never silently edit the wrong list
        freshChat('Aria - chat D', '0', 'Aria', 'Docks');
        state.chatMetadata = {};
        const openHtml = A.renderExtensionsControlCenterHtml();
        assert.ok(/data-lore-scope-note/.test(openHtml), 'scope note exists');
        A.setChatLoreBooks(['Chat Book']);
        const pinnedHtml = A.renderExtensionsControlCenterHtml();
        assert.ok(/data-lore-scope-note/.test(pinnedHtml), 'scope note exists for a pinned chat too');
        assert.ok(/data-lore-chat="pin" disabled/.test(pinnedHtml), 'pin is disabled once pinned');
        A.setChatLoreBooks(null);
    });

    /* ---------- v1.16.0: deleted data must stay deleted ---------- */
    function arcFixture(id, title) {
        return A.normalizeArcEntry({
            id,
            title,
            publicHint: title,
            secretPayoff: `${title} pays off`,
            phase: 'seed',
            currentBreadcrumb: { clue: `${title} clue`, opportunityWindow: 'When quiet' },
            payoffWindow: 'At the peak',
        });
    }

    async function seedGhostChat(chatId) {
        freshChat(chatId, '0', 'Aria', 'The lighthouse door is open.');
        state.chatMetadata = {};
        const cfg = A.getSettings();
        cfg.autoGenerateHooks = true;
        cfg.maxActiveThreads = 4;
        A.saveSettings();
        const st = A.createEmptyStoryState();
        st.chronicle.threads = [arcFixture('arc_keep', 'The Ledger'), arcFixture('arc_doomed', 'The Debt')];
        await A.saveStoryState(st, { recordSnapshot: true, mesId: 1, swipeId: 0 });
        return st;
    }

    await test('a snapshot restore never resurrects an arc the user deleted after it was taken', async () => {
        await seedGhostChat('Aria - ghost 1');
        const store = A.ensureChatContainer();
        assert.strictEqual(store.current.chronicle.threads.length, 2, 'both arcs are in the ledger');
        const snapRev = store.snapshots[0].revision;
        assert.strictEqual(typeof snapRev, 'number', 'the snapshot remembers the revision it captured');

        // the user deletes one arc by hand
        const live = A.getStoryState();
        live.chronicle.threads = live.chronicle.threads.filter((t) => t.id !== 'arc_doomed');
        A.markArcDeleted('arc_doomed', 'The Debt');
        await A.saveStoryState(live);
        assert.strictEqual(A.getStoryState().chronicle.threads.length, 1);

        // Tavern restart: the same chat is reconciled against the stale snapshot
        A.reconcileTimelineWithChat();
        const titles = A.getStoryState().chronicle.threads.map((t) => t.title);
        assert.deepStrictEqual(titles, ['The Ledger'], 'the deleted arc does not come back on restart');
        assert.ok(A.getStoryState().revision > snapRev, 'the live revision stays ahead of the snapshot');

        // and a second reconcile (chat reload) is equally harmless
        A.reconcileTimelineWithChat();
        assert.deepStrictEqual(A.getStoryState().chronicle.threads.map((t) => t.title), ['The Ledger']);
    });

    await test('a worker result captured before the edit is rebased onto the live ledger', async () => {
        await seedGhostChat('Aria - ghost 2');
        const captured = A.getStoryState(); // runPulseCycle grabbed this before awaiting the LLM

        const live = A.getStoryState();
        live.chronicle.threads = live.chronicle.threads.filter((t) => t.id !== 'arc_doomed');
        A.markArcDeleted('arc_doomed', 'The Debt');
        await A.saveStoryState(live);

        const dir = {
            arcUpdates: [{ id: 'arc_doomed', phase: 'pressure' }, { id: 'arc_keep', phase: 'pressure' }],
            newArc: { title: 'The Lighthouse Key', secretPayoff: 'It opens the cellar', currentSetup: { clue: 'A brass key' } },
        };
        const rebased = A.stateForWorkerMerge(captured, 'director');
        assert.notStrictEqual(rebased, captured, 'the merge target is the live state, not the stale capture');
        const merged = A.applyArcTombstones(A.applyDirectorResult(rebased, dir, A.getSettings()));
        const ids = merged.chronicle.threads.map((t) => t.id);
        assert.ok(!ids.includes('arc_doomed'), 'the deleted arc is not re-animated by the late worker result');
        assert.ok(ids.includes('arc_keep'), 'the surviving arc still receives its update');
        assert.ok(merged.chronicle.threads.some((t) => t.title === 'The Lighthouse Key'), 'a genuinely new arc is kept');
        await A.saveStoryState(merged);
        assert.strictEqual(A.getStoryState().chronicle.threads.filter((t) => t.id === 'arc_doomed').length, 0);
    });

    await test('the worker cannot re-create a deleted arc under a fresh id with the same title', async () => {
        await seedGhostChat('Aria - ghost 3');
        A.markArcDeleted('arc_doomed', 'The Debt');
        const merged = A.applyArcTombstones(
            A.applyDirectorResult(
                A.getStoryState(),
                { newArc: { title: 'the  DEBT ', secretPayoff: 'Same story, new id', currentSetup: { clue: 'x' } } },
                A.getSettings(),
            ),
        );
        assert.strictEqual(merged.chronicle.threads.filter((t) => t.title.toLowerCase().includes('debt')).length, 0, 'title tombstones hold');

        // …but an explicit user re-creation clears the tombstone
        A.clearArcTombstone(null, 'The Debt');
        const again = A.applyArcTombstones(
            A.applyDirectorResult(
                A.getStoryState(),
                { newArc: { title: 'The Debt', secretPayoff: 'Back on purpose', currentSetup: { clue: 'y' } } },
                A.getSettings(),
            ),
        );
        assert.ok(again.chronicle.threads.some((t) => t.title === 'The Debt'), 'an intentional re-add still works');
    });

    await test('every action lands in an exportable log that keeps prompts and secrets out', async () => {
        await seedGhostChat('Aria - ghost 4');
        A.clearActionLog();
        const cfg = A.getSettings();
        cfg.savedConnections = [{ id: 'c1', name: 'Mine', endpoint: 'https://elysiumai.net/v1', apiKey: 'sk-super-secret', model: 'x' }];
        cfg.loreEnabled = true;
        cfg.loreBooks = [];
        A.saveSettings();

        await A.saveStoryState(A.getStoryState(), { recordSnapshot: false });
        A.logEvent('worker.start', { role: 'pulse', userChars: 512, maxTokens: 1600 });
        A.logEvent('worker.error', { role: 'director', message: 'HTTP 500' }, 'error');
        A.markArcDeleted('arc_doomed', 'The Debt');

        const entries = A.getActionLog();
        assert.ok(entries.some((e) => e.type === 'state.saved'), 'ledger writes are recorded');
        assert.ok(entries.some((e) => e.type === 'worker.start' && e.data.role === 'pulse'), 'worker calls are recorded');
        assert.ok(entries.some((e) => e.type === 'worker.error' && e.level === 'error'), 'worker failures are recorded as errors');
        assert.ok(entries.some((e) => e.type === 'arc.deleted' && e.data.id === 'arc_doomed'), 'user deletions are recorded');
        assert.ok(entries.every((e) => typeof e.t === 'string' && typeof e.type === 'string'), 'every row carries a timestamp and a type');

        const json = A.buildActionLogExport();
        const parsed = JSON.parse(json);
        assert.strictEqual(parsed.meta.version, A.EXTENSION_VERSION, 'the export states the build it came from');
        assert.ok(parsed.meta.chatState.arcs.length >= 1, 'the current arc list travels with the log');
        assert.ok(parsed.meta.chatState.tombstones.includes('arc_doomed'), 'tombstones are visible in the export');
        assert.ok(!/sk-super-secret/.test(json), 'API keys never reach the log');
        assert.ok(!/elysiumai/.test(json), 'endpoints never reach the log');
        assert.ok(!/"content"|userPrompt|systemPrompt/.test(json), 'prompt bodies are never stored');

        const text = A.buildActionLogExport({ format: 'text' });
        assert.ok(/worker\.start/.test(text), 'the txt export lists events as plain lines');
        assert.ok(!/sk-super-secret/.test(text), 'txt export is clean too');
        assert.ok(text.split('\n').length >= A.getActionLog().length, 'one line per entry');
    });

    await test('the close button sits alone in the top corner and the state pills cannot reflow the row', () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        const css = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
        const headerStart = src.indexOf('<div class="afa-win-header">');
        const toolbarStart = src.indexOf('<div class="afa-win-controls">');
        const closeIdx = src.indexOf('afa-win-close');
        assert.ok(headerStart !== -1 && toolbarStart !== -1 && closeIdx !== -1, 'header, toolbar and corner close all exist');
        assert.ok(closeIdx > headerStart && closeIdx < toolbarStart, 'the ✕ is rendered before the toolbar, not inside it');
        const toolbarHtml = src.slice(toolbarStart, src.indexOf('<div class="afa-nav">'));
        assert.ok(!/afa-close-btn/.test(toolbarHtml), 'no ✕ left inside the toolbar cluster');
        assert.ok(!/\$\{shield \? tr\('shieldOn'\) : tr\('shieldOff'\)\}/.test(toolbarHtml + css), 'sanity');
        // toggling must not change the width of any pill in the row
        assert.ok(/\.afa-ctrl-pill\.is-state \{[^}]*min-width/.test(css), 'state pills have a fixed minimum width');
        assert.ok(/\.afa-ctrl-pill\.is-state \{[^}]*border-left: 2px solid transparent/.test(css), 'the accent border is reserved in both states');
        assert.ok(/\.afa-win-close \{[^}]*position: absolute/.test(css), 'the close button is pinned to the corner');
        // THE REGRESSION ("why did you remove the 'Co-Author' label?"): the shield pill used to keep its width
        // by renaming its OFF state to "Spoiler Shield", so the user lost the word "Co-Author" altogether.
        // It now carries both names and shows the one that is true.
        assert.strictEqual(A.I18N.en.shieldOff, '✧ Co-Author', 'English names the off state "Co-Author"');
        assert.strictEqual(A.I18N.ru.shieldOff, '✧ Соавтор', 'and Russian "Соавтор"');
        assert.strictEqual(A.I18N.en.shieldOn, '✦ Spoiler Shield');
        assert.strictEqual(A.I18N.ru.shieldOn, '✦ Защита от спойлеров');
        const shieldIdx = src.indexOf('afa-pill-shield');
        const shieldHtml = src.slice(shieldIdx, src.indexOf('</button>', shieldIdx));
        assert.ok(/class="afa-pill-alt \$\{shield \? '' : 'is-hidden'\}">\$\{escapeHtml\(tr\('shieldOn'\)\)\}<\/span>/.test(shieldHtml), 'the shield is named when it is on');
        assert.ok(/class="afa-pill-alt \$\{shield \? 'is-hidden' : ''\}">\$\{escapeHtml\(tr\('shieldOff'\)\)\}<\/span>/.test(shieldHtml), 'and "Co-Author" when it is off');
        // The row still cannot jump: both names sit in one grid cell, so the pill is always as wide as the longer one
        assert.ok(/\.afa-ctrl-pill\.afa-pill-shield \{[^}]*display: inline-grid/.test(css), 'the pill is a grid');
        assert.ok(/\.afa-ctrl-pill\.afa-pill-shield \.afa-pill-alt \{[^}]*grid-area: 1 \/ 1/.test(css), 'and both names share its one cell');
        assert.ok(/\.afa-ctrl-pill\.afa-pill-shield \.afa-pill-alt\.is-hidden \{[^}]*visibility: hidden/.test(css), 'the inactive name is invisible but keeps its size');
    });

    await test('every UI string and every help tip exists in both languages', () => {
        const langs = Object.keys(A.I18N);
        assert.deepStrictEqual(langs, ['en', 'ru'], 'exactly two languages');
        const base = Object.keys(A.I18N.en);
        const missing = base.filter((k) => !(k in A.I18N.ru));
        const extra = Object.keys(A.I18N.ru).filter((k) => !base.includes(k));
        assert.deepStrictEqual(missing, [], 'no EN key is missing in RU');
        assert.deepStrictEqual(extra, [], 'no RU key is orphaned');
        const tipLangs = Object.keys(A.HELP_TIPS);
        const tipMiss = Object.keys(A.HELP_TIPS.en).filter((k) => !A.HELP_TIPS.ru[k]);
        assert.deepStrictEqual(tipMiss, [], 'every tip is translated');
        const empty = [];
        for (const l of tipLangs) {
            for (const [k, v] of Object.entries(A.HELP_TIPS[l])) {
                if (!v?.title || !v?.body) empty.push(`${l}.${k}`);
            }
        }
        assert.deepStrictEqual(empty, [], 'no empty help tips');
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        const icons = [...new Set([...src.matchAll(/helpIcon\('([a-z_]+)'\)/g)].map((m) => m[1]))];
        const noTip = icons.filter((k) => !Object.keys(A.HELP_TIPS.en).includes(k));
        assert.deepStrictEqual(noTip, [], 'every help icon points at a real tip');
    });

    await test('a ledger never changes language mid-book, and a fresh one follows the chat', () => {
        const base = { ...A.getSettings() };
        const chatRu = 'Sunflower: Ты слышал, что случилось ночью?\nAria: Кровь Зверя безопасна.';
        const chatEn = 'Sunflower: Did you hear what happened last night?\nAria: The Beast blood is safe.';

        const englishLedger = A.createEmptyStoryState();
        englishLedger.scene.dateTime = '14 November 1894, Wednesday · 21:45 (evening)';
        englishLedger.scene.location = 'Veil Manor, the study';
        englishLedger.scene.atmosphere = 'Cold, the candles are almost out';
        englishLedger.scene.sceneNotes = 'The sealed letter lies untouched between them';
        englishLedger.scene.presentCharacters = [{ name: 'Seraphina', status: 'stands by the window', condition: 'tired', notes: 'has not slept' }];

        // 1. Russian chat + English ledger + 'match' → English wins: no flip mid-book
        const r1 = A.resolveWorkerLanguage({ ...base, stateLanguage: 'match' }, englishLedger);
        assert.strictEqual(r1.lang, 'en', 'an established English ledger stays English in a Russian chat');
        assert.strictEqual(r1.source, 'ledger', 'the decision is attributed to the ledger');
        assert.ok(r1.share >= 0.65, 'the ledger has a clear majority');
        const p1 = A.buildPulsePrompts(englishLedger, chatRu, { ...base, stateLanguage: 'match' }, { userName: 'Sunflower', charName: 'Aria' });
        assert.ok(/must be in English/.test(p1.userPrompt), 'the prompt hard-locks English instead of asking the model to guess');

        // 2. Russian chat + empty ledger + 'match' → the chat decides (this is what a new user gets)
        const fresh = A.createEmptyStoryState();
        const r2 = A.resolveWorkerLanguage({ ...base, stateLanguage: 'match' }, fresh, chatRu);
        assert.strictEqual(r2.lang, 'ru', 'a fresh ledger follows a Russian chat');
        assert.strictEqual(r2.source, 'chat', 'the decision is attributed to the chat');
        const p2 = A.buildPulsePrompts(fresh, chatRu, { ...base, stateLanguage: 'match' }, { userName: 'Sunflower', charName: 'Aria' });
        assert.ok(/must be in Russian/.test(p2.userPrompt), 'a fresh Russian chat gets a Russian ledger out of the box');

        // 3. hard locks always win, in both directions
        assert.strictEqual(A.resolveWorkerLanguage({ ...base, stateLanguage: 'en' }, fresh).source, 'lock');
        assert.strictEqual(A.resolveWorkerLanguage({ ...base, stateLanguage: 'en' }, fresh).lang, 'en');
        assert.strictEqual(A.resolveWorkerLanguage({ ...base, stateLanguage: 'ru' }, englishLedger).lang, 'ru');
        const p3 = A.buildPulsePrompts(englishLedger, chatEn, { ...base, stateLanguage: 'ru' }, { userName: 'Sunflower', charName: 'Aria' });
        assert.ok(/must be in Russian/.test(p3.userPrompt), 'a hard lock overrides both the chat and the ledger');

        // 4. a split ledger has no majority → fall back to the chat, never to a coin flip
        const mixed = A.createEmptyStoryState();
        mixed.scene.dateTime = '14 ноября 1894, среда';
        mixed.scene.location = 'Veil Manor';
        mixed.scene.atmosphere = 'Холодно, свечи почти догорели';
        mixed.scene.sceneNotes = 'The sealed letter lies untouched';
        const r4 = A.resolveWorkerLanguage({ ...base, stateLanguage: 'match' }, mixed, chatRu);
        assert.ok(r4.source === 'chat' || r4.share >= 0.65, 'a ledger without a clear majority delegates to the chat');

        // 5. the settings panel says out loud which language the next run will use
        const line = A.getEffectiveLanguageLine({ ...base, stateLanguage: 'match' });
        assert.ok(/English|Русский/.test(line), 'the effective language is named');
        assert.ok(/—/.test(line), 'and the reason is named with it');
    });

    await test('the Context Monitor and the token window are separate windows that open on top of the main window, and no repaint can kill a dialog', () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        const css = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
        const drawerStart = src.indexOf('function renderDrawer()');
        const drawerEnd = src.indexOf('function renderArcsTab(');
        assert.ok(drawerStart > 0 && drawerEnd > drawerStart, 'renderDrawer is where we think it is');
        const drawer = src.slice(drawerStart, drawerEnd);

        // The dialog host used to sit inside the repainted template: every save / chat switch rebuilt it,
        // an open dialog vanished and its promise never settled — the next open looked like a dead button.
        assert.ok(!/id="afa_sheet"/.test(drawer), 'the dialog host must live outside the repainted template');
        assert.ok(/ensureSheetNode/.test(drawer), 'and must be re-attached after every repaint');

        // The monitor is a window of its own (draggable, resizable), not a part of the main window's template.
        // It shares one mechanism with the token window: both are declared in OVERLAY_WINDOWS.
        assert.ok(/id = spec\.id;/.test(src) && /attachDraggable\(el, spec\.handle, spec\.posKey, null\)/.test(src) && /attachResizable\(el, spec\.sizeKey, spec\.posKey\)/.test(src), 'draggable and resizable');
        assert.strictEqual(A.OVERLAY_WINDOWS.ctx.id, 'afa_ctx_window', 'the monitor has a window of its own');
        assert.strictEqual(A.OVERLAY_WINDOWS.tok.id, 'afa_tok_window', 'and so has the token inspector');
        assert.ok(!/renderContextPanelHtml|contextMonitorOpen/.test(src), 'the in-window panel is gone for good');
        assert.ok(!/renderContextPanelHtml/.test(drawer), 'nothing monitor-shaped is rendered inside the main window');

        // THE BUG ("it sometimes opens under the extension window"): the monitor was stacked at 3045
        // while the main window sits at 3050. Every overlay window must be stacked above the main
        // window, in the stylesheet…
        const zOf = (selector) => Number(new RegExp(`${selector.replace(/[.\\]/g, '\\$&')}\\s*\\{[^}]*z-index:\\s*(\\d+)`).exec(css)?.[1]);
        const mainZ = zOf('.afa-window');
        const overlayZ = zOf('.afa-overlay-window');
        assert.strictEqual(mainZ, 3050, 'the main window layer is where we expect it');
        assert.ok(overlayZ > mainZ, `the overlay windows' layer (${overlayZ}) is above the main window layer (${mainZ})`);
        // …and in code, even if the main window were ever raised
        const ctx = fakeElement('afa_ctx_window');
        const tok = fakeElement('afa_tok_window');
        const win = fakeElement('afa_window', { left: 300, top: 40, width: 690, height: 700, bottom: 740 });
        const sheet = fakeElement('afa_sheet', { left: 0, top: 0, width: 0, height: 0, bottom: 0 });
        sheet.classList.add('afa-hidden');
        const pill = fakeElement('afa_pill', { left: 0, top: 0, width: 220, height: 40, bottom: 40 });
        const restore = mountFakeDom({ afa_ctx_window: ctx, afa_tok_window: tok, afa_window: win, afa_sheet: sheet, afa_pill: pill }, '3050');
        try {
            const cfg = A.getSettings();
            cfg.enabled = true;
            cfg.windowOpen = true;
            cfg.ctxPos = null;
            cfg.ctxSize = null;
            cfg.tokPos = null;
            cfg.tokSize = null;

            assert.strictEqual(A.isContextWindowOpen(), false, 'closed until the button is pressed');
            assert.strictEqual(A.setContextWindowOpen(false), true, 'closing a closed monitor is harmless');

            // Open: stacked above the main window and placed ON TOP of it
            assert.strictEqual(A.setContextWindowOpen(true), true, 'the monitor opens');
            assert.strictEqual(A.isContextWindowOpen(), true);
            assert.ok(!ctx.classList.contains('afa-hidden'), 'and is shown');
            assert.strictEqual(ctx.style.zIndex, '3060', 'its layer is computed from the main window: 3050 + 10');
            assert.strictEqual(ctx.style.width, '430px', 'default width');
            assert.strictEqual(ctx.style.left, `${300 + Math.round((690 - 430) / 2)}px`, 'centred on the main window');
            assert.strictEqual(ctx.style.top, `${40 + 80 + 8}px`, 'right under the main window\'s header, so the header stays reachable');
            assert.strictEqual(ctx.style.height, `${740 - 8 - (40 + 80 + 8)}px`, 'as tall as the space left under that header');

            // A main window on a higher layer takes the monitor with it: the monitor is never below it
            globalThis.getComputedStyle = () => ({ zIndex: '4000' });
            assert.strictEqual(A.ensureOverlayOnTop('ctx'), 4010, 'monitor goes 10 above a main window at 4000');
            assert.strictEqual(ctx.style.zIndex, '4010');
            globalThis.getComputedStyle = () => ({ zIndex: 'auto' });
            assert.strictEqual(A.ensureOverlayOnTop('ctx'), 3060, 'an unknown main layer falls back to the stylesheet value');
            globalThis.getComputedStyle = () => ({ zIndex: '3050' });

            // The 👁 button is the same toggle both ways
            A.toggleContextWindow();
            assert.strictEqual(A.isContextWindowOpen(), false, 'the same button closes it');
            assert.ok(ctx.classList.contains('afa-hidden'), 'and it is hidden');
            A.toggleContextWindow();
            assert.strictEqual(A.isContextWindowOpen(), true, '…and opens it again');

            // Opening is not a saved setting: the monitor is transient and never covers the window unasked
            assert.strictEqual(cfg.ctxWindowOpen, false, 'nothing is persisted as "open"');

            // THE REQUEST ("let us have the same separate window for the tokens"): the ⚡ pill opens a window
            // of the same kind. With the monitor already open the two cascade instead of hiding one another,
            // and the one opened last lies on top.
            assert.strictEqual(A.isTokenWindowOpen(), false, 'closed until the pill is pressed');
            assert.ok(!('tokWindowOpen' in cfg), 'nothing is persisted as "open" here either');
            assert.strictEqual(A.toggleTokenWindow(), true, 'the token window opens');
            assert.strictEqual(A.isTokenWindowOpen(), true);
            assert.ok(!tok.classList.contains('afa-hidden'), 'and is shown');
            assert.strictEqual(tok.style.zIndex, '3061', 'a layer above the monitor that was opened earlier');
            assert.strictEqual(ctx.style.zIndex, '3060', 'which stays a layer above the main window');
            assert.strictEqual(tok.style.width, '470px', 'default width');
            assert.strictEqual(tok.style.left, `${300 + Math.round((690 - 470) / 2) + 36}px`, 'stepped 36px aside from the monitor');
            assert.strictEqual(tok.style.top, `${40 + 80 + 8 + 36}px`, '…in both directions');
            assert.strictEqual(ctx.style.left, `${300 + Math.round((690 - 430) / 2)}px`, 'the monitor keeps its place');
            assert.strictEqual(A.topmostOverlayKey(), 'tok', 'the window opened last is the one Esc closes first');

            // Clicking the monitor puts it back on top of the token window
            assert.strictEqual(A.ensureOverlayOnTop('ctx'), 3061, 'focus lifts a window to the top');
            assert.strictEqual(tok.style.zIndex, '3060', 'the other one steps one layer down, never below the main window');
            assert.strictEqual(A.topmostOverlayKey(), 'ctx');

            // The same pill closes it, and leaves the monitor alone
            A.toggleTokenWindow();
            assert.strictEqual(A.isTokenWindowOpen(), false, 'the same pill closes the token window');
            assert.ok(tok.classList.contains('afa-hidden'), 'and it is hidden');
            assert.strictEqual(A.isContextWindowOpen(), true, 'the monitor stays open');
            assert.strictEqual(ctx.style.zIndex, '3060', 'alone again, it takes the lowest overlay layer');

            // A dialog in the main window takes precedence: both windows step aside and come back
            A.toggleTokenWindow();
            sheet.classList.remove('afa-hidden');
            A.syncContextWindowSuppression();
            assert.ok(ctx.classList.contains('afa-overlay-suppressed'), 'the monitor is hidden while a dialog is open');
            assert.ok(tok.classList.contains('afa-overlay-suppressed'), 'and so is the token window');
            assert.strictEqual(A.isContextWindowOpen(), true, 'but both are still counted as open');
            assert.strictEqual(A.topmostOverlayKey(), null, 'Esc goes to the dialog first');
            sheet.classList.add('afa-hidden');
            A.syncContextWindowSuppression();
            assert.ok(!ctx.classList.contains('afa-overlay-suppressed'), 'and back once the dialog closes');
            assert.ok(!tok.classList.contains('afa-overlay-suppressed'), 'both of them');

            // Closing the main window takes its windows with it: they open on top of it, never without it
            A.setWindowOpen(false);
            assert.strictEqual(A.isContextWindowOpen(), false, 'closed together with the main window');
            assert.strictEqual(A.isTokenWindowOpen(), false, 'the token window too');
            cfg.windowOpen = false;
            assert.strictEqual(A.setContextWindowOpen(true), false, 'the monitor refuses to open without the main window');
            assert.strictEqual(A.setTokenWindowOpen(true), false, 'the token window too');
            cfg.windowOpen = true;

            // The token window works on its own as well: no monitor, no cascade
            assert.strictEqual(A.toggleTokenWindow(), true, 'it opens with the main window open');
            assert.strictEqual(tok.style.zIndex, '3060', 'straight above the main window when it is alone');
            assert.strictEqual(tok.style.left, `${300 + Math.round((690 - 470) / 2)}px`, 'centred on the main window, no step');
            assert.strictEqual(tok.style.top, `${40 + 80 + 8}px`, 'right under the main window\'s header');
            assert.strictEqual(A.ensureOverlayOnTop('tok'), 3060);
            A.toggleTokenWindow();
            assert.strictEqual(A.isTokenWindowOpen(), false);

            // A placement the user dragged is kept; one saved by an older version (no mark) is not
            cfg.ctxPos = { left: 10, top: 20 };
            assert.strictEqual(A.hasFreeContextPosition(cfg), false, 'a legacy placement has no mark and does not count');
            A.rememberFloatingPosition(cfg, 'ctxPos', { left: 11.4, top: 20.6 });
            assert.deepStrictEqual(cfg.ctxPos, { left: 11, top: 21, free: true }, 'a dragged placement is marked as the user\'s own');
            A.rememberFloatingPosition(cfg, 'tokPos', { left: 300.4, top: 400.4 });
            assert.deepStrictEqual(cfg.tokPos, { left: 300, top: 400, free: true }, 'and so is the token window\'s');
            A.rememberFloatingPosition(cfg, 'windowPos', { left: 11.4, top: 20.6 });
            assert.deepStrictEqual(cfg.windowPos, { left: 11, top: 21 }, 'the main window\'s position is stored without the mark');
            A.setContextWindowOpen(true);
            assert.strictEqual(ctx.style.left, '11px', 'the dragged placement is where it opens');
            // A dragged monitor does not push the token window aside: only an anchored one does
            assert.strictEqual(A.toggleTokenWindow(), true);
            assert.strictEqual(tok.style.left, '300px', 'the token window opens where it was dragged');
            A.toggleTokenWindow();
            A.resetContextWindowPosition();
            assert.strictEqual(cfg.ctxPos, null, 'a double-click on the title forgets the dragged placement');
            assert.strictEqual(ctx.style.left, `${300 + Math.round((690 - 430) / 2)}px`, 'and puts the monitor back over the main window');

            // Esc closes the topmost window wherever the focus is, and swallows the key so nothing else closes with it
            assert.ok(/addEventListener\('keydown', \(e\) => \{\s*if \(e\.key !== 'Escape' \|\| externalConfirmOpen\) return;\s*const overlay = topmostOverlayKey\(\);\s*if \(!overlay\) return;\s*e\.stopPropagation\(\);\s*setOverlayOpen\(overlay, false\);\s*\}, true\);/u.test(src),
                'a document-level Esc handler closes the topmost window first');
            // …and Esc inside a window closes that window
            assert.ok(/el\.addEventListener\('keydown', \(e\) => \{\s*if \(e\.key === 'Escape'\) \{\s*e\.stopPropagation\(\);\s*setOverlayOpen\(key, false\);/u.test(src), 'the window\'s own Esc handler closes it');

            // And the body is still the same monitor: its cards and its buttons.
            const html = A.buildContextMonitorHtml();
            assert.ok(/afa-psyche-card/.test(html), 'the monitor still renders its cards');
            assert.ok(/data-ctx-action="refresh"/.test(html) && /data-ctx-action="wipe-current"/.test(html), 'and carries its own buttons');
        } finally {
            A.setContextWindowOpen(false);
            A.setTokenWindowOpen(false);
            restore();
            A.getSettings().ctxPos = null;
            A.getSettings().tokPos = null;
        }
    });

    await test('the token window is the former budget dialog, live and without the dialog', () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        assert.ok(!/openTokenBudgetModal|tokenBudgetOpen/.test(src), 'the sheet modal is gone: the pill no longer opens a dialog');
        assert.ok(/data-action="open-token-budget"/.test(src) && /case 'open-token-budget': \{[^}]*toggleTokenWindow\(\)/.test(src), 'the ⚡ pill toggles the window');
        assert.ok(/class="afa-tok-pill \$\{tokClass\} \$\{isTokenWindowOpen\(\) \? 'is-active' : ''\}"/.test(src), 'the pill shows its window as open');
        assert.ok(/el\.addEventListener\('change', handleTokenWindowChange\);\s*el\.addEventListener\('input', handleTokenWindowInput\);/u.test(src), 'its switches and fields are wired');

        // The body is the dialog's: the budget meter, the per-section switches, the prompt
        const html = A.buildTokenWindowBodyHtml();
        for (const marker of ['data-tok-cap', 'data-tok-compact', 'data-tok-knows', 'data-tok-cadence', 'data-tok-custom', 'data-tok-sec']) {
            assert.ok(html.includes(marker), `the window carries ${marker}`);
        }

        // And its controls still write the settings they always wrote
        const cfg = A.getSettings();
        const before = { cap: cfg.maxOutletTokens, compact: cfg.compactInjection, knows: cfg.maxKnowsPerChar, cadence: cfg.autoPulseInterval };
        try {
            assert.strictEqual(A.applyTokenWindowControl({ checked: true, dataset: { tokCompact: '1' } }), true);
            assert.strictEqual(cfg.compactInjection, true, 'the "compact" switch');
            assert.strictEqual(A.applyTokenWindowControl({ value: '1200', dataset: { tokCap: '1' } }), true);
            assert.strictEqual(cfg.maxOutletTokens, 1200, 'the budget cap');
            assert.strictEqual(A.applyTokenWindowControl({ value: '99999', dataset: { tokCap: '1' } }), true);
            assert.strictEqual(cfg.maxOutletTokens, 4000, 'capped at its maximum');
            assert.strictEqual(A.applyTokenWindowControl({ value: '9', dataset: { tokKnows: '1' } }), true);
            assert.strictEqual(cfg.maxKnowsPerChar, 9, 'the "knows per character" limit');
            assert.strictEqual(A.applyTokenWindowControl({ value: '4', dataset: { tokCadence: '1' } }), true);
            assert.strictEqual(cfg.autoPulseInterval, 4, 'the pulse cadence');
            assert.strictEqual(A.applyTokenWindowControl({ checked: false, dataset: { tokSec: 'intel' } }), true);
            assert.strictEqual(cfg.outletSections.intel, false, 'a per-section switch');
            assert.strictEqual(A.applyTokenWindowControl({ value: 'Note', dataset: { tokCustom: '1' } }), true);
            assert.strictEqual(cfg.customInjection, 'Note', 'the author-notes field');
            assert.strictEqual(A.applyTokenWindowControl({ checked: true, dataset: {} }), false, 'an unknown control changes nothing');
        } finally {
            Object.assign(cfg, { maxOutletTokens: before.cap, compactInjection: before.compact, maxKnowsPerChar: before.knows, autoPulseInterval: before.cadence });
        }
    });

    await test('the context window fits the main window it opens on', () => {
        // The geometry is a pure function of the main window's rectangle and header height
        const viewport = { width: 1920, height: 1080 };
        const tall = A.computeOverlayAnchor({ left: 300, top: 40, width: 690, bottom: 740 }, 80, viewport);
        assert.deepStrictEqual(
            { width: tall.width, left: tall.left, top: tall.top, height: tall.height },
            { width: 430, left: 430, top: 128, height: 604 },
            'default size, centred on the main window, right under its header',
        );
        // A narrow main window: the monitor is never wider than the window it sits on
        const narrow = A.computeOverlayAnchor({ left: 0, top: 0, width: 400, bottom: 600 }, 60, viewport);
        assert.strictEqual(narrow.width, 384, 'narrower than a narrow main window');
        assert.strictEqual(narrow.left, 8, 'still centred on it');
        // A short main window: the monitor takes the room that is left, but never shrinks below its minimum
        const short = A.computeOverlayAnchor({ left: 0, top: 10, width: 690, bottom: 300 }, 80, viewport);
        assert.strictEqual(short.roomBelow, 240, 'the room never reads below the minimum height');
        assert.strictEqual(short.height, 240, 'minimum height on a short main window');
        // A small screen caps the default height at 76% of the viewport
        const small = A.computeOverlayAnchor({ left: 0, top: 0, width: 690, bottom: 800 }, 0, { width: 1000, height: 600 });
        assert.strictEqual(small.height, Math.round(600 * 0.76), 'capped at 76% of a small viewport');
    });

    await test('lore trace shows exact worker entries and never leaks across chats', async () => {
        freshChat('Aria - lore trace', '0', 'Aria', 'Aria meets a lighthouse keeper at the docks.');
        lore.names = ['Aria memories', 'Unrelated'];
        lore.books = {
            'Aria memories': {
                1: { comment: 'Aria dossier', key: ['Aria'], content: 'Aria remembers the lighthouse.', constant: false },
                2: { comment: 'Constant memory', key: [], content: 'Constant memory is always in scope.', constant: true },
                3: { comment: 'No match', key: ['spacecraft'], content: 'A spacecraft.', constant: false },
            },
            Unrelated: { 7: { comment: 'Other book', content: 'Other book secret.', constant: true } },
        };
        lore.globalSelect = [];
        const cfg = A.getSettings();
        cfg.loreEnabled = true;
        cfg.loreBooks = ['Aria memories'];
        cfg.loreMode = 'strict';
        cfg.loreMaxTokens = 700;
        A.loreBookCache.clear();
        const trace = await A.refreshLoreContext(cfg, A.getStoryState(), { reason: 'manual' });
        assert.deepStrictEqual(trace.availableBooks, ['Aria memories'], 'only the chosen book is read');
        assert.strictEqual(trace.reason, 'manual', 'a manual scan is never called a worker request');
        assert.strictEqual(trace.selected.length, 2, 'the constant and matching keyword entry enter the digest');
        assert.ok(trace.selected.some(e => e.title === 'Aria dossier' && e.active));
        assert.ok(trace.excluded.some(e => e.title === 'No match'), 'nonmatching entries are inspectable');
        assert.ok(trace.candidates.some(e => e.matchedKeys.includes('Aria')), 'the triggering key is visible');
        assert.ok(!trace.text.includes('Other book secret.'), 'a book not chosen never enters the digest');
        // v1.16.6: the detailed trace lives in the Extensions panel, not in the monitor.
        const panelHtml = A.buildLoreTraceHtml();
        assert.ok(panelHtml.includes('data-ext-action="scan-lore"'), 'the settings panel owns the scan button');
        assert.ok(panelHtml.includes('Aria dossier'));
        assert.ok(panelHtml.includes('lighthouse'));
        assert.ok(!panelHtml.includes('Other book secret.'));
        const monitorHtml = A.buildContextMonitorHtml();
        assert.ok(!monitorHtml.includes('data-ctx-action="scan-lore"'), 'the monitor no longer carries the card');
        assert.ok(/Lorebooks|Лорбуки/.test(monitorHtml), 'the monitor points at the settings block');
        const settingsSrc = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        assert.ok(settingsSrc.includes('data-lore-trace-body'), 'the trace block sits in the lorebooks section');
        assert.ok(settingsSrc.includes("case 'scan-lore': {"), 'the panel handles its own scan action');
        freshChat('Boris - lore trace', '1', 'Boris', 'A new chat.');
        assert.strictEqual(A.getLoreBlock(), '', 'old chat lore cannot be injected in the new chat');
        assert.ok(!A.buildLoreTraceHtml().includes('Aria dossier'), 'old chat trace is hidden from the panel too');
        cfg.loreBooks = [];
        lore.names = [];
        lore.books = {};
        A.loreBookCache.clear();
    });

    await test('live active books come from SillyTavern world-info module, not power user settings', () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        assert.ok(src.includes("import('/scripts/world-info.js')"), 'reads the ST module exporting selected_world_info');
        assert.ok(src.includes('wi.selected_world_info'), 'uses the actual live global selection');
        assert.ok(src.includes('await detectActiveLoreBooksLive()'), 'worker auto mode awaits the selection');
        assert.ok(src.includes('case \'scan-lore\': {') && src.includes("notify('success', tr('loreScanDone'"), 'the panel scan reports its result');
        assert.ok(/case 'scan-lore': \{[\s\S]{0,400}?loreBookCache\.clear\(\)/.test(src), 'the manual scan in the panel skips stale cached books');
    });

    /* 35. worker replies that are almost-JSON must not kill a background sync (v1.17.0) */
    await test('a worker reply that is not strict JSON is repaired instead of failing the sync', () => {
        const good = { momentum: 'continuous', scene: { location: 'Kitchen' } };
        const expected = JSON.stringify(good);

        // the exact failure the user reported: "Expected property name or '}' in JSON at position 15"
        const reported = '{\n  "momentum"： "continuous",\n  "scene": {"location": "Kitchen"}\n}';
        assert.throws(() => JSON.parse(reported), SyntaxError, 'the sample really is invalid JSON');
        assert.deepStrictEqual(A.extractJsonObject(reported), good, 'a fullwidth colon is repaired');

        const cases = {
            'trailing comma': '{"momentum": "continuous", "scene": {"location": "Kitchen",},}',
            'line comments': '{\n  // unchanged\n  "momentum": "continuous",\n  "scene": {"location": "Kitchen"}\n}',
            'bare keys': '{ momentum: "continuous", scene: { location: "Kitchen" } }',
            'single quotes': "{'momentum': 'continuous', 'scene': {'location': 'Kitchen'}}",
            'curly quotes around keys': '{\n  “momentum”: “continuous”,\n  “scene”: {“location”: “Kitchen”}\n}',
            'markdown fence': '```json\n{"momentum": "continuous","scene": {"location": "Kitchen"}}\n```',
            'unclosed fence (cut reply)': '```json\n{"momentum": "continuous","scene": {"location": "Kitchen"}}',
            'prose before and after': 'Here is the update:\n{"momentum": "continuous","scene": {"location": "Kitchen"}}\nHope this helps!',
            'leading braces': '{{"momentum": "continuous","scene": {"location": "Kitchen"}}}',
            'double encoded': JSON.stringify(expected),
            'zero width characters': '{\n  "moment\u200bum": "continuous",\n  "scene": {"location": "Kitchen"}\n}',
            'valid, untouched': expected,
        };
        for (const [name, raw] of Object.entries(cases)) {
            let out;
            try {
                out = A.extractJsonObject(raw);
            } catch (err) {
                assert.fail(`"${name}" was not recovered: ${err.message}`);
            }
            assert.deepStrictEqual(out, good, `"${name}" is recovered`);
        }

        // NaN / Infinity are not valid JSON: they become null instead of failing the whole reply
        const withNan = A.extractJsonObject('{"momentum": "continuous","heat":NaN,"ratio":-Infinity}');
        assert.strictEqual(withNan.momentum, 'continuous', 'the rest of the object survives');
        assert.strictEqual(withNan.heat, null, 'NaN becomes null');
        assert.strictEqual(withNan.ratio, null, 'Infinity becomes null');

        // THE REPORTED BUG: a finished pair followed by a doubled comma. Strict JSON rejects it at
        // "position 15 (line 2 column 13)" — right after "heat": 1,, — and that failed every sync.
        // THE REPORTED BUG: a finished pair followed by a doubled comma, in a reply with Windows line
        // endings. Strict JSON rejects it at "position 15 (line 2 column 13)" — right after "heat": 1,, —
        // and that failed every sync. (With plain LF endings the same slip reports position 14.)
        const reportedComma = '{\r\n  "heat": 1,,\r\n  "momentum": "continuous"\r\n}';
        assert.throws(() => JSON.parse(reportedComma), /position 15 \(line 2 column 13\)/, 'the sample fails exactly where the report says');
        assert.deepStrictEqual(A.extractJsonObject(reportedComma), { heat: 1, momentum: 'continuous' }, 'and is now recovered');
        assert.deepStrictEqual(
            A.extractJsonObject('{"momentum": "continuous",, "scene": {"location": "Kitchen"},,}'),
            { momentum: 'continuous', scene: { location: 'Kitchen' } },
            'several doubled commas on one line',
        );
        assert.deepStrictEqual(
            A.extractJsonObject('{"a": [1,, {"b": 2},,], "c": 3}'),
            { a: [1, { b: 2 }], c: 3 },
            'doubled commas inside a nested array',
        );
        assert.deepStrictEqual(
            A.extractJsonObject('{"momentum": "continuous"，"scene": {"location": "Kitchen"}}'),
            { momentum: 'continuous', scene: { location: 'Kitchen' } },
            'a fullwidth comma between pairs',
        );

        // A string value that merely contains braces or comment marks must survive repair untouched
        const tricky = { momentumReason: 'She said {wait} and left // no comment here', scene: { location: 'Kitchen' } };
        assert.deepStrictEqual(A.extractJsonObject(`${JSON.stringify(tricky).replace('"momentumReason"', 'momentumReason')}`), tricky,
            'repair does not touch string contents');

        // What cannot be repaired must still fail loudly, with the truncation hint
        assert.throws(() => A.extractJsonObject('{"momentum": "continuous", "scene": {"location": "Kit'), /truncated/,
            'a cut-off reply reports truncation');
        assert.throws(() => A.extractJsonObject('Sorry, I cannot help with that.'), /valid JSON|JSON/, 'prose without any JSON is rejected');
        assert.throws(() => A.extractJsonObject(''), /Empty response/, 'an empty reply is rejected');

        // The repair helpers are string-aware
        assert.strictEqual(A.stripJsonComments('{"a": "http://x // y", // note\n "b": 1}'), '{"a": "http://x // y",  "b": 1}');
        assert.strictEqual(A.sliceBalancedJson('x {"a":{"b":1}} y'), '{"a":{"b":1}}');
        assert.strictEqual(A.sliceBalancedJson('{"a":{"b":1}'), null, 'an unbalanced body is not sliced');
    });

    await test('a worker reply that survives no repair gets exactly one silent retry', async () => {
        freshChat('Aria - json retry', '0', 'Aria', 'Aria scene');
        const cfg = A.getSettings();
        cfg.stateLanguage = 'en';
        A.saveSettings();

        const prompts = { systemPrompt: 'You are a witness.', userPrompt: 'Return JSON.' };
        let calls = 0;
        let lastPrompt = '';

        // 1. broken once, correct the second time: the caller never sees the failure
        context.generateRaw = (opts) => {
            calls += 1;
            lastPrompt = opts.prompt;
            return calls === 1 ? 'not json at all' : '{"momentum":"continuous"}';
        };
        const recovered = await A.callWorkerLLMJson('pulse', prompts);
        assert.strictEqual(calls, 2, 'exactly one retry');
        assert.deepStrictEqual(recovered.json, { momentum: 'continuous' }, 'the second reply is used');
        assert.strictEqual(recovered.repaired, true, 'the caller can tell a retry happened');
        assert.ok(/NOT parseable as JSON/.test(lastPrompt), 'the retry names the problem');
        assert.ok(/Return JSON\./.test(lastPrompt), 'and still carries the original request');

        // 2. a clean first reply costs no extra request
        calls = 0;
        context.generateRaw = () => { calls += 1; return '{"momentum":"scene_shift"}'; };
        const first = await A.callWorkerLLMJson('pulse', prompts);
        assert.strictEqual(calls, 1, 'no retry when the first reply parses');
        assert.strictEqual(first.repaired, false);

        // 3. a reply that is recoverable locally needs no second request
        calls = 0;
        context.generateRaw = () => { calls += 1; return '{\n  "momentum"： "climax"\n}'; };
        const repaired = await A.callWorkerLLMJson('pulse', prompts);
        assert.strictEqual(calls, 1, 'local repair, no retry');
        assert.strictEqual(repaired.json.momentum, 'climax');

        // 4. broken twice: the error surfaces, and only two requests were made
        calls = 0;
        context.generateRaw = () => { calls += 1; return 'still not json'; };
        await assert.rejects(() => A.callWorkerLLMJson('pulse', prompts), /JSON/, 'the failure is reported');
        assert.strictEqual(calls, 2, 'no endless retries');

        // 5. the real sync path recovers end to end
        A.wipeCurrentContainer();
        calls = 0;
        context.generateRaw = () => { calls += 1; return calls === 1 ? 'garbage' : JSON.stringify({ momentum: 'scene_shift', scene: { location: 'Aria Tower' } }); };
        const synced = await A.runPulseCycle({ manual: true });
        assert.ok(synced, 'the sync completed despite a broken first reply');
        assert.strictEqual(synced.scene.location, 'Aria Tower', 'and applied the second reply');
        assert.ok(A.getActionLog().some((e) => e.type === 'worker.json-retry'), 'the retry is in the action log');
    });

    /* 36. diagnostics live in the Extensions panel, not in the floating window (v1.17.0) */
    await test('diagnostics and the action log are in the Extensions panel and gone from the floating window', () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        const sceneStart = src.indexOf('function renderSceneTab(');
        const sceneEnd = src.indexOf('function renderDeskTab(');
        assert.ok(sceneStart > 0 && sceneEnd > sceneStart, 'the scene tab is where we think it is');
        const sceneTab = src.slice(sceneStart, sceneEnd);

        // The chronicle utilities and the MemoryBook digest were removed: lorebooks reach the workers directly now
        assert.ok(!/open-memorybook-card|import-legacy|formatMemoryBookDigest|importLegacyTrackersFromChat/.test(src), 'the chronicle utilities are gone for good');
        assert.ok(!/sectionLedgerTools|sectionDiagnostics/.test(sceneTab), 'neither utilities nor diagnostics render inside the floating window');
        assert.ok(/data-action="export-state"/.test(sceneTab) && /data-action="import-state"/.test(sceneTab), 'ledger export / import stay reachable');

        // ...and the log lives in its own section of the Extensions panel
        const panel = A.renderExtensionsControlCenterHtml();
        assert.ok(/data-ext-sec="diagnostics"/.test(panel), 'the panel has a diagnostics section');
        assert.ok(/data-ext-action="log-export"/.test(panel), 'with export buttons');
        assert.ok(/data-ext-action="log-clear"/.test(panel), 'and a clear button');
        assert.ok(/data-ext-log-view/.test(panel), 'the latest entries are shown inline');
        assert.ok(!/data-pref-num="charDossierTokens"/.test(panel), 'the dossier budget fields are gone');
        assert.ok(/data-note-scope="chat"/.test(panel) && /data-note-scope="character"/.test(panel) && /data-note-scope="shared"/.test(panel),
            'notes offer chat, character and shared scopes');
    });

    /* 37. the log is cleared from the Extensions panel, so it is confirmed outside the floating window (v1.17.3) */
    await test('clearing the action log from the Extensions panel is confirmed outside the floating window', async () => {
        const src = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8');
        // THE BUG: the confirmation was a dialog inside the floating window, far from its button —
        // and invisible whenever the window was closed, which made the button look dead
        const caseStart = src.indexOf("case 'log-clear': {");
        assert.ok(caseStart > 0, 'the clear button is where we think it is');
        const caseBody = src.slice(caseStart, src.indexOf("case 'scan-lore': {", caseStart));
        assert.ok(!/openSheet\(/.test(caseBody), 'the clear button no longer confirms inside the floating window');
        assert.ok(/clearActionLogWithConfirm\(\)/.test(caseBody), 'it asks elsewhere');
        const confirmSrc = src.slice(src.indexOf('async function confirmOutsideWindow('), src.indexOf('function renderDrawer('));
        assert.ok(confirmSrc.length > 0 && !/afa_sheet|afa_window|openSheet/.test(confirmSrc), 'and the confirmation has nothing to do with the floating window');
        // The other confirmations, the ones started inside the window, are untouched
        for (const name of ['reset-state', 'delete-thread', 'import-state']) {
            const at = src.indexOf(`case '${name}': {`);
            assert.ok(at > 0 && /openSheet\(/.test(src.slice(at, at + 600)), `"${name}" still confirms inside the window, where its button is`);
        }

        const ctx = SillyTavern.getContext();
        const nativeConfirm = globalThis.confirm;
        const nativeCalls = [];
        const popup = { calls: [], answer: 1 };
        const types = () => A.getActionLog().map((e) => e.type);
        // SillyTavern 1.12.13 and later: numbers, "cancelled" is null
        ctx.POPUP_TYPE = { CONFIRM: 2 };
        ctx.POPUP_RESULT = { AFFIRMATIVE: 1, NEGATIVE: 0, CANCELLED: null };
        ctx.callGenericPopup = async (...args) => { popup.calls.push(args); return popup.answer; };
        globalThis.confirm = (msg) => { nativeCalls.push(msg); return true; };
        try {
            // SillyTavern's own pop-up asks, and only "yes" clears
            popup.answer = 1;
            A.logEvent('test.before_clear', { n: 1 });
            assert.strictEqual(await A.clearActionLogWithConfirm(), true, 'confirmed');
            assert.deepStrictEqual(types(), ['log.cleared'], 'the log is cleared and says so once');
            assert.strictEqual(popup.calls.length, 1, 'asked once');
            assert.strictEqual(popup.calls[0].length, 4, 'called the way SillyTavern 1.12.0 and later define it: (content, type, input, options)');
            const [text, type, inputValue, options] = popup.calls[0];
            assert.strictEqual(type, 2, 'as a confirmation');
            assert.strictEqual(inputValue, '', 'with no input value');
            assert.ok(text.includes(A.tr('modalClearLogTitle')), 'naming the action');
            assert.ok(text.includes(A.tr('modalClearLogBody')), 'and explaining it');
            const clearLabel = A.tr('btnClearLog');
            assert.deepStrictEqual(options, { okButton: clearLabel.charAt(0).toUpperCase() + clearLabel.slice(1), cancelButton: A.tr('btnCancel') },
                'the same buttons as the old dialog, the label with its capital letter');
            assert.deepStrictEqual(nativeCalls, [], 'the browser dialog stays out of it');

            // "No" — the button or Esc — leaves the log alone, whatever shape the answer has
            for (const answer of [0, false, null, undefined, -1]) {
                popup.answer = answer;
                assert.strictEqual(await A.clearActionLogWithConfirm(), false, `declined (${String(answer)})`);
                assert.deepStrictEqual(types(), ['log.cleared'], 'the log is untouched');
            }

            // SillyTavern 1.12.0 answered "yes" with `true` and exposed no POPUP_RESULT to the context
            delete ctx.POPUP_RESULT;
            for (const answer of [true, 1]) {
                popup.answer = answer;
                assert.strictEqual(await A.clearActionLogWithConfirm(), true, `confirmed (${String(answer)})`);
            }
            popup.answer = undefined;
            assert.strictEqual(await A.clearActionLogWithConfirm(), false, 'and its "cancelled" (undefined) is not a "yes"');

            // While the pop-up is open, the Esc key belongs to it — not to the windows of this extension
            let release = null;
            ctx.callGenericPopup = () => new Promise((resolve) => { release = resolve; });
            const pending = A.clearActionLogWithConfirm();
            assert.strictEqual(A.externalConfirmOpen, true, 'the extension leaves Esc alone meanwhile');
            release(1);
            assert.strictEqual(await pending, true);
            assert.strictEqual(A.externalConfirmOpen, false, 'and takes Esc back afterwards');

            // An older SillyTavern without the pop-up: the browser's own dialog
            delete ctx.callGenericPopup;
            globalThis.confirm = (msg) => { nativeCalls.push(msg); return false; };
            assert.strictEqual(await A.clearActionLogWithConfirm(), false, 'declined in the browser dialog');
            globalThis.confirm = (msg) => { nativeCalls.push(msg); return true; };
            assert.strictEqual(await A.clearActionLogWithConfirm(), true, 'confirmed in the browser dialog');
            assert.strictEqual(nativeCalls.length, 2, 'asked twice');
            assert.ok(nativeCalls[1].startsWith(A.tr('modalClearLogTitle')) && nativeCalls[1].includes(A.tr('modalClearLogBody')) && !/<[a-z]/i.test(nativeCalls[1]),
                'as plain text, without markup');

            // A pop-up that fails to open falls back to the browser dialog instead of a dead button
            ctx.callGenericPopup = async () => { throw new Error('pop-up API changed'); };
            globalThis.confirm = (msg) => { nativeCalls.push(msg); return false; };
            assert.strictEqual(await A.clearActionLogWithConfirm(), false, 'the browser dialog takes over (declined here)');
            assert.deepStrictEqual(types(), ['log.cleared', 'ui.confirm_failed'], 'and the failure is on the log');

            // Nowhere to ask at all: nothing is deleted
            delete ctx.callGenericPopup;
            globalThis.confirm = undefined;
            assert.strictEqual(await A.clearActionLogWithConfirm(), false, 'without any way to ask, the answer is no');
            assert.strictEqual(A.externalConfirmOpen, false);
        } finally {
            delete ctx.callGenericPopup;
            delete ctx.POPUP_TYPE;
            delete ctx.POPUP_RESULT;
            globalThis.confirm = nativeConfirm;
            A.clearActionLog();
        }
    });

    /* 38. THE BUG of v1.17.4 and earlier (reproduced on a live SillyTavern 1.19.1): an arc written by hand
       vanished at the next swipe or regenerate. The rollback that undoes a discarded reply threw the
       user's work out together with the machine's. */
    await test('a rollback keeps what the user did by hand and undoes only the machine work', async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const cfg = A.getSettings();
        const context = SillyTavern.getContext();
        const originalRaw = context.generateRaw;
        // The model's answer is this test's own: another test's late worker must not swap it
        let raw = '';
        context.generateRaw = async () => raw;
        const before = {
            mode: cfg.generationMode, autoPulse: cfg.autoPulse, autoDirector: cfg.autoDirector, hooks: cfg.autoGenerateHooks,
            pulseEnabled: cfg.workers?.pulse?.enabled, directorEnabled: cfg.workers?.director?.enabled,
        };
        Object.assign(cfg, { generationMode: 'auto', autoPulse: true, autoDirector: true, autoGenerateHooks: true });
        cfg.workers = { ...cfg.workers, pulse: { ...cfg.workers?.pulse, enabled: true }, director: { ...cfg.workers?.director, enabled: true } };
        const stamped = (n) => `﹝ Day ${n} · 10:00 (morning) · Harbour ﹞\nReply number ${n}.`;
        const titles = () => A.getStoryState().chronicle.threads.map((t) => `${t.title}[${t.origin}]`);
        const logTypes = () => A.getActionLog().map((e) => e.type);
        try {
            // An ordinary chat: the machine has processed two replies and snapshotted both
            freshChat('Aria - rollback', '0', 'Aria', stamped(1));
            state.chat = [{ is_user: true, mes: 'Hello', name: 'Sunflower' }, { is_user: false, mes: stamped(1), name: 'Aria', swipe_id: 0 }];
            raw = '{"momentum":"continuous","newArc":{"title":"AI arc","secretPayoff":"payoff one"},"pacingMode":"drift"}';
            A.handleCharacterReplyFinished();
            await sleep(500);
            assert.deepStrictEqual(titles(), ['AI arc[director]'], 'the first reply gave the machine an arc');

            state.chat.push({ is_user: true, mes: 'And then?', name: 'Sunflower' }, { is_user: false, mes: stamped(2), name: 'Aria', swipe_id: 0 });
            raw = '{"momentum":"scene_shift","scene":{"atmosphere":"tense"},"newArc":{"title":"Machine Arc","secretPayoff":"payoff two"},"arcUpdates":[],"pacingMode":"drift"}';
            A.handleCharacterReplyFinished();
            await sleep(500);
            assert.deepStrictEqual(titles(), ['AI arc[director]', 'Machine Arc[director]'], 'the second reply gave it another arc');
            assert.strictEqual(A.getStoryState().scene.atmosphere, 'tense', 'and a scene reading');
            const liveRev = A.getStoryState().revision;

            // The user works by hand: writes an arc, corrects the scene, deletes a machine arc
            const live = A.getStoryState();
            live.chronicle.threads.push({ ...A.normalizeArcEntry({ title: 'My hand-written arc', secretPayoff: 'kept because a person wrote it' }), origin: 'user' });
            live.scene.atmosphere = 'calm';
            const aiArc = live.chronicle.threads.find((t) => t.title === 'AI arc');
            A.markArcDeleted(aiArc.id, aiArc.title);
            live.chronicle.threads = live.chronicle.threads.filter((t) => t.id !== aiArc.id);
            await A.saveStoryState(live);

            // …and then regenerates the last reply: the ledger rolls back to the earlier snapshot
            state.chat[3].mes = stamped(2) + ' (regenerated)';
            assert.strictEqual(A.reconcileTimelineWithChat(), true, 'a rollback happened');
            assert.ok(logTypes().includes('reconcile.rollback'), 'and it is on the action log');

            assert.deepStrictEqual(titles(), ['My hand-written arc[user]'], 'the hand-written arc is still there; the discarded reply\'s machine arc is gone; the deleted arc stays deleted');
            assert.strictEqual(A.getStoryState().scene.atmosphere, 'calm', 'the scene correction made by hand is kept');
            assert.ok(A.getStoryState().revision >= liveRev, 'the revision keeps counting');

            // Without a snapshot of the discarded reply there is nothing to compare against — the arcs
            // written by hand are still put back, and only those
            const store = SillyTavern.getContext().chatMetadata[A.STORE_ROOT_KEY];
            const container = Object.values(store.chats)[0];
            state.chat.push({ is_user: true, mes: 'Once more', name: 'Sunflower' }, { is_user: false, mes: stamped(3), name: 'Aria', swipe_id: 0 });
            raw = '{"momentum":"scene_shift","newArc":{"title":"Later machine arc","secretPayoff":"payoff three"},"pacingMode":"drift"}';
            A.handleCharacterReplyFinished();
            await sleep(500);
            assert.deepStrictEqual(titles(), ['My hand-written arc[user]', 'Later machine arc[director]']);
            container.snapshots = container.snapshots.filter((s) => s.mesId !== 5);
            state.chat[5].swipe_id = 1;
            assert.strictEqual(A.reconcileTimelineWithChat(), true);
            assert.deepStrictEqual(titles(), ['My hand-written arc[user]'], 'the hand-written arc survives even without a snapshot to compare with');

            // How SillyTavern itself regenerates: it removes the last reply BEFORE generating again,
            // so the reconcile sees a chat that no longer has it. The snapshot of that reply must
            // still be found, or every hand edit but the arcs is lost
            state.chat[5].swipe_id = 0;
            state.chat.push({ is_user: true, mes: 'One last time', name: 'Sunflower' }, { is_user: false, mes: stamped(4), name: 'Aria', swipe_id: 0 });
            raw = '{"momentum":"scene_shift","newArc":{"title":"Final machine arc","secretPayoff":"payoff four"},"pacingMode":"drift"}';
            A.handleCharacterReplyFinished();
            await sleep(500);
            assert.deepStrictEqual(titles(), ['My hand-written arc[user]', 'Final machine arc[director]']);
            const edited = A.getStoryState();
            edited.scene.atmosphere = 'foggy';
            // …and renames a machine arc by hand
            const finalArc = edited.chronicle.threads.find((t) => t.title === 'Final machine arc');
            finalArc.title = 'Final machine arc, renamed by hand';
            finalArc.userEditedAt = Date.now();
            await A.saveStoryState(edited);
            state.chat.pop();
            assert.strictEqual(A.reconcileTimelineWithChat(), true);
            assert.deepStrictEqual(titles(), ['My hand-written arc[user]', 'Final machine arc, renamed by hand[director]'], 'the arc written by hand and the arc changed by hand are still there; nothing else of the discarded reply is');
            assert.strictEqual(A.getStoryState().scene.atmosphere, 'foggy', 'a scene correction made by hand survives the way SillyTavern really regenerates');
            const rollback = A.getActionLog().filter((e) => e.type === 'reconcile.rollback').at(-1);
            assert.strictEqual(rollback?.data?.kept, 'changes', 'found the snapshot of the reply SillyTavern had already removed');
        } finally {
            context.generateRaw = originalRaw;
            Object.assign(cfg, {
                generationMode: before.mode, autoPulse: before.autoPulse, autoDirector: before.autoDirector, autoGenerateHooks: before.hooks,
            });
            cfg.workers = { ...cfg.workers, pulse: { ...cfg.workers.pulse, enabled: before.pulseEnabled }, director: { ...cfg.workers.director, enabled: before.directorEnabled } };
            A.clearActionLog();
        }
    });

    /* 38b. the merge itself, on plain data */
    await test('the rollback merge copies exactly the changes made after the snapshot', () => {
        const base = {
            scene: { location: 'Quay', atmosphere: 'tense', lockLocation: true },
            list: [{ id: 'a', title: 'old', phase: 'seed' }, { id: 'b', title: 'kept', phase: 'seed' }, { id: 'c', title: 'gone' }],
            byName: [{ name: 'Aria', knows: ['x'] }],
            words: ['one', 'two'],
            machineOnly: 'in base and live',
            stale: 'still there when the snapshot was taken',
        };
        const live = {
            scene: { location: 'Quay', atmosphere: 'calm', lockLocation: true },
            list: [{ id: 'a', title: 'renamed by hand', phase: 'seed' }, { id: 'b', title: 'kept', phase: 'seed' }, { id: 'n', title: 'added by hand' }],
            byName: [{ name: 'Aria', knows: ['x', 'y'] }],
            words: ['one', 'two'],
            machineOnly: 'in base and live',
            userOnly: 'added by hand',
        };
        const earlier = {
            scene: { location: 'Harbour', atmosphere: '', lockLocation: false },
            list: [{ id: 'a', title: 'old', phase: 'dormant' }, { id: 'b', title: 'kept', phase: 'dormant' }, { id: 'c', title: 'gone' }, { id: 'z', title: 'removed by the machine' }],
            byName: [{ name: 'Aria', knows: [] }, { name: 'Boris', knows: ['q'] }],
            words: ['zero'],
            machineOnly: 'old machine value',
            stale: 'the same text',
            neverTouched: 'in the earlier snapshot only',
        };
        const out = A.mergeUserChanges(base, live, structuredClone(earlier));
        // changed by hand: copied; unchanged: the earlier value stays (the machine's change is undone)
        assert.deepStrictEqual(out.scene, { location: 'Harbour', atmosphere: 'calm', lockLocation: false }, 'only the field the user touched is taken from the live ledger');
        assert.deepStrictEqual(out.list, [
            { id: 'a', title: 'renamed by hand', phase: 'dormant' },
            { id: 'b', title: 'kept', phase: 'dormant' },
            { id: 'z', title: 'removed by the machine' },
            { id: 'n', title: 'added by hand' },
        ], 'renamed, kept, restored, added — and "c", deleted by hand, is gone');
        assert.deepStrictEqual(out.byName, [{ name: 'Aria', knows: ['x', 'y'] }, { name: 'Boris', knows: ['q'] }], 'lists keyed by name work the same way');
        assert.deepStrictEqual(out.words, ['zero'], 'a list nobody touched keeps the earlier value');
        assert.strictEqual(out.machineOnly, 'old machine value', 'a machine change is undone');
        assert.strictEqual(out.userOnly, 'added by hand');
        assert.strictEqual('stale' in out, false, 'a key the user removed is removed here too');
        assert.strictEqual(out.neverTouched, 'in the earlier snapshot only', 'and a key nobody touched is left alone');

        // Lists without an identity are replaced as a whole when the user touched them
        const whole = A.mergeUserChanges({ crumbs: [{ detail: 'a' }] }, { crumbs: [{ detail: 'a' }, { detail: 'b' }] }, { crumbs: [{ detail: 'old' }] });
        assert.deepStrictEqual(whole.crumbs, [{ detail: 'a' }, { detail: 'b' }]);

        // Nothing changed by hand: the earlier snapshot comes back exactly
        const same = A.mergeUserChanges(base, structuredClone(base), structuredClone(earlier));
        assert.deepStrictEqual(same, earlier);

        // And the fallback keeps hand-written arcs when there is no snapshot at all
        const restored = A.keepHandMadeArcs(
            { chronicle: { threads: [{ id: 'u', origin: 'user', title: 'mine' }, { id: 'm', origin: 'director', title: 'theirs' }] } },
            { chronicle: { threads: [{ id: 'm', origin: 'director', title: 'theirs' }] } },
        );
        assert.deepStrictEqual(restored.chronicle.threads.map((t) => t.id), ['m', 'u']);

        // …and an arc the user only changed by hand, marked with the time of the change, which the
        // loader must keep
        const late = Date.now();
        const edited = A.keepHandMadeArcs(
            { chronicle: { threads: [{ id: 'e', origin: 'director', title: 'new name', userEditedAt: late }, { id: 'o', origin: 'director', title: 'untouched' }] } },
            { chronicle: { threads: [{ id: 'e', origin: 'director', title: 'old name' }] } },
            late - 1000,
        );
        assert.deepStrictEqual(edited.chronicle.threads.map((t) => t.title), ['new name'], 'the hand-edited arc keeps the user\'s version; the untouched machine arc is not resurrected');
        assert.strictEqual(A.normalizeArcEntry({ title: 'x', userEditedAt: late }).userEditedAt, late, 'the time of a hand edit survives loading');
    });

    /* 30. a worker on its own connection while SillyTavern's main connection is another provider */
    const sseBody = (chunks) => {
        let i = 0;
        return {
            getReader() {
                return {
                    read: async () => (i < chunks.length
                        ? { done: false, value: Buffer.from(chunks[i++], 'utf8') }
                        : { done: true, value: undefined }),
                    releaseLock() {},
                };
            },
        };
    };

    await test('the stream reader accepts every chunk shape SillyTavern\'s own reader accepts', async () => {
        const wire = [
            'data: {"choices":[{"delta":{"content":"a"}}]}\n\n',
            ': keep-alive\n\n',
            'event: message\ndata: {"choices":[{"delta":{"content":null},"message":{"content":"b"}}]}\n\n',
            'data: {"choices":[{"delta":{"content":[{"type":"text","text":"c"}]}}]}\n\n',
            '{"choices":[{"delta":{"content":"d"}}]}\n\n',
            'data: {"choices":[{"delta":\ndata: {"content":"e"}}]}\n\n',
            'data: {"choices":[{"delta":{"reasoning_content":"(think)"}}]}\n\n',
            'data: {"type":"response.output_text.delta","delta":"f"}\n\n',
            'data: [DONE]\n\n',
        ];
        assert.strictEqual(await A.readSseCompletion({ body: sseBody(wire) }), 'abcde(think)f',
            'delta.content, a whole message in place of a delta, text parts, a bare JSON line, an event on two lines, reasoning, a Responses-style event');
        assert.strictEqual(await A.readSseCompletion({ body: sseBody(['data: {"choices":[{"del', 'ta":{"content":"x"}}]}\n\n']) }), 'x',
            'a frame split in the middle of a line is still one line');
        assert.strictEqual(await A.readSseCompletion({ body: sseBody(['data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n', 'data: [DONE]\n\n']) }), '',
            'a stream with no text in it reads as an empty answer, not as an error');
        await assert.rejects(() => A.readSseCompletion({ body: sseBody(['data: {"error":{"message":"bad key"}}\n\n']) }), /bad key/);
    });

    await test('a Connection Manager stream is read as the model\'s text, in the shape SillyTavern 1.19 returns it', async () => {
        const cfg = A.getSettings();
        const original = { mode: cfg.workers.pulse.connectionMode, profile: cfg.workers.pulse.profileId, streaming: cfg.streaming, raw: context.generateRaw, service: context.ConnectionManagerRequestService };
        // The main connection is another provider: a worker that went through it would fail
        context.generateRaw = async () => { throw new Error('the main connection must not be used'); };
        cfg.workers.pulse.connectionMode = 'profile';
        cfg.workers.pulse.profileId = 'p1';
        cfg.streaming = true;
        try {
            // SillyTavern 1.19.1: a streaming request resolves to a FUNCTION that creates an async
            // generator, and that generator yields the text accumulated so far
            const seen = [];
            context.ConnectionManagerRequestService = {
                sendRequest: async (profileId, messages, maxTokens, custom) => {
                    seen.push({ profileId, stream: custom.stream });
                    if (!custom.stream) return { content: '{"momentum":"continuous"}', reasoning: '' };
                    return async function* streamData() {
                        let text = '';
                        for (const piece of ['{"mom', 'entum":', '"shift"}']) {
                            text += piece;
                            yield { text, swipes: [], state: { reasoning: '', images: [], signature: '', toolSignatures: {} } };
                        }
                    };
                },
            };
            A.clearActionLog();
            const first = await A.callWorkerLLMJson('pulse', { systemPrompt: 'sys', userPrompt: 'user' });
            assert.deepStrictEqual(first.json, { momentum: 'shift' }, 'the answer is the streamed text, not the generator\'s source code');
            assert.strictEqual(first.repaired, false, 'it parses on the first try');
            assert.deepStrictEqual(seen, [{ profileId: 'p1', stream: true }], 'one streamed request to the selected profile');
            assert.ok(!A.getActionLog().some((e) => e.type === 'worker.json-retry'), 'a clean answer needs no repair round');

            // The same stream as older SillyTavern builds hand it out: the generator itself, string deltas
            assert.strictEqual(await A.coerceWorkerResponse(async function* deltas() { yield '{"x":'; yield '1}'; }), '{"x":1}');
            assert.strictEqual(await A.coerceWorkerResponse(async function* chunks() {
                yield { choices: [{ delta: { content: '{"x":' } }] };
                yield { choices: [{ delta: { content: '1}' } }] };
            }), '{"x":1}', 'raw provider chunks are read as deltas too');
            assert.strictEqual(await A.coerceWorkerResponse({ content: 'plain', reasoning: 'r' }), 'plain', 'a blocking answer is its content');

            // A stream that closes without a readable piece is repeated once as a blocking answer
            seen.length = 0;
            context.ConnectionManagerRequestService.sendRequest = async (profileId, messages, maxTokens, custom) => {
                seen.push(custom.stream);
                if (custom.stream) return async function* nothing() { yield { text: '', swipes: [], state: {} }; };
                return { content: '{"momentum":"continuous"}', reasoning: '' };
            };
            const second = await A.callWorkerLLMJson('pulse', { systemPrompt: 'sys', userPrompt: 'user' });
            assert.deepStrictEqual(second.json, { momentum: 'continuous' });
            assert.deepStrictEqual(seen, [true, false], 'streamed first, then repeated without streaming');
            assert.ok(A.getActionLog().some((e) => e.type === 'worker.stream-empty'), 'the empty stream is on the action log');
        } finally {
            context.ConnectionManagerRequestService = original.service;
            context.generateRaw = original.raw;
            cfg.workers.pulse.connectionMode = original.mode;
            cfg.workers.pulse.profileId = original.profile;
            cfg.streaming = original.streaming;
        }
    });

    await test('a saved connection keeps working when the main connection is another provider', async () => {
        const originalFetch = globalThis.fetch;
        const cfg = A.getSettings();
        const own = { id: 'c-own', name: 'Elysium', source: 'custom', apiUrl: 'http://elysium.test/v1', model: 'm', secretKeyType: 'api_key_custom', secretId: 'k-ext' };
        const bare = { id: 'c-bare', name: 'Elysium', source: 'custom', apiUrl: 'http://elysium.test/v1', model: 'm', secretKeyType: 'api_key_custom', secretId: '' };
        const messages = [{ role: 'user', content: 'ping' }];
        const answer = '{"momentum":"continuous"}';
        const streamedAnswer = () => ({ ok: true, body: sseBody([`data: ${JSON.stringify({ choices: [{ delta: { content: answer } }] })}\n\n`, 'data: [DONE]\n\n']) });
        // SillyTavern's server: the keys it stores, and a provider that refuses any key but its own
        const server = { secrets: [{ id: 'k-main', active: true }, { id: 'k-ext', active: false }], requests: [], reply: null };
        const blocking = () => ({ ok: true, json: async () => ({ choices: [{ message: { content: answer } }] }) });
        globalThis.fetch = async (url, init = {}) => {
            const body = init.body ? JSON.parse(init.body) : {};
            server.requests.push({ url, body });
            if (url === '/api/secrets/read') return { ok: true, json: async () => ({ api_key_custom: server.secrets }) };
            if (url === '/api/secrets/write') return { ok: true, headers: { get: () => 'application/json' }, json: async () => ({ id: 'k-new' }) };
            if (url === '/api/secrets/rotate' || url === '/api/secrets/delete') return { ok: true };
            if (url === '/api/backends/chat-completions/generate') {
                if (server.reply) return server.reply(body);
                if (body.secret_id === 'k-ext') return blocking();
                // A refused key; SillyTavern passes a stream's 401 on as a 400
                return { ok: false, status: body.stream ? 400 : 401, json: async () => ({ error: { message: 'Invalid API key' } }) };
            }
            return { ok: false, status: 404, json: async () => ({}) };
        };
        const generateRequests = () => server.requests.filter((r) => r.url === '/api/backends/chat-completions/generate');
        const mainIsKlodex = () => { server.secrets = [{ id: 'k-main', active: true }, { id: 'k-ext', active: false }]; A.resetSecretStateCache(); };
        const mainIsElysium = () => { server.secrets = [{ id: 'k-main', active: false }, { id: 'k-ext', active: true }]; A.resetSecretStateCache(); };
        try {
            // A key entered in the extension travels with the connection, whatever the main connection is
            assert.strictEqual(await A.sendSavedConnectionRequest(own, messages, 64, 0.2, null), answer);
            assert.strictEqual(generateRequests().length, 1);
            assert.strictEqual(generateRequests()[0].body.secret_id, 'k-ext', 'the request carries the connection\'s own key');
            assert.strictEqual(generateRequests()[0].body.custom_url, 'http://elysium.test/v1', 'and goes to the connection\'s own address');
            assert.ok(!server.requests.some((r) => r.url === '/api/secrets/read'), 'an own key needs no lookup');

            // Saved without a key while another provider is the main connection: the request went with
            // the main connection's key, was refused, and the error says why
            server.requests.length = 0;
            await assert.rejects(() => A.sendSavedConnectionRequest(bare, messages, 64, 0.2, null), (err) => {
                assert.ok(/Invalid API key/.test(err.message));
                assert.ok(err.message.includes(A.tr('errConnNoOwnKey', { name: 'Elysium' })), 'the error says where the key came from');
                return true;
            });
            assert.strictEqual(generateRequests()[0].body.secret_id, 'k-main');
            assert.strictEqual(bare.secretId, '');

            // The same service is the main connection now, so its key is active and the request succeeds:
            // the key that answered is remembered on the connection
            mainIsElysium();
            assert.strictEqual(await A.sendSavedConnectionRequest(bare, messages, 64, 0.2, null), answer);
            assert.strictEqual(bare.secretId, 'k-ext');
            assert.strictEqual(bare.keyRemembered, true);
            assert.ok(A.getActionLog().some((e) => e.type === 'conn.key-remembered'));

            // …and the main connection changes back: the connection still goes with the key that answered
            mainIsKlodex();
            server.requests.length = 0;
            assert.strictEqual(await A.sendSavedConnectionRequest(bare, messages, 64, 0.2, null), answer);
            assert.strictEqual(generateRequests()[0].body.secret_id, 'k-ext', 'not the main connection\'s key any more');

            // The remembered key was deleted in SillyTavern: the active one is used instead, and when
            // that one is refused the memory is dropped and the error explains itself
            server.secrets = [{ id: 'k-main', active: true }];
            A.resetSecretStateCache();
            await assert.rejects(() => A.sendSavedConnectionRequest(bare, messages, 64, 0.2, null), /Invalid API key/);
            assert.strictEqual(generateRequests().at(-1).body.secret_id, 'k-main');
            assert.strictEqual(bare.secretId, '');
            assert.strictEqual(bare.keyRemembered, false);

            // A network slip must not throw away a key that works
            mainIsElysium();
            await A.sendSavedConnectionRequest(bare, messages, 64, 0.2, null);
            assert.strictEqual(bare.secretId, 'k-ext');
            server.reply = () => { throw new Error('network down'); };
            await assert.rejects(() => A.sendSavedConnectionRequest(bare, messages, 64, 0.2, null), (err) => !/errConnNoOwnKey|no API key of its own/.test(err.message) && /network down/.test(err.message));
            assert.strictEqual(bare.secretId, 'k-ext', 'the remembered key stays');
            assert.strictEqual(bare.keyRemembered, true);
            server.reply = null;
            mainIsKlodex();

            // A stream with nothing readable in it is repeated once as a blocking answer
            server.requests.length = 0;
            const sizes = [];
            const onDelta = (text) => sizes.push(String(text).length);
            server.reply = (body) => (body.stream
                ? { ok: true, body: sseBody(['data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n', 'data: [DONE]\n\n']) }
                : blocking());
            assert.strictEqual(await A.sendSavedConnectionRequest(own, messages, 64, 0.2, null, { streaming: true, onDelta }), answer);
            assert.deepStrictEqual(generateRequests().map((r) => Boolean(r.body.stream)), [true, false], 'streamed first, then asked again without streaming');
            assert.deepStrictEqual(sizes, [], 'an empty stream shows no progress');
            assert.ok(A.getActionLog().some((e) => e.type === 'worker.stream-empty' && e.data.mode === 'saved'));

            // …while a readable stream is the answer itself
            server.requests.length = 0;
            server.reply = streamedAnswer;
            assert.strictEqual(await A.sendSavedConnectionRequest(own, messages, 64, 0.2, null, { streaming: true, onDelta }), answer);
            assert.strictEqual(generateRequests().length, 1, 'no second request');
            assert.deepStrictEqual(sizes, [answer.length], 'progress follows the text as it arrives');
            server.reply = null;

            // A key only borrowed from SillyTavern is not the extension's to delete
            cfg.savedConnections = [{ ...bare, secretId: 'k-ext', keyRemembered: true }, { ...own }];
            server.requests.length = 0;
            await A.removeSavedConnection('c-bare');
            assert.ok(!server.requests.some((r) => r.url === '/api/secrets/delete'), 'deleting the connection leaves SillyTavern\'s key alone');
            await A.removeSavedConnection('c-own');
            assert.ok(server.requests.some((r) => r.url === '/api/secrets/delete' && r.body.id === 'k-ext'), 'the extension\'s own key goes with its connection');

            // A key entered in place of a borrowed one replaces it without deleting the old one, and a
            // later edit without a key keeps the new one
            cfg.savedConnections = [{ ...bare, secretId: 'k-ext', keyRemembered: true }];
            server.requests.length = 0;
            const replaced = await A.upsertSavedConnection({ id: 'c-bare', name: 'Elysium', source: 'custom', apiUrl: 'http://elysium.test/v1', model: 'm', rawApiKey: 'sk-new' });
            assert.strictEqual(replaced.secretId, 'k-new');
            assert.strictEqual(replaced.keyRemembered, false);
            assert.ok(!server.requests.some((r) => r.url === '/api/secrets/delete'), 'the borrowed key stays in SillyTavern');
            const edited = await A.upsertSavedConnection({ id: 'c-bare', name: 'Elysium', source: 'custom', apiUrl: 'http://elysium.test/v2', model: 'm2' });
            assert.strictEqual(edited.secretId, 'k-new', 'an edit without a key keeps the stored one');
            assert.strictEqual(edited.apiUrl, 'http://elysium.test/v2');

            // The wording exists in both languages, and only a refused key counts as one
            for (const lang of ['en', 'ru']) {
                assert.ok(A.I18N[lang].errConnNoOwnKey.includes('{name}'), `${lang}: the key hint names the connection`);
                assert.ok(A.I18N[lang].keyRememberedBadge, `${lang}: a remembered key has its own badge`);
            }
            for (const refused of ['HTTP 401', 'HTTP 403', 'Invalid API key', 'Unauthorized', 'invalid x-api-key']) {
                assert.strictEqual(A.looksLikeAuthFailure(new Error(`Provider answered: ${refused}`)), true, `"${refused}" is a refused key`);
            }
            for (const other of ['network down', 'HTTP 500', 'HTTP 400', 'Response not OK', 'Unexpected end of JSON input']) {
                assert.strictEqual(A.looksLikeAuthFailure(new Error(other)), false, `"${other}" is not about the key`);
            }
        } finally {
            globalThis.fetch = originalFetch;
            cfg.savedConnections = [];
            A.resetSecretStateCache();
        }
    });

    /* report */
    const failed = results.filter((r) => !r.ok);
    for (const r of results) {
        const where = r.ok ? '' : (String(r.err?.stack || '').split('\n').find((l) => l.includes('test-isolation.js:')) || '');
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : `\n      ${r.err && r.err.message}\n      ${where.trim()}`}`);
    }
    console.log(`\n${results.length - failed.length}/${results.length} passed`);
    process.exit(failed.length === 0 ? 0 : 1);
})();
