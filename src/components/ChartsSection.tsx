import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { Info, TrendingDown, TrendingUp, Scale, Zap } from 'lucide-react';
import { Trade } from '../types';

interface ChartsSectionProps {
  trades: Trade[];
  initialBalance?: number;
  onSelectTrade?: (trade: Trade) => void;
}

export default function ChartsSection({ trades, initialBalance = 10000, onSelectTrade }: ChartsSectionProps) {
  // 1. Prepare Cumulative P&L data
  // Sort trades by date & time ascending
  const sortedTrades = [...trades]
    .filter(t => t.status === 'CLOSED')
    .sort((a, b) => new Date(`${a.date}T${a.time || '00:00'}`).getTime() - new Date(`${b.date}T${b.time || '00:00'}`).getTime());

  let cumulativeSum = 0;
  let peakEquity = initialBalance;
  let maxDrawdown = 0;
  let maxDrawdownPct = 0;
  let peakProfit = 0;
  let maxInitialDrawdown = 0;

  // Prepended Initial Balance (Point Zero) Node so start point is exactly the initial balance
  const cumulativeData = [
    {
      date: 'Start',
      pnl: 0,
      equity: initialBalance,
      cumulative: 0,
      displayDate: 'Start',
      trade: null
    },
    ...sortedTrades.map((t) => {
      cumulativeSum += t.pnl;
      const currentEquity = Math.round(initialBalance + cumulativeSum);
      
      // Track peak equity and drawdown
      if (currentEquity > peakEquity) {
        peakEquity = currentEquity;
      }
      const currentDrawdown = peakEquity - currentEquity;
      if (currentDrawdown > maxDrawdown) {
        maxDrawdown = currentDrawdown;
      }

      // Deepest drawdown from initial balance
      const currentInitialDrawdown = Math.max(0, initialBalance - currentEquity);
      if (currentInitialDrawdown > maxInitialDrawdown) {
        maxInitialDrawdown = currentInitialDrawdown;
      }

      const currentProfit = currentEquity - initialBalance;
      if (currentProfit > peakProfit) {
        peakProfit = currentProfit;
      }

      return {
        date: t.date,
        pnl: t.pnl,
        equity: currentEquity,
        cumulative: Math.round(cumulativeSum),
        displayDate: new Date(t.date).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' }),
        trade: t
      };
    })
  ];

  // Calculate percentage drawdown based on peak
  if (peakEquity > 0) {
    maxDrawdownPct = (maxDrawdown / peakEquity) * 100;
  }

  const maxInitialDrawdownPct = initialBalance > 0 ? (maxInitialDrawdown / initialBalance) * 100 : 0;

  const netPnl = cumulativeSum;
  const recoveryFactor = maxDrawdown > 0 ? (netPnl / maxDrawdown) : 0;

  const winTrades = sortedTrades.filter(t => t.pnl > 0);
  const lossTrades = sortedTrades.filter(t => t.pnl < 0);
  
  const avgWin = winTrades.length > 0 ? winTrades.reduce((sum, t) => sum + t.pnl, 0) / winTrades.length : 0;
  const avgLoss = lossTrades.length > 0 ? Math.abs(lossTrades.reduce((sum, t) => sum + t.pnl, 0) / lossTrades.length) : 0;
  const avgWinLossRatio = avgLoss > 0 ? avgWin / avgLoss : 0;
  
  // We want to tightly frame the actual equity curve.
  // We look at the actual equity values in the dataset.
  const equities = cumulativeData.map(d => d.equity);
  const minEquity = equities.length > 0 ? Math.min(...equities) : initialBalance;
  const maxEquity = equities.length > 0 ? Math.max(...equities) : initialBalance;
  const actualRange = maxEquity - minEquity;

  // Add 10% padding of the range to top and bottom to make the waves look beautifully dynamic but not cut off.
  // If actualRange is 0 (all values same), we use a default padding.
  const padding = actualRange > 0 ? actualRange * 0.1 : (initialBalance * 0.02 || 100);
  const yMin = Math.floor(minEquity - padding);
  const yMax = Math.ceil(maxEquity + padding);

  // Custom area tooltip with advanced stats
  const CustomAreaTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const equity = data.equity;
      const change = data.pnl;
      const cumPct = ((equity - initialBalance) / initialBalance) * 100;
      const hasTrade = data.trade !== null;

      return (
        <div className="bg-slate-950 border border-zinc-800 p-3 rounded-xl shadow-xl text-xs font-semibold text-left min-w-[170px] animate-fade-in space-y-2">
          <div>
            <p className="text-slate-400 text-[9px] uppercase tracking-wider font-extrabold mb-0.5">
              {hasTrade ? `Trade Date: ${data.date}` : 'Account Start Point'}
            </p>
            {hasTrade && (
              <p className="text-[10px] text-indigo-400 font-extrabold uppercase">
                Symbol: {data.trade.symbol} ({data.trade.direction})
              </p>
            )}
          </div>
          <div className="space-y-1 text-zinc-100 border-t border-zinc-800 pt-1.5">
            <div className="flex justify-between gap-4">
              <span className="text-slate-400 font-medium">Balance/Equity:</span>
              <span className="font-extrabold">${equity.toLocaleString()}</span>
            </div>
            {hasTrade && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-400 font-medium">Trade P&L:</span>
                <span className={`font-extrabold ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {change >= 0 ? '+' : ''}${change.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-slate-400 font-medium font-sans">Return %:</span>
              <span className={`font-extrabold ${cumPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {cumPct >= 0 ? '+' : ''}{cumPct.toFixed(2)}%
              </span>
            </div>
          </div>
          {hasTrade && onSelectTrade && (
            <div className="text-[9px] text-indigo-300 font-bold border-t border-zinc-900 pt-1.5 flex items-center justify-center gap-1">
              <span>👆 Click node to view trade details</span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div id="charts-container" className="h-full flex flex-col">
      <style>{`
        .recharts-wrapper, .recharts-surface, .recharts-wrapper *, .recharts-surface *, svg, svg * {
          outline: none !important;
          box-shadow: none !important;
          -webkit-tap-highlight-color: transparent !important;
        }
        .recharts-wrapper:focus, .recharts-surface:focus, svg:focus {
          outline: none !important;
          box-shadow: none !important;
        }
      `}</style>
      {/* Cumulative P&L Area Chart */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm transition-colors flex-1 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4 text-left">
          <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 cursor-help" title="Running equity curve showing total account balance over time." />
            <span>Daily Net Cumulative P&L</span>
          </h4>
          <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 dark:text-zinc-500">
            Equity Curve
          </span>
        </div>

        {/* Professional Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
          {/* Max Drawdown */}
          <div className="bg-slate-50/50 dark:bg-zinc-800/30 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/50 flex flex-col justify-between">
            <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
              Max DD (Peak/Trough)
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                -${maxDrawdown.toLocaleString()}
              </span>
              <span className="text-[9px] text-rose-500 font-bold">
                -{maxDrawdownPct.toFixed(1)}%
              </span>
            </div>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-0.5">Peak-to-trough drop</span>
          </div>

          {/* Max Drawdown from Initial */}
          <div className="bg-slate-50/50 dark:bg-zinc-800/30 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/50 flex flex-col justify-between">
            <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-amber-500" />
              Max DD (from Start)
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                -${maxInitialDrawdown.toLocaleString()}
              </span>
              <span className="text-[9px] text-amber-500 font-bold">
                -{maxInitialDrawdownPct.toFixed(1)}%
              </span>
            </div>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-0.5">Deepest drop below start</span>
          </div>

          {/* Peak Profit */}
          <div className="bg-slate-50/50 dark:bg-zinc-800/30 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/50 flex flex-col justify-between">
            <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              Peak Profit
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                +${peakProfit.toLocaleString()}
              </span>
              <span className="text-[9px] text-emerald-500 font-bold">
                +{((peakProfit / initialBalance) * 100).toFixed(1)}%
              </span>
            </div>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-0.5">Max run-up achieved</span>
          </div>

          {/* Average Win/Loss */}
          <div className="bg-slate-50/50 dark:bg-zinc-800/30 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/50 flex flex-col justify-between">
            <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <Scale className="w-3.5 h-3.5 text-indigo-500" />
              Avg Win / Loss
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {avgWinLossRatio.toFixed(2)}
              </span>
              <span className="text-[9px] text-indigo-400 dark:text-indigo-400 font-bold">
                ratio
              </span>
            </div>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-0.5">
              ${Math.round(avgWin)} / -${Math.round(avgLoss)}
            </span>
          </div>

          {/* Recovery Factor */}
          <div className="bg-slate-50/50 dark:bg-zinc-800/30 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/50 flex flex-col justify-between">
            <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              Recovery Factor
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {recoveryFactor > 0 ? recoveryFactor.toFixed(2) : '0.00'}
              </span>
              <span className="text-[9px] text-amber-500 font-bold">
                RF
              </span>
            </div>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-0.5">Net Profit / Max DD</span>
          </div>
        </div>
        
        <div className="w-full h-[320px] flex-1">
          {cumulativeData.length > 1 ? (
            <ResponsiveContainer width="100%" height="100%" style={{ outline: 'none' }}>
              <AreaChart 
                data={cumulativeData}
                style={{ cursor: onSelectTrade ? 'pointer' : 'default', outline: 'none' }}
                onClick={(data: any) => {
                  if (data) {
                    // Try to get from activePayload first
                    if (data.activePayload && data.activePayload[0]) {
                      const payloadObj = data.activePayload[0].payload;
                      if (payloadObj && payloadObj.trade && onSelectTrade) {
                        onSelectTrade(payloadObj.trade);
                        return;
                      }
                    }
                    // Fallback to activeTooltipIndex to allow vertical column clicks
                    if (data.activeTooltipIndex !== undefined && data.activeTooltipIndex !== null) {
                      const payloadObj = cumulativeData[data.activeTooltipIndex];
                      if (payloadObj && payloadObj.trade && onSelectTrade) {
                        onSelectTrade(payloadObj.trade);
                      }
                    }
                  }
                }}
              >
                <defs>
                  <linearGradient id="colorCumulative" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-5" vertical={false} />
                <XAxis 
                  dataKey="displayDate" 
                  tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  className="dark:stroke-zinc-800"
                />
                <YAxis 
                  domain={[yMin, yMax]}
                  tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => `$${Math.round(val).toLocaleString()}`}
                  width={65}
                />
                <Tooltip content={<CustomAreaTooltip />} />
                <Area 
                  type="monotone" 
                  dataKey="equity" 
                  stroke="#6366f1" 
                  strokeWidth={2.5}
                  fillOpacity={1} 
                  fill="url(#colorCumulative)"
                  isAnimationActive={true}
                  animationDuration={800}
                  animationEasing="ease-out"
                  activeDot={{ r: 6, strokeWidth: 0, fill: '#6366f1' }}
                  dot={(props: any) => {
                    const { cx, cy, payload, index } = props;
                    if (!payload || payload.date === 'Start' || !payload.trade) {
                      return (
                        <circle
                          key={`dot-start`}
                          cx={cx}
                          cy={cy}
                          r={3}
                          fill="#6366f1"
                          stroke="#ffffff"
                          strokeWidth={1}
                          opacity={0.6}
                        />
                      );
                    }
                    const isWin = payload.trade.pnl > 0;
                    const dotColor = isWin ? '#10b981' : '#f43f5e';
                    return (
                      <g key={`dot-group-${payload.trade.id}-${index}`} className="group cursor-pointer">
                        {/* Larger transparent hit target for easy clicking */}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={14}
                          fill="transparent"
                          style={{ cursor: 'pointer', outline: 'none' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onSelectTrade) {
                              onSelectTrade(payload.trade);
                            }
                          }}
                        />
                        {/* Visible stylish trade dot */}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={5}
                          fill="#ffffff"
                          stroke={dotColor}
                          strokeWidth={2.5}
                          style={{ pointerEvents: 'none', outline: 'none' }}
                          className="transition-all duration-150 group-hover:r-6 group-hover:stroke-width-3"
                        />
                      </g>
                    );
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 dark:text-zinc-500 text-xs font-semibold">
              Add closed trades to view cumulative P&L
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
