import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { functionErrorCode, PLAN_LIMITS, startOfMonthJst, type Plan } from '../lib/plan';
import { colors, common } from './styles';

type Entry = {
  id: string;
  body: string;
  ai_comment: string | null;
  created_at: string;
};

const ERROR_MESSAGES: Record<string, string> = {
  limit_reached: '今月の AI コメントの回数を使い切りました。',
  ai_failed: 'AI のコメントを作れませんでした。時間をおいてもう一度お試しください。',
};

type DiaryData = { entries: Entry[]; plan: Plan; used: number };

async function fetchDiary(): Promise<DiaryData> {
  const [entriesRes, profileRes, usageRes] = await Promise.all([
    supabase
      .from('entries')
      .select('id, body, ai_comment, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('profiles').select('plan').single(),
    supabase
      .from('ai_usage')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', startOfMonthJst()),
  ]);
  return {
    entries: entriesRes.data ?? [],
    plan: profileRes.data?.plan === 'pro' ? 'pro' : 'free',
    used: usageRes.count ?? 0,
  };
}

export default function DiaryScreen({ session }: { session: Session }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [body, setBody] = useState('');
  const [plan, setPlan] = useState<Plan>('free');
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

  async function handleSave() {
    if (!body.trim()) return;
    setSaving(true);
    setMessage(null);
    const { data, error } = await supabase
      .from('entries')
      .insert({ body: body.trim(), user_id: session.user.id })
      .select('id')
      .single();
    if (error || !data) {
      setMessage('保存できませんでした。');
      setSaving(false);
      return;
    }
    setBody('');
    if (used < limit) {
      const res = await supabase.functions.invoke('ai-comment', { body: { entryId: data.id } });
      if (res.error) {
        const code = await functionErrorCode(res.error);
        setMessage(ERROR_MESSAGES[code] ?? 'エラーが起きました。');
      }
    } else {
      setMessage(ERROR_MESSAGES.limit_reached);
    }
    await load();
    setSaving(false);
  }

  // 決済は Stripe のページをブラウザで開く。閉じて戻ってきたらプランを読み直す
  async function openBilling(fn: 'create-checkout' | 'create-portal') {
    const { data, error } = await supabase.functions.invoke(fn);
    if (error || !data?.url) {
      setMessage('決済ページを開けませんでした。');
      return;
    }
    await WebBrowser.openBrowserAsync(data.url);
    await load();
  }

  return (
    <View style={common.container}>
      <View style={styles.header}>
        <Text style={common.title}>ひとこと日記</Text>
        <Pressable onPress={() => supabase.auth.signOut()}>
          <Text style={styles.link}>ログアウト</Text>
        </Pressable>
      </View>

      <View style={common.card}>
        <Text>
          {plan === 'pro' ? '有料プラン' : '無料プラン'}：今月の AI コメント {used} / {limit} 回
        </Text>
        {plan === 'free' ? (
          <Pressable style={common.button} onPress={() => openBilling('create-checkout')}>
            <Text style={common.buttonText}>有料プランに入る（月500円・月100回）</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => openBilling('create-portal')}>
            <Text style={styles.link}>プランの管理・解約</Text>
          </Pressable>
        )}
      </View>

      <View style={common.card}>
        <TextInput
          style={[common.input, styles.textarea]}
          value={body}
          onChangeText={setBody}
          placeholder="今日はどんな日でしたか？"
          multiline
          maxLength={2000}
        />
        <Pressable
          style={[common.button, (saving || !body.trim()) && common.disabled]}
          onPress={handleSave}
          disabled={saving || !body.trim()}
        >
          <Text style={common.buttonText}>{saving ? '保存中…' : '保存する'}</Text>
        </Pressable>
        {message && <Text style={common.message}>{message}</Text>}
      </View>

      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={common.card}>
            <Text style={styles.date}>{new Date(item.created_at).toLocaleString('ja-JP')}</Text>
            <Text>{item.body}</Text>
            {item.ai_comment && <Text style={styles.comment}>AI：{item.ai_comment}</Text>}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: colors.primary, textDecorationLine: 'underline' },
  textarea: { minHeight: 100, textAlignVertical: 'top' },
  date: { fontSize: 12, color: colors.muted },
  comment: { backgroundColor: colors.commentBg, borderRadius: 8, padding: 8 },
});
