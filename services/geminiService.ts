import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL, SYSTEM_INSTRUCTION } from "../constants";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Sends a base64 encoded image to Gemini for analysis.
 * @param base64Image The raw base64 string (without data:image/jpeg;base64 prefix)
 * @param userPrompt Optional specific question from the user
 * @param mimeType The mime type of the image
 */
export const analyzeScene = async (base64Image: string, userPrompt?: string, mimeType: string = 'image/jpeg'): Promise<string> => {
  try {
    const textPrompt = userPrompt 
      ? `USER QUESTION: "${userPrompt}"\nAnalyze the image to answer this question and check for hazards.` 
      : "Analyze this scene according to safety instructions.";

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image,
            },
          },
          {
            text: textPrompt,
          },
        ],
      },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.4,
        maxOutputTokens: 500,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    return response.text || "SCENE: I could not analyze the scene.\nHAZARDS: Clear";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw new Error("Failed to analyze the scene. Please try again.");
  }
};