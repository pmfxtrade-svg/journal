import React from 'react';
import { 
  Plus, 
  Filter, 
  Calendar as CalendarIcon, 
  Layers, 
  Settings,
  Download,
  Database,
  FolderOpen
} from 'lucide-react';
import { TradingAccount } from './AccountsSidebar';

interface HeaderProps {
  currentTab: string;
  selectedAccount: string;
  setSelectedAccount: (account: string) => void;
  selectedDateRange: string;
  setSelectedDateRange: (range: string) => void;
  selectedSymbolFilter: string;
  setSelectedSymbolFilter: (symbol: string) => void;
  onAddTradeClick: () => void;
  onSettingsClick?: () => void;
  onDownloadBackupClick: () => void;
  symbols: string[];
  accounts: TradingAccount[];
}

export default function Header({
  currentTab,
  selectedAccount,
  setSelectedAccount,
  selectedDateRange,
  setSelectedDateRange,
  selectedSymbolFilter,
  setSelectedSymbolFilter,
  onAddTradeClick,
  onSettingsClick,
  onDownloadBackupClick,
  symbols,
  accounts
}: HeaderProps) {
  const getTabTitle = () => {
    switch (currentTab) {
      case 'dashboard': return 'Dashboard';
      case 'calendar': return 'Daily Calendar Journal';
      case 'trades': return 'Trades Log & History';
      default: return 'ZellaJournal';
    }
  };

  return (
    <header id="app-header" className="bg-white dark:bg-zinc-900 border-b border-slate-100 dark:border-zinc-800/80 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4 sticky top-0 z-20 transition-colors">
      <div className="flex items-center gap-4">
        <h2 className="text-xl md:text-2xl font-bold text-slate-800 dark:text-zinc-50 flex items-center gap-2">
          {getTabTitle()}
        </h2>
      </div>

      {/* Action Filters and Buttons */}
      <div className="flex flex-wrap items-center gap-2 md:gap-3 w-full md:w-auto justify-end">
        {/* Supabase Database Button */}
        {onSettingsClick && (
          <button
            id="header-database-btn"
            onClick={onDownloadBackupClick} // I'll repurpose this prop to show DatabaseStatusModal
            className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/45 text-emerald-650 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/55 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            title="Supabase Sync & Database"
          >
            <Database className="w-4 h-4" />
            <span>Supabase Sync</span>
          </button>
        )}

        {/* Settings Button */}
        {onSettingsClick && (
          <button
            id="header-settings-btn"
            onClick={onSettingsClick}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 text-slate-600 dark:text-zinc-300 border border-slate-200/50 dark:border-zinc-700/60 transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold"
            title="Media Folder Management"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Media Folder</span>
          </button>
        )}
        
        {/* Account Selector */}
        <div className="relative">
          <select
            id="account-filter"
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="bg-slate-50 dark:bg-zinc-800 text-xs text-slate-700 dark:text-zinc-300 font-medium px-3 py-2 rounded-lg border border-slate-200/60 dark:border-zinc-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="all">All Accounts</option>
            {accounts.map(acc => (
              <option key={acc.id} value={acc.id}>
                {acc.name} {acc.isArchived ? '(Archived)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Date Range Selector */}
        <div className="relative">
          <select
            id="date-range-filter"
            value={selectedDateRange}
            onChange={(e) => setSelectedDateRange(e.target.value)}
            className="bg-slate-50 dark:bg-zinc-800 text-xs text-slate-700 dark:text-zinc-300 font-medium px-3 py-2 rounded-lg border border-slate-200/60 dark:border-zinc-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="all">All Time</option>
            <option value="this-month">This Month</option>
            <option value="last-30">Last 30 Days</option>
            <option value="last-7">Last 7 Days</option>
          </select>
        </div>

        {/* Symbol Filter */}
        {symbols.length > 0 && (
          <div className="relative">
            <select
              id="symbol-filter"
              value={selectedSymbolFilter}
              onChange={(e) => setSelectedSymbolFilter(e.target.value)}
              className="bg-slate-50 dark:bg-zinc-800 text-xs text-slate-700 dark:text-zinc-300 font-medium px-3 py-2 rounded-lg border border-slate-200/60 dark:border-zinc-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All Symbols</option>
              {symbols.map(sym => (
                <option key={sym} value={sym}>{sym}</option>
              ))}
            </select>
          </div>
        )}

        {/* Add Trade Button */}
        <button
          id="add-trade-header-btn"
          onClick={onAddTradeClick}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 shadow-md shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Trade</span>
        </button>
      </div>
    </header>
  );
}
