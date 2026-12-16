import venuePhoto from "../assets/hero-venue.jpg";
import decorPhoto from "../assets/hero-decor.jpg";
import cateringPhoto from "../assets/hero-catering.jpg";
import weddingPhoto from "../assets/sky-wedding.jpg";
import mandapPhoto from "../assets/sky-mandap.jpg";
import receptionPhoto from "../assets/sky-reception.jpg";
import { isVenueCategory } from "./venue";

export function sampleImage(category: string) {
  if (/cater|food/i.test(category)) return cateringPhoto;
  if (/tent|mandap/i.test(category)) return mandapPhoto;
  if (/decor|light/i.test(category)) return decorPhoto;
  if (/music|band|dj/i.test(category)) return receptionPhoto;
  return isVenueCategory(category) ? venuePhoto : weddingPhoto;
}
