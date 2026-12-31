// Food photos. They are stand-ins from photographers on Flickr, credited below, not pictures of this sample kitchen's dishes.
import bbq from "./pictures/bbq.webp";
import cola from "./pictures/cola.webp";
import garlic from "./pictures/garlic.webp";
import jollof from "./pictures/jollof.webp";
import margherita from "./pictures/margherita.webp";
import pepperoni from "./pictures/pepperoni.webp";
import sobolo from "./pictures/sobolo.webp";
import veggie from "./pictures/veggie.webp";
import water from "./pictures/water.webp";
import wings from "./pictures/wings.webp";

type Photo = { src: string; title: string; by: string; link: string };
const flickr = (src: string, title: string, by: string, page: string): Photo => ({ src, title, by, link: "https://www.flickr.com/photos/" + page });
const PHOTOS: Record<string, Photo> = {
  pepperoni: flickr(pepperoni, "Pizza", "Andreanna Moya Photography", "andreanna/2837852339"),
  margherita: flickr(margherita, "Pizza margherita", "Shoichi Iwashita", "iwashitashoichi/22132311531"),
  veggie: flickr(veggie, "Roasted vegetable tart", "Jessica Spengler", "wordridden/9147387"),
  bbq: flickr(bbq, "Andrew's Special from Il Cane Rosso", "The Travelista", "travelista/5664895734"),
  jollof: flickr(jollof, "Senegal 13", "Gobierno de la Ciudad de Buenos Aires", "buenosairesprensa/5818064717"),
  wings: flickr(wings, "Chicken Wings Plated with Sauce", "Caboose Spice & Company", "caboosespiceco/10350252303"),
  garlic: flickr(garlic, "Formosa Oolong Tea + Garlic Bread", "Yusuke Kawasaki", "u-suke/5322867591"),
  sobolo: flickr(sobolo, "Banquet Iced Beverage", "Didriks", "dinnerseries/14741663680"),
  cola: flickr(cola, "Cold Brew Coffee", "media.digest", "photo-digest/12905000284"),
  water: flickr(water, "Water bottle", "Rory Harnden", "rorybe/20376141224"),
};

export const Food = ({ id }: { id: string }) => PHOTOS[id] ? <img src={PHOTOS[id].src} width="720" height="540" alt="" className="food" /> : null;

export const PhotoCredits = () => (
  <details className="credits">
    <summary>Photo credits</summary>
    <p>The food photos are stand-ins, cropped and colour-adjusted, used under <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>.</p>
    <ul>{Object.values(PHOTOS).map((p) => <li key={p.link}><a href={p.link}>{p.title}</a>, {p.by}</li>)}</ul>
  </details>
);
