<script setup>
import { ref, onMounted, watch } from 'vue'

const props = defineProps({
  session: { type: Object, default: null }
})

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://maddeth.com'

const loading = ref(true)
const saving = ref(false)
const error = ref(null)
const successMsg = ref(null)

const unlocked = ref(false)
const slots = ref(0)
const clips = ref([])
const maxDurationSec = ref(7)

const searchQuery = ref('')
const searchResults = ref([])
const searching = ref(false)
const searchError = ref(null)
const selectedResult = ref(null)

const validatingDuration = ref(false)
const durationValid = ref(null)
const durationError = ref(null)
const durationMs = ref(0)

const availableSlots = ref(0)

// Moderator state
import { useUserRole } from '../composables/useUserRole.js'
const { isModerator, loadUserRole } = useUserRole()
const modClips = ref([])
const modLoading = ref(false)
const modError = ref(null)
const modSuccessMsg = ref(null)
const previewPlaying = ref(false)

// Egg balance
const eggCount = ref(null)
const buyingSlot = ref(false)
const buySuccessMsg = ref(null)
const buyError = ref(null)

async function loadEggs() {
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/eggs/my-eggs`, { headers })
    if (response.ok) {
      const data = await response.json()
      eggCount.value = data.eggs || 0
    }
  } catch (err) {
    console.error('Failed to load eggs:', err)
  }
}

async function buySlot() {
  buyingSlot.value = true
  buyError.value = null
  buySuccessMsg.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/buy-slot`, {
      method: 'POST', headers
    })
    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'Failed to buy slot')
    }
    slots.value = data.slots
    availableSlots.value = slots.value - clips.value.length
    eggCount.value = data.eggs
    buySuccessMsg.value = data.message
    setTimeout(() => { buySuccessMsg.value = null }, 3000)
  } catch (err) {
    buyError.value = err.message
  } finally {
    buyingSlot.value = false
  }
}
let currentAudio = null

async function loadAllClips() {
  modLoading.value = true
  modError.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/all`, { headers })
    if (!response.ok) throw new Error(`Failed to load clips: ${response.statusText}`)
    const data = await response.json()
    modClips.value = data.clips || []
  } catch (err) {
    modError.value = err.message
  } finally {
    modLoading.value = false
  }
}

async function modRemoveClip(twitchUserId, username) {
  modLoading.value = true
  modError.value = null
  modSuccessMsg.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/mod/clip?twitchUserId=${twitchUserId}`, { method: 'DELETE', headers })
    if (!response.ok) throw new Error(`Failed to remove: ${response.statusText}`)
    const data = await response.json()
    modClips.value = modClips.value.filter(c => c.twitchUserId !== twitchUserId)
    modSuccessMsg.value = `Removed ${data.removed} clip(s) from ${username}. Slots preserved.`
    setTimeout(() => { modSuccessMsg.value = null }, 4000)
  } catch (err) {
    modError.value = err.message
  } finally {
    modLoading.value = false
  }
}

async function getAuthHeaders() {
  if (!props.session) throw new Error('No active session')
  return { 'Authorization': `Bearer ${props.session.access_token}`, 'Content-Type': 'application/json' }
}

async function loadStatus() {
  loading.value = true
  error.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/status`, { headers })
    if (!response.ok) throw new Error(`Failed to load status: ${response.statusText}`)
    const data = await response.json()
    unlocked.value = data.unlocked
    slots.value = data.slots || 0
    clips.value = data.clips || []
    maxDurationSec.value = data.maxDurationSec || 7
    availableSlots.value = slots.value - clips.value.length
  } catch (err) {
    console.error('Error loading entrance sound status:', err)
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function searchSounds() {
  if (!searchQuery.value.trim()) return
  searching.value = true
  searchError.value = null
  searchResults.value = []
  selectedResult.value = null
  durationValid.value = null
  durationError.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/search?q=${encodeURIComponent(searchQuery.value)}`, { headers })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || `Search failed: ${response.statusText}`)
    }
    const data = await response.json()
    searchResults.value = data.results || []
    if (searchResults.value.length === 0) searchError.value = 'No sounds found. Try a different search term.'
  } catch (err) {
    searchError.value = err.message
  } finally {
    searching.value = false
  }
}

async function selectSound(result) {
  if (result.taken) return
  selectedResult.value = result
  durationValid.value = null
  durationError.value = null
  validatingDuration.value = true
  try {
    const audio = new Audio()
    audio.preload = 'metadata'
    const duration = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out loading audio')), 10000)
      audio.addEventListener('loadedmetadata', () => { clearTimeout(timeout); resolve(audio.duration) })
      audio.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Could not load audio')) })
      audio.src = result.clipUrl
    })
    if (duration > maxDurationSec.value) {
      durationValid.value = false
      durationError.value = `Sound is ${duration.toFixed(1)}s — max is ${maxDurationSec.value}s`
    } else {
      durationValid.value = true
      durationMs.value = Math.round(duration * 1000)
    }
  } catch (err) {
    durationValid.value = false
    durationError.value = err.message
  } finally {
    validatingDuration.value = false
  }
}

async function addClip() {
  if (!selectedResult.value || durationValid.value !== true) return
  saving.value = true
  error.value = null
  successMsg.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/clip`, {
      method: 'POST', headers,
      body: JSON.stringify({ clipUrl: selectedResult.value.clipUrl, durationMs: durationMs.value || maxDurationSec.value * 1000 })
    })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || `Failed to save: ${response.statusText}`)
    }
    const data = await response.json()
    clips.value.push(data)
    availableSlots.value = slots.value - clips.value.length
    successMsg.value = 'Sound added to your collection!'
    setTimeout(() => { successMsg.value = null }, 3000)
    selectedResult.value = null
    searchQuery.value = ''
    searchResults.value = []
    durationValid.value = null
    durationError.value = null
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}

async function removeClip(clipId) {
  saving.value = true
  error.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/clip?id=${clipId}`, { method: 'DELETE', headers })
    if (!response.ok) throw new Error(`Failed to remove: ${response.statusText}`)
    clips.value = clips.value.filter(c => c.id !== clipId)
    availableSlots.value = slots.value - clips.value.length
    successMsg.value = 'Sound removed!'
    setTimeout(() => { successMsg.value = null }, 3000)
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}

function previewSound(url) {
  if (previewPlaying.value) return
  previewPlaying.value = true
  if (currentAudio) { currentAudio.pause(); currentAudio = null }
  currentAudio = new Audio(url)
  currentAudio.addEventListener('ended', () => { previewPlaying.value = false; currentAudio = null })
  currentAudio.addEventListener('error', () => { previewPlaying.value = false; currentAudio = null })
  currentAudio.play().catch(err => {
    previewPlaying.value = false; currentAudio = null
    error.value = 'Could not play preview: ' + err.message
  })
}

onMounted(() => {
  if (props.session) {
    loadStatus()
    loadEggs()
    loadUserRole().then(() => { if (isModerator.value) loadAllClips() })
  }
})
watch(() => props.session, (newSession) => {
  if (newSession) {
    loadStatus()
    loadUserRole().then(() => { if (isModerator.value) loadAllClips() })
  }
})
</script>

<template>
  <div class="page">
    <div class="container">
      <div class="page-header">
        <h1>🔊 Entrance Sounds</h1>
        <p>Buy slots, pick sounds, and a random one plays each stream when you first chat!</p>
      </div>

      <div v-if="!session" class="loading-state"><p>Checking your session...</p></div>
      <div v-else-if="loading" class="loading-state"><p>Loading...</p></div>

      <div v-else>
        <!-- Not unlocked (no slots purchased) -->
        <div v-if="!unlocked" class="not-unlocked-card">
          <div class="lock-icon">🔒</div>
          <h2>No Entrance Sound Slots</h2>
          <p>Use <code>!buyentrance</code> in Maddeth's chat to buy your first slot (2,000 eggs).</p>
          <p class="hint">Each slot lets you add one sound. Buy more slots, collect more sounds — a random one plays each stream!</p>
        </div>

        <!-- Has slots -->
        <div v-else class="unlocked-content">
          <div class="status-banner">
            <span class="status-icon">✅</span>
            <span>{{ slots }} slot{{ slots > 1 ? 's' : '' }} • {{ clips.length }} sound{{ clips.length !== 1 ? 's' : '' }} • {{ availableSlots }} available</span>
          </div>

          <!-- Egg count + Buy slot -->
          <div class="egg-bar">
            <div v-if="eggCount !== null" class="egg-count">
              <span class="egg-icon">🥚</span>
              <span class="egg-amount">{{ eggCount.toLocaleString() }}</span>
            </div>
            <button
              class="btn btn-primary buy-btn"
              @click="buySlot"
              :disabled="buyingSlot || eggCount === null || (eggCount < 2000)"
            >
              <span v-if="buyingSlot">Buying...</span>
              <span v-else>🎫 Buy Slot (2,000 🥚)</span>
            </button>
          </div>
          <div v-if="buySuccessMsg" class="alert alert-success" style="margin-top:0.5rem">{{ buySuccessMsg }}</div>
          <div v-if="buyError" class="alert alert-error" style="margin-top:0.5rem">{{ buyError }}</div>

          <!-- Saved sounds -->
          <div v-if="clips.length > 0" class="clips-card">
            <h3>Your Sound Collection</h3>
            <div class="clips-list">
              <div v-for="clip in clips" :key="clip.id" class="clip-item">
                <div class="clip-item-info">
                  <span class="clip-item-url">{{ clip.clipUrl.replace('https://www.myinstants.com/media/sounds/', '') }}</span>
                  <span class="clip-item-duration">{{ (clip.durationMs / 1000).toFixed(1) }}s</span>
                </div>
                <div class="clip-item-actions">
                  <button class="btn btn-small btn-secondary" @click="previewSound(clip.clipUrl)" :disabled="previewPlaying">{{ previewPlaying ? "⏳️" : "▶️" }}</button>
                  <button class="btn btn-small btn-danger" @click="removeClip(clip.id)" :disabled="saving">🗑️</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Search + Pick (only if slots available) -->
          <div v-if="availableSlots > 0" class="search-card">
            <h3>{{ clips.length > 0 ? 'Add Another Sound' : 'Pick Your Entrance Sound' }}</h3>
            <p class="form-hint">Search myinstants.com. You have {{ availableSlots }} available slot{{ availableSlots > 1 ? 's' : '' }}.</p>
            <div class="search-bar">
              <input v-model="searchQuery" type="text" placeholder="e.g. bruh, airhorn, rizz..." @keyup.enter="searchSounds" :disabled="searching" />
              <button class="btn btn-primary" @click="searchSounds" :disabled="searching || !searchQuery.trim()">
                <span v-if="searching">Searching...</span><span v-else>🔍 Search</span>
              </button>
            </div>
            <div v-if="searchError" class="validation-error">{{ searchError }}</div>
            <div v-else-if="searchResults.length > 0" class="results-list">
              <div v-for="(result, index) in searchResults" :key="index" class="result-item"
                :class="{ selected: selectedResult === result, taken: result.taken }" @click="selectSound(result)">
                <div class="result-info">
                  <span class="result-name">{{ result.name }}</span>
                  <span v-if="result.taken" class="taken-badge">🔒 Taken</span>
                </div>
                <button v-if="!result.taken" class="btn btn-small btn-secondary" @click.stop="previewSound(result.clipUrl)" :disabled="previewPlaying">{{ previewPlaying ? "⏳️" : "▶️" }}</button>
              </div>
            </div>
            <div v-if="selectedResult && !selectedResult.taken" class="selected-card">
              <div class="selected-header"><span>Selected: <strong>{{ selectedResult.name }}</strong></span></div>
              <div v-if="validatingDuration" class="validation-info"><span class="spinner"></span> Checking duration...</div>
              <div v-else-if="durationValid === true" class="validation-success">✅ Sound is valid ({{ (durationMs / 1000).toFixed(1) }}s)</div>
              <div v-else-if="durationValid === false" class="validation-error">❌ {{ durationError }}</div>
              <div class="form-actions">
                <button class="btn btn-secondary" @click="previewSound(selectedResult.clipUrl)" :disabled="previewPlaying">{{ previewPlaying ? "⏳️ Playing..." : "▶️ Preview" }}</button>
                <button class="btn btn-primary" @click="addClip" :disabled="saving || durationValid !== true">
                  <span v-if="saving">Adding...</span><span v-else>💾 Add to Collection</span>
                </button>
              </div>
            </div>
          </div>

          <!-- No slots available -->
          <div v-else class="no-slots-card">
            <p>No available slots! Use <code>!buyentrance</code> in chat to buy more.</p>
          </div>

          <!-- Moderator clip management -->
          <div v-if="isModerator" class="mod-section">
            <h3>🛡️ Moderator: Manage Entrance Sounds</h3>
            <p class="form-hint">Remove offensive clips. User slots are preserved.</p>
            <div v-if="modLoading" class="loading-state"><p>Loading...</p></div>
            <div v-else-if="modError" class="validation-error">{{ modError }}</div>
            <div v-else-if="modClips.length === 0" class="no-slots-card"><p>No clips to manage.</p></div>
            <div v-else class="clips-list">
              <div v-for="clip in modClips" :key="clip.id" class="clip-item mod-item">
                <div class="clip-item-info">
                  <span class="clip-item-user">{{ clip.username }}</span>
                  <span class="clip-item-url">{{ clip.clipUrl }}</span>
                  <span class="clip-item-duration">{{ (clip.durationMs / 1000).toFixed(1) }}s</span>
                </div>
                <div class="clip-item-actions">
                  <button class="btn btn-small btn-secondary" @click="previewSound(clip.clipUrl)" :disabled="previewPlaying">{{ previewPlaying ? "⏳️" : "▶️" }}</button>
                  <button class="btn btn-small btn-danger" @click="modRemoveClip(clip.twitchUserId, clip.username)" :disabled="modLoading">🗑️ Remove</button>
                </div>
              </div>
            </div>
            <div v-if="modSuccessMsg" class="alert alert-success" style="margin-top:1rem">{{ modSuccessMsg }}</div>
          </div>

          <!-- Info -->
          <div class="info-section">
            <h3>How It Works</h3>
            <div class="info-grid">
              <div class="info-card"><h4>🎫 Buy Slots</h4><p>Each <code>!buyentrance</code> costs 2,000 eggs and gives you one slot for a sound.</p></div>
              <div class="info-card"><h4>🔍 Pick Sounds</h4><p>Search myinstants.com and fill your slots with sound effects.</p></div>
              <div class="info-card"><h4>🎲 Random Each Stream</h4><p>Each stream, a random sound from your collection plays on your first chat message.</p></div>
              <div class="info-card"><h4>🔒 No Duplicates</h4><p>Each sound can only be used by one person. Taken results are greyed out.</p></div>
            </div>
          </div>
        </div>

        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <div v-if="successMsg" class="alert alert-success">{{ successMsg }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page { min-height: 100%; display: flex; flex-direction: column; }
.container { flex: 1; padding: 0 1rem; max-width: 800px; margin: 0 auto; }
.page-header { text-align: center; margin-bottom: 2rem; margin-top: 1rem; }
.page-header h1 { font-size: 2.5rem; margin-bottom: 0.5rem; color: #a78bfa; }
.page-header p { color: #d1d5db; margin: 0; }
.loading-state { text-align: center; padding: 3rem; color: #9ca3af; }

.not-unlocked-card { text-align: center; padding: 3rem 2rem; background: linear-gradient(135deg, #1f2937 0%, #374151 100%); border: 2px solid rgba(107, 114, 128, 0.3); border-radius: 15px; }
.lock-icon { font-size: 3rem; margin-bottom: 1rem; }
.not-unlocked-card h2 { color: #f3f4f6; margin: 0 0 1rem 0; }
.not-unlocked-card p { color: #d1d5db; line-height: 1.6; margin: 0 0 0.5rem 0; }
.not-unlocked-card code { background: rgba(167, 139, 250, 0.2); color: #a78bfa; padding: 2px 8px; border-radius: 4px; font-weight: 600; }
.hint { font-size: 0.9rem; color: #9ca3af; }

.unlocked-content { display: flex; flex-direction: column; gap: 1.5rem; }
.status-banner { display: flex; align-items: center; gap: 0.75rem; padding: 1rem 1.5rem; background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 10px; color: #10b981; font-weight: 500; }

.egg-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.5rem; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.2); border-radius: 10px; }
.egg-count { display: flex; align-items: center; gap: 0.5rem; }
.egg-icon { font-size: 1.5rem; }
.egg-amount { color: #f59e0b; font-weight: 700; font-size: 1.2rem; }
.buy-btn { white-space: nowrap; }

.clips-card, .search-card, .selected-card, .no-slots-card { background: linear-gradient(135deg, #1f2937 0%, #374151 100%); border: 1px solid rgba(75, 85, 99, 0.5); border-radius: 12px; padding: 1.5rem; }
.clips-card h3, .search-card h3 { color: #a78bfa; margin: 0 0 1rem 0; font-size: 1.3rem; }

.clips-list { display: flex; flex-direction: column; gap: 0.5rem; }
.clip-item { display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; background: rgba(31, 41, 55, 0.6); border: 1px solid rgba(75, 85, 99, 0.3); border-radius: 8px; }
.clip-item-info { display: flex; flex-direction: column; gap: 0.25rem; }
.clip-item-url { color: #d1d5db; font-size: 0.9rem; word-break: break-all; }
.clip-item-duration { color: #9ca3af; font-size: 0.8rem; }
.clip-item-actions { display: flex; gap: 0.5rem; }

.no-slots-card { text-align: center; padding: 2rem; }
.no-slots-card p { color: #9ca3af; }
.no-slots-card code { background: rgba(167, 139, 250, 0.2); color: #a78bfa; padding: 2px 8px; border-radius: 4px; }

.form-hint { color: #9ca3af; font-size: 0.9rem; margin: 0 0 1.5rem 0; }
.search-bar { display: flex; gap: 0.75rem; margin-bottom: 1.5rem; }
.search-bar input { flex: 1; padding: 0.75rem 1rem; background: rgba(31, 41, 55, 0.6); border: 1px solid rgba(75, 85, 99, 0.5); border-radius: 8px; color: #f3f4f6; font-size: 1rem; }
.search-bar input:focus { outline: none; border-color: #a78bfa; box-shadow: 0 0 0 3px rgba(167, 139, 250, 0.2); }

.results-list { display: flex; flex-direction: column; gap: 0.5rem; max-height: 400px; overflow-y: auto; }
.result-item { display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; background: rgba(31, 41, 55, 0.6); border: 1px solid rgba(75, 85, 99, 0.3); border-radius: 8px; cursor: pointer; transition: all 0.15s ease; }
.result-item:hover { background: rgba(55, 65, 81, 0.8); border-color: rgba(167, 139, 250, 0.3); }
.result-item.selected { border-color: #a78bfa; background: rgba(167, 139, 250, 0.1); }
.result-item.taken { opacity: 0.5; cursor: not-allowed; }
.result-item.taken:hover { background: rgba(31, 41, 55, 0.6); border-color: rgba(75, 85, 99, 0.3); }
.result-info { display: flex; align-items: center; gap: 0.75rem; }
.result-name { color: #f3f4f6; font-size: 0.95rem; }
.taken-badge { background: rgba(239, 68, 68, 0.2); color: #ef4444; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 600; }

.selected-card { margin-top: 1rem; }
.selected-header { color: #d1d5db; margin-bottom: 1rem; }
.selected-header strong { color: #a78bfa; }

.validation-info, .validation-success, .validation-error { padding: 0.5rem 1rem; border-radius: 6px; margin-bottom: 1rem; font-size: 0.9rem; }
.validation-info { color: #9ca3af; }
.validation-success { background: rgba(16, 185, 129, 0.1); color: #10b981; }
.validation-error { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
.spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid #9ca3af; border-top-color: transparent; border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.form-actions { display: flex; gap: 0.75rem; margin-top: 1rem; }

.mod-section { padding: 1.5rem; background: rgba(239, 68, 68, 0.05); border: 1px solid rgba(239, 68, 68, 0.2); border-radius: 12px; margin-top: 1.5rem; }
.mod-section h3 { color: #f87171; margin: 0 0 0.5rem 0; font-size: 1.2rem; }
.mod-item { border-left: 3px solid rgba(239, 68, 68, 0.3); }
.clip-item-user { color: #f87171; font-weight: 600; font-size: 0.95rem; }
.info-section { padding: 1.5rem; background: rgba(31, 41, 55, 0.4); border-radius: 12px; }
.info-section h3 { color: #a78bfa; margin: 0 0 1rem 0; }
.info-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; }
.info-card h4 { color: #d1d5db; margin: 0 0 0.5rem 0; font-size: 1rem; }
.info-card p { color: #9ca3af; font-size: 0.85rem; line-height: 1.5; margin: 0; }
.info-card code { background: rgba(167, 139, 250, 0.2); color: #a78bfa; padding: 1px 6px; border-radius: 3px; }

.btn { padding: 0.75rem 1.5rem; border: none; border-radius: 8px; font-weight: 500; font-size: 0.95rem; cursor: pointer; transition: all 0.2s ease; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary { background: #a78bfa; color: white; }
.btn-primary:hover:not(:disabled) { background: #8b5cf6; }
.btn-secondary { background: rgba(75, 85, 99, 0.5); color: #d1d5db; border: 1px solid rgba(75, 85, 99, 0.8); }
.btn-secondary:hover:not(:disabled) { background: rgba(75, 85, 99, 0.8); }
.btn-danger { background: rgba(239, 68, 68, 0.2); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.3); }
.btn-danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.3); }
.btn-small { padding: 0.4rem 0.8rem; font-size: 0.85rem; }

.alert { padding: 1rem 1.5rem; border-radius: 8px; margin-top: 1rem; }
.alert-error { background: rgba(239, 68, 68, 0.1); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.3); }
.alert-success { background: rgba(16, 185, 129, 0.1); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3); }

@media (max-width: 768px) {
  .page-header h1 { font-size: 2rem; }
  .info-grid { grid-template-columns: 1fr; }
  .search-bar { flex-direction: column; }
  .form-actions { flex-direction: column; }
  .btn { width: 100%; }
}
</style>
