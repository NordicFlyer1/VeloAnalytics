import { GoogleGenAI } from '@google/genai';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { AISettings, ChatMessage } from '../../types';
import { getEffectiveSystemPrompt } from '../promptPresets';
import { isTauriEnvironment } from '../garmin/garminFetchWrapper';
import { isCompactAppleFmSystem } from './coachContextBuilder';
import { isLoopbackHttpUrl, fetchViaRustLoopback } from './rustLoopbackTransport';

export interface StreamCoachCallbacks {
  onToken: (delta: string, fullText: string) => void;
  signal?: AbortSignal;
}

const FULL_CONTEXT_GLOSSARY = `Metric & Abbreviation Glossary (always translate abbreviations into plain English for human reading and Text-to-Speech):
- restingHR / RHR = resting heart rate (BPM = beats per minute); avgHR / maxHR = average / maximum heart rate; overnightHRV / HRV = heart rate variability (RMSSD, milliseconds).
- criticalPower / CP = Critical Power (watts); wPrime / W' = anaerobic work capacity (joules); W'bal = W-prime balance; xPower = 25s exponentially smoothed power; workKJ = mechanical work in kilojoules.
- bikeScore / stressSource: bikeScore = cycling BikeScore™ dose; paceLoad = PaceLoad (Minetti Grade-Adjusted Pace GAP for running, Critical Swim Speed CSS³ for swimming); hrss = Banister Heart Rate Reserve (HRR) stress score (HRSS); srpe = Foster session rate of perceived exertion (sRPE, 1–10 RPE scale). All normalized to 100 points per hour at threshold.
- relativeIntensity / RI = Relative Intensity (ratio of effort to threshold); efficiencyFactor / EF = Efficiency Factor (xPower ÷ average heart rate); paceEF = pace efficiency (meters per minute ÷ average heart rate).
- aerobicDecoupling (Pw:HR) & paceDecoupling (Pa:HR) = first-half vs. second-half cardiovascular efficiency drift (%).
- fitness (LTS) = 42-day rolling Long-Term Stress; fatigue (STS) = 7-day rolling Short-Term Stress; form (SB) = Stress Balance (Fitness minus Fatigue); readiness / VRS = Velo Readiness Score (0–100).
- swim: avgPaceSecPer100m = pace per 100 meters; avgSwolf = SWOLF swim efficiency score (length seconds + strokes).
- strength: activeSets = working sets; totalReps = repetitions; totalVolumeKg = tonnage in kilograms; topWeightKg = peak load in kilograms; patterns = movement categories (lowerCompound, upperPull, upperPush, coreStability, conditioning).
- skiing = cross-country (XC) skiing; avgPaceSecPerKm / bestPaceSecPerKm = pace in seconds per kilometer.`;

const COMPACT_CONTEXT_GLOSSARY = `Abbreviations: restingHR/RHR=resting heart rate, HRV=heart rate variability, CP=Critical Power, W'=anaerobic capacity, RI=Relative Intensity, EF=Efficiency Factor, Pw:HR/Pa:HR=aerobic decoupling, HRSS=heart-rate stress score, sRPE/RPE=perceived exertion, LTS/fitness=42d load, STS/fatigue=7d load, SB/form=LTS-STS, XC=cross-country skiing, totalVolumeKg=strength tonnage (kg). Spell abbreviations out in plain English.`;

export function buildSystemInstructionWithContext(settings: AISettings, context: string): string {
  const activePrompt = getEffectiveSystemPrompt(settings);
  if (!context) return activePrompt;
  const glossary = isCompactAppleFmSystem(settings) ? COMPACT_CONTEXT_GLOSSARY : FULL_CONTEXT_GLOSSARY;
  return `${activePrompt}\n\n${glossary}\n\nAthlete Telemetry Context (JSON):\n${context}`;
}

/**
 * Parses Server-Sent Events (SSE) / OpenAI-compatible streaming responses
 * (used by OpenAI, Groq, Ollama, LM Studio, oMLX, and Apple FM).
 * Falls back cleanly to single JSON extraction if a server ignores `stream: true`.
 */
async function readOpenAICompatibleStream(
  response: Response,
  callbacks: StreamCoachCallbacks,
  providerLabel: string
): Promise<string> {
  const contentType = response.headers.get('content-type') || '';

  if (!response.body || (contentType.includes('application/json') && !contentType.includes('event-stream'))) {
    const data = await response.json();
    const text =
      data?.choices?.[0]?.message?.content ??
      data?.message?.content ??
      data?.response ??
      '';
    if (!text) {
      throw new Error(`${providerLabel} returned an empty or malformed response. Check if the model is loaded.`);
    }
    callbacks.onToken(text, text);
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(':')) return;

    const payload = line.startsWith('data:') ? line.slice(5).trim() : line;
    if (!payload || payload === '[DONE]') return;

    let parsed: any;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }

    if (parsed?.error) {
      const errMsg = typeof parsed.error === 'string'
        ? parsed.error
        : parsed.error.message || JSON.stringify(parsed.error);
      throw new Error(`${providerLabel} Stream Error: ${errMsg}`);
    }

    const delta =
      parsed?.choices?.[0]?.delta?.content ??
      parsed?.choices?.[0]?.text ??
      parsed?.message?.content ??
      '';

    if (delta) {
      fullText += delta;
      callbacks.onToken(delta, fullText);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      processLine(line);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    for (const line of buffer.split(/\r?\n/)) {
      processLine(line);
    }
  }

  if (!fullText) {
    throw new Error(`${providerLabel} returned an empty stream. Check if the model is loaded.`);
  }

  return fullText;
}

/**
 * Handles streaming communication with Cloud-based Gemini
 */
export async function callGeminiStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey =
    settings.geminiApiKey ||
    import.meta.env.VITE_GEMINI_API_KEY ||
    (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : undefined) ||
    (globalThis as any).GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Gemini API key is required. Please set VITE_GEMINI_API_KEY in .env or provide it in Settings.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const contents = messages.map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }]
  }));

  const responseStream = await ai.models.generateContentStream({
    model: settings.geminiModel || 'gemini-3.8-flash',
    contents,
    config: {
      systemInstruction,
      ...(callbacks.signal ? { abortSignal: callbacks.signal } : {})
    }
  });

  let fullText = '';
  for await (const chunk of responseStream) {
    if (callbacks.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const delta = chunk.text ?? '';
    if (delta) {
      fullText += delta;
      callbacks.onToken(delta, fullText);
    }
  }

  if (!fullText) {
    const fallback = 'The coach is speechless.';
    callbacks.onToken(fallback, fallback);
    return fallback;
  }

  return fullText;
}

/**
 * Handles streaming communication with OpenAI
 */
export async function callOpenAIStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey = settings.openaiApiKey;
  if (!apiKey) throw new Error('OpenAI API key is missing.');

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: callbacks.signal,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o',
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ],
      temperature: 0.7,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI Error: ${err}`);
  }

  return readOpenAICompatibleStream(response, callbacks, 'OpenAI');
}

/**
 * Handles streaming communication with Anthropic (SSE)
 */
export async function callAnthropicStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey = settings.anthropicApiKey;
  if (!apiKey) throw new Error('Anthropic API key is missing.');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: callbacks.signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'dangerously-allow-browser': 'true' // In a production browser app, you should proxy this, but for a local/BYOK app it is common
    },
    body: JSON.stringify({
      model: settings.anthropicModel || 'claude-3-5-sonnet-20240620',
      system: systemInstruction,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      max_tokens: 1024,
      temperature: 0.7,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic Error: ${err}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.body || (contentType.includes('application/json') && !contentType.includes('event-stream'))) {
    const data = await response.json();
    const text = data?.content?.[0]?.text || '';
    if (!text) throw new Error('Anthropic returned an empty response.');
    callbacks.onToken(text, text);
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return;

    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;

    let parsed: any;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }

    if (parsed?.type === 'error') {
      throw new Error(`Anthropic Error: ${parsed.error?.message || JSON.stringify(parsed.error)}`);
    }

    if (parsed?.type === 'content_block_delta' && parsed?.delta?.type === 'text_delta' && parsed.delta.text) {
      const delta: string = parsed.delta.text;
      fullText += delta;
      callbacks.onToken(delta, fullText);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      processLine(line);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    for (const line of buffer.split(/\r?\n/)) {
      processLine(line);
    }
  }

  if (!fullText) {
    throw new Error('Anthropic returned an empty stream.');
  }

  return fullText;
}

/**
 * Handles streaming communication with Groq (OpenAI-compatible)
 */
export async function callGroqStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey = settings.groqApiKey;
  if (!apiKey) throw new Error('Groq API key is missing.');

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: callbacks.signal,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: settings.groqModel || 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ],
      temperature: 0.7,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq Error: ${err}`);
  }

  return readOpenAICompatibleStream(response, callbacks, 'Groq');
}

/**
 * Handles streaming communication with Local OpenAI-compatible APIs (Ollama / LM Studio / oMLX / Apple FM)
 */
export async function callLocalAIStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const provider = settings.provider;
  const rawUrl =
    provider === 'ollama' ? settings.ollamaUrl :
    provider === 'omlx' ? (settings.omlxUrl || 'http://127.0.0.1:8000') :
    provider === 'apple-fm' ? (settings.appleFmUrl || 'http://127.0.0.1:1976') :
    settings.lmStudioUrl;
  const model =
    provider === 'ollama' ? settings.ollamaModel :
    provider === 'omlx' ? (settings.omlxModel || 'mlx-community/gemma-3-4b-it-4bit') :
    provider === 'apple-fm' ? (settings.appleFmModel || 'system') :
    settings.lmStudioModel;
  const hostName =
    provider === 'ollama' ? 'Ollama' :
    provider === 'omlx' ? 'oMLX' :
    provider === 'apple-fm' ? 'Apple FM' :
    'LM Studio';

  const baseUrl = rawUrl.endsWith('/') ? rawUrl.slice(0, -1) : rawUrl;
  const url = `${baseUrl}/v1/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (provider === 'omlx' && settings.omlxApiKey?.trim()) {
    headers['Authorization'] = `Bearer ${settings.omlxApiKey.trim()}`;
  }

  const compactMode = isCompactAppleFmSystem(settings);
  let scopedMessages = compactMode
    ? messages.slice(-4).map(m => ({ role: m.role, content: m.content }))
    : messages.map(m => ({ role: m.role, content: m.content }));

  // Guard Apple FM on-device 4,096-token limit by trimming older turns if cumulative chars grow too large
  if (compactMode) {
    const MAX_COMPACT_INPUT_CHARS = 9000;
    const totalChars = () =>
      systemInstruction.length + scopedMessages.reduce((acc, m) => acc + m.content.length, 0);
    while (scopedMessages.length > 1 && totalChars() > MAX_COMPACT_INPUT_CHARS) {
      scopedMessages = scopedMessages.slice(1);
    }
  }

  const inTauri = isTauriEnvironment();
  const payloadBody = JSON.stringify({
    model: model || 'local-model',
    messages: [
      { role: 'system', content: systemInstruction },
      ...scopedMessages
    ],
    temperature: 0.7,
    stream: true
  });
  const omlxBearerKey = provider === 'omlx' ? settings.omlxApiKey : undefined;

  try {
    let response: Response;
    if (inTauri && isLoopbackHttpUrl(url)) {
      try {
        response = await fetchViaRustLoopback(url, payloadBody, omlxBearerKey, callbacks.signal);
      } catch (rustErr) {
        const rustMsg =
          typeof rustErr === 'string'
            ? rustErr
            : rustErr instanceof Error
            ? rustErr.message
            : '';
        if (rustMsg.toLowerCase().includes('not found')) {
          response = await (tauriFetch as unknown as typeof fetch)(url, {
            method: 'POST',
            signal: callbacks.signal,
            headers,
            body: payloadBody
          });
        } else {
          throw rustErr;
        }
      }
    } else {
      const httpFetch: typeof fetch = inTauri
        ? (tauriFetch as unknown as typeof fetch)
        : fetch;
      response = await httpFetch(url, {
        method: 'POST',
        signal: callbacks.signal,
        headers,
        body: payloadBody
      });
    }

    if (!response.ok) {
      const err = await response.text();
      if (response.status === 403 && !inTauri && err.toLowerCase().includes('cross-site')) {
        throw new Error(
          `${hostName} blocked the browser's cross-site request (HTTP 403). Use the VeloAnalytics macOS Desktop (Tauri) app or route through a local CORS-stripping reverse proxy.`
        );
      }
      throw new Error(`${hostName} error (${response.status}): ${err}`);
    }

    return await readOpenAICompatibleStream(response, callbacks, hostName);
  } catch (err) {
    console.error(`[VeloAnalytics ${hostName}] Raw local coach error:`, err);
    const rawMessage =
      err instanceof Error
        ? err.message
        : typeof err === 'string'
        ? err
        : err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string'
        ? (err as any).message
        : (() => {
            try {
              return JSON.stringify(err);
            } catch {
              return String(err);
            }
          })();

    const lowerMsg = rawMessage.toLowerCase();

    if (
      callbacks.signal?.aborted ||
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof Error && err.name === 'AbortError') ||
      lowerMsg.includes('aborted') ||
      lowerMsg.includes('request cancelled')
    ) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (compactMode && (lowerMsg.includes('exceeded the model\'s context size') || lowerMsg.includes('context size'))) {
      throw new Error(
        `Apple FM (system) exceeded its 4,096-token on-device limit. Clear the Coach chat, switch to the Local Analyst (8GB) prompt preset, or choose pcc (Apple Cloud) in Settings > Intelligence.`
      );
    }

    if (
      rawMessage.includes('Failed to fetch') ||
      lowerMsg.includes('connection refused') ||
      lowerMsg.includes('error sending request for url')
    ) {
      if (provider === 'apple-fm') {
        throw new Error(
          `Could not connect to Apple FM at ${rawUrl}. Ensure 'fm serve' is running on macOS 27+ (Apple Silicon). (${rawMessage})`
        );
      }
      throw new Error(`Could not connect to ${hostName} at ${rawUrl}. Ensure the server is running and accessible. (${rawMessage})`);
    }

    if (rawMessage && rawMessage !== '[object Object]' && rawMessage !== 'undefined' && rawMessage !== 'null') {
      throw new Error(rawMessage.startsWith(hostName) ? rawMessage : `${hostName}: ${rawMessage}`);
    }

    throw new Error(`An unknown error occurred while talking to ${hostName} at ${url}.`);
  }
}
