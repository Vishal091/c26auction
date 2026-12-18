const profiles = {
  mi:  { aggression: .92, budget: 1.12, risk: .90, priorities: { batting: 1.12, pace: 1.04, spin: .92, allround: 1.08, keeper: 1.02 }, label: "Aggressive star buyer" },
  csk: { aggression: .62, budget: .94, risk: .58, priorities: { batting: 1.00, pace: 1.02, spin: 1.16, allround: 1.18, keeper: 1.06 }, label: "Value and role balance" },
  rcb: { aggression: .78, budget: 1.04, risk: .76, priorities: { batting: 1.18, pace: 1.10, spin: .92, allround: 1.00, keeper: .96 }, label: "Top-order firepower" },
  dc:  { aggression: .72, budget: .98, risk: .68, priorities: { batting: .98, pace: 1.20, spin: .94, allround: 1.08, keeper: 1.04 }, label: "Pace and youth" },
  kkr: { aggression: .80, budget: 1.02, risk: .78, priorities: { batting: .98, pace: .96, spin: 1.22, allround: 1.12, keeper: .98 }, label: "Spin and match-ups" },
  srh: { aggression: .90, budget: 1.10, risk: .88, priorities: { batting: 1.18, pace: 1.12, spin: .90, allround: 1.06, keeper: .98 }, label: "Explosive T20 core" },
  rr:  { aggression: .68, budget: .96, risk: .66, priorities: { batting: 1.06, pace: 1.08, spin: 1.02, allround: 1.16, keeper: 1.08 }, label: "Youth and versatility" }
};

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const roundMoney = n => Number(Number(n || 0).toFixed(2));

export function bidIncrement(currentBid) {
  return Number(currentBid || 0) >= 10 ? .5 : .2;
}

export function nextBid(currentBid, basePrice = 0) {
  const current = Math.max(Number(currentBid || 0), Number(basePrice || 0));
  return roundMoney(current + bidIncrement(current));
}

function stableRoll(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function category(role = "") {
  const value = role.toLowerCase();
  if (/wicket.?keeper|keeper/.test(value)) return "keeper";
  if (/all.?round/.test(value)) return "allround";
  if (/spinner|spin|leg.?break|off.?break|mystery/.test(value)) return "spin";
  if (/bowler|pace|fast|swing|seam/.test(value)) return "pace";
  return "batting";
}

function squadCounts(team, state) {
  const roster = (team.players || []).map(id => state.players.find(p => p.id === id)).filter(Boolean);
  const counts = { batting: 0, pace: 0, spin: 0, allround: 0, keeper: 0, total: roster.length };
  for (const player of roster) counts[category(player.role)]++;
  return counts;
}

function cheapestRemainingBase(state, player) {
  const prices = (state.players || [])
    .filter(p => p.status === "upcoming" && p.id !== player.id)
    .map(p => Number(p.base || .2))
    .filter(n => Number.isFinite(n) && n > 0);
  return prices.length ? Math.min(...prices) : .2;
}

function purseReserve(team, state, player) {
  const minSquad = Number(state.settings?.minSquad || 18);
  const maxSquad = Number(state.settings?.maxSquad || 25);
  const slotsToMinimum = Math.max(0, minSquad - (team.players || []).length - 1);
  const slotsAvailable = Math.max(0, maxSquad - (team.players || []).length - 1);
  if (slotsAvailable <= 0) return Infinity;
  return roundMoney(slotsToMinimum * cheapestRemainingBase(state, player));
}

function squadNeed(team, state, player) {
  const counts = squadCounts(team, state);
  const type = category(player.role);
  const targets = { batting: 7, pace: 4, spin: 2, allround: 3, keeper: 2 };
  const target = targets[type];
  const shortage = Math.max(0, target - counts[type]);
  const balanceBonus = counts[type] < target ? .16 : -.10;
  const exactRoleCount = (team.players || []).map(id => state.players.find(p => p.id === id)).filter(p => p?.role === player.role).length;
  const duplicationPenalty = exactRoleCount >= 2 ? .10 * (exactRoleCount - 1) : 0;
  const totalSlots = Math.max(0, 18 - counts.total);
  const completionPressure = totalSlots > 0 ? clamp(totalSlots / 18, 0, 1) * .10 : -.12;
  return clamp(1 + balanceBonus + completionPressure + Math.min(.18, shortage * .035) - duplicationPenalty, .62, 1.42);
}

function roleFit(profile, role) {
  const type = category(role);
  return profile.priorities?.[type] || 1;
}

function playerScarcity(state, player) {
  const type = category(player.role);
  const alternatives = (state.players || []).filter(p =>
    p.status === "upcoming" &&
    p.id !== player.id &&
    category(p.role) === type &&
    Number(p.quality || 0) >= Number(player.quality || 0) - 5
  ).length;
  if (alternatives === 0) return 1.18;
  if (alternatives <= 2) return 1.12;
  if (alternatives <= 5) return 1.06;
  return 1;
}

function maximumValuation(team, state, player, profile) {
  const quality = clamp(Number(player.quality || 70), 45, 100);
  const base = Number(player.base || .2);
  // Quality drives the core valuation; scarcity and squad fit add measured premiums.
  const qualityValue = 5.5 + Math.max(0, quality - 70) * .47;
  const need = squadNeed(team, state, player);
  const fit = roleFit(profile, player.role);
  const scarcity = playerScarcity(state, player);
  const purse = Math.max(0, Number(team.purse || 0));
  const reserve = purseReserve(team, state, player);
  const strategicValue = qualityValue * need * fit * scarcity * profile.budget;
  const hardCeiling = Math.max(base, Math.min(strategicValue, purse - reserve));
  return roundMoney(hardCeiling);
}

export function assessAiBid(team, state, player, amount) {
  const profile = profiles[team.id] || {
    aggression: .62, budget: .94, risk: .58, priorities: {}, label: "Balanced strategy"
  };
  const rosterSize = (team.players || []).length;
  const maxSquad = Number(state.settings?.maxSquad || 25);
  const reserve = purseReserve(team, state, player);
  const ceiling = maximumValuation(team, state, player, profile);
  const need = squadNeed(team, state, player);
  const fit = roleFit(profile, player.role);
  const scarcity = playerScarcity(state, player);
  const slotsAfterPurchase = Math.max(0, Number(state.settings?.minSquad || 18) - rosterSize - 1);
  const moneyAfterBid = Number(team.purse || 0) - amount;
  const budgetPerRequiredSlot = slotsAfterBid(slotsAfterPurchase, moneyAfterBid);
  const pricePressure = amount / Math.max(.2, ceiling);
  const score = profile.aggression * .24
    + (need - 1) * .48
    + (fit - 1) * .32
    + (scarcity - 1) * .30
    + profile.risk * .12
    - pricePressure * .28
    - budgetPerRequiredSlot * .12;
  return {
    teamId: team.id,
    teamName: team.name,
    strategy: profile.label,
    ceiling,
    score: clamp(score, 0, 1.25),
    need: roundMoney(need),
    roleFit: roundMoney(fit),
    scarcity: roundMoney(scarcity),
    reserve,
    canAfford: amount <= Number(team.purse || 0) - reserve && rosterSize < maxSquad,
    slotsAfterPurchase
  };
}

function slotsAfterBid(slots, money) {
  if (slots <= 0) return 0;
  // Penalise a franchise that would have to fill many remaining places with a thin purse.
  const required = slots * .2;
  return clamp((required - money) / Math.max(1, required), 0, 1);
}

export function chooseAiBidder(state, player, amount) {
  const candidates = (state.teams || [])
    .filter(team => !team.human && team.id !== player.highBidder)
    .map(team => {
      const assessment = assessAiBid(team, state, player, amount);
      const roll = stableRoll(team.id + "|" + player.id + "|" + Number(amount).toFixed(2));
      const threshold = clamp(.43 + assessment.score * .48, .43, .94);
      return { team, assessment, roll, threshold };
    })
    .filter(candidate => candidate.assessment.canAfford
      && candidate.assessment.ceiling >= amount
      && candidate.roll < candidate.threshold)
    .sort((a, b) => {
      const scoreDifference = b.assessment.score - a.assessment.score;
      if (Math.abs(scoreDifference) > .025) return scoreDifference;
      return a.roll - b.roll;
    });
  return candidates[0]?.team || null;
}

export function getAiValuation(team, state, player) {
  const profile = profiles[team.id] || { aggression: .62, budget: .94, risk: .58, priorities: {}, label: "Balanced strategy" };
  return {
    ...assessAiBid(team, state, player, Number(player.currentBid || player.base || .2)),
    strategy: profile.label
  };
}
