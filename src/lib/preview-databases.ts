export interface DatabaseBranch { id: string; name: string; default: boolean; protected: boolean; created_at: string }

const PREFIX = 'preview/'
/** Branches that outlive their pull requests: the PR that promotes staging closes, and staging goes on. */
const LONG_LIVED = new Set(['main', 'staging'])
/** Time for a branch pushed before its pull request is opened. */
const GRACE_MS = 24 * 60 * 60 * 1000

export interface CleanupState {
  /** Git branches with an open pull request. */
  open: readonly string[]
  /** The git branch whose pull request just closed; its database goes at once. */
  closed?: string | undefined
  now: number
}

/**
 * The preview databases nobody needs any more. Vercel's Neon integration makes one, `preview/<git branch>`, at a
 * branch's first preview deployment, and removes it only with that branch's last deployment, months later. Neon counts
 * them all against the project's limit, and at the limit new previews fail. A database removed too early is made again
 * by the branch's next deployment.
 */
export function obsoletePreviews(branches: readonly DatabaseBranch[], { open, closed, now }: CleanupState): DatabaseBranch[] {
  return branches.filter((b) => {
    if (b.default || b.protected || !b.name.startsWith(PREFIX)) return false
    const gitBranch = b.name.slice(PREFIX.length)
    if (LONG_LIVED.has(gitBranch) || open.includes(gitBranch)) return false
    return gitBranch === closed || now - Date.parse(b.created_at) > GRACE_MS
  })
}
