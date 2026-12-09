// Shared roster for the Imaginative Teachers library. Used by build-teachers.mjs and validate-teachers.mjs.
export const TEACHERS = {
  gilgamesh:   { name: 'Gilgamesh, the legendary king of Uruk', short: 'Gilgamesh', era: 'about 2700 BC, legendary', modernOnly: false, pron: 'his' },
  enheduanna:  { name: 'Enheduanna, high priestess of Ur', short: 'Enheduanna', era: 'about 2300 BC', modernOnly: true, pron: 'her',
                 why: 'Her hymns survive mainly in modern translations still in copyright, so every piece is an original paraphrase.' },
  hammurabi:   { name: 'Hammurabi, king of Babylon', short: 'Hammurabi', era: 'reigned about 1792 to 1750 BC', modernOnly: false, pron: 'his' },
  herodotus:   { name: 'Herodotus of Halicarnassus', short: 'Herodotus', era: 'about 484 to 425 BC', modernOnly: false, pron: 'his' },
  euclid:      { name: 'Euclid of Alexandria', short: 'Euclid', era: 'about 300 BC', modernOnly: false, pron: 'his' },
  vitruvius:   { name: 'Vitruvius, Roman architect and engineer', short: 'Vitruvius', era: 'first century BC', modernOnly: false, pron: 'his', added: true },
  alkhwarizmi: { name: 'al-Khwarizmi of the House of Wisdom in Baghdad', short: 'al-Khwarizmi', era: 'about 780 to 850', modernOnly: false, pron: 'his' },
  rogerbacon:  { name: 'Roger Bacon, Franciscan friar and experimenter', short: 'Roger Bacon', era: 'about 1220 to 1292', modernOnly: false, pron: 'his', added: true },
  ibnkhaldun:  { name: 'Ibn Khaldun of Tunis', short: 'Ibn Khaldun', era: '1332 to 1406', modernOnly: true, pron: 'his',
                 why: 'The standard English Muqaddimah (Rosenthal, 1958) is in copyright, so every piece is an original paraphrase.' },
  blackstone:  { name: 'Sir William Blackstone', short: 'Blackstone', era: '1723 to 1780', modernOnly: false, pron: 'his' },
  johnson:     { name: 'Doctor Samuel Johnson', short: 'Johnson', era: '1709 to 1784', modernOnly: false, pron: 'his' },
  faraday:     { name: 'Michael Faraday', short: 'Faraday', era: '1791 to 1867', modernOnly: false, pron: 'his' },
  feynman:     { name: 'Richard Feynman', short: 'Feynman', era: '1918 to 1988', modernOnly: true, pron: 'his',
                 why: 'His writing is in copyright, so every piece is an original paraphrase, never his words.' },
  gates:       { name: 'Bill Gates', short: 'Bill Gates', era: 'born 1955, living', modernOnly: true, pron: 'his',
                 why: 'A living author, so every piece is an original paraphrase, never his words.' }
};
export const THREADS = ['core', 'wise-things', 'cross-commentary'];
export const WPM = 150;
export function wordsOf(s) { return (String(s).match(/\S+/g) || []).length; }
export function introFor(key) {
  const T = TEACHERS[key];
  return T.modernOnly ? 'In the spirit of ' + T.name + '. An original piece, not ' + T.pron + ' own words' : 'In the spirit of ' + T.name;
}
export function labelFor(key) {
  const T = TEACHERS[key];
  return T.modernOnly ? 'an original paraphrase in the spirit of ' + T.short + ', not ' + T.pron + ' words' : 'an imagined lesson in the spirit of ' + T.short;
}
