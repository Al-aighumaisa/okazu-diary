import { type comAtproto, orgOkazuDiary } from '@okazu-diary/api';
import { type default as React, useContext } from 'react';
import Skeleton from 'react-loading-skeleton';
import { Link } from 'react-router';

import {
  PrimaryProfileContext,
  type PrimaryProfileContextValue,
} from '~/contexts/PrimaryProfileContext';
import { useDelayedInView } from '~/lib/useDelayedInView';
import Material from './Material';
import styles from './Entry.module.css';
import { TagList } from './TagList';

interface EntryProps {
  actor: string;
  record: orgOkazuDiary.feed.entry.Main;
  url: string;
}

export default function Entry(props: EntryProps): React.ReactNode;
export default function Entry(): React.ReactNode;
export default function Entry({
  actor,
  record,
  url,
}: Partial<EntryProps> = {}): React.ReactNode {
  const profileCtx: Partial<PrimaryProfileContextValue> =
    useContext(PrimaryProfileContext) ?? {};

  const datetime = record?.datetime;

  const visibility = record?.visibility;
  const unlisted = visibility && visibility !== 'public';

  const lang = record?.lang ?? profileCtx.query?.data?.lang ?? '';

  return (
    <>
      {unlisted && <meta name="robots" content="noindex" />}
      <div className={styles.container}>
        <header>
          {unlisted && <span className={styles.unlisted}>Unlisted</span>}
          {datetime ? (
            <Link to={url!} className={styles.datetimeAnchor}>
              <time dateTime={datetime}>{datetime}</time>
            </Link>
          ) : (
            <Skeleton style={{ inlineSize: '13em' }} />
          )}
        </header>
        {record?.tags?.length ? (
          // FIXME: The list is not very distinguishable from material tags. One idea is to mix the
          // entry tags and material tags in a single list and give the items different styling
          // (e.g. different colors or `::before` content) based on their kind, but how should we
          // handle multiple subjects then?
          <TagList tags={record.tags} entryLang={lang} />
        ) : null}
        {record ? (
          <Subjects actor={actor} subjects={record.subjects} />
        ) : (
          <Subjects skeleton={true} />
        )}
        {record?.note ? (
          <p className={styles.note} lang={lang}>
            {record.note}
          </p>
        ) : record ? null : (
          <Skeleton style={{ inlineSize: '30em' }} />
        )}
      </div>
    </>
  );
}

interface SubjectsProps {
  actor: string | undefined;
  subjects: comAtproto.repo.strongRef.Main[] | undefined;
  skeleton?: boolean;
}

function Subjects(props: SubjectsProps & { skeleton?: false }): React.ReactNode;
function Subjects(props: { skeleton: true }): React.ReactNode;
function Subjects({
  actor,
  subjects,
  skeleton,
}: Partial<SubjectsProps>): React.ReactNode {
  let ref, inView;
  /* eslint-disable react-hooks/rules-of-hooks */
  if (!import.meta.env.SSR) {
    ({ ref, inView } = useDelayedInView({
      rootMargin: '200px',
    }));
  }
  /* eslint-enable */

  if (!subjects) {
    return skeleton && <Material />;
  }

  const [first, ...rest] = subjects;
  if (first) {
    const actor_ = actor!;
    let content;
    if (import.meta.env.SSR || inView) {
      if (rest.length) {
        const items = subjects.map((subject) => (
          <li key={subject.cid}>
            <div className={styles.subjectBorder}>
              <Material actor={actor_} record={subject} />
            </div>
          </li>
        ));
        content = (
          <ul className={styles.subjectList} aria-label="Materials">
            {items}
          </ul>
        );
      } else {
        content = (
          <div className={styles.subjectBorder}>
            <Material actor={actor_} record={first} />
          </div>
        );
      }
    } else {
      content = <Material />;
    }
    return <div ref={ref}>{content}</div>;
  } else {
    return <p className={styles.subjectBorder}>No materials used</p>;
  }
}
