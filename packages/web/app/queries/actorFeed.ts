import {
  Client,
  type AtIdentifierString,
  type ListOptions,
} from '@atproto/lex-client';
import { orgOkazuDiary } from '@okazu-diary/api';
import {
  keepPreviousData,
  queryOptions,
  useQuery,
  type DefaultError,
  type UseQueryResult,
} from '@tanstack/react-query';

import { retryXrpc } from '~/lib/query';
import { didQueryOptions } from './did';

export type UseActorFeedQueryResult = UseQueryResult<ActorFeedQueryValue>;

export interface ActorFeedQueryValue {
  items: {
    uri: string;
    cid: string;
    value: orgOkazuDiary.feed.entry.Main;
  }[];
  next: string | undefined;
}

export interface ActorFeedQueryOptions {
  cursor?: string | null | undefined;
  reverse?: boolean | undefined;
}

export function useActorFeedQuery(
  did: AtIdentifierString | undefined,
  opts?: ActorFeedQueryOptions,
): UseActorFeedQueryResult {
  return useQuery(actorFeedQueryOptions(did, opts));
}

// The return type of `queryOptions` is hard to name.
// eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
export function actorFeedQueryOptions(
  did: AtIdentifierString | undefined,
  opts?: ActorFeedQueryOptions,
) {
  let { cursor, reverse } = opts ?? {};
  // Normalize the query key.
  cursor ??= '';
  reverse ??= false;

  return queryOptions({
    enabled: !!did,
    queryKey: ['org.okazu-diary.feed.entry', did, cursor, reverse] as const,
    placeholderData: keepPreviousData,
    async queryFn({
      client: queryClient,
      queryKey: [_key, did_, cursor, reverse],
      signal,
    }) {
      const did = did_!;

      const pds = (await queryClient.query(didQueryOptions(did))).pds;

      const client = new Client({ service: pds });

      const params: ListOptions = {
        repo: did,
        signal,
      };
      if (cursor) {
        params.cursor = cursor;
      }
      if (reverse) {
        params.reverse = reverse;
      }
      const res = await client.list(orgOkazuDiary.feed.entry, params);

      const items = res.records.map((r) => {
        const result = orgOkazuDiary.feed.entry.main.safeValidate(r.value);
        if (!result.success) {
          throw result.error;
        }
        return { uri: r.uri, cid: r.cid, value: result.value };
      });
      if (reverse) {
        items.reverse();
      }

      return {
        items,
        next: res.cursor,
      };
    },
    retry: retryXrpc<DefaultError>,
    staleTime: 1000 * 60,
  });
}
