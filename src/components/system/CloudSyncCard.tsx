import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Link2,
  RefreshCw,
} from 'lucide-react'
import type { CloudSyncState } from '../../hooks/useCrmStore'
import {
  validateGasUrl,
  type GasConfig,
  type GasPingResult,
} from '../../services/storage'

interface CloudSyncCardProps {
  cloudSync: CloudSyncState
  onTestConnection: (config: GasConfig) => Promise<GasPingResult>
  onUpdateGasConfig: (
    nextConfig: GasConfig,
    options?: { autoPull?: boolean },
  ) => Promise<{ ok: boolean; message: string }>
  onPullFromCloud: (
    overrideConfig?: GasConfig,
  ) => Promise<{ ok: boolean; initialized: boolean; message: string }>
  onPushToCloud: (
    overrideConfig?: GasConfig,
  ) => Promise<{ ok: boolean; message: string }>
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return '尚未同步'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

export function CloudSyncCard({
  cloudSync,
  onTestConnection,
  onUpdateGasConfig,
  onPullFromCloud,
  onPushToCloud,
  onShowToast,
}: CloudSyncCardProps) {
  const [webAppUrl, setWebAppUrl] = useState(cloudSync.config.webAppUrl)
  const [apiToken, setApiToken] = useState(cloudSync.config.apiToken)
  const [testing, setTesting] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [testInfo, setTestInfo] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setWebAppUrl(cloudSync.config.webAppUrl)
    setApiToken(cloudSync.config.apiToken)
  }, [cloudSync.config.webAppUrl, cloudSync.config.apiToken])

  const buildDraftConfig = (enabled: boolean): GasConfig => ({
    enabled,
    webAppUrl: webAppUrl.trim(),
    apiToken: apiToken.trim(),
  })

  const handleTest = async () => {
    const err = validateGasUrl(webAppUrl)
    if (err) {
      setLocalError(err)
      setTestInfo(null)
      return
    }
    setLocalError(null)
    setTestInfo(null)
    setTesting(true)
    try {
      const res = await onTestConnection(buildDraftConfig(true))
      const msg = `連線成功：${res.spreadsheetName}（${res.sheets.join(' / ')}）`
      setTestInfo(msg)
      onShowToast('Google Sheets 連線測試成功', 'success')
    } catch (error) {
      const msg = error instanceof Error ? error.message : '無法連線至 Apps Script'
      setLocalError(msg)
      onShowToast('連線測試失敗，請檢查部署權限', 'warning')
    } finally {
      setTesting(false)
    }
  }

  const handleEnableCloud = async () => {
    const err = validateGasUrl(webAppUrl)
    if (err) {
      setLocalError(err)
      return
    }
    setLocalError(null)
    setActionBusy(true)
    try {
      const result = await onUpdateGasConfig(buildDraftConfig(true), {
        autoPull: true,
      })
      if (result.ok) {
        onShowToast(result.message, 'success')
      } else {
        setLocalError(result.message)
        onShowToast(result.message, 'warning')
      }
    } finally {
      setActionBusy(false)
    }
  }

  const handleDisableCloud = async () => {
    setLocalError(null)
    setTestInfo(null)
    const result = await onUpdateGasConfig(buildDraftConfig(false))
    onShowToast(result.message)
  }

  const handleManualPull = async () => {
    const err = validateGasUrl(webAppUrl)
    if (err) {
      setLocalError(err)
      return
    }
    setLocalError(null)
    setActionBusy(true)
    try {
      const draft = buildDraftConfig(true)
      const result = await onPullFromCloud(draft)
      if (result.ok) {
        onShowToast(result.message, 'success')
      } else {
        setLocalError(result.message)
        onShowToast(result.message, 'warning')
      }
    } finally {
      setActionBusy(false)
    }
  }

  const handleManualPush = async () => {
    const err = validateGasUrl(webAppUrl)
    if (err) {
      setLocalError(err)
      return
    }
    setLocalError(null)
    setActionBusy(true)
    try {
      const draft = buildDraftConfig(true)
      await onUpdateGasConfig(draft, { autoPull: false })
      const result = await onPushToCloud(draft)
      if (result.ok) {
        onShowToast(result.message, 'success')
      } else {
        setLocalError(result.message)
        onShowToast(result.message, 'warning')
      }
    } finally {
      setActionBusy(false)
    }
  }

  const isBusy =
    testing ||
    actionBusy ||
    cloudSync.status === 'loading' ||
    cloudSync.status === 'saving'

  const statusPill =
    cloudSync.status === 'synced'
      ? {
          label: '雲端已連線',
          cls: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
        }
      : cloudSync.status === 'loading' || cloudSync.status === 'saving'
        ? {
            label: '同步處理中',
            cls: 'border-amber-200/80 bg-amber-50 text-amber-800',
          }
        : cloudSync.status === 'error'
          ? {
              label: '同步異常',
              cls: 'border-rose-200/80 bg-rose-50 text-rose-700',
            }
          : {
              label: '本機模式',
              cls: 'border-slate-200 bg-[#F4F6FA] text-slate-600',
            }

  return (
    <article
      id="cloud-sync-settings"
      className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 shrink-0 text-[#1C2541]" strokeWidth={2} />
            <h3 className="truncate text-[15px] font-bold text-[#0F172A]">
              Google Sheets 雲端同步
            </h3>
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
            對應分頁：Leads、Clients、Tweaks、Settings（本機自動快取防離線遺失）
          </p>
        </div>

        <span
          className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusPill.cls}`}
        >
          {statusPill.label}
        </span>
      </div>

      {/* Sync Meta */}
      {cloudSync.config.enabled && (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs">
          <span className="text-[#94A3B8]">最後雲端同步</span>
          <span className="font-semibold tabular-nums text-[#334155]">
            {formatSyncTime(cloudSync.lastSyncedAt)}
          </span>
        </div>
      )}

      {/* Inputs */}
      <div className="mt-3.5 space-y-3">
        <div>
          <label
            htmlFor="gas-webapp-url"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            Apps Script 網頁應用程式網址（/exec）
          </label>
          <input
            id="gas-webapp-url"
            type="url"
            placeholder="https://script.google.com/macros/s/.../exec"
            value={webAppUrl}
            onChange={(e) => {
              setWebAppUrl(e.target.value)
              setLocalError(null)
            }}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="gas-api-token"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            API 存取金鑰（選填，需與 Code.gs 一致）
          </label>
          <input
            id="gas-api-token"
            type="password"
            placeholder="若 Code.gs 的 API_TOKEN 留空則免填"
            value={apiToken}
            onChange={(e) => setApiToken(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
          />
        </div>
      </div>

      {/* Inline Feedback Messages */}
      {testInfo && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
          <span>{testInfo}</span>
        </div>
      )}

      {(localError || cloudSync.error) && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700">
          {localError || cloudSync.error}
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="mt-4 flex flex-col gap-2 sm:grid sm:grid-cols-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={handleTest}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-[#F4F6FA] px-4 text-sm font-semibold text-[#1C2541] transition-all duration-150 hover:bg-slate-200/70 active:scale-[0.98] disabled:opacity-50"
        >
          {testing ? (
            <RefreshCw className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2} />
          ) : (
            <Link2 className="h-4 w-4 shrink-0" strokeWidth={2} />
          )}
          <span>{testing ? '測試連線中...' : '測試連線'}</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={handleEnableCloud}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98] disabled:opacity-50"
        >
          <Cloud className="h-4 w-4 shrink-0 text-[#E5B85B]" strokeWidth={2} />
          <span>
            {cloudSync.config.enabled ? '儲存並重新連線' : '啟用雲端同步'}
          </span>
        </button>
      </div>

      {/* Manual Pull / Push Controls */}
      {webAppUrl.trim() && (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleManualPull}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-[13px] font-semibold text-[#334155] transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
          >
            <CloudDownload className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span>從雲端讀取</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleManualPush}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-[13px] font-semibold text-[#334155] transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
          >
            <CloudUpload className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span>上傳至雲端</span>
          </button>
        </div>
      )}

      {cloudSync.config.enabled && (
        <button
          type="button"
          disabled={isBusy}
          onClick={handleDisableCloud}
          className="mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <CloudOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
          <span>暫停雲端同步，切回本機模式</span>
        </button>
      )}
    </article>
  )
}
