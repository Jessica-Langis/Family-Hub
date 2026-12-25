#!/usr/bin/env node
// ── Keep private details out of the public repository ─────────────────
// The repository is public, so anything committed can be read by anyone.
// This fails (exit 1) if a file holds something that belongs only in
// .env, GitHub secrets or the Apps Script's Script Properties:
//   - email addresses (the family's, or any other real one)
//   - Google Calendar addresses (secret iCal links) and calendar IDs
//   - Apps Script web app addresses
//   - Google Sheets addresses
//   - API keys, phone numbers, precise map coordinates
//   - household words (names, places): listed one per line in the untracked
//     file .private-terms, or in the PRIVATE_TERMS secret on GitHub
// It also fails if the private folders (docs/private, docs/ux-audit) are
// tracked. With --dist it checks the built site instead of the source:
// run it after npm run build.
// Matches are printed masked, since GitHub's logs for a public repository
// are public too. Run: npm run check:private
//
// A line that genuinely needs one of these (an example address, say) can
// end with the comment  privacy-check: allow
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const RULES = [
  ['Google Calendar address', /calendar\.google\.com\/calendar\/(?:ical|embed)[^\s'"`)<>]*/gi],
  ['Google Calendar ID', /[a-z0-9._-]{8,}@group\.calendar\.google\.com/gi],
  ['Apps Script address', /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}/g],
  ['Google Sheets address', /docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]{20,}/g],
  ['Google API key', /AIza[0-9A-Za-z_-]{30,}/g],
  ['phone number', /(?<![\d.#-])(?:\(\d{3}\) ?|\d{3}[-.])\d{3}[-.]\d{4}(?![\d.])/g],
  ['precise coordinate', /\b(?:lat|lon|lng|latitude|longitude)\b\W{0,6}-?\d{2,3}\.\d{3,}/gi],
  ['email address', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g],
]
// Addresses that are fine in public: examples, and no-reply addresses
const ALLOWED_EMAIL = /@(?:example\.(?:com|org|net)|[\w.-]+\.(?:test|invalid|example)|users\.noreply\.github\.com|anthropic\.com)$/i
// "icon@2x.png" and the like aren't addresses
const NOT_A_DOMAIN = /\.(?:png|jpe?g|gif|svg|webp|ico|js|jsx|mjs|css|json|md|html?)$/i
const SKIP_FILE = /(?:^|\/)(?:package-lock\.json)$|\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|otf|zip|pdf|mp3|mp4)$/i

const mask = s => (s.length <= 6 ? '***' : `${s.slice(0, 4)}…${s.slice(-3)} (${s.length} chars)`)

// Household words, never written in this file (it is public)
const listed = existsSync('.private-terms') ? readFileSync('.private-terms', 'utf8') : ''
const terms = [...new Set(`${listed}\n${process.env.PRIVATE_TERMS || ''}`.split(/[\n,]/).map(t => t.trim()).filter(t => t && !t.startsWith('#')))]
const escape = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
if (terms.length) RULES.push(['household word', new RegExp(`(?<![A-Za-z])(?:${terms.map(escape).join('|')})(?![a-z])`, 'gi')])

const dist = process.argv.includes('--dist')
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
const tracked = dist ? [] : execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\0').filter(Boolean)
const exposed = tracked.filter(f => /^docs\/(?:private|ux-audit)\//.test(f))
if (dist && !existsSync('dist')) { console.error('No dist/ folder: run npm run build first.'); process.exit(1) }
const files = (dist ? walk('dist') : tracked).filter(f => !SKIP_FILE.test(f))

// The built app has to hold the script's address to call it (the script
// itself refuses anyone who isn't signed in), so that one is expected there
const rules = dist ? RULES.filter(([what]) => what !== 'Apps Script address') : RULES
const found = exposed.map(f => `${f}:1  private folder is tracked by Git`)
for (const file of files) {
  let text
  try { text = readFileSync(file, 'utf8') } catch { continue } // deleted but still listed
  if (text.includes('\0')) continue // binary
  text.split(/\r?\n/).forEach((line, i) => {
    if (/privacy-check:\s*allow/.test(line)) return
    const seen = new Set()
    for (const [what, re] of rules) {
      for (const m of line.matchAll(re)) {
        const hit = m[0]
        if ([...seen].some(s => s.includes(hit) || hit.includes(s))) continue
        if (what === 'email address' && (ALLOWED_EMAIL.test(hit) || NOT_A_DOMAIN.test(hit))) continue
        seen.add(hit)
        found.push(`${file}:${i + 1}  ${what}: ${mask(hit)}`)
      }
    }
  })
}

if (found.length) {
  console.error(`Private details found in ${new Set(found.map(f => f.split(':')[0])).size} file(s). The repository is public — move these to .env, GitHub secrets or Script Properties:\n`)
  for (const f of found) console.error('  ' + f)
  process.exit(1)
}
console.log(`No private details found (${files.length} ${dist ? 'built' : 'source'} files checked, ${terms.length} household words).`)
