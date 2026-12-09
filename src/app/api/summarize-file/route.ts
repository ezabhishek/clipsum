import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

const TEMPLATE_INSTRUCTIONS: Record<string, string> = {
  chapter:
    "Provide an executive summary, 5-7 key takeaways, and chronological chapter summaries with timestamps (or section markers).",
  executive:
    "Provide a concise executive summary, 5-7 actionable key takeaways, and 5-8 highlights.",
  takeaways:
    "Focus heavily on 8-10 detailed key takeaways, a brief overview, and 4-6 highlights.",
  meeting:
    "Format as AI Meeting Notes: executive summary, action items/decisions as key takeaways, and topic-by-topic highlights.",
  study:
    "Format as Study Notes: clear overview, core concepts as key takeaways, and structured topic highlights.",
};

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const language = (formData.get("language") as string) || "auto";
    const template = (formData.get("template") as string) || "chapter";

    if (!file) {
      return NextResponse.json(
        { error: "Please upload a file to summarize." },
        { status: 400 }
      );
    }

    // 20MB limit for inline base64 Gemini processing
    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size exceeds 20MB limit for instant processing." },
        { status: 413 }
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

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = file.type || "application/octet-stream";

    const targetLang =
      language && language !== "auto"
        ? language
        : "the same language as the content";
    const templateGuide =
      TEMPLATE_INSTRUCTIONS[template] || TEMPLATE_INSTRUCTIONS.chapter;

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        {
          text: `You are ClipSum, an expert AI summarizer and transcriber.
Analyze the uploaded file ("${file.name}").

Instructions:
- Write the entire output in ${targetLang}.
- ${templateGuide}
- Also extract a clean transcript or text extraction as an array of segments with timestamps (use "00:00" or section numbers if it's a document/image).`,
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

    const parsed = JSON.parse(rawText) as {
      executiveSummary: string;
      keyTakeaways: string[];
      highlights: { timestamp: string; title: string; description: string }[];
      transcript: { timestamp: string; text: string }[];
    };

    return NextResponse.json({
      metadata: {
        videoId: file.name,
        title: file.name,
        author: `${(file.size / 1024 / 1024).toFixed(2)} MB • ${mimeType}`,
        thumbnailUrl: "",
        url: "",
      },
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
      error instanceof Error ? error.message : "Failed to process uploaded file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
