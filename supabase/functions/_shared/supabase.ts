import { createClient, type User } from "npm:@supabase/supabase-js@2";

export const PLAN_LIMITS = { free: 5, pro: 100 } as const;
export type Plan = keyof typeof PLAN_LIMITS;

// service role のクライアント（RLS を通らない。サーバー側だけで使う）
export const adminClient = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

// リクエストの Authorization ヘッダーからログイン中のユーザーを取る
export async function getUser(req: Request): Promise<User | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return null;
  const token = authHeader.replace("Bearer ", "");
  const { data, error } = await adminClient.auth.getUser(token);
  if (error) return null;
  return data.user;
}

// 日本時間の今月1日 0:00 を UTC の ISO 文字列で返す
export function startOfMonthJst(now = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const start = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), 1) -
    9 * 60 * 60 * 1000;
  return new Date(start).toISOString();
}
