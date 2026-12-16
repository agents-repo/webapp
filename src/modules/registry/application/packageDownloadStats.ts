import { getIntlLocale } from '../../site/application/i18n/getIntlLocale.ts'
import { excludeYankedPackages } from './packageCatalogFilters'
import { PACKAGE_CATALOG_PAGE_PARAM } from './packageCatalogPagination'
import type { RegistryPackage } from '../domain/package'
import {
  DEFAULT_DOWNLOAD_STATS_PERIOD,
  emptyPackageDownloadStats,
  isDownloadStatsPeriod,
  packageDownloadStatsKey,
  type DownloadStatsPeriod,
  type PackageDownloadStats,
  type PackageDownloadStatsById,
} from '../domain/downloadStats'

export const HOME_POPULAR_PACKAGE_LIMIT = 6

export {
  DEFAULT_DOWNLOAD_STATS_PERIOD,
  isDownloadStatsPeriod,
}

export {
  DOWNLOAD_STATS_PERIODS,
  EMPTY_PACKAGE_DOWNLOAD_STATS_BY_ID,
} from '../domain/downloadStats'

const downloadCountFormatters = new Map<string, Intl.NumberFormat>()

function getDownloadCountFormatter(locale?: string): Intl.NumberFormat {
  const resolvedLocale = getIntlLocale(locale)
  let formatter = downloadCountFormatters.get(resolvedLocale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(resolvedLocale, { maximumFractionDigits: 0 })
    downloadCountFormatters.set(resolvedLocale, formatter)
  }

  return formatter
}

export function formatPackageDownloadCount(value: number, locale?: string): string {
  return getDownloadCountFormatter(locale).format(value)
}

export function getPackageDownloadStats(
  statsById: PackageDownloadStatsById,
  namespace: string,
  packageId: string,
): PackageDownloadStats {
  return statsById.get(packageDownloadStatsKey(namespace, packageId)) ?? emptyPackageDownloadStats(namespace, packageId)
}

export function getPackageDownloadMetric(
  stats: PackageDownloadStats,
  period: DownloadStatsPeriod,
): number {
  switch (period) {
    case '7d':
      return stats.downloads7d
    case '30d':
      return stats.downloads30d
    case '365d':
      return stats.downloads365d
    default:
      return stats.downloads
  }
}

function packageSortId(pkg: RegistryPackage): string {
  return `${pkg.namespace}/${pkg.package}`
}

function comparePackagesByDownloadPeriod(
  left: RegistryPackage,
  right: RegistryPackage,
  statsById: PackageDownloadStatsById,
  period: DownloadStatsPeriod,
): number {
  const leftStats = getPackageDownloadStats(statsById, left.namespace, left.package)
  const rightStats = getPackageDownloadStats(statsById, right.namespace, right.package)
  const periodDiff = getPackageDownloadMetric(rightStats, period) - getPackageDownloadMetric(leftStats, period)
  if (periodDiff !== 0) {
    return periodDiff
  }

  const allTimeDiff = rightStats.downloads - leftStats.downloads
  if (allTimeDiff !== 0) {
    return allTimeDiff
  }

  return packageSortId(left).localeCompare(packageSortId(right))
}

export function sortPackagesByDownloadPeriod(
  packages: readonly RegistryPackage[],
  statsById: PackageDownloadStatsById,
  period: DownloadStatsPeriod,
): RegistryPackage[] {
  return [...packages].sort((left, right) => comparePackagesByDownloadPeriod(left, right, statsById, period))
}

export function selectHomePopularPackages(
  packages: readonly RegistryPackage[],
  statsById: PackageDownloadStatsById,
  limit = HOME_POPULAR_PACKAGE_LIMIT,
): RegistryPackage[] {
  const listing = excludeYankedPackages(packages)
  const rankedByYear = sortPackagesByDownloadPeriod(listing, statsById, '365d')
  const withYearDownloads = rankedByYear.filter((pkg) => {
    return getPackageDownloadMetric(getPackageDownloadStats(statsById, pkg.namespace, pkg.package), '365d') > 0
  })

  if (withYearDownloads.length >= limit) {
    return withYearDownloads.slice(0, limit)
  }

  const selectedIds = new Set(withYearDownloads.map((pkg) => pkg.id))
  const fillers = listing.filter((pkg) => !selectedIds.has(pkg.id))
  return [...withYearDownloads, ...fillers].slice(0, limit)
}

export const CATALOG_UPDATED_SORT = 'updated'

export type CatalogSort =
  | { readonly kind: 'downloads'; readonly period: DownloadStatsPeriod }
  | { readonly kind: 'updated' }

export type CatalogSortValue = DownloadStatsPeriod | typeof CATALOG_UPDATED_SORT

export function parseDownloadStatsPeriod(searchParams: URLSearchParams): DownloadStatsPeriod {
  const value = (searchParams.get('period') ?? '').trim()
  return isDownloadStatsPeriod(value) ? value : DEFAULT_DOWNLOAD_STATS_PERIOD
}

export function parseCatalogSort(searchParams: URLSearchParams): CatalogSort {
  const sort = (searchParams.get('sort') ?? '').trim()
  if (sort === CATALOG_UPDATED_SORT) {
    return { kind: 'updated' }
  }

  return { kind: 'downloads', period: parseDownloadStatsPeriod(searchParams) }
}

export function catalogSortValue(sort: CatalogSort): CatalogSortValue {
  return sort.kind === 'updated' ? CATALOG_UPDATED_SORT : sort.period
}

function packageLastUpdatedTime(pkg: RegistryPackage): number | null {
  if (typeof pkg.lastUpdatedAt !== 'string') {
    return null
  }

  const time = Date.parse(pkg.lastUpdatedAt)
  return Number.isFinite(time) ? time : null
}

function comparePackagesByLastUpdatedAt(left: RegistryPackage, right: RegistryPackage): number {
  const leftTime = packageLastUpdatedTime(left)
  const rightTime = packageLastUpdatedTime(right)
  if (leftTime === null && rightTime === null) {
    return packageSortId(left).localeCompare(packageSortId(right))
  }
  if (leftTime === null) {
    return 1
  }
  if (rightTime === null) {
    return -1
  }
  if (leftTime !== rightTime) {
    return rightTime - leftTime
  }

  return packageSortId(left).localeCompare(packageSortId(right))
}

export function sortPackagesByLastUpdatedAt(packages: readonly RegistryPackage[]): RegistryPackage[] {
  return [...packages].sort((left, right) => comparePackagesByLastUpdatedAt(left, right))
}

export function applyDownloadStatsPeriodToSearchParams(
  searchParams: URLSearchParams,
  period: DownloadStatsPeriod,
): URLSearchParams {
  const next = new URLSearchParams(searchParams)
  next.delete(PACKAGE_CATALOG_PAGE_PARAM)
  next.delete('sort')
  if (period === DEFAULT_DOWNLOAD_STATS_PERIOD) {
    next.delete('period')
  } else {
    next.set('period', period)
  }

  return next
}

export function applyCatalogUpdatedSortToSearchParams(searchParams: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(searchParams)
  next.delete(PACKAGE_CATALOG_PAGE_PARAM)
  next.delete('period')
  next.set('sort', CATALOG_UPDATED_SORT)
  return next
}
