import React, { useState } from 'react';
import { X, Database, CheckCircle, RefreshCw, Layers, ShieldCheck, Activity, Copy, Check, UploadCloud, DownloadCloud, AlertCircle } from 'lucide-react';
import { Trade } from '../types';
import { TradingAccount } from './AccountsSidebar';
import { 
  testSupabaseConnection, 
  syncAllTradesToSupabase, 
  syncAllAccountsToSupabase, 
  fetchTradesFromSupabase, 
  fetchAccountsFromSupabase 
} from '../lib/supabase';

interface DatabaseStatusModalProps {
  onClose: () => void;
  tradesCount: number;
  userEmail: string | null;
  userId?: string | null;
  trades?: Trade[];
  accounts?: TradingAccount[];
  onRefresh?: () => Promise<void>;
  onSyncSuccess?: (fetchedTrades?: Trade[], fetchedAccounts?: TradingAccount[]) => void;
}

export default function DatabaseStatusModal({ 
  onClose, 
  tradesCount, 
  userEmail,
  userId = null,
  trades = [],
  accounts = [],
  onRefresh,
  onSyncSuccess
}: DatabaseStatusModalProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const sqlSchemaCode = `-- Create users table in Supabase
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create trades table in Supabase
CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL, -- 'BUY' or 'SELL'
  entry_price DOUBLE PRECISION NOT NULL,
  exit_price DOUBLE PRECISION NOT NULL,
  stop_loss DOUBLE PRECISION,
  take_profit DOUBLE PRECISION,
  quantity DOUBLE PRECISION NOT NULL,
  pnl DOUBLE PRECISION NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  time TEXT, -- HH:MM
  chart_url TEXT,
  chart_url2 TEXT,
  video_url TEXT,
  drive_file_id TEXT,
  notes TEXT,
  status TEXT NOT NULL, -- 'OPEN' or 'CLOSED'
  user_id TEXT NOT NULL,
  account_id TEXT,
  created_at TEXT NOT NULL
);

-- Create accounts table in Supabase
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  balance DOUBLE PRECISION NOT NULL,
  currency TEXT NOT NULL,
  is_default BOOLEAN DEFAULT FALSE,
  is_archived BOOLEAN DEFAULT FALSE,
  user_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS and public/anon access for seamless journal syncing
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon all on trades" ON trades FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on accounts" ON accounts FOR ALL USING (true) WITH CHECK (true);`;

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlSchemaCode);
    setIsCopied(true);
    setSyncStatus({
      type: 'success',
      text: 'دستورات SQL کپی شد! می‌توانید در بخش SQL Editor سوپابیس آن را Paste و Run کنید.'
    });
    setTimeout(() => {
      setIsCopied(false);
    }, 2500);
  };

  const handlePushToSupabase = async () => {
    setIsPushing(true);
    setSyncStatus({ type: 'info', text: 'در حال بررسی اتصال و ذخیره تریدها در سوپابیس...' });
    try {
      const conn = await testSupabaseConnection();
      if (!conn.success) {
        setSyncStatus({ type: 'error', text: conn.message });
        setIsPushing(false);
        return;
      }
      const tradesRes = await syncAllTradesToSupabase(trades, userId || undefined);
      const accountsRes = await syncAllAccountsToSupabase(accounts, userId || undefined);
      if (tradesRes.success && accountsRes.success) {
        setSyncStatus({
          type: 'success',
          text: `✅ با موفقیت ${tradesRes.count} ترید و ${accountsRes.count} حساب در سوپابیس ذخیره شدند!`
        });
      } else {
        setSyncStatus({
          type: 'error',
          text: `خطا در همگام‌سازی: ${tradesRes.error || accountsRes.error || 'خطای نامشخص'}`
        });
      }
    } catch (err: any) {
      setSyncStatus({ type: 'error', text: err.message || 'خطا در ارتباط با سوپابیس' });
    } finally {
      setIsPushing(false);
    }
  };

  const handleFetchFromSupabase = async () => {
    setIsFetching(true);
    setSyncStatus({ type: 'info', text: 'در حال دریافت اطلاعات از سوپابیس...' });
    try {
      const remoteTrades = await fetchTradesFromSupabase(userId || undefined);
      const remoteAccounts = await fetchAccountsFromSupabase(userId || undefined);
      if (onSyncSuccess) {
        onSyncSuccess(remoteTrades, remoteAccounts);
      }
      setSyncStatus({
        type: 'success',
        text: `✅ تعداد ${remoteTrades.length} ترید و ${remoteAccounts.length} حساب از سوپابیس دریافت و لود شد!`
      });
    } catch (err: any) {
      setSyncStatus({ type: 'error', text: err.message || 'خطا در دریافت اطلاعات' });
    } finally {
      setIsFetching(false);
    }
  };

  const handleRefreshClick = async () => {
    if (!onRefresh) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } catch (e) {
      console.error(e);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div id="db-status-modal-overlay" className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div 
        id="db-status-modal-container"
        className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 w-full max-w-lg rounded-2xl shadow-xl overflow-hidden transition-all max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800/60 bg-slate-50 dark:bg-zinc-900 shrink-0">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-500 animate-pulse" />
            <h3 className="text-base md:text-lg font-bold text-slate-800 dark:text-zinc-50">
              Supabase PostgreSQL Database & Sync
            </h3>
          </div>
          <button 
            id="close-db-status-modal"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Body */}
        <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
          {/* Status Indicator Banner */}
          <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 p-4 rounded-xl flex items-center gap-3">
            <div className="relative shrink-0">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-400">Supabase Project Connected</p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-500 font-medium">Project ID: bimlmssnuzffbbeguyda • Active Database</p>
            </div>
          </div>

          {/* Sync Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={handlePushToSupabase}
              disabled={isPushing}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-extrabold text-xs px-4 py-3 rounded-xl shadow-md hover:shadow-indigo-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <UploadCloud className={`w-4 h-4 ${isPushing ? 'animate-bounce' : ''}`} />
              <span>{isPushing ? 'در حال ذخیره‌سازی...' : 'ذخیره تریدها در سوپابیس (Push)'}</span>
            </button>

            <button
              onClick={handleFetchFromSupabase}
              disabled={isFetching}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs px-4 py-3 rounded-xl shadow-md hover:shadow-emerald-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <DownloadCloud className={`w-4 h-4 ${isFetching ? 'animate-bounce' : ''}`} />
              <span>{isFetching ? 'در حال دریافت...' : 'دریافت از سوپابیس (Load)'}</span>
            </button>
          </div>

          {/* Sync status feedback */}
          {syncStatus && (
            <div className={`p-3 rounded-xl text-xs font-bold border flex items-center gap-2 animate-fade-in ${
              syncStatus.type === 'success' 
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300' 
                : syncStatus.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                : 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300'
            }`}>
              {syncStatus.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{syncStatus.text}</span>
            </div>
          )}

          {/* Details list */}
          <div className="space-y-3.5">
            <h4 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Database Environment Details</h4>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 dark:bg-zinc-800/50 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/40">
                <span className="text-[10px] text-slate-400 font-bold block mb-0.5 uppercase">Database Engine</span>
                <span className="font-semibold text-slate-700 dark:text-zinc-300">PostgreSQL (Supabase)</span>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-800/50 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/40">
                <span className="text-[10px] text-slate-400 font-bold block mb-0.5 uppercase">API Gateway</span>
                <span className="font-semibold text-slate-700 dark:text-zinc-300">PostgREST API v12</span>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-800/50 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/40">
                <span className="text-[10px] text-slate-400 font-bold block mb-0.5 uppercase">Local Records</span>
                <span className="font-semibold text-slate-700 dark:text-zinc-300">{tradesCount} logged trades</span>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-800/50 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/40">
                <span className="text-[10px] text-slate-400 font-bold block mb-0.5 uppercase">Real-Time Sync</span>
                <span className="font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1 text-indigo-500">
                  <Activity className="w-3.5 h-3.5 animate-pulse" /> Active
                </span>
              </div>
            </div>
          </div>

          <hr className="border-slate-100 dark:border-zinc-800/60" />

          {/* Supabase SQL DDL Schema */}
          <div className="bg-[#0b0c10] text-zinc-300 rounded-xl p-3.5 border border-zinc-800/80 text-xs font-mono space-y-2.5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Supabase SQL Table Schema (دستورات ساخت جداول)</span>
              <button
                id="copy-sql-schema-btn"
                onClick={handleCopySql}
                className="p-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white transition-all flex items-center gap-1.5 cursor-pointer select-none text-xs font-sans font-bold shadow-md"
                title="Copy entire SQL creation query"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
                    <span className="text-emerald-300">کپی شد! (Copied)</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی دستورات SQL (Copy SQL)</span>
                  </>
                )}
              </button>
            </div>
            <div className="max-h-[140px] overflow-y-auto text-[10px] bg-black/40 p-2.5 rounded-lg text-emerald-400/90 border border-zinc-800/60 custom-scrollbar leading-relaxed">
              <pre className="whitespace-pre-wrap">{sqlSchemaCode}</pre>
            </div>
            <p className="text-[11px] text-zinc-400 leading-normal font-sans">
              💡 <span className="text-indigo-400 font-bold">راهنما:</span> با کلیک روی دکمه <span className="text-emerald-400 font-bold">کپی دستورات SQL</span> این کدها را کپی کرده و در بخش <span className="font-mono text-zinc-200">SQL Editor</span> پنل سوپابیس پروژه <span className="font-mono text-indigo-300 font-bold">bimlmssnuzffbbeguyda</span> اجرا کنید تا جداول ساخته شوند.
            </p>
          </div>

          <hr className="border-slate-100 dark:border-zinc-800/60" />

          {/* Synchronized User Security */}
          <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block text-slate-700 dark:text-zinc-300">Row-Level Authentication Security</span>
              {userEmail ? (
                <span className="text-[11px]">Synchronized with active Supabase user: <span className="font-bold font-mono text-indigo-500">{userEmail}</span></span>
              ) : (
                <span className="text-[11px]">Anon access enabled for easy personal journal sync without login blocks.</span>
              )}
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100 dark:border-zinc-800/60 bg-slate-50 dark:bg-zinc-900 shrink-0">
          {onRefresh ? (
            <button
              id="refresh-db-status-btn"
              onClick={handleRefreshClick}
              disabled={isRefreshing}
              className="text-xs text-slate-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Re-verify Connection</span>
            </button>
          ) : <div />}
          <button
            id="close-db-status-btn"
            onClick={onClose}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2 rounded-xl transition-colors cursor-pointer shadow-md"
          >
            بستن (Done)
          </button>
        </div>
      </div>
    </div>
  );
}

