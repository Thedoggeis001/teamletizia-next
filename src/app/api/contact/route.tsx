import { NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(2000),
  website: z.string().optional().default(""), // honeypot
});

/** Accetta solo codici lingua semplici, es. "en", "it", "pt-BR" */
const LANG_PATTERN = /^[a-z]{2}(-[A-Za-z]{2})?$/;

function normalizeMessage(input: string) {
  return input.replace(/\r\n/g, "\n").trim();
}

function readLang(value: string | undefined): string | null {
  if (!value) return null;
  const lang = value.trim();
  return LANG_PATTERN.test(lang) ? lang : null;
}

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ContactSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Validation error" }, { status: 400 });
  }

  const { name, email, message, website } = parsed.data;

  // honeypot: se compilato è un bot, fingiamo che sia andato tutto bene
  if (website.trim().length > 0) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const cookieStore = await cookies();
  const lang = readLang(cookieStore.get("tl_lang")?.value);

  try {
    await prisma.contactMessage.create({
      data: {
        name,
        email,
        message: normalizeMessage(message),
        lang,
      },
    });

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (e: unknown) {
    // Nel log solo il codice dell'errore, mai nome/email/testo del messaggio
    const code = (e as { code?: string })?.code ?? "unknown";
    console.error("[contact] save failed, code:", code);
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}