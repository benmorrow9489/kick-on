const DB_NAME = 'kick-on-saves'
const STORE = 'slots'
const SLOT_COUNT = 4

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export function slotIds() {
  return Array.from({ length: SLOT_COUNT }, (_, i) => `slot-${i + 1}`)
}

export async function listSaves() {
  try {
    const db = await openDb()
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const out = []
    for (const id of slotIds()) {
      const row = await new Promise((resolve, reject) => {
        const req = store.get(id)
        req.onsuccess = () => resolve(req.result || null)
        req.onerror = () => reject(req.error)
      })
      out.push({ id, save: row })
    }
    await txDone(tx)
    db.close()
    return out
  } catch {
    return slotIds().map((id) => {
      const raw = localStorage.getItem(`kick-on:${id}`)
      return { id, save: raw ? JSON.parse(raw) : null }
    })
  }
}

export async function writeSave(slotId, game) {
  const payload = {
    savedAt: Date.now(),
    label: saveLabel(game),
    game,
  }
  try {
    const db = await openDb()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(payload, slotId)
    await txDone(tx)
    db.close()
  } catch {
    localStorage.setItem(`kick-on:${slotId}`, JSON.stringify(payload))
  }
  localStorage.setItem('kick-on:last-slot', slotId)
  return payload
}

export async function readSave(slotId) {
  try {
    const db = await openDb()
    const tx = db.transaction(STORE, 'readonly')
    const row = await new Promise((resolve, reject) => {
      const req = tx.objectStore(STORE).get(slotId)
      req.onsuccess = () => resolve(req.result || null)
      req.onerror = () => reject(req.error)
    })
    await txDone(tx)
    db.close()
    if (row) return row
  } catch {
    // Fall through to localStorage.
  }
  const raw = localStorage.getItem(`kick-on:${slotId}`)
  return raw ? JSON.parse(raw) : null
}

export async function deleteSave(slotId) {
  try {
    const db = await openDb()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(slotId)
    await txDone(tx)
    db.close()
  } catch {
    localStorage.removeItem(`kick-on:${slotId}`)
  }
}

export function lastSlot() {
  return localStorage.getItem('kick-on:last-slot')
}

function saveLabel(game) {
  const name = `${game.player.first} ${game.player.last}`
  if (game.mode === 'legacy') return `${name} · Legacy`
  if (game.mode === 'coach') return `${name} · Coach · ${game.year}`
  return `${name} · Age ${game.player.age}`
}
