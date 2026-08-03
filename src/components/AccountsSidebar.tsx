import React, { useState } from 'react';
import { 
  Wallet, 
  Archive, 
  ArchiveRestore, 
  Plus, 
  Trash2, 
  DollarSign, 
  Briefcase,
  Check,
  TrendingUp,
  TrendingDown,
  Info,
  Pencil
} from 'lucide-react';
import { Trade } from '../types';

export interface TradingAccount {
  id: string;
  name: string;
  type: 'LIVE' | 'DEMO';
  balance: number;
  currency: string;
  isArchived: boolean;
  createdAt: string;
}

interface AccountsSidebarProps {
  accounts: TradingAccount[];
  selectedAccount: string;
  setSelectedAccount: (accountId: string) => void;
  onAddAccount: (name: string, type: 'LIVE' | 'DEMO', balance: number) => void;
  onEditAccount: (accountId: string, name: string, type: 'LIVE' | 'DEMO', balance: number) => void;
  onArchiveAccount: (accountId: string) => void;
  onUnarchiveAccount: (accountId: string) => void;
  onDeleteAccount: (accountId: string) => void;
  trades: Trade[];
}

export default function AccountsSidebar({
  accounts,
  selectedAccount,
  setSelectedAccount,
  onAddAccount,
  onEditAccount,
  onArchiveAccount,
  onUnarchiveAccount,
  onDeleteAccount,
  trades
}: AccountsSidebarProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'LIVE' | 'DEMO'>('LIVE');
  const [newAccBalance, setNewAccBalance] = useState('10000');

  // Edit Account state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<'LIVE' | 'DEMO'>('LIVE');
  const [editBalance, setEditBalance] = useState('10000');

  // Group accounts
  const activeAccounts = accounts.filter(a => !a.isArchived);
  const archivedAccounts = accounts.filter(a => a.isArchived);

  // Helper to calculate PnL of trades under a specific account
  const calculateAccountPnL = (accId: string) => {
    return trades
      .filter(t => {
        // Backwards compatibility for old trades
        if (!t.accountId) {
          if (accId === 'acc-live') return t.userId !== 'demo';
          if (accId === 'acc-demo') return t.userId === 'demo';
          return false;
        }
        return t.accountId === accId;
      })
      .reduce((sum, t) => sum + (t.pnl || 0), 0);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) return;
    
    onAddAccount(
      newAccName.trim(),
      newAccType,
      parseFloat(newAccBalance) || 0
    );
    
    setNewAccName('');
    setShowAddForm(false);
  };

  const startEditing = (acc: TradingAccount) => {
    setEditingId(acc.id);
    setEditName(acc.name);
    setEditType(acc.type);
    setEditBalance(acc.balance.toString());
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;

    onEditAccount(
      editingId,
      editName.trim(),
      editType,
      parseFloat(editBalance) || 0
    );

    setEditingId(null);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(val);
  };

  return (
    <aside 
      id="accounts-sidebar" 
      className={`bg-white dark:bg-[#11111d] border-l border-slate-100 dark:border-[#1e1e2d] h-screen sticky top-0 flex flex-col justify-between shrink-0 z-20 transition-all duration-300 ${
        isOpen ? 'w-80' : 'w-16'
      }`}
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-100 dark:border-[#1e1e2d] flex items-center justify-between">
        {isOpen && (
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-white tracking-wide">
              Trading Accounts
            </h3>
          </div>
        )}
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-pointer"
          title={isOpen ? "Close menu" : "Open menu"}
        >
          {isOpen ? "◀" : "▶"}
        </button>
      </div>

      {isOpen ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin">
          
          {/* Quick Stats Summary */}
          <div className="bg-slate-50 dark:bg-zinc-900/60 p-3 rounded-xl border border-slate-100 dark:border-zinc-800/40">
            <div className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold mb-1 uppercase tracking-wider">
              Total Active Balance
            </div>
            <div className="text-lg font-bold text-slate-800 dark:text-white">
              {formatCurrency(
                activeAccounts.reduce((sum, acc) => sum + acc.balance + calculateAccountPnL(acc.id), 0)
              )}
            </div>
          </div>

          {/* 1. ACTIVE ACCOUNTS SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
              <span>Active Accounts ({activeAccounts.length})</span>
              <button 
                onClick={() => setShowAddForm(!showAddForm)}
                className="p-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 transition-all cursor-pointer"
                title="Create new account"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Add Account Inline Form */}
            {showAddForm && (
              <form onSubmit={handleFormSubmit} className="bg-slate-50 dark:bg-zinc-900/80 p-3 rounded-xl border border-indigo-100 dark:border-indigo-950/40 space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-zinc-400 mb-1 uppercase tracking-wider">Account Name</label>
                  <input 
                    type="text" 
                    value={newAccName} 
                    onChange={e => setNewAccName(e.target.value)}
                    placeholder="e.g. Demo 1" 
                    className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-zinc-400 mb-1 uppercase tracking-wider">Type</label>
                    <select 
                      value={newAccType}
                      onChange={e => setNewAccType(e.target.value as 'LIVE' | 'DEMO')}
                      className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-1.5 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="LIVE">Live</option>
                      <option value="DEMO">Demo</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-zinc-400 mb-1 uppercase tracking-wider">Initial Balance ($)</label>
                    <input 
                      type="number" 
                      value={newAccBalance} 
                      onChange={e => setNewAccBalance(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-1.5 justify-end pt-1">
                  <button 
                    type="button" 
                    onClick={() => setShowAddForm(false)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-[10px] font-semibold rounded text-slate-600 dark:text-zinc-300 cursor-pointer uppercase tracking-wider"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold rounded cursor-pointer uppercase tracking-wider"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {activeAccounts.map(acc => {
                const isSelected = selectedAccount === acc.id;
                const accPnL = calculateAccountPnL(acc.id);
                const currentBalance = acc.balance + accPnL;

                if (editingId === acc.id) {
                  return (
                    <form 
                      key={acc.id}
                      onSubmit={handleEditSubmit} 
                      onClick={(e) => e.stopPropagation()} 
                      className="p-3 rounded-xl border border-indigo-300 dark:border-indigo-900 bg-indigo-50/10 dark:bg-zinc-900/40 space-y-2 text-left"
                    >
                      <div className="text-[10px] font-black text-indigo-500 uppercase tracking-wider">
                        Edit Account
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-400 dark:text-zinc-500 mb-0.5 uppercase tracking-wider">Name</label>
                        <input 
                          type="text" 
                          value={editName} 
                          onChange={e => setEditName(e.target.value)}
                          className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                          required
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 dark:text-zinc-500 mb-0.5 uppercase tracking-wider">Type</label>
                          <select 
                            value={editType}
                            onChange={e => setEditType(e.target.value as 'LIVE' | 'DEMO')}
                            className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-1.5 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                          >
                            <option value="LIVE">Live</option>
                            <option value="DEMO">Demo</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 dark:text-zinc-500 mb-0.5 uppercase tracking-wider">Balance ($)</label>
                          <input 
                            type="number" 
                            value={editBalance} 
                            onChange={e => setEditBalance(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                            required
                          />
                        </div>
                      </div>
                      <div className="flex gap-1.5 justify-end pt-1">
                        <button 
                          type="button" 
                          onClick={() => setEditingId(null)}
                          className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-[9px] font-bold rounded text-slate-600 dark:text-zinc-300 cursor-pointer uppercase tracking-wider"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit" 
                          className="px-2 py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-bold rounded cursor-pointer uppercase tracking-wider"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div 
                    key={acc.id}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group ${
                      isSelected 
                        ? 'bg-indigo-500/5 border-indigo-500 shadow-sm' 
                        : 'bg-white dark:bg-zinc-900 border-slate-100 dark:border-zinc-800/80 hover:border-slate-200 dark:hover:border-zinc-700'
                    }`}
                    onClick={() => setSelectedAccount(acc.id)}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${acc.type === 'LIVE' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                        <span className="text-xs font-bold text-slate-800 dark:text-white">{acc.name}</span>
                      </div>
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                        acc.type === 'LIVE' 
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400' 
                          : 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400'
                      }`}>
                        {acc.type}
                      </span>
                    </div>

                    <div className="flex justify-between items-baseline mb-2">
                      <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-semibold">Total Equity:</span>
                      <span className="text-sm font-black text-slate-800 dark:text-white">{formatCurrency(currentBalance)}</span>
                    </div>

                    <div className="flex justify-between items-center border-t border-slate-50 dark:border-zinc-800/50 pt-2">
                      <div className="flex items-center gap-1 text-[10px] font-semibold">
                        <span className="text-slate-400 dark:text-zinc-400">P&L:</span>
                        <span className={accPnL >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                          {accPnL >= 0 ? '+' : ''}{formatCurrency(accPnL)}
                        </span>
                      </div>

                      {/* Hover Actions */}
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditing(acc);
                          }}
                          className="p-1 rounded bg-slate-50 dark:bg-zinc-850 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-indigo-500 cursor-pointer"
                          title="Edit account"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            onArchiveAccount(acc.id);
                          }}
                          className="p-1 rounded bg-slate-50 dark:bg-zinc-850 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-indigo-500 cursor-pointer"
                          title="Archive account"
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm('Are you sure you want to delete this account? All associated trades will lose their account link.')) {
                              onDeleteAccount(acc.id);
                            }
                          }}
                          className="p-1 rounded bg-slate-50 dark:bg-zinc-850 hover:bg-red-500/10 text-slate-400 hover:text-red-500 cursor-pointer"
                          title="Delete account"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. ARCHIVED ACCOUNTS SECTION */}
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-zinc-800/80">
            <div className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
              Archived Accounts ({archivedAccounts.length})
            </div>

            {archivedAccounts.length === 0 ? (
              <p className="text-[10px] text-slate-400 dark:text-zinc-500 text-center py-2">No archived accounts</p>
            ) : (
              <div className="space-y-2">
                {archivedAccounts.map(acc => {
                  const isSelected = selectedAccount === acc.id;
                  const accPnL = calculateAccountPnL(acc.id);
                  const currentBalance = acc.balance + accPnL;

                  if (editingId === acc.id) {
                    return (
                      <form 
                        key={acc.id}
                        onSubmit={handleEditSubmit} 
                        onClick={(e) => e.stopPropagation()} 
                        className="p-3 rounded-xl border border-indigo-300 dark:border-indigo-900 bg-indigo-50/10 dark:bg-zinc-900/40 space-y-2 text-left"
                      >
                        <div className="text-[10px] font-black text-indigo-500 uppercase tracking-wider">
                          Edit Account
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 dark:text-zinc-500 mb-0.5 uppercase tracking-wider">Name</label>
                          <input 
                            type="text" 
                            value={editName} 
                            onChange={e => setEditName(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                            required
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[9px] font-bold text-slate-400 dark:text-zinc-500 mb-0.5 uppercase tracking-wider">Type</label>
                            <select 
                              value={editType}
                              onChange={e => setEditType(e.target.value as 'LIVE' | 'DEMO')}
                              className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-1.5 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                            >
                              <option value="LIVE">Live</option>
                              <option value="DEMO">Demo</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-slate-400 dark:text-zinc-500 mb-0.5 uppercase tracking-wider">Balance ($)</label>
                            <input 
                              type="number" 
                              value={editBalance} 
                              onChange={e => setEditBalance(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                              required
                            />
                          </div>
                        </div>
                        <div className="flex gap-1.5 justify-end pt-1">
                          <button 
                            type="button" 
                            onClick={() => setEditingId(null)}
                            className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-[9px] font-bold rounded text-slate-600 dark:text-zinc-300 cursor-pointer uppercase tracking-wider"
                          >
                            Cancel
                          </button>
                          <button 
                            type="submit" 
                            className="px-2 py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-bold rounded cursor-pointer uppercase tracking-wider"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div 
                      key={acc.id}
                      className={`p-2.5 rounded-xl border bg-slate-50/50 dark:bg-zinc-900/40 border-slate-100 dark:border-zinc-800/40 opacity-70 hover:opacity-100 transition-all cursor-pointer flex flex-col justify-between group ${
                        isSelected ? 'border-indigo-400/60 bg-indigo-50/5' : ''
                      }`}
                      onClick={() => setSelectedAccount(acc.id)}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300">{acc.name}</span>
                        <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
                          {acc.type}
                        </span>
                      </div>

                      <div className="flex justify-between items-center pt-1.5 border-t border-slate-100/50 dark:border-zinc-800/20">
                        <span className="text-[10px] font-bold text-slate-700 dark:text-zinc-300">{formatCurrency(currentBalance)}</span>
                        
                        <div className="flex gap-1">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditing(acc);
                            }}
                            className="p-1 rounded bg-white dark:bg-zinc-800 hover:bg-indigo-500/10 text-slate-500 hover:text-indigo-500 cursor-pointer"
                            title="Edit account"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnarchiveAccount(acc.id);
                            }}
                            className="p-1 rounded bg-white dark:bg-zinc-800 hover:bg-emerald-500/10 text-slate-500 hover:text-emerald-500 cursor-pointer"
                            title="Restore from archive"
                          >
                            <ArchiveRestore className="w-3 h-3" />
                          </button>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm('Are you sure you want to delete this account?')) {
                                onDeleteAccount(acc.id);
                              }
                            }}
                            className="p-1 rounded bg-white dark:bg-zinc-800 hover:bg-red-500/10 text-slate-400 hover:text-red-500 cursor-pointer"
                            title="Delete account"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      ) : (
        /* Mini collapsed display showing active accounts as tiny indicators */
        <div className="flex-1 flex flex-col items-center gap-4 py-6">
          <button 
            onClick={() => setShowAddForm(true)}
            className="p-2 rounded-full bg-indigo-600 text-white hover:bg-indigo-700"
            title="New Account"
          >
            <Plus className="w-4 h-4" />
          </button>
          
          <div className="h-px bg-slate-100 dark:bg-zinc-800 w-8" />

          {activeAccounts.map(acc => {
            const isSelected = selectedAccount === acc.id;
            return (
              <button 
                key={acc.id}
                onClick={() => setSelectedAccount(acc.id)}
                className={`p-2 rounded-lg border flex items-center justify-center relative group transition-all ${
                  isSelected 
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500' 
                    : 'border-slate-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 text-slate-400 hover:text-slate-600 dark:text-zinc-500'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span className={`absolute -left-1 -bottom-1 w-2.5 h-2.5 rounded-full ${acc.type === 'LIVE' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                
                {/* Collapsed Tooltip */}
                <div className="absolute left-12 top-1/2 -translate-y-1/2 bg-slate-900 dark:bg-zinc-950 text-white text-[10px] rounded px-2 py-1 shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-30">
                  {acc.name} ({formatCurrency(acc.balance)})
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Footer view select to clear filters */}
      {isOpen && selectedAccount !== 'all' && (
        <div className="p-4 border-t border-slate-100 dark:border-[#1e1e2d]">
          <button 
            onClick={() => setSelectedAccount('all')}
            className="w-full bg-slate-50 hover:bg-slate-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-100 dark:border-zinc-800 text-xs font-bold text-indigo-600 dark:text-indigo-400 py-2 rounded-xl transition-all cursor-pointer text-center uppercase tracking-wider"
          >
            Show All Accounts
          </button>
        </div>
      )}
    </aside>
  );
}
