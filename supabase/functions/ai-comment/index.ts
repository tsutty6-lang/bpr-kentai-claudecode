// 日記に AI の一言コメントを付ける
// POST { entryId: string }
import { corsHeaders, json } from "../_shared/cors.ts";
import {
  adminClient,
  getUser,
  type Plan,
  PLAN_LIMITS,
  startOfMonthJst,
} from "../_shared/supabase.ts";

const SYSTEM_PROMPT =
  "あなたは日記を読んでくれるやさしい友人です。ユーザーの日記に、日本語で一言（40文字程度まで）だけコメントを返してください。説教や助言の押し付けはせず、共感や小さな励ましを中心にしてください。";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const user = await getUser(req);
    if (!user) return json({ error: "unauthorized" }, 401);

    const { entryId } = await req.json();
    if (typeof entryId !== "string") {
      return json({ error: "entryId is required" }, 400);
    }

    const { data: entry } = await adminClient
      .from("entries")
      .select("id, body, ai_comment")
      .eq("id", entryId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!entry) return json({ error: "not_found" }, 404);
    if (entry.ai_comment) return json({ comment: entry.ai_comment });

    const { data: profile } = await adminClient
      .from("profiles")
      .select("plan")
      .eq("id", user.id)
      .single();
    const plan: Plan = profile?.plan === "pro" ? "pro" : "free";
    const limit = PLAN_LIMITS[plan];

    const { count } = await adminClient
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", startOfMonthJst());
    const used = count ?? 0;
    if (used >= limit) {
      return json({ error: "limit_reached", plan, used, limit }, 429);
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}`,
      },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: entry.body },
        ],
        max_tokens: 120,
      }),
    });
    if (!res.ok) {
      console.error("OpenAI error", res.status, await res.text());
      return json({ error: "ai_failed" }, 502);
    }
    const data = await res.json();
    const comment: string = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!comment) return json({ error: "ai_failed" }, 502);

    await adminClient
      .from("entries")
      .update({ ai_comment: comment, ai_commented_at: new Date().toISOString() })
      .eq("id", entry.id);
    await adminClient
      .from("ai_usage")
      .insert({ user_id: user.id, entry_id: entry.id });

    return json({ comment, plan, used: used + 1, limit });
  } catch (e) {
    console.error(e);
    return json({ error: "internal_error" }, 500);
  }
});
