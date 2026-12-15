-- ひとこと日記：初期スキーマ

-- プロフィール（プランと Stripe の紐づけ）
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 本人は読むだけ。plan などの書き換えは Edge Function（service role）だけが行う
create policy "profiles: 本人のみ参照"
  on public.profiles for select
  using (auth.uid() = id);

-- 新規ユーザー登録時にプロフィールを作る
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 日記
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  ai_comment text,
  ai_commented_at timestamptz,
  created_at timestamptz not null default now()
);

create index entries_user_created_idx on public.entries (user_id, created_at desc);

alter table public.entries enable row level security;

create policy "entries: 本人のみ参照"
  on public.entries for select
  using (auth.uid() = user_id);

create policy "entries: 本人のみ作成"
  on public.entries for insert
  with check (auth.uid() = user_id);

create policy "entries: 本人のみ削除"
  on public.entries for delete
  using (auth.uid() = user_id);

-- AI コメントの利用記録（月ごとの回数制限に使う。日記を消しても回数は減らない）
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_id uuid references public.entries (id) on delete set null,
  created_at timestamptz not null default now()
);

create index ai_usage_user_created_idx on public.ai_usage (user_id, created_at);

alter table public.ai_usage enable row level security;

create policy "ai_usage: 本人のみ参照"
  on public.ai_usage for select
  using (auth.uid() = user_id);
