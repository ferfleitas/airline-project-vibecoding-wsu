"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { Icon } from "@/components/shell/icon";
import { parseSearchResponse, SEARCH_KIND_ICON, type SearchResponse, type SearchResult } from "@/lib/search-types";
import { cn } from "@/lib/utils";

const PLACEHOLDER = "Search flights, agents, approvals, rules, settings";
const DEBOUNCE_MS = 150;

type Status = "idle" | "loading" | "ready" | "failed";

async function fetchResults(term: string, signal?: AbortSignal): Promise<SearchResponse | null> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { cache: "no-store", signal });
  if (!response.ok) return null;
  return parseSearchResponse(await response.json());
}

function fallbackHref(term: string, response: SearchResponse | null): string | null {
  const results = response?.groups.flatMap((group) => group.results) ?? [];
  if (results.length === 0) return term ? null : "/airport#bank";
  const onlyFlights = response?.groups.every((group) => group.kind === "flight") ?? false;
  if (onlyFlights && results.length > 1) return `/airport?q=${encodeURIComponent(term)}#bank`;
  return results[0].href;
}

export function GlobalSearch({
  inputId,
  variant,
  inputRef,
  onNavigate,
}: {
  inputId: string;
  variant: "header" | "drawer";
  inputRef?: RefObject<HTMLInputElement | null>;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const listId = useId();
  const ownRef = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownRef;
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [shortcut, setShortcut] = useState("Ctrl K");
  const settled = useRef<{ term: string; response: SearchResponse | null } | null>(null);

  const flat = useMemo(() => response?.groups.flatMap((group) => group.results) ?? [], [response]);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setShortcut("⌘K");
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = term.trim();
    const controller = new AbortController();
    setStatus("loading");
    const timer = window.setTimeout(() => {
      fetchResults(trimmed, controller.signal)
        .then((next) => {
          settled.current = { term: trimmed, response: next };
          setResponse(next);
          setActiveIndex(-1);
          setStatus(next ? "ready" : "failed");
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setStatus("failed");
        });
    }, trimmed ? DEBOUNCE_MS : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term, open]);

  function go(href: string) {
    setOpen(false);
    setTerm("");
    setActiveIndex(-1);
    input.current?.blur();
    onNavigate?.();
    router.push(href);
  }

  async function submit() {
    const chosen = flat[activeIndex];
    if (open && chosen) {
      go(chosen.href);
      return;
    }
    const trimmed = term.trim();
    let latest = settled.current?.term === trimmed ? settled.current.response : null;
    if (!latest && trimmed) {
      try {
        latest = await fetchResults(trimmed);
      } catch {
        latest = null;
      }
    }
    const href = fallbackHref(trimmed, latest);
    if (href) go(href);
    else setOpen(true);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (flat.length === 0) return;
      const count = flat.length;
      setActiveIndex((current) => {
        if (event.key === "ArrowDown") return (current + 1) % count;
        return current <= 0 ? count - 1 : current - 1;
      });
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (open) {
        setOpen(false);
        setActiveIndex(-1);
      } else if (term) {
        setTerm("");
      } else {
        input.current?.blur();
      }
    }
  }

  const activeId = activeIndex >= 0 && flat[activeIndex] ? `${listId}-${activeIndex}` : undefined;

  return (
    <form
      role="search"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void submit();
      }}
      className={cn("relative", variant === "header" ? "mx-4 hidden h-7 max-w-lg flex-1 md:block" : "mx-2 mb-2 md:hidden")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={inputId} className="sr-only">Search everything in the console</label>
      <Icon name="search" className={cn("pointer-events-none absolute left-2 text-[15px] text-faint", variant === "header" ? "top-1.5" : "top-2")} />
      <input
        id={inputId}
        ref={input}
        name="q"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
        spellCheck={false}
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={PLACEHOLDER}
        className={cn(
          "w-full rounded-lg pl-7 pr-12 text-[12px] text-ink outline-none placeholder:text-faint focus:ring-1 focus:ring-primary-container",
          variant === "header" ? "h-7 bg-canvas" : "h-8 bg-surface",
        )}
      />
      {variant === "header" && !term ? (
        <kbd className="pointer-events-none absolute right-1.5 top-1 rounded border border-hairline bg-surface px-1 font-mono text-[10px] leading-4 text-faint">{shortcut}</kbd>
      ) : (
        <button type="submit" aria-label="Search" className={cn("absolute right-1 flex h-5 w-5 items-center justify-center rounded-full text-primary", variant === "header" ? "top-1" : "top-1.5")}>
          <Icon name="arrow_forward" className="text-[14px]" />
        </button>
      )}
      {open ? (
        <div
          className={cn(
            "overflow-hidden rounded-xl border border-hairline bg-canvas text-ink",
            variant === "header" ? "absolute left-0 right-0 top-full z-50 mt-1 min-w-[26rem] shadow-xl" : "mt-1 shadow-sm",
          )}
        >
          <Results
            listId={listId}
            term={term.trim()}
            status={status}
            response={response}
            activeIndex={activeIndex}
            onHover={setActiveIndex}
            onChoose={(result) => go(result.href)}
            maxHeight={variant === "header" ? "max-h-[min(70vh,560px)]" : "max-h-[50vh]"}
          />
          {variant === "header" ? (
            <div className="flex items-center gap-3 border-t border-hairline bg-surface px-3 py-1.5 text-[11px] text-faint">
              <span><kbd className="font-mono">↑</kbd> <kbd className="font-mono">↓</kbd> to move</span>
              <span><kbd className="font-mono">Enter</kbd> to open</span>
              <span><kbd className="font-mono">Esc</kbd> to close</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

function Results({
  listId,
  term,
  status,
  response,
  activeIndex,
  onHover,
  onChoose,
  maxHeight,
}: {
  listId: string;
  term: string;
  status: Status;
  response: SearchResponse | null;
  activeIndex: number;
  onHover: (index: number) => void;
  onChoose: (result: SearchResult) => void;
  maxHeight: string;
}) {
  const activeRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (status === "failed") {
    return <p className="px-3 py-3 text-[12px] text-muted">Search is not available right now.</p>;
  }
  if (!response) {
    return <p className="px-3 py-3 text-[12px] text-muted">Searching…</p>;
  }
  if (response.groups.length === 0) {
    return (
      <p className="px-3 py-3 text-[12px] text-muted">
        {status === "loading" ? "Searching…" : `Nothing matches “${term}”. Try a flight like A31, a station like STL, an agent, or a rule like R05.`}
      </p>
    );
  }

  let index = -1;
  return (
    <ul id={listId} role="listbox" aria-label="Search results" className={cn("overflow-y-auto py-1", maxHeight, status === "loading" && "opacity-70")}>
      {response.groups.map((group) => (
        <li key={group.kind} role="presentation">
          <div className="px-3 pb-0.5 pt-2 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
            {term ? group.label : group.kind === "page" ? "Go to" : group.label}
          </div>
          <ul role="group" aria-label={group.label}>
            {group.results.map((result) => {
              index += 1;
              const position = index;
              const active = position === activeIndex;
              return (
                <li
                  key={result.id}
                  id={`${listId}-${position}`}
                  ref={active ? activeRef : undefined}
                  role="option"
                  aria-selected={active}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => {
                    if (!active) onHover(position);
                  }}
                  onClick={() => onChoose(result)}
                  className={cn("mx-1 flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5", active ? "bg-primary-tint" : "hover:bg-surface")}
                >
                  <Icon name={SEARCH_KIND_ICON[result.kind]} className={cn("mt-0.5 text-[16px]", active ? "text-primary" : "text-muted")} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-ink">{result.title}</span>
                    <span className="block truncate text-[11.5px] text-muted">{result.subtitle}</span>
                  </span>
                  {active ? <Icon name="keyboard_return" className="mt-0.5 text-[14px] text-primary" /> : null}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
