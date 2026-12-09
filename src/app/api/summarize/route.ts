import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import {
  extractYouTubeId,
  fetchVideoMetadata,
  fetchYouTubeTranscript,
  fetchSupadataTranscript,
  TranscriptSegment,
  VideoMetadata,
} from "@/lib/youtube";
import { detectPlatform, downloadAudioWithYtDlp } from "@/lib/media";

export interface HighlightItem {
  timestamp: string;
  title: string;
  description: string;
}

export interface SummaryResult {
  executiveSummary: string;
  keyTakeaways: string[];
  highlights: HighlightItem[];
}

const TEMPLATE_INSTRUCTIONS: Record<string, string> = {
  chapter:
    "Provide a balanced executive summary, 5-7 crisp key takeaways, and 5-8 chronological timestamped highlights.",
  executive:
    "Provide a concise executive summary, 5-7 actionable key takeaways, and 5-8 highlights.",
  takeaways:
    "Focus heavily on 8-10 detailed key takeaways, a brief overview, and 4-6 highlights.",
  meeting:
    "Format as AI Meeting Notes: executive summary, action items/decisions as key takeaways, and topic-by-topic highlights.",
  study:
    "Format as Study Notes: clear overview, core concepts as key takeaways, and structured topic highlights.",
  standard:
    "Provide a balanced executive summary, 5-7 crisp key takeaways, and 5-8 chronological timestamped highlights.",
  detailed:
    "Provide a thorough multi-paragraph executive summary, 7-10 detailed key takeaways, and 8-12 granular timestamped highlights.",
  brief:
    "Provide an ultra-concise 2-3 sentence executive summary, 3-5 punchy key takeaways, and 3-5 major timestamped highlights.",
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      language?: string;
      template?: string;
    };

    const url = body.url?.trim();
    if (!url) {
      return NextResponse.json(
        { error: "Please provide a video URL." },
        { status: 400 }
      );
    }

    const platform = detectPlatform(url);
    if (!platform) {
      return NextResponse.json(
        {
          error:
            "Unsupported URL. Supported platforms: YouTube (watch, shorts, youtu.be), Instagram (Reels/Posts), and TikTok.",
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured. Please set it in your Coolify environment variables.",
        },
        { status: 503 }
      );
    }

    const language =
      body.language && body.language !== "auto"
        ? body.language
        : "the same language as the video";
    const templateKey =
      body.template && TEMPLATE_INSTRUCTIONS[body.template]
        ? body.template
        : "chapter";
    const templateGuide = TEMPLATE_INSTRUCTIONS[templateKey];

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    let metadata: VideoMetadata;
    let transcript: TranscriptSegment[] | null = null;

    if (platform === "youtube") {
      const videoId = extractYouTubeId(url)!;
      metadata = await fetchVideoMetadata(videoId);
      try {
        transcript = await fetchYouTubeTranscript(videoId);
      } catch {
        const supadataKey = process.env.SUPADATA_API_KEY;
        if (supadataKey) {
          try {
            transcript = await fetchSupadataTranscript(url, supadataKey);
          } catch {
            transcript = null;
          }
        } else {
          transcript = null;
        }
      }
    } else {
      metadata = {
        videoId: platform,
        title: `${platform.charAt(0).toUpperCase() + platform.slice(1)} Video`,
        author: platform.toUpperCase(),
        thumbnailUrl: "",
        url,
      };
    }

    // Fast path: YouTube text transcript available
    if (transcript && transcript.length > 0) {
      const formattedTranscript = transcript
        .map((seg) => `[${seg.timestamp}] ${seg.text}`)
        .join("\n")
        .slice(0, 45000);

      const response = await ai.models.generateContent({
        model,
        contents: `You are ClipSum, an expert AI video summarizer.
Analyze the following timestamped YouTube transcript for the video "${metadata.title}" by "${metadata.author}".

Instructions:
- Write the entire output in ${language}.
- ${templateGuide}
- Use exact timestamps from the transcript (e.g., "02:15") for highlights.

Transcript:
${formattedTranscript}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              highlights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timestamp: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ["timestamp", "title", "description"],
                },
              },
            },
            required: ["executiveSummary", "keyTakeaways", "highlights"],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        return NextResponse.json(
          { error: "AI model returned an empty response." },
          { status: 502 }
        );
      }

      const summary = JSON.parse(rawText) as SummaryResult;
      return NextResponse.json({ metadata, summary, transcript });
    }

    // Fallback path: Download audio via yt-dlp (captionless YouTube, Instagram, TikTok)
    const audio = await downloadAudioWithYtDlp(url);
    if (platform !== "youtube" && audio.title) {
      metadata.title = audio.title;
    }

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType: audio.mimeType,
            data: audio.buffer.toString("base64"),
          },
        },
        {
          text: `You are ClipSum, an expert AI video summarizer and transcriber.
Listen to the audio from "${metadata.title}" (${url}).

Instructions:
- Write the entire output in ${language}.
- ${templateGuide}
- Also provide a clean, timestamped transcript of the spoken content.`,
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            keyTakeaways: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            highlights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timestamp: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ["timestamp", "title", "description"],
              },
            },
            transcript: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timestamp: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ["timestamp", "text"],
              },
            },
          },
          required: [
            "executiveSummary",
            "keyTakeaways",
            "highlights",
            "transcript",
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "AI model returned an empty response." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as SummaryResult & {
      transcript: { timestamp: string; text: string }[];
    };

    return NextResponse.json({
      metadata,
      summary: {
        executiveSummary: parsed.executiveSummary,
        keyTakeaways: parsed.keyTakeaways,
        highlights: parsed.highlights,
      },
      transcript: parsed.transcript.map((t, idx) => ({
        timestamp: t.timestamp,
        text: t.text,
        offset: idx,
        duration: 0,
      })),
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
