import { FunctionsHttpError } from "@supabase/supabase-js";

export const PLAN_LIMITS = { free: 5, pro: 100 } as const;
export type Plan = keyof typeof PLAN_LIMITS;

// 日本時間の今月1日 0:00（サーバー側の集計と同じ区切り）
export function startOfMonthJst(now = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const start =
    Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), 1) - 9 * 60 * 60 * 1000;
  return new Date(start).toISOString();
}

// Edge Function のエラー本文（{ error: "..." }）を取り出す
export async function functionErrorCode(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      return body?.error ?? "unknown_error";
    } catch {
      return "unknown_error";
    }
  }
  return "network_error";
}
