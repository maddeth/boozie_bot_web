import { createRouter, createWebHistory } from 'vue-router'
import Home from '../views/HomeView.vue'
import Colours from '../views/ColoursView.vue'
import Token from '../views/TokenView.vue'
import Alerts from '../views/AlertsView.vue'
import Moderator from '../views/ModeratorView.vue'
import Eggs from '../views/EggsView.vue'
import Spotify from '../views/SpotifyView.vue'
import EntranceSound from '../views/EntranceSoundView.vue'

const routes = [
  { path: '/', name: 'Home', component: Home },
  { path: '/colours', name: 'Colours', component: Colours },
  { path: '/token', name: 'Token', component: Token },
  { path: '/alerts', name: 'Alerts', component: Alerts },
  { path: '/moderator', name: 'Moderator', component: Moderator },
  { path: '/eggs', name: 'Eggs', component: Eggs },
  { path: '/spotify', name: 'Spotify', component: Spotify },
  { path: '/entrance-sound', name: 'EntranceSound', component: EntranceSound },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // Always scroll to top when navigating to a new page
    return { top: 0 }
  }
})

export default router
