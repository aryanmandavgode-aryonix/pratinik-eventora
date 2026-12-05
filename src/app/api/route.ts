import { NextResponse } from "next/server";

/**
 * GET /api — liveness/health probe for uptime checks and load balancers.
 * Intentionally leaks no internal details.
 */
export async function GET() {
  return NextResponse.json({ ok: true, service: "eventora", time: new Date().toISOString() });
}
