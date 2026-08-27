import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Calendar,
  Clock,
  UserCheck,
  FileCheck,
  Download,
  Filter,
  Search,
  ChevronRight,
  TrendingUp,
  Award,
  Paperclip,
  Image as ImageIcon,
  FolderCheck,
  Printer,
  Sparkles,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { Task, AccountUser, TaskAttachment } from '../types';
import { formatBytes, downloadAttachment } from '../utils/fileUpload';
import { CATEGORIES, INITIAL_USERS } from '../mockData';

interface CompletedSummaryViewProps {
  tasks: Task[];
  currentUser: AccountUser;
  onOpenTask: (task: Task) => void;
}

type PeriodFilter = 'DAY' | 'WEEK' | 'MONTH' | 'QUARTER' | 'ALL';

export const CompletedSummaryView: React.FC<CompletedSummaryViewProps> = ({
  tasks = [],
  currentUser,
  onOpenTask,
}) => {
  const safeTasks = tasks || [];
  const [period, setPeriod] = useState<PeriodFilter>('MONTH');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Current dates calculation
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  // Start of Week (Monday)
  const getStartOfWeek = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(date.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  };

  // Start of Month
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Start of Quarter
  const currentQuarter = Math.floor(now.getMonth() / 3);
  const startOfQuarter = new Date(now.getFullYear(), currentQuarter * 3, 1);

  // Filter only completed tasks (DONE)
  const completedTasks = useMemo(() => {
    return safeTasks.filter((t) => t && t.status === 'DONE');
  }, [safeTasks]);

  // Filter completed tasks by period, category, user, and search query
  const filteredCompletedTasks = useMemo(() => {
    return completedTasks.filter((task) => {
      const completionDateStr = task.completedAt || task.completedBy?.completedAt || task.dueDate;
      const compDate = new Date(completionDateStr);

      // Period Filter
      if (period === 'DAY') {
        const compDateOnly = compDate.toISOString().split('T')[0];
        if (compDateOnly !== todayStr) return false;
      } else if (period === 'WEEK') {
        const monday = getStartOfWeek(now);
        if (compDate < monday) return false;
      } else if (period === 'MONTH') {
        if (compDate < startOfMonth) return false;
      } else if (period === 'QUARTER') {
        if (compDate < startOfQuarter) return false;
      }

      // Category filter
      if (selectedCategory !== 'ALL' && task.category !== selectedCategory) {
        return false;
      }

      // User filter & Strict Isolation for regular members
      if (currentUser.role !== 'ADMIN') {
        const wasCompletedByUser =
          task.completedBy?.id === currentUser.id ||
          task.completedMemberIds?.includes(currentUser.id);
        const isAssigned =
          task.assignees?.some((a) => a.id === currentUser.id) ||
          task.userId === currentUser.id ||
          task.createdById === currentUser.id;
        if (!wasCompletedByUser && !isAssigned) return false;
      } else if (selectedUserFilter !== 'ALL') {
        const wasCompletedByUser =
          task.completedBy?.id === selectedUserFilter ||
          task.completedMemberIds?.includes(selectedUserFilter);
        const isAssigned = task.assignees?.some((a) => a.id === selectedUserFilter);
        if (!wasCompletedByUser && !isAssigned) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = task.title.toLowerCase().includes(q);
        const descMatch = (task.description || '').toLowerCase().includes(q);
        const compNameMatch = (task.completedBy?.name || '').toLowerCase().includes(q);
        const noteMatch = (task.completionNote || task.completedBy?.note || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !compNameMatch && !noteMatch) return false;
      }

      return true;
    });
  }, [
    completedTasks,
    period,
    todayStr,
    startOfMonth,
    startOfQuarter,
    selectedCategory,
    selectedUserFilter,
    searchQuery,
  ]);

  // Key Statistics
  const stats = useMemo(() => {
    const total = filteredCompletedTasks.length;
    let onTimeCount = 0;
    let totalProofs = 0;
    const userCompletionMap: { [userId: string]: { name: string; avatar: string; count: number } } = {};

    filteredCompletedTasks.forEach((t) => {
      // Check on time
      const compDateStr = t.completedAt || t.completedBy?.completedAt || t.dueDate;
      if (t.dueDate && compDateStr.split('T')[0] <= t.dueDate) {
        onTimeCount++;
      }

      // Count proofs
      if (t.proofAttachments) {
        totalProofs += t.proofAttachments.length;
      }

      // User leaderboard
      const uId = t.completedBy?.id || t.assignees?.[0]?.id || 'unknown';
      const uName = t.completedBy?.name || t.assignees?.[0]?.name || 'Thành viên';
      const uAvatar = t.completedBy?.avatar || t.assignees?.[0]?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150';

      if (!userCompletionMap[uId]) {
        userCompletionMap[uId] = { name: uName, avatar: uAvatar, count: 0 };
      }
      userCompletionMap[uId].count++;
    });

    const onTimeRate = total > 0 ? Math.round((onTimeCount / total) * 100) : 100;
    const topPerformers = Object.values(userCompletionMap).sort((a, b) => b.count - a.count);

    return {
      total,
      onTimeCount,
      onTimeRate,
      totalProofs,
      topPerformers,
    };
  }, [filteredCompletedTasks]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Period Selector */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-md border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-sm bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <FolderCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-extrabold uppercase px-1.5 py-0.5 rounded-xs bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  BÁO CÁO THỐNG KÊ
                </span>
                <span className="text-xs text-slate-400">Dữ liệu hoàn thành thực tế</span>
              </div>
              <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white uppercase">
                Tổng Hợp Nhiệm Vụ Đã Hoàn Thành
              </h1>
            </div>
          </div>

          {/* Quick Print / Export Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-2xs"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>In báo cáo tổng hợp</span>
            </button>
          </div>
        </div>

        {/* Period Selector Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-850 rounded-sm">
            {[
              { id: 'DAY', label: 'Hôm nay (Trong ngày)' },
              { id: 'WEEK', label: 'Tuần này (Trong tuần)' },
              { id: 'MONTH', label: 'Tháng này (Trong tháng)' },
              { id: 'QUARTER', label: `Quý ${currentQuarter + 1} (Trong quý)` },
              { id: 'ALL', label: 'Tất cả các mốc' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id as PeriodFilter)}
                className={`px-3 py-1.5 rounded-sm text-xs font-bold uppercase tracking-wider transition-all ${
                  period === tab.id
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Hiển thị: <span className="font-bold text-emerald-600">{filteredCompletedTasks.length}</span> nhiệm vụ hoàn thành
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
            <span>Tổng hoàn thành</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Nhiệm vụ đã duyệt & báo cáo xong
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
            <span>Đúng hạn chót</span>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            {stats.onTimeCount} <span className="text-sm font-semibold text-slate-400">({stats.onTimeRate}%)</span>
          </div>
          <div className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1 font-semibold">
            Tỷ lệ chấp hành tiến độ chuẩn
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
            <span>Minh chứng đã nộp</span>
            <Paperclip className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
            {stats.totalProofs}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Tài liệu & Hình ảnh báo cáo kết quả
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
            <span>Thành viên tích cực</span>
            <Award className="w-4 h-4 text-rose-600" />
          </div>
          <div className="flex items-center gap-2 mt-1">
            {stats.topPerformers[0] ? (
              <>
                <img
                  src={stats.topPerformers[0].avatar}
                  alt={stats.topPerformers[0].name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover ring-2 ring-rose-500"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {stats.topPerformers[0].name}
                  </div>
                  <div className="text-[10px] text-rose-600 font-bold">
                    {stats.topPerformers[0].count} nhiệm vụ xong
                  </div>
                </div>
              </>
            ) : (
              <span className="text-xs text-slate-400">Chưa có dữ liệu</span>
            )}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-3.5 bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên việc, người hoàn thành, ghi chú..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-600"
          />
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Danh mục:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value="ALL">Tất cả danh mục</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* User Filter (Admin only, Member sees fixed personal badge) */}
        {currentUser.role === 'ADMIN' ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Thành viên:</span>
            <select
              value={selectedUserFilter}
              onChange={(e) => setSelectedUserFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-800 dark:text-slate-200 font-semibold"
            >
              <option value="ALL">Toàn bộ nhân sự</option>
              {INITIAL_USERS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.roleTitle})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xs text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Nhiệm vụ của: {currentUser.name}</span>
          </div>
        )}
      </div>

      {/* Task List Table / Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-850">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Danh sách chi tiết nhiệm vụ hoàn tất ({filteredCompletedTasks.length})
          </h2>
          <span className="text-[11px] text-slate-400 font-mono">Báo cáo chuẩn hóa</span>
        </div>

        {filteredCompletedTasks.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
              Không có nhiệm vụ nào hoàn thành trong mốc thời gian này.
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Hãy chọn mốc thời gian khác (Tháng này, Quý này hoặc Tất cả) để xem các kết quả đã nộp.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredCompletedTasks.map((task) => {
              const compDate = task.completedAt || task.completedBy?.completedAt || task.dueDate;
              const formattedDate = new Date(compDate).toLocaleDateString('vi-VN');
              const formattedTime = new Date(compDate).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={task.id}
                  className="p-4 hover:bg-slate-50/80 dark:hover:bg-slate-850/50 transition-colors space-y-3"
                >
                  {/* Task Main Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        onClick={() => onOpenTask(task)}
                        className="p-1 text-emerald-600 hover:text-emerald-700 mt-0.5 shrink-0"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => onOpenTask(task)}
                            className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 text-left transition-colors truncate max-w-xl"
                          >
                            {task.title}
                          </button>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-xs bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            {task.category || 'Công việc'}
                          </span>
                        </div>
                        {task.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenTask(task)}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 flex items-center gap-1 shrink-0 self-start sm:self-center"
                    >
                      <span>Xem chi tiết & Minh chứng</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Task Completion Meta & Proofs */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs">
                    {/* 1. Who Completed */}
                    <div className="flex items-center gap-2.5 bg-emerald-50/50 dark:bg-emerald-950/20 p-2 rounded-sm border border-emerald-100 dark:border-emerald-900/50">
                      <img
                        src={
                          task.completedBy?.avatar ||
                          task.assignees?.[0]?.avatar ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
                        }
                        alt="Assignee"
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-emerald-500"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                          Xác nhận hoàn thành:
                        </div>
                        <div className="font-extrabold text-slate-900 dark:text-white truncate">
                          {task.completedBy?.name || task.assignees?.[0]?.name || 'Thành viên'}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {formattedTime} ngày {formattedDate}
                        </div>
                      </div>
                    </div>

                    {/* 2. Completion Note */}
                    <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded-sm border border-slate-200 dark:border-slate-700/60 min-w-0">
                      <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                        Báo cáo kết quả:
                      </div>
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 truncate mt-0.5">
                        {task.completionNote || task.completedBy?.note || 'Đã hoàn thành theo đúng kế hoạch chỉ đạo.'}
                      </div>
                    </div>

                    {/* 3. Proof Attachments Count & Quick Download */}
                    <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded-sm border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                          Minh chứng đính kèm:
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                          {task.proofAttachments && task.proofAttachments.length > 0
                            ? `${task.proofAttachments.length} tệp tài liệu / hình ảnh`
                            : 'Không có tệp đính kèm'}
                        </div>
                      </div>

                      {task.proofAttachments && task.proofAttachments.length > 0 && (
                        <div className="flex items-center gap-1">
                          {task.proofAttachments.slice(0, 2).map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => downloadAttachment(att)}
                              title={`Tải: ${att.name}`}
                              className="p-1 rounded-xs bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 border border-slate-200 dark:border-slate-600"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
