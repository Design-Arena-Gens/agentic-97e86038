import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { jobStore, randomUUID } from "@/lib/job-store";
import { processJob } from "@/lib/pipeline";
import { downloadsDir } from "@/lib/fs";
import { ProcessingRequest } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing job id" }, { status: 400 });
  }
  const job = jobStore.get(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  return NextResponse.json(job);
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  let sourceType: string | null = null;
  let youtubeUrl: string | undefined;
  let clipMin = 10;
  let clipMax = 55;
  let localFilePath: string | undefined;
  let transcriptFile: string | undefined;

  if (contentType.includes("application/json")) {
    const body = await request.json();
    sourceType = body.sourceType ?? null;
    youtubeUrl = body.youtubeUrl;
    clipMin = body.clipLength?.min ?? clipMin;
    clipMax = body.clipLength?.max ?? clipMax;
  } else {
    const form = await request.formData();
    sourceType = (form.get("sourceType") as string) ?? null;
    youtubeUrl = (form.get("youtubeUrl") as string) ?? undefined;
    clipMin = Number(form.get("clipMin") ?? clipMin);
    clipMax = Number(form.get("clipMax") ?? clipMax);
    const file = form.get("file");
    if (file && typeof file === "object" && "arrayBuffer" in file) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const id = randomUUID();
      const outputPath = path.join(downloadsDir, `${id}-${file.name}`);
      await fs.writeFile(outputPath, buffer);
      localFilePath = outputPath;
    }
    const transcript = form.get("transcript");
    if (transcript && typeof transcript === "object" && "arrayBuffer" in transcript) {
      const buffer = Buffer.from(await transcript.arrayBuffer());
      const id = randomUUID();
      const outputPath = path.join(downloadsDir, `${id}-${transcript.name}`);
      await fs.writeFile(outputPath, buffer);
      transcriptFile = outputPath;
    }
  }

  if (!sourceType) {
    return NextResponse.json({ error: "sourceType is required" }, { status: 400 });
  }

  const requestPayload: ProcessingRequest = {
    sourceType: sourceType as ProcessingRequest["sourceType"],
    youtubeUrl,
    clipLength: { min: clipMin, max: clipMax },
    localFilePath,
    transcriptFile,
  };

  const job = jobStore.create(requestPayload);

  processJob(job.id).catch((err) => {
    console.error("Processing job failed", err);
  });

  return NextResponse.json(job, { status: 202 });
}

