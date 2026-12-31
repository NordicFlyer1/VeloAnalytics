export type PlatformOS = 'macos' | 'windows' | 'linux' | 'other';

export interface RuntimePlatform {
  os: PlatformOS;
  isMacOS: boolean;
  isWindows: boolean;
  isLinux: boolean;
  isTauri: boolean;
  /** True only when the detected OS currently has dedicated Settings > Platforms integrations. */
  hasPlatformIntegrations: boolean;
}

/**
 * Detects the host operating system independently of whether VeloAnalytics is
 * running inside a Tauri desktop shell or a standard web browser.
 */
export function getRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      os: 'other',
      isMacOS: false,
      isWindows: false,
      isLinux: false,
      isTauri: false,
      hasPlatformIntegrations: false,
    };
  }

  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const rawPlatform = (nav.userAgentData?.platform || nav.platform || '').trim();
  const ua = (nav.userAgent || '').trim();
  const probe = `${rawPlatform} ${ua}`;

  let os: PlatformOS = 'other';
  if (/mac|iphone|ipad|ipod/i.test(rawPlatform) || (/macintosh|mac os x|iphone|ipad|ipod/i.test(ua) && !/linux|windows/i.test(rawPlatform))) {
    os = 'macos';
  } else if (/win/i.test(probe)) {
    os = 'windows';
  } else if (/linux|x11|cros/i.test(probe)) {
    os = 'linux';
  }

  const w = window as unknown as { __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown };
  const isTauri = Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__);
  const isMacOS = os === 'macos';
  const isWindows = os === 'windows';
  const isLinux = os === 'linux';

  return {
    os,
    isMacOS,
    isWindows,
    isLinux,
    isTauri,
    // Add `|| isWindows` or `|| isLinux` here when OS-specific settings are introduced.
    hasPlatformIntegrations: isMacOS,
  };
}
