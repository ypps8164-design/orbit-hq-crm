/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GAS_WEB_APP_URL?: string
  readonly VITE_GAS_API_TOKEN?: string
  readonly VITE_APP_PASSCODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
