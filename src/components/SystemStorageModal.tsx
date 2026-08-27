import React, { useState } from 'react';
import {
  HardDrive,
  Database,
  Download,
  Upload,
  RefreshCw,
  FolderTree,
  CheckCircle2,
  AlertCircle,
  X,
  Server,
  ShieldCheck,
  FileCode,
  Layers,
  Save,
} from 'lucide-react';
import { SystemStorageConfig, AccountUser } from '../types';
import { storageService } from '../services/storage';

interface SystemStorageModalProps {
  isOpen: boolean;
  onClose: () => void;
  storageConfig: SystemStorageConfig;
  onUpdateStorageConfig: (config: SystemStorageConfig) => void;
  onSyncNow: () => void;
  onRestoreData: (jsonContent: string) => { success: boolean; message: string };
  currentUser: AccountUser;
}

export const SystemStorageModal: React.FC<SystemStorageModalProps> = ({
  isOpen,
  onClose,
  storageConfig,
  onUpdateStorageConfig,
  onSyncNow,
  onRestoreData,
  currentUser,
}) => {
  const [pathInput, setPathInput] = useState(storageConfig.storagePath);
  const [endpointInput, setEndpointInput] = useState(storageConfig.customEndpointUri || '');
  const [driver, setDriver] = useState(storageConfig.storageDriver);
  const [autoSync, setAutoSync] = useState(storageConfig.autoSync);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(true);

  if (!isOpen) return null;

  const stats = storageService.getStorageStats();

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: SystemStorageConfig = {
      storagePath: pathInput.trim() || '/var/data/gov_taskflow_storage/db_v1',
      storageDriver: driver,
      autoSync,
      customEndpointUri: endpointInput.trim(),
      lastSyncedAt: new Date().toISOString(),
    };
    onUpdateStorageConfig(updated);
    setIsSuccess(true);
    setSyncStatusMsg('Đã cập nhật cấu hình đường dẫn lưu trữ hệ thống thành công!');
    setTimeout(() => setSyncStatusMsg(null), 3000);
  };

  const handleManualSync = () => {
    onSyncNow();
    setIsSuccess(true);
    setSyncStatusMsg('Dữ liệu toàn hệ thống đã được đồng bộ & lưu vào đường dẫn an toàn.');
    setTimeout(() => setSyncStatusMsg(null), 3000);
  };

  const handleExportBackup = () => {
    const jsonStr = storageService.exportFullBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gov_taskflow_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIsSuccess(true);
    setSyncStatusMsg('Đã xuất tệp sao lưu CSDL an toàn thành công!');
    setTimeout(() => setSyncStatusMsg(null), 3000);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      if (content) {
        try {
          const result = await onRestoreData(content);
          setIsSuccess(result.success);
          setSyncStatusMsg(result.message);
        } catch (err: any) {
          setIsSuccess(false);
          setSyncStatusMsg(`Lỗi khôi phục: ${err?.message || 'Không thể đọc tệp'}`);
        }
        setTimeout(() => setSyncStatusMsg(null), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-sm shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in fade-in zoom-in duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-indigo-600 flex items-center justify-center text-white shadow-md shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight text-white">
                  Quản Lý Đường Dẫn Lưu Trữ Của Hệ Thống
                </h2>
                <span className="px-2 py-0.5 rounded-xs bg-indigo-500/30 text-indigo-300 border border-indigo-400/40 text-[10px] font-bold font-mono">
                  STORAGE ENGINE
                </span>
              </div>
              <p className="text-xs text-indigo-200">
                Đảm bảo mọi thay đổi trên hệ thống được lưu giữ bền vững cho các lần đăng nhập sau
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-sm transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alert */}
        {syncStatusMsg && (
          <div
            className={`p-3.5 mx-5 mt-4 rounded-sm border text-xs font-bold flex items-center gap-2 animate-in fade-in ${
              isSuccess
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{syncStatusMsg}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 space-y-5 max-h-[72vh] overflow-y-auto">
          {/* Storage Statistics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500">Dung lượng bộ nhớ</div>
              <div className="text-lg font-black text-indigo-600 dark:text-indigo-400 font-mono mt-0.5">
                {stats.sizeKB} KB
              </div>
              <div className="text-[10px] text-emerald-600 font-bold">● Tối ưu hóa</div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500">Tài khoản cán bộ</div>
              <div className="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">
                {stats.userCount}
              </div>
              <div className="text-[10px] text-slate-400">Quản trị & Thành viên</div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500">Nhiệm vụ công vụ</div>
              <div className="text-lg font-black text-slate-900 dark:text-white font-mono mt-0.5">
                {stats.taskCount}
              </div>
              <div className="text-[10px] text-slate-400">Bảo toàn lưu vết</div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-sm border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500">Chỉ đạo & Lời nhắc</div>
              <div className="text-lg font-black text-rose-600 dark:text-rose-400 font-mono mt-0.5">
                {stats.reminderCount}
              </div>
              <div className="text-[10px] text-slate-400">Đã phát từ Admin</div>
            </div>
          </div>

          {/* Configuration Form */}
          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 rounded-sm space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                <FolderTree className="w-4 h-4 text-indigo-600" />
                <span>Cấu hình đường dẫn lưu trữ & Trình điều khiển (Storage Path)</span>
              </div>

              {/* Path Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Đường dẫn lưu trữ của hệ thống (System Storage Path)
                </label>
                <div className="relative">
                  <Server className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={pathInput}
                    onChange={(e) => setPathInput(e.target.value)}
                    placeholder="/var/data/gov_taskflow_storage/db_v1 hoặc local://gov_system_v7"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Đường dẫn logic gắn liền với phân vùng lưu trữ dữ liệu an toàn của cơ quan.
                </p>
              </div>

              {/* Driver & Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Cơ chế phân vùng lưu trữ
                  </label>
                  <select
                    value={driver}
                    onChange={(e) => setDriver(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs text-slate-800 dark:text-slate-200 font-medium"
                  >
                    <option value="CENTRAL_SERVER_DATABASE">Cơ sở Dữ liệu Tập trung Máy chủ (Đồng bộ mọi thiết bị & trình duyệt)</option>
                    <option value="REMOTE_REST_ENDPOINT">Đồng bộ máy chủ nội bộ (Enterprise REST API)</option>
                    <option value="LOCAL_PERSISTENT">Lưu trữ bền vững trình duyệt (Bảo vệ qua phiên)</option>
                    <option value="INDEXED_DB">Hệ thống tệp nhị phân IndexedDB</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tự động lưu & Đồng bộ (Auto-Sync)
                  </label>
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="checkbox"
                      id="autoSyncCheck"
                      checked={autoSync}
                      onChange={(e) => setAutoSync(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded-xs"
                    />
                    <label htmlFor="autoSyncCheck" className="text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                      Kích hoạt lưu tự động theo thời gian thực
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="text-[11px] text-slate-500 font-mono">
                  Đồng bộ lần cuối: {new Date(storageConfig.lastSyncedAt || Date.now()).toLocaleString('vi-VN')}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-2xs flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> Lưu cấu hình đường dẫn
                </button>
              </div>
            </div>
          </form>

          {/* Backup, Export & Restore Management */}
          <div className="p-4 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
              <FileCode className="w-4 h-4 text-emerald-600" />
              <span>Bộ công cụ Sao lưu & Khôi phục dữ liệu toàn hệ thống</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Xuất tệp sao lưu dữ liệu (.json) chứa toàn bộ tài khoản, nhiệm vụ, chỉ đạo nhắc nhở và nhật ký để lưu trữ ngoại tuyến hoặc di chuyển sang máy chủ khác.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-3.5 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded-sm flex items-center gap-2 shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" /> Xuất tệp sao lưu (.json)
              </button>

              <label className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wider rounded-sm cursor-pointer flex items-center gap-2 shadow-2xs">
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                <span>Khôi phục dữ liệu từ tệp (.json)</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleManualSync}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider rounded-sm flex items-center gap-2 ml-auto shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Đồng bộ & Lưu ngay
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Đảm bảo an toàn dữ liệu cơ quan 100%</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-bold uppercase rounded-sm hover:bg-slate-800"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
