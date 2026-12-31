export const GAME_NAME = 'Kick On'
export const SAVE_VERSION = 1
export const TOP_LEAGUE = 'National Oval Premiership'
export const TOP_LEAGUE_SHORT = 'NOP'

export const POSITIONS = [
  { id: 'FB', name: 'Full Back', group: 'Defence', blurb: 'Last line. Spoil, intercept, and rebound.' },
  { id: 'BP', name: 'Back Pocket', group: 'Defence', blurb: 'Lock down a small forward and run the ball out.' },
  { id: 'HBF', name: 'Half-Back Flank', group: 'Defence', blurb: 'Drive from defence with long, precise kicking.' },
  { id: 'CHB', name: 'Centre Half-Back', group: 'Defence', blurb: 'Key defender. Own the contest in the back half.' },
  { id: 'W', name: 'Wing', group: 'Midfield', blurb: 'Run the boundary, link defence to attack.' },
  { id: 'C', name: 'Centre', group: 'Midfield', blurb: 'Two-way runner through the middle of the ground.' },
  { id: 'RUCK', name: 'Ruck', group: 'Midfield', blurb: 'Compete at the bounce and around the ground.' },
  { id: 'RR', name: 'Ruck-Rover', group: 'Midfield', blurb: 'Win the hard ball at stoppages.' },
  { id: 'ROV', name: 'Rover', group: 'Midfield', blurb: 'Small, quick, and dangerous near goal.' },
  { id: 'HFF', name: 'Half-Forward Flank', group: 'Attack', blurb: 'Lead, crumb, and punish on the outside.' },
  { id: 'CHF', name: 'Centre Half-Forward', group: 'Attack', blurb: 'Key forward up the ground. Mark and distribute.' },
  { id: 'FP', name: 'Forward Pocket', group: 'Attack', blurb: 'Pressure, snap shots, and second efforts.' },
  { id: 'FF', name: 'Full Forward', group: 'Attack', blurb: 'Live in the goal square and kick majors.' },
]

export const ATTRS = [
  { id: 'kick', name: 'Kicking' },
  { id: 'handball', name: 'Handball' },
  { id: 'mark', name: 'Marking' },
  { id: 'tackle', name: 'Tackling' },
  { id: 'speed', name: 'Speed' },
  { id: 'endurance', name: 'Endurance' },
  { id: 'strength', name: 'Strength' },
  { id: 'iq', name: 'Football IQ' },
  { id: 'contest', name: 'Contested ball' },
  { id: 'goal', name: 'Goal sense' },
]

export const TRAIN_FOCUSES = [
  { id: 'kick', name: 'Kicking', attrs: ['kick', 'iq'], blurb: 'Drop punts, targets, and kicking under pressure.' },
  { id: 'handball', name: 'Handballing', attrs: ['handball', 'iq'], blurb: 'Quick hands in traffic and release by hand.' },
  { id: 'mark', name: 'Marking', attrs: ['mark', 'strength'], blurb: 'Contested grabs, leads, and body positioning.' },
  { id: 'tackle', name: 'Tackling', attrs: ['tackle', 'contest'], blurb: 'Technique, pressure acts, and repeat efforts.' },
  { id: 'run', name: 'Running', attrs: ['speed', 'endurance'], blurb: 'Speed, repeat sprints, and aerobic base.' },
  { id: 'strength', name: 'Strength', attrs: ['strength', 'contest'], blurb: 'Gym work for contested contests and fending.' },
  { id: 'craft', name: 'Match craft', attrs: ['iq', 'goal'], blurb: 'Decision making, patterns, and finishing.' },
  { id: 'recover', name: 'Recovery', attrs: [], blurb: 'Light session. Restore fitness and ease fatigue.' },
]

export const TALENTS = [
  { id: 'raw', name: 'Raw hopeful', blurb: 'Hard road. Lower starting ability, slower rise.', start: 30, growth: 0.86, draft: 0.72 },
  { id: 'promising', name: 'Promising junior', blurb: 'Balanced challenge. A fair climb through the grades.', start: 40, growth: 1, draft: 1 },
  { id: 'standout', name: 'Standout prospect', blurb: 'Clubs already know your name. Expectations rise with you.', start: 48, growth: 1.12, draft: 1.22 },
  { id: 'rare', name: 'Rare talent', blurb: 'Easier early years, but every club wants a return.', start: 56, growth: 1.22, draft: 1.4 },
]

export const STATES = [
  { id: 'VIC', name: 'Victoria', city: 'Port Meridian', league: 'Yarra State League' },
  { id: 'NSW', name: 'New South Wales', city: 'East Quay', league: 'Harbour State League' },
  { id: 'QLD', name: 'Queensland', city: 'Sunhaven', league: 'Suncoast State League' },
  { id: 'SA', name: 'South Australia', city: 'Gulfport', league: 'Gulf State League' },
  { id: 'WA', name: 'Western Australia', city: 'Swanport', league: 'Swan River League' },
  { id: 'TAS', name: 'Tasmania', city: 'Southharbour', league: 'Island State League' },
  { id: 'NT', name: 'Northern Territory', city: 'Northgate', league: 'Top End League' },
  { id: 'ACT', name: 'ACT', city: 'Capital Ridge', league: 'Capital State League' },
]

export const TIERS = {
  local_reserves: { id: 'local_reserves', name: 'Local reserves', short: 'Reserves', rounds: 14, pay: 40 },
  local_seniors: { id: 'local_seniors', name: 'Local seniors', short: 'Seniors', rounds: 16, pay: 120 },
  state: { id: 'state', name: 'State league', short: 'State', rounds: 18, pay: 900 },
  national: { id: 'national', name: TOP_LEAGUE, short: 'NOP', rounds: 22, pay: 0 },
}

export const AWARDS = {
  meridian: 'Meridian Medal',
  strike: 'Strike Award',
  firstLight: 'First Light Award',
  flag: 'Flag Medal',
  nationalXviii: 'National XVIII',
  sideline: 'Sideline Medal',
  clubChampion: 'Club Champion',
  coachPremiers: 'Premiership coach',
}

const COLOURS = [
  ['#1f6f54', '#e8c36a'],
  ['#1d4e89', '#f2f0e6'],
  ['#8c2f39', '#f0d7a8'],
  ['#2c2a4a', '#d98b4a'],
  ['#0f6e6b', '#f4efe4'],
  ['#3d4f2f', '#e6c15a'],
  ['#5b2c6f', '#f3e6c8'],
  ['#1a1a1a', '#c9a227'],
  ['#0e3b43', '#ef7d57'],
  ['#3b2f2f', '#d9c7a3'],
  ['#123c69', '#7dcea0'],
  ['#6b2d5b', '#f6e7cb'],
  ['#234e52', '#f0b429'],
  ['#4a1942', '#e8d5b5'],
  ['#1b4332', '#f4a261'],
  ['#2b2d42', '#edf2f4'],
]

const NATIONAL_CLUBS = [
  ['Port Meridian', 'Mariners', 'VIC'],
  ['Redstone', 'Ironclads', 'VIC'],
  ['Fairhaven', 'Foundry', 'VIC'],
  ['East Quay', 'Anchors', 'NSW'],
  ['Dunbar', 'Pioneers', 'NSW'],
  ['Sunhaven', 'Harvesters', 'QLD'],
  ['Goldcrest', 'Miners', 'QLD'],
  ['Gulfport', 'Forge', 'SA'],
  ['Brightwater', 'District', 'SA'],
  ['Swanport', 'Railers', 'WA'],
  ['Kestrel Bay', 'Kestrels', 'WA'],
  ['Southharbour', 'Wanderers', 'TAS'],
  ['Northgate', 'Athletic', 'NT'],
  ['Capital Ridge', 'United', 'ACT'],
  ['Harrowgate', 'Rovers', 'VIC'],
  ['Silverbrook', 'Rangers', 'NSW'],
]

const LOCAL_NICKS = ['District', 'Athletic', 'Wanderers', 'Pioneers', 'Foundry', 'Rovers', 'United', 'Harvesters']
const STATE_NICKS = ['Mariners', 'Ironclads', 'Forge', 'Miners', 'Anchors', 'Railers', 'Rangers', 'Kestrels', 'Foundry', 'District']

const FIRST = ['Jack', 'Lachie', 'Tom', 'Will', 'Sam', 'Harry', 'Charlie', 'Max', 'Noah', 'Leo', 'Archie', 'Flynn', 'Harvey', 'Jasper', 'Oscar', 'Riley', 'Bailey', 'Cooper', 'Hunter', 'Mason', 'Ethan', 'Liam', 'Callum', 'Patrick', 'Declan', 'Hamish', 'Angus', 'Fraser', 'Mitchell', 'Jordan']
const LAST = ['Harwick', 'Penrose', 'Ellison', 'Bramley', 'Corrigan', 'Dunstan', 'Fairley', 'Harrow', 'Ivers', 'Jory', 'Lonsdale', 'Merrick', 'Oakley', 'Phelan', 'Quill', 'Reddin', 'Sutter', 'Tolliver', 'Underhill', 'Voss', 'Yardley', 'Ashcombe', 'Bellamy', 'Crowe', 'Draper', 'Ellery', 'Fenwick', 'Garrick', 'Hollins', 'Keene', 'Langford', 'Morley', 'Nash', 'Pritchard', 'Rowe', 'Sinclair', 'Tremayne', 'Weller']

export const GEAR = [
  { id: 'boots1', name: 'Club boots', cost: 180, slot: 'boots', bonus: { speed: 1 }, blurb: 'Reliable grip for suburban grounds.' },
  { id: 'boots2', name: 'Match boots', cost: 650, slot: 'boots', bonus: { speed: 2, kick: 1 }, blurb: 'Lighter plate, cleaner strike.' },
  { id: 'boots3', name: 'Elite boots', cost: 1800, slot: 'boots', bonus: { speed: 3, kick: 2 }, blurb: 'Custom fit for the top league.' },
  { id: 'gloves1', name: 'Grip gloves', cost: 90, slot: 'hands', bonus: { mark: 1, handball: 1 }, blurb: 'Help in the wet.' },
  { id: 'gloves2', name: 'Pro gloves', cost: 320, slot: 'hands', bonus: { mark: 2, handball: 2 }, blurb: 'Tacky palms for contested marks.' },
  { id: 'gps1', name: 'Training GPS', cost: 420, slot: 'tech', bonus: { endurance: 2 }, blurb: 'Track load and sharpen running blocks.' },
  { id: 'recover1', name: 'Recovery kit', cost: 540, slot: 'recovery', bonus: {}, recovery: 8, blurb: 'Boots and routine that cut fatigue.' },
  { id: 'recover2', name: 'Pro recovery suite', cost: 1600, slot: 'recovery', bonus: {}, recovery: 14, blurb: 'Compression, ice, and sleep tracking.' },
  { id: 'coach1', name: 'Private kicking coach', cost: 800, slot: 'coach', bonus: { kick: 2, goal: 1 }, blurb: 'Weekly extras after main training.' },
]

export const SPONSORS = [
  { id: 'cafe', name: 'Corner Lane Cafe', tier: 'local_reserves', weekly: 25, fame: 0, blurb: 'Free feed after home games.' },
  { id: 'physio', name: 'Harbour Physio', tier: 'local_seniors', weekly: 60, fame: 8, blurb: 'Local clinic wants a reliable face.' },
  { id: 'boots', name: 'Redgum Footwear', tier: 'state', weekly: 280, fame: 22, blurb: 'State-league boot deal with media days.' },
  { id: 'bank', name: 'Meridian Mutual', tier: 'national', weekly: 1400, fame: 40, blurb: 'National partner. Interviews included.' },
  { id: 'auto', name: 'Southline Motors', tier: 'national', weekly: 2200, fame: 55, blurb: 'Big money, bigger public profile.' },
]

export const FIRST_NAMES = FIRST
export const LAST_NAMES = LAST

export function positionById(id) {
  return POSITIONS.find((p) => p.id === id) || POSITIONS[5]
}

export function talentById(id) {
  return TALENTS.find((t) => t.id === id) || TALENTS[1]
}

export function stateById(id) {
  return STATES.find((s) => s.id === id) || STATES[0]
}

export function randomName(rng) {
  return `${rng.pick(FIRST)} ${rng.pick(LAST)}`
}

function club(id, place, nick, state, tier, strength, colourIndex) {
  const colours = COLOURS[colourIndex % COLOURS.length]
  return {
    id,
    name: `${place} ${nick}`,
    short: place.split(' ').map((w) => w[0]).join('') + nick[0],
    place,
    nick,
    state,
    tier,
    strength,
    colours,
  }
}

export function buildWorld(rng, homeState) {
  const national = NATIONAL_CLUBS.map((row, i) =>
    club(`n${i}`, row[0], row[1], row[2], 'national', 62 + rng.int(0, 22), i),
  )
  const stateLeagues = {}
  for (const st of STATES) {
    stateLeagues[st.id] = Array.from({ length: 8 }, (_, i) =>
      club(
        `s-${st.id}-${i}`,
        `${st.city.split(' ')[0]} ${['North', 'South', 'East', 'West', 'Central', 'Harbour', 'Hills', 'Valley'][i]}`,
        STATE_NICKS[i],
        st.id,
        'state',
        46 + rng.int(0, 16),
        i + 3,
      ),
    )
  }
  const home = stateById(homeState)
  const local = Array.from({ length: 8 }, (_, i) =>
    club(
      `l-${homeState}-${i}`,
      `${home.city.split(' ')[0]} ${['Juniors', 'Park', 'Oval', 'Glen', 'Rise', 'Flats', 'Heath', 'Cross'][i]}`,
      LOCAL_NICKS[i],
      homeState,
      'local',
      28 + rng.int(0, 14),
      i + 1,
    ),
  )
  return { national, stateLeagues, local, homeState }
}

export function clubsForTier(world, tier, stateId) {
  if (tier === 'national') return world.national
  if (tier === 'state') return world.stateLeagues[stateId]
  return world.local
}

export function leagueName(tier, stateId) {
  if (tier === 'national') return TOP_LEAGUE
  if (tier === 'state') return stateById(stateId).league
  if (tier === 'local_seniors') return 'Local senior football'
  return 'Local reserves'
}

export function positionDefaults(positionId) {
  const tall = { RUCK: [198, 96], CHB: [194, 92], CHF: [193, 90], FF: [192, 91], FB: [191, 89] }
  const small = { ROV: [178, 76], FP: [179, 77], BP: [180, 78], RR: [182, 80] }
  if (tall[positionId]) return { height: tall[positionId][0], weight: tall[positionId][1] }
  if (small[positionId]) return { height: small[positionId][0], weight: small[positionId][1] }
  return { height: 186, weight: 84 }
}

export const STYLE_OPTIONS = [
  { id: 'contest', name: 'Contested grind', blurb: 'Win the hard ball and slow the game down.' },
  { id: 'carry', name: 'Run and carry', blurb: 'Spread from the contest and use the corridor.' },
  { id: 'mark', name: 'Kick and mark', blurb: 'Long kicking to leading targets.' },
  { id: 'press', name: 'High press', blurb: 'Tackle hard and lock the ball in your half.' },
  { id: 'hold', name: 'Hold the corridor', blurb: 'Protect the middle and rebound safely.' },
]
