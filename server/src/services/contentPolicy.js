import { legalEnabled } from './legalConsent.js';

// First-party text screening runs before writes and notifications. This is a
// targeted abuse filter, not a claim that every harmful image/text is detectable.
// Member reports and administrator removal cover content that evades screening.
const rules = [
  /\b(?:child\s*(?:porn|pornography)|(?:sell|buy|trade)\s+(?:cocaine|heroin|methamphetamine)|rape\s+(?:you|her|him|them)|(?:kill|murder)\s+(?:you|yourself)|go\s+kill\s+yourself)\b/iu,
  /\b(?:n[i1!]gg(?:er|a)s?|f[a@]gg[o0]ts?|k[i1]kes?|ch[i1]nks?)\b/iu,
  /\b(?:porn(?:ography|hub)?|blowjobs?|gangbangs?|cumshots?)\b/iu,
];
const normalize = value => value.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '').toLowerCase();
export function containsProhibitedText(value) {
  if (typeof value !== 'string') return false;
  const normalized = normalize(value);
  const compact = normalized.replace(/(?<=\p{L})[._*\-]+(?=\p{L})/gu, '');
  return rules.some(rule => rule.test(normalized) || rule.test(compact));
}

// Listings and Wanted share the same policy at publication and during review.
// Treat ambiguous descriptions and image-only reports as manual review cases.
// These restrictions on goods do not apply to conversations or support requests.
const prohibitedGoods = [
  /\b(?:firearms?|handguns?|pistols?|rifles?|shotguns?|guns?|ammunition|explosives?)\b/u,
  /\b(?:cocaine|heroin|methamphetamine|fentanyl|controlled substances?)\b/u,
  /\b(?:stolen (?:property|goods|merchandise)|(?:recalled|banned|illegal) (?:products?|items?|goods))\b/u,
];
// High-confidence text signals only. Photos, ambiguous wording, product
// identifiers and recall status still need reporting and human review.
const highRiskGoods = [
  /\b(?:recalled|under (?:a )?recall|subject to (?:a )?recall)\b/u,
  /\b(?:(?:disabled|missing|removed) safety (?:devices?|guards?|switch(?:es)?)|safety (?:devices?|guards?|switch(?:es)?) (?:disabled|missing|removed))\b/u,
  /\b(?:car ?seats?|booster seats?|child (?:safety equipment|safety seats?|restraints?(?: systems?)?)|infant carriers? for cars?)\b/u,
  /\b(?:(?:medical|life support) (?:devices?|equipment)|oxygen (?:concentrators?|tanks?)|(?:c|bi)pap(?: machines?)?|infusion pumps?|insulin pumps?|defibrillators?|medical ventilators?)\b/u,
  /\b(?:fall arrest (?:systems?|harness(?:es)?)|climbing (?:ropes?|harness(?:es)?)|life ?(?:jackets?|vests?|preservers?)|scuba regulators?|(?:protective|bike|bicycle|motorcycle|ski|climbing|safety|football|hockey|riding) helmets?|^helmets?$)\b/u,
];
function highRiskPost(text) {
  const normalized = text.replace(/[._/]+/gu, ' ').replace(/ +/gu, ' ')
    .replace(/\b(?:not|never) recalled\b/gu, ' ')
    .replace(/\b(?:car ?seat|booster seat|helmet) (?:covers?|organizers?|bags?)\b/gu, ' ');
  return highRiskGoods.some(rule => rule.test(normalized.trim()));
}
const ordinaryItems = [
  /\b(?:glue|heat|staple|nail|brad|caulk|caulking|grease|paint|spray|massage|foam|water|squirt|bubble|toy|nerf|price|label|airbrush|radar|tape|soldering|screw|tufting|popcorn|icing|cookie|craft|balloon|pressure washer) guns?\b/gu,
  /\b(?:gun|rifle|pistol|firearm) (?:safes?|locks?|cabinets?|cases?|racks?|storage|safety)\b|\bshotgun (?:mics?|microphones?)\b|\bpistol grip\b|\btop gun\b/gu,
];
export function prohibitedPost(title, description) {
  return [title, description].some(value => {
    if (typeof value !== 'string') return false;
    if (containsProhibitedText(value)) return true;
    let text = normalize(value).replace(/[\s\p{Pd}]+/gu, ' ');
    for (const allowed of ordinaryItems) text = text.replace(allowed, ' ');
    return prohibitedGoods.some(rule => rule.test(text)) || (legalEnabled() && highRiskPost(text));
  });
}

// Legacy inventory can be offered, bundled or requested without a post edit.
export function blockedExchangeItem(title, description) {
  return legalEnabled() && prohibitedPost(title, description);
}

export const postWarning = {
  code: 'CONTENT_NOT_ALLOWED',
  error: 'This looks like an item Borrowhood doesn’t allow. Check the posting rules and edit your post. If this seems wrong, email chris@borrowhood.co.',
};

// A partial edit or a renewal can put legacy text back in front of neighbors.
// A member can still pause or close a post without rewriting it.
export function republishesProhibitedPost(current, changes) {
  const { title = current.title, description = current.description } = changes;
  return prohibitedPost(title, description);
}

export function screenPost(req, res, next) {
  const { title, description } = req.body || {};
  if ([title, description].some(value => value != null && typeof value !== 'string')) {
    return res.status(400).json({ error: 'Use text for the title and description.' });
  }
  if (prohibitedPost(title, description)) return res.status(422).json(postWarning);
  next();
}

export function screenContent(fields = ['title', 'description', 'content', 'bio', 'displayName', 'name']) {
  return (req, res, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && fields.some(key => containsProhibitedText(req.body?.[key]))) {
      return res.status(422).json({ code: 'CONTENT_NOT_ALLOWED', error: 'Please remove abusive, threatening, or explicit language before posting. For help, contact chris@borrowhood.co.' });
    }
    next();
  };
}

// All aliases and parameter references come from application code.
export const unblockedSql = (author, viewer) => `NOT EXISTS (SELECT 1 FROM user_blocks safety_block
  WHERE (safety_block.user_id = ${viewer} AND safety_block.blocked_id = ${author})
     OR (safety_block.blocked_id = ${viewer} AND safety_block.user_id = ${author}))`;

// Keep the initiating member's access to the other profile for unblocking.
// Deny the blocked member access to the blocker's profile, including direct links.
export const profileVisibleSql = (owner, viewer) => `NOT EXISTS (SELECT 1 FROM user_blocks profile_block
  WHERE profile_block.user_id = ${owner} AND profile_block.blocked_id = ${viewer})`;
