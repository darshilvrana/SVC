"use client";

import React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SortDirection = "asc" | "desc";

export interface SortState<K extends string = string> {
  key: K;
  dir: SortDirection;
}

/**
 * Cycles sort state cleanly on column header click:
 * - Different column -> ascending
 * - Same column asc  -> descending
 * - Same column desc -> resets to defaultSort (if provided) or asc
 */
export function cycleSortState<K extends string>(
  current: SortState<K> | null,
  clickedKey: K,
  defaultSort?: SortState<K>
): SortState<K> {
  if (!current || current.key !== clickedKey) {
    return { key: clickedKey, dir: "asc" };
  }
  if (current.dir === "asc") {
    return { key: clickedKey, dir: "desc" };
  }
  if (defaultSort && defaultSort.key !== clickedKey) {
    return defaultSort;
  }
  if (defaultSort && defaultSort.key === clickedKey) {
    return defaultSort;
  }
  return { key: clickedKey, dir: "asc" };
}

export function SortableHeader<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
  className,
}: {
  label: string;
  sortKey: K;
  sort: SortState<K> | null;
  onSort: (key: K) => void;
  align?: "left" | "center" | "right";
  className?: string;
}) {
  const isActive = sort?.key === sortKey;
  const dir = isActive ? sort.dir : null;

  const ariaSort: "ascending" | "descending" | "none" =
    dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none";

  const alignClass =
    align === "right"
      ? "justify-end text-right"
      : align === "center"
      ? "justify-center text-center"
      : "justify-start text-left";

  return (
    <th scope="col" aria-sort={ariaSort} className={cn("whitespace-nowrap", className)}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          "group inline-flex w-full items-center gap-1 rounded-md py-0.5 text-xs font-semibold transition-colors cursor-pointer svc-focus",
          alignClass,
          isActive
            ? "text-[#0B1B5B]"
            : "text-[#475569] hover:text-[#0B1B5B]"
        )}
      >
        <span>{label}</span>
        <span
          className={cn(
            "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded transition-colors",
            isActive
              ? "bg-[#FEF3C7] text-[#0B1B5B]"
              : "text-[#94A3B8] group-hover:text-[#0B1B5B]"
          )}
          aria-hidden="true"
        >
          {dir === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : dir === "desc" ? (
            <ArrowDown className="h-3 w-3" />
          ) : (
            <ArrowUpDown className="h-3 w-3" />
          )}
        </span>
      </button>
    </th>
  );
}
