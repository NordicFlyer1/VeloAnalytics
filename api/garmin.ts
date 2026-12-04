const GARMIN_API_BASE_URL = 'https://personal.connectapi.garmin.com';
const UPSTREAM_TIMEOUT_MS = 25_000;

const ALLOWED_METHODS = new Set(['GET', 'POST', 'HEAD', 'OPTIONS']);

const SAFE_RESPONSE_HEADERS = [
  'content-type',
  'www-authenticate',
  'cache-control',
  'content-disposition',
  'retry-after',
] as const;

function buildCorsHeaders(): Headers {
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization, Accept, Content-Type');
  return headers;
}

function resolveGarminTargetUrl(requestUrl: string): URL | null {
  const incoming = new URL(requestUrl);
  const queryPath = incoming.searchParams.get('__garmin_path');
  incoming.searchParams.delete('__garmin_path');

  const rawSubpath =
    queryPath !== null
      ? queryPath
      : incoming.pathname.replace(/^\/api\/garmin\/?/, '');

  const normalizedSubpath = rawSubpath.replace(/^\/+/, '');
  if (!normalizedSubpath) {
    return null;
  }

  // Guard against SSRF / protocol injection / path traversal
  if (
    normalizedSubpath.includes('://') ||
    normalizedSubpath.startsWith('//') ||
    normalizedSubpath.split('/').some((seg) => seg === '..' || seg === '.')
  ) {
    return null;
  }

  const target = new URL(`/${normalizedSubpath}`, GARMIN_API_BASE_URL);
  if (target.origin !== GARMIN_API_BASE_URL) {
    return null;
  }

  const remainingQuery = incoming.searchParams.toString();
  if (remainingQuery) {
    target.search = remainingQuery;
  }

  return target;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const method = request.method.toUpperCase();

    if (!ALLOWED_METHODS.has(method)) {
      return new Response(JSON.stringify({ error: `Method ${method} not allowed` }), {
        status: 405,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(),
      });
    }

    const targetUrl = resolveGarminTargetUrl(request.url);
    if (!targetUrl) {
      return new Response(JSON.stringify({ error: 'Invalid or missing Garmin API path' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Forward only clean API headers (strip Origin, Referer, Cookie, Sec-Fetch-*, x-vercel-*, etc.)
    const upstreamHeaders = new Headers();
    const authHeader = request.headers.get('authorization');
    if (authHeader) {
      upstreamHeaders.set('authorization', authHeader);
    }
    const acceptHeader = request.headers.get('accept');
    upstreamHeaders.set('accept', acceptHeader || 'application/json, text/plain, */*');
    upstreamHeaders.set('user-agent', 'VeloAnalytics/2.0.2');

    let upstreamBody: ArrayBuffer | undefined;
    if (method !== 'GET' && method !== 'HEAD') {
      const incomingBytes = await request.arrayBuffer();
      if (incomingBytes.byteLength > 0) {
        upstreamBody = incomingBytes;
        const contentType = request.headers.get('content-type');
        if (contentType) {
          upstreamHeaders.set('content-type', contentType);
        }
      } else {
        upstreamHeaders.set('content-length', '0');
      }
    }

    let upstreamResponse: Response;
    try {
      upstreamResponse = await fetch(targetUrl.toString(), {
        method,
        headers: upstreamHeaders,
        body: upstreamBody,
        redirect: 'follow',
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch (err: any) {
      const detail = err?.message || 'Upstream network or timeout error';
      console.error(`[api/garmin] Upstream fetch error (${method} ${targetUrl.pathname}):`, detail);
      return new Response(
        JSON.stringify({
          error: 'Failed to reach Garmin Connect upstream server',
          detail,
        }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    if (!upstreamResponse.ok) {
      console.warn(
        `[api/garmin] Upstream returned ${upstreamResponse.status} for ${method} ${targetUrl.pathname}`
      );
    }

    const responseBuffer = method === 'HEAD'
      ? new ArrayBuffer(0)
      : await upstreamResponse.arrayBuffer();

    const responseHeaders = buildCorsHeaders();
    for (const headerName of SAFE_RESPONSE_HEADERS) {
      const value = upstreamResponse.headers.get(headerName);
      if (value) {
        responseHeaders.set(headerName, value);
      }
    }
    responseHeaders.set('content-length', String(responseBuffer.byteLength));

    return new Response(method === 'HEAD' ? null : responseBuffer, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  },
};
