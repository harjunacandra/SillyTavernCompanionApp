import { fetch } from 'expo/fetch';
import { comfyGenerate, comfyWorkflow, substituteComfyWorkflow, uploadImage, type ImageSettings, type ImagineOptions, type StClient } from '@st/core';

export type ImageOptions = ImagineOptions & { width: number; height: number; seed: number };

export function imageDefaults(settings: ImageSettings, preset: ImagineOptions = { mode: 'scene', prompt: '' }): ImageOptions {
  return { ...preset, width: preset.width ?? settings.width, height: preset.height ?? settings.height, seed: preset.seed ?? settings.seed };
}

export function processImagePrompt(prompt: string, minimal: boolean): string {
  const normalized = prompt.normalize('NFD');
  if (minimal) return normalized.replace(/\s+/g, ' ').trim();
  return normalized.replace(/["“]/g, '').replace(/\n/g, ', ')
    .replace(/[^a-zA-Z0-9.,:_(){}<>[\]/\-'|#]+/g, ' ')
    .split(',').map((entry) => entry.trim()).filter(Boolean).join(', ');
}

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJ1sAAAAASUVORK5CYII=';

export async function avatarBase64(client: StClient, path: string | undefined, signal: AbortSignal) {
  if (!path) return PIXEL;
  const response = await fetch(client.url(path), { headers: await client.assetHeaders(), redirect: 'error', signal });
  if (!response.ok) return PIXEL;
  const bytes = new Uint8Array(await response.arrayBuffer());
  let raw = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    raw += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(raw);
}

export async function generateChatImage(
  client: StClient,
  settings: ImageSettings,
  options: ImageOptions,
  prompt: string,
  character: { name: string; avatar: string },
  personaAvatar: string | undefined,
  signal: AbortSignal,
) {
  const template = await comfyWorkflow(client, settings.comfy_workflow, signal);
  const [charAvatar, userAvatar] = await Promise.all([
    template.includes('"%char_avatar%"')
      ? avatarBase64(client, '/characters/' + encodeURIComponent(character.avatar), signal)
      : '',
    template.includes('"%user_avatar%"') && personaAvatar
      ? avatarBase64(client, '/User%20Avatars/' + encodeURIComponent(personaAvatar), signal)
      : PIXEL,
  ]);
  const workflow = substituteComfyWorkflow(template, {
    prompt,
    negative_prompt: [options.negative, settings.negative_prompt].filter(Boolean).join(', '),
    seed: options.seed < 0 ? Math.floor(Math.random() * 2 ** 32) : options.seed,
    width: options.width,
    height: options.height,
    steps: settings.steps,
    denoise: settings.denoising_strength,
    clip_skip: -settings.clip_skip,
    char_avatar: charAvatar,
    user_avatar: userAvatar,
  });
  const image = await comfyGenerate(client, settings.comfy_url, workflow, signal);
  if (signal.aborted) throw new Error('Image generation cancelled');
  return uploadImage(client, image, options.gallery === false ? '' : character.name, 'companion-' + Date.now(), signal);
}
