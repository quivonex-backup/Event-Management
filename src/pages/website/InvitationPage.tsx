import { fetchEventTypes } from "../../api/platform";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./wedding-tools.css";

const designs = [
  "Shubh Vivah",
  "Mandap",
  "Marigold",
  "Palace",
  "Classic",
  "Garden",
  "Moonlit",
  "Minimal",
  "Pastel",
  "Neelkanth",
  "New Beginnings",
  "At Last",
  "Beyond Words",
  "Sangeet Night",
  "Haldi Glow",
  "Mehndi",
  "Royal Udaipur",
  "Lotus Pond",
  "Banaras",
  "Jaipur Pink",
] as const;
export type Design = typeof designs[number];

const artwork = import.meta.glob<string>("../../assets/invitations/*.jpg", {
  eager: true, import: "default", query: "?url",
});

export function backgroundFor(option: Design) {
  return artwork["../../assets/invitations/" + option.toLowerCase().replaceAll(" ", "-") + ".jpg"];
}

function fittedSize(text: string, max: number, width: number) {
  return Math.min(max, width / Math.max(1, Array.from(text).reduce((sum, char) =>
    sum + (/[MW@]/.test(char) ? 1 : /[a-z0-9 ]/.test(char) ? .55 : .78), 0)));
}

const fallbackEvents = ["Wedding", "Engagement", "Birthday", "Anniversary", "Baby shower", "Housewarming", "Corporate event"];
const ceremonies = ["Haldi", "Mehndi", "Sangeet"];

function designsFor(event: string): readonly Design[] {
  if (/haldi/i.test(event)) return ["Haldi Glow", "Marigold", "Jaipur Pink", "Garden"];
  if (/meh[e]?ndi/i.test(event)) return ["Mehndi", "Garden", "Neelkanth", "Lotus Pond"];
  if (/sangeet|cocktail/i.test(event)) return ["Sangeet Night", "Moonlit", "Palace", "Neelkanth"];
  if (/engagement|anniversary|reception/i.test(event)) return ["At Last", "Beyond Words", "Royal Udaipur", "Moonlit", "Garden", "Classic"];
  if (/birthday|party/i.test(event)) return ["Pastel", "Moonlit", "Jaipur Pink", "Sangeet Night", "Garden", "Beyond Words"];
  if (/baby|naming/i.test(event)) return ["New Beginnings", "Pastel", "Garden", "Lotus Pond"];
  if (/corporate|conference|business/i.test(event)) return ["Minimal", "Classic", "Neelkanth", "Palace"];
  if (/house|puja|religious/i.test(event)) return ["Marigold", "Mandap", "Banaras", "Lotus Pond"];
  if (/wedding|marriage/i.test(event)) return designs;
  return ["Classic", "Minimal", "Garden", "Moonlit", "Pastel", "Palace"];
}

export default function InvitationPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [events, setEvents] = useState(fallbackEvents);
  const [names, setNames] = useState("");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [ink, setInk] = useState("");
  const [authPrompt, setAuthPrompt] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const card = useRef<SVGSVGElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const lastDesign = useRef<Design | null>(null);
  const eventInput = params.get("event") ?? "";
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const choices = [...new Set(["All", ...fallbackEvents, ...events, ...ceremonies])];
  const query = eventInput.trim().toLowerCase();
  const matches = choices.some(item => item.toLowerCase() === query)
    ? choices : choices.filter(item => item.toLowerCase().includes(query));
  const expanded = menuOpen && matches.length > 0;

  function toggleMenu(open: boolean) {
    setMenuOpen(open);
    setActive(-1);
  }

  function selectEvent(value: string) {
    change("event", value);
    toggleMenu(false);
  }

  useEffect(() => {
    if (expanded && active >= 0) {
      document.getElementById("invite-event-" + active)?.scrollIntoView({ block: "nearest" });
    }
  }, [active, expanded]);
  const showAll = eventInput.trim().toLowerCase() === "all";
  const [customOccasion, setCustomOccasion] = useState("");
  const occasion = (showAll ? customOccasion : eventInput).trim() || "Wedding";
  const saveDate = params.get("type") === "save-date";
  const options = showAll ? designs : designsFor(occasion);
  const design = options.find(option => option === params.get("design"));
  const couple = /wedding|engagement|marriage|anniversary|reception|haldi|meh[e]?ndi|sangeet/i.test(occasion);
  const sample = couple ? "Veera & Aarav" : /corporate|business|conference/i.test(occasion) ? "Annual Summit" : /birthday/i.test(occasion) ? "Aarav" : "The Sharma Family";
  const heading = saveDate ? "Save the date" : occasion;
  const formattedDate = date ? new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) : "Sunday, 12 December 2027";

  useEffect(() => {
    let active = true;
    fetchEventTypes().then(types => {
      if (active && types.length) setEvents(types.map(type => type.name));
    }).catch(() => { /* Keep the local event list when offline. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (design) {
      lastDesign.current = design;
      back.current?.focus({ preventScroll: true });
      back.current?.scrollIntoView({ block: "start" });
    } else if (lastDesign.current) {
      const previous = document.getElementById("invite-" + designs.indexOf(lastDesign.current));
      previous?.focus({ preventScroll: true });
      previous?.scrollIntoView({ block: "center" });
      lastDesign.current = null;
    }
  }, [design]);

  function change(key: string, value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setAuthPrompt(false);
    setDownloadError(false);
    setParams(next, { replace: !value || key !== "design" });
  }

  function preview(option: Design, editing = false) {
    const dark = ["Moonlit", "Neelkanth", "Sangeet Night"].includes(option);
    const accent = dark ? "#f7cf82" : "#98601d";
    const defaultInk = ["Garden", "Mehndi", "New Beginnings"].includes(option) ? "#234e40" : "#782537";
    const color = dark ? (ink === "#12634d" ? "#b9efdc" : ink === "#78375c" ? "#ffd4e1" : ink === "#185783" ? "#cbeaff" : "#fff5de") : ink || defaultInk;
    const title = names.trim() || sample;
    const location = venue.trim() || "Udaipur, Rajasthan";
    const textOffset = option === "Palace" || option === "Banaras" ? -65
      : option === "Sangeet Night" ? -38 : option === "Shubh Vivah" ? 25 : 0;
    return (
      <svg ref={editing ? card : undefined} xmlns="http://www.w3.org/2000/svg"
        role="img" aria-label={option + " " + heading + " preview"} viewBox="0 0 600 750"
        width="600" height="750" fill={color} textAnchor="middle" fontFamily="Georgia, serif">
        <image href={backgroundFor(option)} width="600" height="750" preserveAspectRatio="none" />
        <g transform={`translate(0 ${textOffset})`}>
        <text x="300" y="239" fontSize="20" letterSpacing="3" fill={accent}>
          {saveDate ? "SAVE THE DATE" : "YOU ARE INVITED"}
        </text>
        <text x="300" y="292" fontSize={fittedSize(occasion, 34, 365)}>{occasion}</text>
        <g fill={accent} stroke={accent} transform="translate(300 323)">
          <path d="M-84 0H-15M15 0H84" />
          <path d="M0 -6L6 0L0 6L-6 0Z" />
          <circle cx="-12" r="2"/><circle cx="12" r="2"/>
        </g>
        <text x="300" y="399" fontSize={fittedSize(title, 62, 415)} fontStyle="italic">{title}</text>
        <text x="300" y="462" fontSize="22">{formattedDate}</text>
        <text x="300" y="508" fontSize={fittedSize(location, 23, 315)}>{location}</text>
        </g>
      </svg>
    );
  }

  async function download() {
    setDownloadError(false);
    if (!user) {
      setAuthPrompt(true);
      return;
    }
    if (!card.current) return;
    // Embed only the selected artwork so the downloaded SVG works offline.
    const copy = card.current.cloneNode(true) as SVGSVGElement;
    const image = copy.querySelector("image");
    if (!image) return;
    try {
      const response = await fetch(image.href.baseVal);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      image.setAttribute("href", data);
    } catch {
      setDownloadError(true);
      return;
    }
    const source = new XMLSerializer().serializeToString(copy);
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = saveDate ? "save-the-date.svg" : occasion.toLowerCase().replace(/\s+/g, "-") + "-invitation.svg";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }


  return (
    <section className="container ek-page wedding-tools">
      {!design ? (
        <>
          <h1>Invitation cards</h1>
          <div className="invite-toolbar">
            <div className="field invite-event-picker">
              <label htmlFor="invite-event">Event type (choose or type your own)</label>
              <input id="invite-event" role="combobox" value={eventInput} maxLength={42}
                aria-autocomplete="list" aria-expanded={expanded} aria-controls="invitation-events"
                aria-activedescendant={expanded && active >= 0 ? "invite-event-" + active : undefined}
                placeholder="Wedding" autoComplete="off"
                onFocus={e => { e.target.select(); toggleMenu(true); }}
                onClick={() => toggleMenu(true)} onBlur={() => toggleMenu(false)}
                onChange={e => { change("event", e.target.value); toggleMenu(true); }}
                onKeyDown={e => {
                  if (e.key === "Escape") toggleMenu(false);
                  if (e.key === "Enter" && expanded && active >= 0) {
                    e.preventDefault();
                    selectEvent(matches[active]);
                  }
                  if (matches.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                    e.preventDefault();
                    setMenuOpen(true);
                    setActive(e.key === "ArrowDown" ? (active + 1) % matches.length
                      : active <= 0 ? matches.length - 1 : active - 1);
                  }
                }} />
              <ul id="invitation-events" role="listbox" aria-label="Event types" hidden={!expanded}>
                {matches.map((item, index) => (
                  <li key={item} id={"invite-event-" + index} role="option"
                    aria-selected={item === eventInput} data-active={index === active}
                    onMouseDown={e => e.preventDefault()} onClick={() => selectEvent(item)}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <button className="btn btn-secondary" onClick={() => change("event", "All")}>All designs</button>
            <div className="wedding-options">
              <button className="btn btn-secondary" aria-pressed={!saveDate} onClick={() => change("type")}>Invitation</button>
              <button className="btn btn-secondary" aria-pressed={saveDate} onClick={() => change("type", "save-date")}>Save the date</button>
            </div>
          </div>
          <p aria-live="polite">Choose from {options.length} designs to personalise your card.</p>
          <div className="invite-gallery">
            {options.map(option => (
              <button key={option} id={"invite-" + designs.indexOf(option)}
                aria-label={"Personalise " + option} onClick={() => change("design", option)}>
                {preview(option)}
                <strong>{option}</strong>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <button ref={back} className="btn btn-secondary invite-back" onClick={() => change("design")}>
            &larr; Back to all designs
          </button>
          <div className="invitation-layout">
            {preview(design, true)}
            <form className="card" onSubmit={event => { event.preventDefault(); download(); }}>
              <div>
                <small>{occasion} &middot; {design}</small>
                <h1>Personalise your card</h1>
              </div>
              {showAll && (
                <label className="field">Event type
                  <input value={customOccasion} maxLength={42} placeholder="Wedding"
                    onChange={e => setCustomOccasion(e.target.value)} />
                </label>
              )}
              <label className="field">{couple ? "Couple’s names" : "Name or event title"}
                <input required maxLength={38} value={names} placeholder={sample} onChange={e => setNames(e.target.value)} />
              </label>
              <label className="field">Event date<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
              <label className="field">Venue or city<input required maxLength={50} value={venue} placeholder="Udaipur, Rajasthan" onChange={e => setVenue(e.target.value)} /></label>
              <label className="field">Text colour<select value={ink} onChange={e => setInk(e.target.value)}>
                <option value="">Designer&rsquo;s choice</option>
                <option value="#185783">Blue</option>
                <option value="#12634d">Green</option>
                <option value="#78375c">Rose</option>
              </select></label>
              {!user && authPrompt && (
                <div className="alert alert-error" role="alert" style={{ display: "grid", gap: "0.55rem" }}>
                  <span>Please log in or register first to download your invitation card.</span>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <Link className="btn btn-primary btn-sm" to="/login?redirect=/invitations">
                      Log in
                    </Link>
                    <Link className="btn btn-secondary btn-sm" to="/register?redirect=/invitations">
                      Register
                    </Link>
                  </div>
                </div>
              )}
              {downloadError && <p role="alert">Could not load the artwork. Please try again.</p>}
              <button className="btn btn-primary" disabled={!names.trim() || !venue.trim() || !date}>Download card (SVG)</button>
              <small>Your details stay in this tab. Download the card before leaving.</small>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
