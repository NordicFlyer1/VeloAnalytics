import { CyclingDataPoint } from '../types';

/**
 * Normalizes circular degree angle into [0, 360)
 */
export function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Computes the circular mean of an array of angles (in degrees 0-360)
 * Uses vector sum (mean of sines and cosines) to handle wrap-around across 0°/360° (TDC).
 */
export function circularMean(angles: number[]): number {
  if (angles.length === 0) return 0;
  let sinSum = 0;
  let cosSum = 0;
  for (const a of angles) {
    const rad = (a * Math.PI) / 180.0;
    sinSum += Math.sin(rad);
    cosSum += Math.cos(rad);
  }
  if (sinSum === 0 && cosSum === 0) return 0;
  const meanRad = Math.atan2(sinSum, cosSum);
  const meanDeg = (meanRad * 180.0) / Math.PI;
  return Math.round(normalizeAngle(meanDeg) * 10) / 10;
}

const GARMIN_EPOCH_OFFSET_SEC = 631065600;
const SEMICIRCLE_TO_DEG = 180 / 2147483648;

interface ParsedCsvHeader {
  raw: string;
  base: string;
  unit?: string;
}

/**
 * Detects delimiter from the header row outside quotes (supports ',', ';', '\t').
 */
function detectCsvDelimiter(headerLine: string): string {
  let commas = 0;
  let semis = 0;
  let tabs = 0;
  let inQuotes = false;

  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semis++;
      else if (ch === '\t') tabs++;
    }
  }

  if (tabs > commas && tabs > semis) return '\t';
  if (semis > commas && semis > tabs) return ';';
  return ',';
}

/**
 * Splits a CSV line respecting quotes (e.g. "58,right" or "10,204")
 */
function splitCsvLine(line: string, delimiter: string = ','): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim().replace(/^["']|["']$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim().replace(/^["']|["']$/g, ''));
  return result;
}

/**
 * Normalizes a CSV column header and extracts an optional unit tag such as:
 * "Altitude (m)" -> base "altitude", unit "m"
 * "Speed_KMH" -> base "speed", unit "kmh"
 * "Enhanced Altitude" -> base "enhanced_altitude"
 */
function normalizeCsvHeader(rawHeader: string): ParsedCsvHeader {
  const raw = rawHeader.trim().toLowerCase();
  let unit: string | undefined;
  let stripped = raw;

  const parenMatch = stripped.match(/^(.*?)\s*[\(\[]\s*([^\)\]]+)\s*[\)\]]\s*$/);
  if (parenMatch) {
    stripped = parenMatch[1].trim();
    unit = parenMatch[2].trim().toLowerCase();
  }

  let base = stripped
    .replace(/[\s\-]+/g, '_')
    .replace(/[^a-z0-9_%]/g, '')
    .replace(/^_+|_+$/g, '');

  if (!unit) {
    const suffixMatch = base.match(/^(.+?)_(kmh|kph|km_h|mph|mps|m_s|km|mi|ft|m|bpm|rpm|spm|w|watts|c|f|pct)$/);
    if (suffixMatch && suffixMatch[1] !== 'enhanced') {
      base = suffixMatch[1];
      unit = suffixMatch[2];
    }
  }

  return { raw, base, unit };
}

/**
 * Parses numeric string safely.
 */
function parseCsvNum(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || trimmed === '' || trimmed === 'NaN' || trimmed === 'null' || trimmed === '--') {
    return undefined;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Converts a timestamp value from ISO string, datetime string, HH:MM:SS, Garmin epoch, Unix epoch, or elapsed seconds.
 */
function parseCsvTimestamp(
  raw: string | undefined,
  headerHint: string,
  rowIndex: number,
  startTimeMs: number
): Date {
  const trimmed = raw?.trim().replace(/^["']|["']$/g, '');
  if (!trimmed) {
    return new Date(startTimeMs + rowIndex * 1000);
  }

  // ISO / datetime string (e.g. "2026-12-01T09:30:00Z" or "2026-12-01 09:30:00")
  if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(trimmed)) {
    const normalized = trimmed.includes(' ') && !trimmed.includes('T')
      ? trimmed.replace(' ', 'T')
      : trimmed;
    const d = new Date(normalized);
    if (!isNaN(d.getTime())) return d;
  }

  // Elapsed or clock duration: "HH:MM:SS(.sss)" or "MM:SS(.sss)"
  const hmsMatch = trimmed.match(/^(\d+):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/);
  if (hmsMatch) {
    if (hmsMatch[3] !== undefined) {
      const hrs = Number(hmsMatch[1]);
      const mins = Number(hmsMatch[2]);
      const secs = Number(hmsMatch[3]);
      if (Number.isFinite(hrs) && Number.isFinite(mins) && Number.isFinite(secs)) {
        return new Date(startTimeMs + (hrs * 3600 + mins * 60 + secs) * 1000);
      }
    } else {
      const mins = Number(hmsMatch[1]);
      const secs = Number(hmsMatch[2]);
      if (Number.isFinite(mins) && Number.isFinite(secs)) {
        return new Date(startTimeMs + (mins * 60 + secs) * 1000);
      }
    }
  }

  const num = Number(trimmed);
  if (Number.isFinite(num)) {
    // Unix milliseconds
    if (num >= 100_000_000_000) {
      const d = new Date(num);
      if (!isNaN(d.getTime())) return d;
    }
    // Unix seconds (year ~2017+)
    if (num >= 1_500_000_000 && (headerHint.includes('timestamp') || headerHint.includes('date'))) {
      const d = new Date(num * 1000);
      if (!isNaN(d.getTime())) return d;
    }
    // Garmin FIT epoch seconds (e.g. 900_000_000 .. 1_500_000_000)
    if (num >= 500_000_000 && num < 1_500_000_000 && (headerHint.includes('timestamp') || headerHint.includes('date'))) {
      const d = new Date((num + GARMIN_EPOCH_OFFSET_SEC) * 1000);
      if (!isNaN(d.getTime())) return d;
    }
    // Relative elapsed seconds (Golden Cheetah `secs`, etc.)
    return new Date(startTimeMs + num * 1000);
  }

  const fallbackDate = new Date(trimmed);
  if (!isNaN(fallbackDate.getTime())) return fallbackDate;
  return new Date(startTimeMs + rowIndex * 1000);
}

function toCoordDegrees(val: number | undefined, isLat: boolean): number | undefined {
  if (val === undefined || !Number.isFinite(val)) return undefined;
  const limit = isLat ? 90 : 180;
  if (Math.abs(val) <= limit) return val;
  const converted = val * SEMICIRCLE_TO_DEG;
  return Math.abs(converted) <= limit ? converted : undefined;
}

function convertSpeedToKmh(val: number | undefined, unitHint: string | undefined, colNameHint: string): number | undefined {
  if (val === undefined || !Number.isFinite(val) || val < 0) return undefined;
  const u = (unitHint || '').toLowerCase();
  const c = colNameHint.toLowerCase();

  if (u === 'kmh' || u === 'kph' || u === 'km/h' || u === 'km_h' || c === 'kph' || c.includes('speed_kph') || c.includes('speed_kmh')) {
    return val < 200 ? val : undefined;
  }
  if (u === 'mph' || c.includes('mph')) {
    const kmh = val * 1.60934;
    return kmh < 200 ? kmh : undefined;
  }
  if (u === 'm/s' || u === 'mps' || u === 'm_s' || c === 'enhanced_speed' || c === 'speed' || c.includes('speed_mps')) {
    const kmh = val * 3.6;
    return kmh < 200 ? kmh : undefined;
  }
  return val < 200 ? val : undefined;
}

function convertDistanceToMeters(val: number | undefined, unitHint: string | undefined, colNameHint: string): number | undefined {
  if (val === undefined || !Number.isFinite(val) || val < 0) return undefined;
  const u = (unitHint || '').toLowerCase();
  const c = colNameHint.toLowerCase();
  if (u === 'km' || c === 'km' || c === 'distance_km') {
    return val * 1000;
  }
  if (u === 'mi' || u === 'miles') {
    return val * 1609.344;
  }
  return val;
}

function convertAltitudeToMeters(val: number | undefined, unitHint: string | undefined): number | undefined {
  if (val === undefined || !Number.isFinite(val)) return undefined;
  const u = (unitHint || '').toLowerCase();
  const meters = (u === 'ft' || u === 'feet') ? val * 0.3048 : val;
  return meters > -450 && meters < 12000 ? meters : undefined;
}

/**
 * Parses Garmin SDK directional balance string ("58,right" or "48,left") or plain number into % Left (0-100)
 */
function parseBalanceValue(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const trimmed = val.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || trimmed === '' || trimmed === 'NaN' || trimmed === 'null') return undefined;

  // Match "58,right" or "46,left"
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*,\s*(right|left)$/i);
  if (match) {
    const num = Number(match[1]);
    const side = match[2].toLowerCase();
    if (Number.isFinite(num) && num >= 0 && num <= 100) {
      return side === 'right' ? Math.round((100 - num) * 10) / 10 : Math.round(num * 10) / 10;
    }
  }

  const n = Number(trimmed);
  if (Number.isFinite(n) && n >= 0 && n <= 100) {
    return Math.round(n * 10) / 10;
  }
  return undefined;
}

/**
 * Parses Garmin SDK combined power phase string ("10,204") or peak power phase ("66,124")
 */
function parseAnglePair(val: string | undefined): [number | undefined, number | undefined] {
  if (!val) return [undefined, undefined];
  const trimmed = val.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || trimmed === '' || trimmed === 'NaN' || trimmed === 'null') return [undefined, undefined];
  const parts = trimmed.split(',').map(s => s.trim());
  if (parts.length >= 2) {
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    return [
      Number.isFinite(a) ? normalizeAngle(a) : undefined,
      Number.isFinite(b) ? normalizeAngle(b) : undefined
    ];
  }
  return [undefined, undefined];
}

/**
 * Parses Garmin FIT SDK FitCSVTool key-value CSV exports:
 * Header: Type,Local Number,Message,Field 1,Value 1,Units 1,Field 2,Value 2,Units 2,...
 * Rows:   Data,0,record,timestamp,"...",s,enhanced_altitude,"...",m,...
 */
function parseFitToolKeyValueCsv(
  lines: string[],
  headers: string[],
  delimiter: string,
  baseDate: Date
): CyclingDataPoint[] {
  const typeIdx = headers.indexOf('type');
  const msgIdx = headers.indexOf('message');
  const fieldStartIdx = headers.findIndex(h => h === 'field 1' || h === 'field_1');
  if (typeIdx === -1 || msgIdx === -1 || fieldStartIdx === -1) return [];

  const points: CyclingDataPoint[] = [];
  const baseMs = baseDate.getTime();

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length <= fieldStartIdx) continue;
    const rowType = cols[typeIdx]?.trim().toLowerCase();
    const msgName = cols[msgIdx]?.trim().toLowerCase();
    if (rowType !== 'data' || msgName !== 'record') continue;

    const fields: Record<string, { val: string; unit: string }> = {};
    for (let c = fieldStartIdx; c + 1 < cols.length; c += 3) {
      const fName = cols[c]?.trim().toLowerCase();
      if (!fName) continue;
      fields[fName] = {
        val: cols[c + 1] ?? '',
        unit: (cols[c + 2] ?? '').trim().toLowerCase(),
      };
    }

    const tsField = fields.timestamp;
    const timestamp = parseCsvTimestamp(tsField?.val, 'timestamp', points.length, baseMs);

    const power = parseCsvNum(fields.power?.val);
    const baseCad = parseCsvNum(fields.cadence?.val ?? fields.cadence256?.val);
    const fracCad = parseCsvNum(fields.fractional_cadence?.val) ?? 0;
    const cadence = baseCad !== undefined ? Math.round((baseCad + (fields.cadence ? fracCad : 0)) * 10) / 10 : undefined;
    const heartRate = parseCsvNum(fields.heart_rate?.val);

    const spdEntry = fields.enhanced_speed ?? fields.speed;
    const speed = convertSpeedToKmh(
      parseCsvNum(spdEntry?.val),
      spdEntry?.unit || 'm/s',
      fields.enhanced_speed ? 'enhanced_speed' : 'speed'
    );

    const distEntry = fields.distance ?? fields.total_distance;
    const distance = convertDistanceToMeters(parseCsvNum(distEntry?.val), distEntry?.unit, 'distance');

    const altEntry = fields.enhanced_altitude ?? fields.altitude;
    const altitude = convertAltitudeToMeters(parseCsvNum(altEntry?.val), altEntry?.unit);

    const latitude = toCoordDegrees(parseCsvNum(fields.position_lat?.val), true);
    const longitude = toCoordDegrees(parseCsvNum(fields.position_long?.val), false);
    const rawGrade = parseCsvNum(fields.grade?.val);
    const slope = rawGrade !== undefined ? Math.max(-40, Math.min(40, rawGrade)) : undefined;
    const temperature = parseCsvNum(fields.temperature?.val);

    const leftRightBalance = parseBalanceValue(fields.left_right_balance?.val);
    const leftPco = parseCsvNum(fields.left_pco?.val ?? fields.left_platform_center_offset?.val);
    const rightPco = parseCsvNum(fields.right_pco?.val ?? fields.right_platform_center_offset?.val);

    const [lpps, lppe] = parseAnglePair(fields.left_power_phase?.val);
    const [lppps, lpppe] = parseAnglePair(fields.left_power_phase_peak?.val);
    const [rpps, rppe] = parseAnglePair(fields.right_power_phase?.val);
    const [rppps, rpppe] = parseAnglePair(fields.right_power_phase_peak?.val);

    const lte = parseCsvNum(fields.left_torque_effectiveness?.val);
    const rte = parseCsvNum(fields.right_torque_effectiveness?.val);
    const lps = parseCsvNum(fields.left_pedal_smoothness?.val);
    const rps = parseCsvNum(fields.right_pedal_smoothness?.val);
    const respirationRate = parseCsvNum(fields.enhanced_respiration_rate?.val ?? fields.respiration_rate?.val);
    const stamina = parseCsvNum(fields.stamina?.val);

    let riderPosition: 'seated' | 'standing' | undefined;
    const posRaw = (fields.position_at_value?.val ?? fields.rider_position?.val ?? '').trim().toLowerCase();
    if (posRaw === '1' || posRaw === 'standing' || posRaw === 'stand') riderPosition = 'standing';
    else if (posRaw === '0' || posRaw === 'seated' || posRaw === 'seat') riderPosition = 'seated';

    points.push({
      timestamp,
      power,
      heartRate,
      cadence,
      speed,
      distance,
      altitude,
      latitude,
      longitude,
      slope,
      temperature,
      leftRightBalance,
      leftPco,
      rightPco,
      leftPowerPhaseStart: lpps,
      leftPowerPhaseEnd: lppe,
      leftPowerPhasePeakStart: lppps,
      leftPowerPhasePeakEnd: lpppe,
      rightPowerPhaseStart: rpps,
      rightPowerPhaseEnd: rppe,
      rightPowerPhasePeakStart: rppps,
      rightPowerPhasePeakEnd: rpppe,
      leftTorqueEffectiveness: lte && lte > 0 ? lte : undefined,
      rightTorqueEffectiveness: rte && rte > 0 ? rte : undefined,
      leftPedalSmoothness: lps && lps > 0 ? lps : undefined,
      rightPedalSmoothness: rps && rps > 0 ? rps : undefined,
      respirationRate,
      stamina,
      riderPosition,
    });
  }

  return points;
}

/**
 * Parses Garmin SDK (flat and FitCSVTool key-value), GoldenCheetah, and VeloAnalytics CSV exports into CyclingDataPoint[].
 * Compatible with GoldenCheetah headers:
 * secs, cad, hr, km, kph, nm, watts, alt, lon, lat, headwind, slope, temp, interval,
 * lrbalance, lte, rte, lps, rps, lpco, rpco, lppb, rppb, lppe, rppe, lpppb, rpppb, lpppe, rpppe, position_at_value
 * AND Garmin FIT SDK CSV columns:
 * timestamp, heart_rate, cadence, distance, power, left_right_balance, left_pco, right_pco,
 * left_power_phase, left_power_phase_peak, right_power_phase, right_power_phase_peak, enhanced_speed, enhanced_altitude, enhanced_respiration_rate, stamina
 */
export function parseCyclingCsv(csvText: string, baseDate = new Date()): CyclingDataPoint[] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length < 2) return [];

  const delimiter = detectCsvDelimiter(lines[0]);
  const rawHeaders = splitCsvLine(lines[0], delimiter);
  const lowerHeaders = rawHeaders.map(h => h.toLowerCase().trim());

  // 1. Detect Garmin FIT SDK FitCSVTool key-value CSV format
  if (
    lowerHeaders[0] === 'type' &&
    lowerHeaders.includes('message') &&
    (lowerHeaders.includes('field 1') || lowerHeaders.includes('field_1'))
  ) {
    return parseFitToolKeyValueCsv(lines, lowerHeaders, delimiter, baseDate);
  }

  // 2. Flat Columnar CSV (Golden Cheetah / FIT SDK flat / VeloAnalytics export / Garmin)
  const parsedHeaders = rawHeaders.map(normalizeCsvHeader);

  const getColIdx = (names: string[]): number => {
    for (const name of names) {
      const target = name.toLowerCase();
      const rawIdx = parsedHeaders.findIndex(h => h.raw === target);
      if (rawIdx !== -1) return rawIdx;
    }
    for (const name of names) {
      const target = name.toLowerCase();
      const baseIdx = parsedHeaders.findIndex(h => h.base === target);
      if (baseIdx !== -1) return baseIdx;
    }
    return -1;
  };

  const secsIdx = getColIdx(['secs', 'sec', 'seconds', 'cumulative_time', 'elapsed_time', 'timestamp', 'time', 'date_time']);
  const cadIdx = getColIdx(['cad', 'cadence', 'rpm', 'spm', 'avg_cadence']);
  const fracCadIdx = getColIdx(['fractional_cadence']);
  const hrIdx = getColIdx(['hr', 'heartrate', 'heart_rate', 'bpm', 'avg_hr']);
  const distIdx = getColIdx(['km', 'distance_km', 'distance', 'dist', 'meters', 'm', 'total_distance']);
  const speedIdx = getColIdx(['kph', 'speed_kph', 'speed_kmh', 'enhanced_speed', 'speed', 'speed_mps', 'avg_speed']);
  const wattsIdx = getColIdx(['watts', 'power', 'pwr', 'avg_power']);
  const enhancedAltIdx = getColIdx(['enhanced_altitude']);
  const altIdx = getColIdx(['alt', 'altitude', 'elevation', 'elev', 'elev_gain']);
  const lonIdx = getColIdx(['lon', 'longitude', 'position_long']);
  const latIdx = getColIdx(['lat', 'latitude', 'position_lat']);
  const slopeIdx = getColIdx(['slope', 'grade', 'incline', 'gradient']);
  const tempIdx = getColIdx(['temp', 'temperature', 'atemp']);

  // Dynamics columns
  const lrBalanceIdx = getColIdx(['lrbalance', 'left_right_balance', 'lr_balance', 'balance']);
  const lteIdx = getColIdx(['lte', 'left_torque_effectiveness']);
  const rteIdx = getColIdx(['rte', 'right_torque_effectiveness']);
  const lpsIdx = getColIdx(['lps', 'left_pedal_smoothness']);
  const rpsIdx = getColIdx(['rps', 'right_pedal_smoothness']);
  const lpcoIdx = getColIdx(['lpco', 'left_pco', 'left_platform_center_offset']);
  const rpcoIdx = getColIdx(['rpco', 'right_pco', 'right_platform_center_offset']);

  // Power Phase - paired Garmin SDK format ("10,204")
  const lppColIdx = getColIdx(['left_power_phase', 'left_power_phase_degrees', 'lpp']);
  const rppColIdx = getColIdx(['right_power_phase', 'right_power_phase_degrees', 'rpp']);
  const lpppColIdx = getColIdx(['left_power_phase_peak', 'left_power_phase_peak_degrees', 'lppp']);
  const rpppColIdx = getColIdx(['right_power_phase_peak', 'right_power_phase_peak_degrees', 'rppp']);

  // Power Phase - separate columns (GoldenCheetah format)
  const lppbIdx = getColIdx(['lppb', 'left_power_phase_begin', 'left_power_phase_start', 'left_pp_start']);
  const rppbIdx = getColIdx(['rppb', 'right_power_phase_begin', 'right_power_phase_start', 'right_pp_start']);
  const lppeIdx = getColIdx(['lppe', 'left_power_phase_end', 'left_power_phase_finish', 'left_pp_end']);
  const rppeIdx = getColIdx(['rppe', 'right_power_phase_end', 'right_power_phase_finish', 'right_pp_end']);

  // Peak Power Phase - separate columns
  const lpppbIdx = getColIdx(['lpppb', 'left_power_phase_peak_begin', 'left_power_phase_peak_start', 'left_ppp_start']);
  const rpppbIdx = getColIdx(['rpppb', 'right_power_phase_peak_begin', 'right_power_phase_peak_start', 'right_ppp_start']);
  const lpppeIdx = getColIdx(['lpppe', 'left_power_phase_peak_end', 'left_power_phase_peak_finish', 'left_ppp_end']);
  const rpppeIdx = getColIdx(['rpppe', 'right_power_phase_peak_end', 'right_power_phase_peak_finish', 'right_ppp_end']);

  // Respiration Rate & Stamina
  const respIdx = getColIdx(['enhanced_respiration_rate', 'respiration_rate', 'respiration']);
  const staminaIdx = getColIdx(['stamina']);

  // Rider position
  const posIdx = getColIdx(['position_at_value', 'position', 'rider_position', 'pos']);

  const points: CyclingDataPoint[] = [];
  const startTimeMs = baseDate.getTime();
  const timeHeaderHint = secsIdx !== -1 ? parsedHeaders[secsIdx].raw : '';
  const speedHeader = speedIdx !== -1 ? parsedHeaders[speedIdx] : undefined;
  const distHeader = distIdx !== -1 ? parsedHeaders[distIdx] : undefined;
  const enhancedAltHeader = enhancedAltIdx !== -1 ? parsedHeaders[enhancedAltIdx] : undefined;
  const altHeader = altIdx !== -1 ? parsedHeaders[altIdx] : undefined;
  const tempHeader = tempIdx !== -1 ? parsedHeaders[tempIdx] : undefined;

  for (let i = 1; i < lines.length; i++) {
    const rawCols = splitCsvLine(lines[i], delimiter);
    if (rawCols.length < 3) continue;

    // Skip trailing Garmin Connect summary row if present
    if (rawCols[0]?.trim().toLowerCase() === 'summary') continue;

    const parseNum = (idx: number): number | undefined => {
      if (idx === -1 || idx >= rawCols.length) return undefined;
      return parseCsvNum(rawCols[idx]);
    };

    const timestamp = parseCsvTimestamp(
      secsIdx !== -1 ? rawCols[secsIdx] : undefined,
      timeHeaderHint,
      i - 1,
      startTimeMs
    );

    const power = parseNum(wattsIdx);
    const baseCad = parseNum(cadIdx);
    const fracCad = parseNum(fracCadIdx) ?? 0;
    const cadence = baseCad !== undefined ? Math.round((baseCad + (fracCad >= 0 && fracCad < 1 ? fracCad : 0)) * 10) / 10 : undefined;
    const heartRate = parseNum(hrIdx);

    const speed = convertSpeedToKmh(
      parseNum(speedIdx),
      speedHeader?.unit,
      speedHeader?.base || speedHeader?.raw || ''
    );

    const distance = convertDistanceToMeters(
      parseNum(distIdx),
      distHeader?.unit,
      distHeader?.base || distHeader?.raw || ''
    );

    const rawEnhAlt = convertAltitudeToMeters(parseNum(enhancedAltIdx), enhancedAltHeader?.unit);
    const rawStdAlt = convertAltitudeToMeters(parseNum(altIdx), altHeader?.unit);
    const altitude = rawEnhAlt ?? rawStdAlt;

    const latitude = toCoordDegrees(parseNum(latIdx), true);
    const longitude = toCoordDegrees(parseNum(lonIdx), false);
    const rawSlope = parseNum(slopeIdx);
    const slope = rawSlope !== undefined ? Math.max(-40, Math.min(40, rawSlope)) : undefined;

    let temperature = parseNum(tempIdx);
    if (temperature !== undefined && tempHeader?.unit && (tempHeader.unit === 'f' || tempHeader.unit === 'fahrenheit')) {
      temperature = Math.round(((temperature - 32) * 5 / 9) * 10) / 10;
    }

    // Left/Right balance: handles "58,right", "46,left", or raw numbers
    let leftRightBalance: number | undefined = undefined;
    if (lrBalanceIdx !== -1 && lrBalanceIdx < rawCols.length) {
      leftRightBalance = parseBalanceValue(rawCols[lrBalanceIdx]);
    }

    // PCO
    const leftPco = parseNum(lpcoIdx);
    const rightPco = parseNum(rpcoIdx);

    // Power Phase angles
    let leftPowerPhaseStart: number | undefined = undefined;
    let leftPowerPhaseEnd: number | undefined = undefined;
    if (lppColIdx !== -1 && lppColIdx < rawCols.length) {
      const [s, e] = parseAnglePair(rawCols[lppColIdx]);
      leftPowerPhaseStart = s;
      leftPowerPhaseEnd = e;
    }
    if (leftPowerPhaseStart === undefined && lppbIdx !== -1) {
      const v = parseNum(lppbIdx);
      leftPowerPhaseStart = v !== undefined ? normalizeAngle(v) : undefined;
    }
    if (leftPowerPhaseEnd === undefined && lppeIdx !== -1) {
      const v = parseNum(lppeIdx);
      leftPowerPhaseEnd = v !== undefined ? normalizeAngle(v) : undefined;
    }

    // Peak Power Phase - Left
    let leftPowerPhasePeakStart: number | undefined = undefined;
    let leftPowerPhasePeakEnd: number | undefined = undefined;
    if (lpppColIdx !== -1 && lpppColIdx < rawCols.length) {
      const [s, e] = parseAnglePair(rawCols[lpppColIdx]);
      leftPowerPhasePeakStart = s;
      leftPowerPhasePeakEnd = e;
    }
    if (leftPowerPhasePeakStart === undefined && lpppbIdx !== -1) {
      const v = parseNum(lpppbIdx);
      leftPowerPhasePeakStart = v !== undefined ? normalizeAngle(v) : undefined;
    }
    if (leftPowerPhasePeakEnd === undefined && lpppeIdx !== -1) {
      const v = parseNum(lpppeIdx);
      leftPowerPhasePeakEnd = v !== undefined ? normalizeAngle(v) : undefined;
    }

    // Right Power Phase
    let rightPowerPhaseStart: number | undefined = undefined;
    let rightPowerPhaseEnd: number | undefined = undefined;
    if (rppColIdx !== -1 && rppColIdx < rawCols.length) {
      const [s, e] = parseAnglePair(rawCols[rppColIdx]);
      rightPowerPhaseStart = s;
      rightPowerPhaseEnd = e;
    }
    if (rightPowerPhaseStart === undefined && rppbIdx !== -1) {
      const v = parseNum(rppbIdx);
      rightPowerPhaseStart = v !== undefined ? normalizeAngle(v) : undefined;
    }
    if (rightPowerPhaseEnd === undefined && rppeIdx !== -1) {
      const v = parseNum(rppeIdx);
      rightPowerPhaseEnd = v !== undefined ? normalizeAngle(v) : undefined;
    }

    // Peak Power Phase - Right
    let rightPowerPhasePeakStart: number | undefined = undefined;
    let rightPowerPhasePeakEnd: number | undefined = undefined;
    if (rpppColIdx !== -1 && rpppColIdx < rawCols.length) {
      const [s, e] = parseAnglePair(rawCols[rpppColIdx]);
      rightPowerPhasePeakStart = s;
      rightPowerPhasePeakEnd = e;
    }
    if (rightPowerPhasePeakStart === undefined && rpppbIdx !== -1) {
      const v = parseNum(rpppbIdx);
      rightPowerPhasePeakStart = v !== undefined ? normalizeAngle(v) : undefined;
    }
    if (rightPowerPhasePeakEnd === undefined && rpppeIdx !== -1) {
      const v = parseNum(rpppeIdx);
      rightPowerPhasePeakEnd = v !== undefined ? normalizeAngle(v) : undefined;
    }

    const leftTorqueEffectiveness = parseNum(lteIdx);
    const rightTorqueEffectiveness = parseNum(rteIdx);
    const leftPedalSmoothness = parseNum(lpsIdx);
    const rightPedalSmoothness = parseNum(rpsIdx);
    const respirationRate = parseNum(respIdx);
    const stamina = parseNum(staminaIdx);

    // Rider position
    let riderPosition: 'seated' | 'standing' | undefined = undefined;
    if (posIdx !== -1 && posIdx < rawCols.length) {
      const pRaw = rawCols[posIdx].trim().toLowerCase();
      if (pRaw === '1' || pRaw === 'standing' || pRaw === 'stand') {
        riderPosition = 'standing';
      } else if (pRaw === '0' || pRaw === 'seated' || pRaw === 'seat') {
        riderPosition = 'seated';
      }
    }

    points.push({
      timestamp,
      power,
      heartRate,
      cadence,
      speed,
      distance,
      altitude,
      latitude,
      longitude,
      slope,
      temperature,
      leftRightBalance,
      leftPco,
      rightPco,
      leftPowerPhaseStart,
      leftPowerPhaseEnd,
      leftPowerPhasePeakStart,
      leftPowerPhasePeakEnd,
      rightPowerPhaseStart,
      rightPowerPhaseEnd,
      rightPowerPhasePeakStart,
      rightPowerPhasePeakEnd,
      leftTorqueEffectiveness: (leftTorqueEffectiveness && leftTorqueEffectiveness > 0) ? leftTorqueEffectiveness : undefined,
      rightTorqueEffectiveness: (rightTorqueEffectiveness && rightTorqueEffectiveness > 0) ? rightTorqueEffectiveness : undefined,
      leftPedalSmoothness: (leftPedalSmoothness && leftPedalSmoothness > 0) ? leftPedalSmoothness : undefined,
      rightPedalSmoothness: (rightPedalSmoothness && rightPedalSmoothness > 0) ? rightPedalSmoothness : undefined,
      respirationRate,
      stamina,
      riderPosition
    });
  }

  return points;
}
