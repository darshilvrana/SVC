import type { SortDirection, SortState } from "@/components/ui/SortableHeader";

export type SortValueType = "text" | "natural" | "number" | "date";

export interface SortAccessor<T> {
  type: SortValueType;
  get: (row: T) => string | number | Date | null | undefined;
}

const naturalCollator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

const textCollator = new Intl.Collator("en", {
  sensitivity: "base",
});

function isEmpty(val: unknown): boolean {
  return val === null || val === undefined || val === "";
}

function toTimestamp(val: string | number | Date): number | null {
  if (val instanceof Date) {
    const t = val.getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : null;
  }
  const t = Date.parse(val);
  return Number.isNaN(t) ? null : t;
}

/**
 * Pure, stable, NULL-last sorter supporting natural IDs (SVC-2026-0009 < SVC-2026-0010),
 * numbers/amounts, chronological dates, and locale-aware text.
 */
export function sortRows<T, K extends string>(
  rows: readonly T[],
  sort: SortState<K> | null,
  accessors: Record<K, SortAccessor<T>>
): T[] {
  if (!sort) return [...rows];
  const accessor = accessors[sort.key];
  if (!accessor) return [...rows];

  const dirFactor = sort.dir === "asc" ? 1 : -1;

  return rows
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const av = accessor.get(a.item);
      const bv = accessor.get(b.item);
      const aEmpty = isEmpty(av);
      const bEmpty = isEmpty(bv);

      if (aEmpty && bEmpty) return a.index - b.index;
      // NULL/empty values consistently placed last regardless of asc/desc
      if (aEmpty) return 1;
      if (bEmpty) return -1;

      let cmp = 0;
      if (accessor.type === "number") {
        const an = Number(av);
        const bn = Number(bv);
        const aBad = !Number.isFinite(an);
        const bBad = !Number.isFinite(bn);
        if (aBad && bBad) cmp = 0;
        else if (aBad) return 1;
        else if (bBad) return -1;
        else cmp = an - bn;
      } else if (accessor.type === "date") {
        const at = toTimestamp(av as string | number | Date);
        const bt = toTimestamp(bv as string | number | Date);
        if (at === null && bt === null) cmp = 0;
        else if (at === null) return 1;
        else if (bt === null) return -1;
        else cmp = at - bt;
      } else if (accessor.type === "natural") {
        cmp = naturalCollator.compare(String(av), String(bv));
      } else {
        cmp = textCollator.compare(String(av), String(bv));
      }

      if (cmp !== 0) return cmp * dirFactor;
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

export function nextSortDir(current: SortDirection): SortDirection {
  return current === "asc" ? "desc" : "asc";
}
