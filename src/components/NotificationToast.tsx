import React from 'react';
import { Bell, CheckCircle2, Clock, X, Volume2 } from 'lucide-react';
import { NotificationLog } from '../types';

interface NotificationToastProps {
  activeToast: NotificationLog | null;
  onDismiss: () => void;
  onCompleteTask: (taskId: string) => void;
  onSnoozeTask: (taskId: string, minutes: number) => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({
  activeToast,
  onDismiss,
  onCompleteTask,
  onSnoozeTask,
}) => {
  if (!activeToast) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md w-full animate-in slide-in-from-bottom-5 fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-sm shadow-2xl border-2 border-indigo-600 dark:border-indigo-500 p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-sm bg-indigo-600 flex items-center justify-center text-white shadow-2xs">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 px-1.5 py-0.2 rounded-sm border border-indigo-200 dark:border-indigo-900">
                  Đến giờ nhắc nhở!
                </span>
                <span className="text-[10px] font-mono text-slate-400">Vừa xong</span>
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-1 mt-0.5">
                {activeToast.taskTitle}
              </h4>
            </div>
          </div>

          <button
            onClick={onDismiss}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body message */}
        <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-sm border border-slate-200 dark:border-slate-750 font-medium">
          {activeToast.message}
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onSnoozeTask(activeToast.taskId, 5)}
              className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-sm flex items-center gap-1 border border-slate-200 dark:border-slate-700"
            >
              <Clock className="w-3 h-3" /> Báo lại 5p
            </button>
            <button
              onClick={() => onSnoozeTask(activeToast.taskId, 15)}
              className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-sm border border-slate-200 dark:border-slate-700"
            >
              15p
            </button>
          </div>

          <button
            onClick={() => onCompleteTask(activeToast.taskId)}
            className="px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm shadow-2xs flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành ngay
          </button>
        </div>
      </div>
    </div>
  );
};
