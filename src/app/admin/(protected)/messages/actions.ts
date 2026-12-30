"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminFromSession } from "@/lib/admin-auth";

const IdSchema = z.string().trim().min(1).max(64);

type ActionResult = { ok: true } | { ok: false; error: string };

function refreshAdminPages() {
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

/** Segna un messaggio come letto (read = true) o da leggere (read = false) */
export async function setMessageRead(id: string, read: boolean): Promise<ActionResult> {
  const admin = await getAdminFromSession();
  if (!admin) return { ok: false, error: "Sessione scaduta: rifai il login." };

  const parsed = IdSchema.safeParse(id);
  if (!parsed.success || typeof read !== "boolean") {
    return { ok: false, error: "Richiesta non valida." };
  }

  const result = await prisma.contactMessage.updateMany({
    where: { id: parsed.data },
    data: { readAt: read ? new Date() : null },
  });

  if (result.count === 0) return { ok: false, error: "Messaggio non trovato." };

  refreshAdminPages();
  return { ok: true };
}

/** Elimina definitivamente un messaggio e lo registra nell'audit log */
export async function deleteMessage(id: string): Promise<ActionResult> {
  const admin = await getAdminFromSession();
  if (!admin) return { ok: false, error: "Sessione scaduta: rifai il login." };

  const parsed = IdSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Richiesta non valida." };

  const result = await prisma.contactMessage.deleteMany({
    where: { id: parsed.data },
  });

  if (result.count === 0) return { ok: false, error: "Messaggio già eliminato." };

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "CONTACT_MESSAGE_DELETE",
      targetType: "ContactMessage",
      targetId: parsed.data,
    },
  });

  refreshAdminPages();
  return { ok: true };
}