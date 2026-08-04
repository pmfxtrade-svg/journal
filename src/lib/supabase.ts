import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://bimlmssnuzffbbeguyda.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJpbWxtc3NudXpmZmJiZWd1eWRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU2NDcxMjQsImV4cCI6MjEwMTIyMzEyNH0.E4dM5GD1WzdsxVZ5I5ImIej4iQqwSds7YU5Ik3vBHXQ';

// Initialize Supabase Client
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  }
});

export interface SupabaseUser {
  id: string;
  email?: string;
  displayName?: string;
}

// Sign Up with Email, Password and Display Name
export const signUpWithEmail = async (email: string, password: string, displayName?: string): Promise<SupabaseUser> => {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName || email.split('@')[0],
        },
      },
    });

    if (error) throw error;
    if (!data.user) throw new Error('Could not create account');

    return {
      id: data.user.id,
      email: data.user.email,
      displayName: data.user.user_metadata?.display_name || displayName,
    };
  } catch (error) {
    console.error('Supabase Sign-Up Error:', error);
    throw error;
  }
};

// Sign In with Email and Password
export const signInWithEmail = async (email: string, password: string): Promise<SupabaseUser> => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    if (!data.user) throw new Error('Failed to sign in');

    return {
      id: data.user.id,
      email: data.user.email,
      displayName: data.user.user_metadata?.display_name,
    };
  } catch (error) {
    console.error('Supabase Sign-In Error:', error);
    throw error;
  }
};

// Sign Out
export const signOutUser = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) console.error('Supabase Sign-Out Error:', error);
};

// Initialize Supabase Auth State Listener
export const initAuth = (
  onAuthSuccess?: (user: SupabaseUser) => void,
  onAuthFailure?: () => void
) => {
  // Check active session immediately
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session?.user) {
      if (onAuthSuccess) {
        onAuthSuccess({
          id: session.user.id,
          email: session.user.email,
          displayName: session.user.user_metadata?.display_name,
        });
      }
    } else {
      if (onAuthFailure) onAuthFailure();
    }
  });

  // Listen for changes
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      if (onAuthSuccess) {
        onAuthSuccess({
          id: session.user.id,
          email: session.user.email,
          displayName: session.user.user_metadata?.display_name,
        });
      }
    } else {
      if (onAuthFailure) onAuthFailure();
    }
  });

  return () => {
    subscription.unsubscribe();
  };
};

// ============================================================================
// SUPABASE TRADES & ACCOUNTS DB SYNC FUNCTIONS
// ============================================================================

export function tradeToSupabaseRow(t: any, userId?: string) {
  return {
    id: t.id,
    symbol: t.symbol,
    direction: t.direction,
    entry_price: t.entryPrice,
    exit_price: t.exitPrice,
    stop_loss: t.stopLoss ?? null,
    take_profit: t.takeProfit ?? null,
    quantity: t.quantity,
    pnl: t.pnl,
    date: t.date,
    time: t.time ?? null,
    chart_url: t.chartUrl ?? null,
    chart_url2: t.chartUrl2 ?? null,
    video_url: t.videoUrl ?? null,
    drive_file_id: t.driveFileId ?? null,
    notes: t.notes ?? null,
    status: t.status,
    user_id: userId || t.userId || 'anon',
    account_id: t.accountId ?? null,
    created_at: t.createdAt || new Date().toISOString()
  };
}

export function supabaseRowToTrade(row: any): any {
  return {
    id: row.id,
    symbol: row.symbol,
    direction: row.direction,
    entryPrice: Number(row.entry_price || 0),
    exitPrice: Number(row.exit_price || 0),
    stopLoss: row.stop_loss != null ? Number(row.stop_loss) : undefined,
    takeProfit: row.take_profit != null ? Number(row.take_profit) : undefined,
    quantity: Number(row.quantity || 0),
    pnl: Number(row.pnl || 0),
    date: row.date || '',
    time: row.time || '',
    chartUrl: row.chart_url || undefined,
    chartUrl2: row.chart_url2 || undefined,
    videoUrl: row.video_url || undefined,
    driveFileId: row.drive_file_id || undefined,
    notes: row.notes || undefined,
    status: row.status || 'CLOSED',
    userId: row.user_id || 'anon',
    accountId: row.account_id || undefined,
    createdAt: row.created_at || new Date().toISOString()
  };
}

export function accountToSupabaseRow(acc: any, userId?: string) {
  return {
    id: acc.id,
    name: acc.name,
    balance: acc.balance,
    currency: acc.currency || 'USD',
    is_default: Boolean(acc.isDefault),
    is_archived: Boolean(acc.isArchived),
    user_id: userId || acc.userId || 'anon'
  };
}

export function supabaseRowToAccount(row: any): any {
  return {
    id: row.id,
    name: row.name || 'Account',
    balance: Number(row.balance || 0),
    currency: row.currency || 'USD',
    isDefault: Boolean(row.is_default),
    isArchived: Boolean(row.is_archived),
    userId: row.user_id || 'anon'
  };
}

/**
 * Test if Supabase database tables are accessible
 */
export async function testSupabaseConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const { error } = await supabase.from('trades').select('id').limit(1);
    if (error) {
      if (error.code === '42P01' || error.message.includes('does not exist')) {
        return { success: false, message: 'Table "trades" does not exist yet. Please copy and run the SQL schema in your Supabase SQL Editor.' };
      }
      return { success: false, message: `Supabase Error: ${error.message}` };
    }
    return { success: true, message: 'Supabase database is connected and ready!' };
  } catch (err: any) {
    return { success: false, message: err.message || 'Connection failed' };
  }
}

/**
 * Fetch all trades from Supabase
 */
export async function fetchTradesFromSupabase(userId?: string): Promise<any[]> {
  try {
    let query = supabase.from('trades').select('*');
    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      query = query.eq('user_id', 'anon');
    }
    const { data, error } = await query.order('date', { ascending: false });
    if (error) {
      console.error('Error fetching trades from Supabase:', error);
      return [];
    }
    if (!data) return [];
    return data.map(supabaseRowToTrade);
  } catch (err) {
    console.error('Exception fetching trades from Supabase:', err);
    return [];
  }
}

/**
 * Save or update a single trade in Supabase
 */
export async function saveTradeToSupabase(trade: any, userId?: string): Promise<boolean> {
  try {
    const row = tradeToSupabaseRow(trade, userId);
    const { error } = await supabase.from('trades').upsert(row, { onConflict: 'id' });
    if (error) {
      console.error('Error saving trade to Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Exception saving trade to Supabase:', err);
    return false;
  }
}

/**
 * Delete a trade from Supabase
 */
export async function deleteTradeFromSupabase(tradeId: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('trades').delete().eq('id', tradeId);
    if (error) {
      console.error('Error deleting trade from Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Exception deleting trade from Supabase:', err);
    return false;
  }
}

/**
 * Sync all local trades to Supabase in batch
 */
export async function syncAllTradesToSupabase(trades: any[], userId?: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    if (trades.length === 0) {
      return { success: true, count: 0 };
    }
    const rows = trades.map(t => tradeToSupabaseRow(t, userId));
    const { error } = await supabase.from('trades').upsert(rows, { onConflict: 'id' });
    if (error) {
      console.error('Error syncing trades to Supabase:', error);
      return { success: false, count: 0, error: error.message };
    }
    return { success: true, count: trades.length };
  } catch (err: any) {
    console.error('Exception syncing trades to Supabase:', err);
    return { success: false, count: 0, error: err.message };
  }
}

/**
 * Fetch all accounts from Supabase
 */
export async function fetchAccountsFromSupabase(userId?: string): Promise<any[]> {
  try {
    let query = supabase.from('accounts').select('*');
    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      query = query.eq('user_id', 'anon');
    }
    const { data, error } = await query;
    if (error) {
      console.error('Error fetching accounts from Supabase:', error);
      return [];
    }
    if (!data) return [];
    return data.map(supabaseRowToAccount);
  } catch (err) {
    console.error('Exception fetching accounts from Supabase:', err);
    return [];
  }
}

/**
 * Sync all local accounts to Supabase in batch
 */
export async function syncAllAccountsToSupabase(accounts: any[], userId?: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    if (accounts.length === 0) {
      return { success: true, count: 0 };
    }
    const rows = accounts.map(a => accountToSupabaseRow(a, userId));
    const { error } = await supabase.from('accounts').upsert(rows, { onConflict: 'id' });
    if (error) {
      console.error('Error syncing accounts to Supabase:', error);
      return { success: false, count: 0, error: error.message };
    }
    return { success: true, count: accounts.length };
  } catch (err: any) {
    console.error('Exception syncing accounts to Supabase:', err);
    return { success: false, count: 0, error: err.message };
  }
}

/**
 * Save or update a single account in Supabase
 */
export async function saveAccountToSupabase(account: any, userId?: string): Promise<boolean> {
  try {
    const row = accountToSupabaseRow(account, userId);
    const { error } = await supabase.from('accounts').upsert(row, { onConflict: 'id' });
    if (error) {
      console.error('Error saving account to Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Exception saving account to Supabase:', err);
    return false;
  }
}

/**
 * Delete a single account from Supabase
 */
export async function deleteAccountFromSupabase(accountId: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('accounts').delete().eq('id', accountId);
    if (error) {
      console.error('Error deleting account from Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Exception deleting account from Supabase:', err);
    return false;
  }
}


