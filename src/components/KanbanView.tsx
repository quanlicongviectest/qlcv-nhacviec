import React, { useState } from 'react';
import {
  Plus,
  Clock,
  Bell,
  CheckCircle2,
  AlertCircle,
  MoreVertical,
  ChevronRight,
  ChevronLeft,
  Calendar,
} from 'lucide-react';
import { Task, TaskStatus, TaskPriority } from '../types';
import { formatDateVietnamese, getRelativeTimeLabel, isOverdue } from '../utils/dateUtils';
import confetti from 'canvas-confetti';
import { soundManager } from '../utils/audio';

interface KanbanViewProps {
  tasks?: Task[];
  onSelectTask: (task: Task) => void;
  onUpdateTaskStatus: (taskId: string, newStatus: TaskStatus) => void;
  onOpenNewTaskModal: () => void;
}

interface ColumnConfig {
  id: TaskStatus;
  title: string;
  badgeColor: string;
  borderColor: string;
}

const COLUMNS: ColumnConfig[] = [
  { id: 'TODO', title: 'Cần làm (To-Do)', badgeColor: 'bg-slate-500', borderColor: 'border-t-slate-400' },
  { id: 'IN_PROGRESS', title: 'Đang thực hiện (In Progress)', badgeColor: 'bg-blue-500', borderColor: 'border-t-blue-500' },
  { id: 'REVIEW', title: 'Đang rà soát (Review & QA)', badgeColor: 'bg-purple-500', borderColor: 'border-t-purple-500' },
  { id: 'DONE', title: 'Đã hoàn tất (Done)', badgeColor: 'bg-emerald-500', borderColor: 'border-t-emerald-500' },
];

export const KanbanView: React.FC<KanbanViewProps> = ({
  tasks = [],
  onSelectTask,
  onUpdateTaskStatus,
  onOpenNewTaskModal,
}) => {
  const safeTasks = tasks || [];
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    setDraggedTaskId(taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId) {
      onUpdateTaskStatus(taskId, targetStatus);
      if (targetStatus === 'DONE') {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
        soundManager.playSuccessChime();
      }
      setDraggedTaskId(null);
    }
  };

  const getPriorityBadge = (priority: TaskPriority) => {
    switch (priority) {
      case 'HIGH':
        return <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold uppercase bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-900">Cao</span>;
      case 'MEDIUM':
        return <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold uppercase bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-900">TB</span>;
      case 'LOW':
        return <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold uppercase bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">Thấp</span>;
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-900/50 p-4 rounded-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-tight text-slate-900 dark:text-white">Bảng quy trình Kanban</h2>
          <p className="text-xs text-slate-500 font-medium">Kéo thả các thẻ công việc để chuyển đổi trạng thái thực thi</p>
        </div>
        <button
          onClick={onOpenNewTaskModal}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-2xs"
        >
          <Plus className="w-4 h-4" /> Thêm công việc
        </button>
      </div>

      {/* Columns Container */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 overflow-x-auto overflow-y-hidden">
        {COLUMNS.map((col) => {
          const colTasks = safeTasks.filter((t) => t && t.status === col.id);

          return (
            <div
              key={col.id}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`flex flex-col bg-white dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-750 shadow-2xs border-t-2 ${col.borderColor} min-h-[500px] overflow-hidden`}
            >
              {/* Column Header */}
              <div className="p-3 border-b border-slate-200 dark:border-slate-750 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-xs ${col.badgeColor}`} />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">{col.title}</span>
                </div>
                <span className="text-xs font-mono font-bold px-2 py-0.2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-sm">
                  {colTasks.length}
                </span>
              </div>

              {/* Cards list */}
              <div className="flex-1 p-2.5 space-y-2.5 overflow-y-auto max-h-[calc(100vh-250px)]">
                {colTasks.map((task) => {
                  const overdue = task.status !== 'DONE' && isOverdue(task.dueDate, task.dueTime);
                  const timeLabel = getRelativeTimeLabel(task.dueDate);
                  const completedSubtasks = (task.subtasks || []).filter((s) => s.completed).length || 0;
                  const totalSubtasks = task.subtasks?.length || 0;

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onClick={() => onSelectTask(task)}
                      className="p-3.5 bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-750 hover:border-slate-400 dark:hover:border-slate-500 shadow-2xs transition-all cursor-grab active:cursor-grabbing space-y-2.5 group"
                    >
                      {/* Priority & Category tags */}
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          {getPriorityBadge(task.priority)}
                          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[120px]">
                            {task.category}
                          </span>
                        </div>
                        {task.reminders && task.reminders.length > 0 && (
                          <span
                            title={`Có ${task.reminders.length} mốc nhắc nhở`}
                            className="flex items-center gap-0.5 text-[10px] font-mono text-indigo-700 dark:text-indigo-300 font-bold bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.2 rounded-sm border border-indigo-200 dark:border-indigo-900"
                          >
                            <Bell className="w-3 h-3 text-indigo-500" />
                            {task.reminders[0].label || 'Hẹn'}
                          </span>
                        )}
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {task.title}
                        </h4>
                        {task.description && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                            {task.description}
                          </p>
                        )}
                      </div>

                      {/* Subtasks Progress Bar */}
                      {totalSubtasks > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              Việc con: {completedSubtasks}/{totalSubtasks}
                            </span>
                            <span>{Math.round((completedSubtasks / totalSubtasks) * 100)}%</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-xs overflow-hidden">
                            <div
                              className="bg-emerald-500 h-1.5 rounded-xs"
                              style={{ width: `${(completedSubtasks / totalSubtasks) * 100}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Deadline & Assignees footer */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px]">
                        <span className={`px-1.5 py-0.2 rounded-sm border font-semibold flex items-center gap-1 ${timeLabel.color}`}>
                          <Calendar className="w-2.5 h-2.5" />
                          {formatDateVietnamese(task.dueDate)}
                        </span>

                        <div className="flex items-center -space-x-1.5">
                          {task.assignees?.map((a) => (
                            <img
                              key={a.id}
                              src={a.avatar}
                              alt={a.name}
                              title={a.name}
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded-full object-cover ring-1 ring-white dark:ring-slate-900"
                            />
                          ))}
                        </div>
                      </div>

                      {/* Quick Move Buttons on Hover */}
                      <div className="pt-1 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity border-t border-slate-100 dark:border-slate-800">
                        {col.id !== 'TODO' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const prevStatus: Record<TaskStatus, TaskStatus> = {
                                DONE: 'REVIEW',
                                REVIEW: 'IN_PROGRESS',
                                IN_PROGRESS: 'TODO',
                                TODO: 'TODO',
                              };
                              onUpdateTaskStatus(task.id, prevStatus[col.id]);
                            }}
                            className="text-[10px] uppercase font-bold text-slate-400 hover:text-slate-700 flex items-center gap-0.5"
                          >
                            <ChevronLeft className="w-3 h-3" /> Lùi lại
                          </button>
                        )}
                        <div className="flex-1" />
                        {col.id !== 'DONE' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextStatus: Record<TaskStatus, TaskStatus> = {
                                TODO: 'IN_PROGRESS',
                                IN_PROGRESS: 'REVIEW',
                                REVIEW: 'DONE',
                                DONE: 'DONE',
                              };
                              const next = nextStatus[col.id];
                              onUpdateTaskStatus(task.id, next);
                              if (next === 'DONE') {
                                confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
                                soundManager.playSuccessChime();
                              }
                            }}
                            className="text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
                          >
                            Chuyển tiếp <ChevronRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {colTasks.length === 0 && (
                  <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-700 rounded-sm">
                    Chưa có thẻ nào trong cột này
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
