<script setup>
import { ref, onMounted, watch } from 'vue'

const props = defineProps({
  session: {
    type: Object,
    default: null
  }
})

const loading = ref(true)
const saving = ref(false)
const error = ref(null)
const successMsg = ref(null)

const unlocked = ref(false)
const clip = ref(null)
const maxDurationSec = ref(7)

// Form state
const clipUrl = ref('')
const durationMs = ref(0)

// Duration validation state
const validatingDuration = ref(false)
const durationValid = ref(null)
const durationError = ref(null)

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://maddeth.com'

async function getAuthHeaders() {
  if (!props.session) throw new Error('No active session')
  return {
    'Authorization': `Bearer ${props.session.access_token}`,
    'Content-Type': 'application/json'
  }
}

async function loadStatus() {
  loading.value = true
  error.value = null
  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/status`, {
      headers
    })
    if (!response.ok) throw new Error(`Failed to load status: ${response.statusText}`)
    const data = await response.json()
    unlocked.value = data.unlocked
    maxDurationSec.value = data.maxDurationSec || 7
    if (data.clip) {
      clip.value = data.clip
      clipUrl.value = data.clip.clipUrl || ''
      durationMs.value = data.clip.durationMs || 0
    }
  } catch (err) {
    console.error('Error loading entrance sound status:', err)
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function validateAudioDuration() {
  if (!clipUrl.value) {
    durationValid.value = null
    durationError.value = null
    return
  }

  validatingDuration.value = true
  durationError.value = null
  durationValid.value = null

  try {
    const audio = new Audio()
    audio.preload = 'metadata'

    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timed out loading audio metadata'))
      }, 10000)

      audio.addEventListener('loadedmetadata', () => {
        clearTimeout(timeout)
        resolve(audio.duration)
      })

      audio.addEventListener('error', () => {
        clearTimeout(timeout)
        reject(new Error('Could not load audio from this URL. Check the URL is valid and publicly accessible.'))
      })

      audio.src = clipUrl.value
    })

    const durationSeconds = result
    if (durationSeconds > maxDurationSec.value) {
      durationValid.value = false
      durationError.value = `Audio is ${durationSeconds.toFixed(1)}s — max is ${maxDurationSec.value}s`
    } else {
      durationValid.value = true
      durationMs.value = Math.round(durationSeconds * 1000)
    }
  } catch (err) {
    durationValid.value = false
    durationError.value = err.message
  } finally {
    validatingDuration.value = false
  }
}

async function saveClip() {
  saving.value = true
  error.value = null
  successMsg.value = null

  try {
    if (!clipUrl.value) {
      throw new Error('Please enter a clip URL')
    }
    if (!clipUrl.value.startsWith('https://')) {
      throw new Error('Clip URL must be HTTPS')
    }

    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/clip`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        clipUrl: clipUrl.value,
        durationMs: durationMs.value || maxDurationSec.value * 1000
      })
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || `Failed to save clip: ${response.statusText}`)
    }

    const data = await response.json()
    clip.value = data
    successMsg.value = 'Clip saved successfully!'
    setTimeout(() => { successMsg.value = null }, 3000)
  } catch (err) {
    console.error('Error saving clip:', err)
    error.value = err.message
  } finally {
    saving.value = false
  }
}

async function deleteClip() {
  saving.value = true
  error.value = null
  successMsg.value = null

  try {
    const headers = await getAuthHeaders()
    const response = await fetch(`${API_BASE}/api/entrance-sound/clip`, {
      method: 'DELETE',
      headers
    })

    if (!response.ok) {
      throw new Error(`Failed to clear clip: ${response.statusText}`)
    }

    clip.value = null
    clipUrl.value = ''
    durationMs.value = 0
    durationValid.value = null
    durationError.value = null
    successMsg.value = 'Clip cleared!'
    setTimeout(() => { successMsg.value = null }, 3000)
  } catch (err) {
    console.error('Error clearing clip:', err)
    error.value = err.message
  } finally {
    saving.value = false
  }
}

function previewClip() {
  if (clipUrl.value) {
    const audio = new Audio(clipUrl.value)
    audio.play().catch(err => {
      console.error('Preview failed:', err)
      error.value = 'Could not play preview: ' + err.message
    })
  }
}

// Only load when session becomes available (matches EggDisplay pattern)
// Do NOT use immediate: true — that fires before App.vue has initialized
// the Supabase auth client, causing a Navigator LockManager lock error.
watch(() => props.session, (newSession) => {
  if (newSession) {
    loadStatus()
  }
})
</script>

<template>
  <div class="page">
    <div class="container">
      <div class="page-header">
        <h1>🔊 Entrance Sounds</h1>
        <p>
          Unlock a personal entrance sound that plays when you first chat in a stream!
        </p>
      </div>

      <!-- Gate everything behind session — App.vue may render this view
           before auth has completed (it's in publicRoutes to avoid the
           Supabase LockManager race). Show a placeholder until session arrives. -->
      <div v-if="!session" class="loading-state">
        <p>Checking your session...</p>
      </div>

      <div v-else-if="loading" class="loading-state">
        <p>Loading...</p>
      </div>

      <div v-else>
        <!-- Not unlocked -->
        <div v-if="!unlocked" class="not-unlocked-card">
          <div class="lock-icon">🔒</div>
          <h2>Entrance Sounds Not Unlocked</h2>
          <p>Use the command <code>!buyentrance</code> in Maddeth's chat to unlock entrance sounds for your account.</p>
          <p class="hint">Once unlocked, you'll be able to set a custom sound clip that plays when you first chat during a stream.</p>
        </div>

        <!-- Unlocked -->
        <div v-else class="unlocked-content">
          <div class="status-banner">
            <span class="status-icon">✅</span>
            <span>Entrance sounds unlocked! Set your clip below.</span>
          </div>

          <!-- Current clip -->
          <div v-if="clip" class="current-clip-card">
            <h3>Current Clip</h3>
            <div class="clip-info">
              <div class="clip-row">
                <span class="clip-label">URL:</span>
                <a :href="clip.clipUrl" target="_blank" class="clip-url">{{ clip.clipUrl }}</a>
              </div>
              <div class="clip-row">
                <span class="clip-label">Duration:</span>
                <span>{{ (clip.durationMs / 1000).toFixed(1) }}s</span>
              </div>
            </div>
            <div class="clip-actions">
              <button class="btn btn-secondary" @click="previewClip" :disabled="saving">▶️ Preview</button>
              <button class="btn btn-danger" @click="deleteClip" :disabled="saving">🗑️ Clear Clip</button>
            </div>
          </div>

          <!-- Set/update clip form -->
          <div class="form-card">
            <h3>{{ clip ? 'Update Clip' : 'Set Your Clip' }}</h3>
            <p class="form-hint">
              Paste a direct link to an audio file (MP3, WAV, OGG). Max duration: {{ maxDurationSec }}s.
              Host your clip anywhere — just make sure the URL is publicly accessible.
            </p>

            <div class="form-group">
              <label for="clipUrl">Clip URL (HTTPS)</label>
              <input
                id="clipUrl"
                v-model="clipUrl"
                type="url"
                placeholder="https://example.com/my-sound.mp3"
                @blur="validateAudioDuration"
                :disabled="saving"
              />
            </div>

            <!-- Duration validation -->
            <div v-if="validatingDuration" class="validation-info">
              <span class="spinner"></span> Checking audio duration...
            </div>
            <div v-else-if="durationValid === true" class="validation-success">
              ✅ Audio is valid ({{ (durationMs / 1000).toFixed(1) }}s)
            </div>
            <div v-else-if="durationValid === false" class="validation-error">
              ❌ {{ durationError }}
            </div>

            <div class="form-actions">
              <button
                class="btn btn-primary"
                @click="saveClip"
                :disabled="saving || !clipUrl || durationValid === false"
              >
                <span v-if="saving">Saving...</span>
                <span v-else>{{ clip ? 'Update Clip' : 'Save Clip' }}</span>
              </button>
            </div>
          </div>

          <!-- Info section -->
          <div class="info-section">
            <h3>How It Works</h3>
            <div class="info-grid">
              <div class="info-card">
                <h4>🎵 Set Your Clip</h4>
                <p>Upload your audio file anywhere (catbox.moe, Discord CDN, your own site) and paste the direct link here.</p>
              </div>
              <div class="info-card">
                <h4>⏱️ First Message</h4>
                <p>Your clip plays the first time you chat during a stream (after the 10-minute intro grace period).</p>
              </div>
              <div class="info-card">
                <h4>🔁 Per Stream</h4>
                <p>Your sound triggers once per stream. It resets when the stream ends, so you'll get a fresh trigger next time.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Error/success messages -->
        <div v-if="error" class="alert alert-error">
          {{ error }}
        </div>
        <div v-if="successMsg" class="alert alert-success">
          {{ successMsg }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.container {
  flex: 1;
  padding: 0 1rem;
  max-width: 800px;
  margin: 0 auto;
}

.page-header {
  text-align: center;
  margin-bottom: 2rem;
  margin-top: 1rem;
}

.page-header h1 {
  font-size: 2.5rem;
  margin-bottom: 0.5rem;
  color: #a78bfa;
}

.page-header p {
  color: #d1d5db;
  margin: 0;
}

.loading-state {
  text-align: center;
  padding: 3rem;
  color: #9ca3af;
}

.not-unlocked-card {
  text-align: center;
  padding: 3rem 2rem;
  background: linear-gradient(135deg, #1f2937 0%, #374151 100%);
  border: 2px solid rgba(107, 114, 128, 0.3);
  border-radius: 15px;
}

.lock-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.not-unlocked-card h2 {
  color: #f3f4f6;
  margin: 0 0 1rem 0;
}

.not-unlocked-card p {
  color: #d1d5db;
  line-height: 1.6;
  margin: 0 0 0.5rem 0;
}

.not-unlocked-card code {
  background: rgba(167, 139, 250, 0.2);
  color: #a78bfa;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
}

.hint {
  font-size: 0.9rem;
  color: #9ca3af;
}

.unlocked-content {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.status-banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 10px;
  color: #10b981;
  font-weight: 500;
}

.current-clip-card, .form-card {
  background: linear-gradient(135deg, #1f2937 0%, #374151 100%);
  border: 1px solid rgba(75, 85, 99, 0.5);
  border-radius: 12px;
  padding: 1.5rem;
}

.current-clip-card h3, .form-card h3 {
  color: #a78bfa;
  margin: 0 0 1rem 0;
  font-size: 1.3rem;
}

.clip-info {
  margin-bottom: 1rem;
}

.clip-row {
  display: flex;
  gap: 0.5rem;
  padding: 0.5rem 0;
  align-items: center;
}

.clip-label {
  color: #9ca3af;
  font-weight: 500;
  min-width: 70px;
}

.clip-url {
  color: #a78bfa;
  word-break: break-all;
}

.clip-actions {
  display: flex;
  gap: 0.75rem;
}

.form-hint {
  color: #9ca3af;
  font-size: 0.9rem;
  margin: 0 0 1.5rem 0;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  color: #d1d5db;
  margin-bottom: 0.5rem;
  font-weight: 500;
}

.form-group input {
  width: 100%;
  padding: 0.75rem 1rem;
  background: rgba(31, 41, 55, 0.6);
  border: 1px solid rgba(75, 85, 99, 0.5);
  border-radius: 8px;
  color: #f3f4f6;
  font-size: 1rem;
  box-sizing: border-box;
}

.form-group input:focus {
  outline: none;
  border-color: #a78bfa;
  box-shadow: 0 0 0 3px rgba(167, 139, 250, 0.2);
}

.validation-info, .validation-success, .validation-error {
  padding: 0.5rem 1rem;
  border-radius: 6px;
  margin-bottom: 1rem;
  font-size: 0.9rem;
}

.validation-info {
  color: #9ca3af;
}

.validation-success {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.validation-error {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid #9ca3af;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.form-actions {
  display: flex;
  gap: 0.75rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  font-weight: 500;
  font-size: 0.95rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: #a78bfa;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #8b5cf6;
}

.btn-secondary {
  background: rgba(75, 85, 99, 0.5);
  color: #d1d5db;
  border: 1px solid rgba(75, 85, 99, 0.8);
}

.btn-secondary:hover:not(:disabled) {
  background: rgba(75, 85, 99, 0.8);
}

.btn-danger {
  background: rgba(239, 68, 68, 0.2);
  color: #ef4444;
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.btn-danger:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.3);
}

.info-section {
  padding: 1.5rem;
  background: rgba(31, 41, 55, 0.4);
  border-radius: 12px;
}

.info-section h3 {
  color: #a78bfa;
  margin: 0 0 1rem 0;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
}

.info-card h4 {
  color: #d1d5db;
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
}

.info-card p {
  color: #9ca3af;
  font-size: 0.85rem;
  line-height: 1.5;
  margin: 0;
}

.alert {
  padding: 1rem 1.5rem;
  border-radius: 8px;
  margin-top: 1rem;
}

.alert-error {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.alert-success {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

@media (max-width: 768px) {
  .page-header h1 {
    font-size: 2rem;
  }
  .info-grid {
    grid-template-columns: 1fr;
  }
  .clip-actions, .form-actions {
    flex-direction: column;
  }
  .btn {
    width: 100%;
  }
}
</style>
