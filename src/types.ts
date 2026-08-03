export interface Trade {
  id: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  quantity: number;
  pnl: number; // calculated as: (exitPrice - entryPrice) * quantity * (direction === 'BUY' ? 1 : -1)
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  chartUrl?: string; // Google Drive Web Link or placeholder (Image 1)
  chartUrl2?: string; // Image 2
  videoUrl?: string; // Link to YouTube/Loom/Vimeo/Direct Video
  videoBase64?: string; // Captured uploaded MP4/WebM video base64 data
  driveFileId?: string; // Google Drive File ID
  notes?: string;
  status: 'OPEN' | 'CLOSED';
  userId: string;
  accountId?: string;
  createdAt: string;
}

export interface WidgetLayout {
  id: string;
  title: string;
  visible: boolean;
  order: number;
  gridSpan: string; // e.g., 'col-span-12', 'col-span-6', 'col-span-4'
}

export interface ZellaScoreMetrics {
  consistency: number; // 0-100
  profitFactor: number; // 0-100 normalized
  avgWinLoss: number; // 0-100 normalized
  maxDrawdown: number; // 0-100 normalized (lower is better, so inverted)
  recoveryFactor: number; // 0-100 normalized
  overallScore: number; // 0-100
}

export interface ChatMessage {
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
