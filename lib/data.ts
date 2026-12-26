export type ThreatReport = { id: string; title: string; category: string; source: string; time: string; status: "Correlated" | "Review" | "New"; simulated?: boolean };
export const reports: ThreatReport[] = [
  { id: "SG-1048", title: "Remote job offer requests an application fee", category: "Recruitment scam", source: "Web submission", time: "8 min ago", status: "Correlated", simulated: true },
  { id: "SG-1047", title: "Telegram recruiter impersonating GlobalHire", category: "Impersonation", source: "Community report", time: "24 min ago", status: "Correlated", simulated: true },
  { id: "SG-1046", title: "Payment request sent after interview", category: "Advance-fee fraud", source: "Web submission", time: "1 hr ago", status: "Review", simulated: true },
  { id: "SG-1045", title: "Unusual account recovery message", category: "Phishing", source: "Community report", time: "3 hrs ago", status: "New", simulated: true },
];
export const campaigns = [
  { id: "CMP-021", name: "GlobalHire recruitment scam", category: "Recruitment scam", reports: 12, confidence: "Strong evidence", updated: "8 min ago", indicators: ["@globalhire_jobs", "globalhire-careers.example", "Application fee request"], color: "blue" },
  { id: "CMP-020", name: "Account recovery impersonation", category: "Phishing", reports: 7, confidence: "Possible connection", updated: "42 min ago", indicators: ["Repeated recovery wording", "Lookalike sign-in page"], color: "violet" },
  { id: "CMP-019", name: "Fake investment support accounts", category: "Investment fraud", reports: 5, confidence: "Under review", updated: "2 hrs ago", indicators: ["Shared social handle", "Wallet payment request"], color: "amber" },
];