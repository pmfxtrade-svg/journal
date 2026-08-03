import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import { getTradesByUserId, createTrade, deleteTradeById } from './src/db/trades.ts';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

const PORT = 3000;

// Initialize Gemini API Client with optional custom key support
const getGeminiClient = (customKey?: string) => {
  const apiKey = customKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("GEMINI_API_KEY environment variable is not defined!");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

// Help map complex API/network errors to clear, friendly instructions
function getFriendlyAiError(error: any): string {
  const msg = error?.message || String(error);
  if (msg.includes("API_KEY_INVALID") || msg.includes("API key not valid") || msg.includes("key is invalid")) {
    return "کلید غیرمعتبر: کلید جمنای وارد شده معتبر نیست. لطفاً بررسی کنید که کاراکترها را درست کپی کرده باشید و فاصله اضافی نداشته باشد. (Invalid Gemini API Key - Please ensure there are no typos or extra spaces).";
  }
  if (msg.includes("quota") || msg.includes("exhausted") || msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return "اتمام سهمیه رایگان (Quota Exceeded): محدودیت سهمیه استفاده رایگان کلید شما به پایان رسیده است. برای رفع این مشکل، لطفاً به آدرس https://aistudio.google.com رفته و یک کلید رایگان جدید بسازید و در بخش تنظیمات جایگزین کنید تا ربات مجدداً فعال شود.";
  }
  if (msg.includes("blocked") || msg.includes("safety") || msg.includes("SAFETY")) {
    return "Content Blocked: The screenshot or query was flagged by Gemini's safety filters. Please upload a clear chart image without sensitive details.";
  }
  if (msg.includes("ENOTFOUND") || msg.includes("fetch failed") || msg.includes("network") || msg.includes("connect")) {
    return "Network Offline: The Zella AI server cannot reach Google Gemini servers. Please verify the server internet connection and try again.";
  }
  return `Gemini AI Error: ${msg || "An unexpected error occurred while communicating with the AI service. Please try again."}`;
}

async function startServer() {
  const app = express();

  // Increase body parser limit for base64 screenshots
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ limit: '20mb', extended: true }));

  // --- API Routes ---

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', environment: process.env.NODE_ENV });
  });

  // AI Diagnostics route to check connection status
  app.get('/api/ai-status', async (req: express.Request, res: express.Response) => {
    const customKey = req.headers['x-gemini-api-key'] as string | undefined;
    const key = customKey || process.env.GEMINI_API_KEY;
    
    if (!key) {
      return res.json({
        status: "disconnected",
        provider: "none",
        message: "Gemini API key is not configured. AI capabilities are currently offline. Please add a custom key in settings."
      });
    }

    try {
      // Test the API key with a real lightweight, fast request to verify with Google's servers
      const ai = new GoogleGenAI({ apiKey: key });
      const testCall = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: 'Ping',
        config: {
          maxOutputTokens: 2
        }
      });

      if (testCall && testCall.text) {
        return res.json({
          status: "connected",
          provider: customKey ? "custom" : "server",
          message: `Gemini AI connection is active. Verified successfully using a ${customKey ? 'custom' : 'built-in'} API Key.`
        });
      } else {
        return res.json({
          status: "disconnected",
          provider: customKey ? "custom" : "server",
          message: "The Gemini server responded, but returned an empty response."
        });
      }
    } catch (err: any) {
      console.error("AI diagnostics API Key active test failed:", err);
      const friendlyMsg = getFriendlyAiError(err);
      return res.json({
        status: "disconnected",
        provider: customKey ? "custom" : "server",
        message: friendlyMsg
      });
    }
  });

  // Get user trades (requires authentication, loads from PostgreSQL)
  app.get('/api/trades', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.uid;
      const userTrades = await getTradesByUserId(userId);
      res.json(userTrades);
    } catch (error: any) {
      console.error("Failed to get trades from Postgres:", error);
      res.status(500).json({ error: error.message || "Failed to fetch trades" });
    }
  });

  // Create or update a trade (requires authentication, saves to PostgreSQL)
  app.post('/api/trades', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.uid;
      const tradeData = req.body;
      
      // Force user's actual authenticated UID
      tradeData.userId = userId;
      
      const savedTrade = await createTrade(tradeData);
      res.json(savedTrade);
    } catch (error: any) {
      console.error("Failed to create trade in Postgres:", error);
      res.status(500).json({ error: error.message || "Failed to create trade" });
    }
  });

  // Delete a trade (requires authentication, deletes from PostgreSQL)
  app.delete('/api/trades/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.uid;
      const tradeId = req.params.id;
      
      await deleteTradeById(tradeId, userId);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to delete trade in Postgres:", error);
      res.status(500).json({ error: error.message || "Failed to delete trade" });
    }
  });

  // AI Chart Analysis route
  app.post('/api/analyze-image', async (req: express.Request, res: express.Response) => {
    try {
      const { image } = req.body;
      if (!image) {
        return res.status(400).json({ error: "Missing image data" });
      }

      const customKey = req.headers['x-gemini-api-key'] as string | undefined;
      const ai = getGeminiClient(customKey);
      if (!ai) {
        return res.status(500).json({ 
          error: "Gemini API key is not configured. Please set GEMINI_API_KEY in environment or input one in Settings." 
        });
      }

      // Extract raw base64 and mime type
      const mimeMatch = image.match(/^data:([^;]+);base64,/);
      if (!mimeMatch) {
        return res.status(400).json({ error: "Invalid base64 data format" });
      }
      const mimeType = mimeMatch[1];
      const base64Data = image.replace(/^data:[^;]+;base64,/, "");

      // Call Gemini Flash to analyze the trading chart and extract data
      const prompt = `Analyze this trading chart/screenshot. Extract technical details of the trade quickly.
Identify:
1. The Trading Pair / Symbol (e.g. BTCUSD, EURUSD, AAPL, etc.).
2. The Direction (BUY/Long or SELL/Short).
3. The Entry Price (where the trade was opened).
4. The Exit Price (where the trade was closed, or current price).
5. Stop Loss (if visible or suggested).
6. Take Profit (if visible or suggested).
7. Net P&L (if visible/calculable, otherwise return an estimation or 0. If there are dollar values of profit/loss on the screen, extract that!).
8. A highly concise analytical explanation of why this trade was taken (max 2 short sentences, under 40 words).`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType
            }
          },
          prompt
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              symbol: { type: Type.STRING, description: "Extracted ticker/symbol (e.g. AAPL, BTCUSD, EURUSD)" },
              direction: { type: Type.STRING, enum: ["BUY", "SELL"], description: "BUY/Long or SELL/Short" },
              entryPrice: { type: Type.NUMBER, description: "The entry price value" },
              exitPrice: { type: Type.NUMBER, description: "The exit price value" },
              stopLoss: { type: Type.NUMBER, description: "Suggested or active Stop Loss price" },
              takeProfit: { type: Type.NUMBER, description: "Suggested or active Take Profit price" },
              pnl: { type: Type.NUMBER, description: "Extracted or estimated Profit/Loss value (can be negative)" },
              notes: { type: Type.STRING, description: "Short and concise 1-2 sentence observation" }
            },
            required: ["symbol", "direction", "entryPrice", "exitPrice"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        return res.status(500).json({ error: "Empty response from Gemini AI" });
      }

      const extractedData = JSON.parse(responseText);
      return res.json(extractedData);
    } catch (error: any) {
      console.error("AI Analysis Error:", error);
      return res.status(500).json({ error: getFriendlyAiError(error) });
    }
  });

  // AI Chat Assistant route
  app.post('/api/chat', async (req: express.Request, res: express.Response) => {
    try {
      const { message, history } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Missing message query" });
      }

      const customKey = req.headers['x-gemini-api-key'] as string | undefined;
      const ai = getGeminiClient(customKey);
      if (!ai) {
        return res.status(500).json({ 
          error: "Gemini API key is not configured. Please set GEMINI_API_KEY in environment or input one in Settings." 
        });
      }

      // Convert history to format expected by @google/genai
      const chatContents = [];
      if (history && Array.isArray(history)) {
        for (const msg of history) {
          chatContents.push({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }]
          });
        }
      }
      chatContents.push({ role: 'user', parts: [{ text: message }] });

      const systemInstruction = `You are Zella AI, a premium and professional Trading Companion and Journal Analyst inside ZellaJournal (similar to TradeZilla).
Your purpose is to help the trader analyze their trade journal performance, understand trading metrics (Profit Factor, Win Rate, Expectancy, Drawdown), review chart patterns, and offer tactical feedback on risk management.
Provide sophisticated, analytical, and objective answers. Avoid fluff and generic trading advice. Use clear terminology.
You can format your response in professional Markdown.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: chatContents,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7,
        }
      });

      const reply = response.text || "I was unable to generate a response. Please try again.";
      return res.json({ text: reply });
    } catch (error: any) {
      console.error("AI Chat Error:", error);
      return res.status(500).json({ error: getFriendlyAiError(error) });
    }
  });

  // --- Serve Client SPA & Asset Bundles ---

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZellaJournal backend running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
