import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import api from '@/services/api';
import { secureStorage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { reportService } from '../services/reportService';

const EXCEL_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const EXCEL_UTI = 'org.openxmlformats.spreadsheetml.sheet';

export interface ShareReportExcelOptions {
  reportType: string;
  title: string;
  params?: Record<string, string>;
  hasData: boolean;
}

export async function shareReportExcel(
  options: ShareReportExcelOptions
): Promise<void> {
  const { reportType, title, params = {}, hasData } = options;

  if (!hasData) {
    Alert.alert('Notice', 'No data to export for this report.');
    return;
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const safeType = reportType.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeType}_report_${dateStr}.xlsx`;

  if (Platform.OS === 'web') {
    const endpoint =
      reportType === 'logins'
        ? '/api/reports/logins/export'
        : '/api/reports/export';
    const response = await api.get(endpoint, {
      params: {
        ...params,
        type: reportType,
        format: 'excel',
      },
      responseType: 'blob',
    });

    const blob = new Blob([response.data], { type: EXCEL_MIME_TYPE });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof File !== 'undefined'
    ) {
      const file = new File([blob], filename, { type: EXCEL_MIME_TYPE });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          files: [file],
        });
        return;
      }
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    }
    return;
  }

  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Local storage directory is unavailable.');
  }

  const fileUri = `${baseDir}${filename}`;
  const url = reportService.getExportUrl(reportType, 'excel', params);
  const token = await secureStorage.getItemAsync(STORAGE_KEYS.AUTH_TOKEN);

  const downloadRes = await FileSystem.downloadAsync(url, fileUri, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (downloadRes.status < 200 || downloadRes.status >= 300) {
    throw new Error(`Export failed with server status ${downloadRes.status}.`);
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloadRes.uri, {
      mimeType: EXCEL_MIME_TYPE,
      UTI: EXCEL_UTI,
      dialogTitle: `Share ${title}`,
    });
  } else {
    Alert.alert(
      'Excel Ready',
      `Excel report saved successfully at:\n${downloadRes.uri}`
    );
  }
}
