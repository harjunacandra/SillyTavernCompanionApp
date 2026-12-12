import { requireOptionalNativeModule } from 'expo-modules-core';

interface GenerationServiceNativeModule {
  /** Start (or refresh) the foreground service that keeps the process alive while generating. */
  start(text: string): boolean;
  /** Stop the foreground service. Safe to call when it is not running. */
  stop(): void;
}

const GenerationService = requireOptionalNativeModule<GenerationServiceNativeModule>('GenerationService');

/**
 * Android freezes backgrounded apps (cached-app freezer) seconds after the user leaves the
 * app, which stalls the SSE response body and cuts the reply off mid-stream. A foreground
 * service keeps the process out of the cached state, so the JS stream reader keeps running
 * and the reply finishes while the user is in another app.
 *
 * No-op when the native module is unavailable (iOS, Expo Go, tests).
 * @param text Notification body shown while the service runs.
 * @returns whether the service was started.
 */
export function startGenerationService(text: string): boolean {
  if (!GenerationService) return false;
  try {
    return GenerationService.start(text);
  } catch {
    return false;
  }
}

/** Stop the foreground service started by {@link startGenerationService}. */
export function stopGenerationService(): void {
  if (!GenerationService) return;
  try {
    GenerationService.stop();
  } catch {
    // ignore - service may already be gone
  }
}
