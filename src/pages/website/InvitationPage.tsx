import { useRef, useState } from "react";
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
type Design = typeof designs[number];

function InvitationFrame({ design, ink }: { design: Design; ink: string }) {
  if (design === "Shubh Vivah") return <>
    <rect width="600" height="750" fill="#fff8eb" />
    <rect x="16" y="16" width="568" height="718" stroke="#9f1239" strokeWidth="4" fill="none" />
    <rect x="26" y="26" width="548" height="698" stroke="#d97706" strokeWidth="2" fill="none" />
    {/* Corner ornamental brackets */}
    {[[26, 26, 1, 1], [574, 26, -1, 1], [26, 724, 1, -1], [574, 724, -1, -1]].map(([x, y, sx, sy], idx) => (
      <g key={idx} transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
        <path d="M0 36V0H36" stroke="#9f1239" strokeWidth="4" fill="none" />
        <circle cx="14" cy="14" r="4" fill="#d97706" />
      </g>
    ))}
    {/* Mango-leaf & marigold Toran */}
    <path d="M40 48Q170 86 300 48Q430 86 560 48" stroke="#15803d" strokeWidth="3" fill="none" />
    {[80, 140, 200, 260, 340, 400, 460, 520].map((x, i) => (
      <g key={x} transform={`translate(${x} ${i % 2 === 0 ? 58 : 66})`}>
        <path d="M-8 0Q0 18 8 0Z" fill="#16a34a" />
        <circle cy="16" r="5" fill="#f59e0b" />
      </g>
    ))}
    {/* Sacred Kalash with coconut & mango leaves */}
    <g transform="translate(300 124)">
      <path d="M-24 -6Q-12 -24 0 -10Q12 -24 24 -6" fill="#16a34a" />
      <circle cy="-12" r="9" fill="#92400e" />
      <path d="M-16 0H16L22 24Q0 34 -22 24Z" fill="#d97706" stroke="#9f1239" strokeWidth="2" />
      <text y="52" textAnchor="middle" fill="#9f1239" fontSize="16" fontWeight="700">|| श्री गणेशाय नमः ||</text>
    </g>
    {/* Bottom Diyas */}
    {[110, 490].map((x) => (
      <g key={x} transform={`translate(${x} 675)`}>
        <path d="M0 -18Q7 -6 0 0Q-7 -6 0 -18Z" fill="#f59e0b" />
        <path d="M-18 0H18Q12 14 0 14Q-12 14 -18 0Z" fill="#9f1239" />
      </g>
    ))}
  </>;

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

  if (design === "Marigold") return <>
    <rect width="600" height="750" fill="#fff9eb" />
    <rect x="18" y="18" width="564" height="714" stroke="#ea580c" strokeWidth="3" fill="none" />
    <rect x="28" y="28" width="544" height="694" stroke="#f59e0b" strokeWidth="1.5" fill="none" />
    {[90, 210, 390, 510].map((x, idx) => (
      <g key={x} transform={`translate(${x} 28)`}>
        <line x1="0" y1="0" x2="0" y2={idx % 2 === 0 ? 110 : 80} stroke="#d97706" strokeWidth="2" />
        {[30, 58, 86].slice(0, idx % 2 === 0 ? 3 : 2).map((y, j) => (
          <circle key={j} cx="0" cy={y} r="13" fill={j % 2 === 0 ? "#f59e0b" : "#ea580c"} />
        ))}
        <circle cx="0" cy={idx % 2 === 0 ? 114 : 84} r="7" fill="#dc2626" />
      </g>
    ))}
    <path d="M60 690Q300 640 540 690" stroke="#f59e0b" strokeWidth="2.5" fill="none" />
  </>;

  if (design === "Minimal") return <>
    <rect width="600" height="750" fill="#ffffff" />
    <rect x="28" y="28" width="544" height="694" stroke={ink} strokeWidth="1" fill="none" opacity="0.35" />
    <rect x="40" y="40" width="520" height="670" stroke={ink} strokeWidth="2" fill="none" />
    <line x1="220" y1="130" x2="380" y2="130" stroke={ink} strokeWidth="1.5" opacity="0.6" />
    <circle cx="300" cy="130" r="5" fill={ink} />
    <line x1="220" y1="620" x2="380" y2="620" stroke={ink} strokeWidth="1.5" opacity="0.6" />
  </>;

  if (design === "Mandap") return <>
    <rect width="600" height="750" fill="#fdf6ec" />
    <rect x="20" y="20" width="560" height="710" stroke="#9f1239" strokeWidth="3" fill="none" />
    <rect x="52" y="130" width="22" height="560" fill="#b45309" opacity="0.18" stroke="#b45309" strokeWidth="2" />
    <rect x="526" y="130" width="22" height="560" fill="#b45309" opacity="0.18" stroke="#b45309" strokeWidth="2" />
    <path d="M40 130Q300 50 560 130" fill="#9f1239" fillOpacity="0.08" stroke="#9f1239" strokeWidth="3" />
    {[180, 300, 420].map((x) => (
      <g key={x} transform={`translate(${x} 105)`}>
        <line x1="0" y1="0" x2="0" y2="28" stroke="#b45309" strokeWidth="2" />
        <path d="M-10 28Q0 16 10 28L12 42H-12Z" fill="#d97706" />
        <circle cx="0" cy="46" r="3" fill="#9f1239" />
      </g>
    ))}
  </>;

  if (design === "Pastel") return <>
    <rect width="600" height="750" fill="#fdf2f7" />
    <path d="M45 710V290a255 255 0 0 1 510 0v420Z" fill="#ffffff" stroke="#f9a8d4" strokeWidth="3" />
    <path d="M70 710V300a230 230 0 0 1 460 0v410Z" fill="none" stroke="#a7f3d0" strokeWidth="2.5" />
    <circle cx="300" cy="120" r="18" fill="#fbcfe8" />
    <circle cx="272" cy="126" r="11" fill="#a7f3d0" />
    <circle cx="328" cy="126" r="11" fill="#a7f3d0" />
  </>;

  if (design === "Neelkanth") return <>
    <rect width="600" height="750" fill="#134e4a" />
    <rect x="36" y="36" width="528" height="678" rx="16" fill="#2dd4bf" fillOpacity="0.22" stroke="#99f6e4" strokeWidth="2" />
    <circle cx="130" cy="140" r="68" fill="#0f766e" opacity="0.65" />
    <path d="M90 190Q150 90 210 170" stroke="#fde68a" strokeWidth="3" fill="none" />
  </>;

  if (design === "New Beginnings") return <>
    <rect width="600" height="750" fill="#ecfdf5" />
    <rect x="20" y="20" width="560" height="710" stroke="#16a34a" strokeWidth="2" fill="none" />
    <path d="M0 620Q300 540 600 620V750H0Z" fill="#bbf7d0" />
    <circle cx="110" cy="110" r="45" fill="#fbcfe8" opacity="0.8" />
    <circle cx="490" cy="110" r="45" fill="#fbcfe8" opacity="0.8" />
  </>;

  if (design === "At Last") return <>
    <rect width="600" height="750" fill="#e0f2fe" />
    <path d="M0 520L160 360L320 480L480 340L600 460V750H0Z" fill="#7dd3fc" opacity="0.6" />
    <path d="M0 610Q300 560 600 610V750H0Z" fill="#0284c7" opacity="0.25" />
  </>;

  if (design === "Beyond Words") return <>
    <rect width="600" height="750" fill="#f0f9ff" />
    <path d="M60 710V320a240 240 0 0 1 480 0v390Z" fill="#ffffff" stroke="#93c5fd" strokeWidth="3" />
    <circle cx="300" cy="145" r="28" fill="#fde68a" />
  </>;

  if (design === "Sangeet Night") return <>
    <rect width="600" height="750" fill="#1e1b4b" />
    <rect x="22" y="22" width="556" height="706" stroke="#f472b6" strokeWidth="2" fill="none" />
    {[90, 210, 390, 510].map((x, i) => (
      <circle key={x} cx={x} cy={90 + (i % 2) * 35} r="22" fill={i % 2 === 0 ? "#f472b6" : "#fbbf24"} opacity="0.75" />
    ))}
  </>;

  if (design === "Haldi Glow") return <>
    <rect width="600" height="750" fill="#fef9c3" />
    <rect x="20" y="20" width="560" height="710" stroke="#eab308" strokeWidth="4" fill="none" />
    <circle cx="300" cy="130" r="52" fill="#facc15" opacity="0.5" />
  </>;

  if (design === "Mehndi") return <>
    <rect width="600" height="750" fill="#f0fdf4" />
    <rect x="22" y="22" width="556" height="706" stroke="#15803d" strokeWidth="3" fill="none" />
    <path d="M40 120Q300 40 560 120" stroke="#16a34a" strokeWidth="4" fill="none" />
  </>;

  if (design === "Royal Udaipur") return <>
    <rect width="600" height="750" fill="#fff1f2" />
    <rect x="20" y="20" width="560" height="710" stroke="#be123c" strokeWidth="3" fill="none" />
    <path d="M50 700V240Q300 90 550 240V700Z" fill="#ffffff" stroke="#fb7185" strokeWidth="2" />
  </>;

  if (design === "Lotus Pond") return <>
    <rect width="600" height="750" fill="#fdf4ff" />
    <rect x="24" y="24" width="552" height="702" stroke="#a21caf" strokeWidth="2" fill="none" />
    <ellipse cx="300" cy="650" rx="180" ry="30" fill="#f0abfc" opacity="0.45" />
  </>;

  if (design === "Banaras") return <>
    <rect width="600" height="750" fill="#fff7ed" />
    <rect x="18" y="18" width="564" height="714" stroke="#c2410c" strokeWidth="4" fill="none" />
    <path d="M60 680L120 580L180 680L240 580L300 680L360 580L420 680L480 580L540 680" stroke="#ea580c" strokeWidth="2" fill="none" />
  </>;

  if (design === "Jaipur Pink") return <>
    <rect width="600" height="750" fill="#fce7f3" />
    <rect x="22" y="22" width="556" height="706" stroke="#db2777" strokeWidth="3" fill="none" />
    <path d="M60 700V260Q300 120 540 260V700Z" fill="#fff1f2" stroke="#f472b6" strokeWidth="2" />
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
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const saveDate = params.get("type") === "save-date";
  const [names, setNames] = useState("");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [ink, setInk] = useState("#185783");
  const [design, setDesign] = useState<Design>("Shubh Vivah");
  const [showForm, setShowForm] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const textColor = design === "Moonlit" ? "#fff5de" : ink;
  const card = useRef<SVGSVGElement>(null);
  const heading = saveDate ? "Save the date" : "Wedding invitation";
  const formattedDate = date ? new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) : "Your wedding date";

  function download() {
    if (!user) {
      setAuthPrompt(true);
      return;
    }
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
      <style>{`
        @keyframes inviteFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes inviteReveal {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .invite-stage {
          display: grid;
          gap: 1.5rem;
          align-items: start;
          grid-template-columns: ${showForm ? "minmax(0, 1fr) minmax(0, 1.15fr)" : "1fr"};
          justify-items: ${showForm ? "stretch" : "center"};
        }
        @media (max-width: 56rem) {
          .invite-stage { grid-template-columns: 1fr; justify-items: center; }
        }
        .invite-card-wrap {
          display: grid;
          justify-items: center;
          gap: 0.75rem;
          cursor: pointer;
          transition: transform 280ms ease, filter 280ms ease;
          animation: inviteFloat 4.5s ease-in-out infinite;
        }
        .invite-card-wrap:hover {
          transform: scale(1.02);
          filter: drop-shadow(0 18px 34px rgba(0, 0, 0, 0.14));
        }
        .invite-card-wrap svg {
          width: min(100%, ${showForm ? "480px" : "560px"});
          height: auto;
          border-radius: 14px;
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.12);
        }
        .invite-form-anim {
          animation: inviteReveal 280ms ease-out;
          width: 100%;
        }
      `}</style>
      <h1>Wedding invitation maker</h1>
      <div className="wedding-options" style={{ marginBottom: "1.25rem" }}>
        <button type="button" className="btn btn-secondary" aria-pressed={!saveDate} onClick={() => setParams({})}>Wedding Cards</button>
        <button type="button" className="btn btn-secondary" aria-pressed={saveDate} onClick={() => setParams({ type: "save-date" })}>Save the date cards</button>
        {showForm && (
          <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
            ← All 20 designs
          </button>
        )}
      </div>

      {!showForm ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
            gap: "1.25rem",
          }}
        >
          {designs.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setDesign(option);
                setShowForm(true);
              }}
              style={{
                background: "none",
                border: 0,
                padding: 0,
                textAlign: "left",
                cursor: "pointer",
                display: "grid",
                gap: "0.5rem",
              }}
            >
              <div
                style={{
                  borderRadius: "12px",
                  overflow: "hidden",
                  boxShadow: "0 8px 22px rgba(0,0,0,0.09)",
                  transition: "transform 220ms ease",
                }}
              >
                <svg viewBox="0 0 600 750" width="100%" height="auto" style={{ display: "block" }}>
                  <InvitationFrame design={option} ink={ink} />
                  <g fill={option === "Moonlit" || option === "Sangeet Night" ? "#fff5de" : ink} textAnchor="middle" fontFamily="Georgia, serif">
                    <text x="300" y="252" fontSize="24" letterSpacing="3">{heading.toUpperCase()}</text>
                    {names.trim() && <text x="300" y="405" fontSize="46">{names.trim()}</text>}
                    {date && <text x="300" y="520" fontSize="24">{formattedDate}</text>}
                  </g>
                </svg>
              </div>
              <strong style={{ fontSize: "0.95rem", color: "var(--text)" }}>{option}</strong>
            </button>
          ))}
        </div>
      ) : (
      <div className="invite-stage">
        {showForm && (
        <form className="card invite-form-anim" onSubmit={event => { event.preventDefault(); download(); }}>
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
          <label className="field">Couple’s names<input required maxLength={38} value={names} placeholder="Veera & Aarav" onChange={e => setNames(e.target.value)} /></label>
          <label className="field">Wedding date<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="field">Venue or city<input required maxLength={50} value={venue} placeholder="Udaipur, Rajasthan" onChange={e => setVenue(e.target.value)} /></label>
          <label className="field">Card colour<select value={ink} onChange={e => setInk(e.target.value)}>
            <option value="#185783">Sapphire</option><option value="#12634d">Jade</option><option value="#78375c">Rose</option>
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
          <button className="btn btn-primary" disabled={!names.trim() || !venue.trim() || !date}>Download card (SVG)</button>
          <small>Your details stay in this tab. Download the card before leaving.</small>
        </form>
        )}
        <div
          className="invite-card-wrap"
          role="button"
          tabIndex={0}
          aria-label={showForm ? "Wedding invitation preview" : "Click to fill names, date and venue"}
          onClick={() => setShowForm(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setShowForm(true);
            }
          }}
        >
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
          {!showForm && (
            <span className="btn btn-primary btn-sm">Click card to fill name &amp; date</span>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
