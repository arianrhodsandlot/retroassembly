import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getArchiveEntryPath } from '#@/controllers/assets/install-assets.ts'
import { assetsVersion, getAssetUrl, getCoreCDNUrl, setAssetsBase } from '#@/utils/isomorphic/cdn.ts'

await describe('asset helpers', async () => {
  await it('strips the archive root directory and rejects unsafe paths', () => {
    assert.equal(getArchiveEntryPath('retroassembly-assets-main/platforms/icons/nes.png'), 'platforms/icons/nes.png')
    assert.equal(getArchiveEntryPath('retroassembly-assets-main/readme.md'), '')
    assert.equal(getArchiveEntryPath('retroassembly-assets-main/../evil.png'), '')
    assert.equal(getArchiveEntryPath('retroassembly-assets-main/platforms/../../evil.png'), '')
    assert.equal(getArchiveEntryPath('retroassembly-assets-main//platforms/nes.png'), '')
  })

  await it('switches between local and CDN urls', () => {
    setAssetsBase('')
    assert.match(getAssetUrl('platforms/icons/nes.png'), /^https:\/\/cdn\.jsdelivr\.net\//u)
    setAssetsBase('/assets/')
    assert.equal(getAssetUrl('platforms/icons/nes.png'), `/assets/platforms/icons/nes.png?v=${assetsVersion}`)
    assert.equal(getAssetUrl('/platforms/icons/nes.png'), `/assets/platforms/icons/nes.png?v=${assetsVersion}`)
    setAssetsBase('')
  })

  await it('keeps using the legacy CDN for cores when assets are not local', () => {
    assert.equal(
      getCoreCDNUrl('mgba'),
      'https://cdn.jsdelivr.net/gh/arianrhodsandlot/retroarch-emscripten-build@v1.22.2-1/retroarch/mgba_libretro.zip',
    )
    assert.equal(
      getCoreCDNUrl('mupen64plus_next'),
      'https://cdn.jsdelivr.net/npm/retroassembly-custom-cores@1.22.2-20260719172358/dist/cores/mupen64plus_next_libretro.zip',
    )
    assert.equal(getAssetUrl('cores/mgba_libretro.zip', getCoreCDNUrl('mgba')), getCoreCDNUrl('mgba'))
  })
})
