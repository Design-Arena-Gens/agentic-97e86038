#!/usr/bin/env tsx
import fs from "fs";
import path from "path";
import { ensureDirectories } from "@/lib/fs";
import { jobStore } from "@/lib/job-store";
import { processJob } from "@/lib/pipeline";
import { ProcessingRequest, SourceType } from "@/lib/types";

function parseArgs(argv: string[]) {
  const options: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      options[key] = "true";
      i -= 1;
    } else {
      options[key] = value;
      i += 1;
    }
  }
  return options;
}

async function main() {
  ensureDirectories();
  const args = parseArgs(process.argv.slice(2));

  const source = (args.source ?? "youtube") as SourceType;
  const clipMin = Number(args.clipMin ?? "12");
  const clipMax = Number(args.clipMax ?? "45");

  const request: ProcessingRequest = {
    sourceType: source,
    clipLength: { min: clipMin, max: clipMax },
  };

  if (source === "youtube") {
    if (!args.url) {
      console.error("Missing --url for YouTube source");
      process.exit(1);
    }
    request.youtubeUrl = args.url;
  } else if (source === "file" || source === "audio") {
    if (!args.file) {
      console.error("Missing --file path for local media");
      process.exit(1);
    }
    const filePath = path.resolve(args.file);
    if (!fs.existsSync(filePath)) {
      console.error(`File not found: ${filePath}`);
      process.exit(1);
    }
    request.localFilePath = filePath;
  } else if (source === "transcript") {
    if (!args.transcript) {
      console.error("Missing --transcript path for transcript source");
      process.exit(1);
    }
    const filePath = path.resolve(args.transcript);
    if (!fs.existsSync(filePath)) {
      console.error(`Transcript not found: ${filePath}`);
      process.exit(1);
    }
    request.transcriptFile = filePath;
  }

  const job = jobStore.create(request);
  console.log(`Created job ${job.id}. Starting processing...`);
  try {
    await processJob(job.id);
  } catch (err) {
    console.error(`Processing failed: ${(err as Error).message}`);
    process.exit(1);
  }

  const finished = jobStore.get(job.id);
  if (!finished) {
    console.error("Job finished but no record found.");
    process.exit(1);
  }

  console.log(`Job ${finished.id} completed with status ${finished.status}`);
  if (finished.outputs?.length) {
    console.log("Generated clips:");
    finished.outputs.forEach((output) => console.log(`- ${output}`));
  }
  process.exit(finished.status === "completed" ? 0 : 1);
}

main();
