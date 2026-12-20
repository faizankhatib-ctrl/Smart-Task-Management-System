import ApiError from '../utils/ApiError.js';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../models/Task.js';

const getAIStatus = () => {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    };
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    };
  }

  return {
    configured: false,
    provider: null,
    model: null,
  };
};

const extractJsonObject = (rawText) => {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new ApiError(502, 'AI provider returned an empty response');
  }
  let stripped = rawText.trim();
  const fenceMatch = stripped.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    stripped = fenceMatch[1].trim();
  } else {
    stripped = stripped
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  try {
    return JSON.parse(stripped);
  } catch {
    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
      } catch {
        // Fall through to ApiError
      }
    }
    throw new ApiError(502, 'AI provider returned malformed JSON output');
  }
};

const AI_TIMEOUT_MS = 25000;

const fetchWithTimeout = async (url, options, timeoutMs = AI_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError(504, 'AI provider request timed out after 25 seconds');
    }
    throw new ApiError(502, err?.message || 'Failed to reach AI provider');
  } finally {
    clearTimeout(timer);
  }
};

const callStructuredLLM = async ({ systemPrompt, userPrompt }) => {
  try {
    const status = getAIStatus();
    if (!status.configured) {
      throw new ApiError(
        503,
        'AI Assistant is not configured on the server. Add GEMINI_API_KEY or OPENAI_API_KEY to server environment variables.'
      );
    }

    if (status.provider === 'gemini') {
      const apiKey = process.env.GEMINI_API_KEY.trim();
      const model = status.model.replace(/^models\//, '');
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const primaryBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
        },
      });

      let res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: primaryBody,
      });

      let data = await res.json().catch(() => null);

      // Retry once with minimal payload if Gemini returns HTTP 400
      if (res.status === 400) {
        const minimalBody = JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemPrompt}\n\nRespond with valid JSON only.\n\n${userPrompt}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1024,
          },
        });

        res = await fetchWithTimeout(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: minimalBody,
        });
        data = await res.json().catch(() => null);
      }

      if (!res.ok) {
        throw new ApiError(
          502,
          data?.error?.message || `Gemini API request failed (${res.status})`
        );
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return { status, parsed: extractJsonObject(text) };
    }

    // OpenAI Chat Completions
    const apiKey = process.env.OPENAI_API_KEY.trim();
    const res = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: status.model,
        temperature: 0.3,
        max_tokens: 1024,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new ApiError(
        502,
        data?.error?.message || `OpenAI API request failed (${res.status})`
      );
    }

    const text = data?.choices?.[0]?.message?.content || '';
    return { status, parsed: extractJsonObject(text) };
  } catch (err) {
    console.error('[AI Service Error]:', err.message);
    throw err;
  }
};

const normalizeDateStr = (value) => {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return '';
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? '' : trimmed;
};

const clampHours = (val, fallback = 1) => {
  const num = Number(val);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) return fallback;
  return Math.min(1000, Math.round(num * 10) / 10);
};

const parseNaturalLanguageToTask = async (text, todayIso) => {
  const systemPrompt = [
    'You are TaskFlow AI, a senior technical project planner.',
    'Convert the user natural-language request into ONE structured JSON task.',
    'Return strict JSON with keys:',
    'title (string, 2-120 chars), description (string, max 500 chars),',
    `priority (one of ${TASK_PRIORITIES.join(', ')}),`,
    'dueDate (YYYY-MM-DD string relative to today, or empty string if unspecified),',
    `category (prefer one of ${TASK_CATEGORIES.join(', ')}),`,
    'tags (array of up to 5 lowercase short strings),',
    'estimatedHours (number 0-100),',
    'subtasks (array of up to 5 objects { "title": string, "completed": false }),',
    'priorityReasoning (1 concise sentence explaining priority choice),',
    'deadlineReasoning (1 concise sentence explaining suggested due date).',
  ].join(' ');

  const { status, parsed } = await callStructuredLLM({
    systemPrompt,
    userPrompt: `Today's UTC date is ${todayIso}.\nUser request: "${text}"`,
  });

  const priority = TASK_PRIORITIES.includes(parsed?.priority)
    ? parsed.priority
    : 'Medium';
  const category =
    typeof parsed?.category === 'string' && parsed.category.trim()
      ? parsed.category.trim().slice(0, 40)
      : 'General';

  return {
    provider: status.provider,
    model: status.model,
    suggestion: {
      title: String(parsed?.title || text).trim().slice(0, 120),
      description: String(parsed?.description || '').trim().slice(0, 1000),
      priority,
      status: 'Pending',
      dueDate: normalizeDateStr(parsed?.dueDate),
      category,
      tags: Array.isArray(parsed?.tags)
        ? parsed.tags
            .map((t) => String(t).trim().replace(/^#/, '').slice(0, 30))
            .filter(Boolean)
            .slice(0, 5)
        : [],
      estimatedHours: clampHours(parsed?.estimatedHours, 1),
      subtasks: Array.isArray(parsed?.subtasks)
        ? parsed.subtasks
            .map((s) => ({
              title: String(s?.title || s || '').trim().slice(0, 120),
              completed: false,
            }))
            .filter((s) => s.title.length > 0)
            .slice(0, 6)
        : [],
      priorityReasoning: String(parsed?.priorityReasoning || '').trim(),
      deadlineReasoning: String(parsed?.deadlineReasoning || '').trim(),
    },
  };
};

const generateProjectPlan = async ({ goal, timeframeWeeks = 4, todayIso }) => {
  const systemPrompt = [
    'You are TaskFlow AI, an expert agile delivery architect.',
    'Generate a structured project plan in strict JSON with keys:',
    'project: { name (2-80 chars), description, priority (Low|Medium|High), startDate (YYYY-MM-DD), endDate (YYYY-MM-DD) },',
    'milestones: array of 3-5 { title, dueDate (YYYY-MM-DD) },',
    'tasks: array of 4-8 actionable { title, description, priority (Low|Medium|High), dueDate (YYYY-MM-DD), category, estimatedHours (number), subtasks: [{ title, completed: false }] },',
    'planningNotes: concise 2-sentence strategic summary.',
  ].join(' ');

  const { status, parsed } = await callStructuredLLM({
    systemPrompt,
    userPrompt: `Today's UTC date is ${todayIso}. Target timeframe: ${timeframeWeeks} week(s).\nProject goal: "${goal}"`,
  });

  const proj = parsed?.project || {};
  return {
    provider: status.provider,
    model: status.model,
    plan: {
      project: {
        name: String(proj.name || 'AI Planned Project').trim().slice(0, 80),
        description: String(proj.description || goal).trim().slice(0, 1000),
        priority: TASK_PRIORITIES.includes(proj.priority)
          ? proj.priority
          : 'Medium',
        status: 'Planning',
        startDate: normalizeDateStr(proj.startDate) || todayIso,
        endDate: normalizeDateStr(proj.endDate),
      },
      milestones: Array.isArray(parsed?.milestones)
        ? parsed.milestones
            .map((m) => ({
              title: String(m?.title || '').trim().slice(0, 120),
              dueDate: normalizeDateStr(m?.dueDate),
            }))
            .filter((m) => m.title)
            .slice(0, 6)
        : [],
      tasks: Array.isArray(parsed?.tasks)
        ? parsed.tasks
            .map((t) => ({
              title: String(t?.title || '').trim().slice(0, 120),
              description: String(t?.description || '').trim().slice(0, 1000),
              priority: TASK_PRIORITIES.includes(t?.priority)
                ? t.priority
                : 'Medium',
              dueDate: normalizeDateStr(t?.dueDate),
              category:
                typeof t?.category === 'string' && t.category.trim()
                  ? t.category.trim().slice(0, 40)
                  : 'General',
              estimatedHours: clampHours(t?.estimatedHours, 2),
              subtasks: Array.isArray(t?.subtasks)
                ? t.subtasks
                    .map((s) => ({
                      title: String(s?.title || s || '').trim().slice(0, 120),
                      completed: false,
                    }))
                    .filter((s) => s.title)
                    .slice(0, 5)
                : [],
            }))
            .filter((t) => t.title)
            .slice(0, 10)
        : [],
      planningNotes: String(parsed?.planningNotes || '').trim(),
    },
  };
};

const analyzeWorkspaceWithAI = async ({ tasks, projects, scopeLabel, todayIso }) => {
  const systemPrompt = [
    'You are TaskFlow AI, a productivity & risk-analysis assistant.',
    'Analyze the user real tasks and projects JSON and return strict JSON with keys:',
    'summary (2-3 sentence executive summary),',
    'progressAnalysis (2-3 sentence velocity/completion insight),',
    'risks: array of up to 5 { title, severity (High|Medium|Low), reason, recommendation },',
    'recommendations: array of 3-5 concrete, actionable next steps.',
  ].join(' ');

  const compactTasks = tasks.slice(0, 60).map((t) => ({
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : null,
    estimatedHours: t.estimatedHours || 0,
    actualHours: t.actualHours || 0,
    blockedCount: Array.isArray(t.dependencies) ? t.dependencies.length : 0,
  }));

  const compactProjects = projects.slice(0, 20).map((p) => ({
    name: p.name,
    status: p.status,
    priority: p.priority,
    endDate: p.endDate ? new Date(p.endDate).toISOString().slice(0, 10) : null,
  }));

  const { status, parsed } = await callStructuredLLM({
    systemPrompt,
    userPrompt: `Today's UTC date: ${todayIso}. Scope: ${scopeLabel}.\nProjects: ${JSON.stringify(
      compactProjects
    )}\nTasks: ${JSON.stringify(compactTasks)}`,
  });

  return {
    provider: status.provider,
    model: status.model,
    analysis: {
      summary: String(parsed?.summary || '').trim(),
      progressAnalysis: String(parsed?.progressAnalysis || '').trim(),
      risks: Array.isArray(parsed?.risks)
        ? parsed.risks.slice(0, 6).map((r) => ({
            title: String(r?.title || 'Risk').trim(),
            severity: TASK_PRIORITIES.includes(r?.severity)
              ? r.severity
              : 'Medium',
            reason: String(r?.reason || '').trim(),
            recommendation: String(r?.recommendation || '').trim(),
          }))
        : [],
      recommendations: Array.isArray(parsed?.recommendations)
        ? parsed.recommendations.map((rec) => String(rec).trim()).filter(Boolean)
        : [],
    },
  };
};

export {
  getAIStatus,
  parseNaturalLanguageToTask,
  generateProjectPlan,
  analyzeWorkspaceWithAI,
};
