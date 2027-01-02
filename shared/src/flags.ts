/** Flaggen für das Flaggenquiz. Die Bilder kennt nur der Server, Namen stehen in client/src/i18n/flagNames.ts. */
export const FLAG_REGIONS = {
  europe: 'ad al at ba be bg by ch cy cz de dk ee es fi fr gb gr hr hu ie is it li lt lu lv mc md me mk mt nl no pl pt ro rs ru se si sk sm ua va xk',
  asia: 'ae af am az bd bh bn bt cn ge id il in iq ir jo jp kg kh kp kr kw kz la lb lk mm mn mv my np om ph pk ps qa sa sg sy th tj tl tm tr tw uz vn ye',
  africa: 'ao bf bi bj bw cd cf cg ci cm cv dj dz eg er et ga gh gm gn gq gw ke km lr ls ly ma mg ml mr mu mw mz na ne ng rw sc sd sl sn so ss st sz td tg tn tz ug za zm zw',
  america: 'ag ar bb bo br bs bz ca cl co cr cu dm do ec gd gt gy hn ht jm kn lc mx ni pa pe py sr sv tt us uy vc ve',
  oceania: 'au fj fm ki mh nr nz pg pw sb to tv vu ws',
} as const;

/** Von wann bis wann. `null`: kein sicheres Anfangsjahr. */
export const OLD_FLAGS = {
  su: [1922, 1991], sfry: [1945, 1992], fry: [1992, 2003], ddr: [1959, 1990], kaiser: [1871, 1918], habsburg: [null, 1918],
  italy: [1861, 1946], russia: [1858, 1896], zaire: [1971, 1997], svietnam: [1949, 1975], syemen: [1967, 1990], nyemen: [1962, 1990],
  uar: [1958, 1971], libya: [1977, 2011], texas: [1839, 1846], britain: [1707, 1800], usa: [1777, 1795], spain: [1931, 1939],
  belarus: [1991, 1995], georgia: [1990, 2004], manchukuo: [1932, 1945], china: [1912, 1928], rwanda: [1962, 2001], congo: [1885, 1908],
  biafra: [1967, 1970], egypt: [1923, 1953], ghana: [1958, 1961], westindies: [1958, 1962], tanganyika: [1961, 1964], transvaal: [1857, 1902],
  danzig: [1920, 1939], saar: [1947, 1956], bosnia: [1992, 1998], ukraine: [1949, 1991], helvetia: [1798, 1803], dutch: [1581, 1795],
  greece: [1822, 1978], crete: [1898, 1913], iraq: [1924, 1958], seychelles: [1977, 1996], romania: [1989, 1989], hungary: [1956, 1956],
} as const satisfies Record<string, readonly [number | null, number]>;
export type OldFlagId = keyof typeof OLD_FLAGS;

export const FLAG_SETS = ['now', 'old', 'all'] as const;
export type FlagSet = (typeof FLAG_SETS)[number];

const lists = Object.values(FLAG_REGIONS).map((codes) => codes.split(' '));
export const NOW_FLAGS: readonly string[] = lists.flat();
/** Historische Flaggen tragen `old-` vor der Kennung, damit sie nie mit einem heutigen Land verwechselt werden. */
export const OLD_FLAG_IDS: readonly string[] = Object.keys(OLD_FLAGS).map((id) => `old-${id}`);
export const isOldFlag = (id: string): boolean => id.startsWith('old-');
export const yearsOf = (id: string): readonly [number | null, number] | null => (isOldFlag(id) ? OLD_FLAGS[id.slice(4) as OldFlagId] : null);
/** Alle aus derselben Weltgegend, die gefragte Flagge eingeschlossen. */
export const flagNeighbours = (id: string): readonly string[] => (isOldFlag(id) ? OLD_FLAG_IDS : (lists.find((l) => l.includes(id)) ?? NOW_FLAGS));
/** Diese beiden sehen praktisch gleich aus und stehen nie zusammen zur Wahl. */
export const FLAG_TWINS: readonly (readonly [string, string])[] = [['td', 'ro'], ['id', 'mc']];
