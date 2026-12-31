export function createRng(seed) {
  let state = (seed >>> 0) || 1
  const api = {
    get state() {
      return state
    },
    set state(v) {
      state = (v >>> 0) || 1
    },
    next() {
      state = (state + 0x6d2b79f5) >>> 0
      let r = Math.imul(state ^ (state >>> 15), 1 | state)
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296
    },
    float(min, max) {
      return min + api.next() * (max - min)
    },
    int(min, max) {
      return Math.floor(api.float(min, max + 1))
    },
    chance(p) {
      return api.next() < p
    },
    pick(list) {
      return list[api.int(0, list.length - 1)]
    },
    shuffle(list) {
      const copy = list.slice()
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = api.int(0, i)
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy
    },
    gauss(mean, spread) {
      const u = Math.max(1e-9, api.next())
      const v = api.next()
      const n = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
      return mean + n * spread
    },
  }
  return api
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

export function round1(n) {
  return Math.round(n * 10) / 10
}

export function money(n) {
  const sign = n < 0 ? '-' : ''
  const v = Math.abs(Math.round(n))
  return `${sign}$${v.toLocaleString('en-AU')}`
}
