"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  functionErrorCode,
  PLAN_LIMITS,
  startOfMonthJst,
  type Plan,
} from "@/lib/plan";

type Entry = {
  id: string;
  body: string;
  ai_comment: string | null;
  created_at: string;
};

const ERROR_MESSAGES: Record<string, string> = {
  limit_reached: "今月の AI コメントの回数を使い切りました。",
  ai_failed: "AI のコメントを作れませんでした。時間をおいてもう一度お試しください。",
};

type DiaryData = { entries: Entry[]; plan: Plan; used: number };

async function fetchDiary(): Promise<DiaryData> {
  const [entriesRes, profileRes, usageRes] = await Promise.all([
    supabase
      .from("entries")
      .select("id, body, ai_comment, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("profiles").select("plan").single(),
    supabase
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startOfMonthJst()),
  ]);
  return {
    entries: entriesRes.data ?? [],
    plan: profileRes.data?.plan === "pro" ? "pro" : "free",
    used: usageRes.count ?? 0,
  };
}

export default function Diary({ session }: { session: Session }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [body, setBody] = useState("");
  const [plan, setPlan] = useState<Plan>("free");
  const [used, setUsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const apply = useCallback((d: DiaryData) => {
    setEntries(d.entries);
    setPlan(d.plan);
    setUsed(d.used);
  }, []);

  const load = useCallback(async () => apply(await fetchDiary()), [apply]);

  useEffect(() => {
    fetchDiary().then(apply);
  }, [apply]);

  const limit = PLAN_LIMITS[plan];

  async function requestComment(entryId: string) {
    const { error } = await supabase.functions.invoke("ai-comment", {
      body: { entryId },
    });
    if (error) {
      const code = await functionErrorCode(error);
      setMessage(ERROR_MESSAGES[code] ?? "エラーが起きました。");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    setMessage(null);
    const { data, error } = await supabase
      .from("entries")
      .insert({ body: body.trim(), user_id: session.user.id })
      .select("id")
      .single();
    if (error || !data) {
      setMessage("保存できませんでした。");
      setSaving(false);
      return;
    }
    setBody("");
    if (used < limit) {
      await requestComment(data.id);
    } else {
      setMessage(ERROR_MESSAGES.limit_reached);
    }
    await load();
    setSaving(false);
  }

  async function openBilling(fn: "create-checkout" | "create-portal") {
    const { data, error } = await supabase.functions.invoke(fn);
    if (error || !data?.url) {
      setMessage("決済ページを開けませんでした。");
      return;
    }
    window.location.href = data.url;
  }

  return (
    <main className="container">
      <header className="header">
        <h1>ひとこと日記</h1>
        <button className="link" onClick={() => supabase.auth.signOut()}>
          ログアウト
        </button>
      </header>

      <section className="card plan">
        <p>
          {plan === "pro" ? "有料プラン" : "無料プラン"}：今月の AI コメント {used} / {limit} 回
        </p>
        {plan === "free" ? (
          <button onClick={() => openBilling("create-checkout")}>
            有料プランに入る（月500円・月100回）
          </button>
        ) : (
          <button className="secondary" onClick={() => openBilling("create-portal")}>
            プランの管理・解約
          </button>
        )}
      </section>

      <form onSubmit={handleSave} className="card">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="今日はどんな日でしたか？"
          rows={5}
          maxLength={2000}
        />
        <button type="submit" disabled={saving || !body.trim()}>
          {saving ? "保存中…" : "保存する"}
        </button>
        {message && <p className="message">{message}</p>}
      </form>

      <ul className="entries">
        {entries.map((entry) => (
          <li key={entry.id} className="card">
            <time>{new Date(entry.created_at).toLocaleString("ja-JP")}</time>
            <p className="body">{entry.body}</p>
            {entry.ai_comment && (
              <p className="comment">AI：{entry.ai_comment}</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
