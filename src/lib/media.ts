import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, unlink } from "node:fs/promises";

const execFileAsync = promisify(execFile);

const INSTAGRAM_REGEX =
  /^https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/;
const TIKTOK_REGEX =
  /^https?:\/\/(?:www\.|vm\.|vt\.)?tiktok\.com\/.+/;

export type VideoPlatform = "youtube" | "instagram" | "tiktok";

export function detectPlatform(url: string): VideoPlatform | null {
  const trimmed = url.trim();
  if (
    /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/.test(
      trimmed
    )
  ) {
    return "youtube";
  }
  if (INSTAGRAM_REGEX.test(trimmed)) {
    return "instagram";
  }
  if (TIKTOK_REGEX.test(trimmed)) {
    return "tiktok";
  }
  return null;
}

export async function downloadAudioWithYtDlp(url: string): Promise<{
  buffer: Buffer;
  mimeType: string;
  title: string;
}> {
  const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const outputTemplate = `/tmp/clipsum-${uniqueId}.%(ext)s`;
  let downloadedPath = "";

  try {
    const { stdout } = await execFileAsync(
      "yt-dlp",
      [
        "-x",
        "--audio-format",
        "mp3",
        "--audio-quality",
        "5",
        "--max-filesize",
        "20m",
        "--no-playlist",
        "--print",
        "after_move:filepath",
        "-o",
        outputTemplate,
        url,
      ],
      { timeout: 60000 }
    );

    downloadedPath = stdout.trim().split(/\r?\n/).pop() || "";
    if (!downloadedPath) {
      throw new Error("yt-dlp did not produce an audio file.");
    }

    const buffer = await readFile(downloadedPath);

    let title = "Video Summary";
    try {
      const titleRes = await execFileAsync(
        "yt-dlp",
        ["--get-title", "--no-playlist", url],
        { timeout: 10000 }
      );
      if (titleRes.stdout.trim()) {
        title = titleRes.stdout.trim();
      }
    } catch {
      // ignore title fetch failure
    }

    return {
      buffer,
      mimeType: "audio/mp3",
      title,
    };
  } finally {
    if (downloadedPath) {
      await unlink(downloadedPath).catch(() => {});
    }
  }
}
