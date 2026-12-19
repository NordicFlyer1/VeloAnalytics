import { Channel, invoke } from '@tauri-apps/api/core';

type RustLoopbackStreamEvent =
  | { event: 'meta'; data: { status: number; contentType: string } }
  | { event: 'chunk'; data: number[] };

export function isLoopbackHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === '127.0.0.1' ||
        parsed.hostname === 'localhost' ||
        parsed.hostname === '[::1]' ||
        parsed.hostname === '::1')
    );
  } catch {
    return false;
  }
}

/**
 * Streams an HTTP POST directly via the native Rust `local_ai_chat_stream` command
 * (reqwest with zero Origin/Referer/Sec-Fetch-* headers) and wraps it in a standard Response.
 */
export async function fetchViaRustLoopback(
  url: string,
  body: string,
  apiKey?: string,
  signal?: AbortSignal
): Promise<Response> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const requestId = `local-ai-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  let metaSettled = false;
  let streamClosed = false;
  let resolveMeta!: (res: Response) => void;
  let rejectMeta!: (err: unknown) => void;
  let streamController: ReadableStreamDefaultController<Uint8Array> | null = null;

  const metaPromise = new Promise<Response>((resolve, reject) => {
    resolveMeta = resolve;
    rejectMeta = reject;
  });

  const bodyStream = new ReadableStream<Uint8Array>({
    start(controller) {
      streamController = controller;
    },
    cancel() {
      streamClosed = true;
      void invoke('cancel_local_ai_stream', { requestId }).catch(() => {});
    }
  });

  const onEvent = new Channel<RustLoopbackStreamEvent>();
  onEvent.onmessage = (msg) => {
    if (msg.event === 'meta') {
      if (!metaSettled) {
        metaSettled = true;
        const { status, contentType } = msg.data;
        const responseBody = [101, 103, 204, 205, 304].includes(status) ? null : bodyStream;
        const headers = new Headers();
        if (contentType) headers.set('Content-Type', contentType);
        resolveMeta(new Response(responseBody, { status, headers }));
      }
    } else if (msg.event === 'chunk') {
      if (!streamClosed && streamController) {
        try {
          streamController.enqueue(new Uint8Array(msg.data));
        } catch {
          // Stream already closed/cancelled
        }
      }
    }
  };

  const onAbort = () => {
    void invoke('cancel_local_ai_stream', { requestId }).catch(() => {});
    const abortErr = new DOMException('Aborted', 'AbortError');
    if (!metaSettled) {
      metaSettled = true;
      rejectMeta(abortErr);
    }
    if (!streamClosed && streamController) {
      streamClosed = true;
      try {
        streamController.error(abortErr);
      } catch {
        // Ignore if already closed
      }
    }
  };

  signal?.addEventListener('abort', onAbort, { once: true });

  invoke('local_ai_chat_stream', {
    requestId,
    url,
    body,
    apiKey: apiKey?.trim() ? apiKey.trim() : null,
    onEvent
  })
    .then(() => {
      signal?.removeEventListener('abort', onAbort);
      if (!metaSettled) {
        metaSettled = true;
        rejectMeta(new Error('Local AI server closed connection without sending HTTP headers.'));
        return;
      }
      if (!streamClosed && streamController) {
        streamClosed = true;
        try {
          streamController.close();
        } catch {
          // Ignore if already closed
        }
      }
    })
    .catch((err) => {
      signal?.removeEventListener('abort', onAbort);
      if (!metaSettled) {
        metaSettled = true;
        rejectMeta(err);
        return;
      }
      if (!streamClosed && streamController) {
        streamClosed = true;
        try {
          streamController.error(err);
        } catch {
          // Ignore if already closed
        }
      }
    });

  return metaPromise;
}
