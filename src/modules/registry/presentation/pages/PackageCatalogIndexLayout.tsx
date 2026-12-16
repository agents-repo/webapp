import type { ReactNode } from 'react'
import { Badge, Button, Col, Container, Form, Offcanvas, Row, Stack } from 'react-bootstrap'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useRouteEnterAnimation } from '../../../site/application/motion/useRouteEnterAnimation'
import GoogleTranslateLink from '../../../site/presentation/components/GoogleTranslateLink.tsx'
import type { RegistryCatalog, RegistryPackage } from '../../domain/package'
import {
  DOWNLOAD_STATS_PERIODS,
  formatDownloadStatsPeriodFilterLabel,
} from '../../domain/downloadStats'
import {
  PackageCatalogFilterBody,
  PackageCatalogFilterChips,
} from '../components/PackageCatalogFilters'
import {
  CatalogAlert,
  CatalogLoadingSpinner,
  EmptyCatalogState,
  PackageCatalogGrid,
} from '../components/PackageCatalogResults'
import { PackageCatalogPagination } from '../components/PackageCatalogPagination'
import { usePackageCatalogIndexPage } from './usePackageCatalogIndexPage'

export interface PackageCatalogIndexLayoutProps {
  readonly setHeaderSearchSlot: (slot: ReactNode | null) => void
  readonly title: string
  readonly lead: string
  readonly resultsHeading: (trimmedQuery: string) => string
  readonly searchInputId: string
  readonly searchAriaLabel: string
  readonly packages: readonly RegistryPackage[]
  readonly catalog: RegistryCatalog | null
  readonly enableCollection?: boolean
}

function FilterToggleButtons(options: {
  readonly sidebarVisible: boolean
  readonly selectedFacetCount: number
  readonly filtersOffcanvasOpen: boolean
  readonly onToggleSidebar: () => void
  readonly onOpenOffcanvas: () => void
}): ReactNode {
  const { t } = useTranslation('catalog')
  const filtersLabel =
    options.selectedFacetCount > 0
      ? t('filters.titleWithCount', { count: options.selectedFacetCount })
      : t('filters.title')

  return (
    <>
      <Button
        type="button"
        variant="outline-secondary"
        size="sm"
        className="d-none d-lg-inline-flex"
        aria-expanded={options.sidebarVisible}
        onClick={options.onToggleSidebar}
      >
        {options.sidebarVisible ? t('filters.hide') : t('filters.show')}
      </Button>
      <Button
        type="button"
        variant="outline-secondary"
        size="sm"
        className="d-lg-none"
        onClick={options.onOpenOffcanvas}
        aria-label={filtersLabel}
        aria-expanded={options.filtersOffcanvasOpen}
      >
        {t('filters.title')}
        {options.selectedFacetCount > 0 ? (
          <Badge bg="primary" pill className="ms-2">
            {options.selectedFacetCount}
          </Badge>
        ) : null}
      </Button>
    </>
  )
}

function PackageCatalogListingColumn(options: {
  readonly page: ReturnType<typeof usePackageCatalogIndexPage>
  readonly sidebarVisible: boolean
  readonly hasCatalog: boolean
}): ReactNode {
  const { t } = useTranslation('catalog')
  const { page, sidebarVisible, hasCatalog } = options
  const location = useLocation()
  const resultsAnimationKey = `${location.pathname}?${page.searchParams.toString()}`
  const resultsRef = useRouteEnterAnimation(resultsAnimationKey)

  return (
    <Col lg={sidebarVisible ? 9 : 12}>
      <PackageCatalogFilterChips
        popularChips={page.popularChips}
        facets={page.facets}
        filters={page.filters}
        onToggle={page.toggleFilter}
        onClear={page.clearFilters}
      />
      <div
        ref={resultsRef}
        className="package-catalog-results app-route-content app-route-content--settled"
      >
        <PackageCatalogGrid
          packages={page.pagedPackages}
          registryBaseUrl={page.registryBaseUrl}
          onFilterByOwner={page.filterByOwner}
          onToggleFacet={(facet, value) => page.toggleFilter(facet, value)}
          isFacetSelected={page.isFacetSelected}
          searchMatchContextById={page.searchMatchContextById}
          xl={sidebarVisible ? 2 : 3}
        />
        {page.showCatalogPagination ? (
          <PackageCatalogPagination
            currentPage={page.catalogPage}
            pageCount={page.catalogPageCount}
            pathname={page.catalogPathname}
            searchParams={page.searchParams}
            onNavigate={page.onCatalogPageNavigate}
          />
        ) : null}
        {page.filteredPackages.length === 0 ? (
          <EmptyCatalogState hasCatalog={hasCatalog} emptyMatchMessage={t('filters.emptyMatch')} />
        ) : null}
      </div>
    </Col>
  )
}

export function PackageCatalogIndexLayout({
  setHeaderSearchSlot,
  title,
  lead,
  resultsHeading,
  searchInputId,
  searchAriaLabel,
  packages,
  catalog,
  enableCollection = false,
}: PackageCatalogIndexLayoutProps) {
  const { t } = useTranslation('catalog')
  const page = usePackageCatalogIndexPage({
    catalog,
    packages,
    searchInputId,
    searchAriaLabel,
    setHeaderSearchSlot,
    enableCollection,
  })
  const sidebarVisible = !page.sidebarCollapsed

  return (
    <>
      <section className="py-4 py-lg-5 border-bottom border-secondary-subtle app-hero">
        <Container>
          <Row className="justify-content-center">
            <Col xl={8} className="text-center">
              <Stack gap={3} className="align-items-center">
                <h1 className="display-6 fw-semibold mb-0">{title}</h1>
                <p className="lead fs-6 text-body-secondary mb-0">{lead}</p>
                <GoogleTranslateLink />
                {page.showHeroSearch ? (
                  <div className="w-100 hero-search">{page.searchControl}</div>
                ) : null}
              </Stack>
            </Col>
          </Row>
        </Container>
      </section>

      <section className="py-4 py-lg-5">
        <Container>
          <Row className="align-items-end mb-3 g-2">
            <Col lg={8}>
              <h2 className="h3 mb-1">{resultsHeading(page.trimmedQuery)}</h2>
              <p
                id="catalog-results-summary"
                className="text-body-secondary mb-0 small"
                aria-live="polite"
                aria-atomic="true"
                tabIndex={-1}
              >
                {page.catalogResultsSummary}
              </p>
            </Col>
            <Col lg={4} className="text-lg-end">
              <Stack direction="horizontal" gap={2} className="justify-content-lg-end flex-wrap">
                <Form.Group controlId="package-catalog-download-period" className="mb-0">
                  <Form.Label className="visually-hidden">{t('filters.sortByDownloads')}</Form.Label>
                  <Form.Select
                    size="sm"
                    value={page.catalogSortValue}
                    onChange={(event) => page.setCatalogSort(event.target.value)}
                  >
                    {DOWNLOAD_STATS_PERIODS.map((period) => (
                      <option key={period} value={period}>
                        {formatDownloadStatsPeriodFilterLabel(period)}
                      </option>
                    ))}
                    <option value="updated">{t('packageDetail.lastUpdated')}</option>
                  </Form.Select>
                </Form.Group>
                <FilterToggleButtons
                  sidebarVisible={sidebarVisible}
                  selectedFacetCount={page.selectedFacetCount}
                  filtersOffcanvasOpen={page.filtersOffcanvasOpen}
                  onToggleSidebar={page.toggleSidebarCollapsed}
                  onOpenOffcanvas={() => page.setFiltersOffcanvasOpen(true)}
                />
              </Stack>
            </Col>
          </Row>

          {page.catalogAlertState ? (
            <CatalogAlert
              alertState={page.catalogAlertState}
              catalogSourceUrl={page.catalogSourceUrl}
              canShowCatalogSourceLink={page.canShowCatalogSourceLink}
              catalogErrorMessage={page.catalogErrorMessage}
            />
          ) : null}

          {page.showLoadingSpinner ? (
            <CatalogLoadingSpinner />
          ) : (
            <Row className="g-4">
              {sidebarVisible ? (
                <Col lg={3} className="d-none d-lg-block">
                  <h3 className="h5">{t('filters.title')}</h3>
                  <PackageCatalogFilterBody
                    idPrefix="sidebar"
                    facets={page.facets}
                    filters={page.filters}
                    onToggle={page.toggleFilter}
                  />
                </Col>
              ) : null}
              <PackageCatalogListingColumn
                page={page}
                sidebarVisible={sidebarVisible}
                hasCatalog={catalog !== null}
              />
            </Row>
          )}
        </Container>
      </section>

      <Offcanvas
        show={page.filtersOffcanvasOpen}
        onHide={() => page.setFiltersOffcanvasOpen(false)}
        placement="start"
        className="d-lg-none"
        aria-labelledby="package-catalog-filters-offcanvas-title"
      >
        <Offcanvas.Header closeButton>
          <Offcanvas.Title id="package-catalog-filters-offcanvas-title">{t('filters.title')}</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <PackageCatalogFilterBody
            idPrefix="offcanvas"
            facets={page.facets}
            filters={page.filters}
            onToggle={page.toggleFilter}
          />
        </Offcanvas.Body>
      </Offcanvas>
    </>
  )
}
