const profiles = {
  mi: { aggression: .88, budget: 1.18, roles: ["Batter","Wicketkeeper batter","Finisher","All-rounder"], label:"Star power" },
  csk: { aggression: .66, budget: .92, roles: ["All-rounder","Spinner","Wicketkeeper batter","Top-order batter"], label:"Value and balance" },
  rcb: { aggression: .73, budget: 1.08, roles: ["Batter","Top-order batter","Fast bowler","Finisher"], label:"Top-order firepower" },
  dc: { aggression: .70, budget: .98, roles: ["Fast bowler","Left-arm fast bowler","Wicketkeeper batter","All-rounder"], label:"Pace and youth" },
  kkr: { aggression: .78, budget: 1.02, roles: ["Spinner","Leg-spinner","Mystery spinner","All-rounder"], label:"Spin and match-ups" },
  srh: { aggression: .86, budget: 1.16, roles: ["Batter","Opening batter","Fast bowler","Power hitter"], label:"Explosive T20 core" },
  rr: { aggression: .68, budget: .94, roles: ["Opening batter","Fast bowler","All-rounder","Wicketkeeper batter"], label:"Youth and versatility" }
};

export function bidIncrement(currentBid) {
  return currentBid >= 10 ? .5 : .2;
}
export function nextBid(currentBid, basePrice = 0) {
  const current = Math.max(Number(currentBid || 0), Number(basePrice || 0));
  return Number((current + bidIncrement(current)).toFixed(2));
}
function stableRoll(input) {
  let hash = 2166136261;
  for (let i=0;i<input.length;i++) { hash ^= input.charCodeAt(i); hash = Math.imul(hash,16777619); }
  return (hash >>> 0) / 4294967295;
}
function roleFit(profile, role) {
  if (profile.roles.includes(role)) return 1.18;
  if (/all-rounder/i.test(role)) return 1.12;
  if (/batter|finisher|opening|top-order|middle-order|wicketkeeper/i.test(role) && profile.roles.some(x=>/batter|finisher|opening|top-order/i.test(x))) return 1.04;
  if (/bowler|spinner/i.test(role) && profile.roles.some(x=>/bowler|spinner/i.test(x))) return 1.08;
  return .84;
}
function squadNeed(team, state, role) {
  const roster = team.players.map(id=>state.players.find(p=>p.id===id)).filter(Boolean);
  const same = roster.filter(p=>p.role===role).length;
  const roleCount = roster.filter(p=>/batter|finisher|opening|top-order|middle-order|wicketkeeper/i.test(p.role)).length;
  const bowlingCount = roster.filter(p=>/bowler|spinner/i.test(p.role)).length;
  const allRounders = roster.filter(p=>/all-rounder/i.test(p.role)).length;
  let need = Math.max(.45, 1.18 - same*.24);
  if (/batter|finisher|opening|top-order|middle-order|wicketkeeper/i.test(role) && roleCount<7) need += .16;
  if (/bowler|spinner/i.test(role) && bowlingCount<6) need += .18;
  if (/all-rounder/i.test(role) && allRounders<3) need += .14;
  return Math.min(1.55,need);
}
export function chooseAiBidder(state, player, amount) {
  const candidates = state.teams.slice(1).filter(team =>
    team.id !== player.highBidder && team.players.length < 25
  ).map(team => {
    const profile = profiles[team.id] || {aggression:.6,budget:.9,roles:[]};
    const slotsToMinimum = Math.max(0,18-team.players.length-1);
    const reserve = slotsToMinimum*.35;
    const qualityCap = Math.max(2, 7 + (Number(player.quality||75)-75)*.82);
    const ceiling = Math.min(qualityCap*profile.budget, team.purse-reserve);
    const need = squadNeed(team,state,player.role);
    const fit = roleFit(profile,player.role);
    const pricePressure = amount / Math.max(1,qualityCap*profile.budget);
    const score = profile.aggression*.48 + need*.22 + fit*.22 - pricePressure*.34;
    const roll = stableRoll(team.id+"|"+player.id+"|"+amount.toFixed(2));
    return {team,ceiling,score,roll,profile};
  }).filter(x=>amount<=x.ceiling && x.score > .48 && x.roll < Math.min(.97,x.score+.16))
    .sort((a,b)=>b.score-a.score);
  return candidates[0]?.team || null;
}
