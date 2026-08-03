import React from 'react';
import { 
  TrendingUp, 
  ShieldAlert, 
  AlertTriangle, 
  Info, 
  CheckCircle, 
  Flame, 
  HelpCircle,
  TrendingDown,
  Activity
} from 'lucide-react';
import { Trade } from '../types';

interface RiskAndAlertsProps {
  trades: Trade[];
}

export default function RiskAndAlerts({ trades }: RiskAndAlertsProps) {
  const closedTrades = trades.filter((t) => t.status === 'CLOSED');
  const openTrades = trades.filter((t) => t.status === 'OPEN');

  // --- RISK CALCULATIONS ---
  const wins = closedTrades.filter((t) => t.pnl > 0);
  const losses = closedTrades.filter((t) => t.pnl < 0);
  
  const avgWin = wins.length > 0 ? wins.reduce((acc, t) => acc + t.pnl, 0) / wins.length : 0;
  const avgLoss = losses.length > 0 ? Math.abs(losses.reduce((acc, t) => acc + t.pnl, 0) / losses.length) : 0;
  
  const payoffRatio = avgLoss > 0 ? avgWin / avgLoss : avgWin > 0 ? 2.5 : 0;
  
  // Total exposure estimate
  const totalOpenPositionValue = openTrades.reduce((acc, t) => acc + (t.entryPrice * t.quantity), 0);

  // Risk Level estimation
  let riskLevel: 'Low' | 'Moderate' | 'High' = 'Low';
  let riskColor = 'text-emerald-500 bg-emerald-500/10';
  let riskPercentage = 30;

  if (losses.length > 0) {
    const winRate = (wins.length / closedTrades.length) * 100;
    if (winRate < 45 || payoffRatio < 1.2) {
      riskLevel = 'High';
      riskColor = 'text-rose-500 bg-rose-500/10';
      riskPercentage = 85;
    } else if (winRate < 55 || payoffRatio < 1.8) {
      riskLevel = 'Moderate';
      riskColor = 'text-amber-500 bg-amber-500/10';
      riskPercentage = 55;
    }
  }

  // --- ALERTS GENERATOR ---
  const alerts: { type: 'danger' | 'warning' | 'info' | 'success'; message: string; subtext?: string }[] = [];

  // 1. Missing Stop Loss Warning (Critical)
  const openTradesWithoutSl = openTrades.filter(t => !t.stopLoss);
  if (openTradesWithoutSl.length > 0) {
    alerts.push({
      type: 'danger',
      message: `Missing Stop Loss`,
      subtext: `Active positions (${openTradesWithoutSl.map(t => t.symbol).join(', ')}) have no stop loss. Add it immediately!`
    });
  }

  // 2. High exposure check
  if (openTrades.length >= 3) {
    alerts.push({
      type: 'warning',
      message: `High Risk: Multiple Concurrent Positions`,
      subtext: `You have ${openTrades.length} open positions. Focus on fewer trades for better performance.`
    });
  }

  // 3. Low payoff ratio
  if (closedTrades.length >= 3 && payoffRatio < 1.2) {
    alerts.push({
      type: 'warning',
      message: `Poor Payoff Ratio`,
      subtext: `Your average win is dangerously close to your average loss (${payoffRatio.toFixed(2)}).`
    });
  }

  // 4. Overtrading or Revenge trading detection
  // Count trades per date
  const tradeCountsByDate: { [key: string]: number } = {};
  trades.forEach(t => {
    tradeCountsByDate[t.date] = (tradeCountsByDate[t.date] || 0) + 1;
  });
  const overtradedDates = Object.entries(tradeCountsByDate).filter(([date, count]) => count >= 4);
  if (overtradedDates.length > 0) {
    alerts.push({
      type: 'warning',
      message: `Overtrading Warning`,
      subtext: `On ${overtradedDates[0][0]}, you logged ${overtradedDates[0][1]} trades. Beware of revenge trading.`
    });
  }

  // 5. Positive / Win streak encouragement
  if (wins.length >= 3 && alerts.length < 3) {
    alerts.push({
      type: 'success',
      message: `Great Performance in Recent Trades`,
      subtext: `Logging ${wins.length} winning trades indicates good strategy discipline.`
    });
  }

  // If no alerts generated, add standard healthy indicators
  if (alerts.length === 0) {
    alerts.push({
      type: 'success',
      message: `System Secure, No Critical Alerts`,
      subtext: `No active trades without a stop loss found. Your trading discipline is excellent.`
    });
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
      
      {/* 1. Risk Management Card */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm flex flex-col justify-between transition-colors">
        <div>
          <div className="flex items-center justify-between mb-4 border-b border-slate-50 dark:border-zinc-800/50 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" />
              <h4 className="text-xs font-semibold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                Risk Management
              </h4>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${riskColor}`}>
              {riskLevel} Risk
            </span>
          </div>

          <div className="space-y-4">
            {/* Risk Gauge Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400 dark:text-zinc-500 font-semibold uppercase tracking-wider">
                <span>Overall Risk Level</span>
                <span className="font-semibold text-slate-800 dark:text-white">{riskPercentage}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    riskLevel === 'Low' 
                      ? 'bg-emerald-500' 
                      : riskLevel === 'Moderate' 
                        ? 'bg-amber-500' 
                        : 'bg-rose-500'
                  }`}
                  style={{ width: `${riskPercentage}%` }}
                />
              </div>
            </div>

            {/* Payoff Ratio Metrics */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="bg-slate-50 dark:bg-zinc-850/40 p-3 rounded-xl border border-slate-100/50 dark:border-zinc-800/40 text-left">
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-semibold uppercase tracking-wider">Payoff Ratio</p>
                <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200 mt-0.5">
                  {payoffRatio > 0 ? `${payoffRatio.toFixed(2)}` : 'N/A'}
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-850/40 p-3 rounded-xl border border-slate-100/50 dark:border-zinc-800/40 text-left">
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-semibold uppercase tracking-wider">Open Exposure</p>
                <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200 mt-0.5">
                  ${totalOpenPositionValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Risk Advice */}
            <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-relaxed bg-indigo-50/30 dark:bg-indigo-950/5 p-2.5 rounded-xl border border-indigo-100/10 text-left">
              💡 <span className="font-semibold text-indigo-500 dark:text-indigo-400">Pro Tip:</span> To optimize risk, avoid risking more than 1% to 2% of your total account balance on a single trade.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Alerts & Warnings Card */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm flex flex-col justify-between transition-colors">
        <div>
          <div className="flex items-center justify-between mb-3 border-b border-slate-50 dark:border-zinc-800/50 pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              <h4 className="text-xs font-semibold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                Discipline & Alerts
              </h4>
            </div>
            <span className="text-[10px] font-bold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded uppercase tracking-wider">
              {alerts.length} Items
            </span>
          </div>

          <div className="space-y-3 max-h-[190px] overflow-y-auto pr-1">
            {alerts.map((alert, idx) => {
              const isDanger = alert.type === 'danger';
              const isWarning = alert.type === 'warning';
              const isSuccess = alert.type === 'success';

              return (
                <div 
                  key={idx}
                  className={`p-3 rounded-xl border flex gap-2.5 items-start transition-all text-left ${
                    isDanger 
                      ? 'bg-rose-50/50 dark:bg-rose-950/10 border-rose-100 dark:border-rose-900/20' 
                      : isWarning
                        ? 'bg-amber-50/50 dark:bg-amber-950/10 border-amber-100 dark:border-amber-900/20'
                        : 'bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/20'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {isDanger && <Flame className="w-4 h-4 text-rose-500" />}
                    {isWarning && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                    {isSuccess && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                  </div>
                  <div className="space-y-0.5 text-left w-full">
                    <p className={`text-[11px] font-bold uppercase tracking-wider ${
                      isDanger ? 'text-rose-700 dark:text-rose-400' : isWarning ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}>
                      {alert.message}
                    </p>
                    {alert.subtext && (
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-normal font-medium">
                        {alert.subtext}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

    </div>
  );
}
