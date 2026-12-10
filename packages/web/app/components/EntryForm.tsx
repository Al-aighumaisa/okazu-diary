import { TID } from '@atproto/common-web';
import { cidForLex } from '@atproto/lex-cbor';
import {
  AtUri,
  isValidTid,
  type AtUriString,
  type DidString,
} from '@atproto/syntax';
import { orgOkazuDiary } from '@okazu-diary/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  type default as React,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router';

import { primary_did } from '~/config';
import { useAuthentication } from '~/contexts/AuthenticationContext';
import { recordQueryOptions, useRecordMutation } from '~/queries/record';
import VariadicFieldSet, {
  type VariadicFieldSetItemProps,
  type VariadicFieldSetState,
} from './VariadicFieldSet';
import styles from './EntryForm.module.css';
import Material from './Material';

type SubmitStatus =
  { status: 'idle'; error: unknown } | { status: 'pending'; error?: never };

interface MaterialFieldSetState {
  did: DidString;
  domIdBase: string;
}

interface MaterialState {
  recordUri: string;
}

export default function EntryForm(): React.ReactNode {
  const { client } = useAuthentication();

  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>({
    status: 'idle',
    error: undefined,
  });

  const mutation = useRecordMutation(client, orgOkazuDiary.feed.entry.main);

  const [initialDate, setInitialDate] = useState<Date>();
  useEffect(() => setInitialDate(new Date()), []);

  const idBase = useId();

  const tagsState = useState<VariadicFieldSetState<string>>({
    items: [{ key: 0, value: undefined }],
  });
  const materialsState = useState<
    VariadicFieldSetState<MaterialState, MaterialFieldSetState>
  >({
    items: [],
    value: {
      did: client.did,
      domIdBase: idBase,
    },
  });

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  function onSubmit(e: React.SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();

    // The submit button of the form is disabled during the `pending` status, but it can still be
    // bypassed by the `requestSubmit()` call on the form (by the `onSubmit` handler of sub-forms
    // for materials), so we need to reject submit attempts during the `pending` status here.
    if (submitStatus.status === 'pending') {
      return;
    }

    const form = new FormData(e.target);

    for (const s of materialsState[0].items) {
      const form = document.getElementById(materialFormId(idBase, s.key))!;
      if (!(form as typeof form & HTMLFormElement).reportValidity()) {
        return;
      }
    }

    const formDatetime_ = form.get('datetime')!;
    const formDatetime = formDatetime_ as Exclude<typeof formDatetime_, File>;
    const tzOffsetHour = +form.get('tzOffsetHour')!;
    const tzOffsetMinute_ = form.get('tzOffsetMinute')!;
    const tzOffsetMinute = tzOffsetMinute_ as Exclude<
      typeof tzOffsetMinute_,
      File
    >;

    setSubmitStatus({ status: 'pending' });

    Promise.all(
      materialsState[0].items.map(async (s) => {
        const recordUri = s.value!.recordUri; // The field is `required`.
        let record;
        try {
          record = await queryClient.query({
            ...recordQueryOptions(
              orgOkazuDiary.material.external.main,
              // Just making sure we are not accidentally widening the type.
              // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
              recordUri as typeof recordUri & AtUriString,
            ),
            // Override the stale time in an effort to use the CID for the exact version of the
            // record displayed in the preview `<Material>` next to the form.
            staleTime: Infinity,
          });
        } catch {
          const form = document.getElementById(materialFormId(idBase, s.key))!;
          const recordUriInput_ = (
            form as typeof form & HTMLFormElement
          ).elements.namedItem('uri')!;
          const recordUriInput = recordUriInput_ as typeof recordUriInput_ &
            HTMLInputElement;
          recordUriInput.setCustomValidity('Could not resolve this record.');
          recordUriInput.reportValidity();
          // HACK: Immediately unset the custom validity so that the user can just re-submit the
          // form in case of a transient error.
          recordUriInput.setCustomValidity('');

          // We will `catch()` the thrown value and only use it as the `error` value for the
          // `submitStatus`. Throwing `undefined` to short-circuit the `Promise` without displaying
          // a redundant error message in addition to the `reportValidity` message.
          // eslint-disable-next-line @typescript-eslint/only-throw-error
          throw undefined;
        }
        return {
          uri: record.uri,
          cid: (await cidForLex(record.value)).toString(),
        };
      }),
    )
      .then(async (subjects) => {
        const record: orgOkazuDiary.feed.entry.Main = {
          $type: orgOkazuDiary.feed.entry.$nsid,
          datetime: formatFormDatetime(
            formDatetime,
            tzOffsetHour,
            tzOffsetMinute,
          ),
          subjects,
          tags: form
            .getAll('tag')
            .flatMap((tag): orgOkazuDiary.material.defs.Tag | [] =>
              tag ? { value: tag as Exclude<typeof tag, File> } : [],
            ),
          hadHiatus: form.get('hadHiatus') === 'on',
        };

        const note = form.get('note');
        if (note) {
          record.note = note as Exclude<typeof note, File>;
        }

        const labels = form.getAll('labels');
        if (labels.length) {
          record.labels = {
            $type: 'com.atproto.label.defs#selfLabels',
            values: labels.map((val) => ({
              val: val as Exclude<typeof val, File>,
            })),
          };
        }

        const lang = form.get('lang');
        if (lang) {
          record.lang = lang as Exclude<typeof lang, File>;
        }

        if (form.get('unlisted') === 'on') {
          record.visibility = 'unlisted';
        }

        const tid = TID.fromTime(
          datetimeToTimestamp(formDatetime, tzOffsetHour, +tzOffsetMinute) *
            1000,
          0,
        ).toString();
        const rkey = tid.toString();

        await mutation.mutateAsync({ value: record, opts: { rkey } });

        void navigate(
          primary_did
            ? `/entry/?id=${rkey}`
            : `/${client.did}/entry/?id=${rkey}`,
        );
      })
      .catch((error) =>
        // We don't need to take into account re-entrancy here because the `pending` status prevents
        // re-entry into the promise.
        setSubmitStatus({ status: 'idle', error }),
      );
  }

  const formId = idBase;
  const datetimeLegendId = `datetime-legend-${idBase}`;
  return (
    <>
      <form id={formId} className={styles.form} onSubmit={onSubmit}>
        <fieldset className={styles.datetime}>
          <legend id={datetimeLegendId}>Datetime</legend>
          <input
            type="datetime-local"
            name="datetime"
            required
            aria-labelledby={datetimeLegendId}
            defaultValue={
              initialDate &&
              new Date(
                // N.B. `Date.prototype.getTimezoneOffset()` is positive if the local tz is
                // behind UTC, and negative if the local tz ahead UTC.
                // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset#negative_values_and_positive_values
                initialDate.getTime() -
                  initialDate.getTimezoneOffset() * 60 * 1000,
              )
                .toISOString()
                .slice(0, -8)
            }
          />
          <label>
            <span>Timezone offset hour</span>
            <input
              type="number"
              name="tzOffsetHour"
              required
              min={-12}
              max={14}
              defaultValue={
                // Round towards zero instead of `floor`-ing towards negative infinity.
                initialDate && ~~(initialDate.getTimezoneOffset() / 60)
              }
            />
          </label>
          <label>
            <span>Timezone offset minute</span>
            <input
              type="number"
              name="tzOffsetMinute"
              required
              max={59}
              step={15}
              defaultValue={
                initialDate && Math.abs(initialDate.getTimezoneOffset()) % 60
              }
            />
          </label>
        </fieldset>
        <VariadicFieldSet
          state={tagsState}
          legend="Tags"
          itemName="tag"
          Item={TagInput}
        />
        <VariadicFieldSet
          state={materialsState}
          legend="Materials"
          itemName="material"
          Item={MaterialFieldSet}
        />
        <label>
          <span>Note</span>
          <textarea name="note" />
        </label>
        <label>
          <span>Language</span>
          <input type="text" name="lang" />
        </label>
        <label>
          <span>Labels</span>
          <select name="labels" multiple defaultValue={['sexual']}>
            <option value="porn">
              `porn`: Too sensitive content even on this app
            </option>
            <option value="sexual">
              `sexual`: Generic age-restricted content
            </option>
            <option value="graphic-media">`graphic`: Violence / gore</option>
            <option value="nudity">`nudity`: Non-sexual nudity</option>
          </select>
        </label>
        <label>
          <input type="checkbox" name="hadHiatus" />
          <span>Reset stats</span>
        </label>
        <label>
          <input type="checkbox" name="unlisted" />
          <span>Unlisted</span>
        </label>
        <button type="submit" disabled={submitStatus.status === 'pending'}>
          Submit
        </button>
        {submitStatus.error !== undefined ? (
          <p className="error" aria-live="assertive">
            {
              // eslint-disable-next-line @typescript-eslint/no-base-to-string
              String(submitStatus.error)
            }
          </p>
        ) : (
          <p className="error" aria-live="assertive" hidden></p>
        )}
      </form>
      <div hidden>
        {materialsState[0].items.map(({ key }) => (
          <form
            id={materialFormId(idBase, key)}
            key={key}
            onSubmit={(e) => {
              e.preventDefault();
              const form = document.getElementById(formId)!;
              (form as typeof form & HTMLFormElement).requestSubmit();
            }}
          />
        ))}
      </div>
    </>
  );
}

function TagInput({
  fieldSetState: [fieldSetState, setFieldSetState],
  index,
}: VariadicFieldSetItemProps<string>): React.ReactNode {
  const itemState = fieldSetState.items[index];

  return (
    <label className={styles.tagLabel}>
      <span aria-hidden>#</span>
      <input
        type="text"
        name="tag"
        aria-label="Tag"
        value={
          itemState.value ??
          // The value should never be `undefined` because that would make React wrongly think the
          // input is uncontrolled.
          ''
        }
        onChange={(e) =>
          setFieldSetState({
            ...fieldSetState,
            items: [
              ...fieldSetState.items.slice(0, index),
              {
                ...itemState,
                value: e.target.value,
              },
              ...fieldSetState.items.slice(index + 1),
            ],
          })
        }
      />
    </label>
  );
}

function MaterialFieldSet({
  fieldSetState: [fieldSetState, setFieldSetState],
  index,
}: VariadicFieldSetItemProps<
  MaterialState,
  MaterialFieldSetState
>): React.ReactNode {
  const itemState = fieldSetState.items[index];

  const formId = materialFormId(fieldSetState.value.domIdBase, itemState.key);
  const recordUriInputRef = useRef<HTMLInputElement | null>(null);

  let recordUri: AtUri | undefined;
  let validationError: string | undefined;
  const recordUriStr =
    itemState.value?.recordUri ??
    // This is the "default value" for the input, which is not really synced back to the state until
    // the user edits the input. That's okay because this value doesn't validate as is, so the form
    // won't submit with the state remaining `undefined`.
    `at://${fieldSetState.value.did}/${orgOkazuDiary.material.external.$type}/`;
  if (recordUriStr) {
    try {
      recordUri = new AtUri(recordUriStr);
      if (recordUri.collection !== orgOkazuDiary.material.external.$type) {
        validationError = `Material record must be of the \`${orgOkazuDiary.material.external.$type}\` collection.`;
      } else if (!isValidTid(recordUri.rkey)) {
        validationError = 'Material record must have a TID record key.';
      }
    } catch (e) {
      validationError = String(e);
    }
  } else {
    // Defer to the validation by the `required` attribute of the URI `<input>`.
  }

  useEffect(
    () => recordUriInputRef.current?.setCustomValidity(validationError ?? ''),
    [validationError],
  );

  return (
    <fieldset form={formId}>
      <legend>#{index + 1}</legend>
      <label>
        <span>Record AT URI</span>
        <input
          // TODO: AT URIs are not necessarily be a valid WHATWG URL, just yet, until the IETF
          // standardization affairs settle: https://bnewbold.leaflet.pub/3mph4hzvbdc2v.
          // type="url"
          form={formId}
          name="uri"
          required
          value={recordUriStr}
          ref={recordUriInputRef}
          onChange={(e) =>
            setFieldSetState({
              ...fieldSetState,
              items: [
                ...fieldSetState.items.slice(0, index),
                {
                  ...itemState,
                  value: {
                    ...itemState.value,
                    recordUri: e.target.value,
                  },
                },
                ...fieldSetState.items.slice(index + 1),
              ],
            })
          }
        />
      </label>
      {recordUri && !validationError && (
        <Material actor={recordUri.host} record={{ uri: recordUri.href }} />
      )}
    </fieldset>
  );
}

function materialFormId(idBase: string, key: number): string {
  return `material-${key}-${idBase}`;
}

function formatFormDatetime(
  localDatetime: string,
  tzOffsetHour: number,
  tzOffsetMinute: string,
): string {
  return (
    localDatetime +
    (tzOffsetHour || +tzOffsetMinute
      ? (tzOffsetHour > 0 ? '+' : '-') +
        String(Math.abs(tzOffsetHour)).padStart(2, '0') +
        tzOffsetMinute.padStart(2, '0')
      : 'Z')
  );
}

function datetimeToTimestamp(
  localDatetime: string,
  tzOffsetHour: number,
  tzOffsetMinute: number,
): number {
  return (
    Date.parse(localDatetime + 'Z') - (tzOffsetHour * 60 + tzOffsetMinute) * 60
  );
}
