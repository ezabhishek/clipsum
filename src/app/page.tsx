"use client";

import { useState, useEffect, useRef } from "react";
import {
  Sparkles,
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
  Search,
  Home,
  Youtube,
  Instagram,
  Video,
  Mic,
  FileUp,
  Languages,
  FolderOpen,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  Users,
  Music2,
  Trash2,
  Menu,
  X,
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

interface HistoryItem {
  id: string;
  createdAt: string;
  sourceType: SourceTab;
  data: SummarizeResponse;
}

type SourceTab = "youtube" | "tiktok" | "instagram" | "video" | "audio" | "files";
type NavId =
  | "home"
  | "youtube"
  | "instagram"
  | "video-transcript"
  | "youtube-transcript"
  | "audio-text"
  | "meeting-notes"
  | "translator"
  | "workspace";

const NAV_ITEMS: {
  id: NavId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  sourceTab?: SourceTab;
  template?: string;
}[] = [
  { id: "home", label: "Home", icon: Home, sourceTab: "youtube" },
  {
    id: "youtube",
    label: "YouTube Summarizer",
    icon: Youtube,
    sourceTab: "youtube",
  },
  {
    id: "instagram",
    label: "Instagram Summarizer",
    icon: Instagram,
    sourceTab: "instagram",
  },
  {
    id: "video-transcript",
    label: "Video to Transcript",
    icon: Video,
    sourceTab: "video",
  },
  {
    id: "youtube-transcript",
    label: "YouTube to Transcript",
    icon: FileText,
    sourceTab: "youtube",
  },
  {
    id: "audio-text",
    label: "Audio to Text",
    icon: Mic,
    sourceTab: "audio",
  },
  {
    id: "meeting-notes",
    label: "AI Meeting Note Taker",
    icon: Users,
    sourceTab: "audio",
    template: "meeting",
  },
  {
    id: "translator",
    label: "AI Video Translator",
    icon: Languages,
    sourceTab: "youtube",
  },
  {
    id: "workspace",
    label: "Workspace",
    icon: FolderOpen,
  },
];

const SOURCE_TABS: {
  id: SourceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isFile: boolean;
  accept?: string;
  placeholder?: string;
  hint?: string;
}[] = [
  {
    id: "youtube",
    label: "YouTube Video",
    icon: Youtube,
    isFile: false,
    placeholder: "Paste the YouTube video link",
    hint: "YouTube link only",
  },
  {
    id: "tiktok",
    label: "TikTok Video",
    icon: Music2,
    isFile: false,
    placeholder: "Paste the TikTok video link",
    hint: "TikTok link only",
  },
  {
    id: "instagram",
    label: "Instagram Video",
    icon: Instagram,
    isFile: false,
    placeholder: "Paste the Instagram Reel or post link",
    hint: "Instagram link only",
  },
  {
    id: "video",
    label: "Video",
    icon: Video,
    isFile: true,
    accept: "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm",
    hint: "MP4, MOV, WEBM up to 20MB",
  },
  {
    id: "audio",
    label: "Audio",
    icon: Mic,
    isFile: true,
    accept: "audio/*,.mp3,.wav,.m4a,.ogg",
    hint: "MP3, WAV, M4A up to 20MB",
  },
  {
    id: "files",
    label: "PDF, Image & More Files",
    icon: FileUp,
    isFile: true,
    accept: ".pdf,image/*,.txt,.md,.csv",
    hint: "PDF, PNG, JPG, TXT up to 20MB",
  },
];

const HERO_COPY: Record<SourceTab, { title: string; subtitle: string }> = {
  youtube: {
    title: "Get Accurate Summaries of YouTube Videos Online for Free",
    subtitle:
      "Stop watching hours of long videos and extract key points in one click. Our YouTube summarizer delivers convenient, accurate, multilingual summaries within seconds.",
  },
  tiktok: {
    title: "Get Accurate Summaries of TikTok Videos Online for Free",
    subtitle:
      "Extract key insights, transcripts, and highlights from TikTok clips in seconds without manual note-taking.",
  },
  instagram: {
    title: "Get Accurate Summaries of Instagram Videos or Reels Online for Free",
    subtitle:
      "Stop meaningless scrolling and extract key points from cluttered Instagram videos in one click. Our Instagram video summarizer delivers convenient, accurate, multilingual summaries within seconds.",
  },
  video: {
    title: "Convert Any Video File into Structured Summaries & Transcripts",
    subtitle:
      "Upload MP4, MOV, or WEBM files and let AI transcribe and summarize every chapter, takeaway, and highlight.",
  },
  audio: {
    title: "Transcribe & Summarize Audio Recordings in Seconds",
    subtitle:
      "Turn podcasts, voice memos, interviews, and meetings into clean transcripts and actionable summaries.",
  },
  files: {
    title: "Summarize PDFs, Images & Documents with AI",
    subtitle:
      "Upload documents, slides, or screenshots to extract structured executive summaries and key takeaways.",
  },
};

const LANGUAGES = [
  { value: "auto", label: "Auto" },
  { value: "English", label: "English" },
  { value: "Spanish", label: "Spanish" },
  { value: "French", label: "French" },
  { value: "German", label: "German" },
  { value: "Japanese", label: "Japanese" },
  { value: "Hindi", label: "Hindi" },
];

const TEMPLATES = [
  {
    value: "chapter",
    label: "Chapter Summary",
    desc: "Chronological chapters with timestamps and executive overview.",
  },
  {
    value: "executive",
    label: "Executive Summary",
    desc: "Concise high-level overview with actionable takeaways.",
  },
  {
    value: "takeaways",
    label: "Key Takeaways",
    desc: "Deep-dive bulleted insights for fast scanning.",
  },
  {
    value: "meeting",
    label: "Meeting Notes",
    desc: "Decisions, action items, and topic-by-topic breakdown.",
  },
  {
    value: "study",
    label: "Study Notes",
    desc: "Structured concepts and review highlights for learners.",
  },
];

const HISTORY_KEY = "clipsum_history_v1";

export default function HomePage() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<NavId>("youtube");
  const [sourceTab, setSourceTab] = useState<SourceTab>("youtube");

  const [url, setUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [language, setLanguage] = useState("auto");
  const [template, setTemplate] = useState("chapter");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SummarizeResponse | null>(null);
  const [resultTab, setResultTab] = useState<"summary" | "transcript">("summary");
  const [bottomTab, setBottomTab] = useState<"templates" | "history">("templates");
  const [copied, setCopied] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (saved) {
        setHistory(JSON.parse(saved) as HistoryItem[]);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function saveToHistory(data: SummarizeResponse, type: SourceTab) {
    const item: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      sourceType: type,
      data,
    };
    setHistory((prev) => {
      const next = [item, ...prev].slice(0, 20);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleNavClick(item: (typeof NAV_ITEMS)[number]) {
    setActiveNav(item.id);
    setMobileMenuOpen(false);
    if (item.id === "workspace") {
      setResult(null);
      setBottomTab("history");
      return;
    }
    if (item.sourceTab) {
      setSourceTab(item.sourceTab);
    }
    if (item.template) {
      setTemplate(item.template);
    }
    setResult(null);
    setError(null);
  }

  function handleNewVideo() {
    setResult(null);
    setUrl("");
    setSelectedFile(null);
    setError(null);
    setActiveNav("youtube");
    setSourceTab("youtube");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const currentSource = SOURCE_TABS.find((t) => t.id === sourceTab)!;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      let res: Response;
      if (currentSource.isFile) {
        if (!selectedFile) {
          setError("Please select a file to summarize.");
          setLoading(false);
          return;
        }
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("language", language);
        formData.append("template", template);
        res = await fetch("/api/summarize-file", {
          method: "POST",
          body: formData,
        });
      } else {
        if (!url.trim()) {
          setError("Please paste a valid video URL.");
          setLoading(false);
          return;
        }
        res = await fetch("/api/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: url.trim(), language, template }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate summary.");
        return;
      }

      const typed = data as SummarizeResponse;
      setResult(typed);
      setResultTab("summary");
      saveToHistory(typed, sourceTab);
    } catch {
      setError("Network error while contacting ClipSum API. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function buildMarkdownExport(data: SummarizeResponse): string {
    return [
      `# ${data.metadata.title}`,
      `**Source:** ${data.metadata.author}${data.metadata.url ? ` (${data.metadata.url})` : ""}`,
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
    ].join("\n");
  }

  async function handleCopy() {
    if (!result) return;
    const text =
      resultTab === "summary"
        ? buildMarkdownExport(result)
        : result.transcript.map((s) => `[${s.timestamp}] ${s.text}`).join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload(format: "md" | "txt") {
    if (!result) return;
    const content =
      resultTab === "summary"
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

  const currentSource = SOURCE_TABS.find((t) => t.id === sourceTab)!;
  const hero = HERO_COPY[sourceTab];
  const filteredTranscript = result
    ? result.transcript.filter((seg) =>
        seg.text.toLowerCase().includes(transcriptQuery.toLowerCase())
      )
    : [];

  return (
    <div className="flex min-h-screen bg-white text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:static ${
          sidebarCollapsed ? "lg:w-16" : "lg:w-60"
        } ${mobileMenuOpen ? "w-60 translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between px-3.5">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                ClipSum
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New Video CTA */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={handleNewVideo}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            {sidebarCollapsed ? "+" : "New Video"}
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition ${
                  isActive
                    ? "bg-slate-100 text-slate-900 font-semibold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                } ${sidebarCollapsed ? "justify-center" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0 text-slate-500" />
                {!sidebarCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="flex h-14 items-center justify-between border-b border-slate-200 px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-base font-bold text-slate-900">ClipSum</span>
          <div className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-8">
          {/* Hero */}
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {hero.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-500 sm:text-base">
              {hero.subtitle}
            </p>
          </div>

          {/* Source Type Pill Tabs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-100/80 p-1.5">
            {SOURCE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = sourceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceTab(tab.id);
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition sm:text-[13px] ${
                    active
                      ? "bg-white text-blue-600 shadow-sm ring-1 ring-blue-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Input Box */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition focus-within:border-blue-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15">
              {currentSource.isFile ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[100px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white/70 p-4 text-center hover:border-blue-400"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={currentSource.accept}
                    onChange={(e) =>
                      setSelectedFile(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />
                  <FileUp className="h-6 w-6 text-blue-600" />
                  {selectedFile ? (
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {selectedFile.name} (
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  ) : (
                    <>
                      <p className="mt-2 text-sm font-medium text-slate-700">
                        Click to upload {currentSource.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {currentSource.hint}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <textarea
                    rows={3}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder={currentSource.placeholder}
                    className="w-full resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
                  />
                  <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <currentSource.icon className="h-4 w-4 text-slate-500" />
                    </span>
                    <span>{currentSource.hint}</span>
                  </div>
                </>
              )}
            </div>

            {/* Language & Template Row */}
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
              <label className="flex items-center gap-2 text-slate-600">
                <span>Output Language:</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>

              <span className="hidden text-slate-300 sm:inline">|</span>

              <label className="flex items-center gap-2 text-slate-600">
                <span>Summary Template:</span>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {TEMPLATES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Primary Blue CTA */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating Transcript &amp; Summary...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  Try Generate Transcript
                </>
              )}
            </button>
          </form>

          {/* Error Banner */}
          {error && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Could not process request</p>
                <p className="mt-0.5 text-red-700">{error}</p>
              </div>
            </div>
          )}

          {/* Result Workspace */}
          {result && !loading && (
            <section className="mt-8 space-y-5">
              {/* Metadata Bar */}
              <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                {result.metadata.thumbnailUrl && (
                  <img
                    src={result.metadata.thumbnailUrl}
                    alt={result.metadata.title}
                    className="h-28 w-full shrink-0 rounded-lg bg-slate-100 object-cover sm:h-20 sm:w-36"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-bold text-slate-900">
                    {result.metadata.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {result.metadata.author}
                  </p>
                  {result.metadata.url && (
                    <a
                      href={result.metadata.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                    >
                      Open Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .MD
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload("txt")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .TXT
                  </button>
                </div>
              </div>

              {/* Result Tabs */}
              <div className="flex items-center gap-2 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setResultTab("summary")}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-semibold ${
                    resultTab === "summary"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  AI Summary
                </button>
                <button
                  type="button"
                  onClick={() => setResultTab("transcript")}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-semibold ${
                    resultTab === "transcript"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  Transcript ({result.transcript.length})
                </button>
              </div>

              {resultTab === "summary" ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Sparkles className="h-4 w-4 text-blue-600" />
                      Executive Summary
                    </h3>
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {result.summary.executiveSummary}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <ListChecks className="h-4 w-4 text-blue-600" />
                      Key Takeaways
                    </h3>
                    <ul className="mt-2.5 space-y-2">
                      {result.summary.keyTakeaways.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-sm text-slate-700"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Clock className="h-4 w-4 text-blue-600" />
                      Timestamped Highlights
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {result.summary.highlights.map((h, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col gap-1 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-start sm:gap-3"
                        >
                          <span className="w-fit shrink-0 rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                            {h.timestamp}
                          </span>
                          <div>
                            <h4 className="text-sm font-semibold text-slate-900">
                              {h.title}
                            </h4>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {h.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <Search className="h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={transcriptQuery}
                      onChange={(e) => setTranscriptQuery(e.target.value)}
                      placeholder="Search transcript..."
                      className="w-full bg-transparent text-sm text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-2">
                    {filteredTranscript.map((seg, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 text-sm leading-relaxed"
                      >
                        <span className="mt-0.5 shrink-0 font-mono text-xs font-semibold text-blue-600">
                          {seg.timestamp}
                        </span>
                        <p className="text-slate-700">{seg.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Bottom Templates / History Tabs */}
          {!result && !loading && (
            <section className="mt-10">
              <div className="flex items-center gap-2 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setBottomTab("templates")}
                  className={`rounded-t-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    bottomTab === "templates"
                      ? "border border-b-white border-slate-200 bg-white text-blue-600 -mb-px"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Templates
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab("history")}
                  className={`rounded-t-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    bottomTab === "history"
                      ? "border border-b-white border-slate-200 bg-white text-blue-600 -mb-px"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  History ({history.length})
                </button>
              </div>

              {bottomTab === "templates" ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setTemplate(t.value)}
                      className={`rounded-xl border p-4 text-left transition ${
                        template === t.value
                          ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-500/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <LayoutGrid className="h-4 w-4 text-blue-600" />
                        <span className="text-sm font-semibold text-slate-900">
                          {t.label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">{t.desc}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {history.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                      No summaries yet. Paste a link or upload a file above to
                      get started.
                    </p>
                  ) : (
                    history.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-slate-300"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setResult(item.data);
                            setResultTab("summary");
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.data.metadata.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.sourceType.toUpperCase()} &bull;{" "}
                            {new Date(item.createdAt).toLocaleString()}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = history.filter(
                              (h) => h.id !== item.id
                            );
                            setHistory(next);
                            localStorage.setItem(
                              HISTORY_KEY,
                              JSON.stringify(next)
                            );
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                          title="Delete from history"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
