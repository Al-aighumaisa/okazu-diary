import type { orgOkazuDiary } from '@okazu-diary/api';
import Skeleton from 'react-loading-skeleton';

import styles from './TagList.module.css';

export function TagList({
  tags,
  entryLang,
}: {
  tags: orgOkazuDiary.material.defs.Tag[] | void[];
  entryLang: string;
}): React.ReactNode {
  const counter = new Map<string, number>();
  const items = tags.map((tag, i) => {
    if (tag) {
      // Items are basically keyed by the tag name (plus lang), but with the number of
      // appearance of the tag as well, in case the user puts a same tag multiple times.
      const lang = tag.lang ?? entryLang;
      const keyStem = `${lang}-${tag.value}`;
      const count = counter.get(keyStem) ?? 0;
      counter.set(keyStem, count + 1);
      return (
        <li key={`${count}-${keyStem}`}>
          {/* Add extra `<div>` (`display: block`) in attempt to limit the span of the triple-click
            selection behavior. */}
          <div data-nosnippet="true" lang={lang}>
            {tag.value}
          </div>
        </li>
      );
    } else {
      return (
        <li key={`skeleton-${i}`}>
          <Skeleton style={{ inlineSize: '5em' }} />
        </li>
      );
    }
  });

  return (
    <ul className={styles.tags} aria-label="Tags">
      {items}
    </ul>
  );
}
