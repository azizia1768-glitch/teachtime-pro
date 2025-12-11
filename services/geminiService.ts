import { GoogleGenAI } from "@google/genai";

const getGeminiClient = () => {
  // Note: In a real app, use a backend proxy. For this demo, we rely on env var being present in build.
  // If strictly client-side without env, this feature will fail gracefully.
  const apiKey = process.env.API_KEY || ''; 
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

export const generatePerformanceReport = async (
  stats: { 
    totalClasses: number; 
    avgRating: number; 
    avgAttendance: number; 
    flagsRaised: number; 
    newcomerStats: number 
  },
  context: string
): Promise<string> => {
  const client = getGeminiClient();
  if (!client) return "AI Reporting unavailable: API Key missing.";

  try {
    const response = await client.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `
        Act as an educational data analyst. Analyze the following data context: ${context}.
        Stats:
        - Total Classes Delivered: ${stats.totalClasses}
        - Average Rating: ${stats.avgRating.toFixed(1)}/10
        - Average Attendance: ${stats.avgAttendance.toFixed(1)}%
        - Emergency Flags: ${stats.flagsRaised}
        - Total Newcomers: ${stats.newcomerStats}

        Provide a concise, professional summary paragraph identifying strengths, weaknesses, and 2 actionable recommendations.
      `
    });
    return response.text || "No analysis generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Failed to generate report due to API error.";
  }
};