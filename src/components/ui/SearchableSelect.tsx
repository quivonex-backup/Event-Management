import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import "./searchable-select.css";

type ParsedOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

function extractText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return extractText(node.props.children);
  return "";
}

function parseOptions(children: ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)) return;
    if (child.type === "option") {
      const label = extractText(child.props.children).trim();
      const value = child.props.value !== undefined ? String(child.props.value) : label;
      result.push({ value, label: label || value, disabled: child.props.disabled });
    } else if (child.type === "optgroup") {
      result.push(...parseOptions(child.props.children));
    } else if (child.props.children) {
      result.push(...parseOptions(child.props.children));
    }
  });
  return result;
}

export type SearchableSelectProps = {
  id?: string;
  name?: string;
  value?: string | number | null;
  defaultValue?: string | number;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  style?: CSSProperties;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
  onBlur?: () => void;
  onChange?: (event: { target: { value: string } }) => void;
  children?: ReactNode;
};

export default function SearchableSelect({
  id,
  name,
  value,
  defaultValue,
  disabled = false,
  required = false,
  className = "",
  style,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
  onBlur,
  onChange,
  children,
}: SearchableSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [uncontrolled, setUncontrolled] = useState(
    defaultValue !== undefined ? String(defaultValue) : "",
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? (value === null ? "" : String(value)) : uncontrolled;
  const options = useMemo(() => parseOptions(children), [children]);

  const selectedOption = options.find((opt) => opt.value === currentValue) ?? options[0];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = requestAnimationFrame(() => searchRef.current?.focus());
    function handleOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => {
      cancelAnimationFrame(timer);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open, onBlur]);

  function selectValue(nextValue: string) {
    if (!isControlled) setUncontrolled(nextValue);
    onChange?.({ target: { value: nextValue } });
    setOpen(false);
    setQuery("");
    onBlur?.();
  }

  return (
    <div
      ref={rootRef}
      className={`ek-sselect ${open ? "is-open" : ""} ${className}`.trim()}
      style={style}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          setOpen(false);
          onBlur?.();
        }
      }}
    >
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          name={name}
          value={currentValue}
          onChange={() => {}}
          style={{
            position: "absolute",
            opacity: 0,
            pointerEvents: "none",
            width: 1,
            height: 1,
            bottom: 0,
            left: "50%",
          }}
        />
      )}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        className="ek-sselect-trigger"
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
      >
        <span className={`ek-sselect-value ${currentValue === "" ? "is-placeholder" : ""}`}>
          {selectedOption?.label || "Select…"}
        </span>
        <svg
          className="ek-sselect-chevron"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          className="ek-sselect-menu"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="ek-sselect-search-wrap">
            <input
              ref={searchRef}
              type="search"
              className="ek-sselect-search"
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const firstEnabled = filtered.find((o) => !o.disabled);
                  if (firstEnabled) selectValue(firstEnabled.value);
                }
              }}
            />
          </div>
          <div id={listId} role="listbox" className="ek-sselect-list">
            {filtered.length === 0 ? (
              <div className="ek-sselect-empty">No matching options</div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    className={`ek-sselect-option ${isSelected ? "is-selected" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectValue(opt.value);
                    }}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <span aria-hidden="true">✓</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
