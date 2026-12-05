/**
 * Actave's Fiction Advise — Core Narrative Engine, Deterministic Reducers & Prompt Injection
 */

import { EXTENSION_PROMPT_KEY, MACRO_NAME } from './constants.js';
import {
    getSettings,
    getStoryState,
    saveStoryState,
    cleanMessageText,
    deepClone,
    uid,
} from './state.js';
import { callWorkerLLM, extractJsonObject, isInternalAdviseCall } from './connections.js';
import {
    buildWriterInjection,
    buildPulsePrompts,
    buildDirectorPrompts,
    buildWorkshopDecomposePrompts,
    buildWorkshopBrainstormPrompts,
} from './prompts.js';

let engineStatus = {
    busy: false,
    worker: null, // 'pulse' | 'director' | 'workshop' | null
    label: 'Готов',
    lastError: null,
};

const statusListeners = new Set();

export function onEngineStatusChange(fn) {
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

export function getEngineStatus() {
    return engineStatus;
}

/**
 * Formats the last N chat messages cleanly (stripping <think>, psyche HTML, old trackers).
 */
export function getRecentChatExcerpt(maxMessages = 6) {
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

export function getCharacterSummary() {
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
export function applyPulseResult(prevState, pulse, mesId = null) {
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
export function applyDirectorResult(prevState, dir, settings) {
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
export function shouldTriggerDirector(updatedState, settings) {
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
export function getFormattedWriterBlock() {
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
export function refreshPromptInjection({ clearOnly = false } = {}) {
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
export async function runPulseCycle({ manual = false, forceDirector = false } = {}) {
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
export async function runDirectorOnly(reason = 'Ручной пересмотр арок Шоураннером') {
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
export async function workshopCreateThreadFromIdea({ rawIdea, surpriseMe = false, requiredSeeds = 2 }) {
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
export async function workshopBrainstorm({ blindTwist = false } = {}) {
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
