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

import { SOURCE_TO_SECRET_KEY } from './constants.js';
import { getSettings, saveSettings, uid } from './state.js';

let internalCallDepth = 0;

export function isInternalAdviseCall() {
    return internalCallDepth > 0;
}

/**
 * Unwraps nested Error.cause chains (e.g., from ConnectionManagerRequestService.sendRequest)
 * while masking anything resembling an API key.
 */
export function unwrapError(err) {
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

export function normalizeBaseUrl(url) {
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
export function extractTextFromResponse(resp) {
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
export function extractJsonObject(rawText) {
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
export function getAvailableConnectionProfiles() {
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
export async function writeServerSecret(source, rawApiKey, label) {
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

export async function deleteServerSecret(secretKeyType, secretId) {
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
export async function upsertSavedConnection({ id, name, source, apiUrl, model, rawApiKey, postProcessing }) {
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

export async function removeSavedConnection(connId) {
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
export async function fetchModelsForSavedConnection({ source, apiUrl, secretId, rawApiKey, tempLabel }) {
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
export async function callWorkerLLM(role, { systemPrompt, userPrompt, signal = null }) {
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
export async function testSavedConnection(connId) {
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
