import { useState } from 'react';
import { format } from 'date-fns';
import { ActivitySummary, CyclingDataPoint } from '../types';
import {
  getActivityData,
  saveActivityData,
  ensureActivityFilename,
  reconstructStoredFile,
} from '../services/storage';
import { downloadActivityFit } from '../services/garmin/garminActivities';
import { getGarminApiKey } from '../services/garmin/garminAuth';
import { exportToCSV } from '../lib/csvExport';
import { saveAs } from '../lib/fileSystem';

export interface ExportStatus {
  active: boolean;
  type: string;
  progress: number;
  error?: string | null;
}

function parseGarminActivityId(
  stored: any,
  currentActivityId: string | null,
  originalFileName?: string
): number | null {
  if (typeof stored?.garminActivityId === 'number' && Number.isFinite(stored.garminActivityId)) {
    return stored.garminActivityId;
  }

  const fromStoredName = stored?.originalFileName?.match(/_(\d{8,15})\.fit$/i)?.[1];
  if (fromStoredName) return Number(fromStoredName);

  const fromArgName = originalFileName?.match(/_(\d{8,15})\.fit$/i)?.[1];
  if (fromArgName) return Number(fromArgName);

  if (currentActivityId) {
    try {
      const raw = localStorage.getItem('veloanalytics_history');
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const match = list.find((h: any) => h?.id === currentActivityId);
          if (typeof match?.garminActivityId === 'number' && Number.isFinite(match.garminActivityId)) {
            return match.garminActivityId;
          }
          const fromHistName = match?.originalFileName?.match(/_(\d{8,15})\.fit$/i)?.[1];
          if (fromHistName) return Number(fromHistName);
        }
      }
    } catch {
      // Ignore localStorage parse failures
    }
  }

  return null;
}

export const useExportActions = (
  summary: ActivitySummary | null,
  data: CyclingDataPoint[],
  currentActivityId: string | null,
  originalFile: File | null,
  setOriginalFile: (file: File | null) => void
) => {
  const [exportStatus, setExportStatus] = useState<ExportStatus>({
    active: false,
    type: '',
    progress: 0,
    error: null
  });

  const exportOriginal = async () => {
    if (summary?.source === 'manual') {
      setExportStatus({
        active: true,
        type: 'Original',
        progress: 100,
        error: 'Manual quick-log activities do not have a source .FIT file.'
      });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 3500);
      return;
    }

    setExportStatus({ active: true, type: 'Original', progress: 10, error: null });

    try {
      let fileToExport: File | null = null;
      let exportBuffer: ArrayBuffer | null = null;

      // 1. Try current in-memory File first and verify its bytes are still readable
      if (originalFile && originalFile.size > 0) {
        try {
          const buf =
            typeof originalFile.arrayBuffer === 'function'
              ? await originalFile.arrayBuffer()
              : await new Response(originalFile).arrayBuffer();
          if (buf && buf.byteLength > 0) {
            fileToExport = originalFile;
            exportBuffer = buf;
          }
        } catch (readErr) {
          console.warn('[Export] In-memory file handle unreadable, falling back to IndexedDB:', readErr);
        }
      }

      // 2. Fallback to IndexedDB (prefers originalFileBytes ArrayBuffer, falls back to Blob)
      let stored: any = null;
      if (!exportBuffer && currentActivityId) {
        try {
          stored = await getActivityData(currentActivityId);
          const reconstructed = await reconstructStoredFile(stored, summary?.name);
          if (reconstructed && reconstructed.size > 0) {
            exportBuffer = await reconstructed.arrayBuffer();
            fileToExport = reconstructed;
            setOriginalFile(reconstructed);
          }
        } catch (dbErr) {
          console.error('Failed to fetch original file from IndexedDB for export:', dbErr);
        }
      }

      // 3. Fallback: Backfill from Garmin Connect if synced activity lacks stored raw bytes
      if (!exportBuffer) {
        const garminId = parseGarminActivityId(stored, currentActivityId, originalFile?.name);
        if (garminId && getGarminApiKey()) {
          setExportStatus({ active: true, type: 'Original', progress: 30, error: null });
          const { buffer } = await downloadActivityFit(garminId);
          const rawName =
            stored?.originalFileName ||
            (summary?.name ? `${summary.name}_${garminId}.fit` : `Garmin_Activity_${garminId}.fit`);
          const safeFileName = ensureActivityFilename(rawName, '.fit');
          const backfilledFile = new File([buffer], safeFileName, {
            type: 'application/octet-stream'
          });
          fileToExport = backfilledFile;
          exportBuffer = buffer;
          setOriginalFile(backfilledFile);

          if (currentActivityId) {
            await saveActivityData(currentActivityId, {
              ...(stored || {}),
              fullSummary: stored?.fullSummary || summary,
              fullData: stored?.fullData || data,
              originalFileBytes: buffer,
              originalFile: new Blob([buffer], { type: 'application/octet-stream' }),
              originalFileName: safeFileName,
              originalFileType: 'application/octet-stream',
              garminActivityId: garminId,
            });
          }
        }
      }

      if (!fileToExport || !exportBuffer || exportBuffer.byteLength === 0) {
        setExportStatus({
          active: true,
          type: 'Original',
          progress: 100,
          error: 'Original file not available for this activity.'
        });
        setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 3500);
        return;
      }

      setExportStatus({ active: true, type: 'Original', progress: 65, error: null });

      const safeName = ensureActivityFilename(
        fileToExport.name || stored?.originalFileName || summary?.name,
        '.fit'
      );
      const isCsv = safeName.toLowerCase().endsWith('.csv');
      const ext = isCsv ? '.csv' : '.fit';
      const mime = isCsv ? 'text/csv' : 'application/octet-stream';
      const cleanBlob = new Blob([exportBuffer], { type: mime });

      await saveAs(cleanBlob, safeName, {
        description: isCsv ? 'Activity CSV File' : 'FIT Activity File',
        accept: { [mime]: [ext] }
      });

      setExportStatus({ active: true, type: 'Original', progress: 100, error: null });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 1000);
    } catch (err: any) {
      console.error('Export failed:', err);
      setExportStatus({
        active: true,
        type: 'Original',
        progress: 100,
        error: err?.message || 'Failed to export original file.'
      });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 3500);
    }
  };

  const exportGPX = async () => {
    if (data.length === 0) return;
    setExportStatus({ active: true, type: 'GPX', progress: 0, error: null });

    try {
      let gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="VeloAnalytics Pro" 
  xmlns="http://www.topografix.com/GPX/1/1" 
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" 
  xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"
  xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd http://www.garmin.com/xmlschemas/TrackPointExtension/v1 http://www.garmin.com/xmlschemas/TrackPointExtensionv1.xsd">
  <metadata>
    <name>${summary?.name || 'Activity'}</name>
    <time>${data[0].timestamp && !isNaN(data[0].timestamp.getTime()) ? data[0].timestamp.toISOString() : new Date().toISOString()}</time>
  </metadata>
  <trk>
    <name>${summary?.name || 'Activity'}</name>
    <trkseg>`;

      const chunkSize = 500;
      for (let i = 0; i < data.length; i += chunkSize) {
        const chunk = data.slice(i, i + chunkSize);
        chunk.forEach(p => {
          if (p.latitude && p.longitude && p.timestamp && !isNaN(p.timestamp.getTime())) {
            gpx += `
      <trkpt lat="${p.latitude}" lon="${p.longitude}">
        ${p.altitude !== undefined ? `<ele>${p.altitude}</ele>` : ''}
        <time>${p.timestamp.toISOString()}</time>
        <extensions>
          ${p.power !== undefined ? `<power>${Math.round(p.power)}</power>` : ''}
          <gpxtpx:TrackPointExtension>
            ${p.heartRate !== undefined ? `<gpxtpx:hr>${Math.round(p.heartRate)}</gpxtpx:hr>` : ''}
            ${p.cadence !== undefined ? `<gpxtpx:cad>${Math.round(p.cadence)}</gpxtpx:cad>` : ''}
            ${p.temperature !== undefined ? `<gpxtpx:atemp>${Math.round(p.temperature)}</gpxtpx:atemp>` : ''}
          </gpxtpx:TrackPointExtension>
        </extensions>
      </trkpt>`;
          }
        });

        setExportStatus(prev => ({ ...prev, progress: Math.round((i / data.length) * 90) }));
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      gpx += `
    </trkseg>
  </trk>
</gpx>`;

      setExportStatus(prev => ({ ...prev, progress: 95 }));

      const filename = `${summary?.name || 'activity'}.gpx`;

      await saveAs(gpx, filename, {
        description: 'GPX File',
        accept: { 'application/gpx+xml': ['.gpx'] }
      });

      setExportStatus({ active: true, type: 'GPX', progress: 100, error: null });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 1000);
    } catch (err: any) {
      console.error('GPX export failed:', err);
      setExportStatus({
        active: true,
        type: 'GPX',
        progress: 100,
        error: err?.message || 'Failed to export GPX file.'
      });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 3500);
    }
  };

  const exportFullCSV = async () => {
    if (data.length === 0) return;
    setExportStatus({ active: true, type: 'CSV', progress: 0, error: null });

    try {
      const exportData = data.map(p => ({
        Timestamp: p.timestamp ? format(p.timestamp, 'yyyy-MM-dd HH:mm:ss') : '',
        Power: p.power !== undefined ? Math.round(p.power) : '',
        HeartRate: p.heartRate !== undefined ? Math.round(p.heartRate) : '',
        Cadence: p.cadence !== undefined ? Math.round(p.cadence) : '',
        Speed_KMH: p.speed !== undefined ? p.speed.toFixed(1) : '',
        Distance_M: p.distance !== undefined ? p.distance.toFixed(1) : '',
        Altitude_M: p.altitude !== undefined ? p.altitude.toFixed(1) : '',
        Latitude: p.latitude || '',
        Longitude: p.longitude || '',
        Slope: p.slope !== undefined ? p.slope.toFixed(1) : '',
        Temp: p.temperature !== undefined ? Math.round(p.temperature) : '',
        WPrimeBalance: p.wPrimeBalance !== undefined ? Math.round(p.wPrimeBalance) : ''
      }));

      const fileName = `Velo_FullData_${summary?.name || 'Activity'}_${new Date().getTime()}.csv`;

      setExportStatus(prev => ({ ...prev, progress: 50 }));
      await exportToCSV(exportData, fileName);
      setExportStatus({ active: true, type: 'CSV', progress: 100, error: null });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 1000);
    } catch (err: any) {
      console.error('Export failed:', err);
      setExportStatus({
        active: true,
        type: 'CSV',
        progress: 100,
        error: err?.message || 'Failed to export CSV file.'
      });
      setTimeout(() => setExportStatus({ active: false, type: '', progress: 0, error: null }), 3500);
    }
  };

  return {
    exportStatus,
    exportOriginal,
    exportGPX,
    exportFullCSV
  };
};
