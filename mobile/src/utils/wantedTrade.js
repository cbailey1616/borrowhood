// Artwork hints only. A profession is strong enough even when the author
// left the composer on Item. An object alone needs a service or task cue.
const trades = [
  ['plumbing', /\bplumbers?\b/, /\b(plumbing|pipes?|drains?|faucets?|taps?|sinks?|toilets?|water heaters?|sump pumps?)\b/],
  ['electrical', /\belectricians?\b/, /\b(electrical|wiring|outlets?|circuit breakers?|breaker panels?|light switches?|light fixtures?|ceiling fans?)\b/],
  ['painting', /\bpainters?\b/, /\b(painting|repainting|repaint|paint (?:a |my |the )?(?:walls?|house|room|fence|deck|ceiling))\b/],
  ['carpentry', /\b(carpenters?|woodworkers?|cabinet ?makers?)\b/, /\b(carpentry|woodworking|wood trim|door frames?|floorboards?|cabinets?|deck boards?)\b/],
  ['hvac', /\b(hvac|heating|air conditioning|a\/?c) (techs?|technicians?|contractors?|specialists?)\b/, /\b(hvac|furnaces?|boilers?|heat pumps?|air condition(?:ers?|ing)|a\/?c|heating and cooling)\b/],
  ['roofing', /\broofers?\b/, /\b(roofs?|roofing|shingles?|gutters?)\b/],
  ['repair', /\b(handy ?(?:man|men|woman|women|persons?|people)|general contractors?)\b/],
  ['moving', /\bmovers?\b/, /\b(moving|move (?:a |my |the )?(?:furniture|couch|sofa|piano|bed|dresser))\b/],
  ['auto', /\b(mechanics?|auto technicians?)\b/, /\b(car|auto|automotive|vehicle|truck|brakes?|oil change|tire change)\b/],
  ['landscaping', /\b(landscapers?|gardeners?|arborists?)\b/, /\b(landscaping|yard ?work|lawn care|mowing|hedge trimming|tree trimming|weeding)\b/],
];

const supplies = /\b(tape|tools?|kits?|supplies|equipment|filters?|parts?|rollers?|brush(?:es)?|ladders?|belts?|wrench(?:es)?|pliers|putty|snakes?|pencils?|squares?|gloves?|boxes|blankets?|doll(?:y|ies)|manuals?|repair stands?|carpenter ants?|face painter|portrait painter)\b/;
const repair = /\b(fix(?:ing)?|repairs?|repairing)\b/;
const task = /\b(broken|leaks?|leaky|leaking|clogged|unclog|patch|not working|install(?:ing|ation)?|replace(?:ment)?|rewire|repaint|someone to|help (?:with|me)|work needed)\b/;
const tradeHelp = /\b(plumbing|electrical|painting|carpentry|hvac|roofing|moving|landscaping) (help|work|services?|company|contractors?)\b/;

export function wantedTrade(label, requestType) {
  if (typeof label !== 'string' || supplies.test(label)) return null;
  const isRepair = repair.test(label);
  const isTask = requestType === 'service' || isRepair || task.test(label) || tradeHelp.test(label);
  let match = null;
  for (const [slug, profession, subject] of trades) {
    if (!profession.test(label) && !(isTask && subject?.test(label))) continue;
    if (match) return 'repair';
    match = slug;
  }
  return match || (isRepair ? 'repair' : null);
}
