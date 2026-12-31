import { autoCareer, createCareer, simSeason, continueOffseason, acceptDraft, retirePlayer, startCoaching, retireCoach } from '../src/game/engine.js'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const fresh = createCareer({
  first: 'Sam',
  last: 'Penrose',
  position: 'FF',
  height: 192,
  weight: 90,
  state: 'WA',
  talent: 'promising',
  seed: 7,
})
assert(fresh.player.age === 14, 'starts at 14')
assert(fresh.career.tier === 'local_reserves', 'starts in reserves')
simSeason(fresh)
assert(fresh.phase === 'offseason' || fresh.history.length >= 1, 'season reaches offseason')

const game = autoCareer(99)
assert(game.phase === 'legacy', `expected legacy, got ${game.phase} mode ${game.mode}`)
assert(game.legacy && game.legacy.lines.length >= 2, 'legacy summary missing')
assert(game.careerTotals.games > 20, `too few games: ${game.careerTotals.games}`)
assert(game.coach && game.coach.record.played > 10, 'coach games missing')
console.log(JSON.stringify({
  age: game.player.age,
  games: game.careerTotals.games,
  goals: game.careerTotals.goals,
  premierships: game.careerTotals.premierships,
  trophies: game.trophies.length,
  coachWins: game.coach.record.wins,
  coachPrem: game.coach.record.premierships,
  history: game.history.length,
  coachYears: game.coach.history.length,
  verdict: game.legacy.verdict,
  tiers: [...new Set(game.history.map((h) => h.tier))],
}, null, 2))
