"use client";

import { useState } from "react";
import {
  Sparkles,
  Link2,
  Copy,
  Check,
  Download,
  FileText,
  Clock,
  ListChecks,
  BookOpen,
  AlertCircle,
  Loader2,
  ExternalLink,
  RotateCcw,
  Search,
} from "lucide-react";

interface TranscriptSegment {
  text: string;
  offset: number;
  duration: number;
  timestamp: string;
}

interface VideoMetadata {
  videoId: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  url: string;
}

interface HighlightItem {
  timestamp: string;
  title: string;
  description: string;
}

interface SummaryResult {
  executiveSummary: string;
  keyTakeaways: string[];
  highlights: HighlightItem[];
}

interface SummarizeResponse {
  metadata: VideoMetadata;
  summary: SummaryResult;
  transcript: TranscriptSegment[];
}

const LANGUAGES = [
  { value: "auto", label: "Auto (Match Video)" },
  { value: "English", label: "English" },
  { value: "Spanish", label: "Spanish" },
  { value: "French", label: "French" },
  { value: "German", label: "German" },
  { value: "Japanese", label: "Japanese" },
  { value: "Hindi", label: "Hindi" },
];

const TEMPLATES = [
  { value: "standard", label: "Standard Executive" },
  { value: "detailed", label: "Detailed Notes" },
  { value: "brief", label: "Quick Brief" },
];

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState("auto");
  const [template, setTemplate] = useState("standard");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SummarizeResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"summary" | "transcript">("summary");
  const [copied, setCopied] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), language, template }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to summarize video.");
        return;
      }

      setResult(data as SummarizeResponse);
      setActiveTab("summary");
    } catch {
      setError("Network error while contacting ClipSum API. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function buildMarkdownExport(data: SummarizeResponse): string {
    const lines: string[] = [
      `# ${data.metadata.title}`,
      `**Channel:** ${data.metadata.author}`,
      `**Source:** ${data.metadata.url}`,
      "",
      "## Executive Summary",
      data.summary.executiveSummary,
      "",
      "## Key Takeaways",
      ...data.summary.keyTakeaways.map((item) => `- ${item}`),
      "",
      "## Timestamped Highlights",
      ...data.summary.highlights.map(
        (h) => `- **[${h.timestamp}] ${h.title}**: ${h.description}`
      ),
    ];
    return lines.join("\n");
  }

  async function handleCopy() {
    if (!result) return;
    const text =
      activeTab === "summary"
        ? buildMarkdownExport(result)
        : result.transcript.map((s) => `[${s.timestamp}] ${s.text}`).join("\n");

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload(format: "md" | "txt") {
    if (!result) return;
    const content =
      activeTab === "summary"
        ? buildMarkdownExport(result)
        : result.transcript.map((s) => `[${s.timestamp}] ${s.text}`).join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = `clipsum-${result.metadata.videoId}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(downloadUrl);
  }

  const filteredTranscript = result
    ? result.transcript.filter((seg) =>
        seg.text.toLowerCase().includes(transcriptQuery.toLowerCase())
      )
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                ClipSum
              </span>
              <span className="ml-2 hidden rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 sm:inline-block">
                AI Video Summarizer
              </span>
            </div>
          </div>

          {result && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setUrl("");
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Summary
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero & Input Section */}
        <section className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Turn any YouTube video into{" "}
            <span className="text-indigo-600">structured insights</span>
          </h1>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            Paste a YouTube link to get an executive summary, key takeaways,
            timestamped highlights, and a searchable transcript in seconds.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-3">
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2.5 px-3">
                <Link2 className="h-5 w-5 shrink-0 text-slate-400" />
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-transparent py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !url.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Summarizing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Summarize
                  </>
                )}
              </button>
            </div>

            {/* Options Row */}
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600">
                <span className="font-medium text-slate-700">Language:</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-transparent font-medium text-slate-900 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600">
                <span className="font-medium text-slate-700">Format:</span>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="bg-transparent font-medium text-slate-900 focus:outline-none"
                >
                  {TEMPLATES.map((tpl) => (
                    <option key={tpl.value} value={tpl.value}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </form>

          {/* Error Banner */}
          {error && (
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-left text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Could not summarize video</p>
                <p className="mt-0.5 text-red-700">{error}</p>
              </div>
            </div>
          )}
        </section>

        {/* Loading Skeleton */}
        {loading && (
          <section className="mx-auto mt-10 max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="mt-4 text-base font-semibold text-slate-900">
                Extracting transcript &amp; generating AI summary...
              </p>
              <p className="mt-1 text-sm text-slate-500">
                This usually takes 3–8 seconds depending on video length.
              </p>
            </div>
          </section>
        )}

        {/* Result Workspace */}
        {result && !loading && (
          <section className="mt-10 space-y-6">
            {/* Video Metadata Card */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
              <img
                src={result.metadata.thumbnailUrl}
                alt={result.metadata.title}
                className="h-32 w-full rounded-xl object-cover sm:h-24 sm:w-44 shrink-0 bg-slate-100"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold text-slate-900">
                  {result.metadata.title}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {result.metadata.author}
                </p>
                <a
                  href={result.metadata.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Watch on YouTube
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Export Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload("md")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  .MD
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload("txt")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  .TXT
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab("summary")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === "summary"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <BookOpen className="h-4 w-4" />
                AI Summary
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("transcript")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === "transcript"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FileText className="h-4 w-4" />
                Transcript ({result.transcript.length})
              </button>
            </div>

            {/* Tab Content */}
            {activeTab === "summary" ? (
              <div className="space-y-6">
                {/* Executive Summary */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Executive Summary
                  </h3>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
                    {result.summary.executiveSummary}
                  </p>
                </div>

                {/* Key Takeaways */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <ListChecks className="h-4 w-4 text-indigo-600" />
                    Key Takeaways
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {result.summary.keyTakeaways.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 sm:text-base"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Timestamped Highlights */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Clock className="h-4 w-4 text-indigo-600" />
                    Timestamped Highlights
                  </h3>
                  <div className="mt-4 space-y-3">
                    {result.summary.highlights.map((h, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:flex-row sm:items-start sm:gap-4"
                      >
                        <span className="inline-flex w-fit shrink-0 items-center rounded-md bg-indigo-50 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-700">
                          {h.timestamp}
                        </span>
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">
                            {h.title}
                          </h4>
                          <p className="mt-0.5 text-sm text-slate-600">
                            {h.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={transcriptQuery}
                    onChange={(e) => setTranscriptQuery(e.target.value)}
                    placeholder="Search transcript..."
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-2">
                  {filteredTranscript.map((seg, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 text-sm leading-relaxed"
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-xs font-semibold text-indigo-600">
                        {seg.timestamp}
                      </span>
                      <p className="text-slate-700">{seg.text}</p>
                    </div>
                  ))}
                  {filteredTranscript.length === 0 && (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No matching transcript segments found.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        ClipSum &bull; Clean-Room AI Video Summarizer &bull; Deployed on Coolify
      </footer>
    </div>
  );
}
