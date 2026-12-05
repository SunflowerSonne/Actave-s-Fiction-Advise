/**
 * Actave's Fiction Advise — Constants & Default Configurations
 */

export const MODULE_NAME = 'actaves_fiction_advise';
export const EXTENSION_PROMPT_KEY = 'actaves_fiction_advise_prompt';
export const METADATA_KEY = 'actaves_fiction_advise_state_v1';
export const MACRO_NAME = 'actave_advise';

export const MAX_SNAPSHOTS = 30;

/**
 * Mapping of SillyTavern Chat Completion sources to server-side SECRET_KEYS
 * (matches SillyTavern src/endpoints/secrets.js)
 */
export const SOURCE_TO_SECRET_KEY = Object.freeze({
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

export const SUPPORTED_SAVED_SOURCES = Object.freeze([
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

export const THREAD_PHASES = Object.freeze({
    DORMANT: 'dormant',
    SEED: 'seed',
    PRESSURE: 'pressure',
    READY: 'ready',
    RESOLVED: 'resolved',
});

export const THREAD_PHASE_LABELS = Object.freeze({
    dormant: '💤 Спящая (не в промпте)',
    seed: '🌱 Посев (только симптом)',
    pressure: '🌩️ Нагнетание (тени и слухи)',
    ready: '🔥 Созрела (ждёт окна развязки)',
    resolved: '✅ Сыграла / Завершена',
});

export const MOMENTUM_LABELS = Object.freeze({
    continuous: '🔒 Сцена длится',
    scene_shift: '🚪 Смена сцены',
    timeskip: '⏳ Скачок времени',
    climax: '⚡ Пик / Кульминация',
    stagnation: '🕯️ Застой (нужен импульс)',
});

export const PACING_LABELS = Object.freeze({
    drift: '🌊 Drift (Атмосфера)',
    arc: '🏹 Arc (Движение)',
    aftermath: '🕯️ Aftermath (Передышка)',
});

export const DEFAULT_WORKER_SETTINGS = Object.freeze({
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

export const DEFAULT_SETTINGS = Object.freeze({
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

export function createEmptyStoryState() {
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
