import { db } from "./db";

export const DEFAULT_SETTINGS = {
  watermark: false,
  blockRightClick: true,
  maxAttempts: 5,
  lockMinutes: 15,
  storageLimitGb: 500,
  organization: "cloud.digitnes.com",
};
export type Settings = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const o: Record<string, unknown> = {};
  for (const r of rows) o[r.key] = r.value;
  return { ...DEFAULT_SETTINGS, ...(o as Partial<Settings>) };
}

export async function saveSettings(patch: Partial<Settings>) {
  for (const [key, value] of Object.entries(patch)) {
    await db.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
  }
}
