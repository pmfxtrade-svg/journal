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
  Activity,
  Sliders,
  ArrowRight,
  Percent,
  Sparkles,
  Coins,
  Settings,
  X,
  Volume2,
  VolumeX
} from 'lucide-react';
import { Trade } from '../types';

interface RiskAndAlertsProps {
  trades: Trade[];
  activeBalance?: number;
}

// Synthesized Sound Generator using Web Audio API
function playAlertSound(type: 'danger' | 'warning' | 'success') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    if (type === 'danger') {
      // Danger sound: Double beep 880Hz (A5)
      const playBeep = (delay: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.0, ctx.currentTime + delay);
        gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + delay + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.16);
      };
      playBeep(0);
      playBeep(0.18);
    } else if (type === 'warning') {
      // Warning sound: Single warning beep 587.33Hz (D5)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } else if (type === 'success') {
      // Success sound: Arpeggio chord (C5 - E5 - G5 - C6)
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.07);
        gain.gain.setValueAtTime(0.0, ctx.currentTime + index * 0.07);
        gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + index * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + index * 0.07 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.07);
        osc.stop(ctx.currentTime + index * 0.07 + 0.2);
      });
    }
  } catch (error) {
    console.warn("Audio Context failed to play sound: ", error);
  }
}

export default function RiskAndAlerts({ trades, activeBalance }: RiskAndAlertsProps) {
  // 1. Risk Management state
  const [baseRiskPct, setBaseRiskPct] = React.useState<number>(() => {
    const saved = localStorage.getItem('risk_base_pct');
    return saved ? parseFloat(saved) : 1.0;
  });
  const [winMultiplier, setWinMultiplier] = React.useState<number>(() => {
    const saved = localStorage.getItem('risk_win_multiplier');
    return saved ? parseFloat(saved) : 1.5;
  });
  const [riskStyle, setRiskStyle] = React.useState<'constant' | 'consecutive'>(() => {
    return (localStorage.getItem('risk_style') as 'constant' | 'consecutive') || 'consecutive';
  });

  // 2. Customized Discipline & Alerts State
  const [alertDrawdownPct, setAlertDrawdownPct] = React.useState<number>(() => {
    const saved = localStorage.getItem('alert_drawdown_pct');
    return saved ? parseFloat(saved) : 5.0;
  });
  const [alertConsecutiveLosses, setAlertConsecutiveLosses] = React.useState<number>(() => {
    const saved = localStorage.getItem('alert_consecutive_losses');
    return saved ? parseInt(saved) : 2;
  });
  const [alertMaxDailyTrades, setAlertMaxDailyTrades] = React.useState<number>(() => {
    const saved = localStorage.getItem('alert_max_daily_trades');
    return saved ? parseInt(saved) : 4;
  });
  const [soundEnabled, setSoundEnabled] = React.useState<boolean>(() => {
    const saved = localStorage.getItem('alert_sound_enabled');
    return saved ? saved === 'true' : true;
  });
  const [showSettings, setShowSettings] = React.useState<boolean>(false);

  // Persistence Effects
  React.useEffect(() => {
    localStorage.setItem('risk_base_pct', baseRiskPct.toString());
  }, [baseRiskPct]);

  React.useEffect(() => {
    localStorage.setItem('risk_win_multiplier', winMultiplier.toString());
  }, [winMultiplier]);

  React.useEffect(() => {
    localStorage.setItem('risk_style', riskStyle);
  }, [riskStyle]);

  React.useEffect(() => {
    localStorage.setItem('alert_drawdown_pct', alertDrawdownPct.toString());
  }, [alertDrawdownPct]);

  React.useEffect(() => {
    localStorage.setItem('alert_consecutive_losses', alertConsecutiveLosses.toString());
  }, [alertConsecutiveLosses]);

  React.useEffect(() => {
    localStorage.setItem('alert_max_daily_trades', alertMaxDailyTrades.toString());
  }, [alertMaxDailyTrades]);

  React.useEffect(() => {
    localStorage.setItem('alert_sound_enabled', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  const closedTrades = trades.filter((t) => t.status === 'CLOSED');
  const openTrades = trades.filter((t) => t.status === 'OPEN');

  // Find the last closed trade chronologically
  const sortedClosedTrades = [...closedTrades].sort((a, b) => {
    const timeA = new Date(a.createdAt || a.date).getTime();
    const timeB = new Date(b.createdAt || b.date).getTime();
    return timeB - timeA; // most recent first
  });
  const lastTrade = sortedClosedTrades[0];
  const lastTradeIsWin = lastTrade ? lastTrade.pnl > 0 : null;

  // Next trade risk calculations
  let nextRiskPct = baseRiskPct;
  if (riskStyle === 'consecutive') {
    if (lastTradeIsWin === true) {
      nextRiskPct = baseRiskPct * winMultiplier;
    }
  }

  const balance = activeBalance || 10000;
  const nextRiskAmount = (balance * nextRiskPct) / 100;

  // --- RISK CALCULATIONS ---
  const wins = closedTrades.filter((t) => t.pnl > 0);
  const losses = closedTrades.filter((t) => t.pnl < 0);
  
  const avgWin = wins.length > 0 ? wins.reduce((acc, t) => acc + t.pnl, 0) / wins.length : 0;
  const avgLoss = losses.length > 0 ? Math.abs(losses.reduce((acc, t) => acc + t.pnl, 0) / losses.length) : 0;
  
  const payoffRatio = avgLoss > 0 ? avgWin / avgLoss : avgWin > 0 ? 2.5 : 0;
  
  // Total exposure estimate
  const totalOpenPositionValue = openTrades.reduce((acc, t) => acc + (t.entryPrice * t.quantity), 0);

  // Reconstruct equity curve to find Peak Balance and current Max Drawdown
  const chronologicalClosed = [...closedTrades].sort((a, b) => {
    const timeA = new Date(a.createdAt || a.date).getTime();
    const timeB = new Date(b.createdAt || b.date).getTime();
    return timeA - timeB;
  });

  const totalClosedPnl = chronologicalClosed.reduce((sum, t) => sum + t.pnl, 0);
  const startingBalance = balance - totalClosedPnl;
  
  let tempBal = startingBalance;
  let peakBal = startingBalance;
  chronologicalClosed.forEach(t => {
    tempBal += t.pnl;
    if (tempBal > peakBal) {
      peakBal = tempBal;
    }
  });

  const currentDrawdownAmount = peakBal > balance ? peakBal - balance : 0;
  const currentDrawdownPct = peakBal > 0 ? (currentDrawdownAmount / peakBal) * 100 : 0;

  // Consecutive losses calculation
  let consecutiveLossesCount = 0;
  for (const t of sortedClosedTrades) {
    if (t.pnl < 0) {
      consecutiveLossesCount++;
    } else if (t.pnl > 0) {
      break; // stop counting streak at first win
    }
  }

  // Count trades for today (local date string)
  const todayStr = new Date().toISOString().split('T')[0];
  const tradesTodayCount = trades.filter(t => t.date === todayStr).length;

  // --- ALERTS GENERATOR ---
  const alerts: { type: 'danger' | 'warning' | 'info' | 'success'; message: string; subtext?: string }[] = [];

  // 1. Customized Max Drawdown Limit Alert (High Priority)
  if (currentDrawdownPct >= alertDrawdownPct) {
    alerts.push({
      type: 'danger',
      message: `دراودان حساب بالا است (${currentDrawdownPct.toFixed(1)}%)`,
      subtext: `حساب شما بیش از حد مجاز تنظیم شده (${alertDrawdownPct}٪) افت کرده است. برای محافظت از سرمایه، فوراً ترید را متوقف کرده یا حجم را به حداقل برسانید!`
    });
  }

  // 2. Pre-drawdown threshold safeguard calculation (سپر محافظتی قبل از نقض قوانین)
  // For example, if configured drawdown limit is 5%, when it reaches e.g. 3.5% or 4.0% (within 1.5% from the limit),
  // warn the user that they can at most risk the remaining drawdown space before hitting the hard ceiling.
  const isNearDrawdown = currentDrawdownPct >= (alertDrawdownPct - 1.5) && currentDrawdownPct < alertDrawdownPct;
  if (isNearDrawdown) {
    const remainingDrawdownPct = alertDrawdownPct - currentDrawdownPct;
    const remainingRoomAmount = (peakBal * alertDrawdownPct / 100) - currentDrawdownAmount;
    // Next trade risk should be limited to the remaining room to prevent crossing the threshold
    const maxSafeRiskPct = Math.max(0.1, (remainingRoomAmount / balance) * 100);

    alerts.push({
      type: 'warning',
      message: `سپر محافظتی: در آستانه دراودان حساب (${currentDrawdownPct.toFixed(1)}%)`,
      subtext: `دراودان حساب شما به حد آستانه (${alertDrawdownPct}٪) بسیار نزدیک است. در ترید بعدی حداکثر مجاز به ریسک ${maxSafeRiskPct.toFixed(2)}٪ (${remainingRoomAmount.toFixed(0)} دلار) هستید تا از قوانین انضباطی تخطی نکنید!`
    });
  }

  // 3. Customized Consecutive Losses Alert
  if (consecutiveLossesCount >= alertConsecutiveLosses) {
    alerts.push({
      type: 'danger',
      message: `${consecutiveLossesCount} ضرر پیاپی (برخورد به استاپ لاس)`,
      subtext: `شما به حد مجاز ضررهای پیاپی (${alertConsecutiveLosses} معامله) رسیده‌اید. برای حفظ روحیه و تمرکز، حتماً یک استراحت کوتاه داشته باشید و ترید بعدی را با حجم کم شروع کنید.`
    });
  }

  // 4. Customized Daily Trades Limit Alert
  if (tradesTodayCount >= alertMaxDailyTrades) {
    alerts.push({
      type: 'warning',
      message: `محدودیت تعداد معاملات روزانه (${tradesTodayCount}/${alertMaxDailyTrades})`,
      subtext: `امروز تعداد ${tradesTodayCount} ترید ثبت کرده‌اید. توصیه می‌شود برای دوری از معامله هیجانی (Revenge trading) دست نگه دارید.`
    });
  }

  // 5. Missing Stop Loss Warning (Critical)
  const openTradesWithoutSl = openTrades.filter(t => !t.stopLoss);
  if (openTradesWithoutSl.length > 0) {
    alerts.push({
      type: 'danger',
      message: `ترید بدون حد ضرر (No Stop Loss)`,
      subtext: `پوزیشن‌های فعال (${openTradesWithoutSl.map(t => t.symbol).join(', ')}) فاقد حد ضرر هستند. فوراً استاپ لاس را وارد کنید تا ریسک کل حساب بالا نرود!`
    });
  }

  // 6. High exposure check
  if (openTrades.length >= 3) {
    alerts.push({
      type: 'warning',
      message: `ریسک بالا: پوزیشن‌های متعدد فعال`,
      subtext: `شما ${openTrades.length} معامله باز همزمان دارید. تمرکز روی تک تریدها بازدهی بسیار بالاتری دارد.`
    });
  }

  // 7. Low payoff ratio
  if (closedTrades.length >= 3 && payoffRatio < 1.2 && currentDrawdownPct < alertDrawdownPct) {
    alerts.push({
      type: 'warning',
      message: `ریسک به ریوارد ضعیف (Low Payoff)`,
      subtext: `میانگین سودهای شما بسیار نزدیک به میانگین ضررها است (نسبت: ${payoffRatio.toFixed(2)}). معاملات خود را با ریوارد حداقل ۱:۲ مدیریت کنید.`
    });
  }

  // If no alerts generated, add standard healthy indicators
  if (alerts.length === 0) {
    alerts.push({
      type: 'success',
      message: `تمام پارامترهای معاملاتی در وضعیت سبز قرار دارند`,
      subtext: `هیچ تداخلی با قوانین انضباطی شخصی شما وجود ندارد. به همین روند حرفه‌ای ادامه دهید.`
    });
  }

  // Sound player effect on alerts update
  const prevAlertsCountRef = React.useRef<number>(0);
  const dangerAlertsCount = alerts.filter(a => a.type === 'danger').length;
  const warningAlertsCount = alerts.filter(a => a.type === 'warning').length;

  React.useEffect(() => {
    // Only play if alerts count or priority count changes to avoid repetitive sounds on standard re-renders
    const currentCount = dangerAlertsCount + warningAlertsCount;
    if (soundEnabled && currentCount > prevAlertsCountRef.current && currentCount > 0) {
      const soundType = dangerAlertsCount > 0 ? 'danger' : 'warning';
      playAlertSound(soundType);
    }
    prevAlertsCountRef.current = currentCount;
  }, [dangerAlertsCount, warningAlertsCount, soundEnabled]);

  // Handle manual test play
  const testSound = (soundType: 'danger' | 'warning' | 'success') => {
    playAlertSound(soundType);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
      
      {/* 1. Risk Management Card */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm flex flex-col justify-between transition-colors">
        <div>
          {/* Card Header */}
          <div className="flex items-center justify-between mb-4 border-b border-slate-50 dark:border-zinc-800/50 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-500 animate-pulse" />
              <h4 className="text-sm sm:text-base font-black text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                Risk Management & Advisor
              </h4>
            </div>
            <span className="text-xs sm:text-sm bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 px-3 py-1 rounded-xl font-black tracking-wider font-mono">
              Bal: ${balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>

          <div className="space-y-4">
            {/* Strategy Segmented Tab Control */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100/70 dark:bg-zinc-800/50 rounded-xl">
              <button
                type="button"
                onClick={() => setRiskStyle('consecutive')}
                className={`py-2 text-xs sm:text-sm font-black rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  riskStyle === 'consecutive'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                ریسک متوالی (Streak Risk)
              </button>
              <button
                type="button"
                onClick={() => setRiskStyle('constant')}
                className={`py-2 text-xs sm:text-sm font-black rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  riskStyle === 'constant'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <Percent className="w-4 h-4" />
                ریسک ثابت (Constant)
              </button>
            </div>

            {/* Graphical Dynamic Diagram (توالی ریسک معامله قبلی به بعدی) */}
            <div className="bg-slate-50/50 dark:bg-zinc-900/40 border border-slate-100 dark:border-zinc-800/40 p-4 rounded-xl flex items-center justify-between gap-2">
              {/* Left side: Previous Trade */}
              <div className="flex flex-col items-center flex-1 text-center">
                <span className="text-[11px] sm:text-xs text-slate-400 dark:text-zinc-500 font-bold mb-1.5 uppercase tracking-wide">
                  معامله قبلی (Last Trade)
                </span>
                {lastTrade ? (
                  <div className="flex flex-col items-center">
                    {lastTradeIsWin ? (
                      <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-black text-xs sm:text-sm">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                        <span>سود (Win / TP)</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-black text-xs sm:text-sm">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                        <span>ضرر (Loss / SL)</span>
                      </div>
                    )}
                    <span className={`text-sm sm:text-base font-mono font-black mt-1 ${lastTradeIsWin ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {lastTradeIsWin ? '+' : '-'}${Math.abs(lastTrade.pnl).toFixed(1)}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <span className="text-slate-400 dark:text-zinc-500 text-xs sm:text-sm font-semibold">بدون معامله</span>
                    <span className="text-xs text-slate-400 dark:text-zinc-600 font-mono mt-0.5">-</span>
                  </div>
                )}
              </div>

              {/* Center: Dynamic Connector Arrow */}
              <div className="flex flex-col items-center px-2 shrink-0">
                {riskStyle === 'consecutive' ? (
                  <div className="flex flex-col items-center">
                    <span className={`text-[11px] sm:text-xs font-black tracking-tight px-2.5 py-1 rounded-full ${
                      lastTradeIsWin 
                        ? 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400' 
                        : 'bg-slate-100 text-slate-400 dark:bg-zinc-800'
                    }`}>
                      {lastTradeIsWin ? `×${winMultiplier}` : '1.0x'}
                    </span>
                    <ArrowRight className={`w-5 h-5 my-1 ${
                      lastTradeIsWin ? 'text-emerald-500 animate-pulse' : 'text-slate-300 dark:text-zinc-700'
                    }`} />
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <span className="text-[11px] sm:text-xs font-bold text-slate-400 dark:text-zinc-500 px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-850">
                      ثابت
                    </span>
                    <ArrowRight className="w-5 h-5 my-1 text-slate-300 dark:text-zinc-700" />
                  </div>
                )}
              </div>

              {/* Right side: Next Recommended Risk */}
              <div className="flex flex-col items-center flex-1 text-center bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-500/15 p-2.5 rounded-lg">
                <span className="text-[11px] sm:text-xs text-indigo-500 dark:text-indigo-400 font-bold mb-1 uppercase tracking-wide">
                  پیشنهاد ریسک بعدی
                </span>
                <span className="text-xl sm:text-2xl lg:text-3xl font-black text-indigo-600 dark:text-indigo-400 leading-tight font-mono">
                  {nextRiskPct.toFixed(2)}%
                </span>
                <span className="text-sm sm:text-base font-mono font-black text-slate-800 dark:text-zinc-100 mt-1">
                  ${nextRiskAmount.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
              </div>
            </div>

            {/* Settings Controls (تنظیمات دستی ریسک و ضریب) */}
            <div className="grid grid-cols-2 gap-6 border-t border-b border-slate-100 dark:border-zinc-800/50 py-3">
              {/* Column 1: Base Risk % */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-tight">
                    ریسک پایه (Base Risk)
                  </span>
                  <span className="text-sm sm:text-base font-mono font-black text-slate-800 dark:text-zinc-200">
                    {baseRiskPct.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBaseRiskPct(prev => Math.max(0.1, parseFloat((prev - 0.1).toFixed(1))))}
                    className="w-7 h-7 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded flex items-center justify-center font-black text-sm select-none cursor-pointer transition-colors"
                  >
                    -
                  </button>
                  <div className="flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden relative">
                    <div 
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${(baseRiskPct / 5) * 100}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setBaseRiskPct(prev => Math.min(5.0, parseFloat((prev + 0.1).toFixed(1))))}
                    className="w-7 h-7 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded flex items-center justify-center font-black text-sm select-none cursor-pointer transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Column 2: Win Multiplier */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-tight">
                    ضریب سود (Multiplier)
                  </span>
                  <span className="text-sm sm:text-base font-mono font-black text-slate-800 dark:text-zinc-200">
                    {winMultiplier.toFixed(1)}x
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={riskStyle === 'constant'}
                    onClick={() => setWinMultiplier(prev => Math.max(1.0, parseFloat((prev - 0.1).toFixed(1))))}
                    className="w-7 h-7 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded flex items-center justify-center font-black text-sm select-none disabled:opacity-30 cursor-pointer transition-colors"
                  >
                    -
                  </button>
                  <div className="flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden relative">
                    <div 
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${((winMultiplier - 1) / 2) * 100}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={riskStyle === 'constant'}
                    onClick={() => setWinMultiplier(prev => Math.min(3.0, parseFloat((prev + 0.1).toFixed(1))))}
                    className="w-7 h-7 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded flex items-center justify-center font-black text-sm select-none disabled:opacity-30 cursor-pointer transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Summary Stats row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 dark:bg-zinc-850/20 px-3 py-2 rounded-xl border border-slate-100/50 dark:border-zinc-800/30 text-left">
                <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-bold uppercase tracking-wider block">Payoff Ratio</span>
                <span className="text-sm sm:text-base font-black text-slate-800 dark:text-zinc-100 block mt-0.5 font-mono">
                  {payoffRatio > 0 ? payoffRatio.toFixed(2) : 'N/A'}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-850/20 px-3 py-2 rounded-xl border border-slate-100/50 dark:border-zinc-800/30 text-left">
                <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-bold uppercase tracking-wider block">Open Exposure</span>
                <span className="text-sm sm:text-base font-black text-slate-800 dark:text-zinc-100 block mt-0.5 font-mono">
                  ${totalOpenPositionValue.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </span>
              </div>
            </div>

            {/* Quick Helper Tip */}
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 leading-normal bg-indigo-500/5 p-2.5 rounded-lg border border-indigo-500/10 text-left font-semibold">
              💡 <span className="font-black text-indigo-500 dark:text-indigo-400">سیستم مدیریت ریسک:</span>{' '}
              {riskStyle === 'consecutive' 
                ? `در صورت سود بودن ترید قبلی، ریسک ترید جدید با ضریب ${winMultiplier}x به ${nextRiskPct.toFixed(1)}% افزایش پیدا می‌کند.`
                : `در تمام شرایط، ریسک ثابت ${baseRiskPct}% از کل سرمایه (${nextRiskAmount.toFixed(0)} دلار) برای ترید بعدی پیشنهاد می‌شود.`}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Alerts & Warnings Card */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm flex flex-col justify-between transition-colors relative overflow-hidden">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between mb-4 border-b border-slate-50 dark:border-zinc-800/50 pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              <h4 className="text-sm sm:text-base font-black text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                Discipline & Alerts (قوانین انضباطی)
              </h4>
            </div>
            
            <div className="flex items-center gap-2">
              {/* Audio Alarm Toggle */}
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-all cursor-pointer ${
                  soundEnabled ? 'text-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20' : 'text-slate-400 bg-slate-50 dark:bg-zinc-800/40'
                }`}
                title={soundEnabled ? 'صدا روشن' : 'بدون صدا'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4 animate-bounce" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <span className="text-xs font-black text-rose-500 bg-rose-500/10 px-2.5 py-1 rounded-lg uppercase tracking-wider">
                {alerts.length} هشدار
              </span>

              <button
                type="button"
                onClick={() => setShowSettings(!showSettings)}
                className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors text-slate-600 dark:text-zinc-300 cursor-pointer ${
                  showSettings ? 'text-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20' : ''
                }`}
                title="Alert Settings (تنظیمات قوانین)"
              >
                <Sliders className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Conditional View: Alert List vs Alert Rule Settings */}
          {showSettings ? (
            <div className="space-y-4 pr-1 min-h-[280px] flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs sm:text-sm font-black text-indigo-500 uppercase tracking-wide">تنظیم قوانین و هشدارهای شخصی</span>
                  <button 
                    type="button" 
                    onClick={() => setShowSettings(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> بستن تنظیمات
                  </button>
                </div>

                {/* Sound Test Panel */}
                <div className="p-3 bg-slate-50 dark:bg-zinc-850/20 rounded-xl border border-slate-100/50 dark:border-zinc-800/30 flex items-center justify-between" dir="rtl">
                  <span className="text-xs font-bold text-slate-600 dark:text-zinc-400">تست صدای آلارم:</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => testSound('success')}
                      className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-lg cursor-pointer"
                    >
                      موفق
                    </button>
                    <button
                      type="button"
                      onClick={() => testSound('warning')}
                      className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold rounded-lg cursor-pointer"
                    >
                      اخطار
                    </button>
                    <button
                      type="button"
                      onClick={() => testSound('danger')}
                      className="px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-lg cursor-pointer"
                    >
                      خطر
                    </button>
                  </div>
                </div>

                {/* Drawdown Rule Setting */}
                <div className="space-y-2 bg-slate-50 dark:bg-zinc-850/20 p-3 rounded-xl border border-slate-100/50 dark:border-zinc-800/30">
                  <div className="flex justify-between items-center" dir="rtl">
                    <label className="text-xs font-extrabold text-slate-700 dark:text-zinc-300">
                      حداکثر افت سرمایه مجاز حساب (Max Drawdown)
                    </label>
                    <span className="text-sm font-black text-rose-500 font-mono">{alertDrawdownPct}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="range" 
                      min="1" 
                      max="20" 
                      step="0.5"
                      value={alertDrawdownPct}
                      onChange={(e) => setAlertDrawdownPct(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 text-right" dir="rtl">
                    اگر دراودان شما به این درصد برسد آلارم قرمز فعال شده و ۱.۵٪ مانده به آن، سپر محافظتی هشدار می‌دهد.
                  </p>
                </div>

                {/* Consecutive Loss Rule Setting */}
                <div className="space-y-2 bg-slate-50 dark:bg-zinc-850/20 p-3 rounded-xl border border-slate-100/50 dark:border-zinc-800/30">
                  <div className="flex justify-between items-center" dir="rtl">
                    <label className="text-xs font-extrabold text-slate-700 dark:text-zinc-300">
                      حداکثر استاپ‌لاس‌های پیاپی مجاز (Consecutive Losses)
                    </label>
                    <span className="text-sm font-black text-rose-500 font-mono">{alertConsecutiveLosses} ترید</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="range" 
                      min="1" 
                      max="5" 
                      step="1"
                      value={alertConsecutiveLosses}
                      onChange={(e) => setAlertConsecutiveLosses(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 text-right" dir="rtl">
                    آستانه ضرر مداوم برای توقف یا کاهش حجم ترید در معاملات بعدی.
                  </p>
                </div>

                {/* Daily Trades Limit Setting */}
                <div className="space-y-2 bg-slate-50 dark:bg-zinc-850/20 p-3 rounded-xl border border-slate-100/50 dark:border-zinc-800/30">
                  <div className="flex justify-between items-center" dir="rtl">
                    <label className="text-xs font-extrabold text-slate-700 dark:text-zinc-300">
                      حداکثر تعداد ترید روزانه مجاز (Max Daily Trades)
                    </label>
                    <span className="text-sm font-black text-rose-500 font-mono">{alertMaxDailyTrades} ترید</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="range" 
                      min="1" 
                      max="10" 
                      step="1"
                      value={alertMaxDailyTrades}
                      onChange={(e) => setAlertMaxDailyTrades(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 text-right" dir="rtl">
                    جلوگیری از رفتارهای پرخاشگرانه و تریدهای احساسی پی‌درپی.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  testSound('success');
                }}
                className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs sm:text-sm font-black rounded-lg transition-colors cursor-pointer text-center"
              >
                ذخیره و اعمال قوانین
              </button>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
              {alerts.map((alert, idx) => {
                const isDanger = alert.type === 'danger';
                const isWarning = alert.type === 'warning';
                const isSuccess = alert.type === 'success';

                return (
                  <div 
                    key={idx}
                    className={`p-4 rounded-xl border flex gap-3 items-start transition-all text-left ${
                      isDanger 
                        ? 'bg-rose-50/50 dark:bg-rose-950/10 border-rose-200/50 dark:border-rose-900/30' 
                        : isWarning
                          ? 'bg-amber-50/50 dark:bg-amber-950/10 border-amber-200/50 dark:border-amber-900/30'
                          : 'bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-200/50 dark:border-emerald-900/30'
                    }`}
                  >
                    <div className="mt-1 shrink-0">
                      {isDanger && <Flame className="w-5 h-5 text-rose-500 animate-pulse" />}
                      {isWarning && <AlertTriangle className="w-5 h-5 text-amber-500" />}
                      {isSuccess && <CheckCircle className="w-5 h-5 text-emerald-500" />}
                    </div>
                    <div className="space-y-1 text-left w-full animate-fadeIn" dir="rtl">
                      <p className={`text-xs sm:text-sm md:text-base font-black uppercase tracking-wider text-right ${
                        isDanger ? 'text-rose-700 dark:text-rose-400' : isWarning ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}>
                        {alert.message}
                      </p>
                      {alert.subtext && (
                        <p className="text-[11px] sm:text-xs md:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed font-bold text-right mt-1">
                          {alert.subtext}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
