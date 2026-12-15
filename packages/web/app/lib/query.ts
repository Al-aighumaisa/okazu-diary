import { XrpcError } from '@atproto/lex-client';
import { environmentManager, type DefaultError } from '@tanstack/react-query';

export function retryXrpc<TError = DefaultError>(
  failureCount: number,
  error: TError,
): boolean {
  return (
    failureCount < (environmentManager.isServer() ? 0 : 3) &&
    error instanceof XrpcError &&
    error.shouldRetry()
  );
}
