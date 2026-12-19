import { AISettings, ChatMessage } from '../types';
import {
  buildSystemInstructionWithContext,
  callGeminiStream,
  callOpenAIStream,
  callAnthropicStream,
  callGroqStream,
  callLocalAIStream,
  type StreamCoachCallbacks,
} from './intelligence/providerStreams';

export {
  isCompactAppleFmSystem,
  buildCoachContext,
} from './intelligence/coachContextBuilder';
export type { StreamCoachCallbacks };

/**
 * Streaming entry point for Velo Coach across all online and local providers.
 */
export async function streamCoachResponse(
  settings: AISettings,
  messages: ChatMessage[],
  context: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const systemInstruction = buildSystemInstructionWithContext(settings, context);

  try {
    switch (settings.provider) {
      case 'gemini':
        return await callGeminiStream(settings, messages, systemInstruction, callbacks);
      case 'openai':
        return await callOpenAIStream(settings, messages, systemInstruction, callbacks);
      case 'anthropic':
        return await callAnthropicStream(settings, messages, systemInstruction, callbacks);
      case 'groq':
        return await callGroqStream(settings, messages, systemInstruction, callbacks);
      case 'ollama':
      case 'lm-studio':
      case 'omlx':
      case 'apple-fm':
        return await callLocalAIStream(settings, messages, systemInstruction, callbacks);
      default:
        throw new Error(`Unsupported AI provider: ${settings.provider}`);
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    console.error('Coach API Error:', error);
    throw error;
  }
}

/**
 * Convenience non-streaming wrapper preserved for callers expecting a resolved string.
 */
export async function getCoachResponse(
  settings: AISettings,
  messages: ChatMessage[],
  context: string
): Promise<string> {
  return streamCoachResponse(settings, messages, context, {
    onToken: () => {}
  });
}
