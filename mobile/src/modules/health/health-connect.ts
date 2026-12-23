import { NativeModules, Platform } from 'react-native';

export type HealthConnectSdkStatus = 'available' | 'provider-update-required' | 'unavailable';

export interface TodayStepsResult {
  hasData: boolean;
  steps: number | null;
}

export interface DailyStepsRecord {
  date: string;
  steps: number;
}

export interface HealthConnectAdapter {
  getSdkStatus(): Promise<HealthConnectSdkStatus>;
  checkPermission(): Promise<boolean>;
  requestPermission(): Promise<boolean>;
  requestProfilePermissions?(): Promise<boolean>;
  getBodyMeasurements?(): Promise<{ heightCm?: number; weightKg?: number }>;
  getTodaySteps(): Promise<TodayStepsResult>;
  getStepsHistory?(days: number): Promise<DailyStepsRecord[]>;
  openHealthConnectSettings(): Promise<boolean>;
  openHealthConnectProvider(): Promise<boolean>;
}

function getNativeModule() {
  return NativeModules.FitLensHealthConnect;
}

export const nativeHealthConnectAdapter: HealthConnectAdapter = {
  async getSdkStatus(): Promise<HealthConnectSdkStatus> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) {
      return 'unavailable';
    }
    try {
      const status = await native.getSdkStatus();
      if (status === 'available' || status === 'provider-update-required' || status === 'unavailable') {
        return status;
      }
      return 'unavailable';
    } catch {
      return 'unavailable';
    }
  },

  async checkPermission(): Promise<boolean> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) {
      return false;
    }
    return Boolean(await native.checkPermission());
  },

  async requestPermission(): Promise<boolean> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) {
      throw new Error('Health Connect is only available on Android');
    }
    return Boolean(await native.requestPermission());
  },

  async requestProfilePermissions(): Promise<boolean> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) return false;
    return Boolean(await (native.requestProfilePermissions ? native.requestProfilePermissions() : native.requestPermission()));
  },

  async getBodyMeasurements() {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native?.getBodyMeasurements) return {};
    const result = await native.getBodyMeasurements();
    return { heightCm: typeof result?.heightCm === 'number' ? result.heightCm : undefined,
      weightKg: typeof result?.weightKg === 'number' ? result.weightKg : undefined };
  },

  async getTodaySteps(): Promise<TodayStepsResult> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) {
      throw new Error('Health Connect is only available on Android');
    }
    const result = await native.getTodaySteps();
    if (result && typeof result === 'object') {
      const hasData = Boolean(result.hasData);
      const steps = typeof result.steps === 'number' ? result.steps : null;
      return { hasData, steps };
    }
    throw new Error('Invalid response from Health Connect');
  },

  async getStepsHistory(days: number): Promise<DailyStepsRecord[]> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native || typeof native.getStepsHistory !== 'function') {
      return [];
    }
    const raw = await native.getStepsHistory(days);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (item): item is { date: string; steps: number } =>
          !!item &&
          typeof item.date === 'string' &&
          typeof item.steps === 'number' &&
          Number.isFinite(item.steps),
      )
      .map(item => ({ date: item.date, steps: Math.max(0, Math.round(item.steps)) }));
  },

  async openHealthConnectSettings(): Promise<boolean> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) {
      return false;
    }
    return Boolean(await native.openHealthConnectSettings());
  },

  async openHealthConnectProvider(): Promise<boolean> {
    const native = getNativeModule();
    if (Platform.OS !== 'android' || !native) {
      return false;
    }
    return Boolean(await native.openHealthConnectProvider());
  },
};
