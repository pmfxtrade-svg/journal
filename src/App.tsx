/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Trade } from './types';
import { 
  saveLocalImage, 
  deleteLocalImage, 
  saveLocalTrades, 
  getLocalTrades, 
  saveLocalAccounts, 
  getLocalAccounts,
  saveAutoBackupSnapshot,
  getAllLocalImages
} from './lib/imageStorage';
import { 
  saveTradeToSupabase, 
  deleteTradeFromSupabase, 
  saveAccountToSupabase, 
  deleteAccountFromSupabase, 
  testSupabaseConnection, 
  fetchTradesFromSupabase, 
  fetchAccountsFromSupabase,
  SupabaseUser,
  initAuth,
  signOutUser,
  supabase
} from './lib/supabase';

import Sidebar from './components/Sidebar';
import Header from './components/Header';
import MetricCards from './components/MetricCards';
import RiskAndAlerts from './components/RiskAndAlerts';
import ChartsSection from './components/ChartsSection';
import TradingCalendar from './components/TradingCalendar';
import TradesTable from './components/TradesTable';
import TradingHeatmap from './components/TradingHeatmap';
import AddTradeModal from './components/AddTradeModal';
import AccountsSidebar, { TradingAccount } from './components/AccountsSidebar';
import SettingsModal from './components/SettingsModal';
import TradeDetailModal from './components/TradeDetailModal';
import DatabaseStatusModal from './components/DatabaseStatusModal';
import DayTradesModal from './components/DayTradesModal';
import AuthModal from './components/AuthModal';

// Mock Initial realistic trades
const INITIAL_DEMO_TRADES: Trade[] = [];

export default function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  
  // Modal dialog states
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDbStatusOpen, setIsDbStatusOpen] = useState(false);
  const [isAddTradeOpen, setIsAddTradeOpen] = useState(false);
  const [selectedDetailTrade, setSelectedDetailTrade] = useState<Trade | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Trades database (loads from localStorage as synchronous fallback)
  const [trades, setTrades] = useState<Trade[]>(() => {
    const cached = localStorage.getItem('local_journal_trades');
    return cached ? JSON.parse(cached) : [];
  });

  // Filters state
  const [selectedAccount, setSelectedAccount] = useState('all');
  const [selectedDateRange, setSelectedDateRange] = useState('all');
  const [selectedSymbolFilter, setSelectedSymbolFilter] = useState('all');
  const [tradeToEdit, setTradeToEdit] = useState<Trade | null>(null);
  const [selectedDayTradesDate, setSelectedDayTradesDate] = useState<string | null>(null);

  // Accounts state
  const [accounts, setAccounts] = useState<TradingAccount[]>(() => {
    const cached = localStorage.getItem('trading_accounts');
    if (cached) return JSON.parse(cached);
    return [
      { id: 'acc-live', name: 'Live Account', type: 'LIVE', balance: 10000, currency: 'USD', isArchived: false, createdAt: new Date().toISOString() },
      { id: 'acc-demo', name: 'Demo Account', type: 'DEMO', balance: 50000, currency: 'USD', isArchived: false, createdAt: new Date().toISOString() }
    ];
  });

  // Async loader from IndexedDB to guarantee accurate local sync on mount + automatic Supabase fetch
  const [isDbLoaded, setIsDbLoaded] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  useEffect(() => {
    async function loadLocalDB() {
      // 1. First, load from local IndexedDB for immediate UI responsiveness
      const dbTrades = await getLocalTrades();
      if (dbTrades !== null && dbTrades.length > 0) {
        setTrades(dbTrades);
      }
      const dbAccounts = await getLocalAccounts();
      if (dbAccounts !== null && dbAccounts.length > 0) {
        setAccounts(dbAccounts);
      }

      // 2. Then, attempt to pull latest accounts and trades from Supabase automatically
      try {
        const conn = await testSupabaseConnection();
        if (conn.success) {
          const { data: { session } } = await supabase.auth.getSession();
          const activeUserId = session?.user?.id;
          if (session?.user) {
            setUser({
              id: session.user.id,
              email: session.user.email,
              displayName: session.user.user_metadata?.display_name
            });
          }

          const remoteAccounts = await fetchAccountsFromSupabase(activeUserId);
          if (remoteAccounts && remoteAccounts.length > 0) {
            setAccounts(remoteAccounts);
          }
          const remoteTrades = await fetchTradesFromSupabase(activeUserId);
          if (remoteTrades && remoteTrades.length > 0) {
            setTrades(remoteTrades);
          }
        }
      } catch (err) {
        console.warn('Auto-sync from Supabase failed on startup:', err);
      } finally {
        setIsDbLoaded(true);
      }
    }
    loadLocalDB();
  }, []);

  // Set up real-time auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (activeUser) => {
        setUser(activeUser);
        fetchAccountsFromSupabase(activeUser.id).then(remoteAccounts => {
          if (remoteAccounts && remoteAccounts.length > 0) setAccounts(remoteAccounts);
        });
        fetchTradesFromSupabase(activeUser.id).then(remoteTrades => {
          if (remoteTrades && remoteTrades.length > 0) setTrades(remoteTrades);
        });
      },
      () => {
        setUser(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Save accounts to cache & IndexedDB
  useEffect(() => {
    if (!isDbLoaded) return;
    localStorage.setItem('trading_accounts', JSON.stringify(accounts));
    saveLocalAccounts(accounts);
  }, [accounts, isDbLoaded]);

  // Sync state to LocalStorage & IndexedDB
  useEffect(() => {
    if (!isDbLoaded) return;
    localStorage.setItem('local_journal_trades', JSON.stringify(trades));
    saveLocalTrades(trades);
    
    // Automatically trigger an offline snapshot backup to IndexedDB to preserve data
    if (trades && trades.length > 0) {
      saveAutoBackupSnapshot(trades, accounts);
    }
  }, [trades, isDbLoaded]);

  // Handle adding a new account
  const handleAddAccount = (name: string, type: 'LIVE' | 'DEMO', balance: number) => {
    const newAcc: TradingAccount = {
      id: `acc-${Date.now()}`,
      name,
      type,
      balance,
      currency: 'USD',
      isArchived: false,
      createdAt: new Date().toISOString()
    };
    setAccounts(prev => [...prev, newAcc]);
    triggerStatusMessage(`Trading account "${name}" created successfully.`);
    // Sync to Supabase in real-time
    saveAccountToSupabase(newAcc, user?.id || undefined).catch(e => console.error('Supabase save error', e));
  };

  // Handle editing an account
  const handleEditAccount = (accountId: string, name: string, type: 'LIVE' | 'DEMO', balance: number) => {
    let updatedAcc: TradingAccount | null = null;
    setAccounts(prev => prev.map(a => {
      if (a.id === accountId) {
        updatedAcc = { ...a, name, type, balance };
        return updatedAcc;
      }
      return a;
    }));
    triggerStatusMessage(`Account "${name}" updated successfully.`);
    // Sync to Supabase in real-time
    if (updatedAcc) {
      saveAccountToSupabase(updatedAcc, user?.id || undefined).catch(e => console.error('Supabase save error', e));
    }
  };

  // Handle archiving an account
  const handleArchiveAccount = (accountId: string) => {
    let updatedAcc: TradingAccount | null = null;
    setAccounts(prev => prev.map(a => {
      if (a.id === accountId) {
        updatedAcc = { ...a, isArchived: true };
        return updatedAcc;
      }
      return a;
    }));
    triggerStatusMessage('Account successfully archived.');
    // Sync to Supabase in real-time
    if (updatedAcc) {
      saveAccountToSupabase(updatedAcc, user?.id || undefined).catch(e => console.error('Supabase archive error', e));
    }
  };

  // Handle unarchiving an account
  const handleUnarchiveAccount = (accountId: string) => {
    let updatedAcc: TradingAccount | null = null;
    setAccounts(prev => prev.map(a => {
      if (a.id === accountId) {
        updatedAcc = { ...a, isArchived: false };
        return updatedAcc;
      }
      return a;
    }));
    triggerStatusMessage('Account successfully unarchived.');
    // Sync to Supabase in real-time
    if (updatedAcc) {
      saveAccountToSupabase(updatedAcc, user?.id || undefined).catch(e => console.error('Supabase unarchive error', e));
    }
  };

  // Handle deleting an account
  const handleDeleteAccount = (accountId: string) => {
    const updated = accounts.filter(a => a.id !== accountId);
    if (updated.length === 0) {
      const defaultAcc: TradingAccount = {
        id: `acc-${Date.now()}`,
        name: 'Primary Account',
        type: 'LIVE',
        balance: 10000,
        currency: 'USD',
        isArchived: false,
        createdAt: new Date().toISOString()
      };
      setAccounts([defaultAcc]);
      setSelectedAccount(defaultAcc.id);
      setTrades(prev => prev.map(t => t.accountId === accountId ? { ...t, accountId: defaultAcc.id } : t));
      triggerStatusMessage('Last account deleted. Default Primary Account has been created.');
      
      // Sync to Supabase in real-time
      deleteAccountFromSupabase(accountId).catch(e => console.error('Supabase delete error', e));
      saveAccountToSupabase(defaultAcc, user?.id || undefined).catch(e => console.error('Supabase save error', e));
      return;
    }
    
    setAccounts(updated);
    setTrades(prev => prev.map(t => t.accountId === accountId ? { ...t, accountId: undefined } : t));
    if (selectedAccount === accountId) {
      setSelectedAccount('all');
    }
    triggerStatusMessage('Account deleted and associated trades unlinked.');
    // Sync to Supabase in real-time
    deleteAccountFromSupabase(accountId).catch(e => console.error('Supabase delete error', e));
  };

  // Apply light/dark class on root
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Read theme on load
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
    }
  }, []);

  // Helper to format Gregorian date for backup name
  const getBackupDateString = () => {
    return new Date().toISOString().split('T')[0];
  };

  const handleOpenDatabaseStatus = () => {
    setIsDbStatusOpen(true);
  };

  const triggerStatusMessage = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(null);
    }, 4000);
  };

  // Save trade (both new and updated)
  const handleSaveTrade = async (
    tradeData: Partial<Trade>, 
    base64Image?: string, 
    base64Image2?: string,
    fileName?: string,
    fileName2?: string,
    videoUrl?: string,
    videoBase64?: string
  ) => {
    try {
      const isEditing = !!tradeToEdit;
      const tradeId = isEditing ? tradeToEdit.id : `trade-${Date.now()}`;
      
      let finalChartUrl = isEditing ? (tradeToEdit.chartUrl || '') : '';
      let finalChartUrl2 = isEditing ? (tradeToEdit.chartUrl2 || '') : '';
      let finalVideoBase64 = isEditing ? (tradeToEdit.videoBase64 || '') : '';

      // Image 1 Saving/Updating
      if (base64Image) {
        if (base64Image.startsWith('data:image')) {
          // Always save locally in IndexedDB!
          await saveLocalImage(tradeId, base64Image);
          finalChartUrl = `local-img:${tradeId}`;
        } else {
          finalChartUrl = base64Image;
        }
      } else if (base64Image === undefined && isEditing) {
        finalChartUrl = tradeToEdit.chartUrl || '';
      } else {
        await deleteLocalImage(tradeId);
        finalChartUrl = '';
      }

      // Image 2 Saving/Updating
      if (base64Image2) {
        if (base64Image2.startsWith('data:image')) {
          // Always save locally in IndexedDB!
          await saveLocalImage(`${tradeId}-2`, base64Image2);
          finalChartUrl2 = `local-img:${tradeId}-2`;
        } else {
          finalChartUrl2 = base64Image2;
        }
      } else if (base64Image2 === undefined && isEditing) {
        finalChartUrl2 = tradeToEdit.chartUrl2 || '';
      } else {
        await deleteLocalImage(`${tradeId}-2`);
        finalChartUrl2 = '';
      }

      // Video Saving/Updating
      if (videoBase64) {
        if (videoBase64.startsWith('data:video')) {
          // Note: local-video saves inside the db using key + "-video"
          await saveLocalImage(`${tradeId}-video`, videoBase64);
          finalVideoBase64 = `local-video:${tradeId}`;
        } else {
          finalVideoBase64 = videoBase64;
        }
      } else if (videoBase64 === undefined && isEditing) {
        finalVideoBase64 = tradeToEdit.videoBase64 || '';
      } else {
        await deleteLocalImage(`${tradeId}-video`);
        finalVideoBase64 = '';
      }

      const updatedTrade: Trade = {
        id: tradeId,
        symbol: tradeData.symbol || 'UNKNOWN',
        direction: tradeData.direction || 'BUY',
        entryPrice: tradeData.entryPrice || 0,
        exitPrice: tradeData.exitPrice || 0,
        stopLoss: tradeData.stopLoss,
        takeProfit: tradeData.takeProfit,
        quantity: tradeData.quantity || 1,
        pnl: tradeData.pnl || 0,
        status: tradeData.status || 'CLOSED',
        date: tradeData.date || new Date().toISOString().split('T')[0],
        time: tradeData.time || '12:00',
        notes: tradeData.notes || '',
        chartUrl: finalChartUrl || undefined,
        chartUrl2: finalChartUrl2 || undefined,
        videoUrl: videoUrl || undefined,
        videoBase64: finalVideoBase64 || undefined,
        userId: user?.id || 'demo',
        accountId: tradeData.accountId,
        createdAt: isEditing ? (tradeToEdit.createdAt || new Date().toISOString()) : new Date().toISOString()
      };

      if (isEditing) {
        setTrades(prev => prev.map(t => t.id === tradeId ? updatedTrade : t));
        triggerStatusMessage('Trade record updated successfully (معامله با موفقیت ویرایش شد).');
      } else {
        setTrades(prev => [updatedTrade, ...prev]);
        triggerStatusMessage('Trade successfully saved in your local journal.');
      }
      
      // Async sync to Supabase without blocking the UI
      saveTradeToSupabase(updatedTrade, user?.id || undefined).catch(e => console.error('Supabase sync error', e));
      
      setTradeToEdit(null); // Reset edit state
    } catch (err: any) {
      console.error('Error saving trade:', err);
      alert('Error saving trade: ' + err.message);
    }
  };

  // Delete trade locally
  const handleDeleteTrade = async (id: string) => {
    try {
      // Also delete local images and video from IndexedDB if saved locally
      await deleteLocalImage(id);
      await deleteLocalImage(`${id}-2`);
      await deleteLocalImage(`${id}-video`);
      setTrades(prev => prev.filter(t => t.id !== id));
      triggerStatusMessage('Trade deleted successfully.');
      
      // Async sync to Supabase without blocking the UI
      deleteTradeFromSupabase(id).catch(e => console.error('Supabase delete error', e));
    } catch (err: any) {
      console.error('Error deleting trade:', err);
      alert('Error deleting trade: ' + err.message);
    }
  };

  // Compile unique symbols for filters
  const uniqueSymbols: string[] = Array.from<string>(new Set(trades.map(t => t.symbol.toUpperCase()))).sort();

  // Filter Trades for view
  const filteredTradesForDashboard = trades.filter((trade) => {
    // 1. Account filter
    if (selectedAccount !== 'all') {
      if (selectedAccount === 'acc-live') {
        const matches = trade.accountId === 'acc-live' || (!trade.accountId && trade.userId !== 'demo');
        if (!matches) return false;
      } else if (selectedAccount === 'acc-demo') {
        const matches = trade.accountId === 'acc-demo' || (!trade.accountId && trade.userId === 'demo');
        if (!matches) return false;
      } else {
        if (trade.accountId !== selectedAccount) return false;
      }
    }

    // 2. Symbol filter
    if (selectedSymbolFilter !== 'all' && trade.symbol.toUpperCase() !== selectedSymbolFilter.toUpperCase()) {
      return false;
    }

    // 3. Date range filter
    if (selectedDateRange !== 'all') {
      const tradeDate = new Date(trade.date);
      const today = new Date();
      if (selectedDateRange === 'this-month') {
        if (tradeDate.getMonth() !== today.getMonth() || tradeDate.getFullYear() !== today.getFullYear()) {
          return false;
        }
      } else if (selectedDateRange === 'last-30') {
        const diffDays = (today.getTime() - tradeDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 30) return false;
      } else if (selectedDateRange === 'last-7') {
        const diffDays = (today.getTime() - tradeDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 7) return false;
      }
    }

    return true;
  });

  const handleRestoreBackup = async (
    restoredTrades: Trade[], 
    restoredAccounts: TradingAccount[], 
    restoredImages: Record<string, string>,
    overwrite: boolean
  ) => {
    try {
      if (overwrite) {
        // Overwrite mode: delete previous images and replace state completely
        const allCurrentImages = await getAllLocalImages();
        for (const key of Object.keys(allCurrentImages)) {
          if (!key.startsWith('__') && !key.endsWith('-video')) {
            await deleteLocalImage(key);
          }
        }

        // Save restored images
        for (const [key, base64] of Object.entries(restoredImages)) {
          if (typeof base64 === 'string' && base64.startsWith('data:image/')) {
            await saveLocalImage(key, base64);
          }
        }

        // Save trades and accounts to IndexedDB
        await saveLocalTrades(restoredTrades);
        await saveLocalAccounts(restoredAccounts);

        // Update react states
        setTrades(restoredTrades);
        setAccounts(restoredAccounts);

        // Sync local storage fallbacks
        localStorage.setItem('local_journal_trades', JSON.stringify(restoredTrades));
        localStorage.setItem('trading_accounts', JSON.stringify(restoredAccounts));

        if (user) {
          for (const t of restoredTrades) {
            await saveTradeToSupabase(t, user.id);
          }
          for (const a of restoredAccounts) {
            await saveAccountToSupabase(a, user.id);
          }
        }
      } else {
        // Merge mode: Add missing, do not delete existing
        for (const [key, base64] of Object.entries(restoredImages)) {
          if (typeof base64 === 'string' && base64.startsWith('data:image/')) {
            await saveLocalImage(key, base64);
          }
        }

        const mergedTrades = [...trades];
        const existingTradeIds = new Set(trades.map(t => t.id));
        restoredTrades.forEach((t) => {
          if (!existingTradeIds.has(t.id)) {
            mergedTrades.push(t);
          }
        });

        const mergedAccounts = [...accounts];
        const existingAccountIds = new Set(accounts.map(a => a.id));
        restoredAccounts.forEach((a) => {
          if (!existingAccountIds.has(a.id)) {
            mergedAccounts.push(a);
          }
        });

        await saveLocalTrades(mergedTrades);
        await saveLocalAccounts(mergedAccounts);

        setTrades(mergedTrades);
        setAccounts(mergedAccounts);

        localStorage.setItem('local_journal_trades', JSON.stringify(mergedTrades));
        localStorage.setItem('trading_accounts', JSON.stringify(mergedAccounts));

        if (user) {
          for (const t of restoredTrades) {
            if (!existingTradeIds.has(t.id)) {
              await saveTradeToSupabase(t, user.id);
            }
          }
          for (const a of restoredAccounts) {
            if (!existingAccountIds.has(a.id)) {
              await saveAccountToSupabase(a, user.id);
            }
          }
        }
      }

      triggerStatusMessage('اطلاعات پشتیبان با موفقیت بازیابی شد (Backup restored successfully).');
    } catch (err: any) {
      console.error("Backup restoration failed:", err);
      alert("خطا در بازیابی فایل بکاپ: " + err.message);
    }
  };

  const currentBalance = selectedAccount !== 'all' 
    ? (accounts.find(a => a.id === selectedAccount)?.balance || 0) 
    : accounts.filter(a => !a.isArchived).reduce((sum, a) => sum + a.balance, 0);

  return (
    <div id="zella-journal-root" className="min-h-screen flex bg-slate-50 dark:bg-zinc-950 text-slate-800 dark:text-zinc-50 font-sans transition-colors duration-200">
      
      {/* Sidebar - fixed left */}
      <Sidebar 
        currentTab={currentTab} 
        setCurrentTab={setCurrentTab} 
        theme={theme} 
        setTheme={setTheme}
        user={user}
        onSignIn={() => setIsAuthOpen(true)}
        onSignOut={async () => {
          await signOutUser();
          setUser(null);
          triggerStatusMessage('با موفقیت از حساب کاربری خود خارج شدید (Signed Out).');
          // Reload local DB
          setTrades([]);
          setAccounts([
            { id: 'acc-live', name: 'Live Account', type: 'LIVE', balance: 10000, currency: 'USD', isArchived: false, createdAt: new Date().toISOString() },
            { id: 'acc-demo', name: 'Demo Account', type: 'DEMO', balance: 50000, currency: 'USD', isArchived: false, createdAt: new Date().toISOString() }
          ]);
          const dbTrades = await getLocalTrades();
          if (dbTrades !== null && dbTrades.length > 0) {
            setTrades(dbTrades);
          }
          const dbAccounts = await getLocalAccounts();
          if (dbAccounts !== null && dbAccounts.length > 0) {
            setAccounts(dbAccounts);
          }
        }}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header Section */}
        <Header 
          currentTab={currentTab}
          selectedAccount={selectedAccount}
          setSelectedAccount={setSelectedAccount}
          selectedDateRange={selectedDateRange}
          setSelectedDateRange={setSelectedDateRange}
          selectedSymbolFilter={selectedSymbolFilter}
          setSelectedSymbolFilter={setSelectedSymbolFilter}
          onAddTradeClick={() => setIsAddTradeOpen(true)}
          onSettingsClick={() => setIsSettingsOpen(true)}
          onDownloadBackupClick={handleOpenDatabaseStatus}
          symbols={uniqueSymbols}
          accounts={accounts}
        />

        {/* Sync Status Banner */}
        {statusMsg && (
          <div id="sync-status-banner" className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 px-6 py-2.5 text-xs font-semibold flex items-center gap-2 border-b border-emerald-100/50 dark:border-emerald-950/40 animate-fade-in text-left">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 p-4 md:p-6 space-y-6 w-full max-w-full">
          {currentTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Metric Cards Banner */}
              <MetricCards trades={filteredTradesForDashboard} />

              {/* Top Row: Cumulative P&L Chart and Trading Heatmap Side-by-Side */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left Column: Cumulative P&L (Equity Curve) - 7/12 Width */}
                <div className="lg:col-span-7 flex flex-col">
                  <ChartsSection 
                    trades={filteredTradesForDashboard} 
                    initialBalance={currentBalance} 
                    onSelectTrade={(trade) => setSelectedDetailTrade(trade)}
                  />
                </div>

                {/* Right Column: Trading Heatmap - 5/12 Width */}
                <div className="lg:col-span-5 flex flex-col">
                  <TradingHeatmap 
                    trades={filteredTradesForDashboard} 
                    onDayClick={(date) => setSelectedDayTradesDate(date)}
                  />
                </div>
              </div>

              {/* Middle Section: Risk and Discipline Alerts */}
              <div className="w-full">
                <RiskAndAlerts trades={filteredTradesForDashboard} activeBalance={currentBalance} />
              </div>

              {/* Bottom Section: Full Width Trades Table & Journal */}
              <div className="w-full">
                <TradesTable 
                  trades={filteredTradesForDashboard} 
                  onDeleteTrade={handleDeleteTrade} 
                  onEditTrade={(trade) => {
                    setTradeToEdit(trade);
                    setIsAddTradeOpen(true);
                  }}
                  accounts={accounts}
                />
              </div>
            </div>
          )}

          {currentTab === 'calendar' && (
            <TradingCalendar 
              trades={filteredTradesForDashboard} 
              onDayClick={(date) => setSelectedDayTradesDate(date)}
            />
          )}

          {currentTab === 'trades' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-400">Filtered Trades Count: {filteredTradesForDashboard.length} trades</span>
                <button
                  onClick={() => setIsAddTradeOpen(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  Log New Trade
                </button>
              </div>
              <TradesTable 
                trades={filteredTradesForDashboard} 
                onDeleteTrade={handleDeleteTrade} 
                onEditTrade={(trade) => {
                  setTradeToEdit(trade);
                  setIsAddTradeOpen(true);
                }}
                accounts={accounts}
              />
            </div>
          )}
        </main>
      </div>

      {/* Right Sidebar - Accounts Manager */}
      <AccountsSidebar 
        accounts={accounts}
        selectedAccount={selectedAccount}
        setSelectedAccount={setSelectedAccount}
        onAddAccount={handleAddAccount}
        onEditAccount={handleEditAccount}
        onArchiveAccount={handleArchiveAccount}
        onUnarchiveAccount={handleUnarchiveAccount}
        onDeleteAccount={handleDeleteAccount}
        trades={trades}
      />

      {/* Add Trade Overlay Modal */}
      {isAddTradeOpen && (
        <AddTradeModal 
          onClose={() => {
            setIsAddTradeOpen(false);
            setTradeToEdit(null);
          }}
          onSave={handleSaveTrade}
          userAccessToken={null}
          accounts={accounts}
          tradeToEdit={tradeToEdit || undefined}
        />
      )}

      {/* Custom API & Integrations Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal 
          onClose={() => setIsSettingsOpen(false)}
          trades={trades}
          accounts={accounts}
          onRestore={handleRestoreBackup}
        />
      )}

      {isDbStatusOpen && (
        <DatabaseStatusModal 
          onClose={() => setIsDbStatusOpen(false)}
          tradesCount={trades.length}
          userEmail={user?.email || null}
          userId={user?.id || null}
          trades={trades}
          accounts={accounts}
          onSyncSuccess={(remoteTrades, remoteAccounts) => {
            if (remoteTrades && remoteTrades.length > 0) setTrades(remoteTrades);
            if (remoteAccounts && remoteAccounts.length > 0) setAccounts(remoteAccounts);
          }}
        />
      )}

      {isAuthOpen && (
        <AuthModal 
          onClose={() => setIsAuthOpen(false)}
          onAuthSuccess={(u) => {
            setUser(u);
            triggerStatusMessage(`خوش آمدید، ${u.displayName || u.email}! اطلاعات شما با سرور ابری همگام‌سازی شد.`);
          }}
        />
      )}

      {selectedDayTradesDate && (
        <DayTradesModal
          dateString={selectedDayTradesDate}
          trades={trades.filter(t => t.date === selectedDayTradesDate && t.status === 'CLOSED')}
          onClose={() => setSelectedDayTradesDate(null)}
          onTradeClick={(trade) => {
            setSelectedDayTradesDate(null);
            setSelectedDetailTrade(trade);
          }}
        />
      )}

      {/* Global Trade Detail Modal (for charts and calendar click tracking) */}
      {selectedDetailTrade && (
        <TradeDetailModal
          trade={selectedDetailTrade}
          onClose={() => setSelectedDetailTrade(null)}
          onEdit={() => {
            setTradeToEdit(selectedDetailTrade);
            setIsAddTradeOpen(true);
            setSelectedDetailTrade(null);
          }}
          accounts={accounts}
        />
      )}
    </div>
  );
}
