import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, HelpCircle, FileText } from 'lucide-react';
import { Trade } from '../types';

interface TradingCalendarProps {
  trades: Trade[];
  onDayClick?: (dateString: string) => void;
}

export default function TradingCalendar({ trades, onDayClick }: TradingCalendarProps) {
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

  // Navigate months
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Build calendar matrix (rows of 7 days)
  const calendarCells: (number | null)[] = [];
  
  // Padding for empty days at the start of the month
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
      // Pad end of last week if necessary
      while (tempWeek.length < 7) {
        tempWeek.push(null);
      }
      weeks.push(tempWeek);
      tempWeek = [];
    }
  });

  // Calculate day details (trades and P&L) for a given day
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

  return (
    <div id="calendar-journal-view" className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm p-4 md:p-6 transition-colors">
      
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-50 dark:border-zinc-800/50 pb-4">
        <div className="flex items-center gap-3">
          <button 
            id="prev-month-btn"
            onClick={handlePrevMonth} 
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="text-lg font-extrabold text-slate-800 dark:text-zinc-50 tracking-tight">
            {monthNames[month]} {year}
          </h3>
          <button 
            id="next-month-btn"
            onClick={handleNextMonth} 
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button 
            id="today-calendar-btn"
            onClick={() => setCurrentDate(new Date(2026, 6, 1))} 
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/20 hover:bg-indigo-100 dark:hover:bg-indigo-950/40 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            Current Month
          </button>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-400 dark:text-zinc-500">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-emerald-100 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded" />
            <span>Profit Day</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-rose-100 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 rounded" />
            <span>Loss Day</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded" />
            <span>No Trades</span>
          </div>
        </div>
      </div>

      {/* Grid Layout (8 Columns: Sun-Sat + Weekly Total) */}
      <div className="w-full overflow-x-auto">
        <div className="min-w-[760px]">
          {/* Calendar Weekdays Headers */}
          <div className="grid grid-cols-8 gap-2 mb-2 text-center text-xs font-extrabold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
            <div className="text-indigo-500 font-bold">Week Sum</div>
          </div>

          {/* Calendar Rows */}
          <div className="space-y-2">
            {weeks.map((week, wIdx) => {
              // Calculate weekly totals
              let weeklyPnl = 0;
              let weeklyTradesCount = 0;
              let activeDays = 0;

              week.forEach((day) => {
                if (day) {
                  const details = getDayDetails(day);
                  weeklyPnl += details.pnl;
                  weeklyTradesCount += details.tradeCount;
                  if (details.tradeCount > 0) activeDays++;
                }
              });

              return (
                <div key={wIdx} className="grid grid-cols-8 gap-2">
                  {/* Sun to Sat Days */}
                  {week.map((day, dIdx) => {
                    if (day === null) {
                      return (
                        <div 
                          key={`empty-${dIdx}`} 
                          className="bg-slate-50/40 dark:bg-zinc-900/20 border border-dashed border-slate-100 dark:border-zinc-800/20 h-24 rounded-xl"
                        />
                      );
                    }

                    const details = getDayDetails(day);
                    const hasTrades = details.tradeCount > 0;
                    const isProfit = details.pnl > 0;

                    let bgClass = 'bg-slate-50/50 dark:bg-zinc-850/30 border-slate-100 dark:border-zinc-800';
                    let textClass = 'text-slate-700 dark:text-zinc-300';
                    let badgeClass = 'text-slate-400 dark:text-zinc-500';

                    if (hasTrades) {
                      if (isProfit) {
                        bgClass = 'bg-emerald-500/10 border-emerald-500/30 dark:bg-emerald-950/20 dark:border-emerald-900/40';
                        textClass = 'text-emerald-600 dark:text-emerald-400 font-black';
                        badgeClass = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
                      } else {
                        bgClass = 'bg-rose-500/10 border-rose-500/30 dark:bg-rose-950/20 dark:border-rose-900/40';
                        textClass = 'text-rose-600 dark:text-rose-400 font-black';
                        badgeClass = 'bg-rose-500/10 text-rose-600 dark:text-rose-400';
                      }
                    }

                    return (
                      <div 
                        key={`day-${day}`} 
                        onClick={() => {
                          if (hasTrades && onDayClick) {
                            onDayClick(details.dateString);
                          }
                        }}
                        className={`border ${bgClass} h-24 p-2 rounded-xl flex flex-col justify-between transition-all hover:scale-[1.02] hover:shadow-sm ${hasTrades ? 'cursor-pointer hover:border-indigo-500/50' : ''}`}
                      >
                        {/* Day Number */}
                        <div className="flex justify-between items-start">
                          <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500">
                            {String(day).padStart(2, '0')}
                          </span>
                          {hasTrades && (
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
                              {details.tradeCount} Trade{details.tradeCount > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>

                        {/* P&L Figure */}
                        {hasTrades ? (
                          <div className="text-right">
                            <p className={`text-sm tracking-tight ${textClass}`}>
                              {formatCompactCurrency(details.pnl)}
                            </p>
                          </div>
                        ) : (
                          <div className="text-right text-[10px] font-medium text-slate-300 dark:text-zinc-700 italic select-none">
                            No Trades
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Far-Right Column: Weekly Total Cell */}
                  <div className={`border h-24 p-2.5 rounded-xl flex flex-col justify-between ${
                    weeklyTradesCount > 0
                      ? weeklyPnl >= 0
                        ? 'bg-emerald-500/20 border-emerald-500/40 dark:bg-emerald-900/20 dark:border-emerald-800/40'
                        : 'bg-rose-500/20 border-rose-500/40 dark:bg-rose-900/20 dark:border-rose-800/40'
                      : 'bg-[#151521] border-[#1e1e2d]'
                  }`}>
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] font-black text-indigo-400 dark:text-indigo-400 uppercase tracking-widest">
                        Week {wIdx + 1}
                      </span>
                      {weeklyTradesCount > 0 && (
                        <span className="text-[8px] font-extrabold px-1 bg-indigo-500/20 text-indigo-400 rounded">
                          {activeDays}d active
                        </span>
                      )}
                    </div>
                    
                    {weeklyTradesCount > 0 ? (
                      <div className="text-right">
                        <p className={`text-sm font-black ${
                          weeklyPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}>
                          {formatCompactCurrency(weeklyPnl)}
                        </p>
                        <p className="text-[8px] text-slate-400 dark:text-zinc-500 font-semibold mt-0.5">
                          {weeklyTradesCount} trades
                        </p>
                      </div>
                    ) : (
                      <div className="text-right text-[9px] font-bold text-slate-400 dark:text-zinc-600 select-none">
                        -
                      </div>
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
