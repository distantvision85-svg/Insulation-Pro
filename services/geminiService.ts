const AI_PROXY_BASE = "https://apps-backend-659234514529.us-west1.run.app";
const AI_PROXY_URL = `${AI_PROXY_BASE}/api/ai/generate`;
const AI_HEALTH_URL = `${AI_PROXY_BASE}/api/health`;
const AUTH_STORAGE_KEY = "insulation_pro_proxy_auth";
const AI_TIMEOUT_MS = 35000;

function utf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = AI_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function getAuthHeader(): string | null {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function hasProxyAuth(): boolean {
  return Boolean(getAuthHeader());
}

export function setProxyAuth(username: string, password: string): void {
  const token = utf8ToBase64(`${username.trim()}:${password}`);
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, `Basic ${token}`);
  } catch {
    // Ignore storage quota / restricted WebView errors
  }
}

export function clearProxyAuth(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore restricted WebView errors
  }
}

export async function testProxyConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    const healthRes = await fetchWithTimeout(AI_HEALTH_URL, { method: "GET" }, 12000);
    if (!healthRes.ok) {
      return { ok: false, message: `Cloud Run health check failed (HTTP ${healthRes.status}).` };
    }
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return { ok: false, message: "Cloud Run health check timed out. Check mobile signal and try again." };
    }
    return {
      ok: false,
      message: "Blocked by CORS or network error. Ensure Cloud Run server.py sends a single Access-Control-Allow-Origin header."
    };
  }

  const auth = getAuthHeader();
  if (!auth) {
    return { ok: false, message: "Cloud Run is online, but no proxy credentials are saved." };
  }

  try {
    const res = await fetchWithTimeout(AI_PROXY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: auth,
      },
      body: JSON.stringify({
        model: "gemini-2.5-flash",
        systemInstruction: 'Return ONLY JSON: {"ok": true}',
        prompt: "ping",
      }),
    }, 20000);
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: "Authentication rejected (401). Check your Cloud Run username and password." };
    }
    if (!res.ok) {
      return { ok: false, message: `Proxy returned HTTP ${res.status}: ${(await res.text()).slice(0, 120)}` };
    }
    return { ok: true, message: "Connected and authenticated to Cloud Run AI proxy." };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return { ok: false, message: "Cloud Run auth ping timed out. Try again in a moment." };
    }
    return {
      ok: false,
      message: "CORS or network error on /api/ai/generate. Redeploy Cloud Run with the single-origin CORS fix."
    };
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
    if (!cleaned) return {};
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start >= 0 && end > start) {
        try {
          return JSON.parse(cleaned.slice(start, end + 1));
        } catch {
          // fall through
        }
      }
      throw new Error("AI response was not valid JSON. Please retry.");
    }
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

  let res: Response;
  try {
    res = await fetchWithTimeout(AI_PROXY_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error("Cloud Run AI request timed out after 35s. Check signal and try again.");
    }
    throw new Error(
      "Unable to reach Cloud Run AI proxy (CORS or offline). Verify network and Cloud Run CORS headers."
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error("Proxy authentication required. Enter your Cloud Run credentials in Station Config.");
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`AI proxy error (${res.status}): ${errText.slice(0, 160)}`);
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json()
    : await res.text();
  return parseJsonResponse(data);
}

export async function reviewLayoutGeometry(layoutType: string, paramsJson: string, resultsJson: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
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
}

export async function getInsulationAdvice(temp: number, pipeSize: string, material: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"recommendedThickness": string, "jacketingType": string, "expansionAdvice": string, "safetyPrecautions": string}. No markdown fences.',
    prompt: `Provide industrial insulation advice for a pipe of size ${pipeSize} operating at ${temp} degrees F. Suggested material is ${material}. Include recommended thickness, jacketing type, expansion joint considerations, and safety precautions.`,
  });
}

export async function searchTechnicalLibrary(query: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"answer": string, "methodUsed": string, "citation": string, "proTip": string}. No markdown fences.',
    prompt: `You are a Digital Technical Librarian specializing in industrial drafting and sheet metal geometry.
Your primary sources are "The Geometry of Sheet Metal Work" by A. Dickason, SMACNA standards, and MICA insulation manuals.

User Query: "${query}"

Provide a concise, expert answer. If relevant, cite the specific drafting method (Parallel Line, Radial Line, or Triangulation) and the likely chapter or standard reference. Use industrial terminology (e.g., "ordinates", "stretchout", "miter line").`,
  });
}

export async function getFabricationAdvisory(layoutType: string, dimensions: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"weldPrep": string, "formingTips": string, "insulationFitment": string, "standardsCompliance": string}. No markdown fences.',
    prompt: `You are an expert industrial sheet metal shop foreman. Provide a fabrication advisory for a ${layoutType} with these specs: ${dimensions}. Focus on physical assembly, welding heat management, and insulation packing density.`,
  });
}

export async function getLaborEstimation(itemsSummary: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"totalHours": number, "breakdown": [{"category": string, "hours": number, "notes": string}], "complexityRating": string, "crewRecommendation": string}. No markdown fences.',
    prompt: `Act as a senior industrial estimator. Provide a labor hour estimation for the following take-off: ${itemsSummary}. Use MICA/SMACNA standards. Breakdown by insulation install, jacketing, and fitting fabrication.`,
  });
}

export async function developProjectSpec(description: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"recommendedSystems": string[], "materialChecklist": string[], "engineeringChallenges": string[], "safetyRequirements": string[]}. No markdown fences.',
    prompt: `You are an industrial insulation project developer. Create a technical project specification for the following request: "${description}". Provide recommended insulation systems, a material checklist for take-offs, critical engineering challenges, and safety/OSHA requirements.`,
  });
}

export async function summarizeProjectItems(itemsJson: string) {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"executiveSummary": string, "suggestedSequence": string[], "potentialConflicts": string[], "materialConsolidation": string}. No markdown fences.',
    prompt: `You are a project manager for an industrial insulation firm. Analyze these saved project items and provide a detailed engineering summary: ${itemsJson}. Identify material consistencies, suggest an installation sequence, and flag potential dimensional conflicts between fittings and straight runs.`,
  });
}

export async function analyzeSitePhoto(base64Image: string, mimeType = "image/jpeg") {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"identifiedSystems": string[], "observations": string, "recommendations": string[], "safetyWarnings": string[]}. No markdown fences.',
    prompt:
      "Analyze this industrial site photo. Identify visible pipe systems, fittings, or valves. Provide recommendations for insulation thickness and jacketing material.",
    imageBase64: base64Image,
    mimeType,
  });
}

export async function scanDataPlatePhoto(base64Image: string, mimeType = "image/jpeg") {
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"tag": string, "manufacturer": string, "model": string, "nominal": string, "pressureClass": 150|300|600, "componentType": "gate"|"globe"|"ball"|"check"|"butterfly"|"flange-pair"|"grooved-coupling", "bodyMaterial": string, "ratingText": string, "confidence": "high"|"medium"|"low", "rawText": string}. No markdown fences.',
    prompt:
      "Read this industrial piping valve, flange, or fitting data plate / nameplate photo. Extract the equipment tag number (if visible), manufacturer, model/figure number, nominal pipe size in inches (e.g. '6', '4', '2-1/2', converting DN150->'6', DN100->'4'), ASME pressure class (150, 300, or 600), component type (gate, globe, ball, check, butterfly, flange-pair, or grooved-coupling), body material (e.g. WCB, CF8M, 316SS), pressure/temperature rating text, and raw transcribed text.",
    imageBase64: base64Image,
    mimeType,
  });
}

export async function analyzeMaterialDocument(
  base64Image: string,
  kind: "box-label" | "packing-slip" = "box-label",
  mimeType = "image/jpeg"
) {
  const docLabel = kind === "packing-slip" ? "supply-house packing slip or delivery ticket" : "insulation or jacketing carton/box end-label";
  return callAiProxy({
    model: "gemini-2.5-flash",
    systemInstruction:
      'Return ONLY valid JSON with keys: {"supplier": string, "poNumber": string, "deliveryDate": string, "notes": string, "lines": [{"manufacturer": string, "productName": string, "category": "pipe-covering"|"jacketing"|"fitting-cover"|"board-blanket"|"accessory", "nominalSize": string, "thickness": number|null, "astmSpec": string, "qtyOrdered": number|null, "qtyReceived": number, "unit": "cartons"|"rolls"|"sheets"|"pcs"|"lf"|"sqft", "yieldPerUnit": number|null, "yieldUnit": "lf"|"pcs"|"sqft"|null, "lotNumber": string, "backordered": number|null, "damaged": boolean}]}. No markdown fences.',
    prompt: `Read this ${docLabel} photo from an industrial mechanical insulation jobsite. Extract supplier name, PO number, delivery date (YYYY-MM-DD if shown), and every material line item with manufacturer, product name, category, nominal pipe size in inches (e.g. '6', '2-1/2'), insulation thickness in inches, ASTM spec (e.g. 'ASTM C547'), quantity ordered, quantity received, unit, yield per carton/roll (e.g. 12 LF per carton or 100 LF per roll), lot/batch number, and any backordered quantity.`,
    imageBase64: base64Image,
    mimeType,
  });
}
