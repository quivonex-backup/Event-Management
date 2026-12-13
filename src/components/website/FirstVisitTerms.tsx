import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./first-visit.css";

// Change the version when revised terms need fresh acceptance.
const acceptanceKey = "event-karya.terms.v1";
const laterKey = acceptanceKey + ".later";

function shouldPrompt() {
  try {
    return !localStorage.getItem(acceptanceKey) && !sessionStorage.getItem(laterKey);
  } catch {
    return true;
  }
}

export default function FirstVisitTerms() {
  const { pathname } = useLocation();
  const [pending, setPending] = useState(shouldPrompt);
  const dialog = useRef<HTMLDialogElement>(null);
  const legalPage = /^\/(privacy-policy|terms-and-conditions)\/?$/i.test(pathname);
  const visible = pending && !legalPage;

  useEffect(() => {
    const node = dialog.current;
    if (!node || !visible) return;

    function syncAcceptance(event: StorageEvent) {
      if (event.key === acceptanceKey && event.newValue) setPending(false);
    }

    window.addEventListener("storage", syncAcceptance);
    node.showModal();
    return () => {
      window.removeEventListener("storage", syncAcceptance);
      node.close();
    };
  }, [visible]);

  function dismiss(accepted: boolean) {
    try {
      if (accepted) localStorage.setItem(acceptanceKey, new Date().toISOString());
      else sessionStorage.setItem(laterKey, "1");
    } catch {
      // Keep the site usable when browser storage is disabled.
    }
    setPending(false);
  }

  if (!visible) return null;

  return (
    <dialog
      ref={dialog}
      className="first-visit"
      aria-labelledby="first-visit-title"
      aria-describedby="first-visit-description"
      onCancel={() => dismiss(false)}
    >
      <svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6Z" />
        <path d="m8 12 3 3 5-6" />
      </svg>
      <h2 id="first-visit-title">Welcome to Event Karya</h2>
      <p id="first-visit-description">
        By selecting <strong>Accept and continue</strong>, you agree to our{" "}
        <Link to="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms and Conditions</Link>.
        Read our <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</Link>{" "}
        to learn how we use your information.
      </p>
      <div className="first-visit-actions">
        <button type="button" className="btn btn-primary" onClick={() => dismiss(true)}>Accept and continue</button>
        <button type="button" className="btn btn-secondary" onClick={() => dismiss(false)}>Not now</button>
      </div>
    </dialog>
  );
}
