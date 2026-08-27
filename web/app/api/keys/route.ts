import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

function generateKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const random = Array.from({ length: 40 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
  return `rai_live_${random}`;
}

// In-memory store — replace with DB later
const keyStore = new Map<
  string,
  { id: string; name: string; key: string; createdAt: string; userId: string }
>();

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userKeys = Array.from(keyStore.values()).filter(
    (k) => k.userId === userId
  );

  // Never return the full key in list — just prefix
  const safe = userKeys.map((k) => ({
    id: k.id,
    name: k.name,
    prefix: k.key.slice(0, 8),
    createdAt: k.createdAt,
  }));

  return NextResponse.json(safe);
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const name = (body.name as string)?.trim();

  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const id = `key_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const key = generateKey();
  const createdAt = new Date().toISOString();

  keyStore.set(id, { id, name, key, createdAt, userId });

  // Return the full key ONCE on creation
  return NextResponse.json({ id, name, key, createdAt }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id || !keyStore.has(id)) {
    return NextResponse.json({ error: "Key not found" }, { status: 404 });
  }

  const k = keyStore.get(id)!;
  if (k.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  keyStore.delete(id);
  return NextResponse.json({ success: true });
}
