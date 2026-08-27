import { TaskAttachment } from '../types';

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB
export const MAX_FILE_SIZE_MB = 50;

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function validateFileSize(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Tệp "${file.name}" vượt quá giới hạn 50MB (${formatBytes(file.size)}). Vui lòng chọn tệp nhỏ hơn 50MB.`,
    };
  }
  return { valid: true };
}

export async function processUploadedFile(
  file: File,
  uploaderName: string,
  category: 'DISPATCH_DOC' | 'RESULT_PROOF' = 'DISPATCH_DOC'
): Promise<{ attachment?: TaskAttachment; error?: string }> {
  const validation = validateFileSize(file);
  if (!validation.valid) {
    return { error: validation.error };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const attachment: TaskAttachment = {
        id: 'att-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        dataUrl: dataUrl,
        uploadedBy: uploaderName,
        uploadedAt: new Date().toISOString(),
        category: category,
      };
      resolve({ attachment });
    };

    reader.onerror = () => {
      resolve({ error: `Lỗi đọc tệp "${file.name}". Vui lòng thử lại.` });
    };

    // Read as DataURL for preview & download
    reader.readAsDataURL(file);
  });
}

export function downloadAttachment(attachment: TaskAttachment) {
  if (!attachment.dataUrl) {
    // If no dataUrl, simulate a text file download with file info
    const blob = new Blob(
      [
        `VĂN BẢN / TÀI LIỆU HỆ THỐNG QUẢN LÝ NHIỆM VỤ\n` +
        `-----------------------------------------\n` +
        `Tên tệp: ${attachment.name}\n` +
        `Dung lượng: ${formatBytes(attachment.size)}\n` +
        `Người đính kèm: ${attachment.uploadedBy}\n` +
        `Thời gian: ${new Date(attachment.uploadedAt).toLocaleString('vi-VN')}\n` +
        `Loại tài liệu: ${attachment.category === 'RESULT_PROOF' ? 'Minh chứng kết quả hoàn thành' : 'Văn bản / Tài liệu giao việc'}\n`
      ],
      { type: attachment.type || 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = attachment.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  const a = document.createElement('a');
  a.href = attachment.dataUrl;
  a.download = attachment.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
