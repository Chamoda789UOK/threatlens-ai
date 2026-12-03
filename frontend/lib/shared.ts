export const kindLabels: Record<string, string> = {
  technique: "Technique",
  malware: "Malware",
  tool: "Tool",
  group: "Threat actor",
  campaign: "Campaign",
  mitigation: "Mitigation",
  vulnerability: "Vulnerability",
};

export const kindOptions = Object.entries(kindLabels);

export function safeUrl(url: string | null | undefined) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}