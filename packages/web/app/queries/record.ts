import {
  Client,
  type CreateOptions,
  type CreateOutput,
  type GetOutput,
  type XrpcRequestParams,
} from '@atproto/lex-client';
import {
  getMain,
  type Infer,
  type Main,
  type RecordSchema,
} from '@atproto/lex-schema';
import {
  AtUri,
  type AtIdentifierString,
  type AtUriString,
} from '@atproto/syntax';
import { comAtproto } from '@okazu-diary/api';
import {
  queryOptions,
  useMutation,
  useQuery,
  type DefaultError,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import type { AuthenticatedClient } from '~/contexts/AuthenticationContext';
import { retryXrpc } from '~/lib/query';
import { didQueryOptions } from './did';
import { actorFeedQueryOptions } from './actorFeed';

export type UseRecordQueryResult<T extends RecordSchema> = UseQueryResult<
  RecordQueryValue<T>
>;

export type RecordQueryValue<T extends RecordSchema> = GetOutput<T>;

export interface RecordQueryOptions {
  cid?: string | undefined;
}

export function useRecordQuery<const T extends RecordSchema>(
  ns: Main<T>,
  uri: AtUriString | null | undefined,
  opts?: RecordQueryOptions,
): UseRecordQueryResult<T>;
export function useRecordQuery<const T extends RecordSchema>(
  ns: Main<T>,
  repo: AtIdentifierString | null | undefined,
  rkey: string | null,
  opts?: RecordQueryOptions,
): UseRecordQueryResult<T>;
export function useRecordQuery<const T extends RecordSchema>(
  ns: Main<T>,
  repoOrUri: AtUriString | AtIdentifierString | null | undefined,
  rkeyOrOpts?: string | null | RecordQueryOptions,
  opts?: RecordQueryOptions,
): UseRecordQueryResult<T> {
  return useQuery(recordQueryOptionsImpl(ns, repoOrUri, rkeyOrOpts, opts));
}

export function recordQueryOptions<const T extends RecordSchema>(
  ns: Main<T>,
  uri: AtUriString | null | undefined,
  opts?: RecordQueryOptions,
): ReturnType<typeof recordQueryOptionsImpl>;
export function recordQueryOptions<const T extends RecordSchema>(
  ns: Main<T>,
  repo: AtIdentifierString | null | undefined,
  rkey: string | null,
  opts?: RecordQueryOptions,
): ReturnType<typeof recordQueryOptionsImpl>;
export function recordQueryOptions<const T extends RecordSchema>(
  ns: Main<T>,
  repoOrUri: AtUriString | AtIdentifierString | null | undefined,
  rkeyOrOpts?: string | null | RecordQueryOptions,
  opts?: RecordQueryOptions,
): ReturnType<typeof recordQueryOptionsImpl> {
  return recordQueryOptionsImpl(ns, repoOrUri, rkeyOrOpts, opts);
}

function recordQueryOptionsImpl<const T extends RecordSchema>(
  ns: Main<T>,
  repoOrUri: AtUriString | AtIdentifierString | null | undefined,
  rkeyOrOpts?: string | null | RecordQueryOptions,
  opts?: RecordQueryOptions,
) {
  const schema = getMain(ns);

  let repo: AtIdentifierString | null | undefined,
    rkey: string | null | undefined,
    uriStr,
    uri: AtUri | undefined,
    error: unknown;
  if (rkeyOrOpts === null || typeof rkeyOrOpts === 'string') {
    repo = repoOrUri as Exclude<typeof repoOrUri, AtUriString>;
    rkey = rkeyOrOpts;
    uriStr = `at://${repo}/${schema.$type}/${rkey}`;
  } else {
    uriStr = repoOrUri;
    if (uriStr) {
      try {
        uri = new AtUri(uriStr);
        if (uri.collection !== schema.$type) {
          error = new Error(
            `Expected a ${schema.$type} URI, got ${uri.collection || 'no collection'}`,
          );
        } else {
          repo = uri.host;
          rkey = uri.rkey;
        }
      } catch (e) {
        error = e;
      }
    }
    opts = rkeyOrOpts;
  }
  const cid = opts?.cid;

  // `uriStr` corresponds to `[repo, collection, rkey, error]`.
  // eslint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    enabled: !!(rkey || uriStr),
    queryKey: [uriStr, cid] as const,
    queryFn: async ({ client: queryClient, queryKey: [_uri, cid], signal }) => {
      const pds = (await queryClient.query(didQueryOptions(repo))).pds;

      if (error !== undefined) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw error;
      }
      // `repo`, `collection` and `rkey` is initialized now as the only case where they are
      // uninit is failure of `AtUri` ctor, in which case `error` is initialized (unless the ctor
      // were so silly to throw `undefined`).

      const client = new Client({ service: pds });

      schema.keySchema.validate(rkey);
      const params: XrpcRequestParams<typeof comAtproto.repo.getRecord.main> = {
        repo: repo!,
        collection: schema.$type,
        rkey: rkey!,
      };
      if (cid) {
        params.cid = cid;
      }

      const response = await client.xrpc(comAtproto.repo.getRecord, {
        params,
        signal,
      });
      const value = schema.validate(response.body.value);
      return { ...response.body, value };
    },
    retry: retryXrpc<DefaultError>,
    staleTime: 1000 * 60,
  });
}

export type RecordMutationFunctionArgument<T extends RecordSchema> = {
  value: Omit<Infer<T>, '$type'>;
} & (object extends CreateOptions<T>
  ? { opts?: CreateOptions<T> }
  : { opts: CreateOptions<T> });

export type UseRecordMutationResult<T extends RecordSchema> = UseMutationResult<
  CreateOutput,
  DefaultError,
  RecordMutationFunctionArgument<T>
>;

export function useRecordMutation<const T extends RecordSchema>(
  client: AuthenticatedClient,
  ns: Main<T>,
): UseRecordMutationResult<T> {
  const schema = getMain(ns);

  return useMutation({
    mutationFn({ value, opts }) {
      return opts
        ? client.create(schema, value, opts)
        : client.create(schema as any, value);
    },
    onSuccess(output, args, _result, { client: queryClient }) {
      const rkey = new AtUri(output.uri).rkey;
      const data = {
        uri: output.uri,
        cid: output.cid,
        value: {
          $type: schema.$type,
          ...args.value,
        },
      } satisfies RecordQueryValue<T>;

      queryClient.setQueryData(
        recordQueryOptions(schema, client.did, rkey).queryKey,
        data,
      );
      if (output.cid) {
        queryClient.setQueryData(
          recordQueryOptions(schema, client.did, rkey, { cid: output.cid })
            .queryKey,
          data,
        );
      }

      // Not trying to update existing cache as it's unclear where to insert the new data, because:
      // - The `datetime` of the new record is not necessarily the latest date, and
      // - Some PDS implementations may list records in different ordering.
      return queryClient.invalidateQueries(actorFeedQueryOptions(client.did));
    },
  });
}
