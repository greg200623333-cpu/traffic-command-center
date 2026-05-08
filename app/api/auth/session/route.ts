import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET(_req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }
    return NextResponse.json({
      authenticated: true,
      operatorName: session.operatorName,
      username: session.username,
      role: session.role,
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}