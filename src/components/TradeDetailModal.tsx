import React, { useState } from 'react';
import { 
  X, ArrowUpRight, ArrowDownRight, Calendar, Clock, 
  DollarSign, Activity, Award, ShieldAlert, CheckSquare, 
  TrendingUp, Copy, Terminal, ExternalLink, Lightbulb, Edit
} from 'lucide-react';
import { Trade } from '../types';
import { TradingAccount } from './AccountsSidebar';
import ZoomableImage from './ZoomableImage';
import TradeVideoPlayer from './TradeVideoPlayer';

interface TradeDetailModalProps {
  trade: Trade;
  accounts: TradingAccount[];
  onClose: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
}

export default function TradeDetailModal({ trade, accounts, onClose, onDelete, onEdit }: TradeDetailModalProps) {
  const [copiedState, setCopiedState] = useState<'ChatGPT' | 'Claude' | 'Gemini' | null>(null);

  // Find out what media tabs we have
  const mediaTabs: { id: string; label: string; icon: string }[] = [];
  if (trade.videoUrl || trade.videoBase64) {
    mediaTabs.push({ id: 'video', label: 'Execution Recording Video', icon: '🎥' });
  }
  if (trade.chartUrl) {
    mediaTabs.push({ id: 'entry', label: 'Entry Chart', icon: '📈' });
  }
  if (trade.chartUrl2) {
    mediaTabs.push({ id: 'exit', label: 'Exit Chart', icon: '📉' });
  }

  const [activeMediaTab, setActiveMediaTab] = useState(mediaTabs.length > 0 ? mediaTabs[0].id : '');

  const isBuy = trade.direction === 'BUY';
  const isProfit = trade.pnl >= 0;

  // Resolve associated account name
  const account = accounts.find(a => a.id === trade.accountId);
  const accountName = account ? account.name : 'Primary Account';

  // Calculate Risk-Reward Ratio (R:R)
  const calculateRR = () => {
    if (!trade.stopLoss) return 'N/A';
    const risk = Math.abs(trade.entryPrice - trade.stopLoss);
    if (risk === 0) return 'N/A';
    
    const target = trade.takeProfit ? Math.abs(trade.takeProfit - trade.entryPrice) : Math.abs(trade.exitPrice - trade.entryPrice);
    const rr = target / risk;
    return `1 : ${rr.toFixed(2)}`;
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val);
  };

  // AI Prompt Copy
  const handleCopyPrompt = (aiName: 'ChatGPT' | 'Claude' | 'Gemini') => {
    const pnlStatus = trade.pnl >= 0 ? `Profitable (+$${trade.pnl})` : `Loss (-$${trade.pnl})`;
    
    const promptText = `Hello ${aiName}, I am a professional trader. I would like you to analyze and review this trade setup from my journal.
I have uploaded the technical chart screenshot(s) for this trade. Please analyze my execution and the chart details:

Trade Parameters:
- Symbol: ${trade.symbol}
- Direction: ${trade.direction} (${isBuy ? 'BUY / LONG' : 'SELL / SHORT'})
- Entry Price: $${trade.entryPrice}
- Exit Price: $${trade.exitPrice}
- Stop Loss: ${trade.stopLoss ? `$${trade.stopLoss}` : 'Not Set'}
- Take Profit: ${trade.takeProfit ? `$${trade.takeProfit}` : 'Not Set'}
- Size / Qty: ${trade.quantity}
- Net P&L: $${trade.pnl} (${pnlStatus})
- Date & Time: ${trade.date} ${trade.time || ''}
- My Trade Notes: ${trade.notes || 'No notes logged.'}

Please review my entry/exit timing, risk-to-reward ratio, and recommend actionable adjustments to reduce mistakes and optimize my edge. Keep your response structured, practical, and highly analytical.`;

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
      setCopiedState(aiName);
      setTimeout(() => setCopiedState(null), 2500);
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-100/85 dark:bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-2 md:p-4 overflow-hidden animate-fade-in font-sans text-left text-slate-800 dark:text-slate-100">
      
      {/* Centered Modal Content Card */}
      <div className="w-full max-w-7xl lg:max-w-[96vw] max-h-[95vh] bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl relative animate-scale-in">
        
        {/* Top Header bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-900/50 shrink-0">
          <div className="flex items-center gap-3">
            <span className={`p-1.5 rounded-xl ${
              isBuy 
                ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-500/20' 
                : 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-500/20'
            }`}>
              {isBuy ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
            </span>
            <div>
              <h1 className="text-base font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                <span className="uppercase">{trade.symbol}</span>
                <span className="text-xs font-bold text-slate-600 bg-slate-100 dark:text-zinc-400 dark:bg-zinc-800 px-2.5 py-0.5 rounded-full">
                  {trade.direction} Setup
                </span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-3 mt-0.5">
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" /> {trade.date}</span>
                {trade.time && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" /> {trade.time}</span>}
                <span className="text-indigo-600 dark:text-indigo-450 font-bold">{accountName}</span>
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {onEdit && (
              <button
                onClick={() => {
                  onEdit();
                  // We don't close here if we want to toggle the edit modal, but closing detail modal makes sense so that user sees the edit modal. Let's do that or handle it in parent!
                  onClose();
                }}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/50 dark:text-indigo-400 dark:hover:text-indigo-300 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 dark:border-indigo-500/10 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit Trade (ویرایش)</span>
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => {
                  if (window.confirm('Are you sure you want to delete this trade record?')) {
                    onDelete();
                    onClose();
                  }
                }}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/50 dark:text-rose-400 dark:hover:text-rose-300 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 dark:border-rose-500/10 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer"
              >
                Delete Trade
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center justify-center border border-slate-200 dark:border-zinc-800"
              title="Close Detail View"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Content Pane (Grid Split, Non-Scrollable on Desktop to avoid scrollbar) */}
        <div className="flex-1 overflow-y-auto lg:overflow-hidden p-4 md:p-6 lg:p-5 flex flex-col lg:grid lg:grid-cols-12 lg:gap-6 min-h-0 bg-slate-50/20 dark:bg-zinc-950/20">
          
          {/* LEFT COLUMN: Technical Execution Charts (Grows to fill max-height cleanly) */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col h-[550px] lg:h-full min-h-0 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0">
              <h2 className="text-sm font-bold text-slate-800 dark:text-white tracking-wide uppercase flex items-center gap-1.5">
                <Activity className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
                <span>Trade Execution Media & Charts</span>
              </h2>
              
              {/* Dynamic tab bar to switch between media attachments without scrolling! */}
              {mediaTabs.length > 1 ? (
                <div className="flex bg-slate-100 dark:bg-zinc-800/80 p-0.5 rounded-lg border border-slate-200/45 dark:border-zinc-700/40 self-start sm:self-auto">
                  {mediaTabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveMediaTab(tab.id)}
                      className={`px-3 py-1 text-[10px] font-extrabold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                        activeMediaTab === tab.id
                          ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-sm border border-slate-200/10'
                          : 'text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span>{tab.icon}</span>
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              ) : mediaTabs.length === 1 ? (
                <span className="text-[10px] text-slate-500 bg-slate-100 dark:text-zinc-400 dark:bg-zinc-900 px-2.5 py-1 rounded-lg border border-slate-200/50 dark:border-zinc-800/60 font-semibold">
                  {mediaTabs[0].label}
                </span>
              ) : (
                <span className="text-[10px] text-slate-500 bg-slate-100 dark:text-zinc-400 dark:bg-zinc-900 px-2.5 py-1 rounded-lg border border-slate-200/50 dark:border-zinc-800/60 font-semibold">
                  No attachments
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 relative h-full">
              {mediaTabs.length > 0 ? (
                <div className="h-full w-full">
                  {activeMediaTab === 'video' && (
                    <div className="relative h-full w-full flex flex-col bg-slate-50 dark:bg-zinc-900/30 rounded-2xl p-2 border border-slate-100 dark:border-zinc-800/50 min-h-0">
                      <div className="flex-1 min-h-0 h-full w-full rounded-xl overflow-hidden bg-black flex items-center justify-center">
                        <TradeVideoPlayer 
                          videoUrl={trade.videoUrl} 
                          videoBase64={trade.videoBase64} 
                        />
                      </div>
                    </div>
                  )}

                  {activeMediaTab === 'entry' && trade.chartUrl && (
                    <div className="relative h-full w-full flex flex-col bg-slate-50 dark:bg-zinc-900/30 rounded-2xl p-2 border border-slate-100 dark:border-zinc-800/50 min-h-0">
                      <div className="absolute top-4 left-4 z-10 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl text-[10px] font-black tracking-wider text-emerald-400 border border-emerald-500/20 uppercase">
                        1. Entry Screenshot
                      </div>
                      <div className="flex-1 min-h-0 h-full w-full">
                        <ZoomableImage src={trade.chartUrl} alt="Entry Technical Chart Detail" localBackupId={trade.id} />
                      </div>
                    </div>
                  )}

                  {activeMediaTab === 'exit' && trade.chartUrl2 && (
                    <div className="relative h-full w-full flex flex-col bg-slate-50 dark:bg-zinc-900/30 rounded-2xl p-2 border border-slate-100 dark:border-zinc-800/50 min-h-0">
                      <div className="absolute top-4 left-4 z-10 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl text-[10px] font-black tracking-wider text-indigo-400 border border-indigo-500/20 uppercase">
                        2. Exit / Result Screenshot
                      </div>
                      <div className="flex-1 min-h-0 h-full w-full">
                        <ZoomableImage src={trade.chartUrl2} alt="Exit/Result Technical Chart Detail" localBackupId={`${trade.id}-2`} />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 flex flex-col items-center justify-center text-center p-6 bg-slate-50 dark:bg-zinc-900/20">
                  <ShieldAlert className="w-10 h-10 text-slate-400 dark:text-zinc-600 mb-2 stroke-1" />
                  <p className="text-xs font-bold text-slate-500 dark:text-zinc-400">No media attachments registered for this trade setup</p>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">Screenshots and video recordings can be added during trade registry.</p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Parameters, Notes & AI Connection (Scrolls independently if needed on short viewports) */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col min-h-0 h-full space-y-4 lg:overflow-y-auto lg:pr-1 mt-6 lg:mt-0">
            
            {/* Net PNL Hero Metric */}
            <div className={`p-4 rounded-2xl border shrink-0 ${
              isProfit 
                ? 'bg-emerald-50/50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400' 
                : 'bg-rose-50/50 dark:bg-rose-950/10 border-rose-100 dark:border-rose-500/20 text-rose-700 dark:text-rose-400'
            } flex items-center justify-between`}>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider block opacity-70">
                  Calculated Net Profit / Loss
                </span>
                <span className="text-3xl font-black tracking-tight mt-0.5 block">
                  {formatCurrency(trade.pnl)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-extrabold uppercase tracking-wider block opacity-70">
                  Status
                </span>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold mt-1 ${
                  isProfit 
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300' 
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-500/25 dark:text-rose-300'
                }`}>
                  <Award className="w-4 h-4" />
                  <span>{isProfit ? 'PROFIT' : 'LOSS CUT'}</span>
                </span>
              </div>
            </div>

            {/* Key Parameters Grid */}
            <div className="bg-slate-50/60 dark:bg-zinc-900/40 border border-slate-100 dark:border-zinc-800/80 rounded-2xl p-4 space-y-3 shrink-0">
              <h3 className="text-xs font-extrabold tracking-wider uppercase text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                <span>Trade Metrics Breakdown</span>
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 bg-white dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/40 rounded-xl">
                  <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-extrabold uppercase block tracking-wider">Entry Price</span>
                  <span className="text-base font-black text-slate-900 dark:text-white mt-0.5 block">
                    {formatCurrency(trade.entryPrice)}
                  </span>
                </div>

                <div className="p-2.5 bg-white dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/40 rounded-xl">
                  <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-extrabold uppercase block tracking-wider">Exit Price</span>
                  <span className="text-base font-black text-slate-900 dark:text-white mt-0.5 block">
                    {formatCurrency(trade.exitPrice)}
                  </span>
                </div>

                <div className="p-2.5 bg-white dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/40 rounded-xl">
                  <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-extrabold uppercase block tracking-wider">Position Size</span>
                  <span className="text-base font-black text-slate-900 dark:text-white mt-0.5 block">
                    {trade.quantity.toLocaleString()}
                  </span>
                </div>

                <div className="p-2.5 bg-white dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/40 rounded-xl">
                  <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-extrabold uppercase block tracking-wider">Risk-Reward (R:R)</span>
                  <span className="text-base font-black text-slate-900 dark:text-white mt-0.5 block">
                    {calculateRR()}
                  </span>
                </div>

                <div className="p-2.5 bg-white dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/40 rounded-xl">
                  <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-extrabold uppercase block tracking-wider">Stop Loss</span>
                  <span className="text-base font-black mt-0.5 block text-rose-600 dark:text-rose-400">
                    {trade.stopLoss ? formatCurrency(trade.stopLoss) : 'Not Logged'}
                  </span>
                </div>

                <div className="p-2.5 bg-white dark:bg-zinc-900/50 border border-slate-100 dark:border-zinc-800/40 rounded-xl">
                  <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-extrabold uppercase block tracking-wider">Take Profit</span>
                  <span className="text-base font-black mt-0.5 block text-emerald-600 dark:text-emerald-400">
                    {trade.takeProfit ? formatCurrency(trade.takeProfit) : 'Not Logged'}
                  </span>
                </div>
              </div>
            </div>

            {/* Notes Section */}
            <div className="bg-slate-50/60 dark:bg-zinc-900/40 border border-slate-100 dark:border-zinc-800/80 rounded-2xl p-4 space-y-2 shrink-0">
              <h3 className="text-xs font-extrabold tracking-wider uppercase text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                <span>Execution Thoughts</span>
              </h3>
              {trade.notes ? (
                <p className="text-xs text-slate-700 dark:text-zinc-350 leading-relaxed font-medium bg-white dark:bg-zinc-900/60 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/50 whitespace-pre-wrap italic">
                  &ldquo;{trade.notes}&rdquo;
                </p>
              ) : (
                <div className="text-xs text-slate-400 dark:text-zinc-500 italic p-3 bg-white/60 dark:bg-zinc-900/30 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 text-center">
                  No technical thoughts logged.
                </div>
              )}
            </div>

            {/* AI Connect Segment */}
            <div className="bg-slate-50/70 dark:bg-zinc-900/40 border border-slate-200/60 dark:border-zinc-800/80 rounded-2xl p-4 space-y-3 shrink-0">
              <div className="space-y-0.5">
                <h3 className="text-xs font-extrabold tracking-wider uppercase text-indigo-600 dark:text-indigo-300 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                  <span>AI Technical Connect</span>
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-normal">
                  Copy expert-engineered prompt template and paste with chart images.
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  onClick={() => handleCopyPrompt('ChatGPT')}
                  className={`w-full text-xs font-bold py-2 px-3 rounded-xl flex items-center justify-between transition-all cursor-pointer active:scale-[0.98] ${
                    copiedState === 'ChatGPT'
                      ? 'bg-orange-600 text-white shadow-lg'
                      : 'bg-orange-50 text-orange-700 border border-orange-200/60 hover:bg-orange-100 dark:bg-orange-950/10 dark:text-orange-400 dark:border-orange-500/20'
                  }`}
                >
                  <span className="truncate">{copiedState === 'ChatGPT' ? '✓ Prompt Copied' : 'Connect ChatGPT'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleCopyPrompt('Claude')}
                  className={`w-full text-xs font-bold py-2 px-3 rounded-xl flex items-center justify-between transition-all cursor-pointer active:scale-[0.98] ${
                    copiedState === 'Claude'
                      ? 'bg-amber-600 text-white shadow-lg'
                      : 'bg-amber-50 text-amber-700 border border-amber-200/60 hover:bg-amber-100 dark:bg-amber-950/10 dark:text-amber-400 dark:border-amber-500/20'
                  }`}
                >
                  <span className="truncate">{copiedState === 'Claude' ? '✓ Prompt Copied' : 'Connect Claude'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleCopyPrompt('Gemini')}
                  className={`w-full text-xs font-bold py-2 px-3 rounded-xl flex items-center justify-between transition-all cursor-pointer active:scale-[0.98] ${
                    copiedState === 'Gemini'
                      ? 'bg-blue-600 text-white shadow-lg'
                      : 'bg-blue-50 text-blue-700 border border-blue-200/60 hover:bg-blue-100 dark:bg-indigo-500/10 dark:text-blue-400 dark:border-blue-500/20'
                  }`}
                >
                  <span className="truncate">{copiedState === 'Gemini' ? '✓ Prompt Copied' : 'Connect Gemini'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

        </div>

      {/* Static Modal Footer */}
      <div className="flex items-center justify-end px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 shrink-0">
        <button
          onClick={onClose}
          className="bg-slate-200 hover:bg-slate-300 text-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-white font-bold text-xs py-2 px-6 rounded-xl transition-colors cursor-pointer"
        >
          Close Detail View
        </button>
      </div>

      </div> {/* End Centered Modal Content Card */}
    </div>
  );
}
