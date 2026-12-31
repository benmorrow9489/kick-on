import {
  ATTRS,
  AWARDS,
  GEAR,
  POSITIONS,
  SPONSORS,
  STYLE_OPTIONS,
  TIERS,
  TRAIN_FOCUSES,
  buildWorld,
  clubsForTier,
  leagueName,
  positionById,
  positionDefaults,
  randomName,
  stateById,
  talentById,
} from './data.js'
import { clamp, createRng, round1 } from './rng.js'

const ATTR_IDS = ATTRS.map((a) => a.id)

function emptyAttrs(value) {
  return Object.fromEntries(ATTR_IDS.map((id) => [id, value]))
}

function avg(attrs) {
  return ATTR_IDS.reduce((s, id) => s + attrs[id], 0) / ATTR_IDS.length
}

function gearBonus(player) {
  const bonus = emptyAttrs(0)
  let recovery = 0
  for (const id of player.gear) {
    const item = GEAR.find((g) => g.id === id)
    if (!item) continue
    recovery += item.recovery || 0
    for (const [k, v] of Object.entries(item.bonus || {})) bonus[k] += v
  }
  return { bonus, recovery }
}

export function effectiveAttrs(player) {
  const { bonus } = gearBonus(player)
  const out = {}
  for (const id of ATTR_IDS) out[id] = clamp(player.attrs[id] + (bonus[id] || 0), 1, 99)
  return out
}

function positionWeights(positionId) {
  const base = { kick: 1, handball: 1, mark: 1, tackle: 1, speed: 1, endurance: 1, strength: 1, iq: 1, contest: 1, goal: 0.6 }
  const map = {
    FB: { mark: 1.4, kick: 1.2, strength: 1.2, contest: 1.2, goal: 0.2 },
    BP: { speed: 1.3, kick: 1.2, tackle: 1.2, goal: 0.3 },
    HBF: { kick: 1.5, speed: 1.2, iq: 1.2, goal: 0.3 },
    CHB: { mark: 1.5, strength: 1.3, contest: 1.3, goal: 0.2 },
    W: { speed: 1.4, endurance: 1.4, kick: 1.2, goal: 0.5 },
    C: { endurance: 1.4, kick: 1.2, handball: 1.2, iq: 1.3, goal: 0.6 },
    RUCK: { mark: 1.3, strength: 1.4, contest: 1.5, endurance: 1.2, goal: 0.5 },
    RR: { contest: 1.5, tackle: 1.3, handball: 1.3, strength: 1.2, goal: 0.7 },
    ROV: { speed: 1.4, tackle: 1.2, goal: 1.2, contest: 1.1 },
    HFF: { goal: 1.4, mark: 1.2, speed: 1.2, kick: 1.1 },
    CHF: { mark: 1.5, kick: 1.2, goal: 1.3, strength: 1.2 },
    FP: { goal: 1.5, tackle: 1.2, speed: 1.2, contest: 1.1 },
    FF: { mark: 1.5, goal: 1.6, strength: 1.3, contest: 1.2 },
  }
  return { ...base, ...(map[positionId] || {}) }
}

export function playerRating(player) {
  const attrs = effectiveAttrs(player)
  const w = positionWeights(player.position)
  let sum = 0
  let wt = 0
  for (const id of ATTR_IDS) {
    sum += attrs[id] * w[id]
    wt += w[id]
  }
  const body = bodyFit(player)
  return clamp(sum / wt + body, 1, 99)
}

function bodyFit(player) {
  const d = positionDefaults(player.position)
  const h = 1 - Math.min(1, Math.abs(player.height - d.height) / 18)
  const w = 1 - Math.min(1, Math.abs(player.weight - d.weight) / 16)
  return (h + w) * 1.5 - 1.5
}

function startingAttrs(rng, talent, positionId, height, weight) {
  const t = talentById(talent)
  const attrs = emptyAttrs(0)
  const w = positionWeights(positionId)
  for (const id of ATTR_IDS) {
    const lean = (w[id] - 1) * 6
    attrs[id] = clamp(Math.round(t.start + lean + rng.gauss(0, 3.2)), 18, 78)
  }
  if (height >= 195) {
    attrs.mark = clamp(attrs.mark + 4, 1, 99)
    attrs.strength = clamp(attrs.strength + 2, 1, 99)
    attrs.speed = clamp(attrs.speed - 2, 1, 99)
  }
  if (height <= 180) {
    attrs.speed = clamp(attrs.speed + 4, 1, 99)
    attrs.mark = clamp(attrs.mark - 2, 1, 99)
  }
  if (weight >= 92) attrs.strength = clamp(attrs.strength + 3, 1, 99)
  if (weight <= 78) attrs.endurance = clamp(attrs.endurance + 2, 1, 99)
  return attrs
}

function makeLadder(clubs) {
  return clubs
    .map((c) => ({
      clubId: c.id,
      name: c.name,
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      pts: 0,
      for: 0,
      against: 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

function sortLadder(ladder) {
  return ladder.slice().sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts
    const pa = a.against ? a.for / a.against : a.for
    const pb = b.against ? b.for / b.against : b.for
    return pb - pa
  })
}

function applyResult(ladder, homeId, awayId, homeScore, awayScore) {
  const home = ladder.find((r) => r.clubId === homeId)
  const away = ladder.find((r) => r.clubId === awayId)
  if (!home || !away) return
  home.played += 1
  away.played += 1
  home.for += homeScore
  home.against += awayScore
  away.for += awayScore
  away.against += homeScore
  if (homeScore > awayScore) {
    home.wins += 1
    away.losses += 1
    home.pts += 4
  } else if (awayScore > homeScore) {
    away.wins += 1
    home.losses += 1
    away.pts += 4
  } else {
    home.draws += 1
    away.draws += 1
    home.pts += 2
    away.pts += 2
  }
}

function fixturesFor(clubs, rounds, rng) {
  const ids = clubs.map((c) => c.id)
  const n = ids.length
  const roundsOut = []
  const rot = ids.slice()
  for (let r = 0; r < rounds; r += 1) {
    const pairs = []
    for (let i = 0; i < n / 2; i += 1) {
      const a = rot[i]
      const b = rot[n - 1 - i]
      if (r % 2 === 0) pairs.push([a, b])
      else pairs.push([b, a])
    }
    roundsOut.push(pairs)
    const last = rot.pop()
    rot.splice(1, 0, last)
  }
  return rng.shuffle(roundsOut).slice(0, rounds)
}

function findClub(game, clubId) {
  const all = [
    ...game.world.national,
    ...game.world.local,
    ...Object.values(game.world.stateLeagues).flat(),
  ]
  return all.find((c) => c.id === clubId)
}

export function currentClub(game) {
  if (game.mode === 'coach' && game.coach) return findClub(game, game.coach.clubId)
  return findClub(game, game.career.clubId)
}

export function currentLeagueClubs(game) {
  const tier = game.mode === 'coach' ? game.coach.tier : game.career.tier
  const stateId = game.mode === 'coach' ? game.coach.state : game.player.state
  if (tier === 'national') return game.world.national
  if (tier === 'state') return game.world.stateLeagues[stateId]
  return game.world.local
}

function tierMeta(game) {
  const tier = game.mode === 'coach' ? game.coach.tier : game.career.tier
  return TIERS[tier] || TIERS.local_reserves
}

function log(game, text) {
  game.log.unshift({ year: game.year, age: game.player.age, text })
  game.log = game.log.slice(0, 80)
}

function addTrophy(game, trophy) {
  game.trophies.push(trophy)
}

function addHistory(game, entry) {
  game.history.push(entry)
}

function seasonBlank() {
  return {
    games: 0,
    goals: 0,
    behinds: 0,
    disposals: 0,
    kicks: 0,
    handballs: 0,
    marks: 0,
    tackles: 0,
    hitouts: 0,
    ratingSum: 0,
    bestRating: 0,
    votes: 0,
  }
}

function careerBlank() {
  return {
    games: 0,
    goals: 0,
    disposals: 0,
    marks: 0,
    tackles: 0,
    premierships: 0,
    bestAndFairest: 0,
  }
}

function makeScore(rng, points) {
  let pts = clamp(Math.round(points), 18, 168)
  let goals = Math.max(1, Math.round(pts / 7.1 + rng.gauss(0, 0.6)))
  let behinds = pts - goals * 6
  while (behinds < 0) {
    goals -= 1
    behinds += 6
  }
  while (behinds > 22) {
    goals += 1
    behinds -= 6
  }
  return { goals, behinds, points: goals * 6 + behinds }
}

function clubStrength(game, club) {
  let s = club.strength
  if (game.mode === 'player' && club.id === game.career.clubId) {
    s += (playerRating(game.player) - 52) * 0.08
    s += (game.player.form - 50) * 0.04
    s += (game.player.fitness - 70) * 0.03
  }
  if (game.mode === 'coach' && game.coach && club.id === game.coach.clubId) {
    s += coachTeamStrength(game) * 0.22
    s += styleBonus(game) * 0.6
  }
  return s
}

function styleBonus(game) {
  const style = game.coach?.tactics?.style || 'carry'
  const squad = selectedSquad(game)
  if (!squad.length) return 0
  const avgSpeed = squad.reduce((s, p) => s + p.speed, 0) / squad.length
  const avgMark = squad.reduce((s, p) => s + p.mark, 0) / squad.length
  const avgTackle = squad.reduce((s, p) => s + p.tackle, 0) / squad.length
  if (style === 'carry') return (avgSpeed - 55) * 0.08
  if (style === 'mark') return (avgMark - 55) * 0.08
  if (style === 'press' || style === 'contest') return (avgTackle - 55) * 0.08
  return 0.4
}

function selectedSquad(game) {
  if (!game.coach) return []
  const ids = new Set(game.coach.selected)
  return game.coach.squad.filter((p) => ids.has(p.id))
}

function coachTeamStrength(game) {
  const squad = selectedSquad(game)
  if (!squad.length) return 0
  return squad.reduce((s, p) => s + p.rating, 0) / squad.length - 55
}

function simOtherMatches(game, rng, pairs, playerHome, playerAway, playerHomeScore, playerAwayScore) {
  for (const [homeId, awayId] of pairs) {
    if ((homeId === playerHome && awayId === playerAway) || (homeId === playerAway && awayId === playerHome)) {
      applyResult(game.ladder, homeId, awayId, homeId === playerHome ? playerHomeScore : playerAwayScore, awayId === playerAway ? playerAwayScore : playerHomeScore)
      continue
    }
    const home = findClub(game, homeId)
    const away = findClub(game, awayId)
    const hs = makeScore(rng, 78 + (clubStrength(game, home) - clubStrength(game, away)) * 0.7 + rng.gauss(0, 12) + 3)
    const as = makeScore(rng, 76 + (clubStrength(game, away) - clubStrength(game, home)) * 0.7 + rng.gauss(0, 12))
    applyResult(game.ladder, homeId, awayId, hs.points, as.points)
  }
}

function highlightLines(rng, game, report) {
  const name = `${game.player.first} ${game.player.last}`
  const mate = randomName(rng)
  const opp = report.opponentName
  const lines = []
  lines.push(`Opening bounce at ${report.venue}. ${report.homeName} host ${report.awayName}.`)
  if (game.player.position === 'RUCK') {
    lines.push(`${name} wins the first tap and ${mate} clears by hand.`)
  } else {
    lines.push(`${mate} finds ${name} on the move out of the centre.`)
  }
  if (report.stats.marks >= 6) lines.push(`${name} clunks a contested mark and steadies the side.`)
  else lines.push(`${name} gathers cleanly and switches the play.`)
  if (report.stats.tackles >= 5) lines.push(`Pressure lifts. ${name} wraps up a ball-carrier and the bench rises.`)
  if (report.stats.goals >= 3) lines.push(`${name} snaps truly from the pocket. The scoreboard jumps.`)
  else if (report.stats.goals >= 1) lines.push(`${name} converts a set shot from a tight angle.`)
  else lines.push(`${opp} absorb a wave of entries and clear from half-back.`)
  lines.push(`Half time: ${report.htHome} to ${report.htAway}.`)
  if (report.stats.disposals >= 25) lines.push(`${name} keeps finding the ball. ${report.stats.disposals} disposals and still running.`)
  else lines.push(`${name} works into space and hits a short target lace-out.`)
  if (report.win) lines.push(`Final siren. ${report.playerClub} get it done, ${report.scoreline}.`)
  else if (report.draw) lines.push(`Final siren. Scores are level, ${report.scoreline}.`)
  else lines.push(`Final siren. ${opp} hold on, ${report.scoreline}.`)
  lines.push(`${name} is rated ${report.rating.toFixed(1)} with ${report.stats.disposals} disposals, ${report.stats.marks} marks, ${report.stats.tackles} tackles and ${report.stats.goals}.${report.stats.behinds}.`)
  return lines
}

function personalStats(rng, game, performance) {
  const pos = game.player.position
  const attrs = effectiveAttrs(game.player)
  const mid = ['C', 'W', 'RR', 'ROV', 'HBF', 'HFF'].includes(pos)
  const key = ['RUCK', 'CHB', 'CHF', 'FF', 'FB'].includes(pos)
  const fwd = ['FF', 'FP', 'CHF', 'HFF', 'ROV'].includes(pos)
  const def = ['FB', 'BP', 'HBF', 'CHB'].includes(pos)
  const baseDisp = mid ? 22 : key ? 14 : 16
  const disposals = clamp(Math.round(baseDisp + (performance - 50) * 0.28 + rng.gauss(0, 3.2)), 4, 42)
  const kicks = clamp(Math.round(disposals * (0.52 + attrs.kick / 400) + rng.gauss(0, 1.2)), 1, disposals)
  const handballs = disposals - kicks
  const marks = clamp(Math.round((key ? 6 : 3.5) + (attrs.mark - 50) * 0.08 + (performance - 50) * 0.05 + rng.gauss(0, 1.4)), 0, 16)
  const tackles = clamp(Math.round((def || pos === 'RR' || pos === 'FP' ? 4.5 : 3) + (attrs.tackle - 50) * 0.06 + rng.gauss(0, 1.3)), 0, 14)
  let goals = 0
  if (fwd) goals = clamp(Math.round((attrs.goal - 40) * 0.06 + (performance - 50) * 0.04 + rng.gauss(0.8, 1.1)), 0, 9)
  else if (mid) goals = clamp(Math.round(rng.gauss(0.6, 0.8)), 0, 4)
  else goals = rng.chance(0.18) ? 1 : 0
  const behinds = clamp(Math.round(goals * 0.45 + rng.gauss(0.4, 0.6)), 0, 6)
  const hitouts = pos === 'RUCK' ? clamp(Math.round(18 + (attrs.contest - 50) * 0.25 + rng.gauss(0, 4)), 4, 48) : 0
  const rating = clamp(round1(3.4 + performance / 28 + goals * 0.18 + marks * 0.05 + tackles * 0.05 + disposals * 0.02 + rng.gauss(0, 0.35)), 1, 10)
  return { disposals, kicks, handballs, marks, tackles, goals, behinds, hitouts, rating }
}

function injuryCheck(game, rng, intensity) {
  const p = game.player
  if (p.injury) return
  const risk =
    0.018 +
    p.fatigue / 700 +
    (100 - p.fitness) / 800 +
    (intensity === 'hard' ? 0.015 : 0) +
    (p.age >= 32 ? 0.012 : 0)
  if (!rng.chance(risk)) return
  const roll = rng.next()
  if (roll < 0.62) p.injury = { name: 'Corked thigh', weeks: rng.int(1, 2), severity: 'minor' }
  else if (roll < 0.88) p.injury = { name: 'Ankle sprain', weeks: rng.int(2, 4), severity: 'moderate' }
  else if (roll < 0.98) p.injury = { name: 'Hamstring strain', weeks: rng.int(4, 7), severity: 'moderate' }
  else p.injury = { name: 'Knee ligament damage', weeks: rng.int(6, 10), severity: 'serious' }
  p.morale = clamp(p.morale - 8, 0, 100)
  log(game, `Injury: ${p.injury.name}, about ${p.injury.weeks} week${p.injury.weeks === 1 ? '' : 's'}.`)
}

function recoverWeek(game) {
  const p = game.player
  const rec = gearBonus(p).recovery
  p.fatigue = clamp(p.fatigue - 10 - rec * 0.3, 0, 100)
  p.fitness = clamp(p.fitness + 4 + rec * 0.15, 20, 100)
  if (p.injury) {
    p.injury.weeks -= 1
    if (p.injury.weeks <= 0) {
      log(game, `Cleared to play after ${p.injury.name.toLowerCase()}.`)
      p.injury = null
      p.fitness = clamp(p.fitness - 4, 20, 100)
    }
  }
}

function applyTraining(game, rng) {
  const p = game.player
  const focus = TRAIN_FOCUSES.find((f) => f.id === game.weekPlan.focus) || TRAIN_FOCUSES[0]
  const intensity = game.weekPlan.intensity || 'normal'
  if (focus.id === 'recover' || intensity === 'light') {
    p.fatigue = clamp(p.fatigue - 16, 0, 100)
    p.fitness = clamp(p.fitness + 7, 20, 100)
    p.morale = clamp(p.morale + 1, 0, 100)
    return
  }
  const talent = talentById(p.talent)
  const ageFactor = p.age <= 21 ? 1.15 : p.age <= 28 ? 0.7 : p.age <= 32 ? 0.25 : -0.15
  const load = intensity === 'hard' ? 1.25 : 1
  for (const id of focus.attrs) {
    const room = (92 - p.attrs[id]) / 92
    const gain = ageFactor * talent.growth * load * room * rng.float(0.25, 0.7)
    p.attrs[id] = clamp(round1(p.attrs[id] + gain), 1, 99)
  }
  if (p.age >= 30) {
    for (const id of ['speed', 'endurance']) {
      p.attrs[id] = clamp(round1(p.attrs[id] - rng.float(0.05, 0.22)), 1, 99)
    }
  }
  p.fatigue = clamp(p.fatigue + (intensity === 'hard' ? 14 : 8), 0, 100)
  p.fitness = clamp(p.fitness + (intensity === 'hard' ? 1 : 2) - p.fatigue / 40, 20, 100)
  if (p.study === 'school') {
    p.morale = clamp(p.morale - 1, 0, 100)
  }
  injuryCheck(game, rng, intensity)
}

function payWeek(game) {
  const p = game.player
  const tier = TIERS[game.career.tier]
  let wage = tier.pay
  if (game.career.tier === 'national' && p.contract) wage = Math.round(p.contract.salary / 26)
  if (game.career.tier === 'state' && p.contract) wage = Math.round(p.contract.salary / 22)
  const sponsor = SPONSORS.find((s) => s.id === p.sponsorId)
  const sponsorPay = sponsor ? sponsor.weekly : 0
  const costs = game.career.tier === 'national' ? 900 : game.career.tier === 'state' ? 360 : game.career.tier === 'local_seniors' ? 70 : 20
  p.money += wage + sponsorPay - costs
  game.weekMoney = { wage, sponsorPay, costs, net: wage + sponsorPay - costs }
}

function maybeEvent(game, rng, force) {
  if (game.pendingEvent) return
  if (!force && !rng.chance(0.28)) return
  const pool = eventPool(game)
  if (!pool.length) return
  game.pendingEvent = rng.pick(pool)
}

function eventPool(game) {
  const p = game.player
  const events = [
    {
      id: 'study',
      title: 'Study or extra sessions?',
      text: 'Your course load is climbing. The coach wants another night at the track.',
      choices: [
        { id: 'school', label: 'Protect study', effect: { morale: 3, iq: 1, form: -2 }, note: 'Marks stay healthy. Football IQ ticks up slowly.' },
        { id: 'footy', label: 'Back the footy', effect: { endurance: 1, morale: -2, form: 3 }, note: 'The extra running shows on game day.' },
        { id: 'balance', label: 'Split the week', effect: { morale: 1 }, note: 'Neither side is thrilled, but you stay upright.' },
      ],
    },
    {
      id: 'night',
      title: 'Night out with the group',
      text: 'Teammates want you at a birthday dinner two nights before the match.',
      choices: [
        { id: 'go', label: 'Go for one', effect: { morale: 5, fatigue: 8, form: -2 }, note: 'The group tightens. Legs feel it.' },
        { id: 'home', label: 'Stay in', effect: { morale: -3, fitness: 2, form: 2 }, note: 'Professional, a little lonely.' },
      ],
    },
    {
      id: 'media',
      title: 'Local paper wants a quote',
      text: 'A reporter asks whether the seniors should pick you ahead of a club favourite.',
      choices: [
        { id: 'humble', label: 'Praise the teammate', effect: { morale: 3, fame: 1 }, note: 'The rooms notice the class.' },
        { id: 'bold', label: 'Back yourself', effect: { fame: 4, morale: -2, form: 2 }, note: 'The headline travels. Pressure follows.' },
      ],
    },
    {
      id: 'mentor',
      title: 'Veteran offers extras',
      text: 'A senior player will stay back if you want work on your weaker side.',
      choices: [
        { id: 'yes', label: 'Stay back', effect: { kick: 1, handball: 1, fatigue: 5 }, note: 'Small gains, earned the slow way.' },
        { id: 'no', label: 'Head home', effect: { fitness: 2 }, note: 'Fresh legs for Saturday.' },
      ],
    },
    {
      id: 'family',
      title: 'Family weekend',
      text: 'A cousin\'s wedding lands on the same day as a recovery session.',
      choices: [
        { id: 'family', label: 'Go to the wedding', effect: { morale: 6, fitness: -2 }, note: 'You needed the reminder that life is wider than the oval.' },
        { id: 'train', label: 'Send your apologies', effect: { morale: -4, form: 2 }, note: 'The coach is pleased. Home is quieter.' },
      ],
    },
    {
      id: 'social',
      title: 'Clip goes around',
      text: 'A training clip of you is shared widely. Some of it is generous. Some of it is not.',
      choices: [
        { id: 'laugh', label: 'Laugh it off', effect: { morale: 2, fame: 2 }, note: 'You look unbothered, which helps.' },
        { id: 'reply', label: 'Fire back online', effect: { morale: -4, fame: 5, form: -2 }, note: 'The argument grows legs.' },
      ],
    },
    {
      id: 'job',
      title: 'Part-time shift clash',
      text: 'Work can give you Saturday off if you cover a late Thursday.',
      choices: [
        { id: 'work', label: 'Take the shift', effect: { money: 140, fatigue: 7 }, note: 'Rent is easier. Sleep is not.' },
        { id: 'rest', label: 'Protect recovery', effect: { fitness: 3, money: -40 }, note: 'You lose the pay and keep the legs.' },
      ],
    },
    {
      id: 'rep',
      title: 'State selectors are watching',
      text: `${stateById(p.state).name} under-age selectors will be at the next match.`,
      choices: [
        { id: 'calm', label: 'Play your role', effect: { form: 2, iq: 1 }, note: 'You stick to the plan.' },
        { id: 'hero', label: 'Try to dominate', effect: { form: 4, fatigue: 6, morale: 2 }, note: 'High risk, high reward.' },
      ],
    },
  ]
  if (game.career.tier === 'national') {
    events.push({
      id: 'sponsor',
      title: 'Sponsor appearance',
      text: 'A partner wants a midweek school visit and a photo wall.',
      choices: [
        { id: 'yes', label: 'Do the visit', effect: { fame: 3, morale: 2, fatigue: 4, money: 200 }, note: 'Goodwill, and a tired Wednesday.' },
        { id: 'no', label: 'Send apologies', effect: { fame: -2, morale: -1 }, note: 'The partner notes it.' },
      ],
    })
  }
  if (p.age >= 16 && p.age <= 18 && !game.flags.studyChosen) {
    events.unshift({
      id: 'pathway',
      title: 'School, trade, or all-in?',
      text: 'You need a plan beyond Saturday. The choice will follow you for a few seasons.',
      choices: [
        { id: 'school', label: 'Focus on school', effect: { study: 'school', iq: 2, morale: 2 }, note: 'A fallback path, and a busier brain.' },
        { id: 'trade', label: 'Start a trade', effect: { study: 'trade', money: 400, endurance: -1 }, note: 'Wages help. Recovery gets tighter.' },
        { id: 'allin', label: 'All-in on football', effect: { study: 'footy', form: 3, morale: 1 }, note: 'Every spare hour goes to the game.' },
      ],
    })
  }
  return events
}

function applyEffect(game, effect) {
  const p = game.player
  for (const [k, v] of Object.entries(effect || {})) {
    if (k === 'money') p.money += v
    else if (k === 'study') {
      p.study = v
      game.flags.studyChosen = true
    } else if (k === 'fame') p.fame = clamp(p.fame + v, 0, 100)
    else if (k === 'form') p.form = clamp(p.form + v, 0, 100)
    else if (k === 'fitness') p.fitness = clamp(p.fitness + v, 0, 100)
    else if (k === 'fatigue') p.fatigue = clamp(p.fatigue + v, 0, 100)
    else if (k === 'morale') p.morale = clamp(p.morale + v, 0, 100)
    else if (ATTR_IDS.includes(k)) p.attrs[k] = clamp(p.attrs[k] + v, 1, 99)
  }
}

function startSeason(game, rng) {
  const clubs = currentLeagueClubs(game)
  const rounds = tierMeta(game).rounds
  game.fixtures = fixturesFor(clubs, rounds, rng)
  game.ladder = makeLadder(clubs)
  game.round = 1
  game.phase = 'season'
  game.finals = null
  game.season = game.mode === 'coach' ? coachSeasonBlank() : seasonBlank()
  game.weekPlan = { focus: null, intensity: 'normal', done: false }
  game.lastMatch = null
  const club = currentClub(game)
  log(game, `${game.year}: ${club.name} begin the ${leagueName(game.mode === 'coach' ? game.coach.tier : game.career.tier, game.player.state)} season.`)
}

function coachSeasonBlank() {
  return { wins: 0, losses: 0, draws: 0, played: 0, premiership: false }
}

function opponentThisRound(game) {
  if (game.phase === 'finals' && game.finals?.current) {
    return game.finals.current
  }
  if (!game.fixtures || game.round > game.fixtures.length) return null
  const pairs = game.fixtures[game.round - 1]
  const clubId = game.mode === 'coach' ? game.coach.clubId : game.career.clubId
  const pair = pairs.find((p) => p[0] === clubId || p[1] === clubId)
  if (!pair) return { bye: true }
  const home = pair[0] === clubId
  const oppId = home ? pair[1] : pair[0]
  return { bye: false, home, oppId, opp: findClub(game, oppId), pairs }
}

export function weekPreview(game) {
  return opponentThisRound(game)
}

function playPlayerMatch(game, rng) {
  const preview = opponentThisRound(game)
  const club = currentClub(game)
  if (!preview || preview.bye) {
    game.lastMatch = { bye: true, text: 'Bye week. No match, extra recovery.' }
    game.player.fitness = clamp(game.player.fitness + 6, 20, 100)
    game.player.fatigue = clamp(game.player.fatigue - 12, 0, 100)
    return game.lastMatch
  }
  const homeClub = preview.home ? club : preview.opp
  const awayClub = preview.home ? preview.opp : club
  const injured = Boolean(game.player.injury)
  const perfBase =
    playerRating(game.player) * 0.55 +
    game.player.form * 0.2 +
    game.player.fitness * 0.15 +
    game.player.morale * 0.1 -
    game.player.fatigue * 0.18
  const performance = injured ? 20 : clamp(perfBase + rng.gauss(0, 6), 8, 96)
  const stats = injured
    ? { disposals: 0, kicks: 0, handballs: 0, marks: 0, tackles: 0, goals: 0, behinds: 0, hitouts: 0, rating: 0 }
    : personalStats(rng, game, performance)
  const myStr = clubStrength(game, club) + (injured ? -3 : (stats.rating - 6.2) * 0.55)
  const oppStr = clubStrength(game, preview.opp)
  const myScore = makeScore(rng, 80 + (myStr - oppStr) * 0.75 + rng.gauss(0, 11) + (preview.home ? 3 : 0))
  const oppScore = makeScore(rng, 78 + (oppStr - myStr) * 0.75 + rng.gauss(0, 11) + (preview.home ? 0 : 3))
  const homeScore = preview.home ? myScore : oppScore
  const awayScore = preview.home ? oppScore : myScore
  if (game.phase === 'season') {
    simOtherMatches(game, rng, preview.pairs, homeClub.id, awayClub.id, homeScore.points, awayScore.points)
  }
  const win = myScore.points > oppScore.points
  const draw = myScore.points === oppScore.points
  const report = {
    bye: false,
    finals: game.phase === 'finals',
    roundLabel: game.phase === 'finals' ? game.finals.current.name : `Round ${game.round}`,
    venue: preview.home ? `${club.place} Oval` : `${preview.opp.place} Oval`,
    homeName: homeClub.name,
    awayName: awayClub.name,
    playerClub: club.name,
    opponentName: preview.opp.name,
    home: homeScore,
    away: awayScore,
    htHome: Math.round(homeScore.points * rng.float(0.42, 0.55)),
    htAway: Math.round(awayScore.points * rng.float(0.42, 0.55)),
    scoreline: `${homeScore.goals}.${homeScore.behinds} (${homeScore.points}) to ${awayScore.goals}.${awayScore.behinds} (${awayScore.points})`,
    win,
    draw,
    injured,
    stats,
    rating: stats.rating,
  }
  report.highlights = injured
    ? [`${game.player.first} ${game.player.last} watches from the bench with ${game.player.injury.name.toLowerCase()}.`, `Final score: ${report.scoreline}.`]
    : highlightLines(rng, game, report)
  game.lastMatch = report
  if (!injured) {
    const s = game.season
    s.games += 1
    s.goals += stats.goals
    s.behinds += stats.behinds
    s.disposals += stats.disposals
    s.kicks += stats.kicks
    s.handballs += stats.handballs
    s.marks += stats.marks
    s.tackles += stats.tackles
    s.hitouts += stats.hitouts
    s.ratingSum += stats.rating
    s.bestRating = Math.max(s.bestRating, stats.rating)
    if (stats.rating >= 8.2) s.votes += 3
    else if (stats.rating >= 7.2) s.votes += 2
    else if (stats.rating >= 6.3) s.votes += 1
    game.careerTotals.games += 1
    game.careerTotals.goals += stats.goals
    game.careerTotals.disposals += stats.disposals
    game.careerTotals.marks += stats.marks
    game.careerTotals.tackles += stats.tackles
    game.player.form = clamp(game.player.form + (stats.rating - 6) * 3, 15, 95)
    game.player.fame = clamp(game.player.fame + (stats.rating >= 8 ? 2 : 1), 0, 100)
    game.player.morale = clamp(game.player.morale + (win ? 3 : draw ? 0 : -2), 0, 100)
    milestoneCheck(game)
  }
  game.player.fatigue = clamp(game.player.fatigue + (injured ? 2 : 16), 0, 100)
  game.player.fitness = clamp(game.player.fitness - (injured ? 1 : 5), 20, 100)
  if (!injured) injuryCheck(game, rng, 'normal')
  return report
}

function milestoneCheck(game) {
  const g = game.careerTotals.games
  const marks = [1, 50, 100, 150, 200, 250, 300]
  if (marks.includes(g)) {
    const label = g === 1 ? 'Senior debut' : `${g} career games`
    addTrophy(game, { year: game.year, name: label, club: currentClub(game).name, kind: 'milestone' })
    log(game, label)
  }
  if (game.careerTotals.goals === 1) log(game, 'First career goal.')
}

function playCoachMatch(game, rng) {
  const preview = opponentThisRound(game)
  const club = currentClub(game)
  if (!preview || preview.bye) {
    game.lastMatch = { bye: true, coach: true, text: 'Bye week. Development sessions only.' }
    developSquad(game, rng, 0.6)
    return game.lastMatch
  }
  if (selectedSquad(game).length < 18) autoPick(game)
  const homeClub = preview.home ? club : preview.opp
  const awayClub = preview.home ? preview.opp : club
  const myStr = clubStrength(game, club)
  const oppStr = clubStrength(game, preview.opp)
  const myScore = makeScore(rng, 80 + (myStr - oppStr) * 0.8 + rng.gauss(0, 10) + (preview.home ? 3 : 0))
  const oppScore = makeScore(rng, 78 + (oppStr - myStr) * 0.8 + rng.gauss(0, 10) + (preview.home ? 0 : 3))
  const homeScore = preview.home ? myScore : oppScore
  const awayScore = preview.home ? oppScore : myScore
  if (game.phase === 'season') {
    simOtherMatches(game, rng, preview.pairs, homeClub.id, awayClub.id, homeScore.points, awayScore.points)
  }
  const win = myScore.points > oppScore.points
  const draw = myScore.points === oppScore.points
  const leaders = selectedSquad(game)
    .slice()
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 3)
  const report = {
    bye: false,
    coach: true,
    finals: game.phase === 'finals',
    roundLabel: game.phase === 'finals' ? game.finals.current.name : `Round ${game.round}`,
    homeName: homeClub.name,
    awayName: awayClub.name,
    opponentName: preview.opp.name,
    home: homeScore,
    away: awayScore,
    scoreline: `${homeScore.goals}.${homeScore.behinds} (${homeScore.points}) to ${awayScore.goals}.${awayScore.behinds} (${awayScore.points})`,
    win,
    draw,
    highlights: [
      `${club.name} set up in a ${STYLE_OPTIONS.find((s) => s.id === game.coach.tactics.style)?.name.toLowerCase() || 'balanced'} shape.`,
      `${leaders[0]?.name || 'The skipper'} leads the way around the contest.`,
      win ? `Final siren. ${club.name} win, ${homeScore.points > awayScore.points ? homeScore.points : awayScore.points} to ${Math.min(homeScore.points, awayScore.points)}.` : draw ? 'Final siren. The points are shared.' : `Final siren. ${preview.opp.name} take the points.`,
      `Scoreboard: ${homeClub.name} ${homeScore.goals}.${homeScore.behinds} (${homeScore.points})  ${awayClub.name} ${awayScore.goals}.${awayScore.behinds} (${awayScore.points}).`,
    ],
  }
  game.lastMatch = report
  game.season.played += 1
  if (win) game.season.wins += 1
  else if (draw) game.season.draws += 1
  else game.season.losses += 1
  game.coach.record.played += 1
  if (win) game.coach.record.wins += 1
  else if (draw) game.coach.record.draws += 1
  else game.coach.record.losses += 1
  game.coach.jobSecurity = clamp(game.coach.jobSecurity + (win ? 3 : draw ? 0 : -4), 0, 100)
  game.coach.reputation = clamp(game.coach.reputation + (win ? 1.2 : -0.6), 0, 100)
  developSquad(game, rng, 1)
  return report
}

function developSquad(game, rng, scale) {
  const focus = game.coach.development || 'balanced'
  for (const p of game.coach.squad) {
    const young = p.age <= 23
    const drift = p.age >= 31 ? -0.15 : young ? 0.25 : 0.05
    const bump = (focus === 'attack' && p.posGroup === 'Attack') || (focus === 'defence' && p.posGroup === 'Defence') || (focus === 'midfield' && p.posGroup === 'Midfield') || focus === 'balanced' ? 0.04 : 0.015
    p.rating = clamp(round1(p.rating + (drift + bump * scale) * rng.float(0.15, 0.55)), 28, 90)
    p.form = clamp(p.form + rng.gauss(0, 3), 30, 90)
  }
}

function maybeStartFinals(game) {
  const ladder = sortLadder(game.ladder)
  const clubId = game.mode === 'coach' ? game.coach.clubId : game.career.clubId
  let rank = ladder.findIndex((r) => r.clubId === clubId) + 1
  if (rank < 1) rank = ladder.length
  game.ladderRank = rank
  if (rank > 4 || rank < 1) {
    game.phase = 'offseason'
    beginOffseason(game)
    return
  }
  const first = ladder[0].clubId
  const second = ladder[1].clubId
  const third = ladder[2].clubId
  const fourth = ladder[3].clubId
  game.phase = 'finals'
  game.finals = {
    rank,
    semi: rank <= 2 ? { name: rank === 1 ? 'Qualifying final' : 'Qualifying final', oppId: rank === 1 ? fourth : third } : { name: 'Elimination final', oppId: rank === 3 ? fourth : third },
    alive: true,
    current: null,
    path: [],
  }
  const oppId = game.finals.semi.oppId
  game.finals.current = {
    name: game.finals.semi.name,
    oppId,
    opp: findClub(game, oppId),
    home: rank <= 2,
    bye: false,
  }
  log(game, `Finals: ${currentClub(game).name} finished ${rank}${rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'}.`)
}

function advanceFinals(game, won) {
  const clubId = game.mode === 'coach' ? game.coach.clubId : game.career.clubId
  const ladder = sortLadder(game.ladder)
  game.finals.path.push({ name: game.finals.current.name, won, scoreline: game.lastMatch?.scoreline })
  if (!won) {
    game.finals.alive = false
    game.phase = 'offseason'
    beginOffseason(game)
    return
  }
  if (game.finals.current.name === 'Grand final') {
    if (game.mode === 'coach') {
      game.season.premiership = true
      game.coach.record.premierships += 1
      addTrophy(game, { year: game.year, name: `${leagueName(game.coach.tier, game.coach.state)} premiership`, club: currentClub(game).name, kind: 'coach' })
    } else {
      game.careerTotals.premierships += 1
      addTrophy(game, { year: game.year, name: `${leagueName(game.career.tier, game.player.state)} premiership`, club: currentClub(game).name, kind: 'player' })
      if (game.lastMatch?.rating >= 8) {
        addTrophy(game, { year: game.year, name: AWARDS.flag, club: currentClub(game).name, kind: 'award' })
      }
    }
    log(game, `Premiers: ${currentClub(game).name}.`)
    game.phase = 'offseason'
    beginOffseason(game)
    return
  }
  if (game.finals.current.name.includes('Qualifying') || game.finals.current.name.includes('Elimination')) {
    const nextName = game.finals.rank <= 2 ? 'Preliminary final' : 'Semi final'
    const oppId = game.finals.rank === 1 ? ladder[1].clubId : game.finals.rank === 2 ? ladder[0].clubId : ladder[0].clubId
    const opp = oppId === clubId ? ladder[1].clubId : oppId
    game.finals.current = { name: nextName, oppId: opp, opp: findClub(game, opp), home: game.finals.rank <= 2, bye: false }
    return
  }
  const oppId = ladder.find((r) => r.clubId !== clubId)?.clubId
  game.finals.current = { name: 'Grand final', oppId, opp: findClub(game, oppId), home: true, bye: false }
}

function beginOffseason(game) {
  const rng = createRng(game.rngState)
  game.rngState = rng.state
  if (game.mode === 'coach') {
    finishCoachSeason(game, rng)
    game.rngState = rng.state
    return
  }
  const avgRating = game.season.games ? game.season.ratingSum / game.season.games : 0
  const awards = []
  if (game.season.games >= 8 && avgRating >= 7.4) {
    awards.push(AWARDS.clubChampion)
    addTrophy(game, { year: game.year, name: `${currentClub(game).name} ${AWARDS.clubChampion}`, club: currentClub(game).name, kind: 'award' })
  }
  if (game.season.games >= 8 && game.season.votes >= 16) {
    awards.push(AWARDS.meridian)
    game.careerTotals.bestAndFairest += 1
    addTrophy(game, { year: game.year, name: `${leagueName(game.career.tier, game.player.state)} ${AWARDS.meridian}`, club: currentClub(game).name, kind: 'award' })
  }
  if (game.season.goals >= (game.career.tier === 'national' ? 45 : game.career.tier === 'state' ? 38 : 28)) {
    awards.push(AWARDS.strike)
    addTrophy(game, { year: game.year, name: `${leagueName(game.career.tier, game.player.state)} ${AWARDS.strike}`, club: currentClub(game).name, kind: 'award' })
  }
  if (game.player.age <= 20 && avgRating >= 7.0 && game.season.games >= 8) {
    awards.push(AWARDS.firstLight)
    addTrophy(game, { year: game.year, name: AWARDS.firstLight, club: currentClub(game).name, kind: 'award' })
  }
  if (game.career.tier === 'national' && avgRating >= 7.6 && game.season.games >= 14) {
    awards.push(AWARDS.nationalXviii)
    addTrophy(game, { year: game.year, name: AWARDS.nationalXviii, club: currentClub(game).name, kind: 'award' })
  }
  addHistory(game, {
    year: game.year,
    age: game.player.age,
    club: currentClub(game).name,
    tier: TIERS[game.career.tier].name,
    games: game.season.games,
    goals: game.season.goals,
    avg: round1(avgRating),
    ladder: game.ladderRank || null,
    awards,
  })
  game.offseason = {
    awards,
    avgRating: round1(avgRating),
    notes: [],
    offers: [],
    draft: null,
    canRetire: game.player.age >= 32,
    mustRetire: game.player.age >= 38 || (game.player.injury && game.player.injury.severity === 'serious' && game.player.age >= 34),
  }
  progressPathway(game, rng)
  game.rngState = rng.state
  game.attrHistory.push({ year: game.year, age: game.player.age, rating: round1(playerRating(game.player)), avg: round1(avgRating) })
}

function progressPathway(game, rng) {
  const p = game.player
  const playedTier = game.career.tier
  const nextAge = p.age + 1
  const avgRating = game.offseason.avgRating
  const notes = game.offseason.notes
  if (game.career.tier === 'local_reserves' && nextAge >= 16) {
    game.career.tier = 'local_seniors'
    notes.push('Promoted to local seniors.')
    log(game, 'Promoted to local seniors.')
  } else if (game.career.tier === 'local_seniors' && nextAge >= 18 && (avgRating >= 6.1 || playerRating(p) >= 46)) {
    const stateClubs = game.world.stateLeagues[p.state]
    const dest = rng.pick(stateClubs)
    game.career.tier = 'state'
    game.career.clubId = dest.id
    p.contract = { years: 2, salary: 18000 + Math.round(playerRating(p) * 220), clubId: dest.id }
    game.offseason.offers = []
    notes.push(`Signed with ${dest.name} in the ${stateById(p.state).league}.`)
    log(game, `Joined ${dest.name}.`)
  }

  const draftEligible = playedTier === 'state' && game.career.tier === 'state' && nextAge >= 19 && nextAge <= 22 && !game.flags.drafted
  if (draftEligible) {
    const talent = talentById(p.talent)
    const chance = clamp(0.18 + (playerRating(p) - 48) * 0.025 + (avgRating - 6) * 0.08, 0.05, 0.92) * talent.draft
    if (rng.chance(chance) || (p.talent === 'rare' && p.age >= 18 && rng.chance(0.7))) {
      const pick = clamp(Math.round(48 - playerRating(p) * 0.45 - avgRating * 2 + rng.int(-4, 6)), 1, 60)
      const club = rng.pick(game.world.national)
      game.offseason.draft = { pick, clubId: club.id, clubName: club.name, accepted: false }
      notes.push(`National draft: selected at pick ${pick} by ${club.name}.`)
    } else {
      notes.push('Passed over in the national draft. Another state-league season awaits.')
      game.flags.undraftedYears = (game.flags.undraftedYears || 0) + 1
    }
  }

  if (p.contract && p.contract.years <= 1 && game.career.tier !== 'local_reserves' && game.career.tier !== 'local_seniors') {
    const bump = 1 + avgRating / 20
    game.offseason.offers.push({
      id: 'resign',
      clubId: game.career.clubId,
      clubName: currentClub(game).name,
      years: game.career.tier === 'national' ? 3 : 2,
      salary: Math.round((p.contract.salary || 20000) * bump),
    })
    const others = currentLeagueClubs(game).filter((c) => c.id !== game.career.clubId)
    const suitor = rng.pick(others)
    game.offseason.offers.push({
      id: 'move',
      clubId: suitor.id,
      clubName: suitor.name,
      years: 2,
      salary: Math.round((p.contract.salary || 20000) * bump * rng.float(0.95, 1.2)),
    })
  } else if (p.contract) {
    p.contract.years -= 1
  }

  if (game.career.tier === 'national' && rng.chance(0.22)) {
    const dest = rng.pick(game.world.national.filter((c) => c.id !== game.career.clubId))
    game.offseason.trade = { clubId: dest.id, clubName: dest.name }
    notes.push(`${dest.name} have lodged interest in a trade.`)
  }
}

function finishCoachSeason(game, rng) {
  const ladder = sortLadder(game.ladder)
  let rank = ladder.findIndex((r) => r.clubId === game.coach.clubId) + 1
  if (rank < 1) rank = Math.max(1, ladder.length)
  game.ladderRank = rank
  const awards = []
  if (rank <= 2 || game.season.premiership) {
    awards.push(AWARDS.sideline)
    addTrophy(game, { year: game.year, name: AWARDS.sideline, club: currentClub(game).name, kind: 'coach' })
    game.coach.reputation = clamp(game.coach.reputation + 8, 0, 100)
  }
  const target = game.coach.boardTarget
  const met = game.season.premiership || rank <= target
  game.coach.jobSecurity = clamp(game.coach.jobSecurity + (met ? 10 : -16), 0, 100)
  game.coach.history.push({
    year: game.year,
    club: currentClub(game).name,
    tier: TIERS[game.coach.tier].name,
    role: game.coach.role,
    wins: game.season.wins,
    losses: game.season.losses,
    rank,
    premiership: Boolean(game.season.premiership),
    awards,
  })
  game.offseason = {
    coach: true,
    awards,
    rank,
    met,
    notes: [met ? 'The board is satisfied.' : 'The board expected more.'],
    offers: [],
    sacked: game.coach.jobSecurity < 22,
  }
  if (game.offseason.sacked) {
    game.offseason.notes.push('You have been sacked.')
    log(game, `Sacked by ${currentClub(game).name}.`)
    game.offseason.offers = coachJobOffers(game, rng, true)
  } else if (game.coach.reputation >= 62 && rng.chance(0.35)) {
    game.offseason.offers = coachJobOffers(game, rng, false)
    if (game.offseason.offers.length) game.offseason.notes.push('Another club has made an approach.')
  }
  if (game.coach.role === 'assistant' && game.coach.reputation >= 48) {
    game.offseason.promotion = true
    game.offseason.notes.push('The club will consider you for a senior role.')
  }
  ageSquad(game, rng)
}

function coachJobOffers(game, rng, sacked) {
  const offers = []
  if (sacked || game.coach.tier !== 'national') {
    const stateClub = rng.pick(game.world.stateLeagues[game.player.state])
    offers.push({ id: 'state', clubId: stateClub.id, clubName: stateClub.name, tier: 'state', role: 'senior', state: game.player.state })
  }
  if (game.coach.reputation >= 55) {
    const nat = rng.pick(game.world.national.filter((c) => c.id !== game.coach.clubId))
    offers.push({ id: 'nat', clubId: nat.id, clubName: nat.name, tier: 'national', role: game.coach.reputation >= 70 ? 'senior' : 'assistant', state: nat.state })
  }
  const local = rng.pick(game.world.local)
  offers.push({ id: 'local', clubId: local.id, clubName: local.name, tier: 'local_seniors', role: 'senior', state: game.player.state })
  return offers
}

function ageSquad(game, rng) {
  for (const p of game.coach.squad) {
    p.age += 1
    if (p.age >= 34 && rng.chance(0.45)) p.retiring = true
  }
  game.coach.squad = game.coach.squad.filter((p) => !p.retiring)
  while (game.coach.squad.length < 28) {
    game.coach.squad.push(makeSquadPlayer(rng, game.coach.squad.length, game.coach.tier))
  }
  autoPick(game)
}

function makeSquadPlayer(rng, idx, tier) {
  const pos = rng.pick(POSITIONS)
  const base = tier === 'national' ? 58 : tier === 'state' ? 48 : 38
  const rating = clamp(Math.round(base + rng.gauss(0, 7)), 28, 88)
  return {
    id: `p${Date.now() % 100000}-${idx}-${rng.int(100, 999)}`,
    name: randomName(rng),
    age: rng.int(18, 32),
    position: pos.id,
    posGroup: pos.group,
    rating,
    form: rng.int(45, 70),
    speed: clamp(rating + rng.int(-8, 8), 25, 95),
    mark: clamp(rating + rng.int(-8, 8), 25, 95),
    tackle: clamp(rating + rng.int(-8, 8), 25, 95),
    salary: Math.round((tier === 'national' ? 280000 : tier === 'state' ? 45000 : 8000) * (rating / 60)),
  }
}

export function autoPick(game) {
  if (!game.coach) return
  const ranked = game.coach.squad.slice().sort((a, b) => b.rating + b.form * 0.05 - (a.rating + a.form * 0.05))
  game.coach.selected = ranked.slice(0, 22).map((p) => p.id)
}

export function createCareer(options) {
  const seed = options.seed || (Date.now() % 1_000_000_000)
  const rng = createRng(seed)
  const talent = talentById(options.talent)
  const state = stateById(options.state)
  const defaults = positionDefaults(options.position)
  const height = clamp(Number(options.height) || defaults.height, 165, 210)
  const weight = clamp(Number(options.weight) || defaults.weight, 60, 120)
  const world = buildWorld(rng, state.id)
  const localClub = world.local[0]
  const game = {
    version: 1,
    seed,
    rngState: rng.state,
    mode: 'player',
    year: 1,
    phase: 'season',
    round: 1,
    player: {
      first: String(options.first || 'Alex').slice(0, 16),
      last: String(options.last || 'Harwick').slice(0, 18),
      position: options.position || 'C',
      height,
      weight,
      state: state.id,
      city: state.city,
      talent: talent.id,
      age: 14,
      attrs: startingAttrs(rng, talent.id, options.position || 'C', height, weight),
      fitness: 78,
      fatigue: 12,
      morale: 70,
      form: 55,
      fame: 2,
      money: 350,
      injury: null,
      gear: [],
      sponsorId: null,
      contract: null,
      study: null,
    },
    career: {
      tier: 'local_reserves',
      clubId: localClub.id,
    },
    careerTotals: careerBlank(),
    season: seasonBlank(),
    history: [],
    trophies: [],
    log: [],
    attrHistory: [],
    flags: {},
    pendingEvent: null,
    lastMatch: null,
    offseason: null,
    coach: null,
    legacy: null,
    world,
    ladder: [],
    fixtures: [],
    weekPlan: { focus: null, intensity: 'normal', done: false },
    weekMoney: null,
    ladderRank: null,
  }
  game.rngState = rng.state
  const rng2 = createRng(game.rngState)
  startSeason(game, rng2)
  game.rngState = rng2.state
  log(game, `${game.player.first} ${game.player.last} starts at 14 with ${localClub.name}.`)
  return game
}

export function chooseTraining(game, focus, intensity = 'normal') {
  if (game.mode !== 'player' || game.phase === 'offseason' || game.phase === 'legacy') return game
  game.weekPlan = { focus, intensity, done: false }
  return game
}

export function completeTraining(game) {
  if (game.weekPlan.done) return game
  const rng = createRng(game.rngState)
  if (!game.weekPlan.focus) game.weekPlan.focus = 'run'
  applyTraining(game, rng)
  game.weekPlan.done = true
  game.rngState = rng.state
  return game
}

export function playWeekMatch(game) {
  if (game.pendingEvent) return game
  const rng = createRng(game.rngState)
  if (game.mode === 'player') {
    if (!game.weekPlan.done) completeTraining(game)
    playPlayerMatch(game, rng)
  } else if (game.mode === 'coach') {
    playCoachMatch(game, rng)
  }
  game.rngState = rng.state
  return game
}

export function advanceAfterMatch(game) {
  if (!game.lastMatch) return game
  const rng = createRng(game.rngState)
  if (game.mode === 'player') {
    payWeek(game)
    recoverWeek(game)
  }
  if (game.phase === 'finals') {
    const won = game.lastMatch.bye ? false : game.lastMatch.win
    advanceFinals(game, won)
  } else if (game.phase === 'season') {
    if (game.round >= tierMeta(game).rounds) maybeStartFinals(game)
    else {
      game.round += 1
      game.weekPlan = { focus: null, intensity: 'normal', done: false }
      if (game.mode === 'player') maybeEvent(game, rng, false)
    }
  }
  game.lastMatch = game.phase === 'offseason' ? game.lastMatch : game.lastMatch
  game.rngState = rng.state
  if (game.mode === 'player' && game.player.age >= 38 && game.phase !== 'legacy') {
    // retirement handled in offseason
  }
  return game
}

export function resolveEvent(game, choiceId) {
  if (!game.pendingEvent) return game
  const choice = game.pendingEvent.choices.find((c) => c.id === choiceId) || game.pendingEvent.choices[0]
  applyEffect(game, choice.effect)
  log(game, `${game.pendingEvent.title}: ${choice.label}.`)
  game.lastEventResult = { title: game.pendingEvent.title, note: choice.note }
  game.pendingEvent = null
  return game
}

export function acceptDraft(game) {
  const draft = game.offseason?.draft
  if (!draft) return game
  game.career.tier = 'national'
  game.career.clubId = draft.clubId
  game.player.contract = { years: 2, salary: 120000 + (60 - draft.pick) * 4000, clubId: draft.clubId }
  game.flags.drafted = true
  draft.accepted = true
  if (game.offseason) {
    game.offseason.offers = []
    game.offseason.trade = null
  }
  log(game, `Drafted by ${draft.clubName} at pick ${draft.pick}.`)
  addTrophy(game, { year: game.year, name: `National draft pick ${draft.pick}`, club: draft.clubName, kind: 'milestone' })
  return game
}

export function declineDraft(game) {
  if (game.offseason?.draft) game.offseason.draft.declined = true
  return game
}

export function acceptOffer(game, offerId) {
  const offer = game.offseason?.offers?.find((o) => o.id === offerId)
  if (!offer) return game
  if (game.mode === 'coach') {
    moveCoach(game, offer)
    return game
  }
  const dest = findClub(game, offer.clubId)
  if (!dest) return game
  const tierClubs = currentLeagueClubs(game)
  if (!tierClubs.some((c) => c.id === offer.clubId)) return game
  game.career.clubId = offer.clubId
  game.player.contract = { years: offer.years, salary: offer.salary, clubId: offer.clubId }
  log(game, `Signed with ${offer.clubName}: ${offer.years} years.`)
  game.offseason.offers = []
  return game
}

export function acceptTrade(game) {
  const trade = game.offseason?.trade
  if (!trade) return game
  game.career.clubId = trade.clubId
  if (game.player.contract) game.player.contract.clubId = trade.clubId
  log(game, `Traded to ${trade.clubName}.`)
  game.offseason.trade = null
  return game
}

export function continueOffseason(game) {
  if (game.phase !== 'offseason') return game
  if (game.mode === 'coach') {
    if (game.offseason?.sacked) {
      return game
    }
    game.year += 1
    game.coach.years += 1
    const rng = createRng(game.rngState)
    game.offseason = null
    startSeason(game, rng)
    game.rngState = rng.state
    return game
  }
  if (game.offseason?.mustRetire) return retirePlayer(game)
  if (game.offseason?.draft && !game.offseason.draft.accepted && !game.offseason.draft.declined) {
    // default stay if UI forgot
    game.offseason.draft.declined = true
  }
  game.player.age += 1
  game.year += 1
  game.player.fitness = clamp(game.player.fitness + 8, 40, 100)
  game.player.fatigue = 10
  game.player.morale = clamp(game.player.morale + 4, 0, 100)
  if (game.player.age >= 39) return retirePlayer(game)
  const rng = createRng(game.rngState)
  game.offseason = null
  startSeason(game, rng)
  game.rngState = rng.state
  return game
}

export function retirePlayer(game) {
  if (game.mode !== 'player') return game
  game.phase = 'coach_offer'
  game.coachOffers = buildCoachOffers(game)
  log(game, `${game.player.first} ${game.player.last} retires from playing at ${game.player.age}.`)
  return game
}

function buildCoachOffers(game) {
  const last = currentClub(game)
  const stateClub = game.world.stateLeagues[game.player.state][1]
  const local = game.world.local[2]
  const offers = []
  if (game.career.tier === 'national') {
    offers.push({ id: 'assist-nat', clubId: last.id, clubName: last.name, tier: 'national', role: 'assistant', state: last.state, blurb: 'Learn the senior box as an assistant.' })
  }
  offers.push({ id: 'senior-state', clubId: stateClub.id, clubName: stateClub.name, tier: 'state', role: 'senior', state: game.player.state, blurb: 'Senior coach in the state league.' })
  offers.push({ id: 'senior-local', clubId: local.id, clubName: local.name, tier: 'local_seniors', role: 'senior', state: game.player.state, blurb: 'Take a local senior side and build from the ground up.' })
  return offers
}

export function startCoaching(game, offerId) {
  const offer = (game.coachOffers || []).find((o) => o.id === offerId) || game.coachOffers?.[0]
  if (!offer) return walkAway(game)
  const rng = createRng(game.rngState)
  game.mode = 'coach'
  game.phase = 'season'
  game.coachOffers = null
  game.coach = {
    clubId: offer.clubId,
    tier: offer.tier,
    state: offer.state,
    role: offer.role,
    reputation: clamp(28 + game.careerTotals.games / 12 + game.careerTotals.premierships * 6 + game.player.fame * 0.2, 20, 70),
    jobSecurity: 62,
    years: 0,
    boardTarget: offer.tier === 'national' ? 8 : 4,
    development: 'balanced',
    tactics: { style: 'carry', tempo: 'balanced', forward: 'mixed' },
    squad: Array.from({ length: 30 }, (_, i) => makeSquadPlayer(rng, i, offer.tier)),
    selected: [],
    record: { played: 0, wins: 0, losses: 0, draws: 0, premierships: 0 },
    history: [],
    salaryCap: offer.tier === 'national' ? 12000000 : offer.tier === 'state' ? 900000 : 120000,
  }
  autoPick(game)
  game.rngState = rng.state
  const rng2 = createRng(game.rngState)
  startSeason(game, rng2)
  game.rngState = rng2.state
  log(game, `Coaching begins: ${offer.role} at ${offer.clubName}.`)
  return game
}

function moveCoach(game, offer) {
  const rng = createRng(game.rngState)
  game.coach.clubId = offer.clubId
  game.coach.tier = offer.tier
  game.coach.state = offer.state || game.coach.state
  game.coach.role = offer.role
  game.coach.jobSecurity = 64
  game.coach.boardTarget = offer.tier === 'national' ? 8 : 4
  game.coach.squad = Array.from({ length: 30 }, (_, i) => makeSquadPlayer(rng, i, offer.tier))
  game.coach.salaryCap = offer.tier === 'national' ? 12000000 : offer.tier === 'state' ? 900000 : 120000
  autoPick(game)
  game.rngState = rng.state
  if (game.offseason) game.offseason.offers = []
  if (game.offseason) game.offseason.sacked = false
  log(game, `Appointed ${offer.role} at ${offer.clubName}.`)
}

export function promoteCoach(game) {
  if (!game.coach) return game
  game.coach.role = 'senior'
  game.coach.jobSecurity = 60
  if (game.offseason) game.offseason.promotion = false
  log(game, `Promoted to senior coach at ${currentClub(game).name}.`)
  return game
}

export function setCoachTactics(game, patch) {
  if (!game.coach) return game
  game.coach.tactics = { ...game.coach.tactics, ...patch }
  return game
}

export function setDevelopment(game, focus) {
  if (!game.coach) return game
  game.coach.development = focus
  return game
}

export function toggleCoachPlayer(game, playerId) {
  if (!game.coach) return game
  const set = new Set(game.coach.selected)
  if (set.has(playerId)) set.delete(playerId)
  else if (set.size < 22) set.add(playerId)
  game.coach.selected = [...set]
  return game
}

export function salaryTotal(game) {
  if (!game.coach) return 0
  return game.coach.squad.reduce((s, p) => s + p.salary, 0)
}

export function tradePlayer(game, playerId) {
  if (!game.coach) return game
  const rng = createRng(game.rngState)
  const idx = game.coach.squad.findIndex((p) => p.id === playerId)
  if (idx < 0) return game
  const outgoing = game.coach.squad[idx]
  const incoming = makeSquadPlayer(rng, idx, game.coach.tier)
  incoming.rating = clamp(outgoing.rating + rng.int(-4, 5), 28, 90)
  game.coach.squad[idx] = incoming
  game.coach.selected = game.coach.selected.filter((id) => id !== playerId)
  autoPick(game)
  game.rngState = rng.state
  log(game, `Traded ${outgoing.name} for ${incoming.name}.`)
  return game
}

export function draftProspect(game) {
  if (!game.coach) return game
  const rng = createRng(game.rngState)
  const prospect = makeSquadPlayer(rng, game.coach.squad.length, game.coach.tier)
  prospect.age = rng.int(18, 20)
  prospect.rating = clamp(prospect.rating + 3, 30, 86)
  const cut = game.coach.squad.slice().sort((a, b) => a.rating - b.rating)[0]
  game.coach.squad = game.coach.squad.filter((p) => p.id !== cut.id)
  game.coach.squad.push(prospect)
  autoPick(game)
  game.rngState = rng.state
  log(game, `Drafted ${prospect.name} and delisted ${cut.name}.`)
  game.lastDraft = { in: prospect, out: cut }
  return game
}

export function buyGear(game, gearId) {
  const item = GEAR.find((g) => g.id === gearId)
  if (!item || game.player.money < item.cost) return game
  game.player.money -= item.cost
  game.player.gear = game.player.gear.filter((id) => GEAR.find((g) => g.id === id)?.slot !== item.slot)
  game.player.gear.push(item.id)
  log(game, `Bought ${item.name}.`)
  return game
}

export function signSponsor(game, sponsorId) {
  const sponsor = SPONSORS.find((s) => s.id === sponsorId)
  if (!sponsor) return game
  const tierOrder = ['local_reserves', 'local_seniors', 'state', 'national']
  if (tierOrder.indexOf(game.career.tier) < tierOrder.indexOf(sponsor.tier)) return game
  if (game.player.fame < sponsor.fame) return game
  game.player.sponsorId = sponsor.id
  log(game, `Signed with ${sponsor.name}.`)
  return game
}

export function walkAway(game) {
  game.mode = 'legacy'
  game.phase = 'legacy'
  game.legacy = buildLegacy(game)
  return game
}

export function retireCoach(game) {
  if (game.mode !== 'coach') return game
  game.mode = 'legacy'
  game.phase = 'legacy'
  game.legacy = buildLegacy(game)
  log(game, 'Coaching career closed.')
  return game
}

function buildLegacy(game) {
  const played = game.careerTotals
  const coach = game.coach
  const lines = []
  lines.push(`${game.player.first} ${game.player.last} finished with ${played.games} games and ${played.goals} goals.`)
  if (played.premierships) lines.push(`${played.premierships} playing premiership${played.premierships === 1 ? '' : 's'}.`)
  if (played.bestAndFairest) lines.push(`${played.bestAndFairest} Meridian Medal${played.bestAndFairest === 1 ? '' : 's'}.`)
  if (coach) {
    lines.push(`Coaching record: ${coach.record.wins}-${coach.record.losses}-${coach.record.draws} from ${coach.record.played} games.`)
    lines.push(`${coach.record.premierships} premiership${coach.record.premierships === 1 ? '' : 's'} as coach.`)
  } else {
    lines.push('Left the game without taking a coaching role.')
  }
  const verdict =
    (played.premierships + (coach?.record.premierships || 0) >= 3)
      ? 'A career that changed clubs and set a standard.'
      : played.games >= 200
        ? 'A long, respected life in the game.'
        : 'A football life with its own shape, from the first local oval to the last siren.'
  return { lines, verdict, trophies: game.trophies.length }
}

export function simWeek(game) {
  if (game.phase === 'legacy' || game.phase === 'coach_offer') return game
  if (game.phase === 'offseason') return continueOffseason(game)
  if (game.pendingEvent) resolveEvent(game, game.pendingEvent.choices[0].id)
  if (game.mode === 'player' && !game.weekPlan.done) {
    chooseTraining(game, game.player.fatigue > 55 ? 'recover' : positionTrainFocus(game.player.position), game.player.fatigue > 40 ? 'light' : 'normal')
    completeTraining(game)
  }
  if (game.mode === 'coach') autoPick(game)
  playWeekMatch(game)
  advanceAfterMatch(game)
  game.lastMatch = null
  return game
}

function positionTrainFocus(position) {
  if (['FF', 'FP', 'CHF', 'HFF'].includes(position)) return 'craft'
  if (['RUCK', 'CHB', 'FB'].includes(position)) return 'mark'
  if (['RR', 'ROV'].includes(position)) return 'tackle'
  return 'run'
}

export function simSeason(game) {
  let guard = 0
  const startYear = game.year
  const startMode = game.mode
  while (guard < 80) {
    guard += 1
    if (game.phase === 'legacy' || game.phase === 'coach_offer') break
    if (game.phase === 'offseason' && game.year === startYear) break
    if (game.mode !== startMode) break
    if (game.phase === 'offseason') break
    simWeek(game)
  }
  return game
}

export function autoCareer(seed = 42) {
  const game = createCareer({
    first: 'Alex',
    last: 'Harwick',
    position: 'C',
    height: 186,
    weight: 84,
    state: 'VIC',
    talent: 'standout',
    seed,
  })
  let guard = 0
  while (game.mode === 'player' && guard < 900) {
    guard += 1
    if (game.phase === 'coach_offer') break
    if (game.phase === 'offseason') {
      if (game.offseason?.draft && !game.offseason.draft.accepted) acceptDraft(game)
      else if (game.offseason?.offers?.[0]) acceptOffer(game, game.offseason.offers[0].id)
      if (game.offseason?.mustRetire || game.player.age >= 34) {
        retirePlayer(game)
        break
      }
      continueOffseason(game)
      continue
    }
    simWeek(game)
  }
  if (game.phase !== 'coach_offer') retirePlayer(game)
  startCoaching(game, game.coachOffers[0].id)
  guard = 0
  while (game.mode === 'coach' && guard < 400) {
    guard += 1
    if (game.phase === 'offseason') {
      if (game.offseason?.sacked && game.offseason.offers?.[0]) acceptOffer(game, game.offseason.offers[0].id)
      else if (game.offseason?.sacked) {
        retireCoach(game)
        break
      }
      if (game.offseason?.promotion) promoteCoach(game)
      if (game.coach.years >= 6) {
        retireCoach(game)
        break
      }
      continueOffseason(game)
      continue
    }
    simWeek(game)
  }
  if (game.mode === 'coach') retireCoach(game)
  return game
}

export function snapshotLadder(game) {
  return sortLadder(game.ladder || [])
}

export { findClub, playerRating as getPlayerRating }
