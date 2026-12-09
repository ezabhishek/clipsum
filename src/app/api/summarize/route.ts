import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import {
  extractYouTubeId,
  fetchVideoMetadata,
  fetchYouTubeTranscript,
} from "@/lib/youtube";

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
  standard:
    "Provide a balanced executive summary, 5-7 crisp key takeaways, and 5-8 chronological timestamped highlights.",
  detailed:
    "Provide a thorough multi-paragraph executive summary, 7-10 detailed key takeaways, and 8-12 granular timestamped highlights.",
  brief:
    "Provide a ultra-concise 2-3 sentence executive summary, 3-5 punchy key takeaways, and 3-5 major timestamped highlights.",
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
        { error: "Please provide a YouTube video URL." },
        { status: 400 }
      );
    }

    const videoId = extractYouTubeId(url);
    if (!videoId) {
      return NextResponse.json(
        {
          error:
            "Invalid YouTube URL. Supported formats: youtube.com/watch?v=..., youtu.be/..., or youtube.com/shorts/...",
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured. Please set it in your environment variables.",
        },
        { status: 503 }
      );
    }

    const [metadata, transcript] = await Promise.all([
      fetchVideoMetadata(videoId),
      fetchYouTubeTranscript(videoId).catch((err: unknown) => {
        const message =
          err instanceof Error
            ? err.message
            : "Could not extract captions for this video.";
        throw new Error(`TRANSCRIPT_ERROR:${message}`);
      }),
    ]);

    // Format transcript with timestamps, capped to ~45k chars to stay well within fast context limits
    const formattedTranscript = transcript
      .map((seg) => `[${seg.timestamp}] ${seg.text}`)
      .join("\n")
      .slice(0, 45000);

    const language = body.language && body.language !== "auto" ? body.language : "the same language as the video";
    const templateKey = body.template && TEMPLATE_INSTRUCTIONS[body.template] ? body.template : "standard";
    const templateGuide = TEMPLATE_INSTRUCTIONS[templateKey];

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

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
            executiveSummary: {
              type: Type.STRING,
              description: "A clear, cohesive executive summary of the video.",
            },
            keyTakeaways: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Actionable bullet-point takeaways from the video.",
            },
            highlights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timestamp: {
                    type: Type.STRING,
                    description: "Timestamp in MM:SS or HH:MM:SS format.",
                  },
                  title: {
                    type: Type.STRING,
                    description: "Short chapter or highlight title.",
                  },
                  description: {
                    type: Type.STRING,
                    description: "1-2 sentence summary of what happens at this timestamp.",
                  },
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
        { error: "AI model returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    const summary = JSON.parse(rawText) as SummaryResult;

    return NextResponse.json({
      metadata,
      summary,
      transcript,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred.";

    if (message.startsWith("TRANSCRIPT_ERROR:")) {
      return NextResponse.json(
        {
          error:
            "Unable to extract captions for this video. The video may have captions disabled or be age/region-restricted.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
