export const IMAGE_MODES = ['scene', 'last', 'raw_last', 'free', 'face', 'you', 'me', 'background'] as const;
export type ImageMode = (typeof IMAGE_MODES)[number];

export interface ImagineOptions {
  mode: ImageMode;
  prompt: string;
  width?: number;
  height?: number;
  seed?: number;
  negative?: string;
  quiet?: boolean;
  gallery?: boolean;
  extend?: boolean;
  processing?: 'standard' | 'minimal';
  multimodal?: boolean;
}

type ParseResult =
  | { options: ImagineOptions }
  | { error: 'unknownOption' | 'invalidOption' | 'unclosedQuote'; option?: string };

const COMMAND = /^\s*\/(?:imagine|sd|img|image)(?=\s|$)/i;

function tokenize(text: string): string[] | null {
  const tokens: string[] = [];
  let value = '';
  let quote = '';
  let started = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!;
    const next = text[index + 1];
    if (char === '\\' && next && (next === quote || next === '\\' || (!quote && /[\s"']/.test(next)))) {
      value += next;
      started = true;
      index++;
    } else if (quote) {
      if (char === quote) quote = '';
      else value += char;
    } else if ((char === '"' || char === "'") && (!value || (value.startsWith('--') && value.endsWith('=')))) {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started) tokens.push(value);
      value = '';
      started = false;
    } else {
      value += char;
      started = true;
    }
  }
  if (quote) return null;
  if (started) tokens.push(value);
  return tokens;
}

export function parseImagine(input: string): ParseResult | null {
  if (!COMMAND.test(input)) return null;
  const tokens = tokenize(input.replace(COMMAND, ''));
  if (!tokens) return { error: 'unclosedQuote' };
  const options: ImagineOptions = { mode: 'scene', prompt: '' };
  const words: string[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (!token.startsWith('--')) {
      words.push(token);
      continue;
    }
    const separator = token.indexOf('=');
    const option = separator < 0 ? token : token.slice(0, separator);
    const attached = separator < 0 ? undefined : token.slice(separator + 1);
    const invalid = { error: 'invalidOption', option } as const;
    switch (option) {
      case '--quiet':
      case '--gallery':
      case '--extend':
      case '--multimodal': {
        const key = option.slice(2) as 'quiet' | 'gallery' | 'extend' | 'multimodal';
        const next = tokens[index + 1];
        const value = attached ?? (next === 'true' || next === 'false' ? tokens[++index] : 'true');
        if (value !== 'true' && value !== 'false') return invalid;
        options[key] = value === 'true';
        break;
      }
      case '--width':
      case '--height':
      case '--seed': {
        const value = attached ?? tokens[++index];
        const number = Number(value);
        if (!value || !/^-?\d+$/.test(value) || !Number.isSafeInteger(number) || number < (option === '--seed' ? -1 : 1)) return invalid;
        options[option === '--width' ? 'width' : option === '--height' ? 'height' : 'seed'] = number;
        break;
      }
      case '--negative': {
        const value = attached ?? tokens[++index];
        if (value === undefined || (attached === undefined && value.startsWith('--'))) return invalid;
        options.negative = value;
        break;
      }
      case '--processing': {
        const value = attached ?? tokens[++index];
        if (value !== 'standard' && value !== 'minimal') return invalid;
        options.processing = value;
        break;
      }
      default:
        return { error: 'unknownOption', option };
    }
  }

  if (words.length) {
    const mode = words[0]!.toLowerCase();
    if (IMAGE_MODES.includes(mode as ImageMode)) {
      options.mode = mode as ImageMode;
      words.shift();
    } else {
      options.mode = 'free';
    }
    options.prompt = words.join(' ');
  }
  if (options.mode === 'free' && !options.prompt) return { error: 'invalidOption', option: 'free' };
  return { options };
}
