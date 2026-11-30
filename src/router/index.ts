import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'
import { auth } from '@/auth'
import HomeView from '@/views/HomeView.vue'
import AuthView from '@/views/AuthView.vue'
import CompanyProfileView from '@/views/CompanyProfileView.vue'
import ReceiptsView from '@/views/ReceiptsView.vue'
import ReceiptDetailView from '@/views/ReceiptDetailView.vue'
import ReceiptForm from '@/components/ReceiptForm.vue'

// /belege/neu?typ=ankauf zeigt den Ankaufbeleg, alles andere den allgemeinen Eigenbeleg (UC-03, UC-04)
const receiptType = (route: RouteLocationNormalized) => ({
  type: route.query.typ === 'ankauf' ? 'ANKAUF' : 'ALLGEMEIN',
})

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/anmelden', name: 'login', component: AuthView, props: { mode: 'login' } },
    { path: '/registrieren', name: 'register', component: AuthView, props: { mode: 'register' } },
    {
      path: '/einstellungen/firma',
      name: 'company',
      component: CompanyProfileView,
      meta: { requiresAuth: true },
    },
    { path: '/belege', name: 'receipts', component: ReceiptsView, meta: { requiresAuth: true } },
    // Das Formular ist ohne Anmeldung erreichbar: Gäste erstellen dort ein PDF ohne Speichern
    { path: '/belege/neu', name: 'new-receipt', component: ReceiptForm, props: receiptType },
    {
      path: '/belege/:id',
      name: 'receipt',
      component: ReceiptDetailView,
      props: true,
      meta: { requiresAuth: true },
    },
    {
      path: '/belege/:id/bearbeiten',
      name: 'edit-receipt',
      component: ReceiptForm,
      props: (route) => ({ id: route.params.id }),
      meta: { requiresAuth: true },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

// UC-01, 2b: geschützte Seiten nur angemeldet; danach geht es zur gewünschten Seite zurück
router.beforeEach((to) => {
  if (to.meta.requiresAuth && !auth.session) {
    return { name: 'login', query: { weiter: to.fullPath } }
  }
  if (to.name === 'home' && auth.session) {
    return { name: 'receipts' } // nach dem Anmelden ist der Verlauf die Startansicht (UC-05)
  }
})

export default router
