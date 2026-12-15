import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { colors, common } from './styles';

export default function AuthScreen() {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setLoading(true);
    setMessage(null);
    if (mode === 'signIn') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage('ログインできませんでした。入力を確かめてください。');
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setMessage(error.message);
      else if (!data.session)
        setMessage('確認メールを送りました。メールのリンクを開いてからログインしてください。');
    }
    setLoading(false);
  }

  return (
    <View style={common.container}>
      <Text style={common.title}>ひとこと日記</Text>
      <View style={common.card}>
        <Text>メールアドレス</Text>
        <TextInput
          style={common.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Text>パスワード</Text>
        <TextInput
          style={common.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />
        <Pressable
          style={[common.button, loading && common.disabled]}
          onPress={handleSubmit}
          disabled={loading || !email || !password}
        >
          <Text style={common.buttonText}>{mode === 'signIn' ? 'ログイン' : '新規登録'}</Text>
        </Pressable>
        {message && <Text style={common.message}>{message}</Text>}
      </View>
      <Pressable
        onPress={() => {
          setMode(mode === 'signIn' ? 'signUp' : 'signIn');
          setMessage(null);
        }}
      >
        <Text style={styles.link}>
          {mode === 'signIn' ? 'はじめての方はこちら（新規登録）' : '登録済みの方はこちら（ログイン）'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, textDecorationLine: 'underline', marginTop: 8 },
});
