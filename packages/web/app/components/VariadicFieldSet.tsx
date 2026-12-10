import type React from 'react';
import { useId, useRef } from 'react';

import styles from './VariadicFieldSet.module.css';

export interface VariadicFieldSetProps<I = undefined, S = never> {
  state: [
    VariadicFieldSetState<I, S>,
    React.Dispatch<React.SetStateAction<VariadicFieldSetState<I, S>>>,
  ];
  Item(this: void, props: VariadicFieldSetItemProps<I, S>): React.ReactNode;
  legend: string;
  itemName: string;
}

export interface VariadicFieldSetItemProps<I = undefined, S = never> {
  fieldSetState: [
    VariadicFieldSetState<I, S>,
    React.Dispatch<React.SetStateAction<VariadicFieldSetState<I, S>>>,
  ];
  index: number;
}

export type VariadicFieldSetState<I = undefined, S = never> = {
  items: readonly VariadicFieldSetItemState<I>[];
} & ([S] extends [never]
  ? { value?: S }
  : {
      /** Caller-defined state value for the list. */
      value: S;
    });

export interface VariadicFieldSetItemState<I = undefined> {
  key: number;
  /** Caller-defined state value for the item. */
  value: I | undefined;
}

const MIN_ITEMS = 0;

export default function VariadicFieldSet<I, S>({
  state: stateTuple,
  Item,
  legend,
  itemName,
}: VariadicFieldSetProps<I, S>): React.ReactNode {
  const [state, setState] = stateTuple;
  const nextKey = useRef(
    Math.max(-1, ...state.items.map(({ key }) => key)) + 1,
  );
  const legendId = useId();

  return (
    <fieldset>
      <legend id={legendId}>{legend}</legend>
      <ul aria-labelledby={legendId}>
        {state.items.map((item, i) => (
          <li key={item.key} className={styles.item}>
            <div className={styles.itemContent}>
              <Item fieldSetState={stateTuple} index={i} />
            </div>
            <div className={styles.moveButtons}>
              <button
                type="button"
                disabled={i === 0}
                title={`Move this ${itemName} backward`}
                onClick={() =>
                  setState({
                    ...state,
                    items: [
                      ...state.items.slice(0, i - 1),
                      item,
                      state.items[i - 1],
                      ...state.items.slice(i + 1),
                    ],
                  })
                }
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i + 1 === state.items.length}
                title={`Move this ${itemName} forward`}
                onClick={() =>
                  setState({
                    ...state,
                    items: [
                      ...state.items.slice(0, i),
                      state.items[i + 1],
                      item,
                      ...state.items.slice(i + 2),
                    ],
                  })
                }
              >
                ↓
              </button>
            </div>
            <div className={styles.addRemoveButtons}>
              <button
                type="button"
                title={`Add next ${itemName}`}
                onClick={() => {
                  const key = nextKey.current;
                  setState({
                    ...state,
                    items: [
                      ...state.items.slice(0, i + 1),
                      { key, value: undefined },
                      ...state.items.slice(i + 1),
                    ],
                  });
                  nextKey.current = key + 1;
                }}
              >
                +
              </button>
              <button
                type="button"
                disabled={state.items.length <= MIN_ITEMS}
                title={`Remove this ${itemName}`}
                onClick={() =>
                  setState({
                    ...state,
                    items: [
                      ...state.items.slice(0, i),
                      ...state.items.slice(i + 1),
                    ],
                  })
                }
              >
                -
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        title={`Add ${itemName}`}
        onClick={() => {
          const key = nextKey.current;
          setState({
            ...state,
            items: [...state.items, { key, value: undefined }],
          });
          nextKey.current = key + 1;
        }}
      >
        +
      </button>
    </fieldset>
  );
}
