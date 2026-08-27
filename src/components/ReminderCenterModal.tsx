import React, { useState, useEffect } from 'react';
import {
  Clock,
  Bell,
  X,
  Play,
  CheckCircle2,
  AlertTriangle,
  Server,
  Zap,
  Volume2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { Task, NotificationLog, AccountUser } from '../types';
import { soundManager } from '../utils/audio';
import { triggerBrowserNotification, requestNotificationPermission, getNotificationPermission } from '../utils/notifications';

interface ReminderCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  notifications: NotificationLog[];
  currentUser?: AccountUser;
  onTriggerTestReminder: (taskTitle: string) => void;
  onClearLogs: () => void;
}

export const ReminderCenterModal: React.FC<ReminderCenterModalProps> = ({
  isOpen,
  onClose,
  tasks,
  notifications,
  currentUser,
  onTriggerTestReminder,
  onClearLogs,
}) => {
  const [nowTime, setNowTime] = useState(Date.now());
  const [permission, setPermission] = useState<NotificationPermission>(getNotificationPermission());

  useEffect(() => {
    const timer = setInterval(() => setNowTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!isOpen) return null;

  const isAdmin = currentUser?.role === 'ADMIN';

  // Filter tasks: Admin sees all, member sees only their tasks
  const relevantTasks = isAdmin || !currentUser
    ? tasks
    : tasks.filter((t) => {
        if (!t.assignees.some((a) => a.id === currentUser.id)) return false;
        // Don't show reminders for tasks already completed by this user
        if (t.completedMemberIds?.includes(currentUser.id)) return false;
        if (t.status === 'DONE' && (t.completedBy?.id === currentUser.id || t.assignees.length <= 1)) return false;
        return true;
      });

  // Extract all scheduled reminders
  const scheduledJobs = relevantTasks.flatMap((t) =>
    (t.reminders || []).map((r) => {
      const targetTime = new Date(r.remindAt).getTime();
      const delayMs = targetTime - nowTime;
      return {
        ...r,
        taskTitle: t.title,
        taskPriority: t.priority,
        targetTime,
        delayMs,
        isPast: delayMs <= 0,
      };
    })
  );

  const handleRequestPermission = async () => {
    const perm = await requestNotificationPermission();
    setPermission(perm);
  };

  const handleTestChimeAndNotification = () => {
    soundManager.playReminderChime();
    triggerBrowserNotification('🔔 Nhắc nhở kiểm thử hệ thống TaskFlow Pro', {
      body: 'Hệ thống gửi thông báo nhắc nhở qua Web Push & Âm thanh thành công!',
    });
    onTriggerTestReminder('Họp khẩn tiến độ dự án Web App');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-sm shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8 animate-in fade-in zoom-in duration-150">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-850">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-sm bg-indigo-600 text-white flex items-center justify-center shadow-2xs">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                Hàng đợi nhắc nhở & Quản lý Thông báo (Reminder Engine)
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Mô phỏng cơ chế Delayed Jobs (BullMQ + Redis) và Web Push Notification
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Architecture info & Test bar */}
          <div className="p-4 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-sm border border-indigo-200 dark:border-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                <Server className="w-4 h-4 text-indigo-600" />
                Cơ chế Hẹn giờ phát thông báo (Delayed Jobs)
              </div>
              <p className="text-[11px] text-indigo-800 dark:text-indigo-300">
                Khi tạo nhắc nhở, Job được lưu với thuộc tính <code className="px-1 py-0.5 bg-indigo-100 dark:bg-indigo-900 rounded-sm font-mono font-bold">delay (ms)</code>. Khi đến giờ hẹn, Worker tự động phát tín hiệu chuông và Web Push.
              </p>
            </div>

            <button
              onClick={handleTestChimeAndNotification}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-2xs active:scale-95 transition-all whitespace-nowrap flex items-center gap-1.5 justify-center"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Bắn thử nghiệm thông báo</span>
            </button>
          </div>

          {/* Permission Status */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-750">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-slate-500" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Quyền thông báo trình duyệt (Web Push Notification)
                </div>
                <div className="text-[11px] text-slate-500 font-medium">
                  Trạng thái hiện tại:{' '}
                  <span className={`font-mono font-bold ${permission === 'granted' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {permission === 'granted' ? 'ĐÃ CHO PHÉP (SẴN SÀNG)' : 'CHƯA CẤP QUYỀN'}
                  </span>
                </div>
              </div>
            </div>

            {permission !== 'granted' && (
              <button
                onClick={handleRequestPermission}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold uppercase tracking-wider rounded-sm"
              >
                Cấp quyền ngay
              </button>
            )}
          </div>

          {/* Active Scheduled Jobs */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                Hàng đợi Jobs đang đếm ngược ({scheduledJobs.length} lịch nhắc)
              </h3>
            </div>

            {scheduledJobs.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 dark:bg-slate-850 rounded-sm border border-dashed border-slate-200 dark:border-slate-750 text-slate-400 text-xs">
                Chưa có công việc nào thiết lập lịch nhắc nhở.
              </div>
            ) : (
              <div className="space-y-2">
                {scheduledJobs.map((job) => {
                  const secondsRemaining = Math.max(0, Math.round(job.delayMs / 1000));
                  const minutesRemaining = Math.floor(secondsRemaining / 60);

                  return (
                    <div
                      key={job.id}
                      className="p-3 bg-white dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-750 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {job.taskTitle}
                          </span>
                          {job.type === 'SPECIFIC_DATE' ? (
                            <span className="px-1.5 py-0.2 rounded-sm bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-mono font-bold uppercase border border-amber-200 dark:border-amber-900">
                              CHỈ ĐỊNH NGÀY
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded-sm bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-[10px] font-mono font-bold uppercase border border-indigo-200 dark:border-indigo-900">
                              {job.channel}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          {job.type === 'SPECIFIC_DATE' ? (
                            <span>
                              📅 Ngày nhắc: <strong>{job.specificDate || new Date(job.remindAt).toLocaleDateString('vi-VN')}</strong> lúc <strong>{job.specificTime || new Date(job.remindAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })}</strong> {job.note && `• "${job.note}"`}
                            </span>
                          ) : (
                            <span>Mốc giờ: {new Date(job.remindAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })} (24h) ({job.label || 'Tùy chỉnh'})</span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {job.isPast ? (
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Đã kích hoạt</span>
                        ) : (
                          <div className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-sm border border-indigo-200 dark:border-indigo-900">
                            Còn {minutesRemaining > 0 ? `${minutesRemaining}m ${secondsRemaining % 60}s` : `${secondsRemaining}s`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* History of triggered notifications */}
          <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Lịch sử thông báo đã phát ({notifications.length})
              </h3>
              {notifications.length > 0 && (
                <button
                  onClick={onClearLogs}
                  className="text-xs uppercase font-bold text-rose-600 hover:underline flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Xóa lịch sử
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="p-4 text-center text-slate-400 text-xs font-medium">
                Chưa có thông báo nào được ghi nhận.
              </div>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-750 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">{n.taskTitle}</span>
                      <p className="text-[11px] text-slate-500">{n.message}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {new Date(n.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })} (24h)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold uppercase tracking-wider rounded-sm"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
