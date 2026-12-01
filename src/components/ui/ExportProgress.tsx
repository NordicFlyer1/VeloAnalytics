import React from 'react';
import { motion } from 'motion/react';
import { Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ExportProgressProps {
  active: boolean;
  type: string;
  progress: number;
  error?: string | null;
}

export const ExportProgress: React.FC<ExportProgressProps> = ({
  active,
  type,
  progress,
  error
}) => {
  if (!active) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[100] animate-in slide-in-from-right-8 fade-in duration-500">
      <div className={cn(
        "bg-app-card/90 backdrop-blur-xl border p-5 rounded-3xl shadow-2xl min-w-[280px] max-w-[360px]",
        error ? "border-red-500/40" : "border-orange-500/30"
      )}>
         <div className="flex items-center gap-4 mb-4">
           <div className={cn(
             "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
             error ? "bg-red-500/20" : "bg-orange-500/20 animate-pulse"
           )}>
             {error ? (
               <AlertCircle className="w-5 h-5 text-red-500" />
             ) : (
               <Loader2 className="w-5 h-5 text-orange-500 animate-spin" />
             )}
           </div>
           <div>
             <div className={cn(
               "text-[10px] font-bold uppercase tracking-[0.2em] mb-0.5",
               error ? "text-red-500" : "text-orange-500"
             )}>
               {error ? 'Export Failed' : 'Exporting Task'}
             </div>
             <div className="text-xs font-bold text-app-text">
               {error || `${type} Format`}
             </div>
           </div>
         </div>
         <div className="h-1.5 w-full bg-app-bg/50 rounded-full overflow-hidden">
           <motion.div 
             initial={{ width: 0 }} 
             animate={{ width: `${progress}%` }} 
             className={cn(
               "h-full",
               error ? "bg-red-500" : "bg-orange-500 shadow-[0_0_12px_rgba(249,115,22,0.5)]"
             )} 
           />
         </div>
      </div>
    </div>
  );
};
