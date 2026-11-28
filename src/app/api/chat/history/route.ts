import { NextResponse } from "next/server";
import {
  clearChatSessionsForPersona,
  deleteChatSession,
  getChatSessionById,
  listChatSessions,
  upsertChatSession,
} from "@/lib/chat-history-db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const personaId = searchParams.get("personaId") || undefined;

    if (id) {
      const session = await getChatSessionById(id);
      if (!session) {
        return NextResponse.json({ error: "Chat session not found" }, { status: 404 });
      }
      return NextResponse.json({ session });
    }

    const sessions = await listChatSessions(personaId);
    return NextResponse.json({ sessions });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load chat history" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      id: string;
      personaId?: string;
      title?: string;
      period?: string;
      region?: string;
      unit?: string;
      messages: unknown[];
    };

    if (!body.id || !Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json({ error: "Invalid session payload" }, { status: 400 });
    }

    const summary = await upsertChatSession({
      id: body.id,
      personaId: body.personaId || "divya",
      title: body.title || "Supply Chain Inquiry",
      period: body.period || "Q1_FY27",
      region: body.region || "ALL",
      unit: body.unit || "CASE",
      messages: body.messages,
    });

    return NextResponse.json({ session: summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save chat history" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const personaId = searchParams.get("personaId") || undefined;

    if (id) {
      await deleteChatSession(id);
    } else {
      await clearChatSessionsForPersona(personaId);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete chat history" },
      { status: 500 }
    );
  }
}
