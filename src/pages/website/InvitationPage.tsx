import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./wedding-tools.css";

export default function InvitationPage() {
  const [params, setParams] = useSearchParams();
  const saveDate = params.get("type") === "save-date";
  const [names, setNames] = useState("");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [ink, setInk] = useState("#185783");
  const card = useRef<SVGSVGElement>(null);
  const heading = saveDate ? "Save the date" : "Wedding invitation";
  const formattedDate = date ? new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) : "Your wedding date";

  function download() {
    if (!card.current) return;
    const source = new XMLSerializer().serializeToString(card.current);
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = saveDate ? "save-the-date.svg" : "wedding-invitation.svg";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return (
    <section className="container ek-page wedding-tools">
      <h1>Wedding invitation maker</h1>
      <div className="invitation-layout">
        <form className="card" onSubmit={event => { event.preventDefault(); download(); }}>
          <div className="wedding-options">
            <button type="button" className="btn btn-secondary" aria-pressed={!saveDate} onClick={() => setParams({})}>Wedding card</button>
            <button type="button" className="btn btn-secondary" aria-pressed={saveDate} onClick={() => setParams({ type: "save-date" })}>Save the date</button>
          </div>
          <label className="field">Couple’s names<input required maxLength={38} value={names} placeholder="Aditi & Aarav" onChange={e => setNames(e.target.value)} /></label>
          <label className="field">Wedding date<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="field">Venue or city<input required maxLength={50} value={venue} placeholder="Udaipur, Rajasthan" onChange={e => setVenue(e.target.value)} /></label>
          <label className="field">Card colour<select value={ink} onChange={e => setInk(e.target.value)}>
            <option value="#185783">Sapphire</option><option value="#12634d">Jade</option><option value="#78375c">Rose</option>
          </select></label>
          <button className="btn btn-primary" disabled={!names.trim() || !venue.trim() || !date}>Download card (SVG)</button>
          <small>Your details stay in this tab. Download the card before leaving.</small>
        </form>
        <svg ref={card} role="img" aria-label={heading + " preview"} viewBox="0 0 600 750" width="600" height="750" fill={ink} textAnchor="middle" fontFamily="Georgia, serif">
          <rect width="600" height="750" fill="#fffdf8" />
          <rect x="20" y="20" width="560" height="710" fill="none" stroke={ink} strokeWidth="2" />
          <path d="M40 710V310a260 260 0 0 1 520 0v400Z" fill={ink} fillOpacity=".05" stroke={ink} />
          <g transform="translate(300 146)" fill="none" stroke={ink}>
            {Array.from({length: 12}, (_, i) => <ellipse key={i} cy="-20" rx="9" ry="20" transform={`rotate(${30*i})`} />)}
          </g>
          <text x="300" y="252" fontSize="26" letterSpacing="3">{heading.toUpperCase()}</text>
          <text x="300" y="322" fontSize="23" fontStyle="italic">{saveDate ? "For the wedding of" : "Join us to celebrate"}</text>
          <text x="300" y="414" fontSize={Math.min(54, 770 / (names.trim().length || 14))}>{names.trim() || "Your names"}</text>
          <path d="M210 467h180" stroke={ink} />
          <text x="300" y="536" fontSize="25">{formattedDate}</text>
          <text x="300" y="594" fontSize={Math.min(25, 760 / (venue.trim().length || 12))}>{venue.trim() || "Venue or city"}</text>
          <text x="300" y="668" fontSize="19" fontStyle="italic">{saveDate ? "Invitation to follow" : "With love, from both our families"}</text>
        </svg>
      </div>
    </section>
  );
}
