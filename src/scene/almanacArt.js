// ── The Family Almanac artwork ────────────────────────────────────────
// Vite turns each import into the file's address; nothing is downloaded
// until an <img> or CSS asks for it, so a screen only ever fetches the
// season it's in and the collection it's showing. Rules for choosing
// among them are in scene/almanac.js.
import everyday from '../assets/almanac/everyday.webp'
import relaxation from '../assets/almanac/relaxation.webp'
import wrestling from '../assets/almanac/wrestling.webp'
import adventure from '../assets/almanac/adventure.webp'
import travel from '../assets/almanac/travel.webp'
import birthday from '../assets/almanac/birthday.webp'
import movie from '../assets/almanac/movie.webp'
import celebration from '../assets/almanac/celebration.webp'
import spring from '../assets/almanac/spring.webp'
import summer from '../assets/almanac/summer.webp'
import autumn from '../assets/almanac/autumn.webp'
import winter from '../assets/almanac/winter.webp'

// Transparent objects, one group per collection. Birthday and travel are
// small (about 160 px wide) — they're shown at a size that suits them.
export const COLLECTION_ART = { everyday, relaxation, wrestling, adventure, travel, birthday, movie, celebration }

// The four painted landscapes (1599 × 900)
export const LANDSCAPE = { spring, summer, autumn, winter }
