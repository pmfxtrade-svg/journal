import React, { useState } from 'react';
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  Trash2, 
  Image as ImageIcon, 
  Eye,
  AlertCircle,
  LayoutGrid,
  List,
  BookOpen,
  Copy,
  Sparkles,
  Edit,
  Search,
  SlidersHorizontal,
  X,
  Filter,
  Calendar,
  DollarSign,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import { Trade } from '../types';
import SafeImage from './SafeImage';
import { TradingAccount } from './AccountsSidebar';
import TradeDetailModal from './TradeDetailModal';

interface TradesTableProps {
  trades: Trade[];
  onDeleteTrade: (id: string) => void;
  onEditTrade: (trade: Trade) => void;
  accounts: TradingAccount[];
}

export default function TradesTable({ trades, onDeleteTrade, onEditTrade, accounts }: TradesTableProps) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selectedDetailTrade, setSelectedDetailTrade] = useState<Trade | null>(null);
  const [copiedState, setCopiedState] = useState<Record<string, 'ChatGPT' | 'Claude' | 'Gemini' | null>>({});

  // Search & filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRange, setDateRange] = useState<'all' | '7' | '30' | '90' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [outcome, setOutcome] = useState<'all' | 'profit' | 'loss'>('all');
  const [direction, setDirection] = useState<'all' | 'buy' | 'sell'>('all');
  const [minPnl, setMinPnl] = useState('');
  const [maxPnl, setMaxPnl] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleResetFilters = () => {
    setSearchQuery('');
    setDateRange('all');
    setStartDate('');
    setEndDate('');
    setOutcome('all');
    setDirection('all');
    setMinPnl('');
    setMaxPnl('');
    setMinPrice('');
    setMaxPrice('');
  };

  const hasActiveFilters = 
    searchQuery !== '' ||
    dateRange !== 'all' ||
    outcome !== 'all' ||
    direction !== 'all' ||
    minPnl !== '' ||
    maxPnl !== '' ||
    minPrice !== '' ||
    maxPrice !== '';

  // We only show CLOSED trades as requested ("Open Positions" is removed)
  const baseClosedTrades = trades.filter((t) => t.status === 'CLOSED');

  // Filter trades based on user parameters
  const filteredTrades = baseClosedTrades.filter((t) => {
    // 1. Search Query (Symbol, notes, direction, account name)
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const symbolMatch = t.symbol.toLowerCase().includes(q);
      const notesMatch = t.notes ? t.notes.toLowerCase().includes(q) : false;
      const directionMatch = t.direction.toLowerCase().includes(q) || (t.direction === 'BUY' ? 'long' : 'short').includes(q);
      
      const accName = accounts.find(a => a.id === t.accountId)?.name || '';
      const accountMatch = accName.toLowerCase().includes(q);

      if (!symbolMatch && !notesMatch && !directionMatch && !accountMatch) {
        return false;
      }
    }

    // 2. Date Range Filter
    if (dateRange !== 'all') {
      const tDate = new Date(t.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      tDate.setHours(0, 0, 0, 0);

      if (dateRange === '7') {
        const sevenDaysAgo = new Date(today);
        sevenDaysAgo.setDate(today.getDate() - 7);
        if (tDate < sevenDaysAgo) return false;
      } else if (dateRange === '30') {
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(today.getDate() - 30);
        if (tDate < thirtyDaysAgo) return false;
      } else if (dateRange === '90') {
        const ninetyDaysAgo = new Date(today);
        ninetyDaysAgo.setDate(today.getDate() - 90);
        if (tDate < ninetyDaysAgo) return false;
      } else if (dateRange === 'custom') {
        if (startDate) {
          const sDate = new Date(startDate);
          sDate.setHours(0, 0, 0, 0);
          if (tDate < sDate) return false;
        }
        if (endDate) {
          const eDate = new Date(endDate);
          eDate.setHours(0, 0, 0, 0);
          if (tDate > eDate) return false;
        }
      }
    }

    // 3. Outcome (Profit vs Loss)
    if (outcome !== 'all') {
      if (outcome === 'profit' && t.pnl < 0) return false;
      if (outcome === 'loss' && t.pnl >= 0) return false;
    }

    // 4. Direction (Buy vs Sell)
    if (direction !== 'all') {
      if (direction === 'buy' && t.direction !== 'BUY') return false;
      if (direction === 'sell' && t.direction !== 'SELL') return false;
    }

    // 5. Min/Max P&L
    if (minPnl !== '') {
      const val = parseFloat(minPnl);
      if (!isNaN(val) && t.pnl < val) return false;
    }
    if (maxPnl !== '') {
      const val = parseFloat(maxPnl);
      if (!isNaN(val) && t.pnl > val) return false;
    }

    // 6. Min/Max Price
    if (minPrice !== '') {
      const val = parseFloat(minPrice);
      if (!isNaN(val) && t.entryPrice < val) return false;
    }
    if (maxPrice !== '') {
      const val = parseFloat(maxPrice);
      if (!isNaN(val) && t.entryPrice > val) return false;
    }

    return true;
  });

  // Sort trades so latest are at the top
  const sortedTrades = [...filteredTrades].sort(
    (a, b) => new Date(`${b.date}T${b.time || '00:00'}`).getTime() - new Date(`${a.date}T${a.time || '00:00'}`).getTime()
  );

  const handleDeleteClick = (trade: Trade) => {
    const isConfirmed = window.confirm(
      `Are you sure you want to delete the trade for ${trade.symbol} on ${trade.date}? This trade will be permanently erased.`
    );
    if (isConfirmed) {
      onDeleteTrade(trade.id);
    }
  };

  const handleCopyPrompt = (trade: Trade, aiName: 'ChatGPT' | 'Claude' | 'Gemini') => {
    const isBuy = trade.direction === 'BUY';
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
      setCopiedState(prev => ({ ...prev, [trade.id]: aiName }));
      setTimeout(() => {
        setCopiedState(prev => ({ ...prev, [trade.id]: null }));
      }, 2500);
    });
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <div id="trades-table-view" className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-100 dark:border-zinc-800/80 shadow-sm overflow-hidden transition-colors">
      
      {/* Header bar with View Mode Switcher */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50 dark:border-zinc-800/80 bg-slate-50/20 dark:bg-zinc-950/20">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100">
            Trades Journal Log
          </h3>
          <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/20 px-2.5 py-0.5 rounded-full">
            {filteredTrades.length} Trades
          </span>
        </div>

        {/* View Switcher buttons */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800/80 p-1 rounded-xl">
          <button
            id="view-mode-table-btn"
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300'
            }`}
            title="Table View"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            id="view-mode-grid-btn"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300'
            }`}
            title="Grid View"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Real-time Search and Advanced Filtering Section */}
      <div className="border-b border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 p-4 transition-all">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          
          {/* Real-time Search Input */}
          <div className="relative flex-1 max-w-lg">
            <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400 dark:text-zinc-500">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نماد، یادداشت، جهت یا حساب... (Search symbol, notes, etc)"
              dir="rtl"
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all text-right"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Date Filters and Control Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Quick Date Select */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-850 border border-slate-200 dark:border-zinc-700 px-3 py-1.5 rounded-xl text-xs text-slate-600 dark:text-zinc-300">
              <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
              <select
                value={dateRange}
                onChange={(e: any) => setDateRange(e.target.value)}
                className="bg-transparent border-none outline-none font-semibold cursor-pointer text-xs text-slate-700 dark:text-zinc-200"
                dir="rtl"
              >
                <option value="all">همه زمان‌ها (All Time)</option>
                <option value="7">۷ روز اخیر (7 Days)</option>
                <option value="30">۳۰ روز اخیر (30 Days)</option>
                <option value="90">۹۰ روز اخیر (90 Days)</option>
                <option value="custom">بازه دلخواه... (Custom)</option>
              </select>
            </div>

            {/* Advanced Filters Toggle */}
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer select-none active:scale-95 ${
                showAdvanced || hasActiveFilters
                  ? 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400'
                  : 'bg-white dark:bg-zinc-850 border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-55/40'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>فیلترهای پیشرفته (Filters)</span>
              {hasActiveFilters && (
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
              )}
            </button>

            {/* Clear All Filters */}
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-500 bg-rose-50 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-all cursor-pointer select-none"
                title="Reset Filters"
              >
                <X className="w-3.5 h-3.5" />
                <span>پاک کردن فیلترها</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Advanced Filters Drawer */}
        {showAdvanced && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" dir="rtl">
            
            {/* Filter Outcome */}
            <div className="space-y-1.5 text-right">
              <label className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">وضعیت ترید (Outcome)</label>
              <div className="flex rounded-xl bg-slate-100 dark:bg-zinc-800 p-1">
                {(['all', 'profit', 'loss'] as const).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setOutcome(opt)}
                    className={`flex-1 py-1 text-center rounded-lg text-xs font-bold transition-all cursor-pointer select-none ${
                      outcome === opt
                        ? 'bg-white dark:bg-zinc-700 text-slate-800 dark:text-zinc-100 shadow-sm'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
                    }`}
                  >
                    {opt === 'all' ? 'همه' : opt === 'profit' ? 'فقط سود' : 'فقط ضرر'}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Direction */}
            <div className="space-y-1.5 text-right">
              <label className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">جهت معامله (Direction)</label>
              <div className="flex rounded-xl bg-slate-100 dark:bg-zinc-800 p-1">
                {(['all', 'buy', 'sell'] as const).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setDirection(opt)}
                    className={`flex-1 py-1 text-center rounded-lg text-xs font-bold transition-all cursor-pointer select-none ${
                      direction === opt
                        ? 'bg-white dark:bg-zinc-700 text-slate-800 dark:text-zinc-100 shadow-sm'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
                    }`}
                  >
                    {opt === 'all' ? 'همه' : opt === 'buy' ? 'خرید (BUY)' : 'فروش (SELL)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter PnL Range */}
            <div className="space-y-1.5 text-right">
              <label className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">محدوده سود/زیان (P&L Range)</label>
              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  placeholder="حداقل (Min)"
                  value={minPnl}
                  onChange={(e) => setMinPnl(e.target.value)}
                  className="w-full text-center px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <span className="text-slate-300 dark:text-zinc-750 font-bold">تا</span>
                <input
                  type="number"
                  placeholder="حداکثر (Max)"
                  value={maxPnl}
                  onChange={(e) => setMaxPnl(e.target.value)}
                  className="w-full text-center px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Filter Entry Price Range */}
            <div className="space-y-1.5 text-right">
              <label className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">قیمت ورود (Price Range)</label>
              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  placeholder="حداقل قیمت"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full text-center px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <span className="text-slate-300 dark:text-zinc-750 font-bold">تا</span>
                <input
                  type="number"
                  placeholder="حداکثر قیمت"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full text-center px-2 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Dynamic Custom Date Picker Fields */}
            {dateRange === 'custom' && (
              <div className="col-span-full mt-2 pt-3 border-t border-dashed border-slate-100 dark:border-zinc-800/60 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 text-right">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">از تاریخ شروع (From Date)</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5 text-right">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">تا تاریخ پایان (To Date)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Conditional rendering based on viewMode */}
      {viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-zinc-850/40 text-[11px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider border-b border-slate-100 dark:border-zinc-800/60">
                <th className="px-6 py-3.5 text-center">Trade #</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Symbol</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5 text-right">Entry Price</th>
                <th className="px-6 py-3.5 text-right">Exit Price</th>
                <th className="px-6 py-3.5 text-right">Qty</th>
                <th className="px-6 py-3.5 text-right">Net P&L</th>
                <th className="px-6 py-3.5">Charts / AI Connect</th>
                <th className="px-6 py-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50 text-xs text-slate-700 dark:text-zinc-300 font-medium">
              {sortedTrades.length > 0 ? (
                sortedTrades.map((trade, idx) => {
                  const isBuy = trade.direction === 'BUY';
                  const isProfit = trade.pnl >= 0;
                  // Sequential trade number (chronological)
                  const tradeNumber = sortedTrades.length - idx;

                  return (
                    <tr 
                      key={trade.id} 
                      onClick={() => setSelectedDetailTrade(trade)}
                      className="hover:bg-slate-50/30 dark:hover:bg-zinc-850/10 transition-colors cursor-pointer"
                    >
                      {/* Trade Number */}
                      <td className="px-6 py-4 text-center font-extrabold text-slate-400 dark:text-zinc-500">
                        #{tradeNumber}
                      </td>

                      {/* Date */}
                      <td className="px-6 py-4 font-semibold whitespace-nowrap">
                        <div>
                          <p className="text-slate-800 dark:text-zinc-100">{trade.date}</p>
                          <p className="text-[10px] text-slate-400 dark:text-zinc-500">{trade.time || '10:00'}</p>
                        </div>
                      </td>

                      {/* Symbol */}
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white whitespace-nowrap uppercase">
                        {trade.symbol}
                      </td>

                      {/* Direction */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isBuy
                            ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400'
                        }`}>
                          {isBuy ? (
                            <>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>BUY / LONG</span>
                            </>
                          ) : (
                            <>
                              <ArrowDownRight className="w-3.5 h-3.5" />
                              <span>SELL / SHORT</span>
                            </>
                          )}
                        </span>
                      </td>

                      {/* Entry Price */}
                      <td className="px-6 py-4 text-right font-bold whitespace-nowrap text-slate-800 dark:text-zinc-200">
                        ${trade.entryPrice.toLocaleString()}
                      </td>

                      {/* Exit Price */}
                      <td className="px-6 py-4 text-right font-bold whitespace-nowrap text-slate-800 dark:text-zinc-200">
                        ${trade.exitPrice.toLocaleString()}
                      </td>

                      {/* Quantity */}
                      <td className="px-6 py-4 text-right font-semibold whitespace-nowrap text-slate-400 dark:text-zinc-400">
                        {trade.quantity.toLocaleString()}
                      </td>

                      {/* Net P&L */}
                      <td className={`px-6 py-4 text-right font-extrabold whitespace-nowrap text-sm ${
                        isProfit ? 'text-emerald-500' : 'text-rose-500'
                      }`}>
                        {formatCurrency(trade.pnl)}
                      </td>

                      {/* Charts and AI Buttons */}
                      <td className="px-6 py-4 max-w-sm">
                        <div className="flex flex-col gap-1.5">
                          {trade.notes ? (
                            <p className="text-[11px] text-slate-550 dark:text-zinc-400 font-semibold line-clamp-1 truncate" title={trade.notes}>
                              {trade.notes}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-300 dark:text-zinc-600 italic">No technical notes logged.</p>
                          )}
                          
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(trade.chartUrl || trade.chartUrl2) && (
                              <div className="flex items-center gap-1 mr-1">
                                <span className="text-[9px] font-bold text-indigo-500 bg-indigo-50 dark:bg-indigo-950/20 px-1.5 py-0.5 rounded flex items-center gap-0.5 select-none">
                                  <ImageIcon className="w-3 h-3" />
                                  <span>{trade.chartUrl && trade.chartUrl2 ? '2 Charts' : '1 Chart'}</span>
                                </span>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedDetailTrade(trade);
                                  }}
                                  className="text-slate-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 rounded cursor-pointer transition-colors"
                                  title="Preview Trade Details & Charts"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            )}

                            {/* Prompt copy indicators */}
                            <div className="flex items-center gap-1 text-[9px] text-slate-400 font-semibold">
                              <span className="text-slate-400/80">Copy Prompt:</span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyPrompt(trade, 'ChatGPT');
                                }}
                                className={`px-1.5 py-0.5 rounded font-extrabold transition-all cursor-pointer select-none active:scale-95 ${
                                  copiedState[trade.id] === 'ChatGPT'
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100'
                                }`}
                              >
                                {copiedState[trade.id] === 'ChatGPT' ? '✓ Copied' : 'ChatGPT'}
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyPrompt(trade, 'Claude');
                                }}
                                className={`px-1.5 py-0.5 rounded font-extrabold transition-all cursor-pointer select-none active:scale-95 ${
                                  copiedState[trade.id] === 'Claude'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-500 hover:bg-amber-100'
                                }`}
                              >
                                {copiedState[trade.id] === 'Claude' ? '✓ Copied' : 'Claude'}
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyPrompt(trade, 'Gemini');
                                }}
                                className={`px-1.5 py-0.5 rounded font-extrabold transition-all cursor-pointer select-none active:scale-95 ${
                                  copiedState[trade.id] === 'Gemini'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100'
                                }`}
                              >
                                {copiedState[trade.id] === 'Gemini' ? '✓ Copied' : 'Gemini'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditTrade(trade);
                            }}
                            className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                            title="Edit trade record (ویرایش معامله)"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClick(trade);
                            }}
                            className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 cursor-pointer transition-colors"
                            title="Delete trade record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-slate-400 dark:text-zinc-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-6 h-6 text-slate-300 dark:text-zinc-600" />
                      <p className="text-xs font-bold">No recorded trades found.</p>
                      <p className="text-[10px] text-slate-450">Log a new trade to populate your journal.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* GRID VIEW */
        <div className="p-6">
          {sortedTrades.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3 gap-6">
              {sortedTrades.map((trade, idx) => {
                const isBuy = trade.direction === 'BUY';
                const isProfit = trade.pnl >= 0;
                const tradeNumber = sortedTrades.length - idx;

                const hasImg1 = !!trade.chartUrl;
                const hasImg2 = !!trade.chartUrl2;

                return (
                  <div 
                    key={trade.id} 
                    onClick={() => setSelectedDetailTrade(trade)}
                    className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800/80 rounded-2xl overflow-hidden shadow-sm flex flex-col hover:shadow-md transition-all group relative cursor-pointer"
                  >
                    {/* Upper Card: LARGER Chart Image Grid as requested */}
                    <div className="relative h-60 bg-slate-50 dark:bg-zinc-950 overflow-hidden border-b border-slate-100 dark:border-zinc-800/50 flex">
                      
                      {/* Grid Badge */}
                      <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-sm text-white font-black text-[10px] px-2 py-0.5 rounded-lg z-10 select-none">
                        Trade #{tradeNumber}
                      </div>

                      {hasImg1 || hasImg2 ? (
                        <div className={`w-full h-full grid ${hasImg1 && hasImg2 ? 'grid-cols-2 divide-x divide-slate-200 dark:divide-zinc-800' : 'grid-cols-1'}`}>
                          {hasImg1 && (
                            <div className="relative w-full h-full overflow-hidden">
                              <SafeImage 
                                src={trade.chartUrl} 
                                alt="Entry Chart" 
                                localBackupId={trade.id}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <span className="absolute bottom-2 left-2 bg-slate-900/60 text-white font-bold text-[8px] px-1 py-0.5 rounded">Entry</span>
                            </div>
                          )}
                          {hasImg2 && (
                            <div className="relative w-full h-full overflow-hidden">
                              <SafeImage 
                                src={trade.chartUrl2} 
                                alt="Exit Chart" 
                                localBackupId={`${trade.id}-2`}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <span className="absolute bottom-2 left-2 bg-slate-900/60 text-white font-bold text-[8px] px-1 py-0.5 rounded">Exit</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Fallback visualization */
                        <div className="absolute inset-0 p-4 flex flex-col justify-between bg-gradient-to-br from-indigo-50/40 to-purple-50/10 dark:from-indigo-950/10 dark:to-zinc-900/40 select-none">
                          <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                            {trade.symbol} Chart Preview
                          </span>
                          <div className="w-full h-20 flex items-center justify-center">
                            <svg className="w-full h-12" viewBox="0 0 100 30" fill="none" preserveAspectRatio="none">
                              {isBuy ? (
                                <>
                                  <path d="M0,25 Q25,20 50,15 T100,2" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
                                  <path d="M0,25 Q25,20 50,15 T100,2 L100,30 L0,30 Z" fill="url(#green-gradient)" opacity="0.05" />
                                </>
                              ) : (
                                <>
                                  <path d="M0,2 Q25,8 50,15 T100,28" stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" />
                                  <path d="M0,2 Q25,8 50,15 T100,28 L100,30 L0,30 Z" fill="url(#red-gradient)" opacity="0.05" />
                                </>
                              )}
                              <defs>
                                <linearGradient id="green-gradient" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#10b981" />
                                  <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                                </linearGradient>
                                <linearGradient id="red-gradient" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#f43f5e" />
                                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                                </linearGradient>
                              </defs>
                            </svg>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] text-slate-400 dark:text-zinc-500 italic">No chart image</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              isBuy ? 'text-emerald-500 bg-emerald-500/10' : 'text-rose-500 bg-rose-500/10'
                            }`}>
                              {trade.direction}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Quick Hover Overlay */}
                      {(hasImg1 || hasImg2) && (
                        <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDetailTrade(trade);
                            }}
                            className="bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 p-2.5 rounded-full shadow-lg hover:scale-105 transition-transform cursor-pointer"
                            title="Preview Charts"
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Lower Card: Trade Information */}
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        {/* Title Row: Symbol, Direction & P&L */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-black text-slate-900 dark:text-white uppercase">
                              {trade.symbol}
                            </span>
                            <span className={`inline-flex items-center text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              isBuy
                                ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400'
                            }`}>
                              {trade.direction}
                            </span>
                          </div>
                          <span className={`text-sm font-black ${
                            isProfit ? 'text-emerald-500' : 'text-rose-500'
                          }`}>
                            {formatCurrency(trade.pnl)}
                          </span>
                        </div>

                        {/* Date / Time and Quantity */}
                        <div className="flex justify-between items-center text-[10px] text-slate-400 dark:text-zinc-500 font-bold">
                          <span>{trade.date} • {trade.time || '10:00'}</span>
                          <span>Qty: {trade.quantity.toLocaleString()}</span>
                        </div>

                        {/* Prices block */}
                        <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-zinc-850/40 p-2.5 rounded-xl text-[11px] border border-slate-100/50 dark:border-zinc-800/40">
                          <div>
                            <span className="text-slate-400 dark:text-zinc-500 block text-[9px] uppercase tracking-wider font-bold">Entry Price</span>
                            <span className="font-bold text-slate-700 dark:text-zinc-300">
                              ${trade.entryPrice.toLocaleString()}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-400 dark:text-zinc-500 block text-[9px] uppercase tracking-wider font-bold">Exit Price</span>
                            <span className="font-bold text-slate-700 dark:text-zinc-300">
                              ${trade.exitPrice.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {/* Notes */}
                        {trade.notes ? (
                          <div className="bg-slate-50/50 dark:bg-zinc-850/20 p-2 rounded-lg border border-dashed border-slate-100 dark:border-zinc-800/30">
                            <p className="text-[11px] text-slate-550 dark:text-zinc-400 leading-relaxed line-clamp-2 italic" title={trade.notes}>
                              &ldquo;{trade.notes}&rdquo;
                            </p>
                          </div>
                        ) : (
                          <p className="text-[10px] text-slate-350 dark:text-zinc-650 italic">No technical notes logged.</p>
                        )}

                        {/* Prompt Copy Row in Grid Card */}
                        <div className="pt-2.5 border-t border-slate-100 dark:border-zinc-800/40 flex flex-col gap-1.5 text-[10px]">
                          <span className="font-bold text-slate-400">Copy Analysis Prompt:</span>
                          <div className="flex justify-between gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyPrompt(trade, 'ChatGPT');
                              }}
                              className={`flex-1 text-[9px] font-bold py-1 rounded transition-all cursor-pointer select-none active:scale-95 text-center ${
                                copiedState[trade.id] === 'ChatGPT'
                                  ? 'bg-orange-500 text-white'
                                  : 'bg-orange-50 dark:bg-orange-950/25 text-orange-600 dark:text-orange-400 hover:bg-orange-100/80'
                              }`}
                            >
                              {copiedState[trade.id] === 'ChatGPT' ? '✓ Copied' : 'ChatGPT'}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyPrompt(trade, 'Claude');
                              }}
                              className={`flex-1 text-[9px] font-bold py-1 rounded transition-all cursor-pointer select-none active:scale-95 text-center ${
                                copiedState[trade.id] === 'Claude'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-amber-50 dark:bg-amber-950/25 text-amber-700 dark:text-amber-500 hover:bg-amber-100/80'
                              }`}
                            >
                              {copiedState[trade.id] === 'Claude' ? '✓ Copied' : 'Claude'}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyPrompt(trade, 'Gemini');
                              }}
                              className={`flex-1 text-[9px] font-bold py-1 rounded transition-all cursor-pointer select-none active:scale-95 text-center ${
                                copiedState[trade.id] === 'Gemini'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-blue-50 dark:bg-blue-950/25 text-blue-600 dark:text-blue-400 hover:bg-blue-100/80'
                              }`}
                            >
                              {copiedState[trade.id] === 'Gemini' ? '✓ Copied' : 'Gemini'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Card Action footer */}
                      <div className="flex items-center justify-end gap-1.5 pt-3 border-t border-slate-50 dark:border-zinc-800/45">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditTrade(trade);
                          }}
                          className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                          title="Edit trade (ویرایش معامله)"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClick(trade);
                          }}
                          className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 cursor-pointer transition-colors"
                          title="Delete trade"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 dark:text-zinc-500">
              <div className="flex flex-col items-center justify-center gap-2">
                <AlertCircle className="w-6 h-6 text-slate-300 dark:text-zinc-600" />
                <p className="text-xs font-bold">No trades found.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Trade Detail Modal */}
      {selectedDetailTrade && (
        <TradeDetailModal
          trade={selectedDetailTrade}
          accounts={accounts}
          onClose={() => setSelectedDetailTrade(null)}
          onDelete={() => {
            onDeleteTrade(selectedDetailTrade.id);
            setSelectedDetailTrade(null);
          }}
          onEdit={() => {
            onEditTrade(selectedDetailTrade);
            setSelectedDetailTrade(null);
          }}
        />
      )}
    </div>
  );
}
