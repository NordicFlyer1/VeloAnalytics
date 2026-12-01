import {
  CyclingDataPoint,
  SportCategory,
  StrengthSet,
  StrengthSummary,
  SwimLength,
  SwimSummary,
} from '../types';
import {
  FIT_EXERCISE_CATEGORIES,
  classifyFitSport,
  computeStrengthSummary,
  formatExerciseName,
  humanizeEnumLabel,
} from '../services/sportUtils';

export interface FitSportMeta {
  sportCategory?: SportCategory;
  subSport?: string;
  sessionCalories?: number;
  sessionAvgHR?: number;
  sessionMaxHR?: number;
  sessionDuration?: number;
  sessionDistance?: number;
  sessionAvgSpeed?: number;
  sessionAvgCadence?: number;
  sessionTotalAscent?: number;
  strengthSummary?: StrengthSummary;
  swimSummary?: SwimSummary;
}

/**
 * Normalizes a raw timestamp from FIT records.
 * Supports Date objects, numeric timestamps (including Garmin epoch offset: Dec 31, 1989 UTC = 631065600s),
 * ISO strings, and fallback synthesis for corrupt records.
 */
export const parseTimestamp = (ts: any, fallbackIndex: number = 0): Date => {
  if (ts instanceof Date && !isNaN(ts.getTime())) return ts;
  if (typeof ts === 'number') {
    // Garmin FIT epoch start is Dec 31, 1989 00:00:00 UTC (631065600 seconds)
    if (ts < 2000000000) {
      const d = new Date((ts + 631065600) * 1000);
      if (!isNaN(d.getTime())) return d;
    }
    const d = new Date(ts);
    if (!isNaN(d.getTime())) return d;
  }
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!isNaN(d.getTime())) return d;
  }
  // Fallback synthesis if timestamp is missing from corrupt record
  return new Date(Date.now() + fallbackIndex * 1000);
};

export const parseDegrees = (val: any): number | undefined => {
  if (val === null || val === undefined) return undefined;
  if (typeof val === 'string') {
    const n = Number(val.trim());
    if (Number.isFinite(n)) val = n;
    else return undefined;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    let deg = val;
    if (deg > 360 && deg <= 65535) {
      deg = (val * 360) / 65536; // Garmin 16-bit uint angle
    }
    return Math.round(((deg % 360) + 360) % 360 * 10) / 10;
  }
  return undefined;
};

export const extractAnglePair = (raw: any, fallbackEnd?: any): [number | undefined, number | undefined] => {
  if (!raw && !fallbackEnd) return [undefined, undefined];
  if (Array.isArray(raw)) {
    return [parseDegrees(raw[0]), parseDegrees(raw[1] ?? fallbackEnd)];
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().replace(/^["']|["']$/g, '');
    const parts = trimmed.split(',').map(s => s.trim());
    if (parts.length >= 2) {
      return [parseDegrees(parts[0]), parseDegrees(parts[1])];
    }
    return [parseDegrees(parts[0]), parseDegrees(fallbackEnd)];
  }
  return [parseDegrees(raw), parseDegrees(fallbackEnd)];
};

export const parsePco = (val: any): number | undefined => {
  if (val === null || val === undefined) return undefined;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const n = Number(val.trim());
    if (Number.isFinite(n)) return n;
  }
  return undefined;
};

export const parseBalance = (val: any): number | undefined => {
  if (val === null || val === undefined) return undefined;

  // 0. Garmin SDK string format: "58,right" or "46,left" or plain "52"
  if (typeof val === 'string') {
    const trimmed = val.trim().replace(/^["']|["']$/g, '');
    const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*,\s*(right|left)$/i);
    if (match) {
      const num = Number(match[1]);
      const side = match[2].toLowerCase();
      if (Number.isFinite(num) && num >= 0 && num <= 100) {
        return side === 'right' ? Math.round((100 - num) * 10) / 10 : Math.round(num * 10) / 10;
      }
    }
    const plainNum = Number(trimmed);
    if (Number.isFinite(plainNum) && plainNum >= 0 && plainNum <= 100) {
      return Math.round(plainNum * 10) / 10;
    }
  }

  // 1. fit-file-parser masked object: { value: 52, right: true } or { value: 5200, right: true }
  if (typeof val === 'object') {
    if (typeof val.value === 'number' && Number.isFinite(val.value)) {
      const num = val.value > 100 ? val.value / 100 : val.value;
      if (num >= 0 && num <= 100) {
        // If val.right is true, num represents % Right -> % Left is (100 - num)
        const isRight = val.right === true;
        const leftPct = isRight ? (100 - num) : num;
        return Math.round(leftPct * 10) / 10;
      }
    }
    if (typeof val.left === 'number' && Number.isFinite(val.left)) return Math.round(val.left * 10) / 10;
    if (typeof val.right === 'number' && Number.isFinite(val.right)) return Math.round((100 - val.right) * 10) / 10;
  }

  // 2. Raw unmasked or integer FIT byte/uint16
  if (typeof val === 'number' && Number.isFinite(val)) {
    // 16-bit uint left_right_balance_100 (mask 0x8000 for right side, value in lower 14 bits / 100)
    if ((val & 0x8000) || val > 1000) {
      const isRight = (val & 0x8000) !== 0;
      const num = (val & 0x3FFF) / 100;
      if (num >= 0 && num <= 100) {
        return Math.round((isRight ? (100 - num) : num) * 10) / 10;
      }
    }
    // 8-bit uint left_right_balance (mask 0x80 for right side, percentage in lower 7 bits)
    if (val > 100 || (val & 0x80)) {
      const isRight = (val & 0x80) !== 0;
      const pct = val & 0x7F;
      if (pct >= 0 && pct <= 100) {
        return Math.round((isRight ? (100 - pct) : pct) * 10) / 10;
      }
    }
    if (val >= 0 && val <= 100) return Math.round(val * 10) / 10;
  }

  return undefined;
};

/**
 * Lightweight binary FIT scanner specifically for global message 225 (`set`),
 * which `fit-file-parser` currently omits from its built-in FIT message table.
 */
export function extractFitSetsFromBuffer(buffer?: ArrayBuffer): StrengthSet[] {
  if (!buffer || buffer.byteLength < 14) return [];

  try {
    const blob = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const headerSize = blob[0];
    if (headerSize < 12 || headerSize > 64 || headerSize >= blob.length) return [];

    // Verify ".FIT" magic bytes at offset 8..11
    if (blob[8] !== 0x2e || blob[9] !== 0x46 || blob[10] !== 0x49 || blob[11] !== 0x54) {
      return [];
    }

    const dataSize = view.getUint32(4, true);
    const dataEnd = dataSize > 0 ? Math.min(blob.length, headerSize + dataSize) : blob.length;

    interface FieldDef {
      fieldNum: number;
      size: number;
      baseType: number;
    }
    interface LocalDef {
      globalMsgNum: number;
      littleEndian: boolean;
      totalBytes: number;
      fields: FieldDef[];
    }

    const localDefs = new Map<number, LocalDef>();
    const sets: StrengthSet[] = [];
    let idx = headerSize;

    while (idx < dataEnd) {
      const header = blob[idx];
      const isDef = (header & 0x40) !== 0;
      const isCompressed = (header & 0x80) !== 0;

      if (isDef && !isCompressed) {
        if (idx + 6 > dataEnd) break;
        const hasDev = (header & 0x20) !== 0;
        const localType = header & 0x0f;
        const littleEndian = blob[idx + 2] === 0;
        const globalMsgNum = littleEndian
          ? blob[idx + 3] | (blob[idx + 4] << 8)
          : (blob[idx + 3] << 8) | blob[idx + 4];
        const numFields = blob[idx + 5];

        let cursor = idx + 6;
        if (cursor + numFields * 3 > dataEnd) break;

        const fields: FieldDef[] = [];
        let totalBytes = 0;
        for (let i = 0; i < numFields; i++) {
          const fieldNum = blob[cursor];
          const size = blob[cursor + 1];
          const baseType = blob[cursor + 2];
          fields.push({ fieldNum, size, baseType });
          totalBytes += size;
          cursor += 3;
        }

        if (hasDev && cursor < dataEnd) {
          const numDevFields = blob[cursor];
          cursor += 1;
          if (cursor + numDevFields * 3 > dataEnd) break;
          for (let j = 0; j < numDevFields; j++) {
            totalBytes += blob[cursor + 1];
            cursor += 3;
          }
        }

        localDefs.set(localType, { globalMsgNum, littleEndian, totalBytes, fields });
        idx = cursor;
        continue;
      }

      const localType = isCompressed ? (header & 0x60) >> 5 : header & 0x0f;
      const def = localDefs.get(localType);
      if (!def) break;

      const payloadStart = idx + 1;
      if (payloadStart + def.totalBytes > dataEnd) break;

      if (def.globalMsgNum === 225) {
        let offset = payloadStart;
        let durationSec: number | undefined;
        let reps: number | undefined;
        let weightKg: number | undefined;
        let setType: 'active' | 'rest' | 'warmup' = 'active';
        let startTime: Date | undefined;
        let timestamp: Date | undefined;
        let categoryCode: number | undefined;
        let subtypeCode: number | undefined;
        let msgIndex: number | undefined;

        for (const f of def.fields) {
          const le = def.littleEndian;
          if (f.fieldNum === 0 && f.size >= 4) {
            const raw = view.getUint32(offset, le);
            if (raw !== 0xffffffff && raw > 0) durationSec = Math.round((raw / 1000) * 10) / 10;
          } else if (f.fieldNum === 3 && f.size >= 2) {
            const raw = view.getUint16(offset, le);
            if (raw !== 0xffff) reps = raw;
          } else if (f.fieldNum === 4 && f.size >= 2) {
            const raw = view.getUint16(offset, le);
            if (raw !== 0xffff && raw !== 0xfffe) weightKg = Math.round((raw / 16) * 10) / 10;
          } else if (f.fieldNum === 5 && f.size >= 1) {
            const raw = blob[offset];
            if (raw === 0) setType = 'rest';
            else if (raw === 1) setType = 'active';
          } else if (f.fieldNum === 6 && f.size >= 4) {
            const raw = view.getUint32(offset, le);
            if (raw !== 0xffffffff && raw > 0) startTime = parseTimestamp(raw);
          } else if (f.fieldNum === 7 && f.size >= 2) {
            const count = Math.floor(f.size / 2);
            for (let k = 0; k < count; k++) {
              const raw = view.getUint16(offset + k * 2, le);
              if (raw < 0xfffe) {
                categoryCode = raw;
                break;
              }
            }
          } else if (f.fieldNum === 8 && f.size >= 2) {
            const count = Math.floor(f.size / 2);
            for (let k = 0; k < count; k++) {
              const raw = view.getUint16(offset + k * 2, le);
              if (raw < 0xfffe) {
                subtypeCode = raw;
                break;
              }
            }
          } else if (f.fieldNum === 10 && f.size >= 2) {
            const raw = view.getUint16(offset, le);
            if (raw !== 0xffff) msgIndex = raw;
          } else if (f.fieldNum === 254 && f.size >= 4) {
            const raw = view.getUint32(offset, le);
            if (raw !== 0xffffffff && raw > 0) timestamp = parseTimestamp(raw);
          }
          offset += f.size;
        }

        const catKey = categoryCode !== undefined ? (FIT_EXERCISE_CATEGORIES[categoryCode] || `exercise_${categoryCode}`) : 'strength';
        const exerciseName = formatExerciseName(categoryCode, subtypeCode);

        // Preserve active sets & meaningful rest intervals with duration
        if (setType === 'active' || (reps && reps > 0) || (weightKg && weightKg > 0)) {
          sets.push({
            id: `fit-set-${sets.length + 1}`,
            index: msgIndex ?? sets.length + 1,
            exerciseCategory: catKey,
            exerciseName,
            setType,
            reps: reps ?? 0,
            weightKg: weightKg ?? 0,
            durationSec,
            startTime: startTime || timestamp,
          });
        } else if (setType === 'rest' && sets.length > 0 && durationSec) {
          sets[sets.length - 1].restSec = Math.round(durationSec);
        }
      }

      idx = payloadStart + def.totalBytes;
    }

    return sets;
  } catch (err) {
    console.warn('[FitParser] Non-fatal error scanning FIT set messages:', err);
    return [];
  }
}

function buildSwimSummary(fitData: any, session: any): SwimSummary | undefined {
  const rawLengths = Array.isArray(fitData?.lengths) ? fitData.lengths : [];
  if (rawLengths.length === 0) return undefined;

  const poolLengthM =
    typeof session?.pool_length === 'number' && session.pool_length > 0
      ? session.pool_length
      : undefined;

  const lengths: SwimLength[] = rawLengths.map((len: any, idx: number) => {
    const duration =
      typeof len.total_timer_time === 'number' && len.total_timer_time > 0
        ? len.total_timer_time
        : typeof len.total_elapsed_time === 'number'
        ? len.total_elapsed_time
        : 0;
    const isActive =
      len.length_type === 'active' ||
      len.length_type === 1 ||
      (len.length_type === undefined && (len.total_strokes || 0) > 0);
    const distance =
      typeof len.total_distance === 'number' && len.total_distance > 0
        ? len.total_distance
        : isActive && poolLengthM
        ? poolLengthM
        : 0;
    const strokes = typeof len.total_strokes === 'number' && len.total_strokes > 0 ? len.total_strokes : undefined;
    const strokeType = len.swim_stroke ? humanizeEnumLabel(len.swim_stroke) : undefined;
    const cadence =
      typeof len.avg_swimming_cadence === 'number' && len.avg_swimming_cadence > 0
        ? len.avg_swimming_cadence
        : undefined;
    const swolf = isActive && strokes && duration > 0 ? Math.round(duration + strokes) : undefined;

    return {
      id: idx + 1,
      startTime: len.start_time ? parseTimestamp(len.start_time, idx) : undefined,
      duration: Math.round(duration * 10) / 10,
      distance: Math.round(distance * 10) / 10,
      strokes,
      strokeType,
      cadence,
      swolf,
      isActive,
    };
  });

  const active = lengths.filter((l) => l.isActive);
  const totalStrokes = active.reduce((s, l) => s + (l.strokes || 0), 0);
  const swolfs = active.map((l) => l.swolf).filter((w): w is number => typeof w === 'number' && w > 0);
  const cadences = active.map((l) => l.cadence).filter((c): c is number => typeof c === 'number' && c > 0);
  const activeDist = active.reduce((s, l) => s + l.distance, 0);
  const activeDur = active.reduce((s, l) => s + l.duration, 0);

  const strokeCounts = new Map<string, number>();
  for (const l of active) {
    if (l.strokeType) {
      strokeCounts.set(l.strokeType, (strokeCounts.get(l.strokeType) || 0) + 1);
    }
  }
  let primaryStroke: string | undefined;
  let maxStrokeCount = 0;
  for (const [stroke, cnt] of strokeCounts.entries()) {
    if (cnt > maxStrokeCount) {
      maxStrokeCount = cnt;
      primaryStroke = stroke;
    }
  }

  return {
    poolLengthM,
    activeLengths: active.length,
    totalLengths: lengths.length,
    totalStrokes: totalStrokes > 0 ? totalStrokes : undefined,
    avgStrokeRate: cadences.length > 0 ? Math.round(cadences.reduce((a, b) => a + b, 0) / cadences.length) : undefined,
    avgSwolf: swolfs.length > 0 ? Math.round(swolfs.reduce((a, b) => a + b, 0) / swolfs.length) : undefined,
    avgPaceSecPer100m: activeDist > 0 && activeDur > 0 ? Math.round((activeDur / activeDist) * 100 * 10) / 10 : undefined,
    primaryStroke,
    lengths,
  };
}

/**
 * Normalizes raw fitData from fit-file-parser into typed CyclingDataPoint[], Laps, and FitSportMeta.
 * Executed identically inside the Web Worker (off-thread) or synchronous fallback.
 */
export function normalizeFitData(
  fitData: any,
  rawBuffer?: ArrayBuffer
): { points: CyclingDataPoint[]; laps: any[]; sportMeta: FitSportMeta } {
  const session = Array.isArray(fitData?.sessions) && fitData.sessions.length > 0 ? fitData.sessions[0] : undefined;
  const sportMsg = Array.isArray(fitData?.sports) && fitData.sports.length > 0 ? fitData.sports[0] : undefined;

  const extractedSets = extractFitSetsFromBuffer(rawBuffer);
  const strengthSummary = extractedSets.length > 0 ? computeStrengthSummary(extractedSets) : undefined;
  const swimSummary = buildSwimSummary(fitData, session);

  const rawSport = session?.sport ?? sportMsg?.sport;
  const rawSubSport = session?.sub_sport ?? sportMsg?.sub_sport;
  let { sportCategory, subSport } = classifyFitSport(rawSport, rawSubSport);

  if ((!rawSport || sportCategory === 'other') && strengthSummary && strengthSummary.activeSets > 0) {
    sportCategory = 'strength';
    subSport = subSport || 'strength_training';
  } else if ((!rawSport || sportCategory === 'other') && swimSummary && swimSummary.totalLengths > 0) {
    sportCategory = 'swimming';
    subSport = subSport || 'lap_swimming';
  }

  const sportMeta: FitSportMeta = {
    sportCategory,
    subSport,
    sessionCalories: typeof session?.total_calories === 'number' && session.total_calories > 0 ? session.total_calories : undefined,
    sessionAvgHR: typeof session?.avg_heart_rate === 'number' && session.avg_heart_rate > 0 ? session.avg_heart_rate : undefined,
    sessionMaxHR: typeof session?.max_heart_rate === 'number' && session.max_heart_rate > 0 ? session.max_heart_rate : undefined,
    sessionDuration:
      typeof session?.total_elapsed_time === 'number' && session.total_elapsed_time > 0
        ? session.total_elapsed_time
        : typeof session?.total_timer_time === 'number' && session.total_timer_time > 0
        ? session.total_timer_time
        : undefined,
    sessionDistance: typeof session?.total_distance === 'number' && session.total_distance > 0 ? session.total_distance : undefined,
    sessionAvgSpeed: typeof session?.avg_speed === 'number' && session.avg_speed > 0 ? session.avg_speed : undefined,
    sessionAvgCadence: typeof session?.avg_cadence === 'number' && session.avg_cadence > 0 ? session.avg_cadence : undefined,
    sessionTotalAscent: typeof session?.total_ascent === 'number' && session.total_ascent > 0 ? session.total_ascent : undefined,
    strengthSummary,
    swimSummary,
  };

  const validRecords =
    fitData && Array.isArray(fitData.records)
      ? fitData.records.filter((r: any) => r && typeof r === 'object')
      : [];

  // Synthesize minimal chronological points if FIT contains no per-second record stream
  // (common in Garmin strength sets, lap-only pool swims, or summary-only workouts)
  if (validRecords.length === 0) {
    const rawLaps = Array.isArray(fitData?.laps) ? fitData.laps : [];
    const fallbackStart = session?.start_time
      ? parseTimestamp(session.start_time, 0)
      : rawLaps[0]?.start_time
      ? parseTimestamp(rawLaps[0].start_time, 0)
      : extractedSets[0]?.startTime
      ? parseTimestamp(extractedSets[0].startTime, 0)
      : swimSummary?.lengths[0]?.startTime
      ? parseTimestamp(swimSummary.lengths[0].startTime, 0)
      : null;

    const totalDur =
      sportMeta.sessionDuration ||
      rawLaps.reduce((s: number, l: any) => s + (l.total_elapsed_time || 0), 0) ||
      (swimSummary ? swimSummary.lengths.reduce((s, l) => s + l.duration, 0) : 0) ||
      (extractedSets.length > 0 ? extractedSets.length * 90 : 0);

    if (!fallbackStart && totalDur <= 0 && !session && rawLaps.length === 0 && !strengthSummary && !swimSummary) {
      throw new Error('No valid data records found in .fit file.');
    }

    const baseTimeMs = (fallbackStart || new Date()).getTime();
    const synthPoints: CyclingDataPoint[] = [];

    if (swimSummary && swimSummary.lengths.length > 0) {
      let elapsed = 0;
      let cumDist = 0;
      for (const len of swimSummary.lengths) {
        const ts = len.startTime ? parseTimestamp(len.startTime) : new Date(baseTimeMs + elapsed * 1000);
        cumDist += len.distance || 0;
        const spd = len.duration > 0 && len.distance > 0 ? (len.distance / len.duration) * 3.6 : undefined;
        synthPoints.push({
          timestamp: ts,
          heartRate: sportMeta.sessionAvgHR,
          cadence: len.cadence,
          speed: spd,
          distance: cumDist,
        });
        elapsed += len.duration || 30;
      }
      const lastLen = swimSummary.lengths[swimSummary.lengths.length - 1];
      const endMs = Math.max(
        baseTimeMs + totalDur * 1000,
        synthPoints[synthPoints.length - 1].timestamp.getTime() + (lastLen?.duration || 0) * 1000
      );
      synthPoints.push({
        timestamp: new Date(endMs),
        heartRate: sportMeta.sessionAvgHR,
        distance: sportMeta.sessionDistance || cumDist,
      });
    } else if (rawLaps.length > 0) {
      let cumDist = 0;
      rawLaps.forEach((l: any, idx: number) => {
        const ts = l.start_time ? parseTimestamp(l.start_time, idx) : new Date(baseTimeMs + idx * 60000);
        cumDist += l.total_distance || 0;
        synthPoints.push({
          timestamp: ts,
          heartRate: l.avg_heart_rate ?? sportMeta.sessionAvgHR,
          cadence: l.avg_cadence ?? sportMeta.sessionAvgCadence,
          speed: l.avg_speed ?? sportMeta.sessionAvgSpeed,
          power: l.avg_power,
          distance: cumDist,
        });
      });
      synthPoints.push({
        timestamp: new Date(baseTimeMs + Math.max(1, totalDur) * 1000),
        heartRate: sportMeta.sessionAvgHR,
        distance: sportMeta.sessionDistance || cumDist,
      });
    } else {
      synthPoints.push({
        timestamp: new Date(baseTimeMs),
        heartRate: sportMeta.sessionAvgHR,
        cadence: sportMeta.sessionAvgCadence,
        speed: sportMeta.sessionAvgSpeed,
        distance: 0,
      });
      synthPoints.push({
        timestamp: new Date(baseTimeMs + Math.max(60, totalDur) * 1000),
        heartRate: sportMeta.sessionAvgHR,
        cadence: sportMeta.sessionAvgCadence,
        speed: sportMeta.sessionAvgSpeed,
        distance: sportMeta.sessionDistance || 0,
      });
    }

    const laps = rawLaps.map((l: any, lapIdx: number) => ({
      ...l,
      start_time: parseTimestamp(l.start_time, lapIdx),
    }));

    return { points: synthPoints, laps, sportMeta };
  }

  // Check for rider position events if present in fitData.events
  const positionEvents: { timeMs: number; position: 'seated' | 'standing' }[] = [];
  if (Array.isArray(fitData.events)) {
    fitData.events.forEach((ev: any) => {
      if (ev.event === 'rider_position_change' || ev.event_type === 'rider_position_change' || ev.data === 'rider_position_change') {
        const time = parseTimestamp(ev.timestamp, 0).getTime();
        const pos = (ev.data === 1 || ev.position === 1 || ev.data === 'standing') ? 'standing' : 'seated';
        positionEvents.push({ timeMs: time, position: pos });
      }
    });
    positionEvents.sort((a, b) => a.timeMs - b.timeMs);
  }

  // Track state for cadence-gated sample-and-hold during active pedaling
  let lastActiveBalance: number | undefined = undefined;
  let lastActiveLeftPco: number | undefined = undefined;
  let lastActiveRightPco: number | undefined = undefined;
  let lastActiveLeftPPStart: number | undefined = undefined;
  let lastActiveLeftPPEnd: number | undefined = undefined;
  let lastActiveLeftPPPStart: number | undefined = undefined;
  let lastActiveLeftPPPEnd: number | undefined = undefined;
  let lastActiveRightPPStart: number | undefined = undefined;
  let lastActiveRightPPEnd: number | undefined = undefined;
  let lastActiveRightPPPStart: number | undefined = undefined;
  let lastActiveRightPPPEnd: number | undefined = undefined;
  let lastPedalingTimeMs = 0;
  let currentRiderPosition: 'seated' | 'standing' = 'seated';

  const defaultFallbackBaseMs = session?.start_time
    ? parseTimestamp(session.start_time, 0).getTime()
    : Date.now();
  let lastValidRecordTimeMs: number | null = null;

  const pickFinite = (...vals: any[]): number | undefined => {
    for (const v of vals) {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    }
    return undefined;
  };

  const toDegreesCoord = (val: any, isLat: boolean): number | undefined => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
    const limit = isLat ? 90 : 180;
    if (Math.abs(val) <= limit) return val;
    // Fallback if parser left raw FIT semicircles unconverted
    const converted = val * (180 / 2147483648);
    return Math.abs(converted) <= limit ? converted : undefined;
  };

  const points: CyclingDataPoint[] = validRecords.map((r: any, idx: number) => {
    const rawHasTs = r.timestamp !== undefined && r.timestamp !== null;
    const recordTime = rawHasTs
      ? parseTimestamp(r.timestamp, idx)
      : new Date((lastValidRecordTimeMs ?? defaultFallbackBaseMs) + (lastValidRecordTimeMs !== null ? 1000 : idx * 1000));
    const recordTimeMs = recordTime.getTime();
    if (Number.isFinite(recordTimeMs)) {
      lastValidRecordTimeMs = recordTimeMs;
    }

    const rawPower = pickFinite(r.power, r.Power);
    const rawCadence = pickFinite(r.cadence, r.cadence256, r.running_cadence);
    const fracCadence = typeof r.fractional_cadence === 'number' && Number.isFinite(r.fractional_cadence) && r.fractional_cadence >= 0 && r.fractional_cadence < 1
      ? r.fractional_cadence
      : 0;
    const resolvedCadence = rawCadence !== undefined
      ? (r.cadence !== undefined ? Math.round((rawCadence + fracCadence) * 10) / 10 : rawCadence)
      : undefined;

    // Check active pedaling state
    const isCadencePositive = typeof resolvedCadence === 'number' && resolvedCadence > 0;
    const isPowerPositive = typeof rawPower === 'number' && rawPower > 0;
    const isActivelyPedaling = isCadencePositive || isPowerPositive;

    // Power Phase parsing
    const rawLeftPP = r.left_power_phase ?? r.leftPowerPhase ?? r.left_power_phase_degrees;
    const rawLeftPPP = r.left_power_phase_peak ?? r.leftPowerPhasePeak ?? r.left_power_phase_peak_degrees;
    const leftPPEndFallback = r.left_power_phase_end ?? r.leftPowerPhaseEnd ?? r.left_power_phase_end_degrees;
    
    let lpps: number | undefined;
    let lppe: number | undefined;
    let lppps: number | undefined;
    let lpppe: number | undefined;

    if (Array.isArray(rawLeftPP) && rawLeftPP.length >= 4) {
      lpps = parseDegrees(rawLeftPP[0]);
      lppe = parseDegrees(rawLeftPP[1]);
      lppps = parseDegrees(rawLeftPP[2]);
      lpppe = parseDegrees(rawLeftPP[3]);
    } else {
      [lpps, lppe] = extractAnglePair(rawLeftPP, leftPPEndFallback);
      [lppps, lpppe] = extractAnglePair(rawLeftPPP, r.left_power_phase_peak_end ?? r.leftPowerPhasePeakEnd);
    }

    const rawRightPP = r.right_power_phase ?? r.rightPowerPhase ?? r.right_power_phase_degrees;
    const rawRightPPP = r.right_power_phase_peak ?? r.rightPowerPhasePeak ?? r.right_power_phase_peak_degrees;
    const rightPPEndFallback = r.right_power_phase_end ?? r.rightPowerPhaseEnd ?? r.right_power_phase_end_degrees;

    let rpps: number | undefined;
    let rppe: number | undefined;
    let rppps: number | undefined;
    let rpppe: number | undefined;

    if (Array.isArray(rawRightPP) && rawRightPP.length >= 4) {
      rpps = parseDegrees(rawRightPP[0]);
      rppe = parseDegrees(rawRightPP[1]);
      rppps = parseDegrees(rawRightPP[2]);
      rpppe = parseDegrees(rawRightPP[3]);
    } else {
      [rpps, rppe] = extractAnglePair(rawRightPP, rightPPEndFallback);
      [rppps, rpppe] = extractAnglePair(rawRightPPP, r.right_power_phase_peak_end ?? r.rightPowerPhasePeakEnd);
    }

    // Rider position: sample-and-hold state machine
    const rawPos = r.position ?? r.rider_position ?? r.position_at_value;
    if (rawPos === 'standing' || rawPos === 1 || rawPos === 'stand') {
      currentRiderPosition = 'standing';
    } else if (rawPos === 'seated' || rawPos === 0 || rawPos === 'seat') {
      currentRiderPosition = 'seated';
    } else if (positionEvents.length > 0) {
      for (let i = positionEvents.length - 1; i >= 0; i--) {
        if (positionEvents[i].timeMs <= recordTimeMs) {
          currentRiderPosition = positionEvents[i].position;
          break;
        }
      }
    }

    // Raw stroke dynamic readings
    let bal = parseBalance(r.left_right_balance ?? r.leftRightBalance ?? r.balance ?? r.left_right_balance_100 ?? r.left_power_percentage ?? r.left_balance);
    if (bal === undefined && typeof r.right_balance === 'number' && Number.isFinite(r.right_balance)) {
      bal = Math.round((100 - r.right_balance) * 10) / 10;
    }
    let lp = parsePco(r.left_pco ?? r.left_platform_center_offset);
    let rp = parsePco(r.right_pco ?? r.right_platform_center_offset);

    // Cadence-gated sample-and-hold:
    // During active pedaling (cadence > 0), bridge sub-second packet drop gaps (<= 2.5s)
    // During coasting / stop (cadence == 0), reset hold and output true blank/gap
    if (isActivelyPedaling) {
      if (bal !== undefined) {
        lastActiveBalance = bal;
        lastPedalingTimeMs = recordTimeMs;
      } else if (lastActiveBalance !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) {
        bal = lastActiveBalance;
      }

      if (lp !== undefined) {
        lastActiveLeftPco = lp;
      } else if (lastActiveLeftPco !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) {
        lp = lastActiveLeftPco;
      }

      if (rp !== undefined) {
        lastActiveRightPco = rp;
      } else if (lastActiveRightPco !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) {
        rp = lastActiveRightPco;
      }

      if (lpps !== undefined) lastActiveLeftPPStart = lpps;
      else if (lastActiveLeftPPStart !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) lpps = lastActiveLeftPPStart;

      if (lppe !== undefined) lastActiveLeftPPEnd = lppe;
      else if (lastActiveLeftPPEnd !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) lppe = lastActiveLeftPPEnd;

      if (lppps !== undefined) lastActiveLeftPPPStart = lppps;
      else if (lastActiveLeftPPPStart !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) lppps = lastActiveLeftPPPStart;

      if (lpppe !== undefined) lastActiveLeftPPPEnd = lpppe;
      else if (lastActiveLeftPPPEnd !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) lpppe = lastActiveLeftPPPEnd;

      if (rpps !== undefined) lastActiveRightPPStart = rpps;
      else if (lastActiveRightPPStart !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) rpps = lastActiveRightPPStart;

      if (rppe !== undefined) lastActiveRightPPEnd = rppe;
      else if (lastActiveRightPPEnd !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) rppe = lastActiveRightPPEnd;

      if (rppps !== undefined) lastActiveRightPPPStart = rppps;
      else if (lastActiveRightPPPStart !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) rppps = lastActiveRightPPPStart;

      if (rpppe !== undefined) lastActiveRightPPPEnd = rpppe;
      else if (lastActiveRightPPPEnd !== undefined && (recordTimeMs - lastPedalingTimeMs <= 2500)) rpppe = lastActiveRightPPPEnd;
    } else {
      // Coasting / stopped: clear active stroke buffer so coasting segments have no false dots
      lastActiveBalance = undefined;
      lastActiveLeftPco = undefined;
      lastActiveRightPco = undefined;
      lastActiveLeftPPStart = undefined;
      lastActiveLeftPPEnd = undefined;
      lastActiveLeftPPPStart = undefined;
      lastActiveLeftPPPEnd = undefined;
      lastActiveRightPPStart = undefined;
      lastActiveRightPPEnd = undefined;
      lastActiveRightPPPStart = undefined;
      lastActiveRightPPPEnd = undefined;
    }

    const rawAltitude = pickFinite(r.enhanced_altitude, r.altitude);
    const validAltitude = rawAltitude !== undefined && rawAltitude > -450 && rawAltitude < 12000 ? rawAltitude : undefined;

    const rawSpeed = pickFinite(r.enhanced_speed, r.speed);
    const validSpeed = rawSpeed !== undefined && rawSpeed >= 0 && rawSpeed < 200 ? rawSpeed : undefined;

    const rawDistance = pickFinite(r.distance, r.total_distance);
    const validDistance = rawDistance !== undefined && rawDistance >= 0 ? rawDistance : undefined;

    const rawGrade = pickFinite(r.grade);
    const validSlope = rawGrade !== undefined && rawGrade >= -50 && rawGrade <= 50
      ? Math.max(-40, Math.min(40, rawGrade))
      : undefined;

    return {
      timestamp: recordTime,
      power: rawPower,
      heartRate: pickFinite(r.heart_rate, r.heartRate),
      cadence: resolvedCadence,
      speed: validSpeed,
      distance: validDistance,
      altitude: validAltitude,
      latitude: toDegreesCoord(r.position_lat ?? r.latitude, true),
      longitude: toDegreesCoord(r.position_long ?? r.longitude, false),
      slope: validSlope,
      temperature: pickFinite(r.temperature, r.temp),
      leftRightBalance: bal,
      // Cycling Dynamics
      leftPco: lp,
      rightPco: rp,
      leftPowerPhaseStart: lpps,
      leftPowerPhaseEnd: lppe,
      leftPowerPhasePeakStart: lppps,
      leftPowerPhasePeakEnd: lpppe,
      rightPowerPhaseStart: rpps,
      rightPowerPhaseEnd: rppe,
      rightPowerPhasePeakStart: rppps,
      rightPowerPhasePeakEnd: rpppe,
      leftTorqueEffectiveness: pickFinite(r.left_torque_effectiveness),
      rightTorqueEffectiveness: pickFinite(r.right_torque_effectiveness),
      leftPedalSmoothness: pickFinite(r.left_pedal_smoothness),
      rightPedalSmoothness: pickFinite(r.right_pedal_smoothness),
      respirationRate: pickFinite(r.enhanced_respiration_rate, r.respiration_rate),
      stamina: pickFinite(r.stamina),
      riderPosition: (positionEvents.length > 0 || rawPos !== undefined) ? currentRiderPosition : undefined,
    };
  });

  // Ensure records are ordered chronologically
  points.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  const laps = (fitData.laps || []).map((l: any, lapIdx: number) => ({
    ...l,
    start_time: parseTimestamp(l.start_time, lapIdx)
  }));

  return { points, laps, sportMeta };
}
