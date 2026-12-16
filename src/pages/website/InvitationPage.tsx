import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./wedding-tools.css";

const designs = ["Classic", "Garden", "Moonlit", "Palace"] as const;
type Design = typeof designs[number];

function InvitationFrame({ design, ink }: { design: Design; ink: string }) {
  if (design === "Garden") return <>
    <rect width="600" height="750" fill="#fff8ef" />
    <rect x="30" y="30" width="540" height="690" rx="80" stroke="#bf9557" fill="none" />
    {[0, 180].map(angle => (
      <g key={angle} transform={`rotate(${angle} 300 375) scale(${angle ? .68 : 1})`}>
        <path d="M12 340Q16 20 380 45" stroke="#527459" strokeWidth="3" fill="none" />
        {[[23,250,-20],[46,185,0],[155,73,50],[222,52,65],[295,46,75]].map(([x,y,a]) =>
          <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
            <path d="M0 0Q-42-21-24-65Q4-45 0 0" fill="#749378"/>
            <path d="M0 0Q5-42 43-52Q43-10 0 0" fill="#abc09a"/>
          </g>
        )}
        {[[100,105,1],[165,65,.65],[53,162,.55]].map(([x,y,s]) =>
          <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
            {Array.from({length: 9}, (_, i) =>
              <ellipse key={i} cy="-30" rx="21" ry="34" transform={`rotate(${40*i})`} fill={i%2 ? "#e99188" : "#f5b4a1"} />
            )}
            <circle r="22" fill="#bd535d"/><circle r="10" fill="#ffda83"/>
          </g>
        )}
      </g>
    ))}
  </>;

  if (design === "Moonlit") return <>
    <rect width="600" height="750" fill={ink}/>
    <rect width="600" height="750" fill="#130e29" opacity=".48"/>
    <rect x="22" y="22" width="556" height="706" stroke="#edcc88" fill="none"/>
    <g fill="#ffdf9e">
      <path d="M320 65a67 67 0 1 0 45 105A64 64 0 0 1 320 65"/>
      {Array.from({length: 38}, (_, i) =>
        <path key={i} d="M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10"
          transform={`translate(${46+i*137%508} ${44+i*73%154}) scale(${.35+i%5*.22})`}/>
      )}
      {[45,555].map(x => <g key={x} transform={`translate(${x} 375)`}>
        <path d="M0-150V150" stroke="#edcc88"/>
        <path d="M0-33L9 0 0 33-9 0Z"/>
      </g>)}
    </g>
  </>;

  if (design === "Palace") return <>
    <rect width="600" height="750" fill={ink}/>
    <rect x="16" y="16" width="568" height="718" stroke="#f1cc86" strokeWidth="3" fill="none"/>
    <path d="M42 706V225Q42 180 92 175Q83 123 155 120Q160 85 220 80Q268 75 300 36Q332 75 380 80Q440 85 445 120Q517 123 508 175Q558 180 558 225V706Z"
      fill="#fff3db" stroke="#d5a24f" strokeWidth="9"/>
    <g transform="translate(300 153)">
      {Array.from({length: 16}, (_, i) =>
        <path key={i} transform={`rotate(${i*22.5})`} d="M0 0Q-18-24 0-56Q18-24 0 0" fill={ink} stroke="#e4b663" strokeWidth="2"/>
      )}
      <circle r="13" fill="#d5a24f"/>
    </g>
  </>;

  return <>
    <rect width="600" height="750" fill="#fffdf8" />
    <rect x="20" y="20" width="560" height="710" fill="none" stroke={ink} strokeWidth="2" />
    <path d="M40 710V310a260 260 0 0 1 520 0v400Z" fill={ink} fillOpacity=".05" stroke={ink} />
    <g transform="translate(300 146)" fill="none" stroke={ink}>
      {Array.from({length: 12}, (_, i) => <ellipse key={i} cy="-20" rx="9" ry="20" transform={`rotate(${30*i})`} />)}
    </g>
  </>;
}

export default function InvitationPage() {
  const [params, setParams] = useSearchParams();
  const saveDate = params.get("type") === "save-date";
  const [names, setNames] = useState("");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [ink, setInk] = useState("#185783");
  const [design, setDesign] = useState<Design>("Classic");
  const textColor = design === "Moonlit" ? "#fff5de" : ink;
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
          <fieldset className="invite-designs">
            <legend>Choose a design</legend>
            <div>
              {designs.map(option => (
                <button key={option} type="button" aria-pressed={design === option} onClick={() => setDesign(option)}>
                  <svg aria-hidden="true" viewBox="0 0 600 750">
                    <InvitationFrame design={option} ink={ink}/>
                    <g fill={option === "Moonlit" ? "#fff5de" : ink} textAnchor="middle" fontFamily="Georgia, serif">
                      <text x="300" y="397" fontSize="94">A &amp; A</text>
                      <path d="M170 475h260v9H170zM210 530h180v8H210z"/>
                    </g>
                  </svg>
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="field">Couple’s names<input required maxLength={38} value={names} placeholder="Aditi & Aarav" onChange={e => setNames(e.target.value)} /></label>
          <label className="field">Wedding date<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="field">Venue or city<input required maxLength={50} value={venue} placeholder="Udaipur, Rajasthan" onChange={e => setVenue(e.target.value)} /></label>
          <label className="field">Card colour<select value={ink} onChange={e => setInk(e.target.value)}>
            <option value="#185783">Sapphire</option><option value="#12634d">Jade</option><option value="#78375c">Rose</option>
          </select></label>
          <button className="btn btn-primary" disabled={!names.trim() || !venue.trim() || !date}>Download card (SVG)</button>
          <small>Your details stay in this tab. Download the card before leaving.</small>
        </form>
        <svg ref={card} role="img" aria-label={design + " " + heading + " preview"} viewBox="0 0 600 750" width="600" height="750" fill={textColor} textAnchor="middle" fontFamily="Georgia, serif">
          <InvitationFrame design={design} ink={ink}/>
          <text x="300" y="252" fontSize="26" letterSpacing="3">{heading.toUpperCase()}</text>
          <text x="300" y="322" fontSize="23" fontStyle="italic">{saveDate ? "For the wedding of" : "Join us to celebrate"}</text>
          <text x="300" y="414" fontSize={Math.min(54, 770 / (names.trim().length || 14))}>{names.trim() || "Your names"}</text>
          <path d="M210 467h180" stroke={textColor} />
          <text x="300" y="536" fontSize="25">{formattedDate}</text>
          <text x="300" y="594" fontSize={Math.min(25, 760 / (venue.trim().length || 12))}>{venue.trim() || "Venue or city"}</text>
          <text x="300" y="668" fontSize="19" fontStyle="italic">{saveDate ? "Invitation to follow" : "With love, from both our families"}</text>
        </svg>
      </div>
    </section>
  );
}
