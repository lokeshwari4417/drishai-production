import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Authentication bypassed per user request to allow direct access to all features
export function middleware(req: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/patient/:path*", "/doctor/:path*", "/ngo/:path*", "/admin/:path*"],
};