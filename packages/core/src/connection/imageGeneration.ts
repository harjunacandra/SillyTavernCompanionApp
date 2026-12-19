import type { StClient } from './StClient';

type Workflow = Record<string, unknown>;
type WorkflowValue = string | number;

export function substituteComfyWorkflow(template: string, values: Record<string, WorkflowValue>): Workflow {
  const substituted = template.replace(/"%([a-z_]+)%"/g, (match, token: string) =>
    Object.hasOwn(values, token) ? JSON.stringify(values[token]) : match,
  );
  return parseWorkflow(substituted);
}

function parseWorkflow(text: string): Workflow {
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid ComfyUI workflow');
  }
  return parsed as Workflow;
}

export async function comfyWorkflows(client: StClient, signal?: AbortSignal): Promise<string[]> {
  const response = await client.post<string[]>('/api/sd/comfy/workflows', {}, { signal });
  if (!response.ok || !Array.isArray(response.data)) throw new Error('Could not list ComfyUI workflows');
  return response.data;
}

export async function comfyWorkflow(client: StClient, name: string, signal?: AbortSignal): Promise<string> {
  const response = await client.post<unknown>('/api/sd/comfy/workflow', { file_name: name }, { signal });
  if (!response.ok || typeof response.data !== 'string') throw new Error('Could not load ComfyUI workflow');
  parseWorkflow(response.data);
  return response.data;
}

export async function comfyGenerate(client: StClient, url: string, workflow: Workflow, signal?: AbortSignal) {
  const response = await client.post<{ format: string; data: string }>(
    '/api/sd/comfy/generate', { url, prompt: JSON.stringify({ prompt: workflow }) }, { signal },
  );
  if (!response.ok || !response.data?.format || !response.data.data) throw new Error('ComfyUI generation failed');
  return response.data;
}

export async function uploadImage(
  client: StClient,
  image: { format: string; data: string },
  characterName: string,
  filename: string,
  signal?: AbortSignal,
): Promise<string> {
  const response = await client.post<{ path: string }>(
    '/api/images/upload', { image: image.data, format: image.format, ch_name: characterName, filename }, { signal },
  );
  if (!response.ok || !response.data?.path) throw new Error('Could not upload generated image');
  return response.data.path;
}

export interface ImageSettings {
  comfy_url: string;
  comfy_workflow: string;
  width: number;
  height: number;
  steps: number;
  negative_prompt: string;
  seed: number;
  denoising_strength: number;
  clip_skip: number;
  prompts: Record<number, string>;
  multimodal_captioning: boolean;
  minimal_prompt_processing: boolean;
}

export function readImageSettings(settings: Record<string, unknown>): ImageSettings | null {
  const extensions = settings.extension_settings as { sd?: Partial<ImageSettings> } | undefined;
  const sd = extensions?.sd;
  if (!sd?.comfy_url || !sd.comfy_workflow) return null;
  return {
    comfy_url: sd.comfy_url,
    comfy_workflow: sd.comfy_workflow,
    width: sd.width ?? 512,
    height: sd.height ?? 512,
    steps: sd.steps ?? 20,
    negative_prompt: sd.negative_prompt ?? '',
    seed: sd.seed ?? -1,
    denoising_strength: sd.denoising_strength ?? 1,
    clip_skip: sd.clip_skip ?? 1,
    prompts: sd.prompts ?? {},
    multimodal_captioning: sd.multimodal_captioning ?? false,
    minimal_prompt_processing: sd.minimal_prompt_processing ?? false,
  };
}
