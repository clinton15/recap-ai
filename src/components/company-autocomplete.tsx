"use client";

import { useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type CompanyAutocompleteProps = {
  id?: string;
  value: string;
  suggestions: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
};

export function CompanyAutocomplete({
  id = "company",
  value,
  suggestions,
  onChange,
  placeholder = "Acme",
  required = false,
}: CompanyAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const blurTimeoutRef = useRef<number | null>(null);

  const filtered = useMemo(() => {
    const query = value.trim().toLowerCase();
    const unique = Array.from(
      new Set(suggestions.map((item) => item.trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    if (!query) {
      return unique.slice(0, 8);
    }

    return unique
      .filter((item) => item.toLowerCase().includes(query))
      .slice(0, 8);
  }, [suggestions, value]);

  function clearBlurTimeout() {
    if (blurTimeoutRef.current !== null) {
      window.clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
  }

  return (
    <div className="relative">
      <Input
        id={id}
        value={value}
        autoComplete="off"
        placeholder={placeholder}
        required={required}
        role="combobox"
        aria-expanded={open && filtered.length > 0}
        aria-controls={`${id}-suggestions`}
        aria-autocomplete="list"
        onFocus={() => {
          clearBlurTimeout();
          setOpen(true);
        }}
        onBlur={() => {
          // Delay so a click on a suggestion registers before the list closes.
          blurTimeoutRef.current = window.setTimeout(() => {
            setOpen(false);
          }, 120);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
      />

      {open && filtered.length > 0 && (
        <ul
          id={`${id}-suggestions`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-md border bg-white py-1 shadow-md"
        >
          {filtered.map((suggestion) => {
            const isExact =
              suggestion.trim().toLowerCase() === value.trim().toLowerCase();

            return (
              <li key={suggestion} role="option" aria-selected={isExact}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full px-3 py-2 text-left text-sm hover:bg-slate-100",
                    isExact && "bg-slate-50 font-medium"
                  )}
                  onMouseDown={(event) => {
                    // Prevent input blur from winning the race.
                    event.preventDefault();
                  }}
                  onClick={() => {
                    clearBlurTimeout();
                    onChange(suggestion);
                    setOpen(false);
                  }}
                >
                  {suggestion}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
