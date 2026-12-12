/**
 * Paesi per l'indirizzo di spedizione (codici ISO a 2 lettere).
 * I nomi in inglese li fornisce il browser (Intl.DisplayNames).
 * Laravel ricontrolla comunque il paese quando si salva l'indirizzo.
 */

const ALL_CODES = `
AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK
FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS
IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK
ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL
PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC
TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW
`
  .split(/\s+/)
  .filter(Boolean);

/** Paesi dove non spediamo (uguali a config/countries.php di Laravel) */
export const BLOCKED_COUNTRIES = ["RU", "BY", "KP", "IR", "SY", "CU"];

let displayNames: Intl.DisplayNames | null = null;

/** Nome del paese in inglese, es. "IT" -> "Italy" */
export function getCountryName(code: string | null | undefined): string {
  if (!code) return "-";

  const upper = code.trim().toUpperCase();

  try {
    displayNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return displayNames.of(upper) ?? upper;
  } catch {
    return upper;
  }
}

export type CountryOption = {
  code: string;
  name: string;
};

/** Paesi selezionabili: Italia per prima, poi gli altri in ordine alfabetico */
export function getShippingCountries(): CountryOption[] {
  const list = ALL_CODES.filter((code) => !BLOCKED_COUNTRIES.includes(code)).map((code) => ({
    code,
    name: getCountryName(code),
  }));

  list.sort((a, b) => a.name.localeCompare(b.name, "en"));

  const italy = list.find((country) => country.code === "IT");

  return italy ? [italy, ...list.filter((country) => country.code !== "IT")] : list;
}