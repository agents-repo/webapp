import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { clearTestStorage } from '../../../../test/testUtils'
import { useRegistryCatalog } from '../catalog/registryCatalogContext'
import PackagesIndexPage from './PackagesIndexPage'
import { loadedCatalogContext } from '../../../../test/fixtures/homePageTestFixtures'
import { filterableRegistryCatalog } from '../../../../test/fixtures/filterableRegistryCatalog'
import { createPaginatedRegistryCatalog } from '../../../../test/fixtures/paginatedRegistryCatalog'
import { START_HERE_PACKAGE_REFS } from '../../application/startHereCollection'
import type { RegistryPackage } from '../../domain/package'
import { CATALOG_FILTERS_SIDEBAR_COLLAPSED_KEY } from '../../application/catalogFilterPreferences'
import {
  completePackageCatalogSearchFocusHandoff,
  withPackageCatalogSearchFocusState,
} from '../../application/catalogSearchNavigation'
import esShell from '../../../../locales/es/shell.json' with { type: 'json' }
import { externalLinkAccessibleName } from '../../../site/application/accessibility/externalLink'
import { localizedSitePath } from '../../../site/application/i18n/localePath.ts'
import { getPackageDetailPath } from '../../application/packageSiteRoutes'

vi.mock('../catalog/registryCatalogContext', () => ({
  useRegistryCatalog: vi.fn(),
}))

const useRegistryCatalogMock = vi.mocked(useRegistryCatalog)

function LocationSearch() {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

describe('PackagesIndexPage', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    clearTestStorage()
    completePackageCatalogSearchFocusHandoff()
  })

  it('hides the Google Translate link on the English packages page', async () => {
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />)
    await screen.findByRole('heading', { name: 'sample-agent' })

    expect(
      screen.queryByRole('link', { name: /translate page with google/i }),
    ).not.toBeInTheDocument()
  })

  it('shows the Google Translate link for non-English package catalog pages', async () => {
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: [localizedSitePath('/packages', 'es')],
    })
    await screen.findByRole('heading', { name: 'sample-agent' })

    expect(
      await screen.findByRole('link', {
        name: externalLinkAccessibleName(
          esShell.footer.translateWithGoogle,
          esShell.accessibility.opensInNewTab,
        ),
      }),
    ).toHaveAttribute('target', '_blank')
  })

  it('uses a distinct heading from Home and links cards to package pages', async () => {
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />)

    expect(screen.getByRole('heading', { name: 'All packages', level: 1 })).toBeInTheDocument()
    expect(screen.getByText(/narrow results with filters/i)).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'sample-agent' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View sample-agent' })).toHaveAttribute(
      'href',
      '/packages/agents-repo/sample-agent/',
    )
  })

  it('links package cards to locale-prefixed pages and translates card actions', async () => {
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: [localizedSitePath('/packages', 'es')],
    })

    expect(await screen.findByRole('heading', { name: 'sample-agent' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Ver sample-agent' })).toHaveAttribute(
      'href',
      localizedSitePath(getPackageDetailPath('agents-repo', 'sample-agent'), 'es'),
    )
    expect(await screen.findByRole('button', { name: 'Instalación CLI para sample-agent' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Usar en chat para sample-agent' })).toBeInTheDocument()
  })

  it('uses unique filter control ids for the sidebar and offcanvas copies', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />)
    await screen.findByRole('heading', { name: 'sample-agent' })

    expect(document.querySelector('#sidebar-category-agent')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await screen.findByRole('dialog', { name: 'Filters' })
    expect(document.querySelector('#offcanvas-category-agent')).not.toBeNull()
    expect(document.querySelector('#sidebar-category-agent')).not.toBe(
      document.querySelector('#offcanvas-category-agent'),
    )
  })

  it('hides yanked packages and scopes the results summary', async () => {
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
    })

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: ['/packages'],
    })

    expect(await screen.findByRole('heading', { name: 'review-agent' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'plan-flow' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'yanked-agent' })).not.toBeInTheDocument()
    expect(screen.getByText('Showing 3 of 3 packages')).toBeInTheDocument()
  })

  it('restores filters from the URL and updates counts when a tag is selected', async () => {
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
    })

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages?tag=shared'] },
    )

    expect(await screen.findByRole('heading', { name: 'review-agent' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'plan-flow' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'legacy-helper' })).not.toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('tag=shared')
    expect(screen.getAllByRole('button', { name: 'Tags' })[0]).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('checkbox', { name: 'automation (1)' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('checkbox', { name: 'assistant (1)' }).length).toBeGreaterThan(0)
  })

  it('pushes facet changes and owner filters into the URL', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
    })

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages'] },
    )

    await screen.findByRole('heading', { name: 'review-agent' })
    await user.click(screen.getAllByRole('checkbox', { name: 'automation (2)' })[0])

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('category=automation')
    })
    expect(screen.queryByRole('heading', { name: 'plan-flow' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('')
    })

    const categoryCheckbox = screen.getAllByRole('checkbox', { name: 'automation (2)' })[0]
    const tagCheckbox = screen.getAllByRole('checkbox', { name: '#shared (2)' })[0]
    fireEvent.click(categoryCheckbox)
    fireEvent.click(tagCheckbox)
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('category=automation')
      expect(screen.getByTestId('location-search')).toHaveTextContent('tag=shared')
    })

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('')
    })

    await user.click(screen.getAllByRole('button', { name: 'Actions for owner agents-repo' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Filter packages by this owner' })[0])
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('q=%40agents-repo')
    })
  })

  it('toggles a category filter from a package card badge', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
    })

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages'] },
    )

    await screen.findByRole('heading', { name: 'review-agent' })
    await user.click(screen.getAllByRole('button', { name: 'Toggle category filter automation' })[0])

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('category=automation')
    })
  })

  it('keeps the desktop sidebar collapsed after remount when localStorage is primed', async () => {
    localStorage.setItem(CATALOG_FILTERS_SIDEBAR_COLLAPSED_KEY, 'true')
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />)
    await screen.findByRole('heading', { name: 'sample-agent' })

    expect(screen.getByRole('button', { name: 'Show filters' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hide filters' })).not.toBeInTheDocument()
  })

  it('shows a packages-only empty message when filters match nothing', async () => {
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
    })

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: ['/packages?category=missing'],
    })

    expect(await screen.findByText('No packages match your current search or filters.')).toBeInTheDocument()
    expect(screen.queryByText('No packages match your current search.')).not.toBeInTheDocument()
  })

  it('sorts packages by the selected download window', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
      downloadStatsById: new Map([
        [
          'agents-repo/review-agent',
          {
            namespace: 'agents-repo',
            package: 'review-agent',
            downloads: 10,
            downloads7d: 1,
            downloads30d: 8,
            downloads365d: 9,
          },
        ],
        [
          'agents-repo/plan-flow',
          {
            namespace: 'agents-repo',
            package: 'plan-flow',
            downloads: 5,
            downloads7d: 20,
            downloads30d: 4,
            downloads365d: 5,
          },
        ],
        [
          'other-org/legacy-helper',
          {
            namespace: 'other-org',
            package: 'legacy-helper',
            downloads: 100,
            downloads7d: 0,
            downloads30d: 2,
            downloads365d: 80,
          },
        ],
      ]),
    })

    const { container } = renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages'] },
    )

    await screen.findByRole('heading', { name: 'review-agent' })
    expect(screen.getByLabelText('Sort packages')).toHaveDisplayValue(
      'Downloads (All time)',
    )
    expect(screen.getByRole('option', { name: 'Downloads (All time)' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Downloads (Last 7 days)' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Downloads (Last 30 days)' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Downloads (Last 365 days)' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Last updated' })).toBeInTheDocument()
    const cardNames = () =>
      [...container.querySelectorAll('.package-card h3')].map((heading) => heading.textContent)
    expect(cardNames()).toEqual(['legacy-helper', 'review-agent', 'plan-flow'])

    await user.selectOptions(screen.getByLabelText('Sort packages'), '7d')
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('period=7d')
    })
    expect(cardNames()).toEqual(['plan-flow', 'review-agent', 'legacy-helper'])
  })

  it('sorts by index lastUpdatedAt when Last updated is selected', async () => {
    const user = userEvent.setup()
    const packages = filterableRegistryCatalog.packages.map((pkg) => {
      if (pkg.package === 'legacy-helper') {
        return { ...pkg, lastUpdatedAt: '2026-08-01T00:00:00.000Z' }
      }
      if (pkg.package === 'review-agent') {
        return { ...pkg, lastUpdatedAt: '2026-01-01T00:00:00.000Z' }
      }
      return pkg
    })
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: { ...filterableRegistryCatalog, packages },
      downloadStatsById: new Map([
        [
          'agents-repo/review-agent',
          {
            namespace: 'agents-repo',
            package: 'review-agent',
            downloads: 10,
            downloads7d: 1,
            downloads30d: 8,
            downloads365d: 9,
          },
        ],
        [
          'agents-repo/plan-flow',
          {
            namespace: 'agents-repo',
            package: 'plan-flow',
            downloads: 5,
            downloads7d: 20,
            downloads30d: 4,
            downloads365d: 5,
          },
        ],
        [
          'other-org/legacy-helper',
          {
            namespace: 'other-org',
            package: 'legacy-helper',
            downloads: 100,
            downloads7d: 0,
            downloads30d: 2,
            downloads365d: 80,
          },
        ],
      ]),
    })

    const { container } = renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages?period=7d'] },
    )

    await screen.findByRole('heading', { name: 'plan-flow' })
    const cardNames = () =>
      [...container.querySelectorAll('.package-card h3')].map((heading) => heading.textContent)
    expect(cardNames()).toEqual(['plan-flow', 'review-agent', 'legacy-helper'])

    await user.selectOptions(screen.getByLabelText('Sort packages'), 'updated')
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('sort=updated')
      expect(screen.getByTestId('location-search')).not.toHaveTextContent('period=')
    })
    expect(cardNames()).toEqual(['legacy-helper', 'review-agent', 'plan-flow'])

    await user.selectOptions(screen.getByLabelText('Sort packages'), '7d')
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('period=7d')
      expect(screen.getByTestId('location-search')).not.toHaveTextContent('sort=')
    })
    expect(cardNames()).toEqual(['plan-flow', 'review-agent', 'legacy-helper'])
  })

  it('keeps period in the URL when a filter chip is committed', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: filterableRegistryCatalog,
    })

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages?period=30d'] },
    )

    await screen.findByRole('heading', { name: 'review-agent' })
    await user.click(screen.getAllByRole('checkbox', { name: 'automation (2)' })[0])

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('period=30d')
      expect(screen.getByTestId('location-search')).toHaveTextContent('category=automation')
    })
  })

  it('paginates filtered cards and omits the pager when results fit on one page', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: createPaginatedRegistryCatalog(),
    })

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages'] },
    )

    expect(await screen.findByRole('heading', { name: 'page-agent-01' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'page-agent-08' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'page-agent-09' })).not.toBeInTheDocument()
    expect(screen.getByText('Showing 1–8 of 13 packages')).toBeInTheDocument()
    const pagination = screen.getByRole('navigation', { name: 'Package results pages' })
    expect(pagination).toBeInTheDocument()

    await user.click(within(pagination).getByRole('link', { name: '2' }))
    expect(await screen.findByRole('heading', { name: 'page-agent-13' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'page-agent-01' })).not.toBeInTheDocument()
    expect(screen.getByText('Showing 9–13 of 13 packages')).toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('page=2')
    expect(document.activeElement).toHaveAttribute('id', 'catalog-results-summary')
  })

  it('clamps out-of-range page values and drops page when filters or period change', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: createPaginatedRegistryCatalog(),
    })

    const { unmount } = renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages?page=99'] },
    )

    expect(await screen.findByRole('heading', { name: 'page-agent-13' })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('page=2')
    })
    unmount()

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages?page=2'] },
    )

    expect(await screen.findByRole('heading', { name: 'page-agent-13' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('checkbox', { name: 'flow (1)' })[0])
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).not.toHaveTextContent('page=')
      expect(screen.getByTestId('location-search')).toHaveTextContent('category=flow')
    })
    expect(screen.queryByRole('navigation', { name: 'Package results pages' })).not.toBeInTheDocument()
    expect(screen.getByText('Showing 1 of 13 packages')).toBeInTheDocument()
  })

  it('drops page when the download window changes', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: createPaginatedRegistryCatalog(),
    })

    renderWithProviders(
      <>
        <LocationSearch />
        <PackagesIndexPage setHeaderSearchSlot={() => {}} />
      </>,
      { initialEntries: ['/packages?page=2'] },
    )

    expect(await screen.findByRole('heading', { name: 'page-agent-13' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Sort packages'), '7d')
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('period=7d')
      expect(screen.getByTestId('location-search')).not.toHaveTextContent('page=')
    })
  })

  it('shows the start-here collection view', async () => {
    const startHerePackages: RegistryPackage[] = START_HERE_PACKAGE_REFS.map((ref) => {
      const [namespace, packageId] = ref.split('/')
      return {
        id: ref,
        namespace,
        package: packageId,
        path: `packages/${ref}`,
        name: packageId,
        description: `Description for ${packageId}`,
        owner: namespace,
        latest: '1.0.0',
        tags: ['starter'],
        status: 'active',
        category: 'assistant',
        estimateOverallCost: { band: 'low' },
        installTargets: [{ id: 'cursor', status: 'supported' }],
      }
    })

    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: {
        ...loadedCatalogContext.catalog!,
        packages: [...startHerePackages, ...filterableRegistryCatalog.packages],
      },
    })

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: ['/packages?collection=start-here'],
    })

    expect(screen.getByRole('heading', { name: 'Start here', level: 1 })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'hello-agent' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'review-agent' })).not.toBeInTheDocument()
  })

  it('focuses package search after home search navigation handoff', async () => {
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: [
        {
          pathname: '/packages',
          search: '?q=demo-flow',
          state: withPackageCatalogSearchFocusState(),
        },
      ],
    })

    const searchInput = await screen.findByRole('textbox', { name: /search registry packages/i })
    await waitFor(() => {
      expect(document.activeElement).toBe(searchInput)
    })
  })

  it('keeps package search focus while typing', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />)

    const searchInput = await screen.findByRole('textbox', { name: /search registry packages/i })
    await user.click(searchInput)
    await user.type(searchInput, 'demo')

    expect(document.activeElement).toBe(searchInput)
    expect(searchInput).toHaveValue('demo')
  })

  it('shows nine cards per page when the filter sidebar is collapsed', async () => {
    const user = userEvent.setup()
    useRegistryCatalogMock.mockReturnValue({
      ...loadedCatalogContext,
      catalog: createPaginatedRegistryCatalog(),
    })

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />)

    expect(await screen.findByRole('heading', { name: 'page-agent-08' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'page-agent-09' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hide filters' }))

    expect(await screen.findByRole('heading', { name: 'page-agent-09' })).toBeInTheDocument()
    expect(screen.getByText('Showing 1–9 of 13 packages')).toBeInTheDocument()
  })

  it('shows per-card search match context when query is non-empty', async () => {
    useRegistryCatalogMock.mockReturnValue(loadedCatalogContext)

    renderWithProviders(<PackagesIndexPage setHeaderSearchSlot={() => {}} />, {
      initialEntries: ['/packages?q=accessibility'],
    })

    expect(await screen.findByText(/Matched in: description/i)).toBeInTheDocument()
    expect(screen.getByText(/accessibility testing/i)).toBeInTheDocument()
  })
})
