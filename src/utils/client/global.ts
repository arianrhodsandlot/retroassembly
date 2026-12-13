import { isBrowser } from 'es-toolkit'
import { setAssetsBase } from '../isomorphic/cdn.ts'

if (isBrowser()) {
  try {
    const assetsBase = document.querySelector<HTMLMetaElement>('meta[name="retroassembly-assets-base"]')?.content
    if (assetsBase) {
      setAssetsBase(assetsBase)
    }
  } catch {}

  try {
    if (navigator.webdriver) {
      delete globalThis.showOpenFilePicker
    }
  } catch {}
}
