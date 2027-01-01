/**
 * Vercel Middleware for Basic Authentication
 * Uses native Web APIs supported by Vercel Edge Runtime
 */

export const config = {
  // Apply middleware to all routes except assets and API
  matcher: '/((?!api|_next/static|_next/image|favicon.ico|assets).*)',
};

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export default function middleware(req: Request) {
  const user = process.env.BASIC_AUTH_USER;
  const pass = process.env.BASIC_AUTH_PASSWORD;

  // If no auth variables are defined, allow the request (e.g. preview/local)
  if (!user || !pass) {
    return new Response(null, {
      headers: {
        'x-middleware-next': '1',
      },
    });
  }

  const authorization = req.headers.get('authorization');

  if (authorization && authorization.startsWith('Basic ')) {
    try {
      const authValue = authorization.slice(6).trim();
      const decoded = atob(authValue);
      const colonIdx = decoded.indexOf(':');

      if (colonIdx !== -1) {
        const u = decoded.slice(0, colonIdx);
        const p = decoded.slice(colonIdx + 1);
        const userOk = timingSafeEqual(u, user);
        const passOk = timingSafeEqual(p, pass);

        if (userOk && passOk) {
          // Authenticated - continue to next middleware/function
          return new Response(null, {
            headers: {
              'x-middleware-next': '1',
            },
          });
        }
      }
    } catch (e) {
      console.error('Basic Auth Decode Error:', e);
    }
  }

  // Not authenticated - Return 401 with WWW-Authenticate header
  return new Response('Authentication Required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Secure Area"',
      'Content-Type': 'text/plain',
    },
  });
}
