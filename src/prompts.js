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
export function getRelevantCharacterNames(state, recentText = '', userName = '', charName = '') {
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
export function buildWriterInjection(state, { recentText = '', userName = '{{user}}', charName = '{{char}}' } = {}) {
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
export function buildPulsePrompts(state, recentMessages, settings, { userName, charName }) {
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
export function buildDirectorPrompts(state, recentMessages, charContext, settings, { userName, charName, triggerReason }) {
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
export function buildWorkshopDecomposePrompts({ rawIdea, surpriseMe, requiredSeeds, state, recentMessages, charContext, settings, userName, charName }) {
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
export function buildWorkshopBrainstormPrompts({ count = 3, blindMode = false, state, recentMessages, charContext, settings, userName, charName }) {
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
