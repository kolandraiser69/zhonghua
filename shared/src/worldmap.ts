/** Eigene Weltkarte mit 30 Gebieten. Wird von Server und Client gelesen, enthält nichts Geheimes. */
export const CONTINENTS = {
  northamerica: { bonus: 4, lands: ['alaska', 'canada', 'greenland', 'westus', 'eastus', 'midamerica'] },
  southamerica: { bonus: 2, lands: ['andes', 'brazil', 'patagonia'] },
  europe: { bonus: 4, lands: ['scandinavia', 'britain', 'westeurope', 'southeurope', 'easteurope'] },
  africa: { bonus: 3, lands: ['northafrica', 'westafrica', 'eastafrica', 'southafrica', 'madagascar'] },
  asia: {
    bonus: 6,
    lands: ['westsiberia', 'eastsiberia', 'centralasia', 'middleeast', 'india', 'china', 'southeastasia', 'japan'],
  },
  oceania: { bonus: 2, lands: ['indonesia', 'australia', 'newzealand'] },
} as const;

export type ContinentId = keyof typeof CONTINENTS;
export type LandId = (typeof CONTINENTS)[ContinentId]['lands'][number];
export const CONTINENT_IDS = Object.keys(CONTINENTS) as ContinentId[];
export const LANDS: readonly LandId[] = CONTINENT_IDS.flatMap((c) => [...CONTINENTS[c].lands]);

const BORDERS: [LandId, LandId][] = [
  ['alaska', 'canada'],
  ['alaska', 'westus'],
  ['canada', 'westus'],
  ['canada', 'eastus'],
  ['westus', 'eastus'],
  ['westus', 'midamerica'],
  ['eastus', 'midamerica'],
  ['andes', 'brazil'],
  ['andes', 'patagonia'],
  ['brazil', 'patagonia'],
  ['scandinavia', 'easteurope'],
  ['scandinavia', 'westsiberia'],
  ['westeurope', 'southeurope'],
  ['westeurope', 'easteurope'],
  ['southeurope', 'easteurope'],
  ['southeurope', 'middleeast'],
  ['easteurope', 'westsiberia'],
  ['easteurope', 'centralasia'],
  ['westsiberia', 'eastsiberia'],
  ['westsiberia', 'centralasia'],
  ['eastsiberia', 'china'],
  ['centralasia', 'middleeast'],
  ['centralasia', 'india'],
  ['centralasia', 'china'],
  ['middleeast', 'india'],
  ['india', 'china'],
  ['india', 'southeastasia'],
  ['china', 'southeastasia'],
  ['northafrica', 'westafrica'],
  ['northafrica', 'eastafrica'],
  ['westafrica', 'eastafrica'],
  ['eastafrica', 'southafrica'],
];
/** Verbindungen übers Meer, auf der Karte als Linie gezeichnet. */
export const SEA_ROUTES: [LandId, LandId][] = [
  ['alaska', 'eastsiberia'],
  ['canada', 'greenland'],
  ['greenland', 'britain'],
  ['britain', 'westeurope'],
  ['britain', 'scandinavia'],
  ['midamerica', 'andes'],
  ['brazil', 'westafrica'],
  ['southeurope', 'northafrica'],
  ['middleeast', 'northafrica'],
  ['eastafrica', 'madagascar'],
  ['southafrica', 'madagascar'],
  ['japan', 'china'],
  ['japan', 'eastsiberia'],
  ['southeastasia', 'indonesia'],
  ['indonesia', 'australia'],
  ['australia', 'newzealand'],
];

const NEIGHBOURS = Object.fromEntries(LANDS.map((id) => [id, [] as LandId[]])) as Record<LandId, LandId[]>;
for (const [a, b] of [...BORDERS, ...SEA_ROUTES]) {
  NEIGHBOURS[a].push(b);
  NEIGHBOURS[b].push(a);
}
export const neighbours = (id: LandId): readonly LandId[] => NEIGHBOURS[id];

/** Alle Gebiete, die von `from` aus nur über Gebiete mit `mine` erreichbar sind. */
export function reachable(from: LandId, mine: (id: LandId) => boolean): LandId[] {
  const seen = new Set<LandId>([from]);
  for (const id of seen) for (const next of NEIGHBOURS[id]) if (mine(next)) seen.add(next);
  seen.delete(from);
  return [...seen];
}
