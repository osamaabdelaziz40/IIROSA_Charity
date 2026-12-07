declare global {
  interface Window {
    __IIROSA_CONFIG__?: {
      apiUrl?: string;
    };
  }
}

export const environment = {
  production: false,
  get apiUrl(): string {
    return window.__IIROSA_CONFIG__?.apiUrl?.trim().replace(/\/+$/, '') || 'http://localhost:60961';
  }
};
