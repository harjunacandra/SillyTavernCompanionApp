import { describe, expect, it } from 'vitest';
import { IMAGE_MODES, parseImagine } from './imagine';

describe('parseImagine', () => {
  it.each(IMAGE_MODES.filter((mode) => mode !== 'free'))('recognizes the %s mode', (mode) => {
    expect(parseImagine('/imagine ' + mode)).toEqual({ options: { mode, prompt: '' } });
  });

  it('defaults to scene and only recognizes a command as the first token', () => {
    expect(parseImagine('  /img')).toEqual({ options: { mode: 'scene', prompt: '' } });
    expect(parseImagine('please /imagine a fox')).toBeNull();
    expect(parseImagine('/imagined a fox')).toBeNull();
  });

  it('parses quoted text, options and lone apostrophes', () => {
    expect(parseImagine('/sd --seed 42 --width=1024 --height 768 --negative "bad lighting" --quiet --gallery=false --extend --processing minimal --multimodal fox\'s "blue nose"'))
      .toEqual({ options: { mode: 'free', prompt: "fox's blue nose", seed: 42, width: 1024, height: 768, negative: 'bad lighting', quiet: true, gallery: false, extend: true, processing: 'minimal', multimodal: true } });
    expect(parseImagine('/image free "a \\"blue\\" room"'))
      .toEqual({ options: { mode: 'free', prompt: 'a "blue" room' } });
  });

  it('reports unknown options and malformed input', () => {
    expect(parseImagine('/imagine --weird scene')).toEqual({ error: 'unknownOption', option: '--weird' });
    expect(parseImagine('/imagine --negative --quiet')).toEqual({ error: 'invalidOption', option: '--negative' });
    expect(parseImagine('/imagine --seed 1.2')).toEqual({ error: 'invalidOption', option: '--seed' });
    expect(parseImagine('/imagine "a landscape')).toEqual({ error: 'unclosedQuote' });
  });
});
