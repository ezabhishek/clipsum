import { YoutubeTranscript } from "youtube-transcript";

export interface TranscriptSegment {
  text: string;
  offset: number; // seconds
  duration: number; // seconds
  timestamp: string; // MM:SS or HH:MM:SS
}

export interface VideoMetadata {
  videoId: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  url: string;
}

const YOUTUBE_REGEX =
  /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[?&].*)?$/;

export function extractYouTubeId(url: string): string | null {
  const trimmed = url.trim();
  const match = trimmed.match(YOUTUBE_REGEX);
  return match ? match[1] : null;
}

export function formatTimestamp(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(secs / 3600);
  const minutes = Math.floor((secs % 3600) / 60);
  const seconds = secs % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export async function fetchVideoMetadata(videoId: string): Promise<VideoMetadata> {
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

  try {
    const res = await fetch(oembedUrl, {
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      return {
        videoId,
        title: data.title || `YouTube Video (${videoId})`,
        author: data.author_name || "YouTube Creator",
        thumbnailUrl:
          data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        url: canonicalUrl,
      };
    }
  } catch {
    // Fallback to default metadata if oEmbed fails
  }

  return {
    videoId,
    title: `YouTube Video (${videoId})`,
    author: "YouTube Creator",
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    url: canonicalUrl,
  };
}

export async function fetchYouTubeTranscript(
  videoId: string
): Promise<TranscriptSegment[]> {
  const raw = await YoutubeTranscript.fetchTranscript(videoId);
  if (!raw || raw.length === 0) {
    throw new Error("No captions or transcript available for this video.");
  }

  return raw.map((item) => {
    const offsetSeconds =
      item.offset > 1000 ? item.offset / 1000 : item.offset;
    const durationSeconds =
      item.duration > 1000 ? item.duration / 1000 : item.duration;
    return {
      text: item.text.replace(/\s+/g, " ").trim(),
      offset: offsetSeconds,
      duration: durationSeconds,
      timestamp: formatTimestamp(offsetSeconds),
    };
  });
}

export async function fetchSupadataTranscript(
  url: string,
  apiKey: string
): Promise<TranscriptSegment[]> {
  const endpoint = `https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(url)}&text=false`;
  const res = await fetch(endpoint, {
    headers: { "x-api-key": apiKey },
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    throw new Error(`Supadata API error: ${res.status}`);
  }

  const data = (await res.json()) as {
    content?: { text: string; offset?: number; duration?: number }[];
  };

  if (!data.content || data.content.length === 0) {
    throw new Error("Supadata returned an empty transcript.");
  }

  return data.content.map((item) => {
    const offsetSeconds = (item.offset || 0) / 1000;
    const durationSeconds = (item.duration || 0) / 1000;
    return {
      text: item.text.replace(/\s+/g, " ").trim(),
      offset: offsetSeconds,
      duration: durationSeconds,
      timestamp: formatTimestamp(offsetSeconds),
    };
  });
}
