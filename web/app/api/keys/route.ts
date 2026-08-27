import { auth, currentUser } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";

const JWT_SECRET =
  process.env.JSON_SECRET ??
  process.env.JWT_SECRET ??
  "remote-ai-secret-default-key";

// In-memory store — replace with DB later
const keyStore = new Map<
  string,
  { id: string; name: string; key: string; createdAt: string; userId: string; email: string }
>();

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userKeys = Array.from(keyStore.values()).filter(
    (k) => k.userId === userId
  );

  // Return list with safe prefix
  const safe = userKeys.map((k) => ({
    id: k.id,
    name: k.name,
    prefix: k.key.slice(0, 16) + "...",
    createdAt: k.createdAt,
  }));

  return NextResponse.json(safe);
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  const user = await currentUser().catch(() => null);

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const name = (body.name as string)?.trim() || "CLI Key";
  const email = user?.emailAddresses?.[0]?.emailAddress || `${userId}@user.remote-ai`;

  const id = `key_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Generate JWT signed with JWT_SECRET containing email & userId
  const jwtToken = jwt.sign(
    {
      email,
      userId,
      type: "api_key",
      name,
    },
    JWT_SECRET,
    { expiresIn: "365d" }
  );

  const key = `rai_live_${jwtToken}`;
  const createdAt = new Date().toISOString();

  keyStore.set(id, { id, name, key, createdAt, userId, email });

  // Return the full key ONCE on creation
  return NextResponse.json({ id, name, key, email, createdAt }, { status: 201 });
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
