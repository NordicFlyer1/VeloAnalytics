import React, { useState } from 'react';
import { ChevronUp, ChevronDown, Info, X, Download, Maximize2, Minimize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

export interface ExportAction {
  label: string;
  onClick: () => Promise<void> | void;
  icon?: React.ElementType;
  className?: string;
}

interface SectionHeaderProps {
  icon: React.ElementType;
  title: string;
  description?: string;
  isExpanded: boolean;
  onToggle: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  exportActions?: ExportAction[];
  renderRight?: React.ReactNode;
  className?: string;
  infoContent?: {
    title: string;
    description: string;
  };
}

export const SectionHeader = ({ 
  icon: Icon, 
  title, 
  description, 
  isExpanded, 
  onToggle, 
  isFullscreen = false,
  onToggleFullscreen,
  exportActions,
  renderRight,
  className,
  infoContent
}: SectionHeaderProps) => {
  const [showInfo, setShowInfo] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const handleAction = async (action: ExportAction) => {
    setShowExportMenu(false);
    setIsExporting(true);
    try {
      await action.onClick();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={cn("mb-4 sm:mb-6", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="p-1.5 sm:p-2 bg-orange-500/10 rounded-xl">
            <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-semibold tracking-tight text-app-text">{title}</h3>
              {infoContent && (
                <button
                  onClick={() => setShowInfo(!showInfo)}
                  className={cn(
                    "p-1 rounded-md transition-all cursor-help export-ignore",
                    showInfo ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" : "text-app-muted hover:text-orange-500 hover:bg-orange-500/5 focus:outline-none"
                  )}
                  title={`What is ${title}?`}
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {description && <p className="text-xs text-app-muted font-medium">{description}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {renderRight}
          
          {/* Export Dropdown */}
          {exportActions && exportActions.length > 0 && isExpanded && (
            <div className="relative export-ignore">
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setShowExportMenu(!showExportMenu);
                }}
                disabled={isExporting}
                className={cn(
                  "p-2 bg-app-card border border-app-border rounded-full text-orange-500/60 hover:text-orange-500 hover:border-orange-500/30 transition-all flex items-center justify-center group disabled:opacity-50 disabled:cursor-not-allowed",
                  (isExporting || showExportMenu) && "text-orange-500 border-orange-500/30"
                )}
                title="Export Options"
              >
                <Download className={cn("w-3.5 h-3.5 group-hover:scale-110 transition-transform", isExporting && "animate-bounce")} />
              </button>

              <AnimatePresence>
                {showExportMenu && (
                  <>
                    {/* Backdrop for closing */}
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setShowExportMenu(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 10 }}
                      className="absolute right-0 top-full mt-2 w-48 bg-app-card/90 backdrop-blur-xl border border-app-border rounded-2xl shadow-2xl p-1 z-50 overflow-hidden"
                    >
                      <div className="px-3 py-2 border-b border-app-border/50 mb-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-app-muted opacity-60">Export Section</span>
                      </div>
                      {exportActions.map((action, idx) => {
                        const ActionIcon = action.icon || Download;
                        return (
                          <button
                            key={idx}
                            onClick={() => handleAction(action)}
                            className={cn(
                              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest text-left transition-all hover:bg-orange-500 hover:text-black group",
                              action.className
                            )}
                          >
                            <ActionIcon className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" />
                            {action.label}
                          </button>
                        );
                      })}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Full Screen (ESC)' : 'Expand Full Screen'}
              aria-label={isFullscreen ? `Exit full screen for ${title}` : `Expand ${title} full screen`}
              className={cn(
                'px-3 py-1.5 bg-app-card border rounded-full text-[10px] font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 group export-ignore',
                isFullscreen
                  ? 'border-orange-500/40 text-orange-500 hover:bg-orange-500 hover:text-black'
                  : 'border-app-border text-orange-500/60 hover:text-orange-500 hover:border-orange-500/30'
              )}
            >
              {isFullscreen ? (
                <>
                  <span className="hidden sm:inline">Exit</span>
                  <Minimize2 className="w-3 h-3 group-hover:scale-95 transition-transform" />
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Focus</span>
                  <Maximize2 className="w-3 h-3 group-hover:scale-110 transition-transform" />
                </>
              )}
            </button>
          )}

          {!isFullscreen && (
            <button 
              onClick={onToggle}
              className="px-3 py-1.5 bg-app-card border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-orange-500/60 hover:text-orange-500 hover:border-orange-500/30 transition-all flex items-center gap-2 group export-ignore"
            >
              {isExpanded ? (
                <>
                  <span className="hidden sm:inline">Collapse</span>
                  <ChevronUp className="w-3 h-3 group-hover:-translate-y-0.5 transition-transform" />
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Expand</span>
                  <ChevronDown className="w-3 h-3 group-hover:translate-y-0.5 transition-transform" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showInfo && infoContent && (
          <motion.div
            initial={{ height: 0, opacity: 0, marginTop: 0 }}
            animate={{ height: 'auto', opacity: 1, marginTop: 16 }}
            exit={{ height: 0, opacity: 0, marginTop: 0 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden export-ignore"
          >
            <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-6 relative">
              <button 
                onClick={() => setShowInfo(false)}
                className="absolute top-4 right-4 text-orange-500/40 hover:text-orange-500 transition-colors"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex gap-4">
                <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/20">
                  <Info className="w-4 h-4 text-black" />
                </div>
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-orange-500">Metric Guide: {infoContent.title}</h4>
                  <p className="text-sm text-app-text/80 leading-relaxed font-medium">
                    {infoContent.description}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
