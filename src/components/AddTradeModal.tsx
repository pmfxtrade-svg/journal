import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Upload, 
  Sparkles, 
  TrendingUp, 
  TrendingDown, 
  Loader2, 
  Check, 
  AlertCircle,
  Copy,
  ClipboardCheck,
  Image as ImageIcon,
  Video,
  FolderOpen
} from 'lucide-react';
import { Trade } from '../types';
import { TradingAccount } from './AccountsSidebar';
import { getLocalImage } from '../lib/imageStorage';
import SafeImage from './SafeImage';

interface AddTradeModalProps {
  onClose: () => void;
  onSave: (
    tradeData: Partial<Trade>, 
    base64Image?: string, 
    base64Image2?: string, 
    fileName?: string, 
    fileName2?: string,
    videoUrl?: string,
    videoBase64?: string
  ) => Promise<void>;
  userAccessToken: string | null;
  accounts?: TradingAccount[];
  tradeToEdit?: Trade;
}

export default function AddTradeModal({ onClose, onSave, accounts, tradeToEdit }: AddTradeModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  
  // Account state
  const [accountId, setAccountId] = useState(() => {
    if (accounts && accounts.length > 0) {
      const active = accounts.filter(a => !a.isArchived);
      return active.length > 0 ? active[0].id : accounts[0].id;
    }
    return 'acc-live';
  });

  // Form state
  const [symbol, setSymbol] = useState('');
  const [direction, setDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>('CLOSED');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(new Date().toLocaleTimeString('en-US', { hour12: false }).substring(0, 5));
  const [notes, setNotes] = useState('');
  
  // Image 1 state
  const [uploadedImageBase64, setUploadedImageBase64] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [isDragOver1, setIsDragOver1] = useState(false);
  const fileInputRef1 = useRef<HTMLInputElement>(null);

  // Image 2 state
  const [uploadedImageBase64_2, setUploadedImageBase64_2] = useState<string | null>(null);
  const [fileName2, setFileName2] = useState('');
  const [isDragOver2, setIsDragOver2] = useState(false);
  const fileInputRef2 = useRef<HTMLInputElement>(null);

  // Video state
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadedVideoBase64, setUploadedVideoBase64] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState('');
  const [isDragOverVideo, setIsDragOverVideo] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const localVideoLinkInputRef = useRef<HTMLInputElement>(null);
  const localImageLinkInputRef1 = useRef<HTMLInputElement>(null);
  const localImageLinkInputRef2 = useRef<HTMLInputElement>(null);

  // Load tradeToEdit properties for editing mode
  useEffect(() => {
    if (tradeToEdit) {
      setSymbol(tradeToEdit.symbol);
      setDirection(tradeToEdit.direction);
      setEntryPrice(String(tradeToEdit.entryPrice));
      setExitPrice(tradeToEdit.exitPrice ? String(tradeToEdit.exitPrice) : '');
      setStopLoss(tradeToEdit.stopLoss ? String(tradeToEdit.stopLoss) : '');
      setTakeProfit(tradeToEdit.takeProfit ? String(tradeToEdit.takeProfit) : '');
      setQuantity(String(tradeToEdit.quantity));
      setStatus(tradeToEdit.status);
      setDate(tradeToEdit.date);
      setTime(tradeToEdit.time || '');
      setNotes(tradeToEdit.notes || '');
      setAccountId(tradeToEdit.accountId || 'acc-live');
      
      // Load local image 1 if present
      if (tradeToEdit.chartUrl) {
        if (tradeToEdit.chartUrl.startsWith('local-img:')) {
          const key = tradeToEdit.chartUrl.replace('local-img:', '');
          getLocalImage(key).then(data => {
            if (data) {
              setUploadedImageBase64(data);
              setFileName('Entry Chart Screenshot');
            }
          });
        } else {
          setUploadedImageBase64(tradeToEdit.chartUrl);
          setFileName('Entry Chart URL');
        }
      }

      // Load local image 2 if present
      if (tradeToEdit.chartUrl2) {
        if (tradeToEdit.chartUrl2.startsWith('local-img:')) {
          const key = tradeToEdit.chartUrl2.replace('local-img:', '');
          getLocalImage(key).then(data => {
            if (data) {
              setUploadedImageBase64_2(data);
              setFileName2('Exit Chart Screenshot');
            }
          });
        } else {
          setUploadedImageBase64_2(tradeToEdit.chartUrl2);
          setFileName2('Exit Chart URL');
        }
      }

      // Load videoUrl
      if (tradeToEdit.videoUrl) {
        setVideoUrl(tradeToEdit.videoUrl);
      }

      // Load local video if present
      if (tradeToEdit.videoBase64) {
        if (tradeToEdit.videoBase64.startsWith('local-video:')) {
          const key = tradeToEdit.videoBase64.replace('local-video:', '');
          // Note: In imageStorage.ts, local-video saves inside the db using key + "-video"
          getLocalImage(key + '-video').then(data => {
            if (data) {
              setUploadedVideoBase64(data);
              setVideoFileName('Execution Recording Video');
            }
          });
        } else {
          setUploadedVideoBase64(tradeToEdit.videoBase64);
          setVideoFileName('Execution Recording Video');
        }
      }
    }
  }, [tradeToEdit]);

  const [copiedPromptType, setCopiedPromptType] = useState<'ChatGPT' | 'Claude' | 'Gemini' | null>(null);
  const [quickPasteInput, setQuickPasteInput] = useState('');

  // Auto-calculate P&L estimate
  const getPnlEstimate = () => {
    const entryNum = parseFloat(entryPrice);
    const exitNum = parseFloat(exitPrice);
    const qtyNum = parseFloat(quantity);
    if (!isNaN(entryNum) && !isNaN(exitNum) && !isNaN(qtyNum)) {
      const diff = exitNum - entryNum;
      // Multiply quantity by 100 for CFD/Gold contract multiplier as requested
      const raw = diff * qtyNum * 100;
      return direction === 'BUY' ? raw : -raw;
    }
    return 0;
  };

  // Helper to process file while maintaining pristine, high-fidelity visual quality
  const processFile = (file: File, imageSlot: 1 | 2) => {
    if (!file.type.startsWith('image/')) {
      setError("Please upload an image file (PNG/JPG).");
      return;
    }
    
    if (imageSlot === 1) {
      setFileName(file.name);
    } else {
      setFileName2(file.name);
    }
    setError(null);

    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const base64Data = readerEvent.target?.result as string;

      // 1. For standard screenshots (under 6MB), preserve 100% pixel-perfect original quality directly.
      // No canvas resizing, no JPEG compression artifacts - completely loss-free.
      if (file.size <= 6 * 1024 * 1024) {
        if (imageSlot === 1) {
          setUploadedImageBase64(base64Data);
        } else {
          setUploadedImageBase64_2(base64Data);
        }
      } else {
        // 2. Only if the file is extremely massive (e.g. multi-megapixel photos > 6MB),
        // we downscale with high-quality cubic interpolation and pristine quality encoding.
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_SIZE = 2560; // Generous 2K standard high-resolution limit
          let width = image.width;
          let height = image.height;

          if (width > height) {
            if (width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width *= MAX_SIZE / height;
              height = MAX_SIZE;
            }
          }
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(image, 0, 0, width, height);
            
            // Encode using the original mime-type or default to high-fidelity JPEG at 96% quality
            const mimeType = file.type || 'image/jpeg';
            const optimizedBase64 = canvas.toDataURL(mimeType, 0.96);
            
            if (imageSlot === 1) {
              setUploadedImageBase64(optimizedBase64);
            } else {
              setUploadedImageBase64_2(optimizedBase64);
            }
          } else {
            // Fallback to original Base64 if context cannot be generated
            if (imageSlot === 1) {
              setUploadedImageBase64(base64Data);
            } else {
              setUploadedImageBase64_2(base64Data);
            }
          }
        };
        image.src = base64Data;
      }
    };
    reader.readAsDataURL(file);
  };

  // Helper to process local video file upload without IndexedDB bloating
  const processVideoFile = (file: File) => {
    if (!file.type.startsWith('video/')) {
      setError("Please upload a valid video file (MP4, WebM, OGG).");
      return;
    }

    // Instead of reading the heavy video into browser base64 memory (which bloats IndexedDB),
    // we set it as a linked local file reference that streams instantly from your hard drive!
    setVideoUrl(`local-file://${file.name}`);
    setUploadedVideoBase64(null); // Clear uploaded base64 to save storage
    setVideoFileName(file.name);
    setError(null);
  };

  // Copy extraction prompt for external AI (fully English!)
  const handleCopyExtractionPrompt = (aiName: 'ChatGPT' | 'Claude' | 'Gemini') => {
    const promptText = `Hello ${aiName}, I have attached screenshots of my trade setup.
Please carefully scan these chart images and extract the trading parameters, setup triggers, and technical observations.

To make it easy for me to log this in my trading journal, please output your response ONLY as a clean, raw, valid JSON object (no markdown wrapping, no explanation text outside the JSON) exactly conforming to this structure:

{
  "symbol": "THE_TRADING_SYMBOL_E.G._EURUSD_OR_BTCUSD",
  "direction": "BUY" or "SELL",
  "entryPrice": entry price as number,
  "exitPrice": exit price as number,
  "stopLoss": stop loss price as number or null,
  "takeProfit": take profit price as number or null,
  "quantity": quantity/lots as number,
  "date": "trade date in YYYY-MM-DD format",
  "notes": "Brief technical analysis, reason for entry, and key takeaways."
}

Please ensure that exitPrice is set to 0 if the position is still OPEN, and is a valid positive number if the position is CLOSED.`;

    const aiUrls = {
      ChatGPT: 'https://chatgpt.com',
      Claude: 'https://claude.ai',
      Gemini: 'https://gemini.google.com',
    };

    try {
      window.open(aiUrls[aiName], '_blank');
    } catch (e) {
      console.error('Failed to open AI tab:', e);
    }

    navigator.clipboard.writeText(promptText).then(() => {
      setCopiedPromptType(aiName);
      setTimeout(() => setCopiedPromptType(null), 2500);
    });
  };

  // Run parser on pasted AI content
  const handleApplyPaste = () => {
    setError(null);
    setSuccessMsg(null);
    if (!quickPasteInput.trim()) {
      setError("Please enter or paste text to apply.");
      return;
    }

    try {
      let jsonStr = quickPasteInput.trim();
      
      // Clean JSON blocks if wrapped in markdown
      if (jsonStr.includes('```')) {
        const matches = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (matches && matches[1]) {
          jsonStr = matches[1].trim();
        }
      }

      let parsed: any = null;
      try {
        parsed = JSON.parse(jsonStr);
      } catch (e) {
        const braceStart = jsonStr.indexOf('{');
        const braceEnd = jsonStr.lastIndexOf('}');
        if (braceStart !== -1 && braceEnd !== -1) {
          jsonStr = jsonStr.substring(braceStart, braceEnd + 1);
          parsed = JSON.parse(jsonStr);
        }
      }

      if (parsed) {
        if (parsed.symbol) setSymbol(parsed.symbol.toUpperCase());
        if (parsed.direction) {
          const dir = parsed.direction.toUpperCase();
          if (dir === 'BUY' || dir === 'LONG') setDirection('BUY');
          if (dir === 'SELL' || dir === 'SHORT') setDirection('SELL');
        }
        if (parsed.entryPrice) setEntryPrice(String(parsed.entryPrice));
        if (parsed.exitPrice) {
          setExitPrice(String(parsed.exitPrice));
          setStatus(parseFloat(parsed.exitPrice) > 0 ? 'CLOSED' : 'OPEN');
        }
        if (parsed.stopLoss) setStopLoss(String(parsed.stopLoss));
        if (parsed.takeProfit) setTakeProfit(String(parsed.takeProfit));
        if (parsed.quantity) setQuantity(String(parsed.quantity));
        if (parsed.date) setDate(parsed.date);
        if (parsed.notes) setNotes(parsed.notes);

        setSuccessMsg("Trade parameters successfully extracted from AI output!");
        setQuickPasteInput('');
        return;
      }

      // Regex fallback
      const extracted: Record<string, string> = {};
      const symbolMatch = quickPasteInput.match(/(?:symbol|pair|asset)[\s":\-]+([a-zA-Z0-9]+)/i);
      const directionMatch = quickPasteInput.match(/(?:direction|type|action)[\s":\-]+(BUY|SELL|LONG|SHORT)/i);
      const entryMatch = quickPasteInput.match(/(?:entryPrice|entry)[\s":$ \-]+([0-9.]+)/i);
      const exitMatch = quickPasteInput.match(/(?:exitPrice|exit)[\s":$ \-]+([0-9.]+)/i);
      const slMatch = quickPasteInput.match(/(?:stopLoss|sl)[\s":$ \-]+([0-9.]+)/i);
      const tpMatch = quickPasteInput.match(/(?:takeProfit|tp)[\s":$ \-]+([0-9.]+)/i);
      const qtyMatch = quickPasteInput.match(/(?:quantity|qty|size|volume)[\s":\-]+([0-9.]+)/i);
      const dateMatch = quickPasteInput.match(/(?:date)[\s":\-]+([0-9]{4}-[0-9]{2}-[0-9]{2})/i);

      if (symbolMatch) setSymbol(symbolMatch[1].toUpperCase());
      if (directionMatch) {
        const d = directionMatch[1].toUpperCase();
        if (d.includes('BUY') || d.includes('LONG')) setDirection('BUY');
        if (d.includes('SELL') || d.includes('SHORT')) setDirection('SELL');
      }
      if (entryMatch) setEntryPrice(entryMatch[1]);
      if (exitMatch) {
        setExitPrice(exitMatch[1]);
        setStatus(parseFloat(exitMatch[1]) > 0 ? 'CLOSED' : 'OPEN');
      }
      if (slMatch) setStopLoss(slMatch[1]);
      if (tpMatch) setTakeProfit(tpMatch[1]);
      if (qtyMatch) setQuantity(qtyMatch[1]);
      if (dateMatch) setDate(dateMatch[1]);

      if (symbolMatch || entryMatch || exitMatch) {
        setSuccessMsg("Successfully parsed some trading parameters from text.");
        setQuickPasteInput('');
      } else {
        throw new Error("Invalid text structure. Please ensure valid JSON is pasted.");
      }
    } catch (err: any) {
      setError("AI Parsing Error: " + err.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const entryNum = parseFloat(entryPrice);
    const exitNum = parseFloat(exitPrice);
    const qtyNum = parseFloat(quantity);

    if (!symbol) {
      setError("Symbol is required (e.g., BTCUSD).");
      return;
    }
    if (isNaN(entryNum) || entryNum <= 0) {
      setError("A valid entry price is required.");
      return;
    }
    if (status === 'CLOSED' && (isNaN(exitNum) || exitNum <= 0)) {
      setError("A valid exit price is required for closed trades.");
      return;
    }
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setError("A valid quantity is required.");
      return;
    }

    setIsLoading(true);
    try {
      const finalPnl = status === 'OPEN' ? 0 : getPnlEstimate();

      const tradeData: Partial<Trade> & { accountId?: string } = {
        symbol: symbol.toUpperCase().trim(),
        direction,
        entryPrice: entryNum,
        exitPrice: status === 'CLOSED' ? exitNum : 0,
        stopLoss: stopLoss ? parseFloat(stopLoss) : undefined,
        takeProfit: takeProfit ? parseFloat(takeProfit) : undefined,
        quantity: qtyNum,
        pnl: finalPnl,
        status,
        date,
        time,
        notes: notes.trim(),
        accountId,
      };

      // Save using onSave props with support for 2 images and video
      await onSave(
        tradeData, 
        uploadedImageBase64 || undefined, 
        uploadedImageBase64_2 || undefined, 
        fileName || undefined, 
        fileName2 || undefined,
        videoUrl || undefined,
        uploadedVideoBase64 || undefined
      );
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to log trade record.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all overflow-y-auto font-sans text-left">
      <div className="bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 shadow-2xl rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in text-slate-800 dark:text-zinc-100">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-850 bg-slate-50 dark:bg-zinc-900/40">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-500 animate-pulse" />
            <h3 className="text-base font-extrabold text-slate-800 dark:text-white">
              {tradeToEdit ? 'Edit Trade Record Setup (ویرایش معامله)' : 'Log & Analyze New Trade'}
            </h3>
          </div>
          <button 
            onClick={onClose} 
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-full cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form area */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 p-4 rounded-xl text-xs font-semibold flex items-start gap-3 border border-rose-100 dark:border-rose-900/30">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 p-4 rounded-xl text-xs font-semibold flex items-start gap-3 border border-emerald-100 dark:border-emerald-900/30">
              <Check className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Dual column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            
            {/* Right Column: Two Image Upload Boxes and AI Assist */}
            <div className="space-y-6">
              <div>
                <h4 className="text-xs font-extrabold text-slate-400 dark:text-zinc-500 uppercase mb-3 pb-1 border-b border-slate-50 dark:border-zinc-800">
                  Chart Screenshots (Up to 2 images)
                </h4>
                
                {/* Two side-by-side or stacked upload slots */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Image Slot 1 */}
                  <div className="space-y-1.5 text-right" dir="rtl">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">تصویر ۱ (نمودار ورود)</span>
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver1(true); }}
                      onDragLeave={() => setIsDragOver1(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver1(false);
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                          processFile(e.dataTransfer.files[0], 1);
                        }
                      }}
                      onClick={() => fileInputRef1.current?.click()}
                      className={`border border-dashed rounded-xl p-4 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[120px] ${
                        isDragOver1 
                          ? 'border-indigo-500 bg-indigo-500/5' 
                          : uploadedImageBase64 
                            ? 'border-emerald-500/40 bg-emerald-500/5'
                            : 'border-slate-200 dark:border-zinc-800 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-zinc-850/20'
                      }`}
                    >
                      <input 
                        type="file" 
                        ref={fileInputRef1} 
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            processFile(e.target.files[0], 1);
                          }
                        }} 
                        accept="image/*" 
                        className="hidden" 
                      />

                      {uploadedImageBase64 ? (
                        <div className="flex flex-col items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <div className="relative w-28 h-18 border border-emerald-500/30 rounded-lg overflow-hidden shadow-sm">
                            <SafeImage src={uploadedImageBase64} alt="Chart 1 preview" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                              <Check className="w-5 h-5 text-emerald-400 bg-emerald-950/40 p-1 rounded-full" />
                            </div>
                          </div>
                          <p className="text-[9px] text-slate-400 font-bold truncate max-w-[120px]">{fileName}</p>
                          <button 
                            type="button" 
                            onClick={(e) => { e.stopPropagation(); setUploadedImageBase64(null); setFileName(''); }}
                            className="text-[9px] font-bold text-red-500 hover:underline cursor-pointer"
                          >
                            حذف تصویر (Remove)
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1 py-1 flex flex-col items-center">
                          <Upload className="w-4 h-4 text-slate-400" />
                          <p className="text-[11px] font-bold text-slate-600 dark:text-zinc-300">آپلود یا رها کردن فایل</p>
                          <p className="text-[9px] text-slate-400">PNG / JPG</p>
                        </div>
                      )}
                    </div>
                    {/* Link Option Input for Image 1 */}
                    <div className="space-y-1 mt-2">
                      <input
                        type="url"
                        placeholder="آدرس اینترنتی تصویر ۱ را اینجا وارد کنید (مثلا: https://...)"
                        value={(uploadedImageBase64 && !uploadedImageBase64.startsWith('data:') && !uploadedImageBase64.startsWith('local-img:') && !uploadedImageBase64.startsWith('local-file:')) ? uploadedImageBase64 : ''}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          if (val) {
                            setUploadedImageBase64(val);
                            setFileName('لینک تصویر وب');
                          } else {
                            setUploadedImageBase64(null);
                            setFileName('');
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full text-[10px] px-2.5 py-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-750 rounded-lg text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-left font-mono"
                        dir="ltr"
                      />
                    </div>
                    {/* Local Link Button for Image 1 */}
                    <div className="mt-1 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); localImageLinkInputRef1.current?.click(); }}
                        className="flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>انتخاب فایل آفلاین سیستم...</span>
                      </button>
                      <input
                        type="file"
                        ref={localImageLinkInputRef1}
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setUploadedImageBase64(`local-file://${file.name}`);
                            setFileName(file.name);
                          }
                        }}
                      />
                    </div>
                  </div>

                  {/* Image Slot 2 */}
                  <div className="space-y-1.5 text-right" dir="rtl">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">تصویر ۲ (نمودار خروج / نتیجه)</span>
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver2(true); }}
                      onDragLeave={() => setIsDragOver2(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver2(false);
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                          processFile(e.dataTransfer.files[0], 2);
                        }
                      }}
                      onClick={() => fileInputRef2.current?.click()}
                      className={`border border-dashed rounded-xl p-4 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[120px] ${
                        isDragOver2 
                          ? 'border-indigo-500 bg-indigo-500/5' 
                          : uploadedImageBase64_2 
                            ? 'border-emerald-500/40 bg-emerald-500/5'
                            : 'border-slate-200 dark:border-zinc-800 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-zinc-850/20'
                      }`}
                    >
                      <input 
                        type="file" 
                        ref={fileInputRef2} 
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            processFile(e.target.files[0], 2);
                          }
                        }} 
                        accept="image/*" 
                        className="hidden" 
                      />

                      {uploadedImageBase64_2 ? (
                        <div className="flex flex-col items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <div className="relative w-28 h-18 border border-emerald-500/30 rounded-lg overflow-hidden shadow-sm">
                            <SafeImage src={uploadedImageBase64_2} alt="Chart 2 preview" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                              <Check className="w-5 h-5 text-emerald-400 bg-emerald-950/40 p-1 rounded-full" />
                            </div>
                          </div>
                          <p className="text-[9px] text-slate-400 font-bold truncate max-w-[120px]">{fileName2}</p>
                          <button 
                            type="button" 
                            onClick={(e) => { e.stopPropagation(); setUploadedImageBase64_2(null); setFileName2(''); }}
                            className="text-[9px] font-bold text-red-500 hover:underline cursor-pointer"
                          >
                            حذف تصویر (Remove)
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1 py-1 flex flex-col items-center">
                          <Upload className="w-4 h-4 text-slate-400" />
                          <p className="text-[11px] font-bold text-slate-600 dark:text-zinc-300">آپلود یا رها کردن فایل</p>
                          <p className="text-[9px] text-slate-400">PNG / JPG</p>
                        </div>
                      )}
                    </div>
                    {/* Link Option Input for Image 2 */}
                    <div className="space-y-1 mt-2">
                      <input
                        type="url"
                        placeholder="آدرس اینترنتی تصویر ۲ را اینجا وارد کنید (مثلا: https://...)"
                        value={(uploadedImageBase64_2 && !uploadedImageBase64_2.startsWith('data:') && !uploadedImageBase64_2.startsWith('local-img:') && !uploadedImageBase64_2.startsWith('local-file:')) ? uploadedImageBase64_2 : ''}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          if (val) {
                            setUploadedImageBase64_2(val);
                            setFileName2('لینک تصویر وب');
                          } else {
                            setUploadedImageBase64_2(null);
                            setFileName2('');
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full text-[10px] px-2.5 py-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-750 rounded-lg text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-left font-mono"
                        dir="ltr"
                      />
                    </div>
                    {/* Local Link Button for Image 2 */}
                    <div className="mt-1 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); localImageLinkInputRef2.current?.click(); }}
                        className="flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>انتخاب فایل آفلاین سیستم...</span>
                      </button>
                      <input
                        type="file"
                        ref={localImageLinkInputRef2}
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setUploadedImageBase64_2(`local-file://${file.name}`);
                            setFileName2(file.name);
                          }
                        }}
                      />
                    </div>
                  </div>

                </div>
              </div>

              {/* Execution Video Block */}
              <div>
                <h4 className="text-xs font-extrabold text-slate-400 dark:text-zinc-500 uppercase mb-3 pb-1 border-b border-slate-50 dark:border-zinc-800">
                  Execution Video (Optional - Web Link or Local File)
                </h4>
                
                <div className="space-y-4">
                  {/* Video URL Link */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                      Option A: Video URL (YouTube, Loom, Vimeo, direct MP4)
                    </label>
                    <input
                      type="url"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="e.g. https://www.loom.com/share/..."
                      className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-750 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Video File Upload */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                      Option B: Or Upload Video File (Max 45MB)
                    </label>
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDragOverVideo(true); }}
                      onDragLeave={() => setIsDragOverVideo(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOverVideo(false);
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                          processVideoFile(e.dataTransfer.files[0]);
                        }
                      }}
                      onClick={() => videoInputRef.current?.click()}
                      className={`border border-dashed rounded-xl p-4 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[100px] ${
                        isDragOverVideo 
                          ? 'border-indigo-500 bg-indigo-500/5' 
                          : uploadedVideoBase64 
                            ? 'border-emerald-500/40 bg-emerald-500/5'
                            : 'border-slate-200 dark:border-zinc-800 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-zinc-850/20'
                      }`}
                    >
                      <input 
                        type="file" 
                        ref={videoInputRef} 
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            processVideoFile(e.target.files[0]);
                          }
                        }} 
                        accept="video/*" 
                        className="hidden" 
                      />

                      {uploadedVideoBase64 ? (
                        <div className="flex flex-col items-center gap-1.5">
                          <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 p-2.5 rounded-xl border border-emerald-100 dark:border-emerald-900/30 flex items-center gap-2 max-w-[250px]">
                            <Video className="w-5 h-5 shrink-0" />
                            <div className="text-left">
                              <p className="text-[10px] font-bold truncate max-w-[150px]">{videoFileName || 'video.mp4'}</p>
                              <p className="text-[8px] text-emerald-500/70 font-semibold">Video Attached Successfully</p>
                            </div>
                          </div>
                          <button 
                            type="button" 
                            onClick={(e) => { e.stopPropagation(); setUploadedVideoBase64(null); setVideoFileName(''); }}
                            className="text-[9px] font-bold text-red-500 hover:underline cursor-pointer"
                          >
                            Remove Video
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1 py-1 flex flex-col items-center">
                          <Video className="w-4 h-4 text-slate-400 animate-bounce" />
                          <p className="text-[11px] font-bold text-slate-600 dark:text-zinc-300">Drop or Click to upload Video</p>
                          <p className="text-[9px] text-slate-400">MP4 / WebM (Max 45MB)</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Option C: Link Local File */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                      Option C: Or Link Local Video File (فایل محلی روی سیستم شما - کم‌حجم‌ترین حالت)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => localVideoLinkInputRef.current?.click()}
                        className="flex items-center gap-1.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-zinc-750 font-bold text-[10px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Link Local Video File...</span>
                      </button>
                      <input
                        type="file"
                        ref={localVideoLinkInputRef}
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setVideoUrl(`local-file://${file.name}`);
                            setUploadedVideoBase64(null); // Clear uploaded base64 to save storage
                            setVideoFileName('');
                          }
                        }}
                      />
                      {videoUrl && videoUrl.startsWith('local-file://') && (
                        <div className="flex-1 flex items-center justify-between bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 border border-indigo-150 dark:border-indigo-900/30 px-3 py-1.5 rounded-xl text-[10px]">
                          <span className="font-semibold truncate max-w-[200px]">
                            Linked: {videoUrl.replace('local-file://', '')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVideoUrl('')}
                            className="text-red-500 hover:text-red-700 font-bold underline text-[9px]"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Quick Prompts Block */}
              <div className="p-4 bg-slate-50 dark:bg-zinc-850/40 rounded-xl border border-slate-100 dark:border-zinc-800/60 space-y-3">
                <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                  <Sparkles className="w-4 h-4 animate-pulse" />
                  <span className="text-xs font-bold">1. Copy Prompt for AI Analysis</span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                  Upload your chart screenshots above. Click a button to copy the extraction template prompt, paste it with your image in any LLM to get formatted parameters.
                </p>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyExtractionPrompt('ChatGPT')}
                    className={`flex-1 flex items-center justify-center gap-1 text-[10px] py-1.5 rounded-lg transition-all font-bold cursor-pointer select-none border ${
                      copiedPromptType === 'ChatGPT'
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-orange-50 dark:bg-orange-950/15 text-orange-600 dark:text-orange-400 border-orange-100 hover:bg-orange-100'
                    }`}
                  >
                    {copiedPromptType === 'ChatGPT' ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>ChatGPT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyExtractionPrompt('Claude')}
                    className={`flex-1 flex items-center justify-center gap-1 text-[10px] py-1.5 rounded-lg transition-all font-bold cursor-pointer select-none border ${
                      copiedPromptType === 'Claude'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-amber-50 dark:bg-amber-950/15 text-amber-700 dark:text-amber-500 border-amber-100 hover:bg-amber-100'
                    }`}
                  >
                    {copiedPromptType === 'Claude' ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Claude</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyExtractionPrompt('Gemini')}
                    className={`flex-1 flex items-center justify-center gap-1 text-[10px] py-1.5 rounded-lg transition-all font-bold cursor-pointer select-none border ${
                      copiedPromptType === 'Gemini'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-blue-50 dark:bg-blue-950/15 text-blue-600 dark:text-blue-400 border-blue-100 hover:bg-blue-100'
                    }`}
                  >
                    {copiedPromptType === 'Gemini' ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Gemini</span>
                  </button>
                </div>
              </div>

              {/* Paste Block */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span>2. Paste AI Output (JSON Auto-fill)</span>
                </span>
                <div className="relative">
                  <textarea
                    rows={2}
                    value={quickPasteInput}
                    onChange={(e) => setQuickPasteInput(e.target.value)}
                    placeholder="Paste the JSON response code here to fill the fields instantly..."
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-750 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPaste}
                    className="absolute bottom-2 right-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow cursor-pointer select-none transition-transform active:scale-95"
                  >
                    Apply & Parse
                  </button>
                </div>
              </div>
            </div>

            {/* Left Column: Traditional Form Entry */}
            <div className="space-y-4">
              <h4 className="text-xs font-extrabold text-slate-400 dark:text-zinc-500 uppercase pb-1 border-b border-slate-50 dark:border-zinc-800">
                Trade Setup Parameters
              </h4>

              {/* Target Account Selector */}
              {accounts && accounts.length > 0 && (
                <div className="bg-slate-50 dark:bg-zinc-950/30 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800/40 flex items-center justify-between gap-4">
                  <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">Target Trading Account:</span>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-3 py-1.5 rounded-lg text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold min-w-[180px]"
                  >
                    {accounts.filter(a => !a.isArchived).map(acc => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Symbol */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 mb-1.5 uppercase tracking-wide">
                    Symbol
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., BTCUSD, EURUSD"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase"
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 mb-1.5 uppercase tracking-wide">
                    Position Status
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStatus('CLOSED')}
                      className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        status === 'CLOSED'
                          ? 'bg-indigo-600 text-white shadow-md'
                          : 'bg-slate-50 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 border border-slate-200 dark:border-zinc-700'
                      }`}
                    >
                      CLOSED
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus('OPEN')}
                      className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        status === 'OPEN'
                          ? 'bg-indigo-600 text-white shadow-md'
                          : 'bg-slate-50 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 border border-slate-200 dark:border-zinc-700'
                      }`}
                    >
                      OPEN
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Direction */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 mb-1.5 uppercase tracking-wide">
                    Direction
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDirection('BUY')}
                      className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        direction === 'BUY'
                          ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/15'
                          : 'bg-slate-50 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 border border-slate-200 dark:border-zinc-700'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>BUY</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirection('SELL')}
                      className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        direction === 'SELL'
                          ? 'bg-rose-500 text-white shadow-md shadow-rose-500/15'
                          : 'bg-slate-50 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 border border-slate-200 dark:border-zinc-700'
                      }`}
                    >
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>SELL</span>
                    </button>
                  </div>
                </div>

                {/* Qty / Size */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 mb-1.5 uppercase tracking-wide flex justify-between items-center">
                    <span>Quantity / Lots</span>
                    <span className="text-[10px] text-indigo-500 font-bold normal-case dark:text-indigo-400">× 100 in P&L (ضرب در ۱۰۰)</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Entry Price */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 mb-1.5 uppercase tracking-wide">
                    Entry Price
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />
                </div>

                {/* Exit Price */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wide">
                      Exit Price
                    </label>
                    <div className="flex gap-1">
                      {entryPrice && (
                        <button
                          type="button"
                          onClick={() => setExitPrice(entryPrice)}
                          disabled={status === 'OPEN'}
                          className="text-[9px] bg-slate-500/15 hover:bg-slate-500/25 text-slate-600 dark:text-zinc-400 px-1.5 py-0.5 rounded transition-colors disabled:opacity-40 cursor-pointer font-bold"
                          title="Set to Entry Price (Break Even)"
                        >
                          BE (ورود)
                        </button>
                      )}
                      {stopLoss && (
                        <button
                          type="button"
                          onClick={() => setExitPrice(stopLoss)}
                          disabled={status === 'OPEN'}
                          className="text-[9px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded transition-colors disabled:opacity-40 cursor-pointer font-bold"
                          title="Set to Stop Loss"
                        >
                          SL (حد ضرر)
                        </button>
                      )}
                      {takeProfit && (
                        <button
                          type="button"
                          onClick={() => setExitPrice(takeProfit)}
                          disabled={status === 'OPEN'}
                          className="text-[9px] bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded transition-colors disabled:opacity-40 cursor-pointer font-bold"
                          title="Set to Take Profit"
                        >
                          TP (حد سود)
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    disabled={status === 'OPEN'}
                    value={status === 'OPEN' ? '' : exitPrice}
                    onChange={(e) => setExitPrice(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Stop Loss */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wide">
                      Stop Loss <span className="text-[9px] text-slate-400 normal-case font-normal">(Optional)</span>
                    </label>
                    {!isNaN(parseFloat(entryPrice)) && parseFloat(entryPrice) > 0 && (
                      <div className="flex gap-1">
                        {[0.5, 1, 2].map((pct) => {
                          const entryNum = parseFloat(entryPrice);
                          const val = direction === 'BUY' 
                            ? entryNum * (1 - pct / 100) 
                            : entryNum * (1 + pct / 100);
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setStopLoss(val.toFixed(4))}
                              className="text-[9px] bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 px-1 py-0.5 rounded transition-colors cursor-pointer font-bold"
                              title={`Set SL to ${pct}% below/above Entry`}
                            >
                              {pct}%
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder="Stop Loss"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />
                </div>

                {/* Take Profit */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wide">
                      Take Profit <span className="text-[9px] text-slate-400 normal-case font-normal">(Optional)</span>
                    </label>
                    {!isNaN(parseFloat(entryPrice)) && parseFloat(entryPrice) > 0 && (
                      <div className="flex gap-1">
                        {[1, 2, 3].map((pct) => {
                          const entryNum = parseFloat(entryPrice);
                          const val = direction === 'BUY' 
                            ? entryNum * (1 + pct / 100) 
                            : entryNum * (1 - pct / 100);
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setTakeProfit(val.toFixed(4))}
                              className="text-[9px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 px-1 py-0.5 rounded transition-colors cursor-pointer font-bold"
                              title={`Set TP to ${pct}% above/below Entry`}
                            >
                              {pct}%
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder="Take Profit"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Date */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-zinc-500 mb-1 uppercase">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] px-2.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                {/* Time */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-zinc-500 mb-1 uppercase">
                    Time
                  </label>
                  <input
                    type="text"
                    placeholder="HH:MM"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] px-2.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-400 dark:text-zinc-500 mb-1.5 uppercase tracking-wide">
                  Technical Setup Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Confluence factors, technical triggers, psychological state or feedback..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                />
              </div>
            </div>

          </div>
        </form>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50 dark:bg-zinc-850/20 flex flex-col sm:flex-row-reverse items-center justify-between gap-4">
          
          <div className="flex gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isLoading}
              className="flex-1 sm:flex-initial bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-500/15 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving to Journal...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{tradeToEdit ? 'Update Trade Record' : 'Save Trade'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="text-center sm:text-left">
            {status === 'CLOSED' ? (
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                P&L Estimate:{' '}
                <span className={`font-black ${getPnlEstimate() >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  ${getPnlEstimate().toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </p>
            ) : (
              <p className="text-xs font-semibold text-slate-400">
                Status: <span className="text-indigo-500 font-extrabold uppercase">OPEN POSITION</span>
              </p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
