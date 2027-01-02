import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  GitCompare,
  HelpCircle,
  LogOut,
  Menu,
  Settings,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  WifiOff,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../data/authStore'
import {
  ADVANCED_ANALYSIS_ITEMS,
  AUTH_ROUTES,
  CONFIG_SUBGROUPS,
  VISUAL_ANALYSIS_ITEMS,
  findNavLeafByPath,
} from '../data/navigation'
import { usePortfolioStore } from '../data/portfolioStore'
import { useUiStore } from '../data/stores'
import { AssetDrawer } from './AssetDrawer'
import { DeleteAccountModal } from './DeleteAccountModal'
import { ErrorBoundary } from './ErrorBoundary'
import { GlobalFilterBar } from './GlobalFilterBar'
import { PreferencesControls } from './PreferencesControls'

export function AppShell() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()

  const sidebarOpen = useUiStore((s) => s.sidebarOpen)
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen)
  const openHelp = useUiStore((s) => s.openHelp)
  const pendingDeParaCount = useUiStore((s) => s.pendingDeParaCount)
  const pushToast = useUiStore((s) => s.pushToast)

  const authUser = useAuthStore((s) => s.user)
  const authProfile = useAuthStore((s) => s.profile)
  const logout = useAuthStore((s) => s.logout)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const isDemoUser = (authUser?.email ?? '').toLowerCase() === 'demo@b3.app'

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const loadedForUserId = usePortfolioStore((s) => s.loadedForUserId)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)
  const clearOnLogout = usePortfolioStore((s) => s.clearOnLogout)

  useEffect(() => {
    if (authUser?.id && loadedForUserId !== authUser.id) {
      void loadForUser(authUser.id)
    }
  }, [authUser?.id, loadedForUserId, loadForUser])

  const displayName =
    authProfile?.col_nome || authUser?.email?.split('@')[0] || t('nav.footer.guestName')
  const displaySub = authProfile?.col_email || authUser?.email || t('nav.footer.guestSub')
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'IS'

  const [visualExpanded, setVisualExpanded] = useState(true)
  const [advancedExpanded, setAdvancedExpanded] = useState(true)
  const [configExpanded, setConfigExpanded] = useState(true)
  const [openSubgroups, setOpenSubgroups] = useState<Record<string, boolean>>({
    'dados-upload': true,
    'de-para': true,
    'preparacao-dados': true,
  })

  const currentLeaf = findNavLeafByPath(location.pathname)
  const showFilterBar = currentLeaf?.section === 'visual' || currentLeaf?.section === 'advanced'

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname, setSidebarOpen])

  useEffect(() => {
    if (!sidebarOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sidebarOpen, setSidebarOpen])

  const toggleSubgroup = (id: string) => {
    setOpenSubgroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-scrim${sidebarOpen ? ' open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`} aria-label={t('app.name')}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <span className="brand-dot" aria-hidden="true">
              IS
            </span>
            <span className="brand-text">
              <span className="brand-name">{t('app.name')}</span>
              <span className="brand-signature">Luiz Augusto ( pretobdv )</span>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label={t('buttons.closeMenu')}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {/* Nível 1: Menu Principal — Análises Visuais */}
          <div className="nav-group">
            <button
              type="button"
              className="nav-group-btn"
              onClick={() => setVisualExpanded((v) => !v)}
              aria-expanded={visualExpanded}
            >
              <span className="nav-group-title">
                <BarChart3 size={15} style={{ color: 'var(--c1)' }} aria-hidden="true" />
                <span>{t('nav.groups.analisesVisuais')}</span>
              </span>
              {visualExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {visualExpanded ? (
              <div className="nav-group-items">
                {VISUAL_ANALYSIS_ITEMS.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                  >
                    <span className="nav-link-inner">
                      <span className="nav-bullet" aria-hidden="true" />
                      <span className="nav-link-label">{t(item.labelKey)}</span>
                    </span>
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>

          {/* Nível 1: Menu Principal — Análise Avançada */}
          <div className="nav-group">
            <button
              type="button"
              className="nav-group-btn"
              onClick={() => setAdvancedExpanded((v) => !v)}
              aria-expanded={advancedExpanded}
            >
              <span className="nav-group-title">
                <TrendingUp size={15} style={{ color: 'var(--c4)' }} aria-hidden="true" />
                <span>{t('nav.groups.analiseAvancada')}</span>
              </span>
              {advancedExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {advancedExpanded ? (
              <div className="nav-group-items">
                {ADVANCED_ANALYSIS_ITEMS.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                  >
                    <span className="nav-link-inner">
                      <span className="nav-bullet" aria-hidden="true" />
                      <span className="nav-link-label">{t(item.labelKey)}</span>
                    </span>
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>

          {/* Nível 1: Menu Principal — Configurações */}
          <div className="nav-group">
            <button
              type="button"
              className="nav-group-btn"
              onClick={() => setConfigExpanded((v) => !v)}
              aria-expanded={configExpanded}
            >
              <span className="nav-group-title">
                <Settings size={15} style={{ color: 'var(--c3)' }} aria-hidden="true" />
                <span>{t('nav.groups.configuracoes')}</span>
              </span>
              {configExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {configExpanded ? (
              <div className="nav-group-items">
                {CONFIG_SUBGROUPS.map((subgroup) => {
                  const isOpen = openSubgroups[subgroup.id] ?? true
                  const SubgroupIcon =
                    subgroup.id === 'dados-upload'
                      ? Database
                      : subgroup.id === 'de-para'
                        ? GitCompare
                        : SlidersHorizontal
                  return (
                    <div key={subgroup.id} className="nav-subgroup">
                      {/* Nível 2: Sub-menu */}
                      <button
                        type="button"
                        className="nav-subgroup-btn"
                        onClick={() => toggleSubgroup(subgroup.id)}
                        aria-expanded={isOpen}
                      >
                        <span className="nav-subgroup-title">
                          <SubgroupIcon size={13} style={{ color: 'var(--text-2)' }} aria-hidden="true" />
                          <span>{t(subgroup.labelKey)}</span>
                        </span>
                        {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>

                      {/* Nível 3: Sub-sub-menu */}
                      {isOpen ? (
                        <div className="nav-subitems">
                          {subgroup.items.map((item) => (
                            <NavLink
                              key={item.id}
                              to={item.path}
                              className={({ isActive }) =>
                                `nav-link nav-link-leaf-l3${isActive ? ' active' : ''}`
                              }
                            >
                              <span className="nav-link-inner">
                                <span className="nav-bullet" aria-hidden="true" />
                                <span className="nav-link-label">{t(item.labelKey)}</span>
                              </span>
                              {item.showPendingBadge && pendingDeParaCount > 0 ? (
                                <span
                                  className="badge badge-warning"
                                  aria-label={t('table.pendingCount', {
                                    count: pendingDeParaCount,
                                  })}
                                >
                                  {pendingDeParaCount}
                                </span>
                              ) : null}
                            </NavLink>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            ) : null}
          </div>
        </nav>

        <footer className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="sidebar-user-meta">
              <span className="sidebar-user-name">{displayName}</span>
              <span className="sidebar-user-sub">{displaySub}</span>
            </div>
          </div>

          {isDemoUser ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                clearOnLogout()
                void logout(false).then(() => navigate(AUTH_ROUTES.login, { replace: true }))
              }}
            >
              <LogOut size={13} aria-hidden="true" />
              {t('nav.footer.signOut')}
            </button>
          ) : (
            <>
              <div className="sidebar-footer-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => pushToast({ message: t('toasts.backupSoon') })}
                >
                  <Download size={13} aria-hidden="true" />
                  {t('nav.footer.backup')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    clearOnLogout()
                    void logout(false).then(() => navigate(AUTH_ROUTES.login, { replace: true }))
                  }}
                >
                  <LogOut size={13} aria-hidden="true" />
                  {t('nav.footer.signOut')}
                </button>
              </div>

              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => setDeleteModalOpen(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
                {t('nav.footer.deleteAccount')}
              </button>
            </>
          )}
        </footer>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="header-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('buttons.openMenu')}
            >
              <Menu size={20} />
            </button>

            <div className="header-titles">
              <nav className="breadcrumb" aria-label="Breadcrumb">
                <span>{currentLeaf ? t(currentLeaf.groupLabelKey) : t('app.name')}</span>
                {currentLeaf?.subgroupLabelKey ? (
                  <>
                    <span aria-hidden="true">/</span>
                    <span>{t(currentLeaf.subgroupLabelKey)}</span>
                  </>
                ) : null}
                {currentLeaf ? (
                  <>
                    <span aria-hidden="true">/</span>
                    <span>{t(currentLeaf.labelKey)}</span>
                  </>
                ) : null}
              </nav>
              <h1 className="header-page-title">
                {currentLeaf ? t(currentLeaf.labelKey) : t('app.name')}
              </h1>
            </div>
          </div>

          <div className="header-actions">
            <button type="button" className="btn btn-sm" onClick={openHelp}>
              <HelpCircle size={15} aria-hidden="true" />
              <span className="btn-label-hide-sm">{t('buttons.help')}</span>
            </button>

            <PreferencesControls />
          </div>
        </header>

        {!isOnline ? (
          <div className="offline-banner" role="status">
            <WifiOff size={15} aria-hidden="true" />
            <span>
              Sem conexão com a internet. Os dados já carregados permanecem visíveis; novas
              sincronizações exigem conexão.
            </span>
          </div>
        ) : null}

        {showFilterBar ? <GlobalFilterBar /> : null}

        <main className="app-content">
          <ErrorBoundary key={location.pathname} resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <AssetDrawer />
      <DeleteAccountModal open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} />
    </div>
  )
}
