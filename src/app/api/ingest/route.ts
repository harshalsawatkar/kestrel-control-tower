import { NextResponse } from "next/server";
import { reloadExternalIntoMart, getExternalBundlePath } from "@/lib/db";
import fs from "node:fs";

export const runtime = "nodejs";

export async function POST() {
  try {
    const bundleExists = fs.existsSync(getExternalBundlePath());
    await reloadExternalIntoMart();
    return NextResponse.json({
      ok: true,
      bundleExists,
      message: bundleExists
        ? "Reloaded external Partner API & BazaarPulse bundle into DuckDB mart."
        : "No cached bundle found yet — run `npm run ingest` to pull live sources.",
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Reload failed" },
      { status: 500 }
    );
  }
}
