const AI_PROXY_URL = "https://gun-smith-studio-659234514529.us-west1.run.app/api/ai/generate";
const AUTH_STORAGE_KEY = "insulation_pro_proxy_auth";

function getAuthHeader(): string | null {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseJsonResponse(raw: unknown): any {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const textCandidate = obj.text ?? obj.result ?? obj.response ?? obj.output;
    if (typeof textCandidate === "string") {
      return parseJsonResponse(textCandidate);
    }
    return obj;
  }
  if (typeof raw === "string") {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned || "{}");
  }
  return {};
}

async function callAiProxy(payload: {
  model: string;
  prompt: string;
  systemInstruction: string;
  imageBase64?: string;
  mimeType?: string;
}) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const auth = getAuthHeader();
  if (auth) {
    headers["Authorization"] = auth;
  }

  const res = await fetch(AI_PROXY_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`AI proxy error (${res.status}): ${await res.text()}`);
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json()
    : await res.text();
  return parseJsonResponse(data);
}

export async function reviewLayoutGeometry(layoutType: string, paramsJson: string, resultsJson: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-flash-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"confidenceScore": number, "geometricAudit": string, "fabricationRisks": string[], "standardCompliance": string, "foremanTips": string[]}. No markdown fences.',
      prompt: `You are a Lead Field Engineer reviewing a sheet metal layout for a ${layoutType}.
Geometric Parameters: ${paramsJson}
Calculated Results: ${resultsJson}

Review the integrity of this layout based on MICA/SMACNA industrial standards.
Identify:
1. Potential fitment issues (e.g. branch/header ratio).
2. Recommendation for bead and lap allowances based on the material thickness.
3. A "Design Confidence" score (0-100).
4. Two specific fabrication tips for the field shop.`,
    });
  } catch (error) {
    console.error("Layout Audit Error:", error);
    return null;
  }
}

export async function getInsulationAdvice(temp: number, pipeSize: string, material: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-flash-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"recommendedThickness": string, "jacketingType": string, "expansionAdvice": string, "safetyPrecautions": string}. No markdown fences.',
      prompt: `Provide industrial insulation advice for a pipe of size ${pipeSize} operating at ${temp} degrees. Suggested material is ${material}. Include recommended thickness, jacketing type, expansion joint considerations, and safety precautions.`,
    });
  } catch (error) {
    console.error("Gemini Error:", error);
    return null;
  }
}

export async function searchTechnicalLibrary(query: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-pro-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"answer": string, "methodUsed": string, "citation": string, "proTip": string}. No markdown fences.',
      prompt: `You are a Digital Technical Librarian specializing in industrial drafting and sheet metal geometry.
Your primary sources are "The Geometry of Sheet Metal Work" by A. Dickason, SMACNA standards, and MICA insulation manuals.

User Query: "${query}"

Provide a concise, expert answer. If relevant, cite the specific drafting method (Parallel Line, Radial Line, or Triangulation) and the likely chapter or standard reference. Use industrial terminology (e.g., "ordinates", "stretchout", "miter line").`,
    });
  } catch (error) {
    console.error("Library Search Error:", error);
    return null;
  }
}

export async function getFabricationAdvisory(layoutType: string, dimensions: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-flash-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"weldPrep": string, "formingTips": string, "insulationFitment": string, "standardsCompliance": string}. No markdown fences.',
      prompt: `You are an expert industrial sheet metal shop foreman. Provide a fabrication advisory for a ${layoutType} with these specs: ${dimensions}. Focus on physical assembly, welding heat management, and insulation packing density.`,
    });
  } catch (error) {
    console.error("Fabrication Advisory Error:", error);
    return null;
  }
}

export async function getLaborEstimation(itemsSummary: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-pro-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"totalHours": number, "breakdown": [{"category": string, "hours": number, "notes": string}], "complexityRating": string, "crewRecommendation": string}. No markdown fences.',
      prompt: `Act as a senior industrial estimator. Provide a labor hour estimation for the following take-off: ${itemsSummary}. Use MICA/SMACNA standards. Breakdown by insulation install, jacketing, and fitting fabrication.`,
    });
  } catch (error) {
    console.error("Estimation Error:", error);
    return null;
  }
}

export async function developProjectSpec(description: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-pro-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"recommendedSystems": string[], "materialChecklist": string[], "engineeringChallenges": string[], "safetyRequirements": string[]}. No markdown fences.',
      prompt: `You are an industrial insulation project developer. Create a technical project specification for the following request: "${description}". Provide recommended insulation systems, a material checklist for take-offs, critical engineering challenges, and safety/OSHA requirements.`,
    });
  } catch (error) {
    console.error("Project Developer Error:", error);
    return null;
  }
}

export async function summarizeProjectItems(itemsJson: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-pro-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"executiveSummary": string, "suggestedSequence": string[], "potentialConflicts": string[], "materialConsolidation": string}. No markdown fences.',
      prompt: `You are a project manager for an industrial insulation firm. Analyze these saved project items and provide a master engineering summary: ${itemsJson}. Identify material consistencies, suggest an installation sequence, and flag potential dimensional conflicts between fittings and straight runs.`,
    });
  } catch (error) {
    console.error("Project Summary Error:", error);
    return null;
  }
}

export async function analyzeSitePhoto(base64Image: string) {
  try {
    return await callAiProxy({
      model: "gemini-3-flash-preview",
      systemInstruction:
        'Return ONLY valid JSON with keys: {"identifiedSystems": string[], "observations": string, "recommendations": string[], "safetyWarnings": string[]}. No markdown fences.',
      prompt:
        "Analyze this industrial site photo. Identify visible pipe systems, fittings, or valves. Provide recommendations for insulation thickness and jacketing material.",
      imageBase64: base64Image,
      mimeType: "image/jpeg",
    });
  } catch (error) {
    console.error("Visual Analysis Error:", error);
    return null;
  }
}
