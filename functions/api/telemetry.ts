// Cloudflare Pages Function: /api/telemetry
// Proxies requests to Google Apps Script (doGet) OR Google Sheets API v4
// Benefits: zero CORS issues, edge micro-caching, keeps Sheet & API secrets private.

interface Env {
  APPS_SCRIPT_URL?: string;
  API_SECRET?: string;
  SHEET_ID?: string;
  SHEET_NAME?: string;
  GOOGLE_API_KEY?: string;
}

interface EventContext<E> {
  request: Request;
  env: E;
}

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyaiIZJTV5arPVs6fK6KIirlEQD97UzPoyy4g3VBPyx2aguTXpQAuDcaDdyVf5sR7ASrw/exec';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200, maxAge = 8): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? `public, s-maxage=${maxAge}, stale-while-revalidate=15` : 'no-store',
      ...CORS_HEADERS,
    },
  });
}

function serialToIso(serial: number): string {
  // Google Sheets epoch: 1899-12-30 in UTC; sheet timezone is Asia/Bangkok (UTC+7)
  const utcMs = Math.round((serial - 25569) * 86400 * 1000) - 7 * 3600 * 1000;
  return new Date(utcMs).toISOString();
}

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestGet = async (context: EventContext<Env>): Promise<Response> => {
  const { request, env } = context;
  const reqUrl = new URL(request.url);
  const range = (reqUrl.searchParams.get('range') || '24h').toLowerCase();
  const limitParam = reqUrl.searchParams.get('limit');
  const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 300, 10), 2000) : 400;

  // Option 1: Google Sheets API v4 (if SHEET_ID + GOOGLE_API_KEY configured in Cloudflare env)
  if (env.SHEET_ID && env.GOOGLE_API_KEY) {
    try {
      const sheetName = env.SHEET_NAME || 'ชีต1';
      const encodedRange = encodeURIComponent(`${sheetName}!A1:L`);
      const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${env.SHEET_ID}/values/${encodedRange}?valueRenderOption=UNFORMATTED_VALUE&key=${env.GOOGLE_API_KEY}`;
      const res = await fetch(apiUrl, { cf: { cacheTtl: 8 } } as RequestInit);
      if (!res.ok) {
        const errText = await res.text();
        return jsonResponse({ ok: false, error: `Sheets API ${res.status}`, detail: errText.slice(0, 200) }, 502);
      }
      const data = (await res.json()) as { values?: unknown[][] };
      const values = data.values || [];
      const rows = values
        .slice(1)
        .filter((r) => String(r[2] ?? '') !== 'TEST' && r[0] != null)
        .map((r) => {
          const tsRaw = r[0];
          const ts = typeof tsRaw === 'number' ? serialToIso(tsRaw) : String(tsRaw);
          return {
            ts,
            up: Number(r[1] ?? 0),
            fw: String(r[2] ?? ''),
            t: Number(r[3] ?? -99.9),
            h: Number(r[4] ?? -1),
            t_set: Number(r[5] ?? 28),
            h_set: Number(r[6] ?? 65),
            st: String(r[7] ?? 'IDLE'),
            heat: Number(r[8] ?? 0) === 1,
            cool: Number(r[9] ?? 0) === 1,
            humid: Number(r[10] ?? 0) === 1,
            rssi: Number(r[11] ?? 0),
          };
        });

      const nowMs = Date.now();
      const rangeMsMap: Record<string, number> = {
        '1h': 3600_000,
        '6h': 6 * 3600_000,
        '24h': 24 * 3600_000,
        '7d': 7 * 24 * 3600_000,
      };
      const cutoff = rangeMsMap[range] ? nowMs - rangeMsMap[range] : 0;
      const filtered = cutoff > 0 ? rows.filter((r) => new Date(r.ts).getTime() >= cutoff) : rows;

      return jsonResponse({
        ok: true,
        source: 'sheets-api-v4',
        range,
        totalRows: rows.length,
        returnedRows: filtered.length,
        latest: rows.length > 0 ? rows[rows.length - 1] : null,
        rows: filtered.slice(-limit),
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: 'Sheets API fetch failed', detail: err instanceof Error ? err.message : String(err) },
        502,
      );
    }
  }

  // Option 2 (Recommended): Google Apps Script doGet() JSON feed
  const scriptUrl = env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL;
  const target = new URL(scriptUrl);
  target.searchParams.set('action', 'data');
  target.searchParams.set('range', range);
  target.searchParams.set('limit', String(limit));
  if (env.API_SECRET) {
    target.searchParams.set('key', env.API_SECRET);
  }

  try {
    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: { Accept: 'application/json' },
    });

    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';

    // Detect if Apps Script hasn't added doGet() yet (Google returns HTML error page)
    if (!contentType.includes('application/json') && text.trim().startsWith('<')) {
      const missingDoGet = text.includes('doGet') || text.includes('ไม่พบฟังก์ชัน');
      return jsonResponse(
        {
          ok: false,
          code: missingDoGet ? 'MISSING_DO_GET' : 'UPSTREAM_HTML',
          error: missingDoGet
            ? 'ยังไม่ได้เพิ่มฟังก์ชัน doGet() ใน Google Apps Script'
            : 'Google Apps Script ตอบกลับเป็น HTML แทน JSON (ตรวจสอบสิทธิ์การ Deploy เป็น Anyone)',
        },
        502,
      );
    }

    const parsed = JSON.parse(text);
    return jsonResponse(parsed, res.ok ? 200 : 502, 8);
  } catch (err) {
    return jsonResponse(
      { ok: false, error: 'Apps Script fetch failed', detail: err instanceof Error ? err.message : String(err) },
      502,
    );
  }
};
