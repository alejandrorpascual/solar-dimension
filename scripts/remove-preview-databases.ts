// Removes the Neon databases of previews whose pull request is closed (src/lib/preview-databases.ts says which).
// Run by .github/workflows/preview-databases.yml. `--dry-run` only lists them.
//
//   NEON_API_KEY=… NEON_PROJECT_ID=… GITHUB_REPOSITORY=owner/name GITHUB_TOKEN=… node scripts/remove-preview-databases.ts --dry-run
import { obsoletePreviews, type DatabaseBranch } from '../src/lib/preview-databases.ts'

const TIMEOUT_MS = 30_000
const PAGE = 100
/** Neon refuses a change to a project while another is running, and answers "not found" for a branch already gone. */
const LOCKED = 423
const NOT_FOUND = 404
const TRIES = 6
const RETRY_MS = 5_000

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set.`)
  return value
}

const neonUrl = `https://console.neon.tech/api/v2/projects/${required('NEON_PROJECT_ID')}/branches`
const neonHeaders = { authorization: `Bearer ${required('NEON_API_KEY')}`, accept: 'application/json' }

async function getJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`)
  return await response.json() as T
}

/** Every open pull request's branch: with one missing, its database would look unused. */
async function openBranches(): Promise<string[]> {
  const repo = required('GITHUB_REPOSITORY')
  const headers = { authorization: `Bearer ${required('GITHUB_TOKEN')}`, accept: 'application/vnd.github+json' }
  const all: string[] = []
  for (let page = 1; ; page++) {
    const pulls = await getJson<{ head: { ref: string } }[]>(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=${PAGE}&page=${page}`, headers)
    all.push(...pulls.map((p) => p.head.ref))
    if (pulls.length < PAGE) return all
  }
}

async function remove(branch: DatabaseBranch): Promise<void> {
  for (let tries = 1; ; tries++) {
    const { ok, status } = await fetch(`${neonUrl}/${branch.id}`, { method: 'DELETE', headers: neonHeaders, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (ok || status === NOT_FOUND) return
    if (status !== LOCKED || tries === TRIES) throw new Error(`Neon answered ${status} to removing ${branch.name}`)
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
  }
}

const isDryRun = process.argv.includes('--dry-run')
const [{ branches }, open] = await Promise.all([getJson<{ branches: DatabaseBranch[] }>(neonUrl, neonHeaders), openBranches()])
const obsolete = obsoletePreviews(branches, { open, closed: process.env.CLOSED_BRANCH || undefined, now: Date.now() })
console.log(`${branches.length} databases, ${obsolete.length} to remove`)
for (const branch of obsolete) {
  if (!isDryRun) await remove(branch)
  console.log(`${isDryRun ? 'would remove' : 'removed'} ${branch.name}`)
}
