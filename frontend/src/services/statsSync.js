export const STATS_REFRESH_EVENT = 'velora:stats-refresh'
export const STATS_BUMP_EVENT = 'velora:stats-bump'

let refreshTimer = null

export function requestStatsRefresh({ silent = true } = {}) {
  clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => {
    window.dispatchEvent(new CustomEvent(STATS_REFRESH_EVENT, { detail: { silent } }))
  }, 350)
}

export function notifyUserActivity({ operation, kind = 'document' } = {}) {
  window.dispatchEvent(new CustomEvent(STATS_BUMP_EVENT, {
    detail: { operation, kind },
  }))
  requestStatsRefresh({ silent: true })
}
