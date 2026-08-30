<script setup>
import { ref, onMounted } from 'vue'
import { useUserRole } from '../composables/useUserRole.js'

const props = defineProps(['session'])

const { 
  userRole, 
  loading: roleLoading, 
  isModerator,
  isBotModerator,
  isSuperAdmin, 
  loadUserRole, 
  getUserStats, 
  getModerators 
} = useUserRole()

// Tab Management
const activeTab = ref('overview')
const availableTabs = ref([])

// Overview Data
const stats = ref(null)
const moderators = ref([])
const loadingStats = ref(false)
const loadingModerators = ref(false)
const error = ref(null)

// Custom Commands State
const commands = ref([])
const loadingCommands = ref(false)
const showCommandForm = ref(false)
const editingCommand = ref(null)
const commandForm = ref({
  trigger: '',
  response: '',
  cooldown: 0,
  permission: 'everyone',
  trigger_type: 'exact',
  audio_url: '',
  egg_cost: 0
})

// Bot Admins State (for superadmin)
const botAdmins = ref([])
const loadingBotAdmins = ref(false)
const showAddAdminForm = ref(false)
const newAdminUsername = ref('')

// Bot Moderators State (for superadmin)
const botModerators = ref([])
const loadingBotModerators = ref(false)
const showAddModForm = ref(false)
const newModUsername = ref('')

// Stats Detail Modal State
const showStatsModal = ref(false)
const modalTitle = ref('')
const modalData = ref([])
const loadingModalData = ref(false)

// Alerts State
const alerts = ref([])
const loadingAlerts = ref(false)
const showAlertForm = ref(false)
const editingAlert = ref(null)
const alertForm = ref({
  event_title: '',
  audio_url: '',
  gif_url: '',
  duration_ms: 5000
})

// Auto-Shoutouts State
const shoutouts = ref([])
const loadingShoutouts = ref(false)
const showShoutoutForm = ref(false)
const shoutoutForm = ref({
  username: ''
})

// Quotes State
const quotes = ref([])
const loadingQuotes = ref(false)
const showQuoteForm = ref(false)
const editingQuote = ref(null)
const quoteForm = ref({
  quote_text: '',
  quoted_by: ''
})
const quotesPage = ref(1)
const quotesLimit = ref(20)
const quotesTotal = ref(0)
const quotesTotalPages = ref(0)
const quotesSearch = ref('')
const quotesSearchInput = ref('')
const quoteIdSearch = ref('')
const searchingQuoteById = ref(false)
const foundQuote = ref(null)

// Spotify State
const spotifyConfigured = ref(false)
const spotifyAuthorized = ref(false)
const spotifySettings = ref({ songRequestsEnabled: true, overlayEnabled: true })
const loadingSpotify = ref(false)
const spotifyError = ref('')

// Colours State
const colours = ref([])
const loadingColours = ref(false)
const coloursSearch = ref('')
const coloursSearchInput = ref('')
const editingColour = ref(null)
const colourForm = ref({ colour: '', hex: '' })
const showColourForm = ref(false)

onMounted(async () => {
  await loadUserRole()
  if (isModerator.value) {
    setupTabs()
    await loadModeratorData()
  }
})

const setupTabs = () => {
  const tabs = [
    { id: 'overview', label: 'Overview', icon: '📊' }
  ]

  if (isBotModerator.value) {
    tabs.push(
      { id: 'commands', label: 'Commands', icon: '🤖' },
      { id: 'shoutouts', label: 'Auto-Shoutouts', icon: '📢' },
      { id: 'quotes', label: 'Quotes', icon: '💬' },
      { id: 'colours', label: 'Colours', icon: '🎨' },
      { id: 'spotify', label: 'Spotify', icon: '🎵' }
    )
  }

  if (isSuperAdmin.value) {
    tabs.push(
      { id: 'users', label: 'Users', icon: '👥' },
      { id: 'alerts', label: 'Alerts', icon: '🔔' }
    )
  }

  availableTabs.value = tabs
}

const setActiveTab = (tabId) => {
  activeTab.value = tabId
  error.value = null
}

const loadModeratorData = async () => {
  const promises = [
    loadStats(),
    loadModerators()
  ]

  if (isBotModerator.value) {
    promises.push(loadCommands(), loadShoutouts(), loadQuotes(), loadSpotifySettings())
  }

  if (isSuperAdmin.value) {
    promises.push(loadBotAdmins(), loadBotModerators(), loadAlerts())
  }

  await Promise.all(promises)
}

const loadColours = async (searchTerm) => {
  if (!searchTerm || !searchTerm.trim()) return
  loadingColours.value = true
  try {
    const response = await fetch('https://maddeth.com/api/colours/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ colour: searchTerm.trim() })
    })
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
    const data = await response.json()
    colours.value = data || []
  } catch (err) {
    error.value = `Failed to search colours: ${err.message}`
  } finally {
    loadingColours.value = false
  }
}

const searchColours = () => {
  const term = coloursSearchInput.value.trim()
  if (!term) return
  coloursSearch.value = term
  loadColours(term)
}

const clearColoursSearch = () => {
  coloursSearchInput.value = ''
  coloursSearch.value = ''
  colours.value = []
}

const editColour = (colour) => {
  editingColour.value = colour
  colourForm.value = {
    colour: colour.colourname || '',
    hex: colour.hex_value || ''
  }
  showColourForm.value = true
}

const resetColourForm = () => {
  showColourForm.value = false
  editingColour.value = null
  colourForm.value = { colour: '', hex: '' }
}

const saveColour = async () => {
  try {
    if (!colourForm.value.colour && !colourForm.value.hex) {
      error.value = 'Provide a colour name or hex value to update'
      return
    }

    const body = {}
    if (colourForm.value.colour) body.colour = colourForm.value.colour
    if (colourForm.value.hex) body.hex = colourForm.value.hex

    const response = await fetch(`https://maddeth.com/api/colours/${editingColour.value.id}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`)
    }

    await loadColours(coloursSearch.value)
    resetColourForm()
    error.value = null
  } catch (err) {
    error.value = `Failed to update colour: ${err.message}`
  }
}

const deleteColour = async (colourId) => {
  if (!confirm('Are you sure you want to delete this colour?')) return
  try {
    const response = await fetch(`https://maddeth.com/api/colours/${colourId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${props.session.access_token}` }
    })
    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`)
    }
    await loadColours(coloursSearch.value)
  } catch (err) {
    error.value = `Failed to delete colour: ${err.message}`
  }
}

const loadSpotifySettings = async () => {
  loadingSpotify.value = true
  spotifyError.value = ''
  try {
    // status is public - tells us if Spotify is configured + authorized
    const statusRes = await fetch('https://maddeth.com/api/spotify/status')
    if (statusRes.ok) {
      const data = await statusRes.json()
      spotifyConfigured.value = !!data.configured
      spotifyAuthorized.value = !!data.authorized
    }

    if (!spotifyConfigured.value) {
      return
    }

    const res = await fetch('https://maddeth.com/api/spotify/settings', {
      headers: { 'Authorization': `Bearer ${props.session.access_token}` }
    })
    if (!res.ok) throw new Error(`status ${res.status}`)
    spotifySettings.value = await res.json()
  } catch (err) {
    spotifyError.value = `Failed to load Spotify settings: ${err.message}`
  } finally {
    loadingSpotify.value = false
  }
}

const updateSpotifySetting = async (key, value) => {
  spotifyError.value = ''
  // Optimistic update so the toggle feels instant.
  const previous = spotifySettings.value[key]
  spotifySettings.value = { ...spotifySettings.value, [key]: value }
  try {
    const res = await fetch('https://maddeth.com/api/spotify/settings', {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ [key]: value })
    })
    if (!res.ok) throw new Error(`status ${res.status}`)
    spotifySettings.value = await res.json()
  } catch (err) {
    spotifySettings.value = { ...spotifySettings.value, [key]: previous }
    spotifyError.value = `Failed to update setting: ${err.message}`
  }
}

const loadStats = async () => {
  loadingStats.value = true
  try {
    stats.value = await getUserStats()
  } catch (err) {
    error.value = `Failed to load statistics: ${err.message}`
  } finally {
    loadingStats.value = false
  }
}

const loadModerators = async () => {
  loadingModerators.value = true
  try {
    const response = await getModerators()
    moderators.value = response.moderators || []
  } catch (err) {
    error.value = `Failed to load moderators: ${err.message}`
  } finally {
    loadingModerators.value = false
  }
}

const refreshData = async () => {
  error.value = null
  await loadModeratorData()
}

const refreshModeratorStatus = async () => {
  try {
    const response = await fetch('https://maddeth.com/api/user/me/refresh', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }
    
    await response.json()
    
    // Reload user role to update UI
    await loadUserRole()
    
    // Show success message
    error.value = null
    alert('Moderator status refreshed successfully!')
    
  } catch (err) {
    error.value = `Failed to refresh moderator status: ${err.message}`
  }
}

const formatDate = (dateString) => {
  if (!dateString) return 'Unknown'
  return new Date(dateString).toLocaleDateString()
}

const getRoleText = (user) => {
  if (!user?.roles) return 'Viewer'
  
  const roles = []
  if (user.roles.isModerator) roles.push('Moderator')
  if (user.roles.isAdmin) roles.push('Admin')
  if (user.roles.isVip) roles.push('VIP')
  if (user.roles.isSubscriber) roles.push(`Subscriber (Tier ${user.subscriptionTier})`)
  
  return roles.length > 0 ? roles.join(', ') : 'Viewer'
}

// Load commands from API
const loadCommands = async () => {
  loadingCommands.value = true
  try {
    const response = await fetch('https://maddeth.com/api/commands/all', {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const data = await response.json()
    commands.value = data.commands || []
  } catch (err) {
    error.value = `Failed to load commands: ${err.message}`
  } finally {
    loadingCommands.value = false
  }
}

const saveCommand = async () => {
  try {
    if (!commandForm.value.trigger) {
      error.value = 'Command trigger is required'
      return
    }
    
    if (!commandForm.value.response && !commandForm.value.audio_url) {
      error.value = 'Either text response or audio URL is required'
      return
    }

    let response
    if (editingCommand.value) {
      // Update existing command
      response = await fetch(`https://maddeth.com/api/commands/${editingCommand.value.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${props.session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(commandForm.value)
      })
    } else {
      // Create new command
      response = await fetch('https://maddeth.com/api/commands/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${props.session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(commandForm.value)
      })
    }

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    // Reload commands list
    await loadCommands()
    resetCommandForm()
  } catch (err) {
    error.value = `Failed to save command: ${err.message}`
  }
}

const editCommand = (command) => {
  editingCommand.value = command
  commandForm.value = { ...command }
  showCommandForm.value = true
}

const deleteCommand = async (commandId) => {
  if (!confirm('Are you sure you want to delete this command?')) return
  
  try {
    const response = await fetch(`https://maddeth.com/api/commands/${commandId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    // Reload commands list
    await loadCommands()
  } catch (err) {
    error.value = `Failed to delete command: ${err.message}`
  }
}

const resetCommandForm = () => {
  showCommandForm.value = false
  editingCommand.value = null
  commandForm.value = {
    trigger: '',
    response: '',
    cooldown: 0,
    permission: 'everyone',
    trigger_type: 'exact',
    audio_url: '',
    egg_cost: 0
  }
}

// Bot Admin Management Functions
const loadBotAdmins = async () => {
  loadingBotAdmins.value = true
  try {
    const response = await fetch('https://maddeth.com/api/user/admins', {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const data = await response.json()
    botAdmins.value = data.admins || []
  } catch (err) {
    error.value = `Failed to load bot admins: ${err.message}`
  } finally {
    loadingBotAdmins.value = false
  }
}

const updateBotAdmin = async (username, isAdmin) => {
  try {
    const response = await fetch(`https://maddeth.com/api/user/admin/${username}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ isAdmin })
    })
    
    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }
    
    await loadBotAdmins()
    error.value = null
  } catch (err) {
    error.value = `Failed to update bot admin: ${err.message}`
  }
}

// Bot Moderator management
const loadBotModerators = async () => {
  loadingBotModerators.value = true
  try {
    const response = await fetch('https://maddeth.com/api/user/moderators', {
      headers: { 'Authorization': `Bearer ${props.session.access_token}` }
    })
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
    const data = await response.json()
    botModerators.value = data.moderators || []
  } catch (err) {
    error.value = `Failed to load bot moderators: ${err.message}`
  } finally {
    loadingBotModerators.value = false
  }
}

const updateBotModerator = async (username, isModerator) => {
  try {
    const response = await fetch(`https://maddeth.com/api/user/moderator/${username}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ isModerator })
    })
    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }
    await loadBotModerators()
    error.value = null
  } catch (err) {
    error.value = `Failed to update bot moderator: ${err.message}`
  }
}

const addBotModerator = async () => {
  if (!newModUsername.value.trim()) {
    error.value = 'Please enter a username'
    return
  }
  await updateBotModerator(newModUsername.value.trim(), true)
  if (!error.value) {
    newModUsername.value = ''
    showAddModForm.value = false
  }
}

const removeBotModerator = async (username) => {
  if (!confirm(`Remove bot moderator privileges from ${username}?`)) return
  await updateBotModerator(username, false)
}

const addBotAdmin = async () => {
  if (!newAdminUsername.value.trim()) {
    error.value = 'Please enter a username'
    return
  }
  
  await updateBotAdmin(newAdminUsername.value.trim(), true)
  if (!error.value) {
    newAdminUsername.value = ''
    showAddAdminForm.value = false
  }
}

const removeBotAdmin = async (username) => {
  if (!confirm(`Remove bot admin privileges from ${username}?`)) return
  await updateBotAdmin(username, false)
}

// Stats Detail Functions
const showStatDetails = async (statType) => {
  showStatsModal.value = true
  loadingModalData.value = true
  modalData.value = []
  
  try {
    let endpoint = ''
    
    switch (statType) {
      case 'totalUsers':
        modalTitle.value = 'All Users'
        endpoint = '/api/user/stats/users'
        break
      case 'moderators':
        modalTitle.value = 'Moderators'
        endpoint = '/api/user/stats/moderators'
        break
      case 'subscribers':
        modalTitle.value = 'Subscribers'
        endpoint = '/api/user/stats/subscribers'
        break
      case 'registeredUsers':
        modalTitle.value = 'Registered Users (With Supabase Account)'
        endpoint = '/api/user/stats/registered'
        break
      case 'activeWeekly':
        modalTitle.value = 'Active This Week'
        endpoint = '/api/user/stats/active-weekly'
        break
      default:
        throw new Error('Unknown stat type')
    }
    
    const response = await fetch(`https://maddeth.com${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const data = await response.json()
    modalData.value = data.users || []
    
  } catch (err) {
    error.value = `Failed to load ${modalTitle.value.toLowerCase()}: ${err.message}`
    showStatsModal.value = false
  } finally {
    loadingModalData.value = false
  }
}

const closeStatsModal = () => {
  showStatsModal.value = false
  modalTitle.value = ''
  modalData.value = []
}

// Alerts Management Functions
const loadAlerts = async () => {
  loadingAlerts.value = true
  try {
    const response = await fetch('https://maddeth.com/api/alerts', {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const data = await response.json()
    // Convert object to array for easier display
    alerts.value = Object.entries(data).map(([event_title, config]) => ({
      event_title,
      ...config
    }))
  } catch (err) {
    error.value = `Failed to load alerts: ${err.message}`
  } finally {
    loadingAlerts.value = false
  }
}

const saveAlert = async () => {
  try {
    if (!alertForm.value.event_title || !alertForm.value.audio_url) {
      error.value = 'Event title and audio URL are required'
      return
    }

    let response
    if (editingAlert.value) {
      // Update existing alert
      response = await fetch(`https://maddeth.com/api/alerts/${encodeURIComponent(editingAlert.value.event_title)}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${props.session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          audio_url: alertForm.value.audio_url,
          gif_url: alertForm.value.gif_url,
          duration_ms: alertForm.value.duration_ms
        })
      })
    } else {
      // Create new alert
      response = await fetch('https://maddeth.com/api/alerts', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${props.session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(alertForm.value)
      })
    }

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    // Reload alerts list
    await loadAlerts()
    resetAlertForm()
  } catch (err) {
    error.value = `Failed to save alert: ${err.message}`
  }
}

const editAlert = (alert) => {
  editingAlert.value = alert
  alertForm.value = {
    event_title: alert.event_title,
    audio_url: alert.audio || '',
    gif_url: alert.gifUrl || '',
    duration_ms: alert.duration || 5000
  }
  showAlertForm.value = true
}

const deleteAlert = async (eventTitle) => {
  if (!confirm('Are you sure you want to delete this alert?')) return
  
  try {
    const response = await fetch(`https://maddeth.com/api/alerts/${encodeURIComponent(eventTitle)}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    // Reload alerts list
    await loadAlerts()
  } catch (err) {
    error.value = `Failed to delete alert: ${err.message}`
  }
}

const resetAlertForm = () => {
  showAlertForm.value = false
  editingAlert.value = null
  alertForm.value = {
    event_title: '',
    audio_url: '',
    gif_url: '',
    duration_ms: 5000
  }
}

// Auto-Shoutouts Management Functions
const loadShoutouts = async () => {
  loadingShoutouts.value = true
  try {
    const response = await fetch('https://maddeth.com/api/shoutouts/auto-shoutouts', {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const data = await response.json()
    shoutouts.value = data.users || []
  } catch (err) {
    error.value = `Failed to load auto-shoutouts: ${err.message}`
  } finally {
    loadingShoutouts.value = false
  }
}

const saveShoutout = async () => {
  try {
    if (!shoutoutForm.value.username) {
      error.value = 'Username is required'
      return
    }

    const response = await fetch('https://maddeth.com/api/shoutouts/auto-shoutouts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(shoutoutForm.value)
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    await loadShoutouts()
    resetShoutoutForm()
  } catch (err) {
    error.value = `Failed to add shoutout user: ${err.message}`
  }
}

const deleteShoutout = async (userId) => {
  if (!confirm('Are you sure you want to remove this user from auto-shoutouts?')) return

  try {
    const response = await fetch(`https://maddeth.com/api/shoutouts/auto-shoutouts/${userId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    await loadShoutouts()
  } catch (err) {
    error.value = `Failed to remove shoutout user: ${err.message}`
  }
}

const resetShoutoutForm = () => {
  showShoutoutForm.value = false
  shoutoutForm.value = {
    username: ''
  }
}

// Quotes Management Functions
const loadQuotes = async (page = null) => {
  loadingQuotes.value = true
  foundQuote.value = null
  try {
    if (page !== null) {
      quotesPage.value = page
    }

    const params = new URLSearchParams()
    params.set('page', String(quotesPage.value))
    params.set('limit', String(quotesLimit.value))
    if (quotesSearch.value) {
      params.set('search', quotesSearch.value)
    }

    const response = await fetch(`https://maddeth.com/api/quotes?${params.toString()}`, {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const data = await response.json()
    quotes.value = data.quotes || []
    quotesTotal.value = data.total || 0
    quotesTotalPages.value = data.totalPages || 0
  } catch (err) {
    error.value = `Failed to load quotes: ${err.message}`
  } finally {
    loadingQuotes.value = false
  }
}

const searchQuotes = () => {
  quotesSearch.value = quotesSearchInput.value.trim()
  quotesPage.value = 1
  loadQuotes()
}

const clearQuoteSearch = () => {
  quotesSearchInput.value = ''
  quotesSearch.value = ''
  quoteIdSearch.value = ''
  foundQuote.value = null
  quotesPage.value = 1
  loadQuotes()
}

const nextQuotePage = () => {
  if (quotesPage.value < quotesTotalPages.value) {
    loadQuotes(quotesPage.value + 1)
  }
}

const prevQuotePage = () => {
  if (quotesPage.value > 1) {
    loadQuotes(quotesPage.value - 1)
  }
}

const searchQuoteById = async () => {
  if (!quoteIdSearch.value.trim()) return
  searchingQuoteById.value = true
  foundQuote.value = null
  try {
    const response = await fetch(`https://maddeth.com/api/quotes/${quoteIdSearch.value.trim()}`, {
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })
    if (response.ok) {
      foundQuote.value = await response.json()
    } else if (response.status === 404) {
      error.value = `Quote #${quoteIdSearch.value.trim()} not found`
    } else {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
  } catch (err) {
    error.value = `Failed to find quote: ${err.message}`
  } finally {
    searchingQuoteById.value = false
  }
}

const saveQuote = async () => {
  try {
    if (!quoteForm.value.quote_text) {
      error.value = 'Quote text is required'
      return
    }

    let response
    if (editingQuote.value) {
      response = await fetch(`https://maddeth.com/api/quotes/${editingQuote.value.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${props.session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(quoteForm.value)
      })
    } else {
      response = await fetch('https://maddeth.com/api/quotes', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${props.session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(quoteForm.value)
      })
    }

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    await loadQuotes()
    resetQuoteForm()
  } catch (err) {
    error.value = `Failed to save quote: ${err.message}`
  }
}

const editQuote = (quote) => {
  editingQuote.value = quote
  quoteForm.value = {
    quote_text: quote.quote_text,
    quoted_by: quote.quoted_by || ''
  }
  showQuoteForm.value = true
}

const deleteQuote = async (quoteId) => {
  if (!confirm('Are you sure you want to delete this quote?')) return

  try {
    const response = await fetch(`https://maddeth.com/api/quotes/${quoteId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${props.session.access_token}`
      }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
    }

    await loadQuotes()
  } catch (err) {
    error.value = `Failed to delete quote: ${err.message}`
  }
}

const resetQuoteForm = () => {
  showQuoteForm.value = false
  editingQuote.value = null
  quoteForm.value = {
    quote_text: '',
    quoted_by: ''
  }
}
</script>

<template>
  <div class="moderator-page">
    <div class="container">
      <div class="page-header">
        <h1>🛡️ Moderator Panel</h1>
        <p>Welcome to the moderator dashboard. Manage bot settings and view channel statistics.</p>
      </div>

      <!-- Loading State -->
      <div v-if="roleLoading" class="loading-container">
        <div class="loading">Loading user information...</div>
      </div>

      <!-- Access Denied -->
      <div v-if="userRole && !userRole.needsVisit && !isModerator" class="access-denied">
        <h2>🚫 Access Denied</h2>
        <p>This page is only accessible to channel moderators.</p>
        <p>If you believe this is an error, please contact the streamer.</p>
        <router-link to="/" class="button secondary">Back to Home</router-link>
      </div>

      <!-- Need to Visit Stream -->
      <div v-if="userRole?.needsVisit" class="need-visit">
        <h2>👋 Welcome!</h2>
        <p>You need to visit the Twitch stream chat at least once to complete your profile setup.</p>
        <p>After chatting, refresh this page to see your updated privileges.</p>
        <div class="actions">
          <a href="https://twitch.tv/maddeth" target="_blank" class="button">Visit Stream</a>
          <button @click="loadUserRole" class="button secondary">Refresh</button>
        </div>
      </div>
      
      <!-- Moderator Status Not Synced -->
      <div v-if="userRole && !userRole.needsVisit && !isModerator && userRole.username" class="need-sync">
        <h2>🔄 Sync Required</h2>
        <p>If you've recently been made a moderator on Twitch, click the button below to sync your status.</p>
        <button @click="refreshModeratorStatus" class="button">Sync Moderator Status</button>
      </div>

      <!-- Moderator Content -->
      <div v-if="isModerator" class="moderator-content">
        
        <!-- Action Buttons -->
        <div class="action-bar">
          <button @click="refreshData" class="button" :disabled="loadingStats || loadingModerators">
            {{ (loadingStats || loadingModerators) ? 'Refreshing...' : 'Refresh Data' }}
          </button>
        </div>

        <!-- Error Display -->
        <div v-if="error" class="error-message">
          <p>{{ error }}</p>
          <button @click="error = null" class="close-error">×</button>
        </div>

        <!-- Tab Navigation -->
        <div class="tab-navigation">
          <button 
            v-for="tab in availableTabs" 
            :key="tab.id"
            @click="setActiveTab(tab.id)"
            class="tab-button"
            :class="{ active: activeTab === tab.id }"
          >
            <span class="tab-icon">{{ tab.icon }}</span>
            <span class="tab-label">{{ tab.label }}</span>
          </button>
        </div>

        <!-- Tab Content -->
        <div class="tab-content">
          
          <!-- Overview Tab -->
          <div v-if="activeTab === 'overview'" class="tab-panel">
            <!-- Statistics -->
            <div class="content-section">
              <h2>📊 Bot Statistics</h2>
              <div v-if="loadingStats" class="loading">Loading statistics...</div>
              <div v-else-if="stats" class="stats-grid">
                <div class="stat-card clickable" @click="showStatDetails('totalUsers')">
                  <h3>Total Users</h3>
                  <div class="stat-number">{{ stats.totalUsers.toLocaleString() }}</div>
                  <div class="stat-hint">Click to view</div>
                </div>
                <div class="stat-card clickable" @click="showStatDetails('moderators')">
                  <h3>Moderators</h3>
                  <div class="stat-number">{{ stats.moderators.toLocaleString() }}</div>
                  <div class="stat-hint">Click to view</div>
                </div>
                <div class="stat-card clickable" @click="showStatDetails('subscribers')">
                  <h3>Subscribers</h3>
                  <div class="stat-number">{{ stats.subscribers.toLocaleString() }}</div>
                  <div class="stat-hint">Click to view</div>
                </div>
                <div class="stat-card clickable" @click="showStatDetails('registeredUsers')">
                  <h3>Registered Users</h3>
                  <div class="stat-number">{{ stats.registeredUsers.toLocaleString() }}</div>
                  <div class="stat-hint">Click to view</div>
                </div>
                <div class="stat-card clickable" @click="showStatDetails('activeWeekly')">
                  <h3>Active This Week</h3>
                  <div class="stat-number">{{ stats.activeWeekly.toLocaleString() }}</div>
                  <div class="stat-hint">Click to view</div>
                </div>
              </div>
            </div>

            <!-- Moderators List -->
            <div class="content-section">
              <h2>👥 Current Moderators</h2>
              <div v-if="loadingModerators" class="loading">Loading moderators...</div>
              <div v-else-if="moderators.length > 0" class="moderators-list">
                <div v-for="mod in moderators" :key="mod.username" class="moderator-card" :class="{ 'broadcaster': mod.twitchUserId === '30758517' }">
                  <div class="mod-info">
                    <strong>{{ mod.displayName || mod.username }}</strong>
                    <small>@{{ mod.username }}</small>
                    <div class="mod-badges">
                      <span v-if="mod.twitchUserId === '30758517'" class="badge broadcaster">📺 BROADCASTER</span>
                      <span v-else class="badge moderator">🛡️ MODERATOR</span>
                    </div>
                  </div>
                  <div class="mod-details">
                    <span class="mod-since">Since: {{ formatDate(mod.moderatorSince) }}</span>
                    <span class="last-seen">Last seen: {{ formatDate(mod.lastSeen) }}</span>
                  </div>
                </div>
              </div>
              <div v-else class="no-moderators">
                <p>No moderators found in the database.</p>
              </div>
            </div>
          </div>

          <!-- Commands Tab -->
          <div v-if="activeTab === 'commands'" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>🤖 Custom Commands</h2>
                <button @click="showCommandForm = !showCommandForm" class="button">
                  {{ showCommandForm ? 'Cancel' : 'Add Command' }}
                </button>
              </div>

              <!-- Command Form -->
              <div v-if="showCommandForm" class="command-form">
                <h3>{{ editingCommand ? 'Edit Command' : 'New Command' }}</h3>
                <div class="form-row">
                  <div class="form-group">
                    <label for="trigger_type">Trigger Type</label>
                    <select id="trigger_type" v-model="commandForm.trigger_type" class="form-input">
                      <option value="exact">Exact Match (!command)</option>
                      <option value="contains">Contains Word</option>
                      <option value="regex">Regular Expression</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="trigger">
                      {{ commandForm.trigger_type === 'exact' ? 'Command Trigger' :
                         commandForm.trigger_type === 'contains' ? 'Word/Phrase to Match' :
                         'Regex Pattern' }}
                    </label>
                    <input 
                      id="trigger"
                      v-model="commandForm.trigger" 
                      type="text" 
                      :placeholder="commandForm.trigger_type === 'exact' ? '!example' :
                                   commandForm.trigger_type === 'contains' ? 'poggers' :
                                   '^(hi|hello|hey)'"
                      class="form-input"
                    >
                    <small v-if="commandForm.trigger_type === 'contains'" class="help-text">
                      Triggers when message contains this word/phrase anywhere
                    </small>
                    <small v-if="commandForm.trigger_type === 'regex'" class="help-text">
                      Advanced: Use regex patterns for complex matching
                    </small>
                  </div>
                </div>
                <div class="form-group">
                  <label for="response">Text Response (Optional)</label>
                  <textarea 
                    id="response"
                    v-model="commandForm.response" 
                    placeholder="Command response... Use {user} for username (leave empty for audio-only)"
                    class="form-input"
                    rows="3"
                  ></textarea>
                </div>
                <div class="form-group">
                  <label for="audio_url">Audio File URL (Optional)</label>
                  <input 
                    id="audio_url"
                    v-model="commandForm.audio_url" 
                    type="url" 
                    placeholder="https://example.com/audio.mp3"
                    class="form-input"
                  >
                  <small class="help-text">
                    Link to an audio file (MP3, WAV, etc.) to play when command triggers
                  </small>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label for="cooldown">Cooldown (seconds)</label>
                    <input 
                      id="cooldown"
                      v-model.number="commandForm.cooldown" 
                      type="number" 
                      min="0"
                      class="form-input"
                    >
                  </div>
                  <div class="form-group">
                    <label for="egg_cost">Egg Cost (Optional)</label>
                    <input 
                      id="egg_cost"
                      v-model.number="commandForm.egg_cost" 
                      type="number" 
                      min="0"
                      placeholder="0"
                      class="form-input"
                    >
                    <small class="help-text">
                      Users must spend this many eggs to trigger the command (0 = free)
                    </small>
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label for="permission">Permission Level</label>
                    <select id="permission" v-model="commandForm.permission" class="form-input">
                      <option value="everyone">Everyone</option>
                      <option value="subscriber">Subscribers</option>
                      <option value="vip">VIP</option>
                      <option value="moderator">Moderators</option>
                    </select>
                  </div>
                </div>
                <div class="form-actions">
                  <button @click="saveCommand" class="button">
                    {{ editingCommand ? 'Update' : 'Create' }} Command
                  </button>
                  <button @click="resetCommandForm" class="button secondary">Cancel</button>
                </div>
              </div>

              <!-- Commands List -->
              <div v-if="loadingCommands" class="loading">Loading commands...</div>
              <div v-else-if="commands.length > 0" class="commands-list">
                <div v-for="cmd in commands" :key="cmd.id" class="command-card">
                  <div class="command-info">
                    <div class="command-trigger">
                      <span v-if="cmd.trigger_type === 'contains'" class="trigger-type">[Contains]</span>
                      <span v-else-if="cmd.trigger_type === 'regex'" class="trigger-type">[Regex]</span>
                      {{ cmd.trigger }}
                    </div>
                    <div class="command-response">
                      {{ cmd.response || (cmd.audio_url ? '(Audio only)' : '(No response)') }}
                    </div>
                    <div class="command-meta">
                      <span>💿 {{ cmd.cooldown }}s cooldown</span>
                      <span>🔒 {{ cmd.permission }}</span>
                      <span v-if="cmd.audio_url" title="Has audio file">🔊 Audio</span>
                      <span v-if="cmd.egg_cost > 0" title="Costs eggs to use">🥚 {{ cmd.egg_cost }} eggs</span>
                    </div>
                  </div>
                  <div class="command-actions">
                    <button @click="editCommand(cmd)" class="icon-button edit">✏️</button>
                    <button @click="deleteCommand(cmd.id)" class="icon-button delete">🗑️</button>
                  </div>
                </div>
              </div>
              <div v-else class="no-commands">
                <p>No custom commands yet. Click "Add Command" to create one!</p>
              </div>
            </div>
          </div>

          <!-- Auto-Shoutouts Tab -->
          <div v-if="activeTab === 'shoutouts'" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>📢 Auto-Shoutouts</h2>
                <button @click="showShoutoutForm = !showShoutoutForm" class="button">
                  {{ showShoutoutForm ? 'Cancel' : 'Add User' }}
                </button>
              </div>
              <p class="section-description">Users in this list will automatically receive a shoutout when they chat (once per stream, only when live).</p>

              <!-- Shoutout Form -->
              <div v-if="showShoutoutForm" class="shoutout-form">
                <h3>Add User to Auto-Shoutout</h3>
                <div class="form-group">
                  <label for="shoutoutUsername">Twitch Username</label>
                  <input
                    id="shoutoutUsername"
                    v-model="shoutoutForm.username"
                    type="text"
                    placeholder="e.g., retrodadson"
                    class="form-input"
                    @keyup.enter="saveShoutout"
                  >
                  <small class="help-text">The user ID and display name will be looked up automatically</small>
                </div>
                <div class="form-actions">
                  <button @click="saveShoutout" class="button">Add User</button>
                  <button @click="resetShoutoutForm" class="button secondary">Cancel</button>
                </div>
              </div>

              <!-- Shoutouts List -->
              <div v-if="loadingShoutouts" class="loading">Loading auto-shoutouts...</div>
              <div v-else-if="shoutouts.length > 0" class="shoutouts-list">
                <div v-for="user in shoutouts" :key="user.user_id" class="shoutout-card">
                  <div class="shoutout-info">
                    <div class="shoutout-name">{{ user.display_name || user.username }}</div>
                    <div class="shoutout-username">@{{ user.username }}</div>
                    <div class="shoutout-meta">
                      <span>ID: {{ user.user_id }}</span>
                      <span v-if="user.added_at">Added: {{ formatDate(user.added_at) }}</span>
                    </div>
                  </div>
                  <div class="shoutout-actions">
                    <button @click="deleteShoutout(user.user_id)" class="icon-button delete">🗑️</button>
                  </div>
                </div>
              </div>
              <div v-else class="no-shoutouts">
                <p>No users in auto-shoutout list. Click "Add User" to add one!</p>
              </div>
            </div>
          </div>

          <!-- Quotes Tab -->
          <div v-if="activeTab === 'quotes'" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>💬 Quotes</h2>
                <button @click="showQuoteForm = !showQuoteForm" class="button">
                  {{ showQuoteForm ? 'Cancel' : 'Add Quote' }}
                </button>
              </div>

              <!-- Quote Form -->
              <div v-if="showQuoteForm" class="quote-form">
                <h3>{{ editingQuote ? 'Edit Quote' : 'New Quote' }}</h3>
                <div class="form-group">
                  <label for="quoteText">Quote Text</label>
                  <textarea
                    id="quoteText"
                    v-model="quoteForm.quote_text"
                    placeholder="Enter the quote..."
                    class="form-input"
                    rows="3"
                  ></textarea>
                </div>
                <div class="form-group">
                  <label for="quotedBy">Quoted By (Optional)</label>
                  <input
                    id="quotedBy"
                    v-model="quoteForm.quoted_by"
                    type="text"
                    placeholder="Who said this?"
                    class="form-input"
                  >
                </div>
                <div class="form-actions">
                  <button @click="saveQuote" class="button">
                    {{ editingQuote ? 'Update' : 'Create' }} Quote
                  </button>
                  <button @click="resetQuoteForm" class="button secondary">Cancel</button>
                </div>
              </div>

              <!-- Quote Search Controls -->
              <div class="quote-search-bar">
                <div class="quote-search-group">
                  <input
                    v-model="quotesSearchInput"
                    type="text"
                    placeholder="Search quotes..."
                    class="form-input quote-search-input"
                    @keyup.enter="searchQuotes"
                  >
                  <button @click="searchQuotes" class="button">Search</button>
                  <button @click="clearQuoteSearch" class="button secondary">Clear</button>
                </div>
                <div class="quote-search-group">
                  <input
                    v-model="quoteIdSearch"
                    type="number"
                    placeholder="Quote #"
                    class="form-input quote-id-input"
                    @keyup.enter="searchQuoteById"
                  >
                  <button @click="searchQuoteById" class="button" :disabled="searchingQuoteById">
                    {{ searchingQuoteById ? '...' : 'Find' }}
                  </button>
                </div>
              </div>

              <!-- Found quote by ID -->
              <div v-if="foundQuote" class="quotes-list">
                <div :key="foundQuote.id" class="quote-card">
                  <div class="quote-info">
                    <div class="quote-number">#{{ foundQuote.id }}</div>
                    <div class="quote-text">"{{ foundQuote.quote_text }}"</div>
                    <div class="quote-meta">
                      <span v-if="foundQuote.quoted_by">- {{ foundQuote.quoted_by }}</span>
                      <span v-if="foundQuote.date_said">{{ formatDate(foundQuote.date_said) }}</span>
                    </div>
                  </div>
                  <div class="quote-actions">
                    <button @click="editQuote(foundQuote)" class="icon-button edit">✏️</button>
                    <button @click="deleteQuote(foundQuote.id)" class="icon-button delete">🗑️</button>
                  </div>
                </div>
              </div>

              <!-- Quotes List (normal paginated view) -->
              <div v-else>
                <div v-if="loadingQuotes" class="loading">Loading quotes...</div>
                <div v-else-if="quotes.length > 0" class="quotes-list">
                  <div v-for="quote in quotes" :key="quote.id" class="quote-card">
                    <div class="quote-info">
                      <div class="quote-number">#{{ quote.id }}</div>
                      <div class="quote-text">"{{ quote.quote_text }}"</div>
                      <div class="quote-meta">
                        <span v-if="quote.quoted_by">- {{ quote.quoted_by }}</span>
                        <span v-if="quote.date_said">{{ formatDate(quote.date_said) }}</span>
                      </div>
                    </div>
                    <div class="quote-actions">
                      <button @click="editQuote(quote)" class="icon-button edit">✏️</button>
                      <button @click="deleteQuote(quote.id)" class="icon-button delete">🗑️</button>
                    </div>
                  </div>
                </div>
                <div v-else class="no-quotes">
                  <p>No quotes found{{ quotesSearch ? ' matching your search' : '' }}.</p>
                </div>

                <!-- Pagination -->
                <div v-if="quotesTotalPages > 1 && !foundQuote" class="quote-pagination">
                  <button @click="prevQuotePage" class="button" :disabled="quotesPage <= 1">
                    &larr; Prev
                  </button>
                  <span class="quote-pagination-info">
                    Page {{ quotesPage }} of {{ quotesTotalPages }} ({{ quotesTotal }} quotes)
                  </span>
                  <button @click="nextQuotePage" class="button" :disabled="quotesPage >= quotesTotalPages">
                    Next &rarr;
                  </button>
                </div>
                <div v-else-if="quotesTotal > 0 && !foundQuote" class="quote-pagination-info">
                  {{ quotesTotal }} quote{{ quotesTotal === 1 ? '' : 's' }} total
                </div>
              </div>
            </div>
          </div>

          <!-- Users Tab (Superadmin Only) -->
          <div v-if="activeTab === 'users' && isSuperAdmin" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>👑 Bot Admin Management</h2>
                <button @click="showAddAdminForm = !showAddAdminForm" class="button">
                  {{ showAddAdminForm ? 'Cancel' : 'Add Bot Admin' }}
                </button>
              </div>
              
              <!-- Add Admin Form -->
              <div v-if="showAddAdminForm" class="admin-form">
                <div class="form-group">
                  <label for="newAdmin">Username</label>
                  <input 
                    id="newAdmin"
                    v-model="newAdminUsername" 
                    type="text" 
                    placeholder="Enter Twitch username"
                    class="form-input"
                    @keyup.enter="addBotAdmin"
                  >
                </div>
                <button @click="addBotAdmin" class="button">Grant Bot Admin</button>
              </div>
              
              <!-- Bot Admins List -->
              <div v-if="loadingBotAdmins" class="loading">Loading bot admins...</div>
              <div v-else-if="botAdmins.length > 0" class="admins-list">
                <div v-for="admin in botAdmins" :key="admin.username" class="admin-card">
                  <div class="admin-info">
                    <strong>{{ admin.display_name || admin.username }}</strong>
                    <small>@{{ admin.username }}</small>
                    <div class="admin-badges">
                      <span v-if="admin.is_superadmin" class="badge superadmin">SUPERADMIN</span>
                      <span v-if="admin.is_admin" class="badge admin">Bot Admin</span>
                      <span v-if="admin.is_moderator" class="badge moderator">Moderator</span>
                    </div>
                  </div>
                  <div class="admin-actions">
                    <button 
                      v-if="!admin.is_superadmin && admin.username !== userRole.username"
                      @click="removeBotAdmin(admin.username)" 
                      class="icon-button delete"
                    >
                      Remove Admin
                    </button>
                  </div>
                </div>
              </div>
              <div v-else class="no-admins">
                <p>No bot admins configured.</p>
              </div>
            </div>

            <!-- Bot Moderator Management Section -->
            <div class="content-section">
              <div class="section-header">
                <h2>🛡️ Bot Moderator Management</h2>
                <button @click="showAddModForm = !showAddModForm" class="button">
                  {{ showAddModForm ? 'Cancel' : 'Add Bot Moderator' }}
                </button>
              </div>
              
              <!-- Add Moderator Form -->
              <div v-if="showAddModForm" class="admin-form">
                <div class="form-group">
                  <label for="newMod">Username</label>
                  <input 
                    id="newMod"
                    v-model="newModUsername" 
                    type="text" 
                    placeholder="Enter Twitch username"
                    class="form-input"
                    @keyup.enter="addBotModerator"
                  >
                </div>
                <button @click="addBotModerator" class="button">Grant Bot Moderator</button>
              </div>
              
              <!-- Bot Moderators List -->
              <div v-if="loadingBotModerators" class="loading">Loading bot moderators...</div>
              <div v-else-if="botModerators.length > 0" class="admins-list">
                <div v-for="mod in botModerators" :key="mod.username" class="admin-card">
                  <div class="admin-info">
                    <strong>{{ mod.displayName || mod.username }}</strong>
                    <small>@{{ mod.username }}</small>
                    <div class="admin-badges">
                      <span class="badge moderator">Moderator</span>
                      <span v-if="mod.moderatorSince" class="badge">Since {{ formatDate(mod.moderatorSince) }}</span>
                    </div>
                  </div>
                  <div class="admin-actions">
                    <button 
                      v-if="mod.username !== userRole.username"
                      @click="removeBotModerator(mod.username)" 
                      class="icon-button delete"
                    >
                      Remove Moderator
                    </button>
                  </div>
                </div>
              </div>
              <div v-else class="no-admins">
                <p>No bot moderators configured.</p>
              </div>
            </div>
          </div>

          <!-- Alerts Tab (Superadmin Only) -->
          <div v-if="activeTab === 'alerts' && isSuperAdmin" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>🔔 Alert Configurations</h2>
                <button @click="showAlertForm = !showAlertForm" class="button">
                  {{ showAlertForm ? 'Cancel' : 'Add Alert' }}
                </button>
              </div>

              <!-- Alert Form -->
              <div v-if="showAlertForm" class="alert-form">
                <h3>{{ editingAlert ? 'Edit Alert' : 'New Alert' }}</h3>
                <div class="form-group">
                  <label for="eventTitle">Event Title</label>
                  <input 
                    id="eventTitle"
                    v-model="alertForm.event_title" 
                    type="text" 
                    placeholder="Shadow Colour"
                    class="form-input"
                    :disabled="editingAlert"
                  >
                  <small v-if="editingAlert" class="form-hint">Event title cannot be changed</small>
                </div>
                <div class="form-group">
                  <label for="audioUrl">Audio URL</label>
                  <input 
                    id="audioUrl"
                    v-model="alertForm.audio_url" 
                    type="url" 
                    placeholder="https://example.com/sound.mp3"
                    class="form-input"
                  >
                </div>
                <div class="form-group">
                  <label for="gifUrl">GIF URL (optional)</label>
                  <input 
                    id="gifUrl"
                    v-model="alertForm.gif_url" 
                    type="url" 
                    placeholder="https://media.giphy.com/media/..."
                    class="form-input"
                  >
                </div>
                <div class="form-group">
                  <label for="duration">Duration (milliseconds)</label>
                  <input 
                    id="duration"
                    v-model.number="alertForm.duration_ms" 
                    type="number" 
                    min="1000"
                    max="30000"
                    step="1000"
                    class="form-input"
                  >
                  <small class="form-hint">How long to display the GIF (1000 = 1 second)</small>
                </div>
                <div class="form-actions">
                  <button @click="saveAlert" class="button">
                    {{ editingAlert ? 'Update' : 'Create' }} Alert
                  </button>
                  <button @click="resetAlertForm" class="button secondary">Cancel</button>
                </div>
              </div>

              <!-- Alerts List -->
              <div v-if="loadingAlerts" class="loading">Loading alerts...</div>
              <div v-else-if="alerts.length > 0" class="alerts-list">
                <div v-for="alert in alerts" :key="alert.event_title" class="alert-card">
                  <div class="alert-info">
                    <div class="alert-title">{{ alert.event_title }}</div>
                    <div class="alert-details">
                      <div class="alert-audio">
                        <span class="label">🔊 Audio:</span>
                        <a :href="alert.audio" target="_blank" class="alert-link">{{ alert.audio.split('/').pop() }}</a>
                      </div>
                      <div v-if="alert.gifUrl" class="alert-gif">
                        <span class="label">🎬 GIF:</span>
                        <a :href="alert.gifUrl" target="_blank" class="alert-link">View GIF</a>
                      </div>
                      <div class="alert-duration">
                        <span class="label">⏱️ Duration:</span>
                        {{ (alert.duration / 1000).toFixed(1) }}s
                      </div>
                    </div>
                  </div>
                  <div class="alert-actions">
                    <button @click="editAlert(alert)" class="icon-button edit">✏️</button>
                    <button @click="deleteAlert(alert.event_title)" class="icon-button delete">🗑️</button>
                  </div>
                </div>
              </div>
              <div v-else class="no-alerts">
                <p>No alerts configured yet. Click "Add Alert" to create one!</p>
              </div>
            </div>
          </div>

          <!-- Spotify Tab (Bot Moderator) -->
          <div v-if="activeTab === 'spotify' && isBotModerator" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>🎵 Spotify Controls</h2>
              </div>

              <div v-if="loadingSpotify" class="loading">Loading Spotify settings...</div>

              <div v-else-if="!spotifyConfigured" class="no-alerts">
                <p>Spotify is not configured. Set <code>spotify.enabled = true</code> with credentials in <code>config.json</code>, then restart the bot.</p>
              </div>

              <div v-else>
                <div v-if="!spotifyAuthorized" class="spotify-status warning">
                  <p>Spotify is configured but not yet authorized. Visit the <a href="/spotify">Spotify page</a> to connect the broadcaster's account.</p>
                </div>

                <div class="spotify-toggle-row">
                  <div class="spotify-toggle-meta">
                    <div class="spotify-toggle-title">Song requests (<code>!sr</code>)</div>
                    <div class="spotify-toggle-desc">When off, the <code>!sr</code> command replies that requests are disabled.</div>
                  </div>
                  <label class="switch">
                    <input
                      type="checkbox"
                      :checked="spotifySettings.songRequestsEnabled"
                      @change="updateSpotifySetting('songRequestsEnabled', $event.target.checked)"
                    >
                    <span class="slider"></span>
                  </label>
                </div>

                <div class="spotify-toggle-row">
                  <div class="spotify-toggle-meta">
                    <div class="spotify-toggle-title">Now-playing overlay</div>
                    <div class="spotify-toggle-desc">When off, polling pauses and the <code>/spotify</code> overlay clears.</div>
                  </div>
                  <label class="switch">
                    <input
                      type="checkbox"
                      :checked="spotifySettings.overlayEnabled"
                      @change="updateSpotifySetting('overlayEnabled', $event.target.checked)"
                    >
                    <span class="slider"></span>
                  </label>
                </div>

                <div v-if="spotifyError" class="error-banner">{{ spotifyError }}</div>
              </div>
            </div>
          </div>

          <!-- Colours Tab (Bot Moderator) -->
          <div v-if="activeTab === 'colours' && isBotModerator" class="tab-panel">
            <div class="content-section">
              <div class="section-header">
                <h2>🎨 Colour Management</h2>
                <p class="section-description">Rename or delete colours in the database. Changes take effect immediately in chat.</p>
              </div>

              <!-- Search Bar -->
              <div class="quote-search-bar">
                <div class="quote-search-group">
                  <input
                    v-model="coloursSearchInput"
                    type="text"
                    placeholder="Search colours by name or hex..."
                    class="form-input quote-search-input"
                    @keyup.enter="searchColours"
                  >
                  <button @click="searchColours" class="button">Search</button>
                  <button @click="clearColoursSearch" class="button secondary">Clear</button>
                </div>
              </div>

              <!-- Edit Form -->
              <div v-if="showColourForm" class="command-form">
                <h3>Editing: {{ editingColour?.colourname }} (#{{ editingColour?.hex_value }})</h3>
                <div class="form-row">
                  <div class="form-group">
                    <label for="colourName">Colour Name</label>
                    <input
                      id="colourName"
                      v-model="colourForm.colour"
                      type="text"
                      placeholder="Enter new colour name"
                      class="form-input"
                    >
                  </div>
                  <div class="form-group">
                    <label for="colourHex">Hex Value</label>
                    <input
                      id="colourHex"
                      v-model="colourForm.hex"
                      type="text"
                      placeholder="FF5722"
                      class="form-input"
                      maxlength="6"
                    >
                  </div>
                </div>
                <div class="form-actions">
                  <button @click="saveColour" class="button">Save Changes</button>
                  <button @click="resetColourForm" class="button secondary">Cancel</button>
                </div>
              </div>

              <!-- Colours List -->
              <div v-if="loadingColours" class="loading">Loading colours...</div>
              <div v-else-if="colours.length > 0" class="colours-admin-list">
                <div v-for="colour in colours" :key="colour.id" class="colour-admin-card">
                  <div class="colour-admin-swatch" :style="{ backgroundColor: '#' + colour.hex_value }"></div>
                  <div class="colour-admin-info">
                    <div class="colour-admin-name">{{ colour.colourname }}</div>
                    <div class="colour-admin-hex">#{{ colour.hex_value }}</div>
                    <div class="colour-admin-author">by {{ colour.username }}</div>
                  </div>
                  <div class="colour-admin-actions">
                    <button @click="editColour(colour)" class="icon-button edit">✏️</button>
                    <button @click="deleteColour(colour.id)" class="icon-button delete">🗑️</button>
                  </div>
                </div>
              </div>
              <div v-else class="no-commands">
                <p v-if="coloursSearch">No colours found matching "{{ coloursSearch }}".</p>
                <p v-else>🔍 Search for a colour by name to edit or delete it.</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
    
    <!-- Stats Detail Modal -->
    <div v-if="showStatsModal" class="modal-overlay" @click="closeStatsModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>{{ modalTitle }}</h3>
          <button @click="closeStatsModal" class="modal-close">&times;</button>
        </div>
        
        <div class="modal-body">
          <div v-if="loadingModalData" class="loading">Loading...</div>
          <div v-else-if="modalData.length > 0" class="users-list">
            <div v-for="user in modalData" :key="user.username" class="user-item">
              <div class="user-info">
                <strong>{{ user.display_name || user.username }}</strong>
                <small>@{{ user.username }}</small>
                <div class="user-badges" v-if="user.is_superadmin || user.is_admin || user.is_moderator || user.is_vip || user.is_subscriber">
                  <span v-if="user.is_superadmin" class="badge superadmin">SUPERADMIN</span>
                  <span v-if="user.is_admin" class="badge admin">Bot Admin</span>
                  <span v-if="user.is_moderator" class="badge moderator">Moderator</span>
                  <span v-if="user.is_vip" class="badge vip">VIP</span>
                  <span v-if="user.is_subscriber" class="badge subscriber">Sub T{{ user.subscription_tier || '1' }}</span>
                </div>
              </div>
              <div class="user-details">
                <div class="user-dates">
                  <span v-if="user.last_seen">Last seen: {{ formatDate(user.last_seen) }}</span>
                  <span v-if="user.created_at">Joined: {{ formatDate(user.created_at) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="no-data">
            <p>No users found for this category.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.moderator-page {
  min-height: calc(100vh - 200px);
  padding: 2rem 0;
}

.page-header {
  text-align: center;
  margin-bottom: 2rem;
}

.page-header h1 {
  font-size: 2.5rem;
  margin-bottom: 0.5rem;
  color: #10b981;
}

.page-header p {
  color: #d1d5db;
  margin: 0;
}

.loading-container, .loading {
  text-align: center;
  padding: 2rem;
  color: #6b7280;
}

.access-denied, .need-visit {
  background: linear-gradient(135deg, #7f1d1d 0%, #991b1b 100%);
  border: 2px solid #ef4444;
  border-radius: 12px;
  padding: 2rem;
  text-align: center;
  margin: 2rem 0;
}

.need-visit {
  background: linear-gradient(135deg, #1e40af 0%, #2563eb 100%);
  border-color: #3b82f6;
}

.need-sync {
  background: linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%);
  border: 2px solid #a78bfa;
  border-radius: 12px;
  padding: 2rem;
  text-align: center;
  margin: 2rem 0;
}

.moderator-content {
  margin-top: 2rem;
}

.action-bar {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  margin-bottom: 2rem;
}

.button {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 500;
  transition: all 0.2s;
  white-space: nowrap;
  text-align: center;
  font-size: 1rem;
  line-height: 1.2;
  box-sizing: border-box;
  min-width: fit-content;
}

.button:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
}

.button.secondary {
  background: linear-gradient(135deg, #374151 0%, #4b5563 100%);
}

.button.secondary:hover {
  box-shadow: 0 4px 12px rgba(107, 114, 128, 0.3);
}

.button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.error-message {
  background: #fee2e2;
  border: 1px solid #fecaca;
  color: #991b1b;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  position: relative;
}

.close-error {
  position: absolute;
  top: 0.5rem;
  right: 1rem;
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #991b1b;
}

/* Tab Navigation */
.tab-navigation {
  display: flex;
  background: linear-gradient(135deg, #1f2937 0%, #374151 100%);
  border-radius: 12px;
  padding: 0.5rem;
  margin-bottom: 2rem;
  border: 1px solid #4b5563;
  overflow-x: auto;
  gap: 0.5rem;
}

.tab-button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  font-size: 0.95rem;
  font-weight: 500;
}

.tab-button:hover {
  background: rgba(16, 185, 129, 0.1);
  color: #d1d5db;
}

.tab-button.active {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
}

.tab-icon {
  font-size: 1.1rem;
}

.tab-label {
  display: block;
}

/* Tab Content */
.tab-content {
  min-height: 400px;
}

.tab-panel {
  animation: fadeIn 0.3s ease-in-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

.content-section {
  background: linear-gradient(135deg, #1f2937 0%, #374151 100%);
  border-radius: 12px;
  padding: 1.5rem;
  margin-bottom: 2rem;
  border: 1px solid #4b5563;
}

.content-section h2 {
  color: #10b981;
  margin-bottom: 1.5rem;
  font-size: 1.5rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
  max-width: 100%;
}

.stat-card {
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
  transition: all 0.2s;
}

.stat-card.clickable {
  cursor: pointer;
}

.stat-card.clickable:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
  border-color: rgba(16, 185, 129, 0.4);
}

.stat-card h3 {
  color: #d1d5db;
  font-size: 0.9rem;
  margin-bottom: 0.5rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.stat-number {
  font-size: 2rem;
  font-weight: bold;
  color: #10b981;
}

.stat-hint {
  font-size: 0.75rem;
  color: #6b7280;
  margin-top: 0.5rem;
  opacity: 0.8;
}

.moderators-list {
  display: grid;
  gap: 1rem;
}

.moderator-card {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.1);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.mod-info strong {
  color: #10b981;
  display: block;
}

.mod-info small {
  color: #9ca3af;
}

.mod-badges {
  margin-top: 0.5rem;
}

.badge {
  display: inline-block;
  padding: 0.2rem 0.6rem;
  border-radius: 12px;
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.badge.broadcaster {
  background: linear-gradient(135deg, #9333ea 0%, #7c3aed 100%);
  color: white;
  border: 1px solid #8b5cf6;
  box-shadow: 0 2px 4px rgba(147, 51, 234, 0.3);
}

.badge.moderator {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  border: 1px solid #34d399;
  box-shadow: 0 2px 4px rgba(16, 185, 129, 0.3);
}

.moderator-card.broadcaster {
  border: 2px solid #9333ea;
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.1) 0%, rgba(124, 58, 237, 0.05) 100%);
}

.moderator-card.broadcaster:hover {
  border-color: #8b5cf6;
  box-shadow: 0 4px 12px rgba(147, 51, 234, 0.2);
}

.mod-details {
  text-align: right;
  font-size: 0.8rem;
  color: #6b7280;
}

.mod-details span {
  display: block;
  margin: 0.2rem 0;
}

.no-moderators {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

.actions {
  margin-top: 1rem;
}

.actions .button {
  margin: 0 0.5rem;
}

/* Commands Section Styles */
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  gap: 1rem;
}

.command-form {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.command-form h3 {
  color: #10b981;
  margin-bottom: 1rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  color: #d1d5db;
  margin-bottom: 0.5rem;
  font-weight: 500;
}

.form-input {
  width: 100%;
  padding: 0.75rem;
  background: #1f2937;
  border: 1px solid #4b5563;
  border-radius: 6px;
  color: #f3f4f6;
  font-size: 1rem;
}

.form-input:focus {
  outline: none;
  border-color: #10b981;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.1);
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.form-actions {
  display: flex;
  gap: 1rem;
  margin-top: 1.5rem;
}

.commands-list {
  display: grid;
  gap: 1rem;
}

.command-card {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.1);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.command-info {
  flex: 1;
}

.command-trigger {
  color: #10b981;
  font-weight: bold;
  font-size: 1.1rem;
  margin-bottom: 0.25rem;
}

.command-response {
  color: #d1d5db;
  margin-bottom: 0.5rem;
}

.command-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #6b7280;
}

.command-actions {
  display: flex;
  gap: 0.5rem;
}

.icon-button {
  background: none;
  border: 1px solid transparent;
  padding: 0.5rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 1.2rem;
  transition: all 0.2s;
}

.icon-button.edit {
  border-color: #3b82f6;
  background: rgba(59, 130, 246, 0.1);
}

.icon-button.edit:hover {
  background: rgba(59, 130, 246, 0.2);
}

.icon-button.delete {
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
}

.icon-button.delete:hover {
  background: rgba(239, 68, 68, 0.2);
}

.no-commands {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

/* Bot Admin Styles */
.admin-form {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
  display: flex;
  gap: 1rem;
  align-items: flex-end;
}

.admin-form .form-group {
  flex: 1;
  margin-bottom: 0;
}

.admins-list {
  display: grid;
  gap: 1rem;
}

.admin-card {
  background: rgba(139, 92, 246, 0.05);
  border: 1px solid rgba(139, 92, 246, 0.2);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.admin-info strong {
  color: #a78bfa;
  display: block;
}

.admin-info small {
  color: #9ca3af;
}

.admin-badges {
  margin-top: 0.5rem;
  display: flex;
  gap: 0.5rem;
}

.badge.superadmin {
  background: rgba(251, 191, 36, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(251, 191, 36, 0.3);
}

.badge.admin {
  background: rgba(139, 92, 246, 0.2);
  color: #a78bfa;
  border: 1px solid rgba(139, 92, 246, 0.3);
}

.admin-actions .icon-button {
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
}

.no-admins {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: linear-gradient(135deg, #1f2937 0%, #374151 100%);
  border-radius: 12px;
  border: 1px solid #4b5563;
  max-width: 800px;
  width: 100%;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #4b5563;
}

.modal-header h3 {
  color: #10b981;
  margin: 0;
  font-size: 1.5rem;
}

.modal-close {
  background: none;
  border: none;
  color: #9ca3af;
  font-size: 2rem;
  cursor: pointer;
  padding: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s;
}

.modal-close:hover {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.users-list {
  display: grid;
  gap: 1rem;
  max-height: 400px;
  overflow-y: auto;
}

.user-item {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.1);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.user-info strong {
  color: #d1d5db;
  display: block;
}

.user-info small {
  color: #9ca3af;
}

.user-badges {
  margin-top: 0.5rem;
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.badge.vip {
  background: rgba(251, 191, 36, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(251, 191, 36, 0.3);
}

.badge.subscriber {
  background: rgba(59, 130, 246, 0.2);
  color: #3b82f6;
  border: 1px solid rgba(59, 130, 246, 0.3);
}

.user-details {
  text-align: right;
  font-size: 0.8rem;
  color: #6b7280;
}

.user-dates span {
  display: block;
  margin: 0.2rem 0;
}

.no-data {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

/* Alerts Section Styles */
.alert-form {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.alert-form h3 {
  color: #10b981;
  margin-bottom: 1rem;
}

.form-hint {
  display: block;
  color: #6b7280;
  font-size: 0.875rem;
  margin-top: 0.25rem;
  font-style: italic;
}

.alerts-list {
  display: grid;
  gap: 1rem;
}

.alert-card {
  background: rgba(239, 68, 68, 0.05);
  border: 1px solid rgba(239, 68, 68, 0.2);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.alert-info {
  flex: 1;
}

.alert-title {
  color: #ef4444;
  font-weight: bold;
  font-size: 1.1rem;
  margin-bottom: 0.5rem;
}

.alert-details {
  display: grid;
  gap: 0.25rem;
  font-size: 0.875rem;
}

.alert-details .label {
  color: #9ca3af;
  margin-right: 0.5rem;
}

.alert-link {
  color: #3b82f6;
  text-decoration: none;
}

.alert-link:hover {
  text-decoration: underline;
}

.alert-audio, .alert-gif, .alert-duration {
  color: #d1d5db;
}

.no-alerts {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

/* Trigger Type Styles */
.trigger-type {
  background: rgba(16, 185, 129, 0.2);
  color: #10b981;
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-right: 0.5rem;
}

.help-text {
  color: #6b7280;
  font-size: 0.75rem;
  margin-top: 0.25rem;
  display: block;
}

/* Auto-Shoutouts Styles */
.section-description {
  color: #9ca3af;
  font-size: 0.9rem;
  margin-bottom: 1.5rem;
}

.shoutout-form, .quote-form {
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.shoutout-form h3, .quote-form h3 {
  color: #10b981;
  margin-bottom: 1rem;
}

.shoutouts-list, .quotes-list {
  display: grid;
  gap: 1rem;
}

.shoutout-card {
  background: rgba(59, 130, 246, 0.05);
  border: 1px solid rgba(59, 130, 246, 0.2);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.shoutout-info {
  flex: 1;
}

.shoutout-name {
  color: #3b82f6;
  font-weight: bold;
  font-size: 1.1rem;
  margin-bottom: 0.25rem;
}

.shoutout-username {
  color: #9ca3af;
  font-size: 0.9rem;
  margin-bottom: 0.5rem;
}

.shoutout-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #6b7280;
}

.shoutout-actions {
  display: flex;
  gap: 0.5rem;
}

.no-shoutouts {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

/* Quotes Styles */
.quote-card {
  background: rgba(251, 191, 36, 0.05);
  border: 1px solid rgba(251, 191, 36, 0.2);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.quote-info {
  flex: 1;
}

.quote-number {
  color: #fbbf24;
  font-weight: bold;
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
}

.quote-text {
  color: #d1d5db;
  font-style: italic;
  font-size: 1.1rem;
  margin-bottom: 0.5rem;
  line-height: 1.5;
}

.quote-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #9ca3af;
}

.quote-actions {
  display: flex;
  gap: 0.5rem;
}

.no-quotes {
  text-align: center;
  color: #6b7280;
  padding: 2rem;
}

@media (max-width: 768px) {
  .container {
    padding: 0 0.5rem;
  }
  
  .page-header h1 {
    font-size: 2rem;
  }
  
  .tab-navigation {
    flex-wrap: wrap;
  }
  
  .tab-button {
    padding: 0.5rem 0.75rem;
    font-size: 0.9rem;
  }
  
  .tab-label {
    display: none;
  }
  
  .stats-grid {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  }
  
  .moderator-card, .command-card, .admin-card, .alert-card {
    flex-direction: column;
    align-items: flex-start;
  }
  
  .mod-details, .command-actions, .admin-actions, .alert-actions {
    margin-top: 0.5rem;
    text-align: left;
  }
  
  .section-header {
    flex-direction: column;
    gap: 1rem;
  }
  
  .form-row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .tab-navigation {
    padding: 0.25rem;
  }
  
  .tab-button {
    padding: 0.5rem;
    min-width: 3rem;
  }
}

/* Spotify toggle controls */
.spotify-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 1rem 1.25rem;
  margin-bottom: 0.75rem;
  background: rgba(31, 41, 55, 0.6);
  border: 1px solid #374151;
  border-radius: 0.5rem;
}

.spotify-toggle-meta {
  flex: 1;
  min-width: 0;
}

.spotify-toggle-title {
  font-weight: 600;
  color: #f3f4f6;
  margin-bottom: 0.25rem;
}

.spotify-toggle-desc {
  font-size: 0.875rem;
  color: #9ca3af;
}

.spotify-toggle-desc code,
.spotify-status code {
  background: rgba(0, 0, 0, 0.4);
  padding: 0.05rem 0.35rem;
  border-radius: 0.25rem;
  font-size: 0.85em;
}

.spotify-status {
  padding: 0.75rem 1rem;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
  border: 1px solid;
}

.spotify-status.warning {
  background: rgba(202, 138, 4, 0.12);
  border-color: rgba(202, 138, 4, 0.5);
  color: #fde68a;
}

.spotify-status a {
  color: #1db954;
  text-decoration: underline;
}

.error-banner {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  background: rgba(220, 38, 38, 0.15);
  border: 1px solid rgba(220, 38, 38, 0.5);
  border-radius: 0.5rem;
  color: #fecaca;
}

/* Toggle switch */
.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 28px;
  flex-shrink: 0;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.switch .slider {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background: #4b5563;
  transition: background 0.2s;
  border-radius: 999px;
}

.switch .slider::before {
  content: "";
  position: absolute;
  height: 22px;
  width: 22px;
  left: 3px;
  bottom: 3px;
  background: white;
  transition: transform 0.2s;
  border-radius: 50%;
}

.switch input:checked + .slider {
  background: #1db954;
}

.switch input:checked + .slider::before {
  transform: translateX(22px);
}

/* Quote search and pagination */
.quote-search-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.5rem;
  align-items: center;
}

.quote-search-group {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.quote-search-input {
  min-width: 250px;
}

.quote-id-input {
  width: 100px;
}

.quote-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
  margin-top: 1.5rem;
  flex-wrap: wrap;
}

.quote-pagination-info {
  color: #9ca3af;
  font-size: 0.9rem;
  text-align: center;
}

@media (max-width: 768px) {
  .quote-search-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .quote-search-group {
    width: 100%;
  }

  .quote-search-input {
    min-width: unset;
    flex: 1;
  }
}


/* Colours admin management */
.colours-admin-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
}

.colour-admin-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  background: rgba(55, 65, 81, 0.6);
  border: 1px solid rgba(75, 85, 99, 0.5);
  border-radius: 8px;
  padding: 1rem;
  transition: all 0.2s ease;
}

.colour-admin-card:hover {
  background: rgba(55, 65, 81, 0.8);
  border-color: rgba(16, 185, 129, 0.3);
}

.colour-admin-swatch {
  width: 50px;
  height: 50px;
  border-radius: 8px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  flex-shrink: 0;
}

.colour-admin-info {
  flex: 1;
  min-width: 0;
}

.colour-admin-name {
  color: #f3f4f6;
  font-size: 1rem;
  font-weight: 600;
  text-transform: capitalize;
}

.colour-admin-hex {
  color: #10b981;
  font-family: monospace;
  font-size: 0.9rem;
}

.colour-admin-author {
  color: #9ca3af;
  font-size: 0.8rem;
}

.colour-admin-actions {
  display: flex;
  gap: 0.5rem;
}

</style>