import type { AtUriString } from '@atproto/lex-schema';
import { comAtproto, orgOkazuDiary } from '@okazu-diary/api';
import { type default as React, useId, useContext } from 'react';
import Skeleton from 'react-loading-skeleton';

import {
  PrimaryProfileContext,
  type PrimaryProfileContextValue,
} from '~/contexts/PrimaryProfileContext';
import {
  useDeferredQueryError,
  type UseDeferredQueryErrorResult,
} from '~/lib/useDeferredQueryError';
import { useRecordQuery, type RecordQueryValue } from '~/queries/record';
import styles from './Material.module.css';
import { TagList } from './TagList';

export interface MaterialProps {
  actor: string;
  record: Omit<comAtproto.repo.strongRef.Main, 'cid'> &
    Partial<Pick<comAtproto.repo.strongRef.Main, 'cid'>>;
}

export default function Material(
  props: MaterialProps | Record<any, never>,
): React.ReactNode {
  if ('actor' in props) {
    const { actor, record: ref } = props;
    const cid = ref.uri.startsWith(`at://${actor}/`) ? undefined : ref.cid;
    return <HydratedMaterial uri={ref.uri} cid={cid} />;
  } else {
    return <MaterialView />;
  }
}

type MaterialQuery = UseDeferredQueryErrorResult<
  RecordQueryValue<typeof orgOkazuDiary.material.external.main>
>;

function HydratedMaterial({
  uri,
  cid,
}: {
  uri: AtUriString;
  cid: string | undefined;
}): React.ReactNode {
  return MaterialView({
    materialQuery: useDeferredQueryError(
      useRecordQuery(orgOkazuDiary.material.external, uri, { cid }),
    ),
  });
}

function MaterialView({
  materialQuery,
}: {
  materialQuery?: MaterialQuery | undefined;
}): React.ReactNode {
  const profileCtx: Partial<PrimaryProfileContextValue> =
    useContext(PrimaryProfileContext) ?? {};

  const tags = materialQuery?.data
    ? materialQuery.data.value.tags
    : [...Array<void>(3)];

  const lang =
    materialQuery?.data?.value.lang ?? profileCtx.query?.data?.lang ?? '';

  const authorNameId = useId();
  const titleId = useId();

  if (materialQuery?.error) {
    return (
      <div className={styles.errorContainer}>
        <p className="error">{String(materialQuery.error)}</p>
        <button
          onClick={() => void materialQuery.refetch()}
          disabled={materialQuery.isFetching}
        >
          Retry
        </button>
      </div>
    );
  } else {
    const content =
      !materialQuery?.isSuccess ||
      materialQuery.data.value.thumb ||
      materialQuery.data.value.title ||
      materialQuery.data.value.description ? (
        <figure lang={lang}>
          {materialQuery?.data?.value ? (
            <>
              {materialQuery.data.value.thumb && (
                <img
                  src={materialQuery.data.value.thumb.url}
                  className={styles.thumb}
                  aria-labelledby={materialQuery.data.value.title && titleId}
                  data-nosnippet="true"
                />
              )}
              {(materialQuery.data.value.author ||
                materialQuery.data.value.title ||
                materialQuery.data.value.description) && (
                <figcaption data-nosnippet="true">
                  {materialQuery.data.value.author && (
                    <a
                      href={materialQuery.data.value.author.uri}
                      className={styles.authorName}
                    >
                      {materialQuery.data.value.author.avatar && (
                        <img
                          src={materialQuery.data.value.author.avatar.image.url}
                          className={styles.authorAvatar}
                          aria-labelledby={
                            materialQuery.data.value.author.name && authorNameId
                          }
                        />
                      )}
                      {materialQuery.data.value.author.name && (
                        <bdi>
                          <strong id={authorNameId}>
                            {materialQuery.data.value.author.name}
                          </strong>
                        </bdi>
                      )}
                    </a>
                  )}
                  {materialQuery.data.value.title && (
                    <h2>
                      <cite id={titleId}>{materialQuery.data.value.title}</cite>
                    </h2>
                  )}
                  {materialQuery.data.value.description && (
                    <p>{materialQuery.data.value?.description}</p>
                  )}
                </figcaption>
              )}
            </>
          ) : (
            <>
              <Skeleton className={styles.thumb} />
              <div style={{ flex: 1 }}>
                <Skeleton count={3} />
              </div>
            </>
          )}
        </figure>
      ) : (
        materialQuery.data.value.uri
      );

    const container = materialQuery?.data?.value.uri ? (
      <a
        href={materialQuery.data.value.uri}
        target="_blank"
        rel="noopener"
        className={styles.material}
      >
        {content}
      </a>
    ) : (
      <div
        className={styles.material}
        aria-busy={!materialQuery || materialQuery.isPending}
      >
        {content}
      </div>
    );

    return (
      <>
        {container}
        {tags?.length ? <TagList tags={tags} entryLang={lang} /> : null}
      </>
    );
  }
}
