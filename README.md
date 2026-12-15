# ひとこと日記

日記を書いて保存すると、AI（OpenAI）が一言コメントを返してくれるアプリ。
無料は AI コメント月5回、有料プラン（Stripe サブスク・月500円）は月100回。

## 構成

```
web/       Web 版（Next.js）
mobile/    スマホ版（Expo / React Native）
supabase/  データベース（migrations）とサーバー処理（Edge Functions）
```

- ログイン：Supabase Auth（メールアドレス＋パスワード）
- 日記：Supabase の `entries` テーブル（RLS で本人だけが読み書き）
- AI コメント・回数制限：Edge Function `ai-comment`（OpenAI のキーはここだけで使う）
- 課金：Edge Function `create-checkout` / `create-portal` / `stripe-webhook`
- Web とスマホは同じ Supabase と Edge Functions を呼ぶ

月の回数は日本時間の毎月1日 0:00 でリセットされる。

## 秘密の値の置き場所

| ファイル | 中身 | どこで使うか |
|---|---|---|
| `supabase/functions/.env` | OpenAI のキー、Stripe のシークレットキー・Webhook シークレット・Price ID、APP_URL | サーバー側（Edge Functions）だけ |
| `web/.env.local` | Supabase の URL と anon key | ブラウザに配られる（公開してよい値） |
| `mobile/.env` | Supabase の URL と anon key | アプリに埋め込まれる（公開してよい値） |

それぞれ同じ場所の `.env.example` をコピーして値を入れる。`.env` 系は Git に入らない。
`SUPABASE_SERVICE_ROLE_KEY` は Supabase が Edge Functions に自動で渡すので、どこにも書かない。

## セットアップ

1. Supabase のプロジェクトを作り、`supabase link` → `supabase db push` でテーブルを作る
2. Stripe で月500円の定期価格（Price）を作り、Price ID を控える
3. `supabase/functions/.env` に値を入れて `supabase secrets set --env-file supabase/functions/.env`
4. `supabase functions deploy`（`stripe-webhook` は config.toml で JWT 検証を外してある）
5. Stripe の Webhook の送り先に `https://<project>.supabase.co/functions/v1/stripe-webhook` を登録し、
   `checkout.session.completed` / `customer.subscription.updated` / `customer.subscription.deleted` を選ぶ
6. Web：`cd web && npm install && npm run dev`
7. スマホ：`cd mobile && npm install && npx expo start`
