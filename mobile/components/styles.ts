import { StyleSheet } from 'react-native';

export const colors = {
  background: '#f6f5f2',
  primary: '#3b6e5c',
  text: '#222',
  muted: '#888',
  error: '#b03a2e',
  commentBg: '#eef5f1',
};

export const common = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 16, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 16, color: colors.text },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16 },
  disabled: { opacity: 0.5 },
  message: { color: colors.error },
});
