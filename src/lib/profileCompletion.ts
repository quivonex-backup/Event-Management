import type { CustomerProfile } from "../api/platform";

export function hasBasicProfile(profile: CustomerProfile) {
  return Boolean(profile.full_name?.trim() && profile.phone?.trim() &&
    profile.state_id && profile.city_id && /^\d{6}$/.test(profile.pincode?.trim()) &&
    profile.address?.trim());
}
