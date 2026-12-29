import { useEffect, useRef, useState } from "react";

import {
  applyDocumentTheme,
  getSavedTheme,
  setActiveTheme,
  subscribeThemeChanges,
  themes,
  type ThemeName,
} from "../lib/theme";

export default function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<ThemeName>(getSavedTheme);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    return subscribeThemeChanges((next) => {
      setTheme(next);
    });
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        wrapRef.current &&
        event.target instanceof Node &&
        !wrapRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const current = themes.find((t) => t.value === theme) ?? themes[0];

  function selectTheme(next: ThemeName) {
    setTheme(next);
    setActiveTheme(next, true);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="ek-theme-picker">
      <style>{`
        .ek-theme-picker {
          position: relative;
          z-index: 20;
        }

        .ek-theme-trigger {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          min-height: 2.35rem;
          padding: 0.35rem 0.7rem;
          background: var(--soft);
          color: var(--text);
          border: 1px solid var(--border);
          border-radius: 999px;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: border-color 140ms ease, background-color 140ms ease;
        }

        .ek-theme-trigger:hover {
          border-color: var(--primary);
        }

        .ek-theme-dots {
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
        }

        .ek-theme-dot {
          width: .9rem;
          height: .9rem;
          box-shadow: inset 0 0 0 1px rgb(0 0 0 / 12%);
          border-radius: 999px;
          display: inline-block;
        }

        .ek-theme-popover {
          position: absolute;
          top: calc(100% + 0.5rem);
          right: 0;
          z-index: 120;
          width: 15.5rem;
          max-width: calc(100vw - 2rem);
          padding: 0.65rem;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          box-shadow: 0 18px 42px rgba(18, 22, 33, 0.22);
          display: grid;
          gap: 0.35rem;
        }

        .ek-theme-option {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.65rem;
          width: 100%;
          padding: 0.5rem 0.65rem;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 0.65rem;
          color: var(--text);
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          text-align: left;
        }

        .ek-theme-option:is(:hover, :focus-visible) {
          border-color: var(--field-border);
          background: var(--soft);
        }

        .ek-theme-option[aria-checked="true"] {
          background: var(--soft);
          border-color: var(--primary);
          color: var(--primary-dark);
          font-weight: 700;
        }

        @media (max-width: 74rem) {
          .ek-theme-popover {
            position: static;
            width: 100%;
            max-width: none;
            margin-top: 0.4rem;
            box-shadow: none;
          }
        }
      `}</style>

      <button
        type="button"
        className="ek-theme-trigger"
        aria-expanded={open}
        aria-label={`Color palette: ${current.label}`}
        title={`Theme: ${current.label}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ek-theme-dots" aria-hidden="true">
          <span
            className="ek-theme-dot"
            style={{ background: current.primary }}
          />
          <span
            className="ek-theme-dot"
            style={{ background: current.accent }}
          />
        </span>
        {!compact && <span>{current.label}</span>}
        <span aria-hidden="true" style={{ fontSize: "0.72rem", opacity: 0.8, transition: "transform 160ms ease", transform: open ? "rotate(180deg)" : "none" }}>▾</span>
      </button>

      {open && (
        <div
          className="ek-theme-popover"
          role="radiogroup"
          aria-label="Choose color palette"
        >
          {themes.map((option) => {
            const selected = option.value === theme;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                className="ek-theme-option"
                onClick={() => selectTheme(option.value)}
              >
                <span className="ek-theme-dots">
                  <span
                    className="ek-theme-dot"
                    style={{ background: option.primary }}
                  />
                  <span
                    className="ek-theme-dot"
                    style={{ background: option.accent }}
                  />
                  <span style={{ marginLeft: "0.3rem" }}>{option.label}</span>
                </span>
                {selected && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
