import { supabase } from '../lib/supabase.ts';
import { Trade } from '../types.ts';

// Get all trades for a specific authenticated user
export async function getTradesByUserId(userId: string): Promise<Trade[]> {
  try {
    const { data, error } = await supabase
      .from('trades')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      // Try camelCase fallback
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('trades')
        .select('*')
        .eq('userId', userId)
        .order('createdAt', { ascending: false });

      if (fallbackError) {
        console.error(`Failed to fetch trades for user ${userId} from Supabase:`, fallbackError);
        return [];
      }
      
      return (fallbackData || []).map((row: any) => ({
        id: row.id,
        symbol: row.symbol,
        direction: row.direction as 'BUY' | 'SELL',
        entryPrice: Number(row.entryPrice),
        exitPrice: Number(row.exitPrice),
        stopLoss: row.stopLoss !== null ? Number(row.stopLoss) : undefined,
        takeProfit: row.takeProfit !== null ? Number(row.takeProfit) : undefined,
        quantity: Number(row.quantity),
        pnl: Number(row.pnl),
        date: row.date,
        time: row.time ?? undefined,
        chartUrl: row.chartUrl ?? undefined,
        driveFileId: row.driveFileId ?? undefined,
        notes: row.notes ?? undefined,
        status: row.status as 'OPEN' | 'CLOSED',
        userId: row.userId,
        accountId: row.accountId ?? undefined,
        createdAt: row.createdAt,
      }));
    }

    if (!data) return [];

    return data.map((row: any) => ({
      id: row.id,
      symbol: row.symbol,
      direction: row.direction as 'BUY' | 'SELL',
      entryPrice: Number(row.entry_price !== undefined ? row.entry_price : row.entryPrice),
      exitPrice: Number(row.exit_price !== undefined ? row.exit_price : row.exitPrice),
      stopLoss: row.stop_loss !== null && row.stop_loss !== undefined ? Number(row.stop_loss) : (row.stopLoss !== null && row.stopLoss !== undefined ? Number(row.stopLoss) : undefined),
      takeProfit: row.take_profit !== null && row.take_profit !== undefined ? Number(row.take_profit) : (row.takeProfit !== null && row.takeProfit !== undefined ? Number(row.takeProfit) : undefined),
      quantity: Number(row.quantity),
      pnl: Number(row.pnl),
      date: row.date,
      time: row.time ?? undefined,
      chartUrl: row.chart_url || row.chartUrl || undefined,
      driveFileId: row.drive_file_id || row.driveFileId || undefined,
      notes: row.notes ?? undefined,
      status: row.status as 'OPEN' | 'CLOSED',
      userId: row.user_id || row.userId,
      accountId: row.account_id || row.accountId || undefined,
      createdAt: row.created_at || row.createdAt,
    }));
  } catch (error) {
    console.error(`Unexpected error in getTradesByUserId:`, error);
    return [];
  }
}

// Add a new trade record
export async function createTrade(tradeData: Trade): Promise<Trade> {
  try {
    const dbRow = {
      id: tradeData.id,
      symbol: tradeData.symbol,
      direction: tradeData.direction,
      entry_price: tradeData.entryPrice,
      exit_price: tradeData.exitPrice,
      stop_loss: tradeData.stopLoss ?? null,
      take_profit: tradeData.takeProfit ?? null,
      quantity: tradeData.quantity,
      pnl: tradeData.pnl,
      date: tradeData.date,
      time: tradeData.time ?? null,
      chart_url: tradeData.chartUrl ?? null,
      drive_file_id: tradeData.driveFileId ?? null,
      notes: tradeData.notes ?? null,
      status: tradeData.status,
      user_id: tradeData.userId,
      account_id: tradeData.accountId ?? null,
      created_at: tradeData.createdAt,
    };

    const { error } = await supabase
      .from('trades')
      .upsert(dbRow, { onConflict: 'id' });

    if (error) {
      console.warn("Failed to insert trade with standard snake_case schema, trying camelCase schema fallback:", error.message);
      
      const fallbackRow = {
        id: tradeData.id,
        symbol: tradeData.symbol,
        direction: tradeData.direction,
        entryPrice: tradeData.entryPrice,
        exitPrice: tradeData.exitPrice,
        stopLoss: tradeData.stopLoss ?? null,
        takeProfit: tradeData.takeProfit ?? null,
        quantity: tradeData.quantity,
        pnl: tradeData.pnl,
        date: tradeData.date,
        time: tradeData.time ?? null,
        chartUrl: tradeData.chartUrl ?? null,
        driveFileId: tradeData.driveFileId ?? null,
        notes: tradeData.notes ?? null,
        status: tradeData.status,
        userId: tradeData.userId,
        accountId: tradeData.accountId ?? null,
        createdAt: tradeData.createdAt,
      };
      
      const { error: fallbackError } = await supabase
        .from('trades')
        .upsert(fallbackRow, { onConflict: 'id' });
        
      if (fallbackError) {
        throw fallbackError;
      }
    }
    return tradeData;
  } catch (error) {
    console.error("Failed to save trade record to Supabase:", error);
    throw new Error("Failed to save trade record to database.", { cause: error });
  }
}

// Delete a trade record (making sure it belongs to the active user for security)
export async function deleteTradeById(id: string, userId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('trades')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      // Try camelCase fallback
      const { error: fallbackError } = await supabase
        .from('trades')
        .delete()
        .eq('id', id)
        .eq('userId', userId);
        
      if (fallbackError) throw fallbackError;
    }
  } catch (error) {
    console.error(`Failed to delete trade ${id} from Supabase:`, error);
    throw new Error("Failed to delete trade record from database.", { cause: error });
  }
}
