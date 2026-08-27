import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  AlertCircle,
  MoreHorizontal,
  MoveRight,
  Filter,
} from 'lucide-react';
import { Task, CalendarViewType, TaskPriority } from '../types';
import {
  VI_DAYS,
  VI_DAYS_SHORT,
  VI_MONTHS,
  getMonthMatrix,
  getWeekDays,
  formatISODate,
  isSameDay,
  isOverdue,
  formatDateVietnamese,
} from '../utils/dateUtils';

interface CalendarViewProps {
  tasks?: Task[];
  onSelectTask: (task: Task) => void;
  onAddTaskOnDate: (dateISO: string) => void;
  onUpdateTaskDate: (taskId: string, newDueDateISO: string) => void;
  onToggleTaskComplete: (taskId: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks = [],
  onSelectTask,
  onAddTaskOnDate,
  onUpdateTaskDate,
  onToggleTaskComplete,
}) => {
  const safeTasks = tasks || [];
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [viewType, setViewType] = useState<CalendarViewType>('month');
  const [selectedDayPopover, setSelectedDayPopover] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate);
    if (viewType === 'month') next.setMonth(next.getMonth() - 1);
    else if (viewType === 'week') next.setDate(next.getDate() - 7);
    else next.setDate(next.getDate() - 1);
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (viewType === 'month') next.setMonth(next.getMonth() + 1);
    else if (viewType === 'week') next.setDate(next.getDate() + 7);
    else next.setDate(next.getDate() + 1);
    setCurrentDate(next);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    setDraggedTaskId(taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetDateISO: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId) {
      onUpdateTaskDate(taskId, targetDateISO);
      setDraggedTaskId(null);
    }
  };

  // Helper to get tasks for a specific date (both due date and scheduled reminder date)
  const getTasksForDate = (dateISO: string) => {
    return safeTasks.filter(
      (t) =>
        isSameDay(t.dueDate, dateISO) ||
        (t.hasSpecificReminder && t.specificReminderDate && isSameDay(t.specificReminderDate, dateISO))
    );
  };

  const monthMatrix = getMonthMatrix(year, month);
  const weekDays = getWeekDays(currentDate);

  const getPriorityBadgeClass = (priority: TaskPriority) => {
    switch (priority) {
      case 'HIGH':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
      case 'MEDIUM':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
      case 'LOW':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
      {/* Calendar Header & Toolbar */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-850">
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-white dark:bg-slate-800 rounded-sm border border-slate-200 dark:border-slate-700 p-0.5 shadow-2xs">
            <button
              onClick={handlePrev}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-sm text-slate-600 dark:text-slate-300 transition-colors"
              title="Khoảng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleToday}
              className="px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-sm transition-colors"
            >
              Hôm nay
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-sm text-slate-600 dark:text-slate-300 transition-colors"
              title="Khoảng kế tiếp"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            {viewType === 'month' && `${VI_MONTHS[month]} năm ${year}`}
            {viewType === 'week' && `Tuần ${formatDateVietnamese(weekDays[0])} - ${formatDateVietnamese(weekDays[6])}`}
            {viewType === 'day' && `${VI_DAYS[currentDate.getDay()]}, ${formatDateVietnamese(currentDate)}`}
            {viewType === 'agenda' && `Lịch trình chi tiết ${VI_MONTHS[month]} ${year}`}
          </h2>
        </div>

        {/* View Switcher: Month, Week, Day, Agenda */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-sm border border-slate-200 dark:border-slate-700">
            {[
              { id: 'month', label: 'Tháng' },
              { id: 'week', label: 'Tuần' },
              { id: 'day', label: 'Ngày' },
              { id: 'agenda', label: 'Lịch trình' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setViewType(tab.id as CalendarViewType)}
                className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider rounded-sm transition-all ${
                  viewType === tab.id
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => onAddTaskOnDate(formatISODate(currentDate))}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-sm bg-indigo-600 text-white hover:bg-indigo-700 shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Thêm việc</span>
          </button>
        </div>
      </div>

      {/* Drag & Drop instruction bar */}
      <div className="px-4 py-1.5 bg-indigo-50/80 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/40 text-[11px] text-indigo-800 dark:text-indigo-300 flex items-center justify-between font-medium">
        <span className="flex items-center gap-1.5">
          <MoveRight className="w-3.5 h-3.5" />
          Kéo thả công việc giữa các ô ngày để tự động đổi hạn chót. Nhấp vào ô ngày bất kỳ để tạo việc mới.
        </span>
        <span className="font-mono font-bold text-xs">{tasks.length} ĐÃ LÊN LỊCH</span>
      </div>

      {/* VIEW: MONTH GRID */}
      {viewType === 'month' && (
        <div className="flex-1 flex flex-col min-h-[600px] overflow-auto">
          {/* Weekday headers: T2, T3, T4, T5, T6, T7, CN */}
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-850 text-center text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 py-2">
            {VI_DAYS_SHORT.map((dayName, idx) => (
              <div key={idx} className={idx >= 5 ? 'text-amber-600 dark:text-amber-400 font-extrabold' : ''}>
                {dayName}
              </div>
            ))}
          </div>

          {/* Month Matrix Grid */}
          <div className="flex-1 grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-200 dark:divide-slate-800 bg-slate-200 dark:bg-slate-800">
            {monthMatrix.map((cell, idx) => {
              const dayTasks = getTasksForDate(cell.dateISO);
              const hasOverdue = dayTasks.some((t) => t.status !== 'DONE' && isOverdue(t.dueDate, t.dueTime));

              return (
                <div
                  key={idx}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, cell.dateISO)}
                  onClick={() => onAddTaskOnDate(cell.dateISO)}
                  className={`min-h-[110px] p-2 flex flex-col justify-between transition-colors cursor-pointer group relative ${
                    cell.isCurrentMonth
                      ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      : 'bg-slate-50/60 dark:bg-slate-950/50 text-slate-400 dark:text-slate-600 hover:bg-slate-100/60'
                  } ${cell.isToday ? 'ring-2 ring-indigo-600 ring-inset bg-indigo-50/20 dark:bg-indigo-950/20' : ''}`}
                >
                  {/* Top Bar of Cell */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-mono font-bold px-1.5 py-0.2 rounded-sm ${
                        cell.isToday
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : cell.isCurrentMonth
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddTaskOnDate(cell.dateISO);
                        }}
                        className="p-1 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 rounded-sm text-[10px]"
                        title="Thêm việc cho ngày này"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Task List for this cell */}
                  <div className="flex-1 space-y-1 overflow-y-auto max-h-[85px] no-scrollbar">
                    {dayTasks.slice(0, 3).map((task) => {
                      const isDone = task.status === 'DONE';
                      const taskOverdue = !isDone && isOverdue(task.dueDate, task.dueTime);

                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTask(task);
                          }}
                          className={`p-1.5 rounded-sm border text-[11px] font-medium transition-all shadow-2xs select-none ${getPriorityBadgeClass(
                            task.priority
                          )} ${isDone ? 'opacity-50 line-through' : ''} hover:scale-[1.01]`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-bold">{task.title}</span>
                            {task.reminders && task.reminders.length > 0 && (
                              <Bell className="w-2.5 h-2.5 shrink-0 text-indigo-500" />
                            )}
                          </div>
                          {task.dueTime && (
                            <div className="text-[9px] font-mono opacity-75 flex items-center gap-0.5 mt-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              {task.dueTime}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {dayTasks.length > 3 && (
                      <div className="text-[10px] text-center font-bold text-slate-500 hover:text-indigo-600 bg-slate-100 dark:bg-slate-800 rounded-sm py-0.5 uppercase tracking-wide">
                        +{dayTasks.length - 3} việc khác...
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW: WEEK VIEW */}
      {viewType === 'week' && (
        <div className="flex-1 grid grid-cols-7 divide-x divide-slate-200 dark:divide-slate-800 overflow-y-auto min-h-[500px]">
          {weekDays.map((dayDate, idx) => {
            const dateISO = formatISODate(dayDate);
            const dayTasks = getTasksForDate(dateISO);
            const isToday = isSameDay(dayDate, new Date());

            return (
              <div
                key={idx}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, dateISO)}
                className={`flex flex-col p-3 ${
                  isToday ? 'bg-indigo-50/30 dark:bg-indigo-950/20' : 'bg-white dark:bg-slate-900'
                }`}
              >
                <div className="text-center pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {VI_DAYS_SHORT[dayDate.getDay()]}
                  </div>
                  <div
                    className={`inline-block mt-1 text-sm font-mono font-bold w-7 h-7 leading-7 rounded-sm ${
                      isToday ? 'bg-indigo-600 text-white' : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {dayDate.getDate()}
                  </div>
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto">
                  {dayTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onClick={() => onSelectTask(task)}
                      className={`p-2.5 rounded-sm border text-xs cursor-pointer shadow-2xs transition-transform hover:scale-[1.01] ${getPriorityBadgeClass(
                        task.priority
                      )} ${task.status === 'DONE' ? 'opacity-50 line-through' : ''}`}
                    >
                      <div className="font-bold mb-1">{task.title}</div>
                      <div className="flex items-center justify-between text-[10px] opacity-80">
                        <span>{task.category}</span>
                        {task.dueTime && <span className="font-mono">{task.dueTime}</span>}
                      </div>
                      {task.reminders && task.reminders.length > 0 && (
                        <div className="mt-1.5 pt-1 border-t border-current/20 flex items-center gap-1 text-[10px]">
                          <Bell className="w-3 h-3 text-indigo-500" />
                          <span>Nhắc: {task.reminders[0].label || 'Đã hẹn'}</span>
                        </div>
                      )}
                    </div>
                  ))}

                  <button
                    onClick={() => onAddTaskOnDate(dateISO)}
                    className="w-full py-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-sm text-xs text-slate-500 hover:text-indigo-600 hover:border-indigo-400 flex items-center justify-center gap-1 transition-colors uppercase tracking-wider font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm việc
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW: DAY VIEW */}
      {viewType === 'day' && (
        <div className="flex-1 p-4 overflow-y-auto max-w-4xl mx-auto w-full space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                {VI_DAYS[currentDate.getDay()]}, {formatDateVietnamese(currentDate)}
              </div>
              <div className="text-xs text-slate-500 font-medium">
                Có {getTasksForDate(formatISODate(currentDate)).length} công việc cần xử lý trong ngày
              </div>
            </div>
            <button
              onClick={() => onAddTaskOnDate(formatISODate(currentDate))}
              className="px-3 py-1.5 bg-indigo-600 text-white rounded-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Thêm việc hôm nay
            </button>
          </div>

          <div className="space-y-2">
            {getTasksForDate(formatISODate(currentDate)).length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm">
                Không có công việc nào có hạn chót trong ngày này.
              </div>
            ) : (
              getTasksForDate(formatISODate(currentDate)).map((task) => (
                <div
                  key={task.id}
                  onClick={() => onSelectTask(task)}
                  className="p-3.5 bg-white dark:bg-slate-800 rounded-sm border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 transition-all cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTaskComplete(task.id);
                      }}
                      className={`p-1.5 rounded-sm border transition-colors ${
                        task.status === 'DONE'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-300 hover:border-indigo-500 text-transparent'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <div>
                      <h4 className={`text-sm font-bold ${task.status === 'DONE' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                        {task.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {task.dueTime && (
                      <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-indigo-500" />
                        {task.dueTime}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase border ${getPriorityBadgeClass(task.priority)}`}>
                      {task.priority === 'HIGH' ? 'Cao' : task.priority === 'MEDIUM' ? 'TB' : 'Thấp'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* VIEW: AGENDA VIEW */}
      {viewType === 'agenda' && (
        <div className="flex-1 p-6 overflow-y-auto max-w-4xl mx-auto w-full space-y-6">
          <div className="space-y-3">
            {tasks
              .slice()
              .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
              .map((task) => {
                const isDone = task.status === 'DONE';
                return (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="flex items-start gap-4 p-4 rounded-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-400 cursor-pointer transition-all"
                  >
                    <div className="text-center min-w-[70px] bg-slate-50 dark:bg-slate-900 p-2 rounded-sm border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        {new Date(task.dueDate).toLocaleDateString('vi-VN', { month: 'short' })}
                      </div>
                      <div className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
                        {new Date(task.dueDate).getDate()}
                      </div>
                      {task.dueTime && (
                        <div className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                          {task.dueTime}
                        </div>
                      )}
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase border ${getPriorityBadgeClass(task.priority)}`}>
                          {task.priority === 'HIGH' ? 'Ưu tiên Cao' : task.priority === 'MEDIUM' ? 'Ưu tiên TB' : 'Ưu tiên Thấp'}
                        </span>
                        <span className="text-xs text-slate-400">· {task.category}</span>
                        {isDone && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-2 py-0.5 rounded-sm font-bold uppercase tracking-wider">
                            Đã hoàn thành
                          </span>
                        )}
                      </div>
                      <h4 className={`text-sm font-bold ${isDone ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {task.description}
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
};
