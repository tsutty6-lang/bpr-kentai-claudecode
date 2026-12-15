import { createClient } from "@supabase/supabase-js";

// ブラウザに配られる公開用の値だけを使う（anon key は RLS 前提で公開してよい鍵）
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
