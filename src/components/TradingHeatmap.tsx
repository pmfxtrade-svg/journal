import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Activity, Info, CalendarRange, TrendingUp, TrendingDown } from 'lucide-react';
import { Trade } from '../types';

interface TradingHeatmapProps {
  trades: Trade[];
  onDayClick?: (dateString: string) => void;
}

export default function TradingHeatmap({ trades, onDayClick }: TradingHeatmapProps) {
  const [currentDate, setCurrentDate] = useState(() => {
    if (trades && trades.length > 0) {
      // Find the most recent trade date
      const latestTrade = trades.reduce((latest, current) => {
        return new Date(current.date) > new Date(latest.date) ? current : latest;
      });
      const d = new Date(latestTrade.date);
      return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    return new Date();
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Helper: number of days in this month
  const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  // Helper: first day of the month (0 = Sunday, 1 = Monday, etc.)
  const getFirstDayOfMonth = (y: number, m: number) => new Date(y, m, 1).getDay();

  const daysInMonth = getDaysInMonth(year, month);
  const firstDayIndex = getFirstDayOfMonth(year, month);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(null);
  };

  // Build calendar matrix (7 columns)
  const calendarCells: (number | null)[] = [];
  
  // Padding for empty days
  for (let i = 0; i < firstDayIndex; i++) {
    calendarCells.push(null);
  }

  // Populate actual days
  for (let day = 1; day <= daysInMonth; day++) {
    calendarCells.push(day);
  }

  // Group cells into weeks (7 days per week)
  const weeks: (number | null)[][] = [];
  let tempWeek: (number | null)[] = [];

  calendarCells.forEach((cell, idx) => {
    tempWeek.push(cell);
    if (tempWeek.length === 7 || idx === calendarCells.length - 1) {
      while (tempWeek.length < 7) {
        tempWeek.push(null);
      }
      weeks.push(tempWeek);
      tempWeek = [];
    }
  });

  // Calculate day details for a given day
  const getDayDetails = (dayNum: number) => {
    const formattedDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const dayTrades = trades.filter((t) => t.date === formattedDate && t.status === 'CLOSED');
    
    const dayPnl = dayTrades.reduce((sum, t) => sum + t.pnl, 0);
    const count = dayTrades.length;

    return {
      pnl: dayPnl,
      tradeCount: count,
      dateString: formattedDate,
      trades: dayTrades
    };
  };

  const formatCompactCurrency = (val: number) => {
    if (val === 0) return '$0';
    const isNeg = val < 0;
    const absVal = Math.abs(val);
    
    let formatted = '';
    if (absVal >= 1000) {
      formatted = `${(absVal / 1000).toFixed(1)}K`;
    } else {
      formatted = `${absVal.toFixed(0)}`;
    }
    return `${isNeg ? '-' : '+'}$${formatted}`;
  };

  // Calculate monthly stats for this heatmap widget
  let profitableDaysCount = 0;
  let losingDaysCount = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const details = getDayDetails(d);
    if (details.tradeCount > 0) {
      if (details.pnl > 0) {
        profitableDaysCount++;
      } else if (details.pnl < 0) {
        losingDaysCount++;
      }
    }
  }

  const winRatio = profitableDaysCount + losingDaysCount > 0 
    ? (profitableDaysCount / (profitableDaysCount + losingDaysCount)) * 100 
    : 0;

  // Calculate Monthly Net Profit and Monthly Total Trades
  const monthlyTrades = trades.filter((t) => {
    if (t.status !== 'CLOSED') return false;
    const d = new Date(t.date);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  const monthlyNetProfit = monthlyTrades.reduce((sum, t) => sum + t.pnl, 0);
  const monthlyTotalTrades = monthlyTrades.length;

  return (
    <div id="trading-heatmap-widget" className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm flex flex-col justify-between transition-colors w-full h-full">
      <div>
        {/* Widget Header */}
        <div className="flex items-center justify-between mb-4 border-b border-slate-50 dark:border-zinc-800/50 pb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-500" />
            <h4 className="text-xs font-semibold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
              Mini Heatmap
            </h4>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-zinc-850 px-2 py-1 rounded-lg border border-slate-100 dark:border-zinc-800/60">
            <button 
              id="mini-heatmap-prev-btn"
              onClick={handlePrevMonth}
              className="p-0.5 text-slate-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-bold text-slate-700 dark:text-zinc-300 min-w-[65px] text-center select-none uppercase tracking-wider">
              {monthNames[month].slice(0, 3)} {year}
            </span>
            <button 
              id="mini-heatmap-next-btn"
              onClick={handleNextMonth}
              className="p-0.5 text-slate-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Monthly Performance Stats Bar */}
        <div className="grid grid-cols-2 gap-2.5 mb-4 bg-slate-50/50 dark:bg-zinc-850/30 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800/45">
          <div>
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1">
              <CalendarRange className="w-3 h-3 text-indigo-500" />
              Monthly Profit
            </span>
            <span className={`text-xs font-black block mt-0.5 ${monthlyNetProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
              {monthlyNetProfit >= 0 ? '+' : ''}${monthlyNetProfit.toLocaleString()}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-bold uppercase tracking-wider inline-flex items-center gap-1 justify-end w-full">
              Total Trades
            </span>
            <span className="text-xs font-black block mt-0.5 text-slate-700 dark:text-zinc-300">
              {monthlyTotalTrades} Trades
            </span>
          </div>
        </div>

        {/* Compact Calendar Grid */}
        <div className="w-full overflow-x-auto py-2 px-1 scrollbar-thin">
          <div className="min-w-[320px] select-none p-1.5">
            {/* Weekdays row */}
            <div className="grid grid-cols-8 gap-1.5 mb-2 text-center text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
              <div>S</div>
              <div>M</div>
              <div>T</div>
              <div>W</div>
              <div>T</div>
              <div>F</div>
              <div>S</div>
              <div className="text-indigo-500/80">W Sum</div>
            </div>

            {/* Weeks */}
            <div className="space-y-1.5">
              {weeks.map((week, wIdx) => {
                const weekPnl = week.reduce((sum, day) => sum + (day ? getDayDetails(day).pnl : 0), 0);
                const hasWeekTrades = week.some(day => day && getDayDetails(day).tradeCount > 0);
                
                return (
                  <div key={wIdx} className="grid grid-cols-8 gap-1.5">
                    {week.map((day, dIdx) => {
                    if (day === null) {
                      return (
                        <div 
                          key={`empty-${dIdx}`} 
                          className="bg-slate-50/20 dark:bg-zinc-900/10 border border-dashed border-slate-100/50 dark:border-zinc-800/10 aspect-square rounded-lg"
                        />
                      );
                    }

                    const details = getDayDetails(day);
                    const hasTrades = details.tradeCount > 0;
                    const isProfit = details.pnl > 0;
                    const isSelected = selectedDay === day;

                    let bgClass = 'bg-slate-50/40 dark:bg-zinc-850/20 border-slate-100/60 dark:border-zinc-800/40';
                    let textClass = 'text-slate-400 dark:text-zinc-500';

                    if (hasTrades) {
                      if (isProfit) {
                        bgClass = isSelected 
                          ? 'bg-emerald-500/20 border-emerald-500 ring-2 ring-emerald-500/25 dark:bg-emerald-950/30' 
                          : 'bg-emerald-500/10 border-emerald-500/20 dark:bg-emerald-950/20 dark:border-emerald-900/30';
                        textClass = 'text-emerald-600 dark:text-emerald-400 font-bold';
                      } else {
                        bgClass = isSelected 
                          ? 'bg-rose-500/20 border-rose-500 ring-2 ring-rose-500/25 dark:bg-rose-950/30' 
                          : 'bg-rose-500/10 border-rose-500/20 dark:bg-rose-950/20 dark:border-rose-900/30';
                        textClass = 'text-rose-600 dark:text-rose-400 font-bold';
                      }
                    } else if (isSelected) {
                      bgClass = 'bg-slate-100 dark:bg-zinc-800 border-indigo-500 ring-2 ring-indigo-500/20';
                    }

                    return (
                      <div 
                        key={`day-${day}`}
                        onClick={() => {
                          if (hasTrades && onDayClick) {
                            onDayClick(details.dateString);
                          }
                        }}
                        className={`border ${bgClass} aspect-square p-1.5 rounded-lg flex flex-col justify-between transition-all hover:scale-[1.08] hover:z-10 hover:shadow-md relative group ${hasTrades ? 'cursor-pointer hover:border-indigo-500 dark:hover:border-indigo-400' : 'cursor-default'}`}
                      >
                        {/* Day Number */}
                        <span className="text-xs font-bold text-slate-500 dark:text-zinc-400 leading-none">
                          {String(day).padStart(2, '0')}
                        </span>

                        {/* Tiny PNL */}
                        {hasTrades ? (
                          <span className={`text-[11px] font-black tracking-tighter text-right leading-none ${textClass}`}>
                            {formatCompactCurrency(details.pnl)}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-300 dark:text-zinc-850 leading-none text-right">
                            -
                          </span>
                        )}

                        {/* Day Tooltip */}
                        <div className="absolute bottom-[105%] left-1/2 -translate-x-1/2 bg-slate-900 dark:bg-zinc-950 text-white text-[9px] rounded-lg px-2 py-1.5 opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 z-20 shadow-xl whitespace-nowrap border border-zinc-800 text-left">
                          <p className="font-bold text-slate-300">{details.dateString}</p>
                          {hasTrades ? (
                            <p className={`font-semibold mt-0.5 ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {isProfit ? 'Profit:' : 'Loss:'} {formatCompactCurrency(details.pnl)} ({details.tradeCount} trades)
                            </p>
                          ) : (
                            <p className="text-slate-400 mt-0.5">No closed trades</p>
                          )}
                          {hasTrades && onDayClick && (
                            <p className="text-[8px] text-indigo-400 font-medium mt-1">Click to view details</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {/* Week Sum Cell */}
                  <div className={`border aspect-square p-1.5 rounded-lg flex flex-col justify-center items-center ${
                    hasWeekTrades 
                      ? (weekPnl >= 0 ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-rose-500/10 border-rose-500/30')
                      : 'bg-slate-50/20 dark:bg-zinc-900/10 border-dashed border-slate-100/50 dark:border-zinc-800/10'
                  }`}>
                    {hasWeekTrades ? (
                      <span className={`text-[11px] font-black tracking-tighter text-center leading-none ${weekPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatCompactCurrency(weekPnl)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-300 dark:text-zinc-850 leading-none text-center">
                        -
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </div>

        {/* Legend / Metrics */}
        <div className="flex items-center justify-between text-[9px] text-slate-400 dark:text-zinc-500 border-t border-slate-50 dark:border-zinc-800/40 pt-3 mt-3 font-semibold uppercase tracking-wider">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-[2px] bg-slate-50 dark:bg-zinc-850 border border-slate-100 dark:border-zinc-800" />
            <span className="w-2 h-2 rounded-[2px] bg-emerald-500/15 border border-emerald-500/20" />
            <span className="w-2 h-2 rounded-[2px] bg-rose-500/15 border border-rose-500/20" />
          </div>

          <div className="flex items-center gap-2">
            <span>Winning Days: <strong className="text-emerald-500">{profitableDaysCount}</strong></span>
            <span>•</span>
            <span>Monthly WR: <strong className="text-slate-700 dark:text-zinc-300">{winRatio.toFixed(0)}%</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}
