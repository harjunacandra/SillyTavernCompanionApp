import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      // Refetch stale screens when the app comes back to the foreground: cards edited in
      // SillyTavern on another device otherwise stay stale for the rest of the session.
      refetchOnWindowFocus: true,
    },
  },
});
