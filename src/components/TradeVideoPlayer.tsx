import React, { useState, useEffect, useRef } from 'react';
import { Play, ExternalLink, Loader2, Video, FolderOpen, ShieldCheck, AlertCircle } from 'lucide-react';
import { getLocalImage, getVideoDirectoryHandle } from '../lib/imageStorage';

interface TradeVideoPlayerProps {
  videoUrl?: string;
  videoBase64?: string;
}

export function getEmbedUrl(url: string): string | null {
  if (!url) return null;
  
  // YouTube
  const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }

  // Loom
  const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/i);
  if (loomMatch) {
    return `https://www.loom.com/embed/${loomMatch[1]}?sharedAppSource=personal_library`;
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/i);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[3]}`;
  }

  return null;
}

export default function TradeVideoPlayer({ videoUrl, videoBase64 }: TradeVideoPlayerProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // Local File Link States
  const isLocalFileLink = videoUrl && videoUrl.startsWith('local-file://');
  const localFileName = isLocalFileLink ? videoUrl!.replace('local-file://', '') : '';
  const [localFileBlobUrl, setLocalFileBlobUrl] = useState<string | null>(null);
  const [dirHandle, setDirHandle] = useState<any | null>(null);
  const [dirPermissionState, setDirPermissionState] = useState<'prompt' | 'granted' | 'denied' | 'none'>('none');
  const manualFileInputRef = useRef<HTMLInputElement>(null);

  // 1. Load standard base64/URL video sources
  useEffect(() => {
    if (videoBase64 && videoBase64.startsWith('local-video:')) {
      const key = videoBase64.replace('local-video:', '') + '-video';
      setIsLoading(true);
      getLocalImage(key)
        .then((data) => {
          setResolvedSrc(data || null);
        })
        .catch((err) => {
          console.error("Failed to load local video:", err);
          setResolvedSrc(null);
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else if (videoBase64) {
      setResolvedSrc(videoBase64);
    } else {
      setResolvedSrc(null);
    }
  }, [videoBase64]);

  // 2. Load and verify persistent directory handle for local-file links
  useEffect(() => {
    if (isLocalFileLink && localFileName) {
      setLocalFileBlobUrl(null);
      setIsLoading(true);
      getVideoDirectoryHandle()
        .then(async (handle) => {
          if (handle) {
            setDirHandle(handle);
            try {
              const queryResult = await handle.queryPermission({ mode: 'read' });
              setDirPermissionState(queryResult);
              
              if (queryResult === 'granted') {
                const fileHandle = await handle.getFileHandle(localFileName);
                const file = await fileHandle.getFile();
                const url = URL.createObjectURL(file);
                setLocalFileBlobUrl(url);
              }
            } catch (err) {
              console.error("Error matching local file inside directory handle:", err);
            }
          } else {
            setDirPermissionState('none');
          }
        })
        .catch(err => {
          console.error("Failed to get video directory handle:", err);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [videoUrl, isLocalFileLink, localFileName]);

  const handleRequestFolderPermission = async () => {
    if (!dirHandle) return;
    try {
      const permission = await dirHandle.requestPermission({ mode: 'read' });
      setDirPermissionState(permission);
      if (permission === 'granted') {
        setIsLoading(true);
        const fileHandle = await dirHandle.getFileHandle(localFileName);
        const file = await fileHandle.getFile();
        const url = URL.createObjectURL(file);
        setLocalFileBlobUrl(url);
        setIsLoading(false);
      }
    } catch (err: any) {
      console.error("Failed to acquire folder permission:", err);
      alert("Error accessing folder: " + err.message);
      setIsLoading(false);
    }
  };

  const handleManualFileLoad = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Create Object URL to play the file locally with zero storage/database copy
      const url = URL.createObjectURL(file);
      setLocalFileBlobUrl(url);
    }
  };

  const embedUrl = videoUrl ? getEmbedUrl(videoUrl) : null;
  const isDirectVideo = videoUrl && (
    videoUrl.endsWith('.mp4') || 
    videoUrl.endsWith('.webm') || 
    videoUrl.endsWith('.ogg') || 
    videoUrl.includes('raw=1') ||
    videoUrl.includes('.mp4?')
  );

  if (isLoading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-400 p-8 rounded-2xl border border-zinc-800">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-2" />
        <span className="text-xs font-semibold tracking-wide">Loading trade execution video...</span>
      </div>
    );
  }

  // Local File Link Handler
  if (isLocalFileLink) {
    if (localFileBlobUrl) {
      return (
        <div className="relative w-full h-full min-h-[300px] bg-black rounded-2xl overflow-hidden border border-zinc-800 flex flex-col justify-between">
          <div className="absolute top-3 left-3 z-10 bg-slate-900/80 backdrop-blur px-2.5 py-1 rounded-lg text-[9px] font-bold text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Local File Linked & Verified</span>
          </div>
          <video 
            src={localFileBlobUrl} 
            controls 
            className="w-full h-full flex-1 max-h-[600px] object-contain bg-black"
            preload="metadata"
          />
        </div>
      );
    }

    // Directory is mapped but permission needs to be accepted/granted
    if (dirHandle && dirPermissionState !== 'granted') {
      return (
        <div className="w-full h-full min-h-[250px] flex flex-col items-center justify-center text-center p-6 bg-slate-50 dark:bg-zinc-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800/80">
          <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl text-amber-500 mb-4 animate-pulse">
            <FolderOpen className="w-8 h-8 stroke-[1.5]" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200 mb-1">Durable Video Folder Detected</h4>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mb-5 leading-relaxed">
            Please authorize browser access to your configured local video folder to play <strong>{localFileName}</strong>.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            <button
              onClick={handleRequestFolderPermission}
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-lg transition-all cursor-pointer"
            >
              <span>Authorize Video Folder Access</span>
            </button>
            <span className="text-[10px] text-slate-450 dark:text-zinc-500 font-bold uppercase">or</span>
            <button
              onClick={() => manualFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
            >
              <span>Select File Manually</span>
            </button>
          </div>
          <input 
            type="file" 
            ref={manualFileInputRef} 
            onChange={handleManualFileLoad} 
            accept="video/*" 
            className="hidden" 
          />
        </div>
      );
    }

    // Folder not mounted or file not found in folder
    return (
      <div className="w-full h-full min-h-[250px] flex flex-col items-center justify-center text-center p-6 bg-slate-50 dark:bg-zinc-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800/80">
        <div className="bg-indigo-50 dark:bg-indigo-950/40 p-4 rounded-2xl text-indigo-500 mb-4 animate-pulse">
          <Video className="w-8 h-8 stroke-[1.5]" />
        </div>
        <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-250 mb-1.5 flex items-center gap-1 justify-center">
          <AlertCircle className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>Local Video File Link (لینک فایل ویدیوی محلی)</span>
        </h4>
        <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mb-1 leading-relaxed">
          File: <span className="font-mono bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded-md text-[10px] text-slate-700 dark:text-zinc-300">{localFileName}</span>
        </p>
        <p className="text-[11px] text-slate-400 dark:text-zinc-500 max-w-xs mb-5 leading-normal">
          This video is stored locally on your computer to save storage and backup volume. Please pick it manually or mount the video folder in settings.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => manualFileInputRef.current?.click()}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs px-4.5 py-2.5 rounded-xl shadow-lg transition-all cursor-pointer"
          >
            <span>Select & Play Video (انتخاب و پخش ویدیو)</span>
          </button>
        </div>
        <input 
          type="file" 
          ref={manualFileInputRef} 
          onChange={handleManualFileLoad} 
          accept="video/*" 
          className="hidden" 
        />
      </div>
    );
  }

  // 1. Local base64 video player
  if (resolvedSrc) {
    return (
      <div className="relative w-full h-full min-h-[300px] bg-black rounded-2xl overflow-hidden border border-zinc-800 flex items-center justify-center">
        <video 
          src={resolvedSrc} 
          controls 
          className="w-full h-full max-h-[600px] object-contain"
          preload="metadata"
        />
      </div>
    );
  }

  // 2. Iframe Embed (YouTube, Loom, Vimeo)
  if (embedUrl) {
    return (
      <div className="relative w-full h-full min-h-[350px] bg-black rounded-2xl overflow-hidden border border-zinc-800 shadow-lg">
        <iframe
          src={embedUrl}
          className="w-full h-full min-h-[350px] border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          title="Execution Recording Player"
        />
      </div>
    );
  }

  // 3. Direct Link Video tag
  if (isDirectVideo && videoUrl) {
    return (
      <div className="relative w-full h-full min-h-[300px] bg-black rounded-2xl overflow-hidden border border-zinc-800 flex items-center justify-center">
        <video 
          src={videoUrl} 
          controls 
          className="w-full h-full max-h-[600px] object-contain"
          preload="metadata"
        />
      </div>
    );
  }

  // 4. Generic Link fallback with standard iframe or action button
  if (videoUrl) {
    return (
      <div className="w-full h-full min-h-[250px] flex flex-col items-center justify-center text-center p-6 bg-slate-50 dark:bg-zinc-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800/80">
        <div className="bg-indigo-50 dark:bg-indigo-950/40 p-4 rounded-2xl text-indigo-500 mb-4 animate-pulse">
          <Video className="w-8 h-8 stroke-[1.5]" />
        </div>
        <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200 mb-1.5">External Video Attached</h4>
        <p className="text-xs text-slate-400 dark:text-zinc-500 max-w-sm mb-5 leading-relaxed">
          This trade has an external execution video attached. Click below to open and watch it in a secure new browser tab.
        </p>
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-lg hover:shadow-indigo-500/20 active:scale-98 transition-all cursor-pointer"
        >
          <span>Watch Execution Video</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    );
  }

  return null;
}

