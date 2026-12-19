import type { CatalogDistrict, CatalogPlace, CatalogTaluka } from "../api/platform";

export function activeTalukas(rows: CatalogTaluka[], stateId: number, districtId?: number) {
  return rows.filter(row => row.state_id === stateId && (!districtId || row.district_id === districtId) && row.is_active !== false);
}

export function pinOptions(rows: CatalogPlace[], pin: string) {
  const distinct = new Map<number, CatalogPlace>();
  for (const row of rows) {
    if (row.state?.id && row.is_active !== false && row.pincode === pin) distinct.set(row.id, row);
  }
  const places = [...distinct.values()];
  const districts = new Map<number, CatalogDistrict>();
  const talukas = new Map<number, CatalogTaluka>();
  for (const row of places) {
    if (row.district) districts.set(row.district.id, { ...row.district, state_id: row.state.id });
    if (row.taluka) talukas.set(row.taluka.id, {
      ...row.taluka, state_id: row.state.id, district_id: row.district?.id, district_name: row.district?.name,
    });
  }
  const state = places.every(p => p.state.id === places[0].state.id) ? places[0]?.state : undefined;
  const district = places.every(p => p.district?.id === places[0].district?.id) ? places[0]?.district : undefined;
  const taluka = places.every(p => p.taluka?.id === places[0].taluka?.id) ? places[0]?.taluka : undefined;
  return { places, district, districts: [...districts.values()], talukas: [...talukas.values()], state, taluka, city: places.length === 1 ? places[0] : undefined };
}
