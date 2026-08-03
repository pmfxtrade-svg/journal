import React from 'react';
import { Info, TrendingUp, TrendingDown, Percent, Award, ArrowUpRight } from 'lucide-react';
import { Trade } from '../types';

interface MetricCardsProps {
  trades: Trade[];
}

export default function MetricCards({ trades }: MetricCardsProps) {
  // Filters out open positions from statistics
  const closedTrades = trades.filter((t) => t.status === 'CLOSED');
  const totalTradesCount = closedTrades.length;

  // 1. Net P&L
  const netPnl = closedTrades.reduce((acc, t) => acc + t.pnl, 0);

  // 2. Win rate
  const winningTrades = closedTrades.filter((t) => t.pnl > 0);
  const losingTrades = closedTrades.filter((t) => t.pnl < 0);
  const winCount = winningTrades.length;
  const lossCount = losingTrades.length;
  const winRate = totalTradesCount > 0 ? (winCount / totalTradesCount) * 100 : 0;

  // 3. Profit Factor
  const grossProfit = winningTrades.reduce((acc, t) => acc + t.pnl, 0);
  const grossLoss = Math.abs(losingTrades.reduce((acc, t) => acc + t.pnl, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;

  // 4. Average Win and Average Loss
  const avgWin = winCount > 0 ? grossProfit / winCount : 0;
  const avgLoss = lossCount > 0 ? grossLoss / lossCount : 0;
  const winLossRatio = avgLoss > 0 ? avgWin / avgLoss : avgWin > 0 ? 99.9 : 0;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <div id="metrics-cards-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 text-right dir-rtl">
      {/* Net P&L Card */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between mb-3 text-slate-400 dark:text-zinc-400 text-xs font-semibold">
          <span className="flex items-center gap-1 flex-row-reverse">
            <Info className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 cursor-help" title="Total accumulated profit or loss of closed trades." />
            <span>Net P&L</span>
          </span>
          <span className="bg-slate-50 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 px-2 py-0.5 rounded text-[10px] ltr-label">
            {totalTradesCount} Trades
          </span>
        </div>
        <div className="flex items-baseline justify-between flex-row-reverse">
          <h3 className={`text-2xl md:text-3xl font-bold tracking-tight ${
            netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
          }`}>
            {formatCurrency(netPnl)}
          </h3>
          <span className={`flex items-center text-xs font-medium px-2 py-0.5 rounded-full flex-row-reverse ${
            netPnl >= 0 
              ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400' 
              : 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400'
          }`}>
            {netPnl >= 0 ? <TrendingUp className="w-3 h-3 ml-0.5" /> : <TrendingDown className="w-3 h-3 ml-0.5" />}
            <span>{totalTradesCount > 0 ? `${((netPnl >= 0 ? winCount : lossCount) / totalTradesCount * 100).toFixed(0)}%` : '0%'}</span>
          </span>
        </div>
      </div>

      {/* Profit Factor Card */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between mb-3 text-slate-400 dark:text-zinc-400 text-xs font-semibold">
          <span className="flex items-center gap-1 flex-row-reverse">
            <Info className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 cursor-help" title="Gross Profit divided by Gross Loss. Values above 1.5 are great." />
            <span>Profit Factor</span>
          </span>
          <Award className="w-4 h-4 text-indigo-500" />
        </div>
        <div className="flex items-center justify-between flex-row-reverse">
          <div className="text-right">
            <h3 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-zinc-50 tracking-tight">
              {profitFactor.toFixed(2)}
            </h3>
            <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium mt-1">
              Goal: &gt; 1.50
            </p>
          </div>
          {/* Half arc gauge */}
          <div className="relative w-14 h-10 flex items-center justify-center overflow-hidden">
            <svg className="w-14 h-14 transform -rotate-90">
              <circle
                cx="28"
                cy="28"
                r="22"
                className="stroke-slate-100 dark:stroke-zinc-800 fill-none"
                strokeWidth="4"
              />
              <circle
                cx="28"
                cy="28"
                r="22"
                className="stroke-indigo-500 fill-none transition-all duration-500"
                strokeWidth="4"
                strokeDasharray={`${2 * Math.PI * 22}`}
                strokeDashoffset={`${2 * Math.PI * 22 * (1 - Math.min(profitFactor / 3, 1))}`}
              />
            </svg>
            <div className="absolute top-4 text-[10px] font-medium text-indigo-500">
              {profitFactor > 3 ? 'Max' : `${(profitFactor * 33).toFixed(0)}%`}
            </div>
          </div>
        </div>
      </div>

      {/* Win % Card */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between mb-3 text-slate-400 dark:text-zinc-400 text-xs font-semibold">
          <span className="flex items-center gap-1 flex-row-reverse">
            <Info className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 cursor-help" title="The percentage of closed trades that were profitable." />
            <span>Win Rate</span>
          </span>
          <Percent className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="flex items-center justify-between flex-row-reverse">
          <div className="text-right">
            <h3 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-zinc-50 tracking-tight">
              {winRate.toFixed(1)}%
            </h3>
            <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium mt-1">
              {winCount} Wins / {lossCount} Losses
            </p>
          </div>
          {/* Circular donut chart */}
          <div className="relative w-11 h-11 flex items-center justify-center">
            <svg className="w-11 h-11 transform -rotate-90">
              <circle
                cx="22"
                cy="22"
                r="18"
                className="stroke-rose-500 fill-none"
                strokeWidth="4.5"
              />
              <circle
                cx="22"
                cy="22"
                r="18"
                className="stroke-emerald-500 fill-none transition-all duration-500"
                strokeWidth="4.5"
                strokeDasharray={`${2 * Math.PI * 18}`}
                strokeDashoffset={`${2 * Math.PI * 18 * (1 - winRate / 100)}`}
              />
            </svg>
            <span className="absolute text-[10px] font-semibold text-slate-700 dark:text-zinc-300">
              {winRate.toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Avg Win/Loss Ratio Card */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between mb-3 text-slate-400 dark:text-zinc-400 text-xs font-semibold">
          <span className="flex items-center gap-1 flex-row-reverse">
            <Info className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 cursor-help" title="Average profit on wins compared to average loss on losses." />
            <span>Average R:R</span>
          </span>
          <span className="text-[10px] text-indigo-500 font-medium bg-indigo-50 dark:bg-indigo-950/20 px-1.5 py-0.5 rounded">
            R:R {winLossRatio.toFixed(2)}
          </span>
        </div>
        <div>
          <div className="flex items-baseline justify-between mb-2 flex-row-reverse">
            <h3 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-zinc-50 tracking-tight">
              {winLossRatio.toFixed(1)}
            </h3>
            <div className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">
              Ratio
            </div>
          </div>
          {/* Progress bar comparison */}
          <div className="space-y-1">
            <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden flex">
              <div 
                className="bg-emerald-500 h-full transition-all duration-500" 
                style={{ width: `${totalTradesCount > 0 ? (avgWin / (avgWin + avgLoss || 1)) * 100 : 50}%` }}
              />
              <div 
                className="bg-rose-500 h-full transition-all duration-500" 
                style={{ width: `${totalTradesCount > 0 ? (avgLoss / (avgWin + avgLoss || 1)) * 100 : 50}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400 dark:text-zinc-500 font-semibold flex-row-reverse">
              <span className="text-emerald-500">Win: {formatCurrency(avgWin)}</span>
              <span className="text-rose-500">Loss: {formatCurrency(avgLoss)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
