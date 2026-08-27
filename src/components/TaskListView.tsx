import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Clock,
  Bell,
  Trash2,
  CheckCircle2,
  Calendar,
  AlertCircle,
  MoreVertical,
  Plus,
  ArrowUpDown,
  Filter,
  ShieldCheck,
  UserCheck,
  Zap,
  Bookmark,
  Repeat,
  Paperclip,
  Flame,
  Search,
  Users,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  Task,
  TaskStatus,
  TaskPriority,
  AccountUser,
  TaskFrequency,
  Assignee,
} from '../types';
import { formatDateVietnamese, getRelativeTimeLabel, isOverdue } from '../utils/dateUtils';
import confetti from 'canvas-confetti';
import { soundManager } from '../utils/audio';

interface TaskListViewProps {
  tasks?: Task[];
  currentUser: AccountUser;
  onSelectTask: (task: Task) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onBulkUpdateStatus: (taskIds: string[], status: TaskStatus) => void;
  onBulkDelete: (taskIds: string[]) => void;
  onOpenNewTaskModal: () => void;
}

export const TaskListView: React.FC<TaskListViewProps> = ({
  tasks = [],
  currentUser,
  onSelectTask,
  onToggleTaskComplete,
  onDeleteTask,
  onBulkUpdateStatus,
  onBulkDelete,
  onOpenNewTaskModal,
}) => {
  const safeTasks = tasks || [];
  const isAdmin = currentUser?.role === 'ADMIN';

  // Filters State
  const [frequencyFilter, setFrequencyFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'INCOMPLETE' | 'DONE' | 'OVERDUE' | 'RECEIVED' | 'ALL'>('INCOMPLETE');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState<string>(isAdmin ? 'ALL' : currentUser?.id || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Selection and Sorting
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'title'>('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Filter Tasks
  const filteredTasks = safeTasks.filter((task) => {
    if (!task) return false;
    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (task.title || '').toLowerCase().includes(q);
      const matchDesc = (task.description || '').toLowerCase().includes(q);
      const matchCategory = (task.category || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchCategory) return false;
    }

    // 2. Frequency / Task Type Filter
    if (frequencyFilter === 'URGENT') {
      if (!task.isUrgentDispatch && task.priority !== 'HIGH') return false;
    } else if (frequencyFilter !== 'ALL') {
      if (task.frequencyType !== frequencyFilter) return false;
    }

    // 3. Priority Filter
    if (priorityFilter !== 'ALL' && task.priority !== priorityFilter) {
      return false;
    }

    // 4. Assignee Filter & Strict Isolation for regular members
    if (!isAdmin) {
      const isAssigned =
        (task.assignees || []).some((a) => a.id === currentUser?.id) ||
        task.userId === currentUser?.id ||
        task.createdById === currentUser?.id;
      if (!isAssigned) return false;
    } else if (assigneeFilter !== 'ALL') {
      const isAssigned = (task.assignees || []).some((a) => a.id === assigneeFilter);
      if (!isAssigned) return false;
    }

    // 5. Status Filter (Taking into account individual member progress)
    const taskAssignees = task.assignees || [];
    const completedMemberIds = task.completedMemberIds || (task.status === 'DONE' && task.completedBy ? [task.completedBy.id] : []);
    const receivedMemberIds = task.receivedMemberIds || [];

    // For a specific member view:
    const isCurrentUserDone = completedMemberIds.includes(currentUser?.id);
    const isCurrentUserReceived = receivedMemberIds.includes(currentUser?.id);
    const isTaskOverdue = isOverdue(task.dueDate, task.dueTime);
    const isAllDone = task.status === 'DONE' || (taskAssignees.length > 0 && taskAssignees.every((a) => completedMemberIds.includes(a.id)));

    if (statusFilter === 'INCOMPLETE') {
      if (isAdmin) {
        return !isAllDone;
      } else {
        // For regular member: show only if current member hasn't completed
        return !isCurrentUserDone && !isAllDone;
      }
    }

    if (statusFilter === 'DONE') {
      if (isAdmin) {
        return isAllDone;
      } else {
        // For member: show if current member has completed OR task is overall done
        return isCurrentUserDone || isAllDone;
      }
    }

    if (statusFilter === 'RECEIVED') {
      if (isAdmin) {
        return receivedMemberIds.length > 0 && !isAllDone;
      } else {
        return isCurrentUserReceived && !isCurrentUserDone;
      }
    }

    if (statusFilter === 'OVERDUE') {
      if (isAdmin) {
        return !isAllDone && isTaskOverdue;
      } else {
        return !isCurrentUserDone && !isAllDone && isTaskOverdue;
      }
    }

    return true;
  });

  // Sort Tasks
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sortBy === 'dueDate') {
      const timeA = new Date(a.dueDate).getTime();
      const timeB = new Date(b.dueDate).getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    }
    if (sortBy === 'priority') {
      const priorityWeight: Record<TaskPriority, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      const diff = priorityWeight[b.priority] - priorityWeight[a.priority];
      return sortOrder === 'asc' ? -diff : diff;
    }
    if (sortBy === 'title') {
      return sortOrder === 'asc' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title);
    }
    return 0;
  });

  const handleSelectAll = () => {
    if (selectedIds.length === sortedTasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sortedTasks.map((t) => t.id));
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Extract unique assignees from tasks for the filter dropdown
  const uniqueAssigneesMap = new Map<string, Assignee>();
  tasks.forEach((t) => {
    t.assignees?.forEach((a) => {
      uniqueAssigneesMap.set(a.id, a);
    });
  });
  const uniqueAssignees = Array.from(uniqueAssigneesMap.values());

  const getPriorityBadge = (priority: TaskPriority) => {
    switch (priority) {
      case 'HIGH':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold uppercase bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
            Cao
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold uppercase bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
            TB
          </span>
        );
      case 'LOW':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold uppercase bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
            Thấp
          </span>
        );
    }
  };

  const getFrequencyBadge = (freq?: TaskFrequency) => {
    switch (freq) {
      case 'ONGOING':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-mono">
            XUYÊN SUỐT
          </span>
        );
      case 'DAILY':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-mono">
            HẰNG NGÀY
          </span>
        );
      case 'WEEKLY':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-mono">
            HẰNG TUẦN
          </span>
        );
      case 'MONTHLY':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-mono">
            HẰNG THÁNG
          </span>
        );
      case 'ADHOC':
        return (
          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
            ĐỘT XUẤT
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
      {/* ========================================================================= */}
      {/* INTEGRATED TASK FILTER BAR (EXCLUSIVELY IN TASK LIST VIEW)                */}
      {/* ========================================================================= */}
      <div className="p-3 sm:p-4 bg-slate-50/90 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 space-y-3">
        {/* Top Row: Search + Main Type Tabs + Create Task Button */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm công việc, nhiệm vụ, văn bản..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-600"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-600 absolute right-2.5 top-1/2 -translate-y-1/2 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Quick Frequency / Type Selector */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            {[
              { id: 'ALL', label: 'Tất cả loại việc' },
              { id: 'ADHOC', label: 'Đột xuất' },
              { id: 'ONGOING', label: 'Thường xuyên' },
              { id: 'DAILY', label: 'Hằng ngày' },
              { id: 'WEEKLY', label: 'Hằng tuần' },
              { id: 'MONTHLY', label: 'Hằng tháng' },
              { id: 'URGENT', label: '⚡ Khẩn cấp' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFrequencyFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-bold rounded-xs whitespace-nowrap transition-all ${
                  frequencyFilter === tab.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Add New Task Button */}
          <button
            onClick={onOpenNewTaskModal}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider shadow-2xs shrink-0 active:scale-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo mới</span>
          </button>
        </div>

        {/* Second Row: Status Filter Chips + Member Filter + Priority Filter + Sorter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs">
          {/* Status Chips */}
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 uppercase mr-1 hidden sm:inline">
              Trạng thái:
            </span>
            {[
              { id: 'INCOMPLETE', label: 'Chưa làm / Đang làm' },
              { id: 'RECEIVED', label: 'Đã tiếp nhận' },
              { id: 'DONE', label: 'Đã hoàn thành' },
              { id: 'OVERDUE', label: 'Trễ hạn' },
              { id: 'ALL', label: 'Toàn bộ' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id as any)}
                className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-all ${
                  statusFilter === st.id
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white font-bold'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Secondary Dropdowns: Assignee, Priority, Sort */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Assignee Filter (Admin only, Member sees fixed personal badge) */}
            {isAdmin ? (
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-800 dark:text-slate-200 font-medium"
                >
                  <option value="ALL">Tất cả cán bộ</option>
                  {uniqueAssignees.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} {user.id === currentUser.id ? '(Tôi)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-xs text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Việc cá nhân: {currentUser.name}</span>
              </div>
            )}

            {/* Priority Filter */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-800 dark:text-slate-200 font-medium"
            >
              <option value="ALL">Độ ưu tiên: Tất cả</option>
              <option value="HIGH">Ưu tiên Cao</option>
              <option value="MEDIUM">Ưu tiên Trung bình</option>
              <option value="LOW">Ưu tiên Thấp</option>
            </select>

            {/* Sorter */}
            <div className="flex items-center gap-1 text-slate-500">
              <ArrowUpDown className="w-3 h-3" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="dueDate">Hạn 24h</option>
                <option value="priority">Mức ưu tiên</option>
                <option value="title">Tên nhiệm vụ</option>
              </select>
              <button
                type="button"
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-1.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-xs font-mono font-bold"
                title="Đổi chiều sắp xếp"
              >
                {sortOrder === 'asc' ? '▲' : '▼'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Action Ribbon (If items selected) */}
      {selectedIds.length > 0 && (
        <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/60 border-b border-indigo-200 dark:border-indigo-900 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-indigo-600" />
            <span className="font-bold text-indigo-900 dark:text-indigo-200">
              Đã chọn {selectedIds.length} nhiệm vụ
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                onBulkUpdateStatus(selectedIds, 'DONE');
                setSelectedIds([]);
                confetti({ particleCount: 40 });
                soundManager.playSuccessChime();
              }}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xs font-bold uppercase tracking-wider text-[11px]"
            >
              Đánh dấu hoàn thành
            </button>

            {isAdmin && (
              <button
                onClick={() => {
                  if (confirm(`Ban Quản trị có chắc chắn muốn xóa ${selectedIds.length} nhiệm vụ đã chọn?`)) {
                    onBulkDelete(selectedIds);
                    setSelectedIds([]);
                  }
                }}
                className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-xs font-bold uppercase tracking-wider text-[11px] flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Xóa ({selectedIds.length})
              </button>
            )}

            <button
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1 text-slate-500 hover:text-slate-700 text-[11px] font-semibold"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TASK LIST ROWS                                                            */}
      {/* ========================================================================= */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {sortedTasks.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-3 opacity-30 text-slate-500" />
            <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Không có công việc nào phù hợp với bộ lọc hiện tại
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Bạn có thể đổi bộ lọc loại việc hoặc nhấn "Tạo mới" để giao việc.
            </p>
          </div>
        ) : (
          sortedTasks.map((task) => {
            const isSelected = selectedIds.includes(task.id);
            const taskAssignees = task.assignees || [];
            const completedMemberIds = task.completedMemberIds || (task.status === 'DONE' && task.completedBy ? [task.completedBy.id] : []);
            const receivedMemberIds = task.receivedMemberIds || [];

            const isAllCompleted = task.status === 'DONE' || (taskAssignees.length > 0 && taskAssignees.every((a) => completedMemberIds.includes(a.id)));
            const isCurrentUserDone = completedMemberIds.includes(currentUser.id);
            const isCurrentUserReceived = receivedMemberIds.includes(currentUser.id);

            const timeLabel = getRelativeTimeLabel(task.dueDate);
            const isTaskOverdue = isOverdue(task.dueDate, task.dueTime) && !isAllCompleted;

            // Members who completed & members who are pending
            const completedAssignees = taskAssignees.filter((a) => completedMemberIds.includes(a.id));
            const pendingAssignees = taskAssignees.filter((a) => !completedMemberIds.includes(a.id));

            return (
              <div
                key={task.id}
                className={`p-3 sm:p-4 hover:bg-slate-50/90 dark:hover:bg-slate-850/70 transition-all flex flex-col gap-2.5 group ${
                  isSelected ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                } ${isTaskOverdue ? 'border-l-4 border-rose-500' : ''}`}
              >
                {/* Upper Row: Checkbox + Complete Status + Title + Badges + Time */}
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                    {/* Select Checkbox */}
                    <button
                      type="button"
                      onClick={() => handleToggleSelect(task.id)}
                      className="text-slate-400 hover:text-indigo-600 shrink-0 mt-0.5 p-0.5"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-indigo-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    {/* Member Quick-Complete Circle */}
                    <button
                      type="button"
                      onClick={() => onToggleTaskComplete(task.id)}
                      className="shrink-0 mt-0.5 p-0.5"
                      title={
                        isAdmin
                          ? (isAllCompleted ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành toàn bộ')
                          : (isCurrentUserDone ? 'Đánh dấu chưa xong phần việc' : 'Đánh dấu đã hoàn thành phần việc của tôi')
                      }
                    >
                      <CheckCircle2
                        className={`w-5 h-5 transition-colors ${
                          (isAdmin ? isAllCompleted : isCurrentUserDone)
                            ? 'text-emerald-600 fill-emerald-100 dark:fill-emerald-950'
                            : 'text-slate-300 dark:text-slate-600 hover:text-emerald-500'
                        }`}
                      />
                    </button>

                    {/* Main Title & Subtitle */}
                    <div
                      onClick={() => onSelectTask(task)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      {/* Meta Tags Row */}
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        {task.isUrgentDispatch && (
                          <span className="px-1.5 py-0.2 text-[9px] font-extrabold uppercase rounded-xs bg-rose-600 text-white font-mono flex items-center gap-0.5">
                            <Zap className="w-2.5 h-2.5" /> HỎA TỐC
                          </span>
                        )}
                        {getFrequencyBadge(task.frequencyType)}
                        <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {task.category}
                        </span>
                        {getPriorityBadge(task.priority)}
                        {task.hasSpecificReminder && task.specificReminderDate && (
                          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-0.5">
                            <Bell className="w-2.5 h-2.5 text-amber-600" /> Nhắc: {formatDateVietnamese(task.specificReminderDate)}
                          </span>
                        )}

                        {/* Overall Status Badge */}
                        {isAllCompleted ? (
                          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                            ✓ Đã xong
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold uppercase bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                            Đang xử lý
                          </span>
                        )}

                        {/* Attachments Indicator */}
                        {(task.attachments?.length || 0) > 0 && (
                          <span className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 flex items-center gap-0.5">
                            <Paperclip className="w-2.5 h-2.5" /> {task.attachments?.length} văn bản
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h3
                        className={`text-xs sm:text-sm font-bold leading-tight ${
                          isAllCompleted
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                        }`}
                      >
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-2xl mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right Side: Due Date & Actions */}
                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <div className="text-right">
                      <div
                        className={`px-2 py-0.5 rounded-xs border text-[10px] font-semibold inline-flex items-center gap-1 ${timeLabel.color}`}
                      >
                        <Calendar className="w-3 h-3" />
                        {formatDateVietnamese(task.dueDate)}
                      </div>
                      {task.dueTime && (
                        <div className="text-[10px] font-mono text-slate-400 font-bold">
                          {task.dueTime}
                        </div>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        onClick={() => onDeleteTask(task.id)}
                        className="p-1.5 text-slate-300 hover:text-rose-600 rounded-xs transition-colors opacity-0 group-hover:opacity-100"
                        title="Xóa nhiệm vụ (Chỉ Ban Quản trị)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* ========================================================================= */}
                {/* BOTTOM RIBBON: COMPLETED MEMBERS PROGRESS & AVATARS                       */}
                {/* "Thể hiện các thành viên đã hoàn thành ở phía dưới của ô việc"            */}
                {/* ========================================================================= */}
                <div
                  onClick={() => onSelectTask(task)}
                  className="mt-1 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] cursor-pointer"
                >
                  {/* Left: Completed Members count + avatars */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                      <Users className="w-3 h-3 text-indigo-500" />
                      Tiến độ ({completedAssignees.length}/{taskAssignees.length} cán bộ đã làm):
                    </span>

                    {/* Avatars of completed members */}
                    {completedAssignees.length > 0 ? (
                      <div className="flex items-center -space-x-1.5">
                        {completedAssignees.map((assignee) => (
                          <div key={assignee.id} className="relative group/avatar" title={`${assignee.name}: Đã hoàn thành`}>
                            <img
                              src={assignee.avatar}
                              alt={assignee.name}
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded-full object-cover border-2 border-emerald-500 shadow-2xs"
                            />
                            <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Chưa ai hoàn thành</span>
                    )}

                    {/* Pending members indicator */}
                    {pendingAssignees.length > 0 && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                        · Còn {pendingAssignees.length} cán bộ đang làm
                      </span>
                    )}
                  </div>

                  {/* Right: Personal status indicator for the current logged in user */}
                  <div>
                    {!isAdmin && taskAssignees.some((a) => a.id === currentUser.id) && (
                      isCurrentUserDone ? (
                        <span className="px-2 py-0.5 rounded-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Bản thân: Đã làm xong
                        </span>
                      ) : isCurrentUserReceived ? (
                        <span className="px-2 py-0.5 rounded-xs bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold text-[10px] border border-blue-200 dark:border-blue-800">
                          🔵 Bản thân: Đang xử lý
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-xs bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold text-[10px] border border-amber-200 dark:border-amber-800">
                          ⏳ Bản thân: Chưa tiếp nhận
                        </span>
                      )
                    )}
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
