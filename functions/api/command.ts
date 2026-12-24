// Cloudflare Pages Function: /api/command
// Forwards PIN-protected remote control commands to Google Apps Script doPost()

interface Env {
  APPS_SCRIPT_URL?: string;
}

interface EventContext<E> {
  request: Request;
  env: E;
}

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyaiIZJTV5arPVs6fK6KIirlEQD97UzPoyy4g3VBPyx2aguTXpQAuDcaDdyVf5sR7ASrw/exec';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestPost = async (context: EventContext<Env>): Promise<Response> => {
  const { request, env } = context;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, code: 'BAD_REQUEST', error: 'Invalid JSON body' }, 400);
  }

  const scriptUrl = env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL;
  const payload = JSON.stringify({
    action: 'command',
    pin: String(body.pin ?? ''),
    cmd: body.cmd ?? {},
  });

  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: payload,
    });

    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && text.trim().startsWith('<')) {
      return jsonResponse(
        {
          ok: false,
          code: 'UPSTREAM_HTML',
          error: 'Apps Script ยังไม่ได้อัปเดตเวอร์ชันใหม่ (โปรด Deploy New version หลังวาง Code.gs)',
        },
        502,
      );
    }

    const parsed = JSON.parse(text) as { ok?: boolean; code?: string };
    const statusCode =
      parsed.ok === true
        ? 200
        : parsed.code === 'INVALID_PIN'
          ? 401
          : parsed.code === 'PIN_LOCKED'
            ? 429
            : parsed.code === 'PIN_NOT_CONFIGURED'
              ? 503
              : 400;

    return jsonResponse(parsed, statusCode);
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        code: 'PROXY_ERROR',
        error: err instanceof Error ? err.message : String(err),
      },
      502,
    );
  }
};
