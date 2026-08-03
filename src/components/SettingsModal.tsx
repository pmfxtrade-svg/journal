import React, { useState, useEffect } from 'react';
import { 
  X, Video, FolderOpen, Image as ImageIcon
} from 'lucide-react';
import { 
  saveVideoDirectoryHandle,
  getVideoDirectoryHandle
} from '../lib/imageStorage';

interface SettingsModalProps {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: SettingsModalProps) {
  // Local Media Folder config states
  const [mediaFolderStatus, setMediaFolderStatus] = useState<string | null>(null);
  const [isPickerSupported, setIsPickerSupported] = useState(true);

  useEffect(() => {
    setIsPickerSupported('showDirectoryPicker' in window);
    getVideoDirectoryHandle().then(handle => {
      if (handle) {
        setMediaFolderStatus(`Linked folder: "${handle.name}"`);
      } else {
        setMediaFolderStatus("No folder linked yet.");
      }
    });
  }, []);

  const handleSelectMediaFolder = async () => {
    try {
      if (!('showDirectoryPicker' in window)) {
        alert("Your browser does not support directory selection.");
        return;
      }
      const handle = await (window as any).showDirectoryPicker();
      await saveVideoDirectoryHandle(handle); // We can reuse the same handle storage for both images and videos
      setMediaFolderStatus(`Folder "${handle.name}" successfully linked & saved!`);
    } catch (err: any) {
      console.error(err);
      if (err.name !== 'AbortError') {
        alert("Failed to select folder: " + err.message);
      }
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
            <FolderOpen className="w-5 h-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-50">
              Media Folder Settings (پوشه عکس و ویدیو)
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

        {/* Content Panel */}
        <div className="p-6 space-y-6 animate-fade-in text-left">
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-500" />
              <Video className="w-4 h-4 text-indigo-500" />
              Local Media Folder Mapping (مسیردهی پوشه محلی)
            </h4>
            <p className="text-[11px] text-slate-450 dark:text-zinc-500 leading-relaxed">
              Link a local folder on your PC to load all trade images and videos directly from your hard drive. This eliminates database bloating and allows instant loading without storing huge files in the cloud or browser storage.
            </p>
            <p className="text-[11px] text-indigo-650 dark:text-indigo-400 leading-relaxed font-semibold">
              روش کار: تمامی عکس‌ها و ویدیوهای ترید خود را در یک پوشه واحد روی کامپیوتر خود قرار دهید. این پوشه را در اینجا لینک کنید. سپس در فرم افزودن ترید، فقط نام فایل‌ها را وارد کنید. فایل‌ها بدون اشغال کردن حجم مرورگر یا سرور لود می‌شوند!
            </p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-150 dark:border-zinc-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 font-sans">Media Directory Status</p>
                <p className="text-[10px] text-indigo-500 dark:text-indigo-400 font-extrabold">{mediaFolderStatus}</p>
              </div>
              <button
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

          <div className="space-y-2 text-[10px] text-slate-450 dark:text-zinc-500 leading-relaxed">
            <p className="font-bold text-slate-700 dark:text-zinc-350">💡 Useful Tips (نکات مهم):</p>
            <div className="space-y-1 pl-4 list-decimal">
              <p>۱. پس از بستن کامل مرورگر و باز کردن مجدد، وقتی سایت را باز می‌کنید مرورگر برای امنیت مجدداً برای دسترسی به این پوشه از شما تاییدیه می‌خواهد. روی «View Files / تایید دسترسی» کلیک کنید.</p>
              <p>۲. برای اضافه کردن عکس و فیلم به ترید، در فرم افزودن نام فایل و فرمت آن را وارد کنید (مثلا <code>chart1.png</code> یا <code>trade1.mp4</code>).</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
