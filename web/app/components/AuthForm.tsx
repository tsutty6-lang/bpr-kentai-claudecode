"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AuthForm() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    if (mode === "signIn") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setMessage("ログインできませんでした。入力を確かめてください。");
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setMessage(error.message);
      else if (!data.session)
        setMessage("確認メールを送りました。メールのリンクを開いてからログインしてください。");
    }
    setLoading(false);
  }

  return (
    <main className="container">
      <h1>ひとこと日記</h1>
      <form onSubmit={handleSubmit} className="card">
        <label>
          メールアドレス
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label>
          パスワード
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          />
        </label>
        <button type="submit" disabled={loading}>
          {mode === "signIn" ? "ログイン" : "新規登録"}
        </button>
        {message && <p className="message">{message}</p>}
      </form>
      <button
        className="link"
        onClick={() => {
          setMode(mode === "signIn" ? "signUp" : "signIn");
          setMessage(null);
        }}
      >
        {mode === "signIn"
          ? "はじめての方はこちら（新規登録）"
          : "登録済みの方はこちら（ログイン）"}
      </button>
    </main>
  );
}
