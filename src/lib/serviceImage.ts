import venuePhoto from "../assets/hero-venue.jpg";
import decorPhoto from "../assets/hero-decor.jpg";
import cateringPhoto from "../assets/hero-catering.jpg";
import weddingPhoto from "../assets/sky-wedding.jpg";
import marathiWeddingPhoto from "../assets/sky-marathi-wedding.jpg";
import planningPhoto from "../assets/sky-planning.jpg";
import mandapPhoto from "../assets/sky-mandap.jpg";
import receptionPhoto from "../assets/sky-reception.jpg";
import mehndiPhoto from "../assets/category-mehndi.jpg";
import djPhoto from "../assets/category-dj.jpg";
import { isVenueCategory } from "./venue";

export function sampleImage(category: string) {
  if (/mehndi|mehendi|henna/i.test(category)) return mehndiPhoto;
  if (/makeup|bridal|beauty|salon/i.test(category)) return marathiWeddingPhoto;
  if (/invit|card|stationery|print/i.test(category)) return planningPhoto;
  if (/cater|food|dining|sweet/i.test(category)) return cateringPhoto;
  if (/tent|mandap/i.test(category)) return mandapPhoto;
  if (/decor|light|floral|stage/i.test(category)) return decorPhoto;
  if (/music|band|dj|sound/i.test(category)) return djPhoto;
  if (/photo|video|cinema|film/i.test(category)) return weddingPhoto;
  return isVenueCategory(category) ? venuePhoto : receptionPhoto;
}
