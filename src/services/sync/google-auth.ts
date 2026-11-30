const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const SHEETS_FILE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.file';

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { message?: string }) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

function ensureGisScriptLoaded(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoadPromise = null;
        reject(new Error('Gagal memuat skrip Google Identity Services. Periksa koneksi internet Anda.'));
      };
      document.head.append(script);
    });
  }
  return gisLoadPromise;
}

export async function requestGoogleSheetsAccessToken(clientId: string): Promise<string> {
  const cleanClientId = clientId.trim();
  if (!cleanClientId) {
    throw new Error('Masukkan Google OAuth Client ID terlebih dahulu.');
  }

  await ensureGisScriptLoaded();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services belum siap.');
  }

  const { promise, resolve, reject } = Promise.withResolvers<string>();

  try {
    const tokenClient = oauth2.initTokenClient({
      client_id: cleanClientId,
      scope: SHEETS_FILE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Otorisasi Google dibatalkan.'));
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Gagal membuka popup login Google.'));
      }
    });
    tokenClient.requestAccessToken({ prompt: '' });
  } catch (err) {
    reject(err);
  }

  return promise;
}
