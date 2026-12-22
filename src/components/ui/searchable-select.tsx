"use client";

import React, { useState, useRef, useEffect, useId, useMemo } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchableOption {
  value: string;
  label: string;
  subLabel?: string;
  badge?: React.ReactNode;
}

interface SearchableSelectProps {
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  dropdownClassName?: string;
  emptyMessage?: string;
  allowClear?: boolean;
  id?: string;
  ariaLabel?: string;
  /** Render the menu above the page, so scrolling tables cannot clip it. */
  portal?: boolean;
}

const MENU_HEIGHT = 300;
const MENU_WIDTH = 340;

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Select an option",
  searchPlaceholder = "Search...",
  disabled = false,
  className,
  dropdownClassName,
  emptyMessage = "No results found",
  allowClear = false,
  id,
  ariaLabel,
  portal = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openUpwards, setOpenUpwards] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>();
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(q))
    );
  }, [options, search]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        !menuRef.current?.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      // Determine if dropdown should open upwards
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        if (spaceBelow < 280 && spaceAbove > spaceBelow) {
          setOpenUpwards(true);
        } else {
          setOpenUpwards(false);
        }
      }
      // Auto focus search input
      setTimeout(() => inputRef.current?.focus(), 50);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Capture on window so Escape closes only the menu, not a dialog around it.
  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape, true);
    return () => window.removeEventListener("keydown", closeOnEscape, true);
  }, [isOpen]);

  // A portal menu is fixed to the viewport, so close it when the page moves under it.
  useEffect(() => {
    if (!isOpen || !portal) return;
    const close = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      setIsOpen(false);
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [isOpen, portal]);

  useEffect(() => {
    if (isOpen) listRef.current?.children[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen && portal && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const upwards = window.innerHeight - rect.bottom < MENU_HEIGHT && rect.top > window.innerHeight - rect.bottom;
      const width = Math.max(rect.width, MENU_WIDTH);
      setMenuStyle({
        position: "fixed",
        width,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        ...(upwards ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      });
    }
    setIsOpen(!isOpen);
    setSearch("");
    setActiveIndex(Math.max(0, options.findIndex((opt) => opt.value === value)));
  };

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearch("");
    triggerRef.current?.focus();
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent) => {
    const last = filteredOptions.length - 1;
    if (event.key === "ArrowDown") setActiveIndex((i) => Math.min(i + 1, last));
    else if (event.key === "ArrowUp") setActiveIndex((i) => Math.max(i - 1, 0));
    else if (event.key === "Enter") {
      const option = filteredOptions[activeIndex];
      if (option) handleSelect(option.value);
    } else if (event.key === "Tab") {
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    } else return;
    event.preventDefault();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setSearch("");
  };

  const menu = (
    <div
      ref={menuRef}
      style={portal ? menuStyle : undefined}
      className={cn(
        "z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-100",
        !portal && "absolute left-0 w-full min-w-[280px]",
        !portal &&
          (openUpwards
            ? "bottom-full mb-1.5 origin-bottom"
            : "top-full mt-1.5 origin-top"),
        dropdownClassName
      )}
    >
      {/* Search Input Box */}
      <div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
        <Search className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleSearchKeyDown}
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={filteredOptions[activeIndex] ? `${listId}-${activeIndex}` : undefined}
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setSearch("");
              setActiveIndex(0);
              inputRef.current?.focus();
            }}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {/* Options List */}
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        className="max-h-60 overflow-y-auto p-1 text-xs space-y-0.5"
      >
        {filteredOptions.length === 0 ? (
          <div className="py-4 text-center text-xs text-muted-foreground">
            {emptyMessage}
          </div>
        ) : (
          filteredOptions.map((opt, index) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                id={`${listId}-${index}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                tabIndex={-1}
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-accent hover:text-accent-foreground cursor-pointer",
                  index === activeIndex && "bg-accent text-accent-foreground",
                  isSelected &&
                    "bg-primary/10 text-primary font-semibold hover:bg-primary/15"
                )}
              >
                <div className="flex flex-col min-w-0 pr-1">
                  <span className="truncate">{opt.label}</span>
                  {opt.subLabel && (
                    <span className="text-[10px] text-muted-foreground truncate">
                      {opt.subLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {opt.badge}
                  {isSelected && <Check className="size-3.5 text-primary" />}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel && selectedOption ? `${ariaLabel}: ${selectedOption.label}` : ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground shadow-2xs transition focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 text-left",
          isOpen && "ring-2 ring-primary/40 border-primary"
        )}
      >
        <span className="truncate">
          {selectedOption ? (
            <span className="flex items-center gap-1.5 truncate font-medium">
              <span>{selectedOption.label}</span>
              {selectedOption.subLabel && (
                <span className="text-[10px] text-muted-foreground">
                  {selectedOption.subLabel}
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {allowClear && selectedOption && !disabled && (
            <span
              role="button"
              onClick={handleClear}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3" />
            </span>
          )}
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground transition-transform duration-200",
              isOpen && (openUpwards ? "-rotate-180 text-primary" : "rotate-180 text-primary")
            )}
          />
        </span>
      </button>

      {isOpen && (portal ? createPortal(menu, document.body) : menu)}
    </div>
  );
}
