'use client';

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ProcessingJob, SourceType } from "@/lib/types";

type JobRecord = ProcessingJob;

export default function Home() {
  const [sourceType, setSourceType] = useState<SourceType>("youtube");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [clipMin, setClipMin] = useState(12);
  const [clipMax, setClipMax] = useState(45);
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState<File | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pollJob = (jobId: string) => {
    const interval = setInterval(async () => {
      const response = await fetch(`/api/process?id=${jobId}`);
      if (!response.ok) return;
      const job: JobRecord = await response.json();
      setJobs((prev) => {
        const existing = prev.filter((item) => item.id !== job.id);
        return [job, ...existing];
      });
      if (job.status === "completed" || job.status === "failed") {
        clearInterval(interval);
        setActiveJobId(null);
      }
    }, 2500);
  };

  useEffect(() => {
    if (activeJobId) {
      pollJob(activeJobId);
    }
  }, [activeJobId]);

  const submitting = useMemo(() => activeJobId !== null, [activeJobId]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    try {
      const body = new FormData();
      body.append("sourceType", sourceType);
      body.append("clipMin", String(clipMin));
      body.append("clipMax", String(clipMax));
      if (sourceType === "youtube") {
        body.append("youtubeUrl", youtubeUrl);
      }
      if ((sourceType === "file" || sourceType === "audio") && file) {
        body.append("file", file);
      }
      if (sourceType === "transcript" && transcript) {
        body.append("transcript", transcript);
      }
      const response = await fetch("/api/process", { method: "POST", body });
      if (!response.ok) {
        const errorBody = await response.json();
        throw new Error(errorBody.error ?? "Failed to submit job");
      }
      const job: JobRecord = await response.json();
      setActiveJobId(job.id);
      setJobs((prev) => [job, ...prev]);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "Submission failed");
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16">
        <header className="flex flex-col gap-3">
          <h1 className="text-4xl font-semibold">AI Video Clipping Agent</h1>
          <p className="text-neutral-300">
            Generate viral-ready vertical clips with captions, emojis, and dynamic layouts
            from any long-form video or transcript.
          </p>
        </header>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSubmit}
            className="col-span-2 flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur"
          >
            <div className="flex gap-2">
              {(["youtube", "file", "audio", "transcript"] as SourceType[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSourceType(option)}
                  className={clsx(
                    "rounded-full px-4 py-2 text-sm capitalize transition",
                    sourceType === option
                      ? "bg-white text-black"
                      : "bg-white/10 text-white hover:bg-white/20",
                  )}
                >
                  {option}
                </button>
              ))}
            </div>

            {sourceType === "youtube" && (
              <label className="flex flex-col gap-2">
                <span className="text-sm text-neutral-300">YouTube URL</span>
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(event) => setYoutubeUrl(event.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  required
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white outline-none focus:border-white/40"
                />
              </label>
            )}

            {(sourceType === "file" || sourceType === "audio") && (
              <label className="flex flex-col gap-2">
                <span className="text-sm text-neutral-300">
                  {sourceType === "audio" ? "Audio file" : "Video file"}
                </span>
                <input
                  type="file"
                  accept={sourceType === "audio" ? "audio/*" : "video/*"}
                  onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    setFile(selected);
                  }}
                  required
                  className="rounded-xl border border-dashed border-white/20 bg-black/40 px-3 py-2 text-white outline-none focus:border-white/40"
                />
              </label>
            )}

            {sourceType === "transcript" && (
              <label className="flex flex-col gap-2">
                <span className="text-sm text-neutral-300">Transcript file (.json, .txt)</span>
                <input
                  type="file"
                  accept=".json,.txt"
                  onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    setTranscript(selected);
                  }}
                  required
                  className="rounded-xl border border-dashed border-white/20 bg-black/40 px-3 py-2 text-white outline-none focus:border-white/40"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-2">
                <span className="text-sm text-neutral-300">Min clip length (seconds)</span>
                <input
                  type="number"
                  min={5}
                  max={clipMax}
                  value={clipMin}
                  onChange={(event) => setClipMin(Number(event.target.value))}
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white outline-none focus:border-white/40"
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-sm text-neutral-300">Max clip length (seconds)</span>
                <input
                  type="number"
                  min={clipMin}
                  max={90}
                  value={clipMax}
                  onChange={(event) => setClipMax(Number(event.target.value))}
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white outline-none focus:border-white/40"
                />
              </label>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={clsx(
                "rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 py-3 text-sm font-semibold uppercase tracking-wide text-white shadow-lg shadow-purple-500/30 transition",
                submitting && "opacity-60",
              )}
            >
              {submitting ? "Processing…" : "Generate Viral Clips"}
            </button>
          </form>

          <aside className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <h2 className="text-lg font-medium">Live Status</h2>
            <div className="flex flex-col gap-2 text-sm text-neutral-200">
              <p>
                1. Ingest source · 2. Transcribe · 3. Detect viral beats · 4. Render captions · 5.
                Export 9:16
              </p>
              <p className="text-neutral-400">
                Status updates appear below with shareable download links once ready.
              </p>
            </div>
          </aside>
        </section>

        <section className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-black/40 p-6">
          <h2 className="text-xl font-medium text-white/90">Recent Jobs</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {jobs.map((job) => (
              <article
                key={job.id}
                className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
              >
                <header className="flex items-center justify-between text-sm text-neutral-300">
                  <span className="font-semibold text-white">Job {job.id.slice(0, 6)}</span>
                  <span
                    className={clsx(
                      "rounded-full px-3 py-1 text-xs uppercase tracking-wide",
                      job.status === "completed" && "bg-green-500/20 text-green-300",
                      job.status === "processing" && "bg-blue-500/20 text-blue-200",
                      job.status === "failed" && "bg-red-500/20 text-red-300",
                      job.status === "queued" && "bg-yellow-500/20 text-yellow-200",
                    )}
                  >
                    {job.status}
                  </span>
                </header>
                <p className="text-xs text-neutral-400">
                  Source · {job.request.sourceType}
                  {job.request.youtubeUrl ? ` · ${job.request.youtubeUrl}` : ""}
                </p>
                {job.error && <p className="text-sm text-red-300">{job.error}</p>}
                {job.clipPlans && (
                  <div className="flex flex-col gap-2 text-xs text-neutral-300">
                    {job.clipPlans.map((clip) => (
                      <div
                        key={clip.id}
                        className="rounded-xl border border-white/10 bg-black/50 p-3"
                      >
                        <div className="flex items-center justify-between text-xs text-neutral-200">
                          <span className="font-semibold text-white">Clip {clip.id.slice(-4)}</span>
                          <span>{Number(clip.end - clip.start).toFixed(1)}s</span>
                        </div>
                        <p className="mt-1 text-xs text-neutral-400">
                          {clip.score.summary.slice(0, 140)}…
                        </p>
                        {job.status === "completed" && (
                          <div className="mt-3 flex gap-2">
                            <a
                              href={`/api/files/clips/${clip.id}.mp4`}
                              className="rounded-full bg-white/10 px-3 py-1 text-xs text-white hover:bg-white/20"
                            >
                              Download MP4
                            </a>
                            <a
                              href={`/api/files/clips/${clip.id}.jpg`}
                              className="rounded-full bg-white/10 px-3 py-1 text-xs text-white hover:bg-white/20"
                            >
                              Cover Frame
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {!jobs.length && (
              <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-neutral-400">
                Submit your first job to see live results here.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
