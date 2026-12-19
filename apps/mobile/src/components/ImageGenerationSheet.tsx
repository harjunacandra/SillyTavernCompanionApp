import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IMAGE_MODES, type ImageMode } from '@st/core';
import type { ImageOptions } from '@/lib/imageGeneration';
import { AppText, Button, Field, Sheet } from './ui';

export function ImageGenerationSheet({ preset, onClose, onGenerate }: {
  preset: ImageOptions;
  onClose: () => void;
  onGenerate: (options: ImageOptions) => void;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<ImageMode>(preset.mode);
  const [prompt, setPrompt] = useState(preset.prompt);
  const [width, setWidth] = useState(String(preset.width));
  const [height, setHeight] = useState(String(preset.height));
  const [seed, setSeed] = useState(String(preset.seed));
  const options = { ...preset, mode, prompt: prompt.trim(), width: Number(width), height: Number(height), seed: Number(seed) };
  const valid = /^\d+$/.test(width) && /^\d+$/.test(height) && /^-?\d+$/.test(seed)
    && [options.width, options.height, options.seed].every(Number.isSafeInteger)
    && options.width > 0 && options.height > 0 && options.seed >= -1
    && (mode !== 'free' || !!options.prompt);

  return (
    <Sheet visible onClose={onClose} title={t('imageGeneration.title')}>
      <AppText variant="label">{t('imageGeneration.mode')}</AppText>
      <View className="flex-row flex-wrap gap-2">
        {IMAGE_MODES.map((value) => (
          <Button key={value} label={t('imageGeneration.modes.' + value)} fullWidth={false}
            variant={mode === value ? 'primary' : 'secondary'} onPress={() => setMode(value)} />
        ))}
      </View>
      <Field label={t('imageGeneration.prompt')} value={prompt} onChangeText={setPrompt} />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Field label={t('imageGeneration.width')} value={width} onChangeText={setWidth} keyboardType="numeric" />
        </View>
        <View className="flex-1">
          <Field label={t('imageGeneration.height')} value={height} onChangeText={setHeight} keyboardType="numeric" />
        </View>
      </View>
      <Field label={t('imageGeneration.seed')} value={seed} onChangeText={setSeed} keyboardType="numbers-and-punctuation" />
      <Button label={t('imageGeneration.generate')} disabled={!valid} onPress={() => onGenerate(options)} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}
