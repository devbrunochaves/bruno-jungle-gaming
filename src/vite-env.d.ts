/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_MOCKS?: string
  readonly VITE_API_URL?: string
  readonly VITE_SOCKET_URL?: string
  readonly VITE_API_TIMEOUT_MS?: string
  readonly VITE_ORDER_TIMEOUT_MS?: string
  readonly VITE_SHOW_MOCK_PANEL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
