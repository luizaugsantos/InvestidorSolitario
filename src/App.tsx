import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuthStore } from './data/authStore'
import { AUTH_ROUTES } from './data/navigation'
import { applyThemeToDom, usePreferencesStore } from './data/stores'
import i18n from './i18n'
import {
  PrecoMedioScreen,
  PrazosScreen,
  RendaFixaTesouroScreen,
  RendaProventosScreen,
  RiscoConcentracaoScreen,
} from './screens/AdvancedAnalyticsScreens'
import { ArquivosSnapshotsScreen } from './screens/ArquivosSnapshotsScreen'
import {
  AwaitingConfirmationScreen,
  EmailConfirmationScreen,
  LoginScreen,
  RecoverPasswordScreen,
  RegisterScreen,
} from './screens/AuthScreens'
import {
  DeParaAtivosScreen,
  DeParaInstituicoesScreen,
  DeParaMovimentacoesScreen,
  PendenciasScreen,
} from './screens/DeParaScreens'
import {
  ConsolidacaoScreen,
  RegrasLimpezaScreen,
  ValidacaoScreen,
} from './screens/PreparacaoScreens'
import { TransacoesScreen } from './screens/TransacoesScreen'
import {
  AlocacoesScreen,
  AportesLucroScreen,
  AtivosAgregadosScreen,
  LiquidezScreen,
  OutrosKpisScreen,
  VisaoGeralScreen,
} from './screens/VisualAnalyticsScreens'
import { AppShell } from './ui/AppShell'
import { HelpOverlay } from './ui/HelpOverlay'
import { ToastRegion } from './ui/ToastRegion'

function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const pkceError = useAuthStore((s) => s.pkceError)

  if (pkceError) {
    return <Navigate to={AUTH_ROUTES.emailConfirmation} replace />
  }

  if (status !== 'authenticated' || !user?.email_confirmed_at) {
    return <Navigate to={AUTH_ROUTES.login} replace />
  }

  return <>{children}</>
}

function GuestOnly({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const pkceError = useAuthStore((s) => s.pkceError)

  if (pkceError) {
    return <Navigate to={AUTH_ROUTES.emailConfirmation} replace />
  }

  if (status === 'authenticated' && user?.email_confirmed_at) {
    return <Navigate to="/analises/visao-geral" replace />
  }

  return <>{children}</>
}

export function App() {
  const { t } = useTranslation()
  const theme = usePreferencesStore((s) => s.theme)
  const syncSystemTheme = usePreferencesStore((s) => s.syncSystemTheme)
  const language = usePreferencesStore((s) => s.language)
  const authStatus = useAuthStore((s) => s.status)
  const bootstrapAuth = useAuthStore((s) => s.bootstrap)

  useEffect(() => {
    applyThemeToDom(theme)
    if (theme !== 'system' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => syncSystemTheme()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme, syncSystemTheme])

  useEffect(() => {
    document.documentElement.setAttribute('lang', language)
    if (i18n.language !== language) {
      void i18n.changeLanguage(language)
    }
  }, [language])

  useEffect(() => {
    void bootstrapAuth()
  }, [bootstrapAuth])

  if (authStatus === 'booting') {
    return (
      <div className="auth-shell">
        <main className="auth-center">
          <div className="auth-card" style={{ textAlign: 'center', maxWidth: 360 }}>
            <div className="brand-mark" style={{ justifyContent: 'center' }}>
              <span className="brand-dot" aria-hidden="true">
                IS
              </span>
              <span className="brand-text">
                <span className="brand-name">{t('app.name')}</span>
                <span className="brand-signature">Luiz Augusto ( pretobdv )</span>
              </span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('app.validatingSession')}</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <HashRouter>
      <Routes>
        {/* Telas de autenticação fora da árvore principal */}
        <Route
          path={AUTH_ROUTES.login}
          element={
            <GuestOnly>
              <LoginScreen />
            </GuestOnly>
          }
        />
        <Route
          path={AUTH_ROUTES.register}
          element={
            <GuestOnly>
              <RegisterScreen />
            </GuestOnly>
          }
        />
        <Route path={AUTH_ROUTES.awaitingConfirmation} element={<AwaitingConfirmationScreen />} />
        <Route path={AUTH_ROUTES.emailConfirmation} element={<EmailConfirmationScreen />} />
        <Route path={AUTH_ROUTES.recoverPassword} element={<RecoverPasswordScreen />} />

        {/* Shell principal protegido com exatamente as 20 telas-folha (§4.1) */}
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/analises/visao-geral" replace />} />

          {/* Análises Visuais (6 folhas) */}
          <Route path="/analises/visao-geral" element={<VisaoGeralScreen />} />
          <Route path="/analises/alocacoes" element={<AlocacoesScreen />} />
          <Route path="/analises/liquidez" element={<LiquidezScreen />} />
          <Route path="/analises/ativos-agregados" element={<AtivosAgregadosScreen />} />
          <Route path="/analises/aportes-lucro" element={<AportesLucroScreen />} />
          <Route path="/analises/outros-kpis" element={<OutrosKpisScreen />} />

          {/* Análise Avançada (5 folhas — Módulo 11) */}
          <Route path="/analise-avancada/preco-medio" element={<PrecoMedioScreen />} />
          <Route path="/analise-avancada/renda-fixa-tesouro" element={<RendaFixaTesouroScreen />} />
          <Route path="/analise-avancada/prazos" element={<PrazosScreen />} />
          <Route path="/analise-avancada/renda-proventos" element={<RendaProventosScreen />} />
          <Route path="/analise-avancada/risco-concentracao" element={<RiscoConcentracaoScreen />} />

          {/* Configurações → Dados e Upload (3 folhas) */}
          <Route path="/configuracoes/dados/arquivos" element={<ArquivosSnapshotsScreen />} />
          <Route path="/configuracoes/dados/transacoes" element={<TransacoesScreen />} />
          <Route path="/configuracoes/dados/pendencias" element={<PendenciasScreen />} />

          {/* Configurações → De Para (3 folhas) */}
          <Route path="/configuracoes/de-para/ativos" element={<DeParaAtivosScreen />} />
          <Route path="/configuracoes/de-para/instituicoes" element={<DeParaInstituicoesScreen />} />
          <Route path="/configuracoes/de-para/movimentacoes" element={<DeParaMovimentacoesScreen />} />

          {/* Configurações → Preparação de Dados (3 folhas — sem Série Histórica) */}
          <Route path="/configuracoes/preparacao/regras" element={<RegrasLimpezaScreen />} />
          <Route path="/configuracoes/preparacao/consolidacao" element={<ConsolidacaoScreen />} />
          <Route path="/configuracoes/preparacao/validacao" element={<ValidacaoScreen />} />

          <Route path="*" element={<Navigate to="/analises/visao-geral" replace />} />
        </Route>
      </Routes>

      <HelpOverlay />
      <ToastRegion />
    </HashRouter>
  )
}

export default App
