import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getServerSessionUser } from "@/lib/auth/server";

export async function GET() {
  await connection();
  const sessionUser = await getServerSessionUser();
  if (!sessionUser) {
    return NextResponse.json(
      { authenticated: false, profile: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      profile: sessionUser.profile,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
