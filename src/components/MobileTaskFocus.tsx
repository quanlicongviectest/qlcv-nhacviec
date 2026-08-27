import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  AlertTriangle,
  Bookmark,
  Repeat,
  Briefcase,
  Paperclip,
  ChevronRight,
  Plus,
  Zap,
  Filter,
  CheckSquare,
  Square,
  Send,
  FileCheck,
  Users,
  Check,
} from 'lucide-react';
import { Task, AccountUser, TaskFrequency } from '../types';
import { formatDateVietnamese, getRelativeTimeLabel, isOverdue } from '../utils/dateUtils';

interface MobileTaskFocusProps {
  tasks?: Task[];
  currentUser: AccountUser;
  onSelectTask: (task: Task) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onOpenNewTaskModal: () => void;
  onOpenUrgentDispatchModal?: () => void;
  onSendNudge?: (taskId: string, targetUserId: string, targetUserName: string) => void;
}

export const MobileTaskFocus: React.FC<MobileTaskFocusProps> = ({
  tasks = [],
  currentUser,
  onSelectTask,
  onToggleTaskComplete,
  onOpenNewTaskModal,
  onOpenUrgentDispatchModal,
  onSendNudge,
}) => {
  const safeTasks = tasks || [];
  const isAdmin = currentUser?.role === 'ADMIN';

  // State for mobile filter
  const [activeTab, setActiveTab] = useState<'INCOMPLETE' | 'URGENT' | 'CORE' | 'DONE'>('INCOMPLETE');

  // Filter tasks based on current user assignment if member
  const relevantTasks = isAdmin
    ? safeTasks
    : safeTasks.filter((t) => (t.assignees || []).some((a) => a.id === currentUser?.id));

  // Determine completion per member
  const isTaskDoneForUser = (t: Task) => {
    if (!t) return true;
    const assignees = t.assignees || [];
    if (isAdmin) {
      return t.status === 'DONE' || (assignees.length > 0 && assignees.every((a) => (t.completedMemberIds || []).includes(a.id)));
    }
    return (t.completedMemberIds || []).includes(currentUser?.id) || t.status === 'DONE';
  };

  const incompleteTasks = relevantTasks.filter((t) => !isTaskDoneForUser(t));
  const overdueTasks = incompleteTasks.filter((t) => isOverdue(t.dueDate, t.dueTime));
  const urgentTasks = incompleteTasks.filter((t) => t.priority === 'HIGH' || t.isUrgentDispatch || isOverdue(t.dueDate, t.dueTime));
  const coreTasks = incompleteTasks.filter((t) => t.isCoreTask || t.frequencyType === 'ONGOING' || t.frequencyType === 'DAILY');
  const completedTasks = relevantTasks.filter((t) => isTaskDoneForUser(t));

  let displayedTasks = incompleteTasks;
  if (activeTab === 'URGENT') displayedTasks = urgentTasks;
  if (activeTab === 'CORE') displayedTasks = coreTasks;
  if (activeTab === 'DONE') displayedTasks = completedTasks;

  const getFrequencyBadge = (freq?: TaskFrequency) => {
    switch (freq) {
      case 'ONGOING':
        return (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200 dark:border-indigo-800">
            <Repeat className="w-2.5 h-2.5" /> Xuyên suốt
          </span>
        );
      case 'DAILY':
        return (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold border border-sky-200 dark:border-sky-800">
            📅 Hằng ngày
          </span>
        );
      case 'WEEKLY':
        return (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold border border-blue-200 dark:border-blue-800">
            📆 Hằng tuần
          </span>
        );
      case 'MONTHLY':
        return (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-[10px] font-bold border border-teal-200 dark:border-teal-800">
            🗓️ Hằng tháng
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="block lg:hidden space-y-3 pb-6">
      {/* Mobile Top Header Banner: Focused on Incomplete Tasks */}
      <div className="p-3.5 rounded-sm bg-slate-900 text-white border border-slate-800 shadow-md">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-400">
              Trọng tâm xử lý công việc ({currentUser.name})
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold text-slate-300">
            {incompleteTasks.length} việc cần làm
          </span>
        </div>

        {/* Compact Quick Metric Row */}
        <div className="grid grid-cols-4 gap-1.5 text-center pt-2 border-t border-slate-800">
          <div className="p-1.5 rounded bg-slate-800/80">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Cần làm</div>
            <div className="text-sm font-extrabold font-mono text-white mt-0.5">
              {incompleteTasks.filter((t) => t.status === 'TODO').length}
            </div>
          </div>
          <div className="p-1.5 rounded bg-blue-950/70 border border-blue-900">
            <div className="text-[10px] text-blue-300 uppercase font-semibold">Đang làm</div>
            <div className="text-sm font-extrabold font-mono text-blue-400 mt-0.5">
              {incompleteTasks.filter((t) => t.status === 'IN_PROGRESS').length}
            </div>
          </div>
          <div className="p-1.5 rounded bg-amber-950/70 border border-amber-900">
            <div className="text-[10px] text-amber-300 uppercase font-semibold">Trễ hạn</div>
            <div className="text-sm font-extrabold font-mono text-amber-400 mt-0.5">
              {overdueTasks.length}
            </div>
          </div>
          <div className="p-1.5 rounded bg-emerald-950/70 border border-emerald-900">
            <div className="text-[10px] text-emerald-300 uppercase font-semibold">Đã xong</div>
            <div className="text-sm font-extrabold font-mono text-emerald-400 mt-0.5">
              {completedTasks.length}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs optimized for smartphone touch navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('INCOMPLETE')}
          className={`px-3 py-2 rounded-sm text-xs font-bold whitespace-nowrap min-h-[40px] flex items-center gap-1.5 transition-all ${
            activeTab === 'INCOMPLETE'
              ? 'bg-indigo-600 text-white shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <span>Chưa hoàn thành</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            activeTab === 'INCOMPLETE' ? 'bg-indigo-800 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}>
            {incompleteTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('URGENT')}
          className={`px-3 py-2 rounded-sm text-xs font-bold whitespace-nowrap min-h-[40px] flex items-center gap-1.5 transition-all ${
            activeTab === 'URGENT'
              ? 'bg-rose-600 text-white shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>Khẩn & Quá hạn</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            activeTab === 'URGENT' ? 'bg-rose-800 text-white' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
          }`}>
            {urgentTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('CORE')}
          className={`px-3 py-2 rounded-sm text-xs font-bold whitespace-nowrap min-h-[40px] flex items-center gap-1.5 transition-all ${
            activeTab === 'CORE'
              ? 'bg-indigo-700 text-white shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>Việc trọng tâm</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            activeTab === 'CORE' ? 'bg-indigo-900 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}>
            {coreTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('DONE')}
          className={`px-3 py-2 rounded-sm text-xs font-bold whitespace-nowrap min-h-[40px] flex items-center gap-1.5 transition-all ${
            activeTab === 'DONE'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Đã xong ({completedTasks.length})</span>
        </button>
      </div>

      {/* Task Cards List Optimized for Mobile */}
      <div className="space-y-2.5">
        {displayedTasks.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 text-slate-400 space-y-2">
            <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500 opacity-60" />
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Không có công việc nào trong mục này
            </div>
            <p className="text-[11px] text-slate-500">
              Tất cả các công việc đã được xử lý hoặc không có nội dung phát sinh.
            </p>
          </div>
        ) : (
          displayedTasks.map((task) => {
            const isCompleted = isTaskDoneForUser(task);
            const isTaskOverdue = isOverdue(task.dueDate, task.dueTime) && !isCompleted;
            const timeLabel = getRelativeTimeLabel(task.dueDate);
            const taskAssignees = task.assignees || [];
            const completedMemberIds = task.completedMemberIds || (task.status === 'DONE' && task.completedBy ? [task.completedBy.id] : []);
            const completedAssignees = taskAssignees.filter((a) => completedMemberIds.includes(a.id));

            return (
              <div
                key={task.id}
                className={`p-3.5 bg-white dark:bg-slate-900 rounded-sm border transition-all shadow-2xs space-y-2.5 ${
                  isTaskOverdue
                    ? 'border-rose-300 dark:border-rose-900 bg-rose-50/20 dark:bg-rose-950/10'
                    : task.isCoreTask
                    ? 'border-indigo-300 dark:border-indigo-900 bg-indigo-50/15 dark:bg-indigo-950/10'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Badges row */}
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {task.isUrgentDispatch && (
                      <span className="px-1.5 py-0.5 rounded-xs text-[9px] font-extrabold uppercase bg-rose-600 text-white font-mono flex items-center gap-0.5">
                        <Zap className="w-2.5 h-2.5" /> Khẩn
                      </span>
                    )}

                    {getFrequencyBadge(task.frequencyType)}

                    <span className="px-1.5 py-0.5 rounded-xs text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {task.category}
                    </span>
                  </div>

                  {/* Due date badge */}
                  <div
                    className={`px-2 py-0.5 rounded-xs text-[10px] font-bold font-mono inline-flex items-center gap-1 ${timeLabel.color}`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>{formatDateVietnamese(task.dueDate)}</span>
                    {task.dueTime && <span>· {task.dueTime}</span>}
                  </div>
                </div>

                {/* Title and description */}
                <div
                  onClick={() => onSelectTask(task)}
                  className="cursor-pointer space-y-1 active:opacity-75"
                >
                  <h3
                    className={`text-sm font-bold leading-snug ${
                      isCompleted
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {task.title}
                  </h3>

                  {task.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {task.description}
                    </p>
                  )}
                </div>

                {/* Bottom Ribbon: Completed members avatars and counts */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3 text-indigo-500" />
                      {completedAssignees.length}/{taskAssignees.length} đã xong
                    </span>
                    {completedAssignees.length > 0 && (
                      <div className="flex items-center -space-x-1">
                        {completedAssignees.map((a) => (
                          <img
                            key={a.id}
                            src={a.avatar}
                            alt={a.name}
                            className="w-4 h-4 rounded-full border border-emerald-500 object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Quick Report & Open Modal */}
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="px-3 py-1.5 rounded-sm bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 text-xs font-bold flex items-center gap-1 active:scale-95"
                    >
                      <FileCheck className="w-3.5 h-3.5" />
                      <span>{isCompleted ? 'Xem hồ sơ' : 'Báo cáo / Xong'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
