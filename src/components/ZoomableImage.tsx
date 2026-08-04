import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2, Move, X } from 'lucide-react';
import SafeImage from './SafeImage';

interface ZoomableImageProps {
  src: string;
  alt: string;
  className?: string;
  localBackupId?: string;
}

export default function ZoomableImage({ src, alt, className = '', localBackupId }: ZoomableImageProps) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Zoom helpers
  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.5, 8));
  const handleZoomOut = () => {
    setScale(prev => {
      const next = Math.max(prev - 0.5, 0.5);
      if (next === 1) {
        setPosition({ x: 0, y: 0 });
      }
      return next;
    });
  };
  
  const handleReset = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
    handleReset();
  };

  // Double-click to toggle zoom between 1x and 2.5x
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (scale > 1) {
      handleReset();
    } else {
      setScale(2.5);
      // Center zoom around client position if possible
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const clickX = e.clientX - rect.left - rect.width / 2;
        const clickY = e.clientY - rect.top - rect.height / 2;
        // Move opposite direction to center the clicked area
        setPosition({ x: -clickX * 1.5, y: -clickY * 1.5 });
      }
    }
  };

  // Mouse drag for panning when zoomed in
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return; // Only pan when zoomed in
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = 0.15;
    if (e.deltaY < 0) {
      setScale(prev => Math.min(prev + zoomFactor, 8));
    } else {
      setScale(prev => {
        const next = Math.max(prev - zoomFactor, 0.5);
        if (next === 1) {
          setPosition({ x: 0, y: 0 });
        }
        return next;
      });
    }
  };

  // Clean up dragging if component unmounts
  useEffect(() => {
    return () => {
      setIsDragging(false);
    };
  }, []);

  const renderFullscreenPortal = () => {
    if (!isFullscreen) return null;

    const portalContent = (
      <div className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center select-none animate-fade-in">
        
        {/* Fullscreen Canvas Container */}
        <div 
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          onWheel={handleWheel}
          onDoubleClick={handleDoubleClick}
          className={`relative w-full h-full flex items-center justify-center overflow-hidden ${
            scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
          }`}
          title="Double-click to Zoom, Drag to Pan, Scroll to Zoom"
        >
          <div
            style={{
              transform: `scale(${scale}) translate(${position.x / scale}px, ${position.y / scale}px)`,
              transition: isDragging ? 'none' : 'transform 0.15s ease-out',
            }}
            className="w-full h-full flex items-center justify-center p-4"
          >
            <SafeImage
              src={src}
              alt={alt}
              localBackupId={localBackupId}
              className="max-w-[95vw] max-h-[90vh] object-contain pointer-events-none rounded-lg"
            />
          </div>

          {/* Status Indicator overlay */}
          <div className="absolute bottom-6 left-6 bg-black/80 backdrop-blur-md text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 border border-zinc-800">
            <Move className="w-3.5 h-3.5 text-indigo-400" />
            <span>Scale: {Math.round(scale * 100)}%</span>
            <span className="text-zinc-500 font-normal">|</span>
            <span className="text-zinc-400 font-normal">Double click to toggle zoom</span>
          </div>
        </div>

        {/* Floating Controls inside Portal */}
        <div className="absolute top-6 right-6 flex items-center gap-2 bg-zinc-900/90 backdrop-blur-md p-2 rounded-2xl border border-zinc-850 shadow-2xl z-20">
          <button
            onClick={handleZoomIn}
            className="p-2 text-zinc-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
          <button
            onClick={handleZoomOut}
            disabled={scale <= 0.5}
            className="p-2 text-zinc-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            title="Zoom Out"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          <button
            onClick={handleReset}
            disabled={scale === 1 && position.x === 0 && position.y === 0}
            className="p-2 text-zinc-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            title="Reset View"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            onClick={handleFullscreenToggle}
            className="p-2 text-zinc-300 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
            title="Exit Fullscreen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Close Button top-left */}
        <button
          onClick={() => setIsFullscreen(false)}
          className="absolute top-6 left-6 bg-white/10 hover:bg-white/20 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs cursor-pointer z-50 transition-colors shadow-xl border border-white/10 backdrop-blur-md"
        >
          ✕ Close Full Screen
        </button>
      </div>
    );

    return createPortal(portalContent, document.body);
  };

  return (
    <div className="relative group bg-slate-100/40 dark:bg-black/40 rounded-xl overflow-hidden border border-slate-200/50 dark:border-zinc-800/80 flex flex-col items-center justify-center select-none w-full h-full">
      
      {/* Zoom / Pan Container */}
      <div 
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        className={`relative w-full h-full overflow-hidden flex items-center justify-center cursor-zoom-in`}
        title="Double-click to Zoom, Scroll to Zoom"
      >
        <div
          style={{
            transform: `scale(${scale}) translate(${position.x / scale}px, ${position.y / scale}px)`,
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
          }}
          className="w-full h-full flex items-center justify-center"
        >
          <SafeImage
            src={src}
            alt={alt}
            localBackupId={localBackupId}
            className={`max-w-full max-h-full object-contain pointer-events-none rounded-md transition-all ${className}`}
          />
        </div>

        {/* Status Indicator overlay */}
        {scale > 1 && (
          <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-md text-white px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1">
            <Move className="w-3 h-3" />
            <span>Panning Active ({Math.round(scale * 100)}%)</span>
          </div>
        )}
      </div>

      {/* Floating Control Toolbar */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/80 backdrop-blur-sm p-1.5 rounded-xl opacity-90 hover:opacity-100 transition-opacity z-10 border border-white/10 shadow-lg">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleZoomIn();
          }}
          className="p-1.5 text-zinc-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleZoomOut();
          }}
          disabled={scale <= 0.5}
          className="p-1.5 text-zinc-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleReset();
          }}
          disabled={scale === 1 && position.x === 0 && position.y === 0}
          className="p-1.5 text-zinc-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          title="Reset"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleFullscreenToggle();
          }}
          className="p-1.5 text-zinc-300 hover:text-indigo-400 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          title="Full Screen View"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Render the portal to body when active */}
      {renderFullscreenPortal()}
    </div>
  );
}
