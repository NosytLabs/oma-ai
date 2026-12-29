import { Hono } from "hono";
import type { OmaEnv } from "../types.js";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";
import { redisConnectionState, redisHealthCheck } from "../lib/redis-client.js";
import { logger } from "../lib/logger.js";

export const healthRoutes = new Hono<OmaEnv>();

// Cache the database probe so frequent /ready polling (e.g. an open
// login/status tab) cannot keep Neon compute awake around the clock.
// 10 minutes exceeds Neon's ~5 minute suspend timeout, so compute can
// actually suspend between polls. Trade-off: readiness up to 10 minutes stale.
const DB_CHECK_CACHE_MS = 10 * 60_000;
let dbCheckCache: { ok: boolean; latencyMs: number; at: number } | null = null;

export function resetDbHealthCheckCache(): void {
  dbCheckCache = null;
}

async function checkDatabase(): Promise<{ ok: boolean; latencyMs: number }> {
  if (dbCheckCache && Date.now() - dbCheckCache.at < DB_CHECK_CACHE_MS) {
    return dbCheckCache;
  }
  const start = Date.now();
  try {
    await db.execute(sql`select 1`);
    dbCheckCache = { ok: true, latencyMs: Date.now() - start, at: Date.now() };
  } catch (err) {
    // Public responses omit driver details; the logger bounds DB diagnostics.
    logger.error({ err }, "[health] database health check failed");
    dbCheckCache = { ok: false, latencyMs: Date.now() - start, at: Date.now() };
  }
  return dbCheckCache;
}

healthRoutes.get("/health", async (c) => {
  // Public endpoint: no version/env fingerprinting (recon hardening).
  return c.json({
    status: "ok",
    service: "oma-ai",
    timestamp: new Date().toISOString(),
  });
});

// `/v1/health` is the same `ok` payload, mounted under the `/v1`
// prefix so any OpenAI-SDK-style caller that prepends `/v1/` to every
// URL (`GET /v1/health`, `GET /v1/models`, …) gets a real 200 instead
// of a 404. The body is intentionally identical to `/health` so
// monitoring configs don't have to special-case the prefix.
healthRoutes.get("/v1/health", (c) => {
  return c.json({
    status: "ok",
    service: "oma-ai",
    timestamp: new Date().toISOString(),
  });
});

healthRoutes.get("/health/db", async (c) => {
  const dbCheck = await checkDatabase();
  if (dbCheck.ok) {
    return c.json({ status: "ok", db: "reachable" });
  }
  return c.json(
    { status: "error", db: "unreachable" },
    503,
  );
});

/**
 * Readiness probe with dependency check map for the dashboard health widgets.
 * Keep payload small: operators and k8s only need status + latency.
 */
healthRoutes.get("/ready", async (c) => {
  const checks: Record<
    string,
    {
      ok: boolean;
      status: string;
      latencyMs?: number;
      error?: string;
      state?: string;
      reason?: string;
      failedAttempts?: number;
      retryInMs?: number;
    }
  > = {};

  const dbCheck = await checkDatabase();
  checks.database = {
    ok: dbCheck.ok,
    status: dbCheck.ok ? "ok" : "outage",
    latencyMs: dbCheck.latencyMs,
  };

  try {
    const redis = await redisHealthCheck();
    const redisOk = redis.status === "ok";
    // `state` is additive: operators can tell "not configured" from "auth
    // failure" from "outage" instead of one undifferentiated "degraded".
    const conn = redisConnectionState();
    checks.redis = {
      ok: redisOk,
      status: redisOk ? "ok" : "degraded",
      latencyMs: redis.latency,
      error: redisOk ? undefined : redis.status,
      state: conn.state,
      reason: conn.reason,
      failedAttempts: conn.failedAttempts,
      retryInMs: conn.retryInMs ?? undefined,
    };
  } catch (err) {
    // Public responses omit driver details.
    logger.error({ err }, "[health] redis readiness check failed");
    checks.redis = {
      ok: false,
      status: "degraded",
    };
  }

  const ready = Object.values(checks).every((c) => c.ok);
  return c.json(
    {
      status: ready ? "ready" : "not_ready",
      service: "oma-ai",
      uptimeSec: Math.floor(process.uptime()),
      checks,
    },
    ready ? 200 : 503,
  );
});

healthRoutes.get("/live", (c) => c.json({ status: "live" }));

healthRoutes.get("/version", (c) =>
  c.json({ version: "2.1.0", service: "oma-ai" }),
);
