import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { fingerprintVersion, StClient, type DiscoveredInstance } from '@st/core';
import { fetchLike } from '@/lib/expoFetch';
import { useConnection } from '@/stores/connectionStore';
import { useServers } from '@/stores/serversStore';
import { AppText, Button, Field } from '@/components/ui';
import { colors } from '@/theme/tokens';
import { haptics } from '@/theme/haptics';

export default function ManualScreen() {
  const { t } = useTranslation();
  const connect = useConnection((s) => s.connect);
  const upsertServer = useServers((s) => s.upsert);
  const [host, setHost] = useState('');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      const input = host.trim();
      if (!input) throw new Error('Enter your SillyTavern server URL.');
      const url = new URL(input.includes('://') ? input : `https://${input}`);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
        throw new Error('Enter an HTTP or HTTPS server URL without credentials, query, or fragment.');
      }
      const credentials = user.trim() ? { username: user.trim(), password: pass } : undefined;
      if (credentials && url.protocol !== 'https:') {
        throw new Error('Use an HTTPS server URL to sign in with your SillyTavern account.');
      }
      if (!!credentials !== !!pass) throw new Error('Enter both the username and password.');
      const baseUrl = url.href.replace(/\/+$/, '');
      const ip = url.hostname;
      const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
      const instance: DiscoveredInstance = { baseUrl, ip, port, version: '', source: 'manual' };
      const client = new StClient({ baseUrl, fetchImpl: fetchLike, sessionAuth: credentials });
      const version = await client.get('/version');
      if (!version.ok) throw new Error('Check the server URL and enter your SillyTavern account.');
      if (!fingerprintVersion(version.data).isSillyTavern) throw new Error('The URL did not identify a SillyTavern server.');
      await upsertServer(
        { id: baseUrl, label: url.host, baseUrl, ip, port, hasAuth: !!credentials, authMode: 'session' },
        credentials ? { user: credentials.username, pass: credentials.password } : undefined,
      );
      connect(instance, credentials, 'session', client);
      haptics.success();
      router.replace('/(tabs)/chats');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('onboarding.connectionFailed'));
      haptics.error();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: t('onboarding.manualTitle'), headerShown: true }} />
      <KeyboardAwareScrollView
        bottomOffset={20}
        contentContainerStyle={{ padding: 20, gap: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        <AppText variant="body" color="muted">
          {t('onboarding.manualDescription')}
        </AppText>

        <Field
          label="SillyTavern server URL"
          accessibilityLabel="SillyTavern server URL"
          value={host}
          onChangeText={setHost}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://sillytavern.example.com"
        />
        <Field
          label={t('onboarding.username')}
          accessibilityLabel={t('onboarding.username')}
          value={user}
          onChangeText={setUser}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          placeholder="-"
        />
        <Field
          label={t('onboarding.password')}
          accessibilityLabel={t('onboarding.password')}
          value={pass}
          onChangeText={setPass}
          password
          autoCapitalize="none"
          textContentType="password"
          placeholder="-"
          error={error ?? undefined}
        />

        <View className="mt-2">
          <Button label={t('onboarding.connect')} leftIcon="link" loading={busy} onPress={onConnect} />
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}
