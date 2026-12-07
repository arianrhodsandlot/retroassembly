import { createInstance } from 'i18next'
import { createRoot } from 'react-dom/client'
import { initReactI18next } from 'react-i18next'
import en from '../../src/locales/en.json'
import { AchievementToasts } from '../../src/pages/library/components/emulator-portal/achievement-toasts.tsx'

async function mount() {
  await createInstance()
    .use(initReactI18next)
    .init({ lng: 'en', resources: { en: { translation: en } } })
  const canvas = document.querySelector('canvas')
  const root = document.querySelector('#notices')
  if (root && canvas) {
    createRoot(root).render(<AchievementToasts canvas={canvas} />)
  }
}
;(async () => {
  try {
    await mount()
  } catch (error) {
    console.error(error)
  }
})()
