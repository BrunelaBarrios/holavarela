import type { NextRequest } from "next/server"
import { handleWishes } from "../../lib/wishServer"
export function POST(request: NextRequest) {
  return handleWishes(request)
}
