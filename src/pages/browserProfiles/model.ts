export interface DeviceEnvironment {
  platform?: string;
  touch?: boolean;
  hardwareConcurrency?: number;
  viewport?: { width?: number; height?: number; dpr?: number };
}

export interface ProfileEnvironment {
  desktop?: DeviceEnvironment;
  mobile?: DeviceEnvironment;
  language?: string;
  timezone?: string;
  proxy?: string;
  storage?: 'shared' | 'isolated' | 'temporary';
}

export interface Profile {
  id: string;
  name: string;
  desktop: string;
  mobile: string;
  environment?: ProfileEnvironment;
}

function validDevice(device?: DeviceEnvironment) {
  const viewport = device?.viewport;
  return !viewport || (!viewport.width && !viewport.height) || (Number.isInteger(viewport.width) && Number.isInteger(viewport.height)
    && (viewport.width ?? 0) >= 1 && (viewport.height ?? 0) >= 1);
}

export function validProfile(profile: Profile) {
  const validHeader = (value: string) => /^[\x20-\x7e]{1,1024}$/.test(value) && value.trim() === value;
  if (!profile.name.trim() || !validHeader(profile.desktop) || !validHeader(profile.mobile)) return false;
  const environment = profile.environment;
  if (!validDevice(environment?.desktop) || !validDevice(environment?.mobile)) return false;
  try {
    if (environment?.proxy) {
      const url = new URL(environment.proxy);
      const match = /^(?:http|socks5):\/\/(?:\[[\da-fA-F:]+\]|[A-Za-z\d.-]+):(\d+)$/.exec(environment.proxy);
      if (!match || Number(match[1]) < 1 || Number(match[1]) > 65535 || !url.hostname) return false;
    }
    if (environment?.language) Intl.getCanonicalLocales(environment.language);
    if (environment?.timezone) new Intl.DateTimeFormat('en', { timeZone: environment.timezone });
    return true;
  } catch { return false; }
}
