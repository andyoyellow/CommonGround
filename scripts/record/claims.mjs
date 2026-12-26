// Where claims live in a dossier. The summary at the top ("the common record")
// is addressed like a claim but has no tier and a fixed title.

export const COMMON_GROUND = "common-ground";
export const COMMON_TITLE = "Common record";
export const TIER_KEYS = { Documented: "documented", "Broadly supported": "consensus", "Still unresolved": "uncertainties" };

export function findClaim(dossier, id) {
  for (const [tier, key] of Object.entries(TIER_KEYS)) {
    const index = dossier[key].findIndex((item) => item.id === id);
    if (index !== -1) return { tier, key, index, item: dossier[key][index] };
  }
  return null;
}

/** The claim as readers see it now, or null. */
export function currentClaim(dossier, id) {
  if (id === COMMON_GROUND) return { title: COMMON_TITLE, text: dossier.commonGround, tier: null };
  const found = findClaim(dossier, id);
  return found && { title: found.item.title, text: found.item.text, tier: found.tier };
}

export function claimFlag(dossier, id) {
  return (id === COMMON_GROUND ? dossier.commonGroundFlag : findClaim(dossier, id)?.item.flag) ?? null;
}

export const sameClaim = (a, b) => a === b || Boolean(a && b && a.title === b.title && a.text === b.text && a.tier === b.tier);
