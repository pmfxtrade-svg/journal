import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Video, 
  FolderOpen, 
  Image as ImageIcon,
  Download,
  Upload,
  Database,
  Trash2,
  Check,
  AlertCircle,
  RefreshCw,
  FileJson,
  Layers,
  HelpCircle
} from 'lucide-react';
import { 
  saveVideoDirectoryHandle,
  getVideoDirectoryHandle,
  getAllLocalImages,
  saveLocalImage,
  deleteLocalImage
} from '../lib/imageStorage';
import { Trade } from '../types';
import { TradingAccount } from './AccountsSidebar';

interface SettingsModalProps {
  onClose: () => void;
  trades: Trade[];
  accounts: TradingAccount[];
  onRestore: (trades: Trade[], accounts: TradingAccount[], images: Record<string, string>, overwrite: boolean) => Promise<void>;
}

export default function SettingsModal({ onClose, trades, accounts, onRestore }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'media' | 'backup'>('backup');
  
  // Local Media Folder config states
  const [mediaFolderStatus, setMediaFolderStatus] = useState<string | null>(null);
  const [isPickerSupported, setIsPickerSupported] = useState(true);

  // Backup & Storage states
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [dbStats, setDbStats] = useState<{ count: number; sizeKb: number } | null>(null);
  
  // Import/Restore states
  const [importSummary, setImportSummary] = useState<{
    tradesCount: number;
    accountsCount: number;
    imagesCount: number;
    exportedAt?: string;
    version?: string;
    data: any;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setIsPickerSupported('showDirectoryPicker' in window);
    getVideoDirectoryHandle().then(handle => {
      if (handle) {
        setMediaFolderStatus(`Linked folder: "${handle.name}"`);
      } else {
        setMediaFolderStatus("No folder linked yet.");
      }
    });
    loadDbStats();
  }, []);

  // Compute actual trade images storage metrics from IndexedDB
  const loadDbStats = async () => {
    try {
      const allImages = await getAllLocalImages();
      let count = 0;
      let totalLength = 0;
      for (const [key, value] of Object.entries(allImages)) {
        // Only count actual trade images (excluding system parameters or video items)
        if (
          !key.startsWith('__') && 
          !key.endsWith('-video') && 
          typeof value === 'string' && 
          value.startsWith('data:image/')
        ) {
          count++;
          totalLength += value.length;
        }
      }
      // Estimated bytes from base64 length
      const sizeKb = Math.round((totalLength * 0.75) / 1024);
      setDbStats({ count, sizeKb });
    } catch (err) {
      console.error("Failed to load IndexedDB statistics:", err);
    }
  };

  const handleSelectMediaFolder = async () => {
    try {
      if (!('showDirectoryPicker' in window)) {
        alert("Your browser does not support directory selection.");
        return;
      }
      const handle = await (window as any).showDirectoryPicker();
      await saveVideoDirectoryHandle(handle);
      setMediaFolderStatus(`Folder "${handle.name}" successfully linked & saved!`);
    } catch (err: any) {
      console.error(err);
      if (err.name !== 'AbortError') {
        alert("Failed to select folder: " + err.message);
      }
    }
  };

  // Export JSON Backup of trades, accounts, and images inside IndexedDB
  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      // 1. Fetch all local images
      const allImages = await getAllLocalImages();
      
      // 2. Filter out non-image variables or videos
      const filteredImages: Record<string, string> = {};
      for (const [key, value] of Object.entries(allImages)) {
        if (
          !key.startsWith('__') && 
          !key.endsWith('-video') && 
          typeof value === 'string' && 
          value.startsWith('data:image/')
        ) {
          filteredImages[key] = value;
        }
      }

      // 3. Construct backup model
      const backupPayload = {
        version: '1.1',
        exportedAt: new Date().toISOString(),
        trades: trades,
        accounts: accounts,
        images: filteredImages
      };

      // 4. Download JSON file
      const jsonString = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ZellaJournal_Backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("Backup export failed:", err);
      alert("Error exporting backup: " + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Process file selection for Import
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    setImportSuccess(null);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || !Array.isArray(parsed.trades) || !Array.isArray(parsed.accounts)) {
          setImportError("فایل انتخابی معتبر نیست. فایل باید حاوی لیست معاملات و حساب‌ها باشد.");
          return;
        }

        const imagesCount = parsed.images ? Object.keys(parsed.images).length : 0;

        setImportSummary({
          tradesCount: parsed.trades.length,
          accountsCount: parsed.accounts.length,
          imagesCount,
          exportedAt: parsed.exportedAt,
          version: parsed.version,
          data: parsed
        });
      } catch (err: any) {
        setImportError("خطا در تجزیه فایل JSON: " + err.message);
      }
    };
    reader.readAsText(file);
  };

  // Confirm and perform full overwrite restore
  const handleConfirmOverwrite = async () => {
    if (!importSummary) return;
    setIsImporting(true);
    setImportError(null);
    try {
      const { data } = importSummary;
      await onRestore(data.trades, data.accounts, data.images || {}, true);
      setImportSuccess("تمامی اطلاعات با موفقیت بازیابی و جایگزین شدند!");
      setImportSummary(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadDbStats();
    } catch (err: any) {
      setImportError("خطا در بازیابی اطلاعات: " + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  // Confirm and perform merge restore
  const handleConfirmMerge = async () => {
    if (!importSummary) return;
    setIsImporting(true);
    setImportError(null);
    try {
      const { data } = importSummary;

      // Merge trades by ID
      const mergedTrades = [...trades];
      const existingTradeIds = new Set(trades.map(t => t.id));
      data.trades.forEach((t: any) => {
        if (!existingTradeIds.has(t.id)) {
          mergedTrades.push(t);
        }
      });

      // Merge accounts by ID
      const mergedAccounts = [...accounts];
      const existingAccountIds = new Set(accounts.map(a => a.id));
      data.accounts.forEach((a: any) => {
        if (!existingAccountIds.has(a.id)) {
          mergedAccounts.push(a);
        }
      });

      await onRestore(mergedTrades, mergedAccounts, data.images || {}, false);
      setImportSuccess("اطلاعات پشتیبان با موفقیت با داده‌های فعلی ادغام شدند!");
      setImportSummary(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadDbStats();
    } catch (err: any) {
      setImportError("خطا در ادغام اطلاعات: " + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div id="settings-modal-overlay" className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in font-sans text-left">
      <div 
        id="settings-modal-container"
        className="bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col transition-all text-left"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-850/60 bg-slate-50 dark:bg-zinc-900/50 shrink-0">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-50">
              تنظیمات برنامه و مدیریت داده‌ها (Settings & Data Backup)
            </h3>
          </div>
          <button 
            id="close-settings-modal"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 border-b border-slate-100 dark:border-zinc-850 bg-slate-50/55 dark:bg-zinc-900/20 p-1 gap-1">
          <button
            id="tab-btn-backup"
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`py-2 text-[10px] sm:text-xs font-extrabold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-white dark:bg-zinc-850 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <FileJson className="w-4 h-4" />
            <span>پشتیبان‌گیری (JSON Backup)</span>
          </button>
          <button
            id="tab-btn-media"
            type="button"
            onClick={() => setActiveTab('media')}
            className={`py-2 text-[10px] sm:text-xs font-extrabold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'media'
                ? 'bg-white dark:bg-zinc-850 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>رسانه محلی (Local Folder)</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[65vh]">
          
          {/* TAB 1: MEDIA FOLDER */}
          {activeTab === 'media' && (
            <div className="space-y-4 animate-fade-in text-left">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                  <Video className="w-4 h-4 text-indigo-500" />
                  <ImageIcon className="w-4 h-4 text-emerald-500" />
                  Local Media Folder Mapping (مسیردهی پوشه محلی)
                </h4>
                <p className="text-[11px] text-slate-450 dark:text-zinc-500 leading-relaxed">
                  Link a local folder on your PC to load all trade images and videos directly from your hard drive. This eliminates database bloating and allows instant loading without storing huge files in the cloud or browser storage.
                </p>
                <p className="text-[11px] text-indigo-650 dark:text-indigo-400 leading-relaxed font-semibold text-right" dir="rtl">
                  روش کار: تمامی عکس‌ها و ویدیوهای ترید خود را در یک پوشه واحد روی کامپیوتر خود قرار دهید. این پوشه را در اینجا لینک کنید. سپس در فرم افزودن ترید، فقط نام فایل‌ها را وارد کنید. فایل‌ها بدون اشغال کردن حجم مرورگر یا سرور لود می‌شوند!
                </p>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-zinc-850/50 rounded-2xl border border-slate-150 dark:border-zinc-800/80 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 font-sans">Media Directory Status</p>
                    <p className="text-[10px] text-indigo-500 dark:text-indigo-400 font-extrabold">{mediaFolderStatus}</p>
                  </div>
                  <button
                    id="select-media-folder-btn"
                    type="button"
                    onClick={handleSelectMediaFolder}
                    className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] px-3.5 py-2.5 rounded-xl shadow-md hover:shadow-indigo-500/10 active:scale-98 transition-all cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Select Folder (انتخاب پوشه)</span>
                  </button>
                </div>

                {!isPickerSupported && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/25 border border-amber-150 dark:border-amber-900/30 rounded-xl text-[10px] text-amber-700 dark:text-amber-400 leading-normal">
                    Note: Your current browser does not support folder directories access natively. Please use a Chromium-based browser (Chrome, Edge).
                  </div>
                )}
              </div>

              <div className="space-y-2 text-[10px] text-slate-450 dark:text-zinc-500 leading-relaxed" dir="rtl">
                <p className="font-bold text-slate-700 dark:text-zinc-350 text-right">💡 نکات مهم:</p>
                <div className="space-y-1 pr-4 list-decimal text-right">
                  <p>۱. پس از بستن کامل مرورگر و باز کردن مجدد، برای امنیت مجدداً از شما تاییدیه دسترسی می‌خواهد که با کلیک روی دکمه «تایید دسترسی» در زیر ویدیوها مجدداً فعال می‌شود.</p>
                  <p>۲. برای اضافه کردن ویدیو به ترید، در فرم افزودن نام فایل ویدیو را بنویسید (مثلاً <code>trade1.mp4</code>).</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BACKUP & RESTORE JSON */}
          {activeTab === 'backup' && (
            <div className="space-y-5 animate-fade-in text-right" dir="rtl">
              
              {/* Storage Stats Dashboard */}
              <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 dark:bg-zinc-850/50 border border-slate-100 dark:border-zinc-800 rounded-2xl">
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold mb-0.5">تعداد معاملات</p>
                  <p className="text-lg font-black text-slate-800 dark:text-zinc-100 font-mono">{trades.length}</p>
                </div>
                <div className="text-center border-l border-r border-slate-150 dark:border-zinc-800/60">
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold mb-0.5">عکس‌ها در IndexedDB</p>
                  <p className="text-lg font-black text-emerald-500 font-mono">{dbStats ? dbStats.count : '...'}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold mb-0.5">حجم حدودی عکس‌ها</p>
                  <p className="text-lg font-black text-indigo-500 font-mono">{dbStats ? `${(dbStats.sizeKb / 1024).toFixed(1)} MB` : '...'}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-black text-slate-800 dark:text-zinc-250 flex items-center gap-1.5 justify-end">
                  <span>دانلود فایل پشتیبان کامل (JSON)</span>
                  <FileJson className="w-4 h-4 text-indigo-500" />
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed text-right">
                  شما می‌توانید یک فایل پشتیبان کامل با پسوند JSON از تمامی <strong>معاملات</strong>، <strong>حساب‌های معاملاتی</strong> و **تصاویر تریدها (عکس‌های نمودار)** که در پایگاه‌داده داخلی (IndexedDB) مرورگر ذخیره شده‌اند دانلود کنید.
                </p>
                <p className="text-[10px] text-indigo-500 dark:text-indigo-400 bg-indigo-500/5 p-2 rounded-lg leading-relaxed text-right border border-indigo-500/10">
                  ⚠️ <strong>توجه به حریم خصوصی و بهینه‌سازی:</strong> طبق خواسته شما، ویدیوهای حجیم به دلیل سنگین بودن و پر کردن فضای مرورگر در دیتابیس IndexedDB ذخیره نمی‌شوند و به جای آن به عنوان فایل محلی روی سیستم شما باقی می‌مانند. فایل بکاپ شامل اطلاعات متنی و عکس‌های فشرده‌شده نمودارهای ترید است.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 justify-end">
                <button
                  id="export-backup-json-btn"
                  type="button"
                  onClick={handleExportBackup}
                  disabled={isExporting}
                  className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs px-5 py-3 rounded-xl shadow-lg hover:shadow-indigo-500/10 active:scale-98 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isExporting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>در حال آماده‌سازی فایل...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>دانلود بکاپ کامل (Export JSON)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Restore Box */}
              <div className="border-t border-slate-100 dark:border-zinc-800 pt-5 space-y-4">
                <h4 className="text-xs font-black text-slate-800 dark:text-zinc-250 flex items-center gap-1.5 justify-end">
                  <span>بازیابی نسخه پشتیبان (Import / Restore)</span>
                  <Upload className="w-4 h-4 text-emerald-500" />
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 text-right leading-relaxed">
                  فایل پشتیبان با پسوند JSON را که قبلاً دانلود کرده‌اید انتخاب کنید تا اطلاعات حساب‌ها، معاملات و تصاویر نمودارهای آن در برنامه بازیابی شوند.
                </p>

                {/* Hidden File Input & Manual Trigger */}
                <div className="flex flex-col items-center justify-center p-4 border border-dashed border-slate-250 dark:border-zinc-800 rounded-2xl bg-slate-50/50 dark:bg-zinc-900/40">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".json"
                    className="hidden"
                  />
                  <button
                    id="trigger-file-picker-btn"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-250 hover:bg-slate-200 dark:hover:bg-zinc-750 font-black text-xs px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-500" />
                    <span>انتخاب فایل پشتیبان JSON...</span>
                  </button>
                </div>

                {/* Display Feedback Message */}
                {importError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/25 border border-rose-150 dark:border-rose-900/35 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2 justify-end text-right">
                    <span>{importError}</span>
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  </div>
                )}

                {importSuccess && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-150 dark:border-emerald-900/35 rounded-xl text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2 justify-end text-right">
                    <span>{importSuccess}</span>
                    <Check className="w-4 h-4 shrink-0" />
                  </div>
                )}

                {/* Import File Summary Details Card */}
                {importSummary && (
                  <div className="bg-indigo-50/40 dark:bg-indigo-950/15 border border-indigo-150 dark:border-indigo-900/30 p-4 rounded-2xl space-y-4 animate-fade-in text-right">
                    <div className="flex items-center justify-between border-b border-indigo-100/40 dark:border-indigo-900/35 pb-2">
                      <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500">تاریخ بکاپ: {importSummary.exportedAt ? new Date(importSummary.exportedAt).toLocaleDateString('fa-IR') : 'ناشناس'}</span>
                      <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                        <span>فایل آماده بازیابی</span>
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-xl border border-indigo-50/50 dark:border-indigo-950/30 text-center">
                        <p className="text-[9px] text-slate-400 dark:text-zinc-500 font-bold mb-0.5">معاملات</p>
                        <p className="text-sm font-black text-slate-800 dark:text-zinc-200 font-mono">{importSummary.tradesCount}</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-xl border border-indigo-50/50 dark:border-indigo-950/30 text-center">
                        <p className="text-[9px] text-slate-400 dark:text-zinc-500 font-bold mb-0.5">حساب‌ها</p>
                        <p className="text-sm font-black text-slate-800 dark:text-zinc-200 font-mono">{importSummary.accountsCount}</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-xl border border-indigo-50/50 dark:border-indigo-950/30 text-center">
                        <p className="text-[9px] text-slate-400 dark:text-zinc-500 font-bold mb-0.5">تصاویر (IDB)</p>
                        <p className="text-sm font-black text-emerald-500 font-mono">{importSummary.imagesCount}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-650 dark:text-zinc-300">نحوه بازیابی اطلاعات را انتخاب کنید:</p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        {/* Option 1: Merge */}
                        <button
                          id="btn-confirm-merge"
                          type="button"
                          onClick={handleConfirmMerge}
                          disabled={isImporting}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-250 hover:bg-indigo-600 hover:text-white font-extrabold text-[10px] py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>ادغام اطلاعات (پیشنهادی)</span>
                        </button>

                        {/* Option 2: Overwrite */}
                        <button
                          id="btn-confirm-overwrite"
                          type="button"
                          onClick={handleConfirmOverwrite}
                          disabled={isImporting}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:bg-rose-950/15 font-extrabold text-[10px] py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>جایگزینی کامل (پاکسازی موارد قبلی)</span>
                        </button>
                      </div>
                      <p className="text-[9px] text-slate-400 dark:text-zinc-500 text-center">
                        در حالت «ادغام» معاملات تکراری رد می‌شوند و موارد جدید اضافه می‌شوند. در حالت «جایگزینی» معاملات قبلی کاملاً حذف و فقط معاملات فایل لود می‌شوند.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
