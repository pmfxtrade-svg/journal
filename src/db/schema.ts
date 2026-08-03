import { pgTable, text, doublePrecision, timestamp, serial } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Users table matching Firebase Authentication UIDs
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Trades table containing all journaled trade records
export const trades = pgTable('trades', {
  id: text('id').primaryKey(), // Using a unique string ID for compatibility with Firestore and local IDs
  symbol: text('symbol').notNull(),
  direction: text('direction').notNull(), // 'BUY' | 'SELL'
  entryPrice: doublePrecision('entry_price').notNull(),
  exitPrice: doublePrecision('exit_price').notNull(),
  stopLoss: doublePrecision('stop_loss'),
  takeProfit: doublePrecision('take_profit'),
  quantity: doublePrecision('quantity').notNull(),
  pnl: doublePrecision('pnl').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  time: text('time'), // HH:MM
  chartUrl: text('chart_url'),
  driveFileId: text('drive_file_id'),
  notes: text('notes'),
  status: text('status').notNull(), // 'OPEN' | 'CLOSED'
  userId: text('user_id').notNull(), // String Firebase UID
  accountId: text('account_id'),
  createdAt: text('created_at').notNull(),
});

// Define relations (optional, but good for structured joins)
export const usersRelations = relations(users, ({ many }) => ({
  trades: many(trades),
}));

export const tradesRelations = relations(trades, ({ one }) => ({
  user: one(users, {
    fields: [trades.userId],
    references: [users.uid],
  }),
}));
