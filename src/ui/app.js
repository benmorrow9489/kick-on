import {
  ATTRS,
  GEAR,
  POSITIONS,
  SPONSORS,
  STATES,
  STYLE_OPTIONS,
  TALENTS,
  TIERS,
  TRAIN_FOCUSES,
  leagueName,
  positionById,
  positionDefaults,
  stateById,
} from '../game/data.js'
import {
  acceptDraft,
  acceptOffer,
  acceptTrade,
  advanceAfterMatch,
  autoPick,
  buyGear,
  chooseTraining,
  completeTraining,
  continueOffseason,
  createCareer,
  currentClub,
  declineDraft,
  draftProspect,
  effectiveAttrs,
  playWeekMatch,
  playerRating,
  promoteCoach,
  resolveEvent,
  retireCoach,
  retirePlayer,
  salaryTotal,
  setCoachTactics,
  setDevelopment,
  signSponsor,
  simSeason,
  simWeek,
  snapshotLadder,
  startCoaching,
  toggleCoachPlayer,
  tradePlayer,
  walkAway,
  weekPreview,
} from '../game/engine.js'
import { deleteSave, lastSlot, listSaves, readSave, writeSave } from '../game/save.js'
import { money, round1 } from '../game/rng.js'

const ui = {
  screen: 'home',
  tab: 'week',
  slot: 'slot-1',
  game: null,
  saves: [],
  create: defaultCreate(),
  toast: '',
  matchOpen: false,
}

function defaultCreate() {
  const d = positionDefaults('C')
  return {
    first: '',
    last: '',
    position: 'C',
    height: d.height,
    weight: d.weight,
    state: 'VIC',
    talent: 'promising',
  }
}

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function theme() {
  return localStorage.getItem('kick-on:theme') || 'dark'
}

function applyTheme() {
  document.documentElement.dataset.theme = theme()
}

async function persist() {
  if (!ui.game || !ui.slot) return
  await writeSave(ui.slot, ui.game)
}

function toast(text) {
  ui.toast = text
  render()
  setTimeout(() => {
    if (ui.toast === text) {
      ui.toast = ''
      render()
    }
  }, 1800)
}

export async function mountApp(root) {
  applyTheme()
  ui.root = root
  ui.saves = await listSaves()
  root.addEventListener('click', onClick)
  root.addEventListener('input', onInput)
  root.addEventListener('change', onInput)
  render()
}

function onInput(event) {
  const el = event.target
  if (!(el instanceof HTMLElement)) return
  const field = el.getAttribute('data-field')
  if (!field) return
  const value = el instanceof HTMLInputElement && el.type === 'range' ? Number(el.value) : el.value
  ui.create[field] = value
  if (field === 'position') {
    const d = positionDefaults(String(value))
    ui.create.height = d.height
    ui.create.weight = d.weight
  }
  if (event.type === 'change' || el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type !== 'range')) {
    render()
  } else {
    const label = ui.root.querySelector(`[data-label="${field}"]`)
    if (label) label.textContent = String(value)
  }
}

async function onClick(event) {
  const btn = event.target.closest('[data-action]')
  if (!btn) return
  const action = btn.getAttribute('data-action')
  const id = btn.getAttribute('data-id')
  try {
    await handle(action, id, btn)
  } catch (err) {
    console.error(err)
    toast('Something went wrong. Your save is still on this device.')
  }
}

async function handle(action, id) {
  const g = ui.game
  if (action === 'theme') {
    localStorage.setItem('kick-on:theme', theme() === 'dark' ? 'light' : 'dark')
    applyTheme()
    render()
    return
  }
  if (action === 'new') {
    ui.slot = id || firstEmptySlot()
    ui.create = defaultCreate()
    ui.screen = 'create'
    render()
    return
  }
  if (action === 'home') {
    ui.screen = 'home'
    ui.game = null
    ui.matchOpen = false
    ui.saves = await listSaves()
    render()
    return
  }
  if (action === 'load') {
    const row = await readSave(id)
    if (!row?.game) return
    ui.slot = id
    ui.game = row.game
    ui.screen = 'play'
    ui.tab = 'week'
    ui.matchOpen = Boolean(row.game.lastMatch)
    render()
    return
  }
  if (action === 'delete') {
    await deleteSave(id)
    ui.saves = await listSaves()
    render()
    return
  }
  if (action === 'continue-last') {
    const slot = lastSlot()
    if (slot) await handle('load', slot)
    return
  }
  if (action === 'pick-pos') {
    ui.create.position = id
    const d = positionDefaults(id)
    ui.create.height = d.height
    ui.create.weight = d.weight
    render()
    return
  }
  if (action === 'pick-state') {
    ui.create.state = id
    render()
    return
  }
  if (action === 'pick-talent') {
    ui.create.talent = id
    render()
    return
  }
  if (action === 'start') {
    if (!ui.create.first.trim() || !ui.create.last.trim()) {
      toast('Enter a first and last name.')
      return
    }
    ui.game = createCareer(ui.create)
    ui.screen = 'play'
    ui.tab = 'week'
    ui.matchOpen = false
    await persist()
    render()
    return
  }
  if (!g) return

  if (action === 'tab') {
    ui.tab = id
    render()
    return
  }
  if (action === 'train') {
    chooseTraining(g, id, g.weekPlan?.intensity || 'normal')
    completeTraining(g)
    await persist()
    render()
    return
  }
  if (action === 'intensity') {
    g.weekPlan = { ...(g.weekPlan || {}), intensity: id }
    await persist()
    render()
    return
  }
  if (action === 'play') {
    if (g.pendingEvent) return
    if (g.mode === 'player' && !g.weekPlan?.done) {
      chooseTraining(g, g.player.fatigue > 55 ? 'recover' : 'run', 'normal')
      completeTraining(g)
    }
    if (g.mode === 'coach') autoPick(g)
    playWeekMatch(g)
    ui.matchOpen = true
    await persist()
    render()
    return
  }
  if (action === 'after-match') {
    advanceAfterMatch(g)
    g.lastMatch = g.phase === 'offseason' ? g.lastMatch : null
    ui.matchOpen = false
    await persist()
    render()
    return
  }
  if (action === 'event') {
    resolveEvent(g, id)
    await persist()
    render()
    return
  }
  if (action === 'sim-week') {
    simWeek(g)
    ui.matchOpen = false
    await persist()
    render()
    return
  }
  if (action === 'sim-season') {
    simSeason(g)
    ui.matchOpen = false
    await persist()
    render()
    return
  }
  if (action === 'draft-yes') {
    acceptDraft(g)
    await persist()
    render()
    return
  }
  if (action === 'draft-no') {
    declineDraft(g)
    await persist()
    render()
    return
  }
  if (action === 'offer') {
    acceptOffer(g, id)
    await persist()
    render()
    return
  }
  if (action === 'trade-yes') {
    acceptTrade(g)
    await persist()
    render()
    return
  }
  if (action === 'trade-no') {
    if (g.offseason) g.offseason.trade = null
    await persist()
    render()
    return
  }
  if (action === 'next-season') {
    continueOffseason(g)
    await persist()
    render()
    return
  }
  if (action === 'retire-player') {
    retirePlayer(g)
    await persist()
    render()
    return
  }
  if (action === 'coach-offer') {
    startCoaching(g, id)
    ui.tab = 'week'
    await persist()
    render()
    return
  }
  if (action === 'walk-away') {
    walkAway(g)
    await persist()
    render()
    return
  }
  if (action === 'buy') {
    buyGear(g, id)
    await persist()
    render()
    return
  }
  if (action === 'sponsor') {
    signSponsor(g, id)
    await persist()
    render()
    return
  }
  if (action === 'style') {
    setCoachTactics(g, { style: id })
    await persist()
    render()
    return
  }
  if (action === 'tempo') {
    setCoachTactics(g, { tempo: id })
    await persist()
    render()
    return
  }
  if (action === 'develop') {
    setDevelopment(g, id)
    await persist()
    render()
    return
  }
  if (action === 'autopick') {
    autoPick(g)
    await persist()
    render()
    return
  }
  if (action === 'toggle-player') {
    toggleCoachPlayer(g, id)
    await persist()
    render()
    return
  }
  if (action === 'trade-player') {
    tradePlayer(g, id)
    await persist()
    render()
    return
  }
  if (action === 'draft-prospect') {
    draftProspect(g)
    await persist()
    render()
    return
  }
  if (action === 'promote') {
    promoteCoach(g)
    await persist()
    render()
    return
  }
  if (action === 'retire-coach') {
    retireCoach(g)
    await persist()
    render()
    return
  }
}

function firstEmptySlot() {
  const empty = ui.saves.find((s) => !s.save)
  return empty?.id || 'slot-1'
}

function render() {
  const root = ui.root
  if (ui.screen === 'home') root.innerHTML = homeView()
  else if (ui.screen === 'create') root.innerHTML = createView()
  else root.innerHTML = playView()
  if (ui.toast) root.insertAdjacentHTML('beforeend', `<div class="toast">${esc(ui.toast)}</div>`)
}

function homeView() {
  const last = lastSlot()
  const hasLast = ui.saves.some((s) => s.id === last && s.save)
  return `
    <main class="shell no-nav screen-enter">
      <div class="topbar">
        <div class="brand">
          <img src="${import.meta.env.BASE_URL}icons/icon-192.png" alt="" />
          <div>
            <p class="eyebrow">Career game</p>
            <h1>Kick On</h1>
          </div>
        </div>
        <button class="btn secondary" style="width:auto" data-action="theme">${theme() === 'dark' ? 'Light' : 'Dark'}</button>
      </div>
      <section class="hero">
        <p class="eyebrow">From the local oval</p>
        <h1>Build a football life.</h1>
        <p>Start at 14, climb the grades, face the national draft, then decide whether the next chapter is played from the coach's box.</p>
      </section>
      ${hasLast ? `<button class="btn gold" data-action="continue-last">Continue last career</button><div style="height:10px"></div>` : ''}
      <section class="card">
        <h2>Save slots</h2>
        <div class="stack">
          ${ui.saves.map((slot) => slotCard(slot)).join('')}
        </div>
      </section>
      <p class="install">On iPhone, open this page in Safari, tap Share, then Add to Home Screen. After that, Kick On opens full screen and keeps working offline.</p>
    </main>
  `
}

function slotCard(slot) {
  if (!slot.save) {
    return `<div class="slot"><div><strong>${esc(slot.id.replace('slot-', 'Slot '))}</strong><div class="muted small">Empty</div></div><button class="btn" style="width:auto" data-action="new" data-id="${slot.id}">New</button></div>`
  }
  return `<div class="slot"><div><strong>${esc(slot.save.label)}</strong><div class="muted small">${new Date(slot.save.savedAt).toLocaleString('en-AU')}</div></div><div class="btn-row" style="width:auto"><button class="btn secondary" data-action="load" data-id="${slot.id}">Load</button><button class="btn danger" data-action="delete" data-id="${slot.id}">Delete</button></div></div>`
}

function createView() {
  const c = ui.create
  return `
    <main class="shell no-nav screen-enter">
      <div class="topbar">
        <button class="btn secondary" style="width:auto" data-action="home">Back</button>
        <strong>New career</strong>
      </div>
      <section class="card stack">
        <label class="field">First name<input data-field="first" maxlength="16" value="${esc(c.first)}" /></label>
        <label class="field">Last name<input data-field="last" maxlength="18" value="${esc(c.last)}" /></label>
      </section>
      <section class="card">
        <h2>Position</h2>
        <div class="chip-grid">
          ${POSITIONS.map((p) => `<button class="chip ${c.position === p.id ? 'active' : ''}" data-action="pick-pos" data-id="${p.id}"><strong>${esc(p.name)}</strong><span>${esc(p.blurb)}</span></button>`).join('')}
        </div>
      </section>
      <section class="card stack">
        <label class="field">Height <span data-label="height">${c.height}</span> cm
          <input data-field="height" type="range" min="165" max="210" value="${c.height}" />
        </label>
        <label class="field">Weight <span data-label="weight">${c.weight}</span> kg
          <input data-field="weight" type="range" min="60" max="120" value="${c.weight}" />
        </label>
      </section>
      <section class="card">
        <h2>Home state</h2>
        <p class="muted small">This is the state you can represent.</p>
        <div class="chip-grid">
          ${STATES.map((s) => `<button class="chip ${c.state === s.id ? 'active' : ''}" data-action="pick-state" data-id="${s.id}"><strong>${esc(s.name)}</strong><span>${esc(s.city)} · ${esc(s.league)}</span></button>`).join('')}
        </div>
      </section>
      <section class="card">
        <h2>Raw talent</h2>
        <div class="stack">
          ${TALENTS.map((t) => `<button class="chip ${c.talent === t.id ? 'active' : ''}" data-action="pick-talent" data-id="${t.id}"><strong>${esc(t.name)}</strong><span>${esc(t.blurb)}</span></button>`).join('')}
        </div>
      </section>
      <button class="btn gold" data-action="start">Start at age 14</button>
    </main>
  `
}

function playView() {
  const g = ui.game
  if (g.phase === 'legacy' || g.mode === 'legacy') return legacyView(g)
  if (g.phase === 'coach_offer') return coachOfferView(g)
  if (ui.matchOpen && g.lastMatch) return matchView(g)
  if (g.pendingEvent) return eventView(g)
  if (g.phase === 'offseason') return offseasonView(g)
  const body = g.mode === 'coach' ? coachBody(g) : playerBody(g)
  return `
    <main class="shell screen-enter">
      ${playHeader(g)}
      ${body}
    </main>
    ${nav(g)}
  `
}

function playHeader(g) {
  const club = currentClub(g)
  const tier = g.mode === 'coach' ? TIERS[g.coach.tier].name : TIERS[g.career.tier].name
  return `
    <div class="topbar">
      <div>
        <p class="eyebrow">${esc(g.mode === 'coach' ? 'Coach' : `Age ${g.player.age}`)} · ${esc(tier)}</p>
        <h1 style="font-size:1.15rem;margin:0">${esc(club?.name || 'Club')}</h1>
      </div>
      <button class="btn secondary" style="width:auto" data-action="home">Saves</button>
    </div>
  `
}

function nav(g) {
  const tabs = g.mode === 'coach'
    ? [['week', 'Week'], ['squad', 'Squad'], ['club', 'Club'], ['more', 'More']]
    : [['week', 'Week'], ['club', 'Club'], ['stats', 'Stats'], ['more', 'More']]
  return `<nav class="nav">${tabs.map(([id, label]) => `<button class="${ui.tab === id ? 'active' : ''}" data-action="tab" data-id="${id}">${label}</button>`).join('')}</nav>`
}

function playerBody(g) {
  if (ui.tab === 'club') return clubTab(g)
  if (ui.tab === 'stats') return statsTab(g)
  if (ui.tab === 'more') return moreTab(g)
  return weekTab(g)
}

function weekTab(g) {
  const preview = weekPreview(g)
  const p = g.player
  const trained = g.weekPlan?.done
  return `
    <section class="card">
      <div class="row"><span class="pill">${esc(phaseLabel(g))}</span><span class="muted small">${money(p.money)}</span></div>
      <h2 style="margin-top:10px">${preview?.bye ? 'Bye week' : preview ? `vs ${esc(preview.opp.name)}` : 'Season complete'}</h2>
      <p class="muted small">${preview?.home ? 'Home' : preview?.bye ? 'Recover' : 'Away'} · ${esc(leagueName(g.career.tier, p.state))}</p>
      ${bars(p)}
      ${p.injury ? `<p class="small" style="color:var(--danger)">Injured: ${esc(p.injury.name)} · ${p.injury.weeks}w</p>` : ''}
    </section>
    <section class="card">
      <h3>Training</h3>
      <div class="btn-row three" style="margin-bottom:8px">
        ${['light', 'normal', 'hard'].map((lvl) => `<button class="btn ${ (g.weekPlan?.intensity || 'normal') === lvl ? '' : 'secondary'}" data-action="intensity" data-id="${lvl}">${lvl}</button>`).join('')}
      </div>
      <div class="chip-grid">
        ${TRAIN_FOCUSES.map((f) => `<button class="chip ${g.weekPlan?.focus === f.id ? 'active' : ''}" data-action="train" data-id="${f.id}"><strong>${esc(f.name)}</strong><span>${esc(f.blurb)}</span></button>`).join('')}
      </div>
      <p class="muted small">${trained ? 'Session done. Ready to play.' : 'Pick a focus before the match, or play and a default session will be used.'}</p>
    </section>
    <div class="stack">
      <button class="btn gold" data-action="play">Play match</button>
      <div class="btn-row">
        <button class="btn secondary" data-action="sim-week">Sim week</button>
        <button class="btn secondary" data-action="sim-season">Sim season</button>
      </div>
    </div>
  `
}

function bars(p) {
  const rows = [
    ['Fitness', p.fitness],
    ['Fatigue', p.fatigue],
    ['Morale', p.morale],
    ['Form', p.form],
  ]
  return `<div class="bars">${rows.map(([k, v]) => `<div class="bar"><label><span>${k}</span><span>${Math.round(v)}</span></label><div class="track"><i style="width:${Math.round(v)}%"></i></div></div>`).join('')}</div>`
}

function phaseLabel(g) {
  if (g.phase === 'finals') return g.finals?.current?.name || 'Finals'
  return `Round ${g.round}`
}

function clubTab(g) {
  const ladder = snapshotLadder(g)
  const club = currentClub(g)
  return `
    <section class="card">
      <h2>${esc(club.name)}</h2>
      <p class="muted small">${esc(leagueName(g.mode === 'coach' ? g.coach.tier : g.career.tier, g.player.state))}</p>
      <p>${esc(positionById(g.player.position).name)} · ${g.player.height} cm · ${g.player.weight} kg</p>
      <p class="muted small">Represents ${esc(stateById(g.player.state).name)}</p>
    </section>
    <section class="card">
      <h3>Ladder</h3>
      ${ladderTable(ladder, g.mode === 'coach' ? g.coach.clubId : g.career.clubId)}
    </section>
  `
}

function ladderTable(ladder, clubId) {
  return `<table><thead><tr><th>#</th><th>Club</th><th>P</th><th>Pts</th><th>%</th></tr></thead><tbody>
    ${ladder.map((r, i) => `<tr class="${r.clubId === clubId ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.played}</td><td>${r.pts}</td><td>${r.against ? Math.round((r.for / r.against) * 100) : 0}</td></tr>`).join('')}
  </tbody></table>`
}

function statsTab(g) {
  const attrs = effectiveAttrs(g.player)
  const season = g.season || {}
  const avg = season.games ? round1(season.ratingSum / season.games) : 0
  return `
    <section class="card">
      <h2>Season</h2>
      <div class="grid-2">
        <div><div class="muted small">Games</div><strong>${season.games || 0}</strong></div>
        <div><div class="muted small">Avg rating</div><strong>${avg}</strong></div>
        <div><div class="muted small">Disposals</div><strong>${season.disposals || 0}</strong></div>
        <div><div class="muted small">Goals</div><strong>${season.goals || 0}</strong></div>
        <div><div class="muted small">Marks</div><strong>${season.marks || 0}</strong></div>
        <div><div class="muted small">Tackles</div><strong>${season.tackles || 0}</strong></div>
      </div>
    </section>
    <section class="card">
      <h3>Attributes · ${round1(playerRating(g.player))}</h3>
      <div class="bars">
        ${ATTRS.map((a) => `<div class="bar"><label><span>${esc(a.name)}</span><span>${Math.round(attrs[a.id])}</span></label><div class="track"><i style="width:${attrs[a.id]}%"></i></div></div>`).join('')}
      </div>
    </section>
    <section class="card">
      <h3>Career rating</h3>
      ${chart(g.attrHistory.map((h) => h.rating))}
      <p class="muted small">Career: ${g.careerTotals.games} games, ${g.careerTotals.goals} goals, ${g.careerTotals.premierships} flags.</p>
    </section>
  `
}

function chart(values) {
  if (!values.length) return `<p class="muted small">A line appears after the first season.</p>`
  const w = 320
  const h = 120
  const max = Math.max(...values, 60)
  const min = Math.min(...values, 30)
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 16) + 8
    const y = h - 12 - ((v - min) / Math.max(1, max - min)) * (h - 24)
    return `${x},${y}`
  }).join(' ')
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Career rating by season"><polyline fill="none" stroke="#e0b15a" stroke-width="3" points="${pts}" /></svg>`
}

function moreTab(g) {
  const p = g.player
  return `
    <section class="card">
      <h2>Money and gear</h2>
      <p>${money(p.money)}</p>
      <div class="stack">
        ${GEAR.map((item) => `<button class="chip" data-action="buy" data-id="${item.id}"><strong>${esc(item.name)} · ${money(item.cost)}</strong><span>${esc(item.blurb)}</span></button>`).join('')}
      </div>
    </section>
    <section class="card">
      <h3>Sponsors</h3>
      <div class="stack">
        ${SPONSORS.map((s) => `<button class="chip ${p.sponsorId === s.id ? 'active' : ''}" data-action="sponsor" data-id="${s.id}"><strong>${esc(s.name)}</strong><span>${money(s.weekly)}/week · fame ${s.fame}+</span></button>`).join('')}
      </div>
    </section>
    <section class="card">
      <h3>Trophy cabinet</h3>
      ${g.trophies.length ? g.trophies.slice().reverse().slice(0, 12).map((t) => `<div class="highlight"><strong>${esc(t.name)}</strong><div class="muted small">${t.year} · ${esc(t.club)}</div></div>`).join('') : '<p class="muted small">Nothing on the shelf yet.</p>'}
    </section>
    <section class="card">
      <h3>Career history</h3>
      ${g.history.slice().reverse().map((h) => `<div class="highlight"><strong>${h.year} · ${esc(h.club)}</strong><div class="muted small">${esc(h.tier)} · ${h.games} games · ${h.goals} goals · avg ${h.avg}</div></div>`).join('') || '<p class="muted small">Finish a season to start the record.</p>'}
    </section>
    ${p.age >= 32 ? `<button class="btn danger" data-action="retire-player">Retire from playing</button>` : ''}
    <div style="height:8px"></div>
    <button class="btn secondary" data-action="theme">Switch theme</button>
  `
}

function matchView(g) {
  const m = g.lastMatch
  if (m.bye) {
    return `<main class="shell no-nav screen-enter"><section class="card"><h2>Bye</h2><p>${esc(m.text)}</p></section><button class="btn gold" data-action="after-match">Continue</button></main>`
  }
  return `
    <main class="shell no-nav screen-enter">
      <p class="eyebrow">${esc(m.roundLabel || '')}</p>
      <section class="card scoreboard">
        <div><div class="small muted">${esc(m.homeName)}</div><strong>${m.home.points}</strong><div class="small">${m.home.goals}.${m.home.behinds}</div></div>
        <div class="pill">${m.draw ? 'Draw' : m.win ? 'Win' : 'Loss'}</div>
        <div><div class="small muted">${esc(m.awayName)}</div><strong>${m.away.points}</strong><div class="small">${m.away.goals}.${m.away.behinds}</div></div>
      </section>
      ${m.stats ? `<section class="card"><h3>Your game · ${m.rating.toFixed(1)}</h3><p>${m.stats.disposals} disposals · ${m.stats.marks} marks · ${m.stats.tackles} tackles · ${m.stats.goals}.${m.stats.behinds}${m.stats.hitouts ? ` · ${m.stats.hitouts} hitouts` : ''}</p></section>` : ''}
      <section class="card">
        <h3>Match report</h3>
        ${(m.highlights || []).map((line) => `<div class="highlight">${esc(line)}</div>`).join('')}
      </section>
      <button class="btn gold" data-action="after-match">Continue</button>
    </main>
  `
}

function eventView(g) {
  const ev = g.pendingEvent
  return `
    <main class="shell no-nav screen-enter">
      <p class="eyebrow">Life around the game</p>
      <section class="card">
        <h2>${esc(ev.title)}</h2>
        <p>${esc(ev.text)}</p>
      </section>
      <div class="stack">
        ${ev.choices.map((c) => `<button class="btn secondary" data-action="event" data-id="${c.id}">${esc(c.label)}</button>`).join('')}
      </div>
    </main>
  `
}

function offseasonView(g) {
  if (g.mode === 'coach') return coachOffseason(g)
  const o = g.offseason
  return `
    <main class="shell no-nav screen-enter">
      <p class="eyebrow">Offseason · age ${g.player.age}</p>
      <section class="card">
        <h2>Season done</h2>
        <p>Average rating ${o.avgRating}. Ladder finish: ${g.ladderRank || '—'}.</p>
        ${o.awards.map((a) => `<div class="highlight">${esc(a)}</div>`).join('') || '<p class="muted small">No major award this year.</p>'}
        ${o.notes.map((n) => `<p class="small">${esc(n)}</p>`).join('')}
      </section>
      ${o.draft && !o.draft.accepted && !o.draft.declined ? `<section class="card"><h3>National draft</h3><p>${esc(o.draft.clubName)} selected you at pick ${o.draft.pick}.</p><div class="stack"><button class="btn gold" data-action="draft-yes">Join ${esc(o.draft.clubName)}</button><button class="btn secondary" data-action="draft-no">Stay in the state league</button></div></section>` : ''}
      ${o.offers?.length ? `<section class="card"><h3>Contracts</h3><div class="stack">${o.offers.map((offer) => `<button class="btn secondary" data-action="offer" data-id="${offer.id}">${esc(offer.clubName)} · ${offer.years} yrs · ${money(offer.salary)}</button>`).join('')}</div></section>` : ''}
      ${o.trade ? `<section class="card"><h3>Trade interest</h3><p>${esc(o.trade.clubName)} want to do a deal.</p><div class="btn-row"><button class="btn" data-action="trade-yes">Accept trade</button><button class="btn secondary" data-action="trade-no">Stay</button></div></section>` : ''}
      ${o.draft && !o.draft.accepted && !o.draft.declined ? '' : o.mustRetire ? `<button class="btn gold" data-action="retire-player">Retire</button>` : `<button class="btn gold" data-action="next-season">Start next season</button>`}
      ${o.canRetire && !o.mustRetire ? `<div style="height:8px"></div><button class="btn danger" data-action="retire-player">Retire from playing</button>` : ''}
    </main>
  `
}

function coachOfferView(g) {
  return `
    <main class="shell no-nav screen-enter">
      <p class="eyebrow">Playing career over</p>
      <section class="hero">
        <h1>The boots can come off.</h1>
        <p>${g.careerTotals.games} games, ${g.careerTotals.goals} goals, ${g.careerTotals.premierships} premierships. Coaching is the next contest, if you want it.</p>
      </section>
      <div class="stack">
        ${g.coachOffers.map((o) => `<button class="chip" data-action="coach-offer" data-id="${o.id}"><strong>${esc(o.clubName)}</strong><span>${esc(o.blurb)}</span></button>`).join('')}
        <button class="btn secondary" data-action="walk-away">Leave the game</button>
      </div>
    </main>
  `
}

function coachBody(g) {
  if (ui.tab === 'squad') return squadTab(g)
  if (ui.tab === 'club') return coachClubTab(g)
  if (ui.tab === 'more') return coachMoreTab(g)
  return coachWeekTab(g)
}

function coachWeekTab(g) {
  const preview = weekPreview(g)
  const c = g.coach
  return `
    <section class="card">
      <div class="row"><span class="pill">${esc(c.role)} · ${esc(phaseLabel(g))}</span><span class="muted small">Security ${Math.round(c.jobSecurity)}</span></div>
      <h2 style="margin-top:10px">${preview?.bye ? 'Bye week' : preview ? `vs ${esc(preview.opp.name)}` : 'Season'}</h2>
      <p class="muted small">Board wants a top-${c.boardTarget} finish. Reputation ${Math.round(c.reputation)}.</p>
      <p class="small">Selected ${c.selected.length}/22 · Cap ${money(salaryTotal(g))} / ${money(c.salaryCap)}</p>
    </section>
    <section class="card">
      <h3>Game style</h3>
      <div class="chip-grid">
        ${STYLE_OPTIONS.map((s) => `<button class="chip ${c.tactics.style === s.id ? 'active' : ''}" data-action="style" data-id="${s.id}"><strong>${esc(s.name)}</strong><span>${esc(s.blurb)}</span></button>`).join('')}
      </div>
    </section>
    <section class="card">
      <h3>Development</h3>
      <div class="btn-row">
        ${['balanced', 'attack', 'midfield', 'defence'].map((f) => `<button class="btn ${c.development === f ? '' : 'secondary'}" data-action="develop" data-id="${f}">${f}</button>`).join('')}
      </div>
    </section>
    <div class="stack">
      <button class="btn gold" data-action="play">Coach match</button>
      <div class="btn-row">
        <button class="btn secondary" data-action="sim-week">Sim week</button>
        <button class="btn secondary" data-action="sim-season">Sim season</button>
      </div>
    </div>
  `
}

function squadTab(g) {
  const selected = new Set(g.coach.selected)
  const rows = g.coach.squad.slice().sort((a, b) => b.rating - a.rating)
  return `
    <section class="card">
      <div class="row"><h2>Squad</h2><button class="btn secondary" style="width:auto" data-action="autopick">Best 22</button></div>
      <p class="muted small">Tap a player to select or omit. Trade moves them on.</p>
      <button class="btn secondary" data-action="draft-prospect">Draft and delist</button>
    </section>
    ${rows.map((p) => `
      <section class="card">
        <div class="row">
          <div><strong>${esc(p.name)}</strong><div class="muted small">${esc(p.position)} · ${p.age} · ${Math.round(p.rating)} · ${money(p.salary)}</div></div>
          <span class="pill">${selected.has(p.id) ? 'In' : 'Out'}</span>
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn secondary" data-action="toggle-player" data-id="${p.id}">${selected.has(p.id) ? 'Omit' : 'Select'}</button>
          <button class="btn secondary" data-action="trade-player" data-id="${p.id}">Trade</button>
        </div>
      </section>
    `).join('')}
  `
}

function coachClubTab(g) {
  return `
    <section class="card">
      <h2>Ladder</h2>
      ${ladderTable(snapshotLadder(g), g.coach.clubId)}
    </section>
    <section class="card">
      <h3>Season record</h3>
      <p>${g.season.wins}-${g.season.losses}-${g.season.draws}</p>
      <p class="muted small">Career coaching: ${g.coach.record.wins}-${g.coach.record.losses}-${g.coach.record.draws}</p>
    </section>
  `
}

function coachMoreTab(g) {
  return `
    <section class="card">
      <h2>Coaching history</h2>
      ${g.coach.history.slice().reverse().map((h) => `<div class="highlight"><strong>${h.year} · ${esc(h.club)}</strong><div class="muted small">${esc(h.role)} · ${h.wins}-${h.losses} · rank ${h.rank}${h.premiership ? ' · Premiers' : ''}</div></div>`).join('') || '<p class="muted small">No completed season yet.</p>'}
    </section>
    <section class="card">
      <h3>Trophy cabinet</h3>
      ${g.trophies.slice().reverse().slice(0, 14).map((t) => `<div class="highlight"><strong>${esc(t.name)}</strong><div class="muted small">${t.year} · ${esc(t.club)}</div></div>`).join('')}
    </section>
    <button class="btn danger" data-action="retire-coach">Retire from coaching</button>
    <div style="height:8px"></div>
    <button class="btn secondary" data-action="theme">Switch theme</button>
  `
}

function coachOffseason(g) {
  const o = g.offseason
  return `
    <main class="shell no-nav screen-enter">
      <p class="eyebrow">Coach offseason</p>
      <section class="card">
        <h2>Finished ${o.rank}${o.rank === 1 ? 'st' : o.rank === 2 ? 'nd' : o.rank === 3 ? 'rd' : 'th'}</h2>
        ${o.notes.map((n) => `<p>${esc(n)}</p>`).join('')}
        ${o.awards.map((a) => `<div class="highlight">${esc(a)}</div>`).join('')}
      </section>
      ${o.promotion ? `<button class="btn gold" data-action="promote">Accept senior coach role</button><div style="height:8px"></div>` : ''}
      ${o.offers?.length ? `<section class="card"><h3>Approaches</h3><div class="stack">${o.offers.map((offer) => `<button class="btn secondary" data-action="offer" data-id="${offer.id}">${esc(offer.role)} · ${esc(offer.clubName)}</button>`).join('')}</div></section>` : ''}
      ${o.sacked ? `<p class="muted">Take a new job or retire.</p>` : `<button class="btn gold" data-action="next-season">Start next season</button>`}
      <div style="height:8px"></div>
      <button class="btn danger" data-action="retire-coach">Retire from coaching</button>
    </main>
  `
}

function legacyView(g) {
  const legacy = g.legacy
  return `
    <main class="shell no-nav screen-enter">
      <p class="eyebrow">Legacy</p>
      <section class="hero">
        <h1>${esc(g.player.first)} ${esc(g.player.last)}</h1>
        <p>${esc(legacy.verdict)}</p>
      </section>
      <section class="card">
        ${legacy.lines.map((line) => `<div class="highlight">${esc(line)}</div>`).join('')}
        <p class="muted small">${legacy.trophies} honours in the cabinet.</p>
      </section>
      <section class="card">
        <h3>Playing seasons</h3>
        ${g.history.map((h) => `<div class="highlight"><strong>${h.year} · ${esc(h.club)}</strong><div class="muted small">${esc(h.tier)} · ${h.games} games · avg ${h.avg}</div></div>`).join('')}
      </section>
      ${g.coach ? `<section class="card"><h3>Coaching seasons</h3>${g.coach.history.map((h) => `<div class="highlight"><strong>${h.year} · ${esc(h.club)}</strong><div class="muted small">${h.wins}-${h.losses} · rank ${h.rank}</div></div>`).join('')}</section>` : ''}
      <button class="btn gold" data-action="home">Back to saves</button>
    </main>
  `
}
