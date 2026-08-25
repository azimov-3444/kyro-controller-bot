import { GoogleGenAI } from '@google/genai';
import { GEMINI_API_KEY } from '../config.js';
import { AICategories } from '../utils/constants.js';

let aiClient = null;
if (GEMINI_API_KEY) {
  try {
    aiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  } catch (err) {
    console.error('Failed to initialize GoogleGenAI client:', err.message);
  }
}

export class AIService {
  static async classifyMessage(text) {
    const fallbackResponse = { category: AICategories.NORMAL, confidence: 0.0, reason: 'Default fallback' };

    if (!text || !text.trim()) {
      return fallbackResponse;
    }

    if (!aiClient) {
      return fallbackResponse;
    }

    try {
      const prompt = `You are an AI content moderator for Telegram groups. Analyze the message below and classify it into ONE of these categories:
- NORMAL: Regular conversation, user questions, normal text.
- SPAM: Flooding, random gibberish, scam messages, crypto spam.
- ADVERTISEMENT: Unsolicited links, selling products/services, channel promotion.
- ABUSE: Severe hate speech, slurs, targeted harassment.
- SUSPICIOUS: Phishing links, malware, suspicious contact details.
- OTHER: Content not fitting above categories.

Respond strictly with a valid JSON object matching this structure:
{
  "category": "CATEGORY_NAME",
  "confidence": 0.95,
  "reason": "Brief explanation"
}

Message to classify:
"""${text}"""`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json'
        }
      });

      if (response && response.text) {
        const parsed = JSON.parse(response.text);
        const category = (parsed.category || AICategories.NORMAL).toUpperCase();
        const confidence = parseFloat(parsed.confidence || 0);
        const reason = parsed.reason || '';
        return { category, confidence, reason };
      }
    } catch (err) {
      console.error('Error during AI message classification:', err.message);
    }

    return fallbackResponse;
  }
}
