// Persistent browser for hands-on testing, one command per call.
//   node drive.cjs <session> open <url> <phone|desktop>
//   node drive.cjs <session> click "<visible text>" [nth]   |  tap <x> <y>  |  scroll <dy>
//   node drive.cjs <session> fill "<label or placeholder>" "<value>"  |  slide <x1> <y> <x2>  |  key <Key>
//   node drive.cjs <session> look   |  close
// Every command saves a screenshot of the current screen and prints its path.
const { chromium } = require('/home/garrett/code/concert_bot/node_modules/playwright')
const { spawn } = require('child_process'); const fs = require('fs'); const path = require('path')
const [, , id, cmd, ...a] = process.argv
const dir = path.join('/tmp/monsoon-lab', id); fs.mkdirSync(dir, { recursive: true })
const stateFile = path.join(dir, 'state.json')
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile)) : {}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  if (cmd === 'open') {
    const port = 9400 + [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 500, 7)
    const p = spawn('/opt/google/chrome/chrome', ['--headless=new', '--no-sandbox', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}/profile`, 'about:blank'], { detached: true, stdio: 'ignore' }); p.unref()
    Object.assign(state, { port, pid: p.pid, device: a[1] || 'desktop', n: 0 })
  }
  let b; for (let i = 0; i < 40 && !b; i++) { try { b = await chromium.connectOverCDP(`http://127.0.0.1:${state.port}`) } catch { await wait(250) } }
  if (!b) throw new Error('browser is not running; use open')
  if (cmd === 'close') { try { process.kill(-state.pid) } catch {} ; process.exit(0) }
  const pages = b.contexts()[0].pages(); const page = pages[pages.length - 1]
  await page.setViewportSize(state.device === 'phone' ? { width: 390, height: 844 } : { width: 1366, height: 820 })
  page.setDefaultTimeout(4000); let err = ''
  try {
    if (cmd === 'open') await page.goto(a[0])
    if (cmd === 'click') {
      const t = a[0]; const n = Number(a[1] || 0)
      const l = page.getByRole('button', { name: t }).or(page.getByRole('link', { name: t })).or(page.getByText(t)).filter({ visible: true })
      await l.nth(n).click()
    }
    if (cmd === 'tap') await page.mouse.click(+a[0], +a[1])
    if (cmd === 'scroll') { await page.mouse.move(state.device === 'phone' ? 195 : 683, 450); await page.mouse.wheel(0, +a[0]) }
    if (cmd === 'fill') await page.getByLabel(a[0]).or(page.getByPlaceholder(a[0])).first().fill(a[1])
    if (cmd === 'slide') { await page.mouse.move(+a[0], +a[1]); await page.mouse.down(); await page.mouse.move(+a[2], +a[1], { steps: 10 }); await page.mouse.up() }
    if (cmd === 'key') await page.keyboard.press(a[0])
  } catch (e) { err = 'ACTION FAILED: ' + e.message.split('\n')[0] }
  await wait(600)
  const shot = path.join(dir, `${String(state.n++).padStart(2, '0')}-${cmd}.png`); await page.screenshot({ path: shot })
  fs.writeFileSync(stateFile, JSON.stringify(state)); console.log(err || 'ok', shot, page.url()); process.exit(0)
})().catch((e) => { console.error(e.message); process.exit(1) })
