import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminForApi } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { res } = await requireAdminForApi();
  if (res) return res;

  const unread = await prisma.contactMessage.count({ where: { readAt: null } });

  return NextResponse.json(
    { ok: true, unread },
    { headers: { "Cache-Control": "no-store" } }
  );
}