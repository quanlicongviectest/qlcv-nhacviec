import React from 'react';
import {
  BellRing,
  AlertTriangle,
  CheckCircle2,
  X,
  Clock,
  ExternalLink,
  ShieldAlert,
  User,
} from 'lucide-react';
import { AdminReminderMessage, AccountUser } from '../types';

interface MemberReminderPopupModalProps {
  reminders?: AdminReminderMessage[];
  currentUser: AccountUser;
  onAcknowledge: (reminderId: string) => void;
  onOpenTaskDetail?: (taskId: string) => void;
}

export const MemberReminderPopupModal: React.FC<MemberReminderPopupModalProps> = ({
  reminders = [],
  currentUser,
  onAcknowledge,
  onOpenTaskDetail,
}) => {
  // Filter unacknowledged reminders that target this member (or ALL)
  const safeReminders = reminders || [];
  const unacknowledged = safeReminders.filter((r) => {
    if (!r) return false;
    const targetUserIds = r.targetUserIds || [];
    const isTargeted =
      r.targetType === 'ALL' ||
      targetUserIds.includes(currentUser?.id) ||
      targetUserIds.includes('ALL');
    const isAlreadyAck = (r.isAcknowledgedBy || []).includes(currentUser?.id);
    return isTargeted && !isAlreadyAck && r.senderId !== currentUser?.id;
  });

  if (unacknowledged.length === 0) return null;

  // Show the most recent one first
  const currentReminder = unacknowledged[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-md shadow-2xl border-2 border-rose-500 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Priority Banner */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center animate-bounce">
              <BellRing className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
                <span>THÔNG BÁO CHỈ ĐẠO TỪ BAN QUẢN TRỊ</span>
                <span className="px-1.5 py-0.2 bg-white text-rose-700 text-[10px] font-mono font-black rounded-xs">
                  {currentReminder.priority === 'URGENT'
                    ? 'HỎA TỐC'
                    : currentReminder.priority === 'HIGH'
                    ? 'QUAN TRỌNG'
                    : 'NHẮC VIỆC'}
                </span>
              </div>
              <p className="text-[10px] text-rose-100 font-medium">
                Gửi đích danh tới cán bộ: {currentUser.name} ({currentUser.roleTitle})
              </p>
            </div>
          </div>
          <div className="text-right font-mono text-[10px] text-rose-100 hidden sm:block">
            {unacknowledged.length > 1 && `(Còn ${unacknowledged.length - 1} chỉ đạo khác)`}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {/* Sender metadata */}
          <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <div>
                <span className="text-slate-500">Người chỉ đạo: </span>
                <strong className="text-slate-900 dark:text-white">
                  {currentReminder.senderName}
                </strong>{' '}
                <span className="text-slate-400 font-mono text-[11px]">
                  ({currentReminder.senderRoleTitle})
                </span>
              </div>
            </div>
            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {new Date(currentReminder.createdAt).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1">
            <div className="text-[11px] uppercase font-bold text-rose-600 dark:text-rose-400">
              Tiêu đề nhắc việc & Chỉ đạo:
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
              {currentReminder.title}
            </h3>
          </div>

          {/* Message content */}
          <div className="p-4 bg-rose-50/50 dark:bg-rose-950/20 border-l-4 border-rose-500 rounded-r-sm text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
            {currentReminder.content}
          </div>

          {/* Related Task if present */}
          {currentReminder.relatedTaskId && currentReminder.relatedTaskTitle && (
            <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 rounded-sm flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 uppercase font-bold block">
                  Hồ sơ nhiệm vụ gắn kèm:
                </span>
                <span className="font-bold text-slate-900 dark:text-white truncate block">
                  {currentReminder.relatedTaskTitle}
                </span>
              </div>
              {onOpenTaskDetail && (
                <button
                  type="button"
                  onClick={() => onOpenTaskDetail(currentReminder.relatedTaskId!)}
                  className="px-2.5 py-1 bg-indigo-600 text-white rounded-xs font-bold text-[11px] hover:bg-indigo-700 flex items-center gap-1 shrink-0"
                >
                  <ExternalLink className="w-3 h-3" /> Xem việc
                </button>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 font-mono">
              Bắt buộc xác nhận để ghi nhận tiến độ công vụ
            </span>
            <button
              type="button"
              onClick={() => onAcknowledge(currentReminder.id)}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold uppercase tracking-wider rounded-sm shadow-md transition-all flex items-center gap-2 active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Tôi đã tiếp nhận chỉ đạo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
