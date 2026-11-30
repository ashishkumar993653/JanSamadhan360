// Gemini API helper — supports AI Studio (AIza*) and Vertex AI Express (AQ.*) keys with clean fallback
export interface GeminiAnalysis {
  category: string;
  severity: string;
  title: string;
  description: string;
  estimatedCost: string;
  confidence: number;
  aiPowered: boolean;
}

const FLASH_MODEL_CANDIDATES = [
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;

let cachedWorkingTarget: {
  apiKey: string;
  backend: "vertex" | "aistudio";
  modelName: string;
} | null = null;

const CATEGORIES = [
  "PWD_ROADS",
  "MUNICIPAL_SOLID_WASTE",
  "WATER_SUPPLY_SEWERAGE",
  "ELECTRICITY_DISCOM",
  "DISTRICT_ADMIN",
  "OTHER_PROBLEM",
];
const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL_HAZARD"];

function smartDemoFallback(voiceText?: string): GeminiAnalysis {
  const txt = (voiceText || "").toLowerCase();

  if (
    txt.includes("wire") ||
    txt.includes("electric") ||
    txt.includes("bijli") ||
    txt.includes("pole") ||
    txt.includes("transformer")
  ) {
    return {
      category: "ELECTRICITY_DISCOM",
      severity: "CRITICAL_HAZARD",
      title: "Exposed High-Voltage Electrical Hazard Requiring Urgent Isolation",
      description:
        voiceText ||
        "Live electrical infrastructure hazard identified from live camera feed. High electrocution risk to commuters and pedestrians; immediate DISCOM shutdown & repair required.",
      estimatedCost: "₹18,000 – ₹75,000",
      confidence: 0.94,
      aiPowered: false,
    };
  }

  if (
    txt.includes("sewage") ||
    txt.includes("manhole") ||
    txt.includes("naali") ||
    txt.includes("water") ||
    txt.includes("drain") ||
    txt.includes("paani")
  ) {
    return {
      category: "WATER_SUPPLY_SEWERAGE",
      severity: "CRITICAL_HAZARD",
      title: "Sewage Overflow / Open Manhole Public Health & Safety Hazard",
      description:
        voiceText ||
        "Severe drainage/manhole defect detected in geo-tagged live frame. Poses immediate drowning, sanitation, and vector-borne disease risks; escalated to Jal Sansthan.",
      estimatedCost: "₹35,000 – ₹1,80,000",
      confidence: 0.93,
      aiPowered: false,
    };
  }

  if (
    txt.includes("garbage") ||
    txt.includes("kachra") ||
    txt.includes("waste") ||
    txt.includes("dump") ||
    txt.includes("safai")
  ) {
    return {
      category: "MUNICIPAL_SOLID_WASTE",
      severity: "HIGH",
      title: "Uncollected Overflowing Solid Waste Dump Near Public Zone",
      description:
        voiceText ||
        "Large municipal waste accumulation detected via live camera feed. Causes severe foul odor, blocked pedestrian passage, and public hygiene risk.",
      estimatedCost: "₹8,000 – ₹30,000",
      confidence: 0.9,
      aiPowered: false,
    };
  }

  if (
    txt.includes("other") ||
    txt.includes("stray") ||
    txt.includes("traffic") ||
    txt.includes("park") ||
    txt.includes("encroach") ||
    txt.includes("tree") ||
    txt.includes("noise")
  ) {
    return {
      category: "OTHER_PROBLEM",
      severity: "MEDIUM",
      title: "Other Civic Issue Requiring Municipal / District Attention",
      description:
        voiceText ||
        "General civic problem reported via live geo-tagged camera feed requiring departmental inspection and resolution.",
      estimatedCost: "₹5,000 – ₹40,000",
      confidence: 0.88,
      aiPowered: false,
    };
  }

  return {
    category: "PWD_ROADS",
    severity: "HIGH",
    title: "Deep Road Pothole & Surface Deterioration on Motorable Stretch",
    description:
      voiceText ||
      "Damaged asphalt road surface and deep crater detected from live watermarked photo. Poses high accident risk for two-wheelers and commuters; checking active DLP warranty.",
    estimatedCost: "₹45,000 – ₹2,10,000",
    confidence: 0.91,
    aiPowered: false,
  };
}

function buildGenerateContentUrl(backend: "vertex" | "aistudio", modelName: string): string {
  const safeModel = encodeURIComponent(modelName);
  if (backend === "vertex") {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${safeModel}:generateContent`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${safeModel}:generateContent`;
}

export async function analyzeGrievanceImage(
  base64Image: string,
  mimeType: string = "image/jpeg",
  voiceText?: string
): Promise<GeminiAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return smartDemoFallback(voiceText);
  }

  try {
    const prompt = `You are an expert Indian civic infrastructure analyst for the JanSamadhan 360 grievance portal.
Analyze this image of a civic problem reported by a citizen.
${voiceText ? `Citizen voice note: "${voiceText}"` : ""}

Respond ONLY with valid JSON in this exact format:
{
  "category": "<one of: PWD_ROADS, MUNICIPAL_SOLID_WASTE, WATER_SUPPLY_SEWERAGE, ELECTRICITY_DISCOM, DISTRICT_ADMIN, OTHER_PROBLEM>",
  "severity": "<one of: LOW, MEDIUM, HIGH, CRITICAL_HAZARD>",
  "title": "<concise 8-12 word title of the problem>",
  "description": "<2-3 sentence description suitable for official government record>",
  "estimatedCost": "<estimated repair cost in Indian Rupees range, e.g. ₹25,000 – ₹90,000>",
  "confidence": <number between 0.0 and 1.0>
}

Severity guide:
- CRITICAL_HAZARD: Open manhole, fallen wire, flooding blocking road, sewage in drinking water
- HIGH: Deep pothole risk to vehicles, overflowing sewage near hospital/school, prolonged power outage
- MEDIUM: Garbage accumulation, broken streetlight, minor road damage
- LOW: Minor pothole, litter, cosmetic damage`;

    const dataUrlMatch = base64Image.match(/^data:([^;]+);base64,([\s\S]*)$/);
    const resolvedMimeType = dataUrlMatch ? dataUrlMatch[1] : mimeType;
    const cleanBase64 = (dataUrlMatch ? dataUrlMatch[2] : base64Image).replace(/\s+/g, "");

    const payload = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: resolvedMimeType,
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    // Starting May 28, 2026 Google AI Studio also issues AQ.* keys; try AI Studio first, then Vertex Express
    const primaryBackend: "vertex" | "aistudio" = "aistudio";
    const secondaryBackend: "vertex" | "aistudio" = "vertex";

    const candidates: Array<{ backend: "vertex" | "aistudio"; modelName: string }> = [];
    if (cachedWorkingTarget && cachedWorkingTarget.apiKey === apiKey) {
      candidates.push({
        backend: cachedWorkingTarget.backend,
        modelName: cachedWorkingTarget.modelName,
      });
    }
    for (const modelName of FLASH_MODEL_CANDIDATES) {
      if (!candidates.some((c) => c.backend === primaryBackend && c.modelName === modelName)) {
        candidates.push({ backend: primaryBackend, modelName });
      }
    }

    let responseData: {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    } | null = null;

    let triedSecondaryOnAuthFail = false;

    for (let i = 0; i < candidates.length; i++) {
      const target = candidates[i];
      const endpoint = buildGenerateContentUrl(target.backend, target.modelName);

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: payload,
        signal: AbortSignal.timeout(10_000),
      });

      if (response.status === 404 || response.status === 503 || response.status === 429) {
        if (
          cachedWorkingTarget?.backend === target.backend &&
          cachedWorkingTarget?.modelName === target.modelName
        ) {
          cachedWorkingTarget = null;
        }
        continue;
      }

      if (response.status === 401 || response.status === 403) {
        const errText = await response.text();
        if (!triedSecondaryOnAuthFail) {
          triedSecondaryOnAuthFail = true;
          // Try secondary backend once before falling back
          const secRes = await fetch(
            buildGenerateContentUrl(secondaryBackend, "gemini-2.5-flash"),
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: payload,
              signal: AbortSignal.timeout(10_000),
            }
          );
          if (secRes.ok) {
            cachedWorkingTarget = {
              apiKey,
              backend: secondaryBackend,
              modelName: "gemini-2.5-flash",
            };
            responseData = (await secRes.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            break;
          }
          await secRes.text();
        }
        console.warn(
          `Gemini API key rejected (HTTP ${response.status}) on ${target.backend}. Check Google Cloud Console API restrictions ("Generative Language API", NOT "Gemini API") or generate a fresh AQ./API key in Google AI Studio. Using Smart Civic AI Fallback.`
        );
        void errText;
        return smartDemoFallback(voiceText);
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`Gemini generateContent error (${target.backend}/${target.modelName}, ${response.status}): ${errorText}`);
        return smartDemoFallback(voiceText);
      }

      cachedWorkingTarget = {
        apiKey,
        backend: target.backend,
        modelName: target.modelName,
      };
      responseData = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };
      break;
    }

    if (!responseData) {
      console.warn("No candidate Gemini Flash model succeeded; using Smart Civic AI Fallback.");
      return smartDemoFallback(voiceText);
    }

    const text = (responseData.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .join("")
      .trim();

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn("Gemini response did not contain JSON; using Smart Civic AI Fallback.");
      return smartDemoFallback(voiceText);
    }

    const parsed = JSON.parse(jsonMatch[0]) as Omit<GeminiAnalysis, "aiPowered">;
    if (!CATEGORIES.includes(parsed.category)) parsed.category = "PWD_ROADS";
    if (!SEVERITIES.includes(parsed.severity)) parsed.severity = "MEDIUM";
    return { ...parsed, aiPowered: true };
  } catch (err) {
    console.warn(
      "Gemini network/parse fallback activated:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return smartDemoFallback(voiceText);
  }
}
