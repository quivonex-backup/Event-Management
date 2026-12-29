import { useId, useRef, useState } from "react";
import type { ListingChoice } from "../../lib/listingChoices";
import "./listing-picker.css";

type Props = {
  label: string;
  placeholder: string;
  options: ListingChoice[];
  selected: ListingChoice[];
  onChange: (choices: ListingChoice[]) => void;
  single?: boolean;
  disabled?: boolean;
  suffix?: string;
  loading?: boolean;
  error?: boolean;
  onSearch?: (query: string) => void;
  showSelectAll?: boolean;
};

const normal = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export default function ListingPicker({ label, placeholder, options, selected, onChange, single, disabled, suffix = "", loading, error, onSearch, showSelectAll }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const text = normal(query);
  const custom = query.trim().replace(/\s+/g, " ") + suffix;
  const matches = options.filter(option => normal(option.name).includes(text));
  const available = single
    ? matches.filter(option => !selected.some(item => item.id === option.id || normal(item.name) === normal(option.name)))
    : matches;
  const canAdd = text && !query.includes("•") && ![...options, ...selected].some(option =>
    normal(option.name) === text || normal(option.name) === normal(custom));
  const allSelected = options.length > 0 && options.every(option => selected.some(item => item.id === option.id));
  const selectAllChoice = { id: -1, name: allSelected ? "Clear all selections" : "Select all event types" };
  const rows = loading
    ? []
    : [
        ...(showSelectAll && !single && !text && options.length ? [selectAllChoice] : []),
        ...available,
        ...(canAdd ? [{ name: custom }] : []),
      ];
  const active = Math.min(cursor, rows.length - 1);

  function search(value: string) {
    setQuery(value);
    setCursor(0);
    onSearch?.(value);
  }

  function choose(choice: ListingChoice) {
    if (showSelectAll && choice.id === -1) {
      onChange(allSelected ? selected.filter(item => item.id === undefined) : [...options, ...selected.filter(item => item.id === undefined)]);
      search("");
      setOpen(true);
      input.current?.focus();
      return;
    }
    const selectedChoice = suffix && choice.id !== undefined ? { ...choice, name: choice.name + suffix } : choice;
    onChange(single ? [selectedChoice] : [...selected, selectedChoice]);
    search("");
    input.current?.focus();
    if (single) setOpen(false);
  }

  return <div className="listing-picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <label htmlFor={id}>{label}</label>
    <div className="picker-anchor">
      <input ref={input} disabled={disabled} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={open && active >= 0 ? id + "-" + active : undefined}
        autoComplete="off" maxLength={90} value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={event => { search(event.target.value); setOpen(true); }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") { setOpen(false); search(""); }
          if (event.key === "Enter" && open) {
            event.preventDefault();
            if (rows[active]) choose(rows[active]);
          }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            const next = open && rows.length ? (active + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length : 0;
            setCursor(next);
            document.getElementById(id + "-" + next)?.scrollIntoView({ block: "nearest" });
          }
        }} />
      <span aria-hidden="true">⌄</span>
      {open && <div className="picker-options" role="listbox" aria-label={label} id={id + "-list"}>
        {error && <small>Could not load the list. You can still enter a name.</small>}
        {loading ? <small>Searching…</small> : !rows.length &&
          <small>{text ? "Already selected or unavailable. Try a different name." : "Type a name to add it manually."}</small>}
        {rows.map((choice, index) => {
          const isChecked = choice.id !== undefined && choice.id !== -1 && selected.some((s) => s.id === choice.id);
          return (
            <div role="option" key={choice.id ?? "manual"} id={id + "-" + index} aria-selected={active === index}
              className={choice.id === -1 ? "picker-select-all" : undefined}
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
              onMouseDown={event => event.preventDefault()}
              onClick={() => {
                if (!single && choice.id !== undefined && choice.id !== -1 && isChecked) {
                  onChange(selected.filter((item) => item.id !== choice.id));
                } else {
                  choose(choice);
                }
              }}>
              {!single && choice.id !== undefined && choice.id !== -1 && (
                <input type="checkbox" checked={isChecked} readOnly style={{ width: "auto", margin: 0, pointerEvents: "none" }} />
              )}
              <span>{choice.id === undefined ? <>+ Add “{choice.name}” manually</> : choice.name}</span>
            </div>
          );
        })}
      </div>}
    </div>
    {!!selected.length && <div className="picker-tags">
      {selected.map(choice => <button type="button" key={choice.id ?? choice.name} aria-label={"Remove " + choice.name}
        onClick={() => onChange(selected.filter(item => item !== choice))}>
        {choice.name}{choice.id === undefined && <small>Manual</small>} <span aria-hidden="true">×</span>
      </button>)}
    </div>}
  </div>;
}
