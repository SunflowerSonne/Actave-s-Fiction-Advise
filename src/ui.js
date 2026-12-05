/**
 * Actave's Fiction Advise — Interactive Drawer UI, Settings Bindings & Editors
 */

import {
    SUPPORTED_SAVED_SOURCES,
    THREAD_PHASE_LABELS,
    MOMENTUM_LABELS,
    PACING_LABELS,
    createEmptyStoryState,
} from './constants.js';
import {
    getSettings,
    saveSettings,
    getStoryState,
    saveStoryState,
    importLegacyTrackersFromChat,
    uid,
} from './state.js';
import {
    getAvailableConnectionProfiles,
    upsertSavedConnection,
    removeSavedConnection,
    fetchModelsForSavedConnection,
    testSavedConnection,
} from './connections.js';
import {
    getEngineStatus,
    onEngineStatusChange,
    refreshPromptInjection,
    runPulseCycle,
    runDirectorOnly,
    workshopCreateThreadFromIdea,
    workshopBrainstorm,
    getFormattedWriterBlock,
} from './engine.js';
import { getRelevantCharacterNames } from './prompts.js';

let activeTab = 'threads'; // 'threads' | 'knowledge' | 'scene' | 'workshop' | 'connections'
let drawerOpen = false;
let brainstormProposals = [];
let editingConnectionId = null;
let statusListenerBound = false;

export function escapeHtml(str) {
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
export function getFallbackSettingsHtml() {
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

export function syncSettingsInputs() {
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

export function bindSettingsPanelEvents() {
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
export function mountGlobalUI() {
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

export function toggleDrawer(forceState = null) {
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

export function renderDrawer() {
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
