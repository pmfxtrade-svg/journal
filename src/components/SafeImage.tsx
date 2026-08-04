import React, { useState, useEffect } from 'react';
import { getLocalImage, getVideoDirectoryHandle } from '../lib/imageStorage';
import { ImageIcon, Loader2, FolderLock } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt?: string;
  className?: string;
  fallbackText?: string;
  localBackupId?: string;
}

export default function SafeImage({ src, fallbackText = 'No chart image', localBackupId, ...props }: SafeImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocal, setIsLocal] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [dirHandle, setDirHandle] = useState<any>(null);

  useEffect(() => {
    if (!src) {
      setResolvedSrc(null);
      setIsLocal(false);
      setNeedsPermission(false);
      return;
    }

    const resolveOriginalSrc = () => {
      if (src.startsWith('local-img:')) {
        const key = src.replace('local-img:', '');
        setIsLocal(true);
        setIsLoading(true);
        getLocalImage(key)
          .then((base64) => {
            setResolvedSrc(base64);
          })
          .catch((err) => {
            console.error("Failed to load local image:", err);
            setResolvedSrc(null);
          })
          .finally(() => {
            setIsLoading(false);
          });
      } else if (src.startsWith('local-file://')) {
        const fileName = src.replace('local-file://', '');
        setIsLocal(true);
        setIsLoading(true);
        setNeedsPermission(false);
        getVideoDirectoryHandle()
          .then(async (handle) => {
            if (handle) {
              setDirHandle(handle);
              try {
                const queryResult = await handle.queryPermission({ mode: 'read' });
                if (queryResult === 'granted') {
                  const fileHandle = await handle.getFileHandle(fileName);
                  const file = await fileHandle.getFile();
                  const url = URL.createObjectURL(file);
                  setResolvedSrc(url);
                } else if (queryResult === 'prompt') {
                  setNeedsPermission(true);
                } else {
                  console.warn("Permission denied for media directory");
                  setResolvedSrc(null);
                }
              } catch (err) {
                console.error("Error matching local file image inside directory handle:", err);
                setResolvedSrc(null);
              }
            }
          })
          .finally(() => {
            setIsLoading(false);
          });
      } else {
        setResolvedSrc(src);
        setIsLocal(false);
        setIsLoading(false);
      }
    };

    if (localBackupId) {
      setIsLoading(true);
      getLocalImage(localBackupId)
        .then((base64) => {
          if (base64) {
            setResolvedSrc(base64);
            setIsLocal(true);
            setIsLoading(false);
          } else {
            resolveOriginalSrc();
          }
        })
        .catch((err) => {
          console.error("Failed to load local backup image:", err);
          resolveOriginalSrc();
        });
    } else {
      resolveOriginalSrc();
    }
  }, [src, localBackupId]);

  const handleRequestPermission = async () => {
    if (!dirHandle || !src) return;
    try {
      const permission = await dirHandle.requestPermission({ mode: 'read' });
      if (permission === 'granted') {
        setNeedsPermission(false);
        setIsLoading(true);
        const fileName = src.replace('local-file://', '');
        const fileHandle = await dirHandle.getFileHandle(fileName);
        const file = await fileHandle.getFile();
        const url = URL.createObjectURL(file);
        setResolvedSrc(url);
        setIsLoading(false);
      }
    } catch (err) {
      console.error("Failed to request permission:", err);
    }
  };

  if (isLoading) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 dark:bg-zinc-950 text-slate-400 dark:text-zinc-500 gap-1.5">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
        <span className="text-[10px] font-medium tracking-wide">Loading local chart...</span>
      </div>
    );
  }

  if (needsPermission) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-indigo-50/30 dark:bg-indigo-950/20 text-slate-500 dark:text-zinc-400 gap-2 select-none border border-dashed border-indigo-200 dark:border-indigo-900/50">
        <FolderLock className="w-6 h-6 text-indigo-500" />
        <span className="text-[10px] font-medium tracking-wide">Browser requires folder access</span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleRequestPermission();
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-sm transition-transform active:scale-95"
        >
          Grant Access
        </button>
      </div>
    );
  }

  if (!resolvedSrc) {
    return (
      <div className="absolute inset-0 p-4 flex flex-col justify-between bg-gradient-to-br from-indigo-50/30 to-purple-50/10 dark:from-indigo-950/10 dark:to-zinc-900/40 select-none">
        <span className="text-[10px] font-semibold text-slate-450 dark:text-zinc-500 uppercase tracking-wider">
          Chart View
        </span>
        <div className="flex flex-col items-center justify-center gap-1.5 text-slate-400 dark:text-zinc-650">
          <ImageIcon className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[10px] italic">{fallbackText}</span>
        </div>
        <div className="h-2" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      referrerPolicy="no-referrer"
      {...props}
    />
  );
}
