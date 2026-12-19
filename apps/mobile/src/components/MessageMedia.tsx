import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { StClient, StMessageExtra } from '@st/core';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { useConnection } from '@/stores/connectionStore';

type MediaSource = { uri: string; headers?: Record<string, string> };

function MessageImage({ url, label, client, open }: {
  url: string;
  label: string;
  client: StClient | null;
  open: (source: MediaSource) => void;
}) {
  const [source, setSource] = useState<MediaSource>();
  const [ratio, setRatio] = useState(1);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (/^data:image\//i.test(url)) return { uri: url };
      if (!client) return undefined;
      const root = new URL(client.baseUrl + '/');
      const target = new URL(url.replace(/^\/+/, ''), root);
      if (!/^https?:$/.test(target.protocol)) return undefined;
      const isLocal = target.origin === root.origin && target.pathname.startsWith(root.pathname);
      return isLocal
        ? { uri: target.href, headers: await client.assetHeaders() }
        : { uri: target.href };
    };
    setSource(undefined);
    void load().then((value) => { if (active) setSource(value); }).catch(() => {});
    return () => { active = false; };
  }, [client, url]);

  if (!source) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => open(source)}>
      <Image
        source={source}
        resizeMode="contain"
        style={{ width: '100%', minWidth: 160, maxHeight: 360, aspectRatio: ratio, borderRadius: 12 }}
        onLoad={({ nativeEvent: { source: { width, height } } }) => {
          if (width > 0 && height > 0) setRatio(width / height);
        }}
      />
    </Pressable>
  );
}

/** SillyTavern galleries and legacy vision attachments share the fullscreen viewer. */
export function MessageMedia({ extra }: { extra?: StMessageExtra }) {
  const { t } = useTranslation();
  const client = useConnection((s) => s.client);
  const [viewer, setViewer] = useState<MediaSource>();
  const gallery = Array.isArray(extra?.media) ? extra.media : [];
  const images = gallery.filter((item) => item?.type === 'image' && typeof item.url === 'string' && !!item.url);
  if (extra?.image && !images.some((item) => item.url === extra.image)) {
    images.unshift({ type: 'image', url: extra.image });
  }
  if (images.length === 0) return null;
  return (
    <View className="mt-2 gap-2">
      {images.map((item, index) => (
        <MessageImage
          key={index + ':' + item.url}
          url={item.url}
          label={item.title || t('chat.openMessageImage', { number: index + 1 })}
          client={client}
          open={setViewer}
        />
      ))}
      {viewer ? (
        <ImageViewerModal visible uri={viewer.uri} headers={viewer.headers} onClose={() => setViewer(undefined)} />
      ) : null}
    </View>
  );
}
