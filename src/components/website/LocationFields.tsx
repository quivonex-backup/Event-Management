import { useEffect, useEffectEvent, useState } from "react";
import SearchableSelect from "../ui/SearchableSelect";
import {
  fetchDistricts, fetchPincodePlaces, fetchTalukaCatalog, fetchParentPlaces, searchCities,
  type CatalogDistrict, type CatalogPlace, type CatalogTaluka, type StateItem,
} from "../../api/platform";
import { activeTalukas, pinOptions } from "../../lib/locationOptions";
import "./location-fields.css";

type Id = number | "";
export type LocationSelection = { stateId: Id; cityId: Id; cityName: string; pincode: string };
type Props = {
  states: StateItem[];
  stateId?: Id;
  cityId?: Id;
  cityName?: string;
  pincode?: string;
  required?: boolean;
  disabled?: boolean;
  pinLabel?: string;
  onChange: (value: LocationSelection) => void;
  onChecking?: (checking: boolean) => void;
};

const emptyPin = pinOptions([], "");
export default function LocationFields({
  states, stateId = "", cityId = "", cityName, pincode, required, disabled,
  pinLabel = "Pincode", onChange, onChecking,
}: Props) {
  const [localPin, setLocalPin] = useState("");
  const pin = pincode ?? localPin;
  const [manualPin, setManualPin] = useState("");
  const code = /^[1-9]\d{5}$/.test(pin) && pin !== manualPin ? pin : "";
  const [matches, setMatches] = useState(emptyPin);
  const [districtId, setDistrictId] = useState<Id>("");
  const [districts, setDistricts] = useState<CatalogDistrict[]>([]);
  const [talukas, setTalukas] = useState<CatalogTaluka[]>([]);
  const [talukaId, setTalukaId] = useState<Id>("");
  const [places, setPlaces] = useState<CatalogPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [noMatch, setNoMatch] = useState(false);

  function change(state: Id, city: CatalogPlace | undefined, nextPin: string) {
    setLocalPin(nextPin);
    onChange({ stateId: state, cityId: city?.id ?? "", cityName: city?.name ?? "", pincode: nextPin });
  }
  const applyPin = useEffectEvent((data: typeof emptyPin) => {
    const existing = data.places.find(p => p.id === cityId);
    const city = existing ?? data.city;
    setDistrictId(city?.district?.id ?? data.district?.id ?? "");
    setTalukaId(city?.taluka?.id ?? data.taluka?.id ?? "");
    if (data.places.length && (!existing || existing.state.id !== stateId)) {
      change(city?.state.id ?? data.state?.id ?? "", city, pin);
    }
  });
  const checking = useEffectEvent((value: boolean) => onChecking?.(value));

  useEffect(() => {
    let active = true;
    setMatches(emptyPin);
    setNoMatch(false);
    setError("");
    checking(Boolean(code));
    if (!code) return;
    fetchPincodePlaces(code).then(rows => {
      if (!active) return;
      const data = pinOptions(rows, code);
      setMatches(data);
      setNoMatch(!data.places.length);
      applyPin(data);
    }).catch(() => {
      if (active) setError("Could not check this pincode. Retry or choose a state.");
    }).finally(() => { if (active) checking(false); });
    return () => { active = false; checking(false); };
  }, [code, attempt]);

  const matched = matches.places.length > 0;
  useEffect(() => {
    let active = true;
    setPlaces([]);
    setDistricts([]);
    setTalukas([]);
    setLoading(false);
    if (!stateId || matched || (code && !noMatch)) return;
    setLoading(true);
    async function load() {
      const parents = (await fetchDistricts(Number(stateId))).filter(d => d.state_id === stateId && d.is_active !== false);
      if (!active) return;
      setDistricts(parents);
      if (parents.length && !districtId) return;
      const options = districtId ? activeTalukas(await fetchTalukaCatalog(districtId), Number(stateId), districtId) : [];
      if (!active) return;
      setTalukas(options);
      if (districtId && (talukaId || !options.length)) {
        const rows = await fetchParentPlaces(talukaId ? { taluka_id: talukaId } : { district_id: districtId });
        if (active) setPlaces(rows.filter(p => p.is_active !== false && p.state?.id === stateId &&
          p.district?.id === districtId && (!talukaId || p.taluka?.id === talukaId)));
      } else if (!parents.length) {
        const rows: CatalogPlace[] = [];
        for (let page = 1; active; page++) {
          const data = await searchCities({ state_id: Number(stateId), page_size: 500, page });
          rows.push(...data.results.map(c => ({ id: c.id, name: c.name, pincode: "", state: { id: c.state_id, name: c.state } })));
          if (page >= data.total_pages || !data.results.length) break;
        }
        if (active) setPlaces(rows);
      }
    }
    load().catch(() => {
      if (active) setError("Could not load location options.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [stateId, districtId, talukaId, code, matched, noMatch, attempt]);

  const parents = matched ? matches.districts.filter(d => d.state_id === stateId) : districts;
  const needDistrict = parents.length > 0 && !districtId;
  const options = matched ? activeTalukas(matches.talukas, Number(stateId), districtId || undefined) : talukas;
  const towns = matched ? matches.places.filter(p => p.state.id === stateId && (!districtId || p.district?.id === districtId) && (!talukaId || p.taluka?.id === talukaId)) : places;
  const waiting = code && !matched && !noMatch && !error;
  const star = required ? " *" : "";
  return (
    <div className="location-fields">
      <label className="field">
        <span>{pinLabel}{star}</span>
        <input inputMode="numeric" autoComplete="postal-code" placeholder="6-digit pincode" maxLength={6}
          required={required} disabled={disabled} value={pin} pattern="[1-9][0-9]{5}"
          onChange={e => {
            setManualPin("");
            setMatches(emptyPin);
            setDistrictId("");
            setTalukaId("");
            setError("");
            change("", undefined, e.target.value.replace(/\D/g, "").slice(0, 6));
          }} />
      </label>
      <label className="field">
        <span>State{star}</span>
        <SearchableSelect required={required} disabled={disabled} value={stateId} onChange={e => {
          const id = Number(e.target.value) || "";
          const keepPin = id && (noMatch || matches.places.some(p => p.state.id === id));
          setDistrictId("");
          setTalukaId("");
          setError("");
          if (!keepPin) { setMatches(emptyPin); setManualPin(""); }
          change(id, undefined, keepPin ? pin : "");
        }}>
          <option value="">Select state</option>
          {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </SearchableSelect>
      </label>
      <label className="field">
        <span>District</span>
        <SearchableSelect value={districtId} disabled={disabled || !stateId || !parents.length} onChange={e => {
          setDistrictId(Number(e.target.value) || "");
          setTalukaId("");
          setPlaces([]);
          setError("");
          change(stateId, undefined, matched || noMatch ? pin : "");
        }}>
          <option value="">{!stateId ? "Select state first" : loading ? "Loading..." : parents.length ? "Select district" : "Not listed"}</option>
          {parents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </SearchableSelect>
      </label>
      <label className="field">
        <span>Taluka</span>
        <SearchableSelect value={talukaId} disabled={disabled || !stateId || needDistrict || !options.length} onChange={e => {
          setTalukaId(Number(e.target.value) || "");
          setError("");
          setPlaces([]);
          change(stateId, undefined, matched || noMatch ? pin : "");
        }}>
          <option value="">{!stateId ? "Select state first" : needDistrict ? "Select district first" : loading ? "Loading..." : options.length ? "Select taluka" : "Not listed"}</option>
          {options.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SearchableSelect>
      </label>
      <label className="field">
        <span>City / Village{star}</span>
        <SearchableSelect required={required} value={cityId} disabled={disabled || loading || !towns.length} onChange={e => {
          const city = towns.find(p => p.id === Number(e.target.value));
          if (city?.district) setDistrictId(city.district.id);
          if (city?.taluka) setTalukaId(city.taluka.id);
          if (!matched) setManualPin(city?.pincode ?? "");
          change(stateId, city, matched ? pin : city?.pincode || (noMatch ? pin : ""));
        }}>
          <option value="">{loading ? "Loading..." : options.length && !talukaId && !matched ? "Select taluka first" : "Select city / village"}</option>
          {cityId && !towns.some(p => p.id === cityId) && <option value={cityId}>{cityName || "Saved city"}</option>}
          {towns.map(p => <option key={p.id} value={p.id}>{p.name}{p.pincode ? " (" + p.pincode + ")" : ""}</option>)}
        </SearchableSelect>
      </label>
      {waiting && <small role="status">Checking pincode...</small>}
      {noMatch && <small role="status">No match for this pincode. Choose your location manually.</small>}
      {matched && !cityId && <small role="status">This pincode covers multiple places. Choose your city or village.</small>}
      {error && <small role="alert">{error} <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry</button></small>}
    </div>
  );
}
