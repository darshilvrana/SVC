"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onValueChange?: (value: string) => void;
  options?: SelectOption[];
  children?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
  size?: "sm" | "md";
}

function extractOptionsFromChildren(children: React.ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...extractOptionsFromChildren(fragProps.children));
      return;
    }
    if (child.type === "option") {
      const props = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      const label = React.Children.toArray(props.children)
        .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : ""))
        .join("")
        .trim();
      const val = props.value !== undefined ? String(props.value) : label;
      result.push({
        value: val,
        label: label || val,
        disabled: Boolean(props.disabled),
      });
    }
  });
  return result;
}

/**
 * Premium Royal Indigo & Gold custom dropdown replacement for native <select>.
 * - Renders its popup menu via React Portal (position: fixed) so it is never
 *   clipped inside modals, tables, or overflow-hidden cards.
 * - Matches LanguageSelector styling across Admin, Teacher, Student, and Parent.
 * - Supports both `options` prop and standard `<option>` children.
 * - Supports keyboard navigation (ArrowUp/ArrowDown/Enter/Space/Escape).
 */
export function Select({
  value,
  defaultValue,
  onChange,
  onValueChange,
  options: optionsProp,
  children,
  placeholder = "Select...",
  disabled = false,
  error = false,
  required = false,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  size = "md",
}: SelectProps) {
  const reactId = useId();
  const listboxId = `${id ?? reactId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [internalValue, setInternalValue] = useState(
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    openUp: boolean;
  }>({ left: 0, width: 200, maxHeight: 260, openUp: false });

  useEffect(() => {
    setMounted(true);
  }, []);

  const options = useMemo(
    () => optionsProp ?? extractOptionsFromChildren(children),
    [optionsProp, children]
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value) : internalValue;
  const selectedOption = options.find((opt) => opt.value === currentValue) ?? null;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(264, openUp ? spaceAbove - gap : spaceBelow - gap));
    const width = Math.min(Math.max(rect.width, 160), window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);

    setMenuPos({
      top: openUp ? undefined : rect.bottom + gap,
      bottom: openUp ? window.innerHeight - rect.top + gap : undefined,
      left,
      width,
      maxHeight,
      openUp,
    });
  }, []);

  const commitValue = useCallback(
    (nextVal: string) => {
      if (!isControlled) setInternalValue(nextVal);
      onValueChange?.(nextVal);
      if (onChange) {
        const syntheticEvent = {
          target: { value: nextVal, name: name ?? "", id: id ?? "" },
          currentTarget: { value: nextVal, name: name ?? "", id: id ?? "" },
        } as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      setOpen(false);
      triggerRef.current?.focus();
    },
    [isControlled, onChange, onValueChange, name, id]
  );

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const idx = options.findIndex((o) => o.value === currentValue && !o.disabled);
    setActiveIndex(idx >= 0 ? idx : options.findIndex((o) => !o.disabled));

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleScrollOrResize = (e: Event) => {
      // Allow scrolling inside the dropdown menu itself without closing it
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => {
          for (let i = 1; i <= options.length; i++) {
            const candidate = (prev + i + options.length) % options.length;
            if (!options[candidate]?.disabled) return candidate;
          }
          return prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => {
          for (let i = 1; i <= options.length; i++) {
            const candidate = (prev - i + options.length) % options.length;
            if (!options[candidate]?.disabled) return candidate;
          }
          return prev;
        });
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const opt = options[activeIndex];
        if (opt && !opt.disabled) commitValue(opt.value);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open, options, currentValue, activeIndex, updatePosition, commitValue]);

  // Strip height/border utilities already baked into our trigger so drop-in replacement looks uniform
  const cleanedClass = useMemo(
    () =>
      (className ?? "")
        .replace(/\b(appearance-none|pr-\d+|pl-\d+|px-\d+)\b/g, "")
        .trim(),
    [className]
  );

  return (
    <>
      {name && (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
          readOnly
        />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={error || undefined}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => {
          if (disabled) return;
          if (!open) updatePosition();
          setOpen((prev) => !prev);
        }}
        className={cn(
          "group inline-flex w-full items-center justify-between gap-2 rounded-xl border bg-white text-left font-semibold text-[#0F172A] shadow-[var(--svc-shadow-xs)] transition-[border-color,box-shadow] duration-[var(--svc-dur-fast)] cursor-pointer svc-focus disabled:cursor-not-allowed disabled:opacity-55",
          error
            ? "border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20"
            : "border-[#CBD5E1] hover:border-[#0B1B5B]/40 hover:shadow-[var(--svc-shadow-sm)]",
          size === "sm" ? "min-h-[38px] px-3 text-xs" : "min-h-[44px] px-3.5 text-sm",
          open && !error && "border-[#0B1B5B]/45 ring-2 ring-[#E0E7FF] shadow-[var(--svc-shadow-md)]",
          cleanedClass
        )}
      >
        <span
          className={cn(
            "min-w-0 truncate",
            !selectedOption && "font-normal text-[#94A3B8]"
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 group-hover:text-[#0B1B5B]",
            open && "rotate-180 text-[#0B1B5B]"
          )}
          aria-hidden="true"
        />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              top: menuPos.top,
              bottom: menuPos.bottom,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              zIndex: 9999,
            }}
            className={cn(
              "svc-scrollbar-light overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_18px_40px_-8px_rgba(11,27,91,0.24),0_4px_12px_-2px_rgba(11,27,91,0.08)] animate-svc-scale",
              menuPos.openUp ? "origin-bottom" : "origin-top"
            )}
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-center text-xs text-[#94A3B8]">
                No options available
              </div>
            ) : (
              <div className="space-y-0.5">
                {options.map((opt, idx) => {
                  const isSelected = opt.value === currentValue;
                  const isFocused = idx === activeIndex;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      disabled={opt.disabled}
                      aria-selected={isSelected}
                      onMouseEnter={() => !opt.disabled && setActiveIndex(idx)}
                      onClick={() => !opt.disabled && commitValue(opt.value)}
                      className={cn(
                        "flex w-full min-h-[44px] sm:min-h-[40px] items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] leading-snug transition-colors duration-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45",
                        isSelected
                          ? "bg-[#E0E7FF]/80 font-bold text-[#0B1B5B]"
                          : isFocused
                          ? "bg-[#F1F5F9] font-semibold text-[#0B1B5B]"
                          : "font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1B5B]"
                      )}
                    >
                      <span className="min-w-0 break-words line-clamp-2">{opt.label}</span>
                      {isSelected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F4B400] text-[#0B1B5B] shadow-xs">
                          <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
