import { describe, expect, it } from 'vitest';
import { substituteComfyWorkflow } from './imageGeneration';

describe('substituteComfyWorkflow', () => {
  it('replaces repeated quoted tokens and preserves numeric types', () => {
    expect(substituteComfyWorkflow('{"a":"%seed%","b":["%seed%","%width%"]}', { seed: 42, width: 1024 }))
      .toEqual({ a: 42, b: [42, 1024] });
  });

  it('escapes quotes and newlines and leaves inserted tokens literal', () => {
    const prompt = '"Blue"\n$& %seed%';
    expect(substituteComfyWorkflow('{"prompt":"%prompt%","seed":"%seed%"}', { prompt, seed: 42 }))
      .toEqual({ prompt, seed: 42 });
  });
});
