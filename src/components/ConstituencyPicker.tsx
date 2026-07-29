'use client';

import { useMemo, useState } from 'react';
import type { Key } from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import {
  Button,
  ComboBox,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
} from 'react-aria-components';
import type { ConstituencyIndexEntry } from '@/data/load';
import styles from './ConstituencyPicker.module.css';

type StateEntry = { slug: string; name: string; count: number };

/**
 * Case- and diacritic-insensitive substring match.
 *
 * Names reach us transliterated inconsistently across sources — a voter typing
 * "kadalur" should find "Kadalūr", and someone typing "nagpur" should not be
 * defeated by a stray macron. NFKD splits the base letter from its combining
 * mark so the mark can be stripped before comparing.
 *
 * Deliberately simple. It does not handle the harder Indic cases — nukta
 * variants, or matching a Tamil query against a Latin transliteration — which
 * need real collation and a transliteration table. Phase 2 problem; noting it
 * so nobody assumes this is doing more than it is.
 */
const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('en-IN');

const contains = (textValue: string, inputValue: string) =>
  normalize(textValue).includes(normalize(inputValue));

export function ConstituencyPicker({
  index,
}: {
  index: ConstituencyIndexEntry[];
}) {
  const router = useRouter();
  const [stateSlug, setStateSlug] = useState<string | null>(null);

  const states = useMemo<StateEntry[]>(() => {
    const seen = new Map<string, StateEntry>();
    for (const c of index) {
      const existing = seen.get(c.stateSlug);
      if (existing) existing.count += 1;
      else seen.set(c.stateSlug, { slug: c.stateSlug, name: c.state, count: 1 });
    }
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'en-IN'));
  }, [index]);

  const constituencies = useMemo(
    () =>
      index
        .filter((c) => c.stateSlug === stateSlug)
        .sort((a, b) => a.name.localeCompare(b.name, 'en-IN')),
    [index, stateSlug],
  );

  /**
   * Selecting a constituency navigates immediately — no submit button. One
   * fewer tap on a phone, and there is nothing to validate: the only reachable
   * values come from the list.
   */
  const goToConstituency = (key: Key | null) => {
    if (key === null || stateSlug === null) return;

    /*
     * typedRoutes can't verify a template string against the route map, so the
     * cast is unavoidable here. It is safe for a narrow reason: both segments
     * come from the build-time index, which is generated from the same files
     * as generateStaticParams. Any pair reachable through this picker has a
     * page. Typing a URL by hand is a different matter — that lands on 404,
     * which is correct.
     */
    router.push(`/${stateSlug}/${String(key)}` as Route);
  };

  return (
    <div className={styles.picker}>
      <ComboBox
        className={styles.field}
        defaultItems={states}
        defaultFilter={contains}
        onSelectionChange={(key) => setStateSlug(key === null ? null : String(key))}
        menuTrigger="focus"
      >
        <Label className={styles.label}>State</Label>
        <div className={styles.inputRow}>
          <Input className={styles.input} placeholder="Start typing…" />
          <Button className={styles.trigger} aria-label="Show states">
            <Chevron />
          </Button>
        </div>
        <Popover className={styles.popover}>
          <ListBox className={styles.listbox}>
            {(item: StateEntry) => (
              <ListBoxItem id={item.slug} textValue={item.name} className={styles.option}>
                <span className={styles.optionName}>{item.name}</span>
                <span className={styles.optionMeta}>
                  {item.count} {item.count === 1 ? 'constituency' : 'constituencies'}
                </span>
              </ListBoxItem>
            )}
          </ListBox>
        </Popover>
      </ComboBox>

      <ComboBox
        /*
         * Remount when the state changes. `defaultItems` is uncontrolled, so
         * without a fresh key the list would keep showing the previous state's
         * constituencies — and any text already typed would silently filter
         * against the wrong set.
         */
        key={stateSlug ?? 'no-state'}
        className={styles.field}
        defaultItems={constituencies}
        defaultFilter={contains}
        isDisabled={stateSlug === null}
        onSelectionChange={goToConstituency}
        menuTrigger="focus"
      >
        <Label className={styles.label}>Constituency</Label>
        <div className={styles.inputRow}>
          <Input
            className={styles.input}
            placeholder={stateSlug === null ? 'Choose a state first' : 'Start typing…'}
          />
          <Button className={styles.trigger} aria-label="Show constituencies">
            <Chevron />
          </Button>
        </div>
        <Popover className={styles.popover}>
          <ListBox
            className={styles.listbox}
            renderEmptyState={() => (
              <div className={styles.empty}>No constituency matches that.</div>
            )}
          >
            {(item: ConstituencyIndexEntry) => (
              <ListBoxItem
                id={item.slug}
                /*
                 * Both scripts go in textValue so the filter matches either.
                 * A Tamil speaker typing கடலூர் and someone typing "Kadalur"
                 * must both find the same row.
                 */
                textValue={item.nameLocal ? `${item.name} ${item.nameLocal}` : item.name}
                className={styles.option}
              >
                <span className={styles.optionName}>{item.name}</span>
                {item.nameLocal && (
                  <span className={styles.optionLocal} lang="ta">
                    {item.nameLocal}
                  </span>
                )}
                <span className={styles.optionMeta}>{item.candidateCount} candidates</span>
              </ListBoxItem>
            )}
          </ListBox>
        </Popover>
      </ComboBox>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
