import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, Loader2, Bot, User, Trash2, ArrowRight } from 'lucide-react';
import { ChatMessage, Trade } from '../types';

interface AiChatProps {
  trades: Trade[];
}

export default function AiChat({ trades }: AiChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'assistant',
      text: "Hello! I am Zella AI, your professional trading co-pilot. I can help you analyze your trading history, review your risk profile, explain technical setups, or offer advice to improve your profit factor. How can I assist you today?",
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    status: 'loading' | 'connected' | 'disconnected';
    message: string;
    provider: 'custom' | 'server' | 'none';
  }>({ status: 'loading', message: 'Checking connection...', provider: 'none' });
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Check connection status periodically
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const customGeminiKey = localStorage.getItem('settings_gemini_api_key');
        const headers: Record<string, string> = {};
        if (customGeminiKey) {
          headers['x-gemini-api-key'] = customGeminiKey;
        }
        
        const res = await fetch('/api/ai-status', { headers });
        if (res.ok) {
          const data = await res.json();
          setAiStatus({
            status: data.status,
            message: data.message,
            provider: data.provider
          });
        } else {
          setAiStatus({
            status: 'disconnected',
            message: 'Failed to contact AI status endpoint.',
            provider: 'none'
          });
        }
      } catch (err) {
        setAiStatus({
          status: 'disconnected',
          message: 'Network offline or server unreachable.',
          provider: 'none'
        });
      }
    };

    checkStatus();
    
    const interval = setInterval(checkStatus, 15000);
    return () => clearInterval(interval);
  }, []);

  // Suggestions chips
  const suggestions = [
    "What is my current Profit Factor?",
    "Review my win rate and offer risk advice.",
    "Explain how to minimize my maximum drawdown.",
    "Draft a post-trading journal review of my logs."
  ];

  // Helper to compile general trading summary for the system
  const getTradingHistorySummary = () => {
    const closed = trades.filter(t => t.status === 'CLOSED');
    const netPnl = closed.reduce((acc, t) => acc + t.pnl, 0);
    const winRate = closed.length > 0 ? (closed.filter(t => t.pnl > 0).length / closed.length) * 100 : 0;
    
    // Tickers traded
    const tickers = Array.from(new Set(closed.map(t => t.symbol))).join(', ');

    return `TRADING JOURNAL SUMMARY INFORMATION:
- Total Closed Trades: ${closed.length}
- Accumulated Net P&L: $${netPnl.toFixed(2)}
- Winning trades count: ${closed.filter(t => t.pnl > 0).length}
- Losing trades count: ${closed.filter(t => t.pnl < 0).length}
- Win Percentage: ${winRate.toFixed(1)}%
- Traded Symbols list: ${tickers || 'None yet'}
    `;
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Append some current trading context to the user's message so the AI can give accurate answers!
      const tradingSummary = getTradingHistorySummary();
      const augmentedMessage = `Context of my journal:\n${tradingSummary}\n\nMy Question:\n${textToSend}`;

      const customGeminiKey = localStorage.getItem('settings_gemini_api_key');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (customGeminiKey) {
        headers['x-gemini-api-key'] = customGeminiKey;
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: augmentedMessage,
          // Only send actual messages without context augmentation in the visible history
          history: messages.slice(-10), // keep last 10 messages for context
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to connect to Zella AI server");
      }

      const data = await response.json();
      
      const assistantMsg: ChatMessage = {
        sender: 'assistant',
        text: data.text,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error(err);
      setMessages(prev => [
        ...prev,
        {
          sender: 'assistant',
          text: `Error: ${err.message || "Failed to communicate with AI server. Please check your network connection."}`,
          timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    if (window.confirm("Are you sure you want to clear your conversation logs?")) {
      setMessages([
        {
          sender: 'assistant',
          text: "Logs cleared. Ask me any question about your trading performance, risk ratio, or journal stats!",
          timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        }
      ]);
    }
  };

  return (
    <div id="ai-chat-assistant" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800/80 rounded-2xl flex flex-col h-[650px] shadow-sm overflow-hidden transition-colors">
      {/* Bot Header */}
      <div className="px-6 py-4 border-b border-slate-50 dark:border-zinc-800/50 bg-slate-50 dark:bg-zinc-850/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-500/10 p-2 rounded-xl text-indigo-500 dark:text-indigo-400">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Ask Zella AI</h3>
            <div className="flex items-center gap-1.5 mt-0.5">
              {aiStatus.status === 'connected' ? (
                <span className="text-[10px] text-emerald-500 font-extrabold flex items-center gap-1.5" title={aiStatus.message}>
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  Active ({aiStatus.provider === 'custom' ? 'Custom Key' : 'Built-in Key'})
                </span>
              ) : aiStatus.status === 'disconnected' ? (
                <span className="text-[10px] text-rose-500 font-extrabold flex items-center gap-1.5" title={aiStatus.message}>
                  <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
                  Offline (Check Settings)
                </span>
              ) : (
                <span className="text-[10px] text-slate-450 font-extrabold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-pulse" />
                  Checking connection...
                </span>
              )}
            </div>
          </div>
        </div>
        
        {messages.length > 1 && (
          <button
            onClick={handleClearHistory}
            className="text-xs text-slate-400 hover:text-rose-500 flex items-center gap-1 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
            title="Clear Chat Logs"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((msg, index) => {
          const isBot = msg.sender === 'assistant';
          return (
            <div 
              key={index} 
              className={`flex items-start gap-3.5 max-w-[85%] ${isBot ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}
            >
              <div className={`p-2 rounded-xl shrink-0 ${
                isBot 
                  ? 'bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500' 
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
              }`}>
                {isBot ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>
              
              <div className={`space-y-1 ${!isBot && 'text-right'}`}>
                <div className={`text-xs p-3.5 rounded-2xl font-medium leading-relaxed ${
                  isBot 
                    ? 'bg-slate-50 dark:bg-zinc-850/60 text-slate-700 dark:text-zinc-100 border border-slate-200/50 dark:border-zinc-800/40' 
                    : 'bg-indigo-600 text-white rounded-tr-none'
                }`}>
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>
                <p className="text-[9px] font-semibold text-slate-400 dark:text-zinc-500 px-1">{msg.timestamp}</p>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-3.5 max-w-[80%] mr-auto">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-slate-50 dark:bg-zinc-850/60 text-slate-400 border border-slate-200/50 dark:border-zinc-800/40 px-3.5 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Zella is evaluating your journal logs...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Chips */}
      {messages.length === 1 && (
        <div className="px-6 py-2 flex flex-wrap gap-1.5 bg-slate-50/50 dark:bg-zinc-900/30">
          {suggestions.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(suggestion)}
              className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700/60 hover:border-indigo-400 hover:bg-indigo-50/20 px-3 py-1.5 rounded-full transition-all flex items-center gap-1 cursor-pointer"
            >
              <span>{suggestion}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          ))}
        </div>
      )}

      {/* Input controls */}
      <div className="p-4 border-t border-slate-50 dark:border-zinc-800/80 bg-white dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Type your question about trades, win rates, or metrics..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSendMessage(input);
              }
            }}
            className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
          />
          <button
            id="send-ai-chat"
            onClick={() => handleSendMessage(input)}
            disabled={!input.trim() || isLoading}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white p-3 rounded-xl shadow-md shadow-indigo-500/10 hover:shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer"
            title="Send Message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
