import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { dataDir } from "@/lib/fs";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string[] }> },
) {
  const resolvedParams = await context.params;
  const parts = resolvedParams.slug;
  if (!parts?.length) {
    return NextResponse.json({ error: "Missing file path" }, { status: 400 });
  }
  const safeParts = parts.filter((part) => !part.includes(".."));
  const resolved = path.join(dataDir, ...safeParts);
  const relative = path.relative(dataDir, resolved);
  if (relative.startsWith("..")) {
    return NextResponse.json({ error: "Invalid path" }, { status: 403 });
  }
  try {
    const buffer = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const contentType =
      ext === ".mp4"
        ? "video/mp4"
        : ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : "application/octet-stream";
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
