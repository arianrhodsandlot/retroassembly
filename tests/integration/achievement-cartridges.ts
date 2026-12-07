// Tiny original cartridges. Each program increments one byte of work RAM in a loop.
export const cartridges = [
  { address: '0000', consoleId: 7, ext: 'nes', platform: 'nes' },
  { address: '0000', consoleId: 7, ext: 'nes', platform: 'famicom' },
  { address: 'c000', consoleId: 4, ext: 'gb', platform: 'gb' },
  { address: 'c000', consoleId: 6, ext: 'gbc', platform: 'gbc' },
  { address: '0000', consoleId: 5, ext: 'gba', platform: 'gba' },
  { address: '0000', consoleId: 1, ext: 'md', platform: 'genesis' },
  { address: '0000', consoleId: 1, ext: 'md', platform: 'megadrive' },
  { address: '0000', consoleId: 11, ext: 'sms', platform: 'sms' },
  { address: '0000', consoleId: 15, ext: 'gg', platform: 'gamegear' },
  { address: '0000', consoleId: 3, ext: 'sfc', platform: 'snes' },
  { address: '0000', consoleId: 3, ext: 'sfc', platform: 'sfc' },
]

export function makeCartridge(ext: string) {
  if (ext === 'nes') {
    const rom = Buffer.alloc(16 + 16_384 + 8192)
    rom.set([78, 69, 83, 26, 1, 1])
    rom.set([0xe6, 0, 0x4c, 0, 0x80], 16)
    rom.set([0, 128, 0, 128, 0, 128], 16 + 16_384 - 6)
    return rom
  }
  const rom = Buffer.alloc(32_768)
  switch (ext) {
    case 'gb':
    case 'gbc':
      rom.set([0xc3, 0x50, 1], 0x1_00) // JP $0150
      rom.set([0xce, 0xed, 0x66, 0x66], 0x1_04)
      rom[0x1_43] = ext === 'gbc' ? 0xc0 : 0
      for (let i = 0x1_34; i < 0x1_4d; i += 1) {
        rom[0x1_4d] -= rom[i] + 1
      }
      rom.set([0xf3, 0x21, 0, 0xc0, 0x34, 0x18, 0xfd], 0x1_50) // INC (HL) at $c000
      break

    case 'gba':
      rom.writeUInt32LE(0xea_00_00_2e, 0) // B $080000c0
      rom[0xb2] = 0x96
      // MOV r0,#0x03000000; ADD r1,r1,#1; STRB r1,[r0]; B back to ADD
      for (const [i, word] of [0xe3_a0_04_03, 0xe2_81_10_01, 0xe5_c0_10_00, 0xea_ff_ff_fc].entries()) {
        rom.writeUInt32LE(word, 0xc0 + 4 * i)
      }
      break

    case 'sms':
    case 'gg':
      rom.set([0xf3, 0x21, 0, 0xc0, 0x34, 0x18, 0xfd]) // Z80 INC (HL) at $c000
      rom.write('TMR SEGA', 0x7f_f0)
      rom[0x7f_ff] = ext === 'gg' ? 0x6c : 0x4c
      break

    case 'md':
      rom.writeUInt32BE(0xff_ff_fc, 0)
      rom.writeUInt32BE(0x2_00, 4)
      rom.write('SEGA MEGA DRIVE ', 0x1_00)
      rom.write('U', 0x1_f0)
      rom.set([0x52, 0x79, 0, 0xff, 0, 0, 0x60, 0xf8], 0x2_00) // ADDQ.W #1,$ff0000
      break

    case 'sfc':
      rom.set([0x78, 0xe6, 0, 0x80, 0xfc]) // SEI; INC $00; BRA back to INC
      rom.write('RETROASSEMBLY PROBE  ', 0x7f_c0)
      rom.set([0x20, 0, 5, 0, 1], 0x7f_d5) // LoROM, 32 KiB
      rom.writeUInt16LE(0xff_ff, 0x7f_dc)
      rom.writeUInt16LE(0x80_00, 0x7f_fc)
      break

    default:
      throw new Error(`Missing cartridge: ${ext}`)
  }
  return rom
}
