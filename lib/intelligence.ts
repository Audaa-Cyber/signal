export type Indicator = { type: "domain" | "handle" | "phone" | "payment" | "brand"; value: string; normalized_value: string };
export type ExtractedIntelligence = { category: string; indicators: Indicator[]; tactics: string[]; summary: string };

const patterns: Array<{ type: Indicator["type"]; regex: RegExp }> = [
  { type: "domain", regex: /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[\w./?=&%-]*)?/gi },
  { type: "handle", regex: /@[a-z0-9_]{3,}/gi },
  { type: "phone", regex: /(?:\+?\d[\d ()-]{7,}\d)/g },
];

function normalize(type: Indicator["type"], value: string) {
  const clean = value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[.,;!?]+$/, "");
  return type === "phone" ? clean.replace(/\D/g, "") : clean;
}

export function extractIndicators(text: string): ExtractedIntelligence {
  const indicators: Indicator[] = [];
  for (const { type, regex } of patterns) {
    for (const match of text.matchAll(regex)) {
      const value = match[0].trim();
      const normalized_value = normalize(type, value);
      if (normalized_value.length > 2 && !indicators.some((item) => item.normalized_value === normalized_value)) {
        indicators.push({ type, value, normalized_value });
      }
    }
  }
  const lower = text.toLowerCase();
  const tactics = [
    ...( /application fee|registration fee|pay.*job|job.*fee/.test(lower) ? ["advance-fee request"] : []),
    ...( /verify your account|account suspended|password reset|sign in immediately/.test(lower) ? ["credential harvesting language"] : []),
    ...( /urgent|immediately|within 24 hours|act now/.test(lower) ? ["urgency pressure"] : []),
    ...( /telegram|whatsapp|signal me|dm me/.test(lower) ? ["off-platform contact"] : []),
  ];
  const category = /job|recruit|vacancy|career|interview/.test(lower) ? "Recruitment scam" :
    /wallet|investment|profit|crypto|trading/.test(lower) ? "Investment fraud" :
    /password|login|verify|account/.test(lower) ? "Phishing" : "Suspicious activity";
  return {
    category,
    indicators,
    tactics,
    summary: "Indicators were extracted using deterministic pattern matching. This is preliminary analysis, not a verified threat finding."
  };
}

export function scoreRelatedReports(incoming: Indicator[], existing: Indicator[]) {
  const weights: Record<Indicator["type"], number> = { domain: 40, handle: 35, phone: 35, payment: 40, brand: 20 };
  const shared = incoming.filter((a) => existing.some((b) => a.type === b.type && a.normalized_value === b.normalized_value));
  const score = shared.reduce((total, item) => total + weights[item.type], 0);
  return { score: Math.min(score, 100), shared };
}
