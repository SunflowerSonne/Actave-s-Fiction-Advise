/**
 * Actave's Fiction Advise — Story Director & Trackers for SillyTavern
 * Entry Point (ES Module)
 */

import { MACRO_NAME } from './src/constants.js';
import {
    getSettings,
    saveSettings,
    getStoryState,
    reconcileTimelineWithChat,
} from './src/state.js';
import { isInternalAdviseCall } from './src/connections.js';
import {
    getFormattedWriterBlock,
    refreshPromptInjection,
    runPulseCycle,
    runDirectorOnly,
} from './src/engine.js';
import {
    getFallbackSettingsHtml,
    bindSettingsPanelEvents,
    syncSettingsInputs,
    mountGlobalUI,
    toggleDrawer,
    renderDrawer,
} from './src/ui.js';

let coreWired = false;
let lastAutoProcessedKey = '';

/**
 * Global Prompt Interceptor (referenced in manifest.json -> "generate_interceptor")
 * Runs sequentially before non-dry-run generations.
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

/**
 * Registers {{actave_advise}} (and {{actave_advice}} alias) across BOTH SillyTavern macro engines
 * (default MacrosParser AND experimental MacroEngine) so it always resolves in presets.
 */
function registerAdviseMacros() {
    const context = SillyTavern.getContext();
    const macroNames = [MACRO_NAME, 'actave_advice'];
    const description = "Injects Actave's Fiction Advise filtered scene state, epistemic firewall, and spoiler-free pacing brief.";

    for (const name of macroNames) {
        // 1. Standard MacrosParser (default in SillyTavern release)
        if (typeof context.registerMacro === 'function') {
            try {
                context.registerMacro(name, () => getFormattedWriterBlock(), description);
            } catch (err) {
                console.warn(`[Actave's Fiction Advise] registerMacro(${name}) warning:`, err);
            }
        }

        // 2. Experimental MacroSystem (when enabled in Power User settings)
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

/**
 * Registers STscript slash commands (/advise, /afa, /afa-pulse, /afa-director, /afa-fog).
 */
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

/**
 * Loads settings.html directly relative to index.js (avoiding Handlebars {{macro}} collisions)
 * and appends it to SillyTavern's Extensions Settings panel. Idempotent & retry-safe.
 */
async function mountSettingsPanel() {
    if (document.querySelector('.actaves-fiction-advise-settings')) return true;

    const container = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!container) return false;

    let html = '';
    try {
        const settingsUrl = new URL('./settings.html', import.meta.url);
        const resp = await fetch(settingsUrl.href, { cache: 'no-cache' });
        if (resp.ok) {
            html = await resp.text();
        }
    } catch {
        html = '';
    }

    if (!html) {
        html = getFallbackSettingsHtml();
    }

    if (!document.querySelector('.actaves-fiction-advise-settings')) {
        $(container).append(html);
        bindSettingsPanelEvents();
    }
    return true;
}

/**
 * Idempotently mounts all UI entry points (Extensions Settings drawer, Magic Wand menu item,
 * Send Bar feather icon, and slide-over panel). Retries automatically if SillyTavern's DOM
 * is still finishing layout.
 */
async function ensureAllUiMounted() {
    try {
        await mountSettingsPanel();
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
    await ensureAllUiMounted();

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

    // Self-healing UI mount retries in case dynamic ST panels finish rendering slightly later
    for (const delayMs of [300, 1200, 3000]) {
        setTimeout(() => {
            ensureAllUiMounted();
        }, delayMs);
    }

    console.log("[Actave's Fiction Advise] Initialized successfully.");
}

// Run immediately on module load via jQuery ready (works BOTH on cold boot AND live extension install!)
if (typeof jQuery === 'function') {
    jQuery(async () => {
        await initActaveFictionAdvise();
    });
} else {
    initActaveFictionAdvise();
}
