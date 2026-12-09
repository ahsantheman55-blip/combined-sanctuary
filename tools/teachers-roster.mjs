// Shared roster and subject rules for the Imaginative Teachers library. Used by build-teachers.mjs and validate-teachers.mjs.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
export const LINK = require('../shared/teachers-link.js');
export const TEACHERS = {
  galois:      { name: 'Evariste Galois, French mathematician', short: 'Galois', era: '1811 to 1832', modernOnly: false, pron: 'his', added: true },
  noether:     { name: 'Emmy Noether of Erlangen and Gottingen', short: 'Noether', era: '1882 to 1935', modernOnly: true, pron: 'her', added: true, why: 'Her papers were in German and the English translations are in copyright, so every piece is an original paraphrase.' },
  weyl:        { name: 'Hermann Weyl, mathematician and physicist', short: 'Weyl', era: '1885 to 1955', modernOnly: true, pron: 'his', added: true, why: 'His English-language books are in copyright, so every piece is an original paraphrase.' },
  wu:          { name: 'Chien-Shiung Wu of Columbia University', short: 'Wu', era: '1912 to 1997', modernOnly: true, pron: 'her', added: true, why: 'Her writing is in copyright, so every piece is an original paraphrase.' },
  higgs:       { name: 'Peter Higgs of Edinburgh', short: 'Higgs', era: '1929 to 2024', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  pauli:       { name: 'Wolfgang Pauli of Zurich', short: 'Pauli', era: '1900 to 1958', modernOnly: true, pron: 'his', added: true, why: 'English translations of his letters are in copyright, so every piece is an original paraphrase.' },
  dirac:       { name: 'Paul Dirac of Cambridge', short: 'Dirac', era: '1902 to 1984', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  turing:      { name: 'Alan Turing', short: 'Turing', era: '1912 to 1954', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  kepler:      { name: 'Johannes Kepler', short: 'Kepler', era: '1571 to 1630', modernOnly: true, pron: 'his', added: true, why: 'The standard English translations of his Latin are in copyright, so every piece is an original paraphrase.' },
  plato:       { name: 'Plato of Athens', short: 'Plato', era: 'about 428 to 348 BC', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for Symmetry. Quotations only from Benjamin Jowett\'s translations (Jowett died 1893, public domain).' },
  bragg:       { name: 'Sir William Henry Bragg, crystallographer', short: 'Bragg', era: '1862 to 1942', modernOnly: false, pron: 'his', added: true },
  thompson:    { name: 'Sir D\'Arcy Wentworth Thompson of Dundee and St Andrews', short: 'Thompson', era: '1860 to 1948', modernOnly: false, pron: 'his', added: true },
  pasteur:     { name: 'Louis Pasteur', short: 'Pasteur', era: '1822 to 1895', modernOnly: false, pron: 'his', added: true },
  kant:        { name: 'Immanuel Kant of Konigsberg', short: 'Kant', era: '1724 to 1804', modernOnly: false, pron: 'his', added: true },
  bach:        { name: 'Johann Sebastian Bach', short: 'Bach', era: '1685 to 1750', modernOnly: false, pron: 'his', added: true },
  curie:       { name: 'Pierre Curie, French physicist', short: 'Curie', era: '1859 to 1906', modernOnly: false, pron: 'his', added: true },
  gilgamesh:   { name: 'Gilgamesh, the legendary king of Uruk', short: 'Gilgamesh', era: 'about 2700 BC, legendary', modernOnly: false, pron: 'his' },
  enheduanna:  { name: 'Enheduanna, high priestess of Ur', short: 'Enheduanna', era: 'about 2300 BC', modernOnly: true, pron: 'her',
                 why: 'Her hymns survive mainly in modern translations still in copyright, so every piece is an original paraphrase.' },
  hammurabi:   { name: 'Hammurabi, king of Babylon', short: 'Hammurabi', era: 'reigned about 1792 to 1750 BC', modernOnly: false, pron: 'his' },
  herodotus:   { name: 'Herodotus of Halicarnassus', short: 'Herodotus', era: 'about 484 to 425 BC', modernOnly: false, pron: 'his' },
  socrates:    { name: 'Socrates of Athens, as Plato portrays him', short: 'Socrates', era: '469 to 399 BC', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for philosophy. Quotations only from Benjamin Jowett\'s translations of Plato (Jowett died 1893, public domain).' },
  euclid:      { name: 'Euclid of Alexandria', short: 'Euclid', era: 'about 300 BC', modernOnly: false, pron: 'his' },
  hipparchus:  { name: 'Hipparchus of Nicaea, Greek astronomer', short: 'Hipparchus', era: 'about 190 to 120 BC', modernOnly: false, pron: 'his', added: true },
  augustine:   { name: 'Augustine of Hippo', short: 'Augustine', era: '354 to 430', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for the Story of Time. Quotations only from E. B. Pusey\'s translation of the Confessions (Pusey died 1882, public domain).' },
  galileo:     { name: 'Galileo Galilei', short: 'Galileo', era: '1564 to 1642', modernOnly: false, pron: 'his', added: true },
  huygens:     { name: 'Christiaan Huygens of The Hague', short: 'Huygens', era: '1629 to 1695', modernOnly: false, pron: 'his', added: true },
  harrison:    { name: 'John Harrison, clockmaker of Lincolnshire', short: 'Harrison', era: '1693 to 1776', modernOnly: false, pron: 'his', added: true },
  philoponus:  { name: 'John Philoponus of Alexandria', short: 'Philoponus', era: 'about 490 to about 570', modernOnly: false, pron: 'his', added: true, why: "Every piece is an original paraphrase in this teacher's spirit, with no direct quotation." },
  hooke:       { name: 'Robert Hooke, curator of experiments to the Royal Society', short: 'Hooke', era: '1635 to 1703', modernOnly: false, pron: 'his', added: true, why: "Every piece is an original paraphrase in this teacher's spirit, with no direct quotation." },
  halley:      { name: 'Edmond Halley, astronomer', short: 'Halley', era: '1656 to 1742', modernOnly: false, pron: 'his', added: true, why: "Every piece is an original paraphrase in this teacher's spirit, with no direct quotation." },
  cavendish:   { name: 'Henry Cavendish, natural philosopher', short: 'Cavendish', era: '1731 to 1810', modernOnly: false, pron: 'his', added: true, why: "Every piece is an original paraphrase in this teacher's spirit, with no direct quotation." },
  michell:     { name: 'John Michell, rector of Thornhill', short: 'Michell', era: '1724 to 1793', modernOnly: false, pron: 'his', added: true, why: "Every piece is an original paraphrase in this teacher's spirit, with no direct quotation." },
  leverrier:   { name: 'Urbain Le Verrier of the Paris Observatory', short: 'Le Verrier', era: '1811 to 1877', modernOnly: false, pron: 'his', added: true, why: "Every piece is an original paraphrase in this teacher's spirit, with no direct quotation." },
  eddington:   { name: 'Sir Arthur Eddington of Cambridge', short: 'Eddington', era: '1882 to 1944', modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never this person's own words; most of the writing is in copyright." },
  schwarzschild: { name: 'Karl Schwarzschild of Potsdam', short: 'Schwarzschild', era: '1873 to 1916', modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never this person's own words; most of the writing is in copyright." },
  wheeler:     { name: 'John Archibald Wheeler of Princeton', short: 'Wheeler', era: '1911 to 2008', modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never this person's own words; most of the writing is in copyright." },
  hawking:     { name: 'Stephen Hawking of Cambridge', short: 'Hawking', era: '1942 to 2018', modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never this person's own words; most of the writing is in copyright." },
  weiss:       { name: 'Rainer Weiss of MIT', short: 'Weiss', era: '1932 to 2025', modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never this person's own words; most of the writing is in copyright." },
  newton:      { name: 'Sir Isaac Newton', short: 'Newton', era: '1643 to 1727', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for the Story of Time. Quotations only from Andrew Motte\'s 1729 translation of the Principia (Motte died 1730, public domain).' },
  leibniz:     { name: 'Gottfried Wilhelm Leibniz', short: 'Leibniz', era: '1646 to 1716', modernOnly: false, pron: 'his', added: true },
  fleming:     { name: 'Sir Sandford Fleming, Scottish-Canadian engineer', short: 'Fleming', era: '1827 to 1915', modernOnly: false, pron: 'his', added: true },
  mctaggart:   { name: 'John McTaggart Ellis McTaggart of Cambridge', short: 'McTaggart', era: '1866 to 1925', modernOnly: false, pron: 'his', added: true },
  boltzmann:   { name: 'Ludwig Boltzmann of Vienna', short: 'Boltzmann', era: '1844 to 1906', modernOnly: true, pron: 'his', added: true,
                 why: 'English translations of his work are largely in copyright, so every piece is an original paraphrase.' },
  vitruvius:   { name: 'Vitruvius, Roman architect and engineer', short: 'Vitruvius', era: 'first century BC', modernOnly: false, pron: 'his', added: true },
  alkhwarizmi: { name: 'al-Khwarizmi of the House of Wisdom in Baghdad', short: 'al-Khwarizmi', era: 'about 780 to 850', modernOnly: false, pron: 'his' },
  rogerbacon:  { name: 'Roger Bacon, Franciscan friar and experimenter', short: 'Roger Bacon', era: 'about 1220 to 1292', modernOnly: false, pron: 'his', added: true },
  ibnkhaldun:  { name: 'Ibn Khaldun of Tunis', short: 'Ibn Khaldun', era: '1332 to 1406', modernOnly: true, pron: 'his',
                 why: 'The standard English Muqaddimah (Rosenthal, 1958) is in copyright, so every piece is an original paraphrase.' },
  brahmagupta: { name: 'Brahmagupta of Bhillamala', short: 'Brahmagupta', era: 'about 598 to 668', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for The History of Nothing. Quotations only from H. T. Colebrooke\'s 1817 translation (Colebrooke died 1837, public domain).' },
  mayascribe:  { name: 'an imagined Maya scribe of the Classic period', short: 'Maya scribe', era: 'about 250 to 900', modernOnly: true, pron: 'her', added: true,
                 why: 'An imagined voice standing for a profession, not a named person, so every piece is an original paraphrase.' },
  fibonacci:   { name: 'Leonardo of Pisa, called Fibonacci', short: 'Fibonacci', era: 'about 1170 to 1250', modernOnly: true, pron: 'his', added: true,
                 why: 'The English translation of the Liber Abaci is in copyright, so every piece is an original paraphrase.' },
  lucretius:   { name: 'Lucretius, Roman poet of the atoms', short: 'Lucretius', era: 'about 99 to 55 BC', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for The History of Nothing. Quotations only from William Ellery Leonard\'s verse translation (Leonard died 1944, public domain).' },
  descartes:   { name: 'Ren\u00e9 Descartes', short: 'Descartes', era: '1596 to 1650', modernOnly: true, pron: 'his', added: true,
                 why: 'Paraphrase only in this library, so every piece is an original paraphrase.' },
  torricelli:  { name: 'Evangelista Torricelli of Florence', short: 'Torricelli', era: '1608 to 1647', modernOnly: true, pron: 'his', added: true,
                 why: 'Translations of his letters are largely in copyright, so every piece is an original paraphrase.' },
  pascal:      { name: 'Blaise Pascal', short: 'Pascal', era: '1623 to 1662', modernOnly: false, pron: 'his', added: true,
                 why: 'Added for The History of Nothing. Quotations only from W. F. Trotter\'s translation of the Pensees (Trotter died 1939, public domain).' },
  vonguericke: { name: 'Otto von Guericke, mayor of Magdeburg', short: 'von Guericke', era: '1602 to 1686', modernOnly: true, pron: 'his', added: true,
                 why: 'No public domain English translation is quoted, so every piece is an original paraphrase.' },
  boyle:       { name: 'Robert Boyle', short: 'Boyle', era: '1627 to 1691', modernOnly: false, pron: 'his', added: true },
  michelson:   { name: 'Albert A. Michelson', short: 'Michelson', era: '1852 to 1931', modernOnly: true, pron: 'his', added: true,
                 why: 'Every piece is an original paraphrase, never his words.' },
  casimir:     { name: 'Hendrik Casimir of Eindhoven', short: 'Casimir', era: '1909 to 2000', modernOnly: true, pron: 'his', added: true,
                 why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  cage:        { name: 'John Cage', short: 'Cage', era: '1912 to 1992', modernOnly: true, pron: 'his', added: true,
                 why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  blackstone:  { name: 'Sir William Blackstone', short: 'Blackstone', era: '1723 to 1780', modernOnly: false, pron: 'his' },
  johnson:     { name: 'Doctor Samuel Johnson', short: 'Johnson', era: '1709 to 1784', modernOnly: false, pron: 'his' },
  faraday:     { name: 'Michael Faraday', short: 'Faraday', era: '1791 to 1867', modernOnly: false, pron: 'his' },
  feynman:     { name: 'Richard Feynman', short: 'Feynman', era: '1918 to 1988', modernOnly: true, pron: 'his',
                 why: 'His writing is in copyright, so every piece is an original paraphrase, never his words.' },
  gates:       { name: 'Bill Gates', short: 'Bill Gates', era: 'born 1955, living', modernOnly: true, pron: 'his',
                 why: 'A living author, so every piece is an original paraphrase, never his words.' },
  planck:      { name: 'Max Planck, German physicist', short: 'Planck', era: '1858 to 1947', modernOnly: true, pron: 'his', added: true, why: 'Translations of his writing are largely in copyright, so every piece is an original paraphrase.' },
  einstein:    { name: 'Albert Einstein', short: 'Einstein', era: '1879 to 1955', modernOnly: true, pron: 'his', added: true, why: 'Most English translations of his writing are in copyright, so every piece is an original paraphrase, never his words.' },
  bohr:        { name: 'Niels Bohr of Copenhagen', short: 'Bohr', era: '1885 to 1962', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  debroglie:   { name: 'Louis de Broglie, French physicist', short: 'de Broglie', era: '1892 to 1987', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  heisenberg: { name: 'Werner Heisenberg', short: 'Heisenberg', era: '1901 to 1976', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  schrodinger: { name: 'Erwin Schr\u00f6dinger', short: 'Schr\u00f6dinger', era: '1887 to 1961', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  everett:     { name: 'Hugh Everett the Third', short: 'Everett', era: '1930 to 1982', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  bell:        { name: 'John Stewart Bell of CERN', short: 'Bell', era: '1928 to 1990', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  ashurbanipal: { name: "Ashurbanipal, king of Assyria and builder of the library at Nineveh", short: "Ashurbanipal", era: "reigned from about 669 BC", modernOnly: true, pron: 'his', added: true, why: "An imagined voice for a king who left no speeches of this kind, so every piece is an original paraphrase, never his words." },
  callimachus: { name: "Callimachus of Cyrene, poet and cataloguer at Alexandria", short: "Callimachus", era: "about 310 to 240 BC", modernOnly: true, pron: 'his', added: true, why: "His work survives in fragments, so every piece is an original paraphrase." },
  eratosthenes: { name: "Eratosthenes of Cyrene, librarian at Alexandria", short: "Eratosthenes", era: "about 276 to 194 BC", modernOnly: true, pron: 'his', added: true, why: "His own writings are lost, so every piece is an original paraphrase." },
  hypatia: { name: "Hypatia of Alexandria", short: "Hypatia", era: "about 355 to 415", modernOnly: true, pron: 'her', added: true, why: "Her own writings are lost, so every piece is an original paraphrase, never her words." },
  alkindi: { name: "al-Kindi of Baghdad", short: "al-Kindi", era: "about 801 to 873", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase in his spirit, never his words." },
  ahmadbaba: { name: "Ahmad Baba, a scholar of Timbuktu", short: "Ahmad Baba", era: "1556 to 1627", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase in the spirit of a Timbuktu scholar, never his words." },
  xuanzang: { name: "Xuanzang, Chinese Buddhist monk and traveller", short: "Xuanzang", era: "about 602 to 664", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never his words." },
  cassiodorus: { name: "Cassiodorus of Vivarium", short: "Cassiodorus", era: "about 485 to about 585", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase, never his words." },
  aristotle: { name: "Aristotle of Stagira", short: "Aristotle", era: "384 to 322 BC", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase in his spirit, never his words." },
  archimedes: { name: "Archimedes of Syracuse", short: "Archimedes", era: "about 287 to 212 BC", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase in his spirit, never his words." },
  pliny: { name: "Pliny the Elder, Roman naturalist", short: "Pliny", era: "AD 23 or 24 to 79", modernOnly: true, pron: 'his', added: true, why: "Every piece is an original paraphrase in his spirit, never his words." },
  zeno: { name: 'Zeno of Elea', short: 'Zeno', era: 'about 490 to 430 BC', modernOnly: true, pron: 'his', added: true, why: 'His own book is lost and his arguments reach us through reports, so every piece is an original paraphrase.' },
  cantor: { name: 'Georg Cantor of Halle', short: 'Cantor', era: '1845 to 1918', modernOnly: true, pron: 'his', added: true, why: 'Every piece is an original paraphrase of his ideas, never a translation of his words.' },
  dedekind: { name: 'Richard Dedekind of Brunswick', short: 'Dedekind', era: '1831 to 1916', modernOnly: true, pron: 'his', added: true, why: 'Every piece is an original paraphrase of his ideas, never a translation of his words.' },
  hilbert: { name: 'David Hilbert of G\u00f6ttingen', short: 'Hilbert', era: '1862 to 1943', modernOnly: true, pron: 'his', added: true, why: 'Every piece is an original paraphrase of his ideas, never a translation of his words.' },
  godel: { name: 'Kurt G\u00f6del', short: 'G\u00f6del', era: '1906 to 1978', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  cohen: { name: 'Paul Cohen of Stanford', short: 'Cohen', era: '1934 to 2007', modernOnly: true, pron: 'his', added: true, why: 'His writing is in copyright, so every piece is an original paraphrase.' },
  ramanujan: { name: 'Srinivasa Ramanujan', short: 'Ramanujan', era: '1887 to 1920', modernOnly: true, pron: 'his', added: true, why: 'Every piece is an original paraphrase of his ideas, never a translation of his words.' }
};
export const THREADS = ['core', 'wise-things', 'cross-commentary'];
export const SUBJECTS = LINK.SUBJECTS;
/* Fine-grained subjects in each piece map onto the eight linking disciplines. */
export const CANON = {
  'history': 'history', 'archaeology': 'history', 'geography': 'history', 'religion': 'history', 'education': 'history', 'anthropology': 'history', 'politics': 'history', 'sociology': 'history',
  'philosophy': 'philosophy', 'ethics': 'philosophy', 'logic': 'philosophy',
  'law': 'law',
  'mathematics': 'mathematics', 'music': 'mathematics',
  'English literature': 'literature', 'literature': 'literature', 'linguistics': 'literature',
  'natural philosophy': 'science', 'science': 'science', 'chemistry': 'science', 'biology': 'science', 'medicine': 'science', 'astronomy': 'science',
  'engineering': 'engineering', 'architecture': 'engineering', 'computing': 'engineering',
  'economics': 'economics', 'agriculture': 'economics'
};
/* How abstract each discipline leans, 1 abstract to 0 empirical. */
export const ABSTRACTNESS = { philosophy: 1, mathematics: 0.9, literature: 0.85, law: 0.75, history: 0.45, economics: 0.3, science: 0.15, engineering: 0.1 };
export const WPM = 150;
export function wordsOf(s) { return (String(s).match(/\S+/g) || []).length; }
export function disciplinesOf(subjects) { const out = []; for (const s of subjects) { const c = CANON[s]; if (c && !out.includes(c)) out.push(c); } return out; }
export function abstractOf(p, disc) {
  if (typeof p.abstract === 'number') return p.abstract;
  let t = 0, n = 0; disc.forEach((d, i) => { const k = 1 / (i + 1); t += k * ABSTRACTNESS[d]; n += k; });
  let a = n ? t / n : 0.5;
  if (p.thread === 'wise-things') a = Math.min(a, 0.35);
  return Math.round(a * 100) / 100;
}
export function introFor(key) {
  const T = TEACHERS[key];
  return T.modernOnly ? 'In the spirit of ' + T.name + '. An original piece, not ' + T.pron + ' own words' : 'In the spirit of ' + T.name;
}
export function labelFor(key) {
  const T = TEACHERS[key];
  return T.modernOnly ? 'an original paraphrase in the spirit of ' + T.short + ', not ' + T.pron + ' words' : 'an imagined lesson in the spirit of ' + T.short;
}
