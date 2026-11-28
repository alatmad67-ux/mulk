import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getServerIntegrationReadiness } from "@/lib/env";

export async function GET() {
  await connection();
  const integrations = getServerIntegrationReadiness();
  return NextResponse.json(
    {
      service: "mulk-karbala",
      phase: 1,
      integrations,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
