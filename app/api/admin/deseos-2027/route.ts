import { NextResponse, type NextRequest } from "next/server"
import { readAdminSessionFromRequest } from "../../../lib/adminSession"
import { handleWishes } from "../../../lib/wishServer"
export async function POST(request: NextRequest) {
  const session = await readAdminSessionFromRequest(request)
  if (session?.role !== "superadmin")
    return NextResponse.json({ error: "No autorizado." }, { status: 403 })
  return handleWishes(request, true)
}
