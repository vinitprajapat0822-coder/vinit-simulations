const allowedOrigins = new Set([
  "https://vinit-simulation.is-a.dev",
  "https://vinitprajapat0822-coder.github.io",
]);
const failures = new Map<string, { startedAt: number; count: number }>();
const FAILURE_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 8;
const PAGE_SIZE = 20;

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type, x-vsh-owner-key, cache-control, pragma, x-client-info, x-supabase-api-version",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "private, no-store, max-age=0",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };
  if (origin && allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function jsonResponse(body: Record<string, unknown>, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getSecretApiKey(): string | null {
  const secretKeysJson = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeysJson) {
    try {
      const keys = JSON.parse(secretKeysJson);
      if (typeof keys.default === "string" && keys.default.length > 20) return keys.default;
    } catch {
      // Fall through to the legacy service-role environment variable.
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || null;
}

function isRateLimited(ip: string, now: number): boolean {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (now - entry.startedAt > FAILURE_WINDOW_MS) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(ip: string, now: number): void {
  const entry = failures.get(ip);
  if (!entry || now - entry.startedAt > FAILURE_WINDOW_MS) {
    failures.set(ip, { startedAt: now, count: 1 });
  } else {
    entry.count += 1;
  }
  if (failures.size > 2000) {
    for (const [key, value] of failures.entries()) {
      if (now - value.startedAt > FAILURE_WINDOW_MS) failures.delete(key);
    }
  }
}

async function callAdminRpc(
  projectUrl: string,
  apiKey: string,
  rpcName: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  // Publishable/secret API keys are not JWTs. Only legacy service_role keys use Bearer auth.
  if (!apiKey.startsWith("sb_secret_")) headers.Authorization = "Bearer " + apiKey;

  const response = await fetch(projectUrl.replace(/\/+$/, "") + "/rest/v1/rpc/" + rpcName, {
    method: "POST",
    headers,
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!response.ok) return { ok: false, status: response.status, data: null };
  return { ok: true, status: response.status, data: await response.json() };
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) {
    return jsonResponse({ error: "Origin is not allowed." }, 403, null);
  }
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405, origin);
  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return jsonResponse({ error: "Expected an application/json request." }, 415, origin);
  }

  const ip = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  const now = Date.now();
  if (isRateLimited(ip, now)) {
    return jsonResponse({ error: "Too many unsuccessful owner-key attempts. Try again later." }, 429, origin);
  }

  const ownerKey = request.headers.get("x-vsh-owner-key") || "";
  if (!/^[a-f0-9]{64}$/i.test(ownerKey)) {
    recordFailure(ip, now);
    return jsonResponse({ error: "Owner key rejected." }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const secretKey = getSecretApiKey();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl) || !secretKey) {
    return jsonResponse({ error: "Private practice service is not configured." }, 503, origin);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid");
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400, origin);
  }

  const subject = body.subject === "" || body.subject == null ? null : String(body.subject);
  if (subject && !["Physics", "Chemistry", "Mathematics"].includes(subject)) {
    return jsonResponse({ error: "Invalid subject filter." }, 400, origin);
  }

  const yearValue = body.year === "" || body.year == null ? null : Number(body.year);
  if (yearValue !== null && (!Number.isInteger(yearValue) || yearValue < 2006 || yearValue > 2026)) {
    return jsonResponse({ error: "Year must be 2006–2026, or left blank." }, 400, origin);
  }

  const chapter = body.chapter == null ? "" : String(body.chapter).trim();
  if (chapter.length > 120) return jsonResponse({ error: "Chapter filter is too long." }, 400, origin);

  const statuses = ["all-staged", "text-only-complete", "image-dependent", "missing-answer"];
  const status = body.status == null ? "all-staged" : String(body.status);
  if (!statuses.includes(status)) return jsonResponse({ error: "Invalid status filter." }, 400, origin);

  const page = body.page == null ? 1 : Number(body.page);
  if (!Number.isSafeInteger(page) || page < 1 || page > 50001) {
    return jsonResponse({ error: "Invalid page number." }, 400, origin);
  }

  try {
    const keyHash = await sha256Hex(ownerKey);
    const access = await callAdminRpc(supabaseUrl, secretKey, "vsh_owner_key_valid", { p_key_hash: keyHash });
    if (!access.ok) {
      return jsonResponse({ error: "Owner access check is temporarily unavailable." }, 503, origin);
    }
    if (access.data !== true) {
      recordFailure(ip, Date.now());
      return jsonResponse({ error: "Owner key rejected." }, 401, origin);
    }
    failures.delete(ip);

    const result = await callAdminRpc(supabaseUrl, secretKey, "vsh_owner_private_questions", {
      p_subject: subject,
      p_year: yearValue,
      p_chapter: chapter || null,
      p_status: status,
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    });
    if (!result.ok) {
      return jsonResponse({ error: "Private staged questions could not be loaded." }, 503, origin);
    }

    const rows = Array.isArray(result.data) ? result.data : [];
    const totalCount = rows.length ? Number((rows[0] as Record<string, unknown>).total_count || 0) : 0;
    return jsonResponse({
      rows,
      totalCount,
      page,
      pageSize: PAGE_SIZE,
      pageCount: Math.ceil(totalCount / PAGE_SIZE),
      status,
      answerDisclosure: "Stored candidate answers and solutions are unverified; this endpoint does not change verification status.",
    }, 200, origin);
  } catch {
    return jsonResponse({ error: "Private staged question service encountered an internal error." }, 500, origin);
  }
});
