import React from 'react';
import { X, Calendar, Activity, ArrowRight } from 'lucide-react';
import { Trade } from '../types';

interface DayTradesModalProps {
  dateString: string;
  trades: Trade[];
  onClose: () => void;
  onTradeClick: (trade: Trade) => void;
}

export default function DayTradesModal({ dateString, trades, onClose, onTradeClick }: DayTradesModalProps) {
  // Compute daily summary
  const dayPnl = trades.reduce((sum, t) => sum + t.pnl, 0);
  const winCount = trades.filter(t => t.pnl > 0).length;
  const lossCount = trades.filter(t => t.pnl < 0).length;

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <div id="day-trades-modal" className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in font-sans">
      <div className="bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800/60 bg-slate-50/50 dark:bg-zinc-900/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-100 dark:bg-indigo-900/30 p-2 rounded-lg border border-indigo-200/50 dark:border-indigo-800/30">
              <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100">
                {formatDate(dateString)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-2 mt-0.5">
                <span className="font-semibold text-slate-600 dark:text-zinc-300">{trades.length} Trades</span>
                <span>•</span>
                <span className={dayPnl >= 0 ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold'}>
                  Net P&L: {dayPnl >= 0 ? '+' : ''}${dayPnl.toLocaleString()}
                </span>
                <span>•</span>
                <span className="text-emerald-500">{winCount} W</span>
                <span>/</span>
                <span className="text-rose-500">{lossCount} L</span>
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-4 space-y-3 bg-slate-50/30 dark:bg-zinc-950/20">
          {trades.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-zinc-400 text-sm flex flex-col items-center">
              <Activity className="w-10 h-10 mb-2 opacity-20" />
              <p>No closed trades on this day.</p>
            </div>
          ) : (
            trades.map((trade) => {
              const isWin = trade.pnl > 0;
              return (
                <div 
                  key={trade.id}
                  onClick={() => onTradeClick(trade)}
                  className="bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:shadow-md cursor-pointer transition-all group"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-2 h-12 rounded-full ${isWin ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wide">
                          {trade.symbol}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                          trade.direction === 'BUY' 
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' 
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                        }`}>
                          {trade.direction}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 flex gap-3">
                        <span>Entry: ${trade.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        <span>Exit: ${trade.exitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        <span>Qty: {trade.quantity}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className={`block font-black text-sm ${isWin ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {isWin ? '+' : ''}${trade.pnl.toLocaleString()}
                      </span>
                    </div>
                    <ArrowRight className="w-5 h-5 text-slate-300 dark:text-zinc-700 group-hover:text-indigo-500 transition-colors" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
