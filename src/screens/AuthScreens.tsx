import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  MailCheck,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import {
  forgotIdentify,
  forgotReset,
  forgotVerify,
  resendConfirmationLink,
  signInWithDemoAccount,
  signInWithEmail,
  signUpWithVerification,
} from '../data/authService'
import { useAuthStore } from '../data/authStore'
import { normalizeSupabaseError, toTechnicalDiagnostic, type DataError } from '../data/errors'
import { AUTH_ROUTES } from '../data/navigation'
import { getResendCooldownSeconds } from '../data/sessionManager'
import { useUiStore } from '../data/stores'
import { PreferencesControls } from '../ui/PreferencesControls'
import { TechnicalDetails } from '../ui/TechnicalDetails'

const CUSTOM_QUESTION_VALUE = '__custom__'

function isValidEmail(email: string): boolean {
  const trimmed = email.trim()
  if (!trimmed || /\s/.test(trimmed)) return false
  const parts = trimmed.split('@')
  if (parts.length !== 2) return false
  const [local, domain] = parts
  if (!local || !domain || !domain.includes('.')) return false
  const tld = domain.split('.').pop() ?? ''
  return /^[A-Za-z]{2,}$/.test(tld)
}

function formatPhoneMask(raw: string): string {
  const digits = raw.replace(/\D+/g, '').slice(0, 11)
  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)
}

function useResendCooldown(email: string): {
  seconds: number
  refresh: () => void
} {
  const [, setTick] = useState(0)
  const seconds = getResendCooldownSeconds(email)

  useEffect(() => {
    if (seconds <= 0) return
    const timer = window.setInterval(() => {
      setTick((v) => v + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [email, seconds])

  return {
    seconds,
    refresh: () => setTick((v) => v + 1),
  }
}

interface AuthLayoutProps {
  title: string
  subtitle: string
  showTabs?: boolean
  activeTab?: 'login' | 'register'
  children: ReactNode
}

function AuthLayout({
  title,
  subtitle,
  showTabs = false,
  activeTab = 'login',
  children,
}: AuthLayoutProps) {
  const { t } = useTranslation()
  const openHelp = useUiStore((s) => s.openHelp)

  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="brand-mark">
          <span className="brand-dot" aria-hidden="true">
            IS
          </span>
          <span className="brand-text">
            <span className="brand-name">{t('app.name')}</span>
            <span className="brand-signature">Luiz Augusto ( pretobdv )</span>
          </span>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-sm" onClick={openHelp}>
            <HelpCircle size={15} aria-hidden="true" />
            <span className="btn-label-hide-sm">{t('buttons.help')}</span>
          </button>

          <PreferencesControls />
        </div>
      </header>

      <main className="auth-center">
        <section className="auth-card" style={{ maxWidth: 460 }}>
          {showTabs ? (
            <div
              role="tablist"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                padding: 4,
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-1)',
                border: '1px solid var(--line-1)',
              }}
            >
              <Link
                to={AUTH_ROUTES.login}
                role="tab"
                aria-selected={activeTab === 'login'}
                className={`btn btn-sm${activeTab === 'login' ? ' btn-primary' : ' btn-ghost'}`}
                style={{ textDecoration: 'none' }}
              >
                {t('auth.tabs.login')}
              </Link>
              <Link
                to={AUTH_ROUTES.register}
                role="tab"
                aria-selected={activeTab === 'register'}
                className={`btn btn-sm${activeTab === 'register' ? ' btn-primary' : ' btn-ghost'}`}
                style={{ textDecoration: 'none' }}
              >
                {t('auth.tabs.register')}
              </Link>
            </div>
          ) : null}

          <div>
            <h1 style={{ fontSize: 21 }}>{title}</h1>
            <p style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 6 }}>{subtitle}</p>
          </div>

          {children}

          <div
            style={{
              borderTop: '1px solid var(--line-1)',
              paddingTop: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 12,
            }}
          >
            <Link to={AUTH_ROUTES.recoverPassword}>{t('auth.login.forgotLink')}</Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={openHelp}>
              <HelpCircle size={14} aria-hidden="true" />
              {t('buttons.help')}
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}

function getFriendlyErrorMessage(err: DataError, t: (key: string) => string): string {
  if (err.codigo === 'email_not_confirmed') return t('errors.emailNotConfirmed')
  if (err.codigo === 'over_email_send_rate_limit') return t('errors.sendRateLimit')
  if (err.codigo === 'otp_expired') return t('errors.linkExpired')
  return err.mensagem
}

/* ---------- 1. Entrar ---------- */

export function LoginScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setAuthenticatedUser = useAuthStore((s) => s.setAuthenticatedUser)
  const sessionExpiredNotice = useAuthStore((s) => s.sessionExpiredNotice)
  const clearSessionExpiredNotice = useAuthStore((s) => s.clearSessionExpiredNotice)
  const pushToast = useUiStore((s) => s.pushToast)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [keepSignedIn, setKeepSignedIn] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [demoLoading, setDemoLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<DataError | null>(null)
  const [needsConfirmation, setNeedsConfirmation] = useState(false)

  const cooldown = useResendCooldown(email)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setNeedsConfirmation(false)
    clearSessionExpiredNotice()

    if (!isValidEmail(email)) {
      setError({
        consulta: 'auth.validation',
        codigo: 'invalid_email',
        mensagem: t('errors.invalidEmail'),
      })
      return
    }
    if (!password) {
      setError({
        consulta: 'auth.validation',
        codigo: 'empty_password',
        mensagem: t('errors.emptyPassword'),
      })
      return
    }

    setSubmitting(true)
    try {
      const user = await signInWithEmail({ email, password, keepSignedIn })
      await setAuthenticatedUser(user)
      navigate('/analises/visao-geral', { replace: true })
    } catch (err) {
      const normalized = normalizeSupabaseError('auth.signInWithPassword', err).data
      if (normalized.codigo === 'email_not_confirmed') {
        setNeedsConfirmation(true)
      }
      setError(normalized)
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setResending(true)
    try {
      await resendConfirmationLink(email)
      cooldown.refresh()
      pushToast({ message: t('toasts.linkResent') })
    } catch (err) {
      setError(normalizeSupabaseError('auth.resend', err).data)
    } finally {
      setResending(false)
    }
  }

  const handleDemoLogin = async () => {
    setError(null)
    setNeedsConfirmation(false)
    clearSessionExpiredNotice()
    setDemoLoading(true)
    try {
      const user = await signInWithDemoAccount()
      await setAuthenticatedUser(user)
      pushToast({ message: t('toasts.demoWelcome') })
      navigate('/analises/visao-geral', { replace: true })
    } catch (err) {
      setError(normalizeSupabaseError('edge.seed-demo', err).data)
    } finally {
      setDemoLoading(false)
    }
  }

  return (
    <AuthLayout
      title={t('auth.login.title')}
      subtitle={t('auth.login.subtitle')}
      showTabs
      activeTab="login"
    >
      {sessionExpiredNotice ? (
        <div
          className="card"
          role="status"
          style={{ padding: 12, borderColor: 'var(--c2)', background: 'var(--c2-bg)' }}
        >
          <p style={{ fontSize: 13, fontWeight: 500 }}>{t('errors.sessionExpired')}</p>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <label className="field">
          <span className="field-label">{t('recovery.emailLabel')}</span>
          <input
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('auth.register.emailPlaceholder')}
            autoComplete="email"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">{t('auth.register.fieldPassword').replace(/^\d+\.\s*/, '')}</span>
          <input
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={keepSignedIn}
            onChange={(e) => setKeepSignedIn(e.target.checked)}
          />
          <span>{t('auth.login.keepSignedIn')}</span>
        </label>

        {error ? (
          <div className="error-card" style={{ padding: 14 }} role="alert">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <AlertTriangle size={16} style={{ color: 'var(--c5)', flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13 }}>{getFriendlyErrorMessage(error, t)}</div>
            </div>

            {needsConfirmation ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleResend()}
                disabled={resending || cooldown.seconds > 0}
              >
                <RefreshCw size={13} aria-hidden="true" />
                {cooldown.seconds > 0
                  ? t('auth.pending.cooldown', { count: cooldown.seconds })
                  : resending
                    ? t('buttons.resending')
                    : t('buttons.resendLink')}
              </button>
            ) : null}

            <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} />
          </div>
        ) : null}

        <button type="submit" className="btn btn-primary" disabled={submitting || demoLoading}>
          {submitting ? t('buttons.signingIn') : t('buttons.signIn')}
        </button>

        <button
          type="button"
          className="btn"
          onClick={() => void handleDemoLogin()}
          disabled={submitting || demoLoading}
        >
          <Sparkles size={15} style={{ color: 'var(--c2)' }} aria-hidden="true" />
          {demoLoading ? t('buttons.preparingDemo') : t('buttons.demoLogin')}
        </button>
      </form>
    </AuthLayout>
  )
}

/* ---------- 2. Criar conta — 6 campos na ordem exata ---------- */

export function RegisterScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setPendingEmail = useAuthStore((s) => s.setPendingEmail)
  const pushToast = useUiStore((s) => s.pushToast)

  const rawQuestions = t('auth.register.questions', { returnObjects: true })
  const questions = Array.isArray(rawQuestions) ? (rawQuestions as string[]) : []

  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [questionIndex, setQuestionIndex] = useState<string>('0')
  const [customQuestion, setCustomQuestion] = useState('')
  const [resposta, setResposta] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)
  const [error, setError] = useState<DataError | null>(null)

  const emailTouched = email.length > 0
  const emailValid = isValidEmail(email)
  const phoneDigits = telefone.replace(/\D+/g, '')
  const phoneValid = phoneDigits.length === 10 || phoneDigits.length === 11
  const passwordValid = isStrongPassword(password)
  const confirmValid = confirmPassword.length > 0 && confirmPassword === password
  const finalQuestion =
    questionIndex === CUSTOM_QUESTION_VALUE
      ? customQuestion.trim()
      : (questions[Number(questionIndex)] ?? questions[0] ?? '')
  const questionValid = finalQuestion.length >= 5
  const answerValid = resposta.trim().length >= 3

  const cooldown = useResendCooldown(email)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setAlreadyRegistered(false)

    if (!emailValid) {
      setError({
        consulta: 'auth.signUp.validation',
        codigo: 'invalid_email',
        mensagem: t('errors.invalidEmail'),
      })
      return
    }
    if (!phoneValid) {
      setError({
        consulta: 'auth.signUp.validation',
        codigo: 'invalid_phone',
        mensagem: t('errors.invalidPhone'),
      })
      return
    }
    if (!passwordValid) {
      setError({
        consulta: 'auth.signUp.validation',
        codigo: 'weak_password',
        mensagem: t('errors.weakPassword'),
      })
      return
    }
    if (!confirmValid) {
      setError({
        consulta: 'auth.signUp.validation',
        codigo: 'password_mismatch',
        mensagem: t('errors.passwordMismatch'),
      })
      return
    }
    if (!questionValid) {
      setError({
        consulta: 'auth.signUp.validation',
        codigo: 'invalid_question',
        mensagem: t('errors.invalidQuestion'),
      })
      return
    }
    if (!answerValid) {
      setError({
        consulta: 'auth.signUp.validation',
        codigo: 'invalid_answer',
        mensagem: t('errors.invalidAnswer'),
      })
      return
    }

    setSubmitting(true)
    try {
      const result = await signUpWithVerification({
        email,
        telefone: phoneDigits,
        password,
        pergunta: finalQuestion,
        resposta,
      })

      setPendingEmail(result.email)

      if (result.status === 'already_registered') {
        setAlreadyRegistered(true)
        return
      }

      navigate(AUTH_ROUTES.awaitingConfirmation, { replace: true })
    } catch (err) {
      const normalized = normalizeSupabaseError('auth.signUp', err).data
      if (normalized.codigo === 'user_already_exists') {
        setAlreadyRegistered(true)
      }
      setError(normalized)
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendExisting = async () => {
    try {
      await resendConfirmationLink(email)
      cooldown.refresh()
      pushToast({ message: t('toasts.linkResent') })
    } catch (err) {
      setError(normalizeSupabaseError('auth.resend', err).data)
    }
  }

  return (
    <AuthLayout
      title={t('auth.register.title')}
      subtitle={t('auth.register.subtitle')}
      showTabs
      activeTab="register"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <label className="field">
          <span className="field-label">{t('auth.register.fieldEmail')}</span>
          <input
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('auth.register.emailPlaceholder')}
            autoComplete="email"
            required
          />
          {emailTouched && !emailValid ? (
            <span style={{ fontSize: 11, color: 'var(--c5)' }}>
              {t('auth.register.emailInvalidLive')}
            </span>
          ) : null}
        </label>

        <label className="field">
          <span className="field-label">{t('auth.register.fieldPhone')}</span>
          <input
            type="tel"
            className="input"
            value={telefone}
            onChange={(e) => setTelefone(formatPhoneMask(e.target.value))}
            placeholder={t('auth.register.phonePlaceholder')}
            autoComplete="tel"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">{t('auth.register.fieldPassword')}</span>
          <input
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('auth.register.passwordPlaceholder')}
            autoComplete="new-password"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">{t('auth.register.fieldConfirmPassword')}</span>
          <input
            type="password"
            className="input"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t('auth.register.confirmPlaceholder')}
            autoComplete="new-password"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">{t('auth.register.fieldQuestion')}</span>
          <select
            className="select"
            value={questionIndex}
            onChange={(e) => setQuestionIndex(e.target.value)}
          >
            {questions.map((q, idx) => (
              <option key={idx} value={String(idx)}>
                {q}
              </option>
            ))}
            <option value={CUSTOM_QUESTION_VALUE}>
              {t('auth.register.customQuestionOption')}
            </option>
          </select>
        </label>

        {questionIndex === CUSTOM_QUESTION_VALUE ? (
          <label className="field">
            <span className="field-label">{t('auth.register.fieldCustomQuestion')}</span>
            <input
              type="text"
              className="input"
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              placeholder={t('auth.register.customQuestionPlaceholder')}
              required
            />
          </label>
        ) : null}

        <label className="field">
          <span className="field-label">{t('auth.register.fieldAnswer')}</span>
          <input
            type="text"
            className="input"
            value={resposta}
            onChange={(e) => setResposta(e.target.value)}
            placeholder={t('auth.register.answerPlaceholder')}
            required
          />
          <span style={{ fontSize: 11, color: 'var(--text-2)' }}>
            {t('auth.register.answerHint')}
          </span>
        </label>

        {alreadyRegistered ? (
          <div
            className="card"
            role="status"
            style={{ padding: 14, borderColor: 'var(--c2)', background: 'var(--c2-bg)' }}
          >
            <p style={{ fontSize: 13, marginBottom: 10 }}>
              {t('auth.register.alreadyRegisteredNotice')}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleResendExisting()}
                disabled={cooldown.seconds > 0}
              >
                {cooldown.seconds > 0
                  ? t('auth.pending.cooldown', { count: cooldown.seconds })
                  : t('buttons.resendLink')}
              </button>
              <Link
                to={AUTH_ROUTES.login}
                className="btn btn-sm btn-primary"
                style={{ textDecoration: 'none' }}
              >
                {t('buttons.signIn')}
              </Link>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="error-card" style={{ padding: 14 }} role="alert">
            <p style={{ fontSize: 13 }}>{getFriendlyErrorMessage(error, t)}</p>
            <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} />
          </div>
        ) : null}

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? t('buttons.creatingAccount') : t('buttons.createAccount')}
        </button>
      </form>
    </AuthLayout>
  )
}

/* ---------- 3. Aguardando confirmação ---------- */

export function AwaitingConfirmationScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const pendingEmail = useAuthStore((s) => s.pendingEmail)
  const pushToast = useUiStore((s) => s.pushToast)

  const [emailInput, setEmailInput] = useState(pendingEmail)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<DataError | null>(null)
  const activeEmail = pendingEmail || emailInput
  const cooldown = useResendCooldown(activeEmail)

  const handleResend = async () => {
    setError(null)
    if (!isValidEmail(activeEmail)) {
      setError({
        consulta: 'auth.resend',
        codigo: 'invalid_email',
        mensagem: t('errors.invalidEmail'),
      })
      return
    }

    setResending(true)
    try {
      await resendConfirmationLink(activeEmail)
      cooldown.refresh()
      pushToast({ message: t('toasts.linkResent') })
    } catch (err) {
      setError(normalizeSupabaseError('auth.resend', err).data)
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout title={t('auth.pending.title')} subtitle={t('auth.pending.body')}>
      <div
        className="card"
        style={{
          padding: 14,
          background: 'var(--bg-1)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <MailCheck size={20} style={{ color: 'var(--c1)', flexShrink: 0 }} aria-hidden="true" />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
            {t('auth.pending.registeredEmailLabel')}
          </div>
          <div className="mono" style={{ fontSize: 14, fontWeight: 600, wordBreak: 'break-all' }}>
            {activeEmail || '—'}
          </div>
        </div>
      </div>

      {!pendingEmail ? (
        <label className="field">
          <span className="field-label">{t('auth.pending.resendEmailLabel')}</span>
          <input
            type="email"
            className="input"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder={t('auth.register.emailPlaceholder')}
          />
        </label>
      ) : null}

      <div
        className="card"
        role="status"
        style={{
          padding: 12,
          borderColor: 'var(--c2)',
          background: 'var(--c2-bg)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          fontSize: 13,
        }}
      >
        <AlertTriangle size={16} style={{ color: 'var(--c2)', flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <div>
          <strong>{t('auth.pending.spamTitle')}</strong>
          <p style={{ marginTop: 2, color: 'var(--text-1)' }}>{t('auth.pending.spamBody')}</p>
        </div>
      </div>

      <p style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('auth.pending.validity')}</p>
      <p style={{ fontSize: 12, color: 'var(--text-3)' }}>
        No celular ou app instalado (PWA/APK): se o link abrir no navegador, basta confirmar por lá
        e voltar ao app para entrar com a mesma conta.
      </p>

      {error ? (
        <div className="error-card" style={{ padding: 14 }} role="alert">
          <p style={{ fontSize: 13 }}>{getFriendlyErrorMessage(error, t)}</p>
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
        </div>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void handleResend()}
          disabled={resending || cooldown.seconds > 0}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {cooldown.seconds > 0
            ? t('auth.pending.cooldown', { count: cooldown.seconds })
            : resending
              ? t('buttons.resending')
              : t('buttons.resendLink')}
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className="btn" onClick={() => navigate(AUTH_ROUTES.register)}>
            {t('buttons.changeEmail')}
          </button>
          <button type="button" className="btn" onClick={() => navigate(AUTH_ROUTES.login)}>
            {t('buttons.backToLogin')}
          </button>
        </div>
      </div>
    </AuthLayout>
  )
}

/* ---------- 4. Link inválido ou expirado ---------- */

export function EmailConfirmationScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const pkceError = useAuthStore((s) => s.pkceError)
  const clearPkceError = useAuthStore((s) => s.clearPkceError)
  const pendingEmail = useAuthStore((s) => s.pendingEmail)
  const pushToast = useUiStore((s) => s.pushToast)

  const [email, setEmail] = useState(pendingEmail)
  const [resending, setResending] = useState(false)
  const [resendError, setResendError] = useState<DataError | null>(null)
  const cooldown = useResendCooldown(email)

  const handleResend = async () => {
    setResendError(null)
    if (!isValidEmail(email)) {
      setResendError({
        consulta: 'auth.resend',
        codigo: 'invalid_email',
        mensagem: t('errors.invalidEmail'),
      })
      return
    }
    setResending(true)
    try {
      await resendConfirmationLink(email)
      cooldown.refresh()
      pushToast({ message: t('toasts.linkResent') })
    } catch (err) {
      setResendError(normalizeSupabaseError('auth.resend', err).data)
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout
      title={pkceError ? t('auth.verify.titleInvalid') : t('auth.verify.titleDefault')}
      subtitle={pkceError ? t('auth.verify.subtitleInvalid') : t('auth.verify.subtitleDefault')}
    >
      {pkceError ? (
        <div className="error-card" style={{ padding: 14 }} role="alert">
          <p style={{ fontSize: 13 }}>{getFriendlyErrorMessage(pkceError, t)}</p>
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(pkceError)} defaultOpen />
        </div>
      ) : null}

      <label className="field">
        <span className="field-label">{t('auth.verify.resendLabel')}</span>
        <input
          type="email"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('auth.register.emailPlaceholder')}
        />
      </label>

      {resendError ? (
        <div className="error-card" style={{ padding: 14 }} role="alert">
          <p style={{ fontSize: 13 }}>{getFriendlyErrorMessage(resendError, t)}</p>
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(resendError)} />
        </div>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void handleResend()}
          disabled={resending || cooldown.seconds > 0}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {cooldown.seconds > 0
            ? t('auth.pending.cooldown', { count: cooldown.seconds })
            : resending
              ? t('buttons.resending')
              : t('buttons.resendLink')}
        </button>

        <button
          type="button"
          className="btn"
          onClick={() => {
            clearPkceError()
            navigate(AUTH_ROUTES.login)
          }}
        >
          {t('buttons.backToLogin')}
        </button>
      </div>
    </AuthLayout>
  )
}

/* ---------- 5. Recuperação de senha em 3 etapas ---------- */

export function RecoverPasswordScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const pushToast = useUiStore((s) => s.pushToast)

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [questionText, setQuestionText] = useState('')
  const [resposta, setResposta] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<DataError | null>(null)

  const handleStep1 = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await forgotIdentify(email, telefone)
      setQuestionText(res.pergunta)
      setStep(2)
    } catch (err) {
      setError(normalizeSupabaseError('edge.forgot-identify', err).data)
    } finally {
      setLoading(false)
    }
  }

  const handleStep2 = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await forgotVerify(email, resposta)
      setResetToken(res.resetToken)
      setStep(3)
    } catch (err) {
      setError(normalizeSupabaseError('edge.forgot-verify', err).data)
    } finally {
      setLoading(false)
    }
  }

  const handleStep3 = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!isStrongPassword(newPassword)) {
      setError({
        consulta: 'edge.forgot-reset',
        codigo: 'weak_password',
        mensagem: t('errors.weakPassword'),
      })
      return
    }
    if (newPassword !== confirmPassword) {
      setError({
        consulta: 'edge.forgot-reset',
        codigo: 'password_mismatch',
        mensagem: t('errors.passwordMismatch'),
      })
      return
    }

    setLoading(true)
    try {
      await forgotReset(resetToken, newPassword, confirmPassword)
      pushToast({ message: t('toasts.passwordUpdated') })
      navigate(AUTH_ROUTES.login, { replace: true })
    } catch (err) {
      setError(normalizeSupabaseError('edge.forgot-reset', err).data)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={t('recovery.title', { step })}
      subtitle={t('recovery.subtitle')}
    >
      {step === 1 ? (
        <form
          onSubmit={(e) => void handleStep1(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <label className="field">
            <span className="field-label">{t('recovery.emailLabel')}</span>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.register.emailPlaceholder')}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">{t('recovery.phoneLabel')}</span>
            <input
              type="tel"
              className="input"
              value={telefone}
              onChange={(e) => setTelefone(formatPhoneMask(e.target.value))}
              placeholder={t('auth.register.phonePlaceholder')}
              required
            />
          </label>

          <div
            className="card"
            style={{ padding: 10, background: 'var(--bg-1)', fontSize: 12, color: 'var(--text-2)' }}
          >
            <strong>{t('recovery.demoHintTitle')}</strong> <span className="mono">demo@b3.app</span>{' '}
            · <span className="mono">(11) 98888-7777</span> · {t('recovery.demoHintAnswer')}{' '}
            <span className="mono">thor</span>
          </div>

          {error ? (
            <div className="error-card" style={{ padding: 14 }} role="alert">
              <p style={{ fontSize: 13 }}>{error.mensagem}</p>
              <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} />
            </div>
          ) : null}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <KeyRound size={14} aria-hidden="true" />
            {loading ? t('recovery.verifying') : t('buttons.continue')}
          </button>
        </form>
      ) : null}

      {step === 2 ? (
        <form
          onSubmit={(e) => void handleStep2(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="card" style={{ padding: 12, background: 'var(--bg-1)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 4 }}>
              {t('recovery.yourQuestionLabel')}
            </div>
            {/* Texto exato do usuário — nunca traduzir */}
            <div style={{ fontSize: 14, fontWeight: 600 }}>{questionText}</div>
          </div>

          <label className="field">
            <span className="field-label">{t('recovery.answerLabel')}</span>
            <input
              type="text"
              className="input"
              value={resposta}
              onChange={(e) => setResposta(e.target.value)}
              placeholder={t('recovery.answerPlaceholder')}
              required
            />
          </label>

          {error ? (
            <div className="error-card" style={{ padding: 14 }} role="alert">
              <p style={{ fontSize: 13 }}>{error.mensagem}</p>
              <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} />
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={() => setStep(1)} disabled={loading}>
              {t('buttons.back')}
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
              {loading ? t('buttons.validating') : t('buttons.validateAnswer')}
            </button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <form
          onSubmit={(e) => void handleStep3(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div
            className="card"
            style={{
              padding: 10,
              background: 'var(--c1-bg)',
              borderColor: 'var(--c1)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
            }}
          >
            <CheckCircle2 size={16} style={{ color: 'var(--c1)' }} aria-hidden="true" />
            <span>{t('recovery.answerValidatedBanner')}</span>
          </div>

          <label className="field">
            <span className="field-label">{t('recovery.newPasswordLabel')}</span>
            <input
              type="password"
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('auth.register.passwordPlaceholder')}
              autoComplete="new-password"
              required
            />
          </label>

          <label className="field">
            <span className="field-label">{t('recovery.confirmNewPasswordLabel')}</span>
            <input
              type="password"
              className="input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('auth.register.confirmPlaceholder')}
              autoComplete="new-password"
              required
            />
          </label>

          {error ? (
            <div className="error-card" style={{ padding: 14 }} role="alert">
              <p style={{ fontSize: 13 }}>{error.mensagem}</p>
              <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} />
            </div>
          ) : null}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t('buttons.saving') : t('buttons.saveNewPassword')}
          </button>
        </form>
      ) : null}

      <div style={{ marginTop: 4 }}>
        <Link to={AUTH_ROUTES.login} style={{ fontSize: 12 }}>
          ← {t('buttons.backToLogin')}
        </Link>
      </div>
    </AuthLayout>
  )
}
