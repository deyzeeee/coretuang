import { useId, useState } from 'preact/hooks';
import {
  Check,
  Cloud,
  Download,
  ExternalLink,
  KeyRound,
  Palette,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Zap
} from 'lucide-preact';
import {
  clearApiKey,
  disablePin,
  saveApiKey,
  setupOrChangePin,
  updateLockAppOnBoot
} from '../db/vault';
import { testGeminiApiKey } from '../services/ai/gemini-client';
import {
  exportJsonBackupFile,
  generateTransactionsCsv,
  importJsonBackupText,
  triggerFileDownload
} from '../services/sync/csv-backup';
import { requestGoogleSheetsAccessToken } from '../services/sync/google-auth';
import {
  createCoretUangSpreadsheet,
  saveSyncConfig,
  syncWithGoogleSheets
} from '../services/sync/sheets-sync';
import { todayPlainDate } from '../services/temporal-helpers';
import {
  categoriesSignal,
  reloadFinanceState,
  showToast,
  syncConfigSignal,
  transactionsSignal,
  walletsSignal
} from '../state/finance.signals';
import {
  getActiveSessionPin,
  refreshVaultStatus,
  resolveUsableApiKey,
  setSessionCredentials,
  vaultStatusSignal
} from '../state/security.signals';
import { activeThemeSignal, applySketchTheme, SKETCH_THEMES } from '../styles/themes';
import { PinPadField } from '../components/security/PinPadField';
import { ThemeMascotDoodle } from '../components/sketchy/ThemeDoodles';

export function SettingsPage() {
  const vault = vaultStatusSignal.value;
  const syncCfg = syncConfigSignal.value;
  const activeTheme = activeThemeSignal.value;

  const apiKeyInputId = useId();
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [pinForApiKey, setPinForApiKey] = useState('');
  const [apiBusy, setApiBusy] = useState(false);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [lockOnBoot, setLockOnBoot] = useState(vault.lockAppOnBoot);
  const [pinBusy, setPinBusy] = useState(false);

  const clientIdInputId = useId();
  const sheetIdInputId = useId();
  const [clientId, setClientId] = useState(syncCfg.clientId ?? '');
  const [spreadsheetId, setSpreadsheetId] = useState(syncCfg.spreadsheetId ?? '');
  const [syncBusy, setSyncBusy] = useState(false);

  const importFileId = useId();

  const handleSaveApiKey = async (e: Event) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setApiBusy(true);
    try {
      const effectivePin = getActiveSessionPin() ?? pinForApiKey;
      await saveApiKey(apiKeyInput.trim(), vault.hasPin ? effectivePin : undefined);
      setSessionCredentials(vault.hasPin ? effectivePin : null, apiKeyInput.trim());
      setApiKeyInput('');
      setPinForApiKey('');
      await refreshVaultStatus();
      showToast('API Key tersimpan', 'good');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan API Key', 'warn');
    } finally {
      setApiBusy(false);
    }
  };

  const handleTestKey = async () => {
    setApiBusy(true);
    try {
      const candidate = apiKeyInput.trim() || (await resolveUsableApiKey()) || '';
      if (!candidate) {
        showToast('Isi API Key dulu', 'info');
        return;
      }
      const ok = await testGeminiApiKey(candidate);
      if (ok) showToast('Koneksi Gemini berhasil', 'good');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Tes kunci gagal', 'warn');
    } finally {
      setApiBusy(false);
    }
  };

  const handleClearKey = async () => {
    await clearApiKey();
    setSessionCredentials(getActiveSessionPin(), null);
    await refreshVaultStatus();
    showToast('API Key dihapus', 'info');
  };

  const handleSavePin = async (e: Event) => {
    e.preventDefault();
    setPinBusy(true);
    try {
      const oldPin = vault.hasPin ? (currentPin || getActiveSessionPin() || '') : undefined;
      await setupOrChangePin(newPin, lockOnBoot, oldPin);
      setSessionCredentials(newPin);
      setCurrentPin('');
      setNewPin('');
      await refreshVaultStatus();
      showToast('PIN disimpan', 'good');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengatur PIN', 'warn');
    } finally {
      setPinBusy(false);
    }
  };

  const handleToggleBootLock = async (checked: boolean) => {
    setLockOnBoot(checked);
    if (!vault.hasPin) return;
    const activePin = currentPin || getActiveSessionPin();
    if (!activePin) {
      showToast('Isi PIN Lama dulu', 'warn');
      setLockOnBoot(vault.lockAppOnBoot);
      return;
    }
    try {
      await updateLockAppOnBoot(activePin, checked);
      await refreshVaultStatus();
      showToast(checked ? 'Kunci otomatis aktif' : 'Kunci otomatis mati', 'info');
    } catch (err) {
      setLockOnBoot(vault.lockAppOnBoot);
      showToast(err instanceof Error ? err.message : 'Gagal mengubah kunci', 'warn');
    }
  };

  const handleDisablePin = async () => {
    const pinToUse = currentPin || getActiveSessionPin() || '';
    if (!pinToUse) {
      showToast('Isi PIN dulu', 'warn');
      return;
    }
    setPinBusy(true);
    try {
      await disablePin(pinToUse);
      setSessionCredentials(null);
      setCurrentPin('');
      await refreshVaultStatus();
      showToast('PIN dimatikan', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PIN salah', 'warn');
    } finally {
      setPinBusy(false);
    }
  };

  const handleGoogleSync = async () => {
    if (!clientId.trim()) {
      showToast('Isi Google Client ID dulu', 'warn');
      return;
    }
    setSyncBusy(true);
    try {
      await saveSyncConfig({ clientId: clientId.trim(), spreadsheetId: spreadsheetId.trim() || undefined });
      const token = await requestGoogleSheetsAccessToken(clientId.trim());

      let targetSheetId = spreadsheetId.trim();
      if (!targetSheetId) {
        const created = await createCoretUangSpreadsheet(token);
        targetSheetId = created.spreadsheetId;
        setSpreadsheetId(created.spreadsheetId);
      }

      const result = await syncWithGoogleSheets(token, targetSheetId);
      await reloadFinanceState();
      showToast(`Sinkron (${result.pushed} kirim, ${result.pulled} tarik)`, 'good');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sinkronisasi gagal', 'warn');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = generateTransactionsCsv(
      transactionsSignal.value,
      categoriesSignal.value,
      walletsSignal.value
    );
    triggerFileDownload(csv, `coretuang-${todayPlainDate()}.csv`, 'text/csv;charset=utf-8');
    showToast('CSV diunduh', 'good');
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importJsonBackupText(text);
      await reloadFinanceState();
      showToast(`${res.importedTx} catatan dimuat`, 'good');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File tidak valid', 'warn');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
      <h1 id="page-main-heading" tabIndex={-1} style={{ fontSize: '1.6rem' }}>
        Setelan
      </h1>

      {/* 0. Visual Animal & Nature Theme Selector */}
      <section class="sketch-card">
        <h2 style={{ fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBlockEnd: '0.7rem' }}>
          <Palette size={18} aria-hidden="true" /> Tema Buku
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
          {SKETCH_THEMES.map((t) => {
            const selected = activeTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => applySketchTheme(t.id)}
                aria-pressed={selected}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.15rem',
                  padding: '0.45rem 0.25rem',
                  backgroundColor: t.swatchBg,
                  border: selected ? '2.5px solid var(--ink)' : '1.5px dashed var(--ink-faint)',
                  borderRadius: '16px 8px 15px 9px',
                  boxShadow: selected ? '2px 3px 0 var(--ink)' : 'none',
                  cursor: 'pointer',
                  color: 'var(--ink)'
                }}
              >
                <ThemeMascotDoodle theme={t.id} size={46} />
                <span style={{ fontFamily: 'var(--font-hand)', fontSize: '0.98rem', fontWeight: 700 }}>
                  {t.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1. BYOK Gemini API Vault */}
      <section class="sketch-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBlockEnd: '0.7rem' }}>
          <h2 style={{ fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <KeyRound size={18} aria-hidden="true" /> Gemini AI
          </h2>
          <span class={`stabilo-badge ${vault.hasApiKey ? 'stabilo-bg-mint' : 'stabilo-bg-peach'}`}>
            {vault.hasApiKey ? 'Aktif' : 'Kosong'}
          </span>
        </div>

        <form onSubmit={handleSaveApiKey}>
          <div class="field-group">
            <label for={apiKeyInputId} class="field-label">
              API Key
            </label>
            <input
              id={apiKeyInputId}
              type="password"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellcheck={false}
              value={apiKeyInput}
              onInput={(e) => setApiKeyInput(e.currentTarget.value)}
              placeholder="AIzaSy..."
              class="sketch-input"
            />
          </div>

          {vault.hasPin && !getActiveSessionPin() && (
            <PinPadField
              label="PIN"
              value={pinForApiKey}
              onChange={setPinForApiKey}
            />
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="submit" class="sketch-btn sketch-btn--mint" disabled={apiBusy || !apiKeyInput.trim()}>
              <Check size={16} aria-hidden="true" /> Simpan
            </button>
            <button type="button" class="sketch-btn sketch-btn--yellow" onClick={() => void handleTestKey()} disabled={apiBusy}>
              <Zap size={16} aria-hidden="true" /> Tes
            </button>
            {vault.hasApiKey && (
              <button type="button" class="sketch-btn sketch-btn--coral" onClick={() => void handleClearKey()} aria-label="Hapus API Key">
                <Trash2 size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      </section>

      {/* 2. Local PIN Security */}
      <section class="sketch-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBlockEnd: '0.7rem' }}>
          <h2 style={{ fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <ShieldCheck size={18} aria-hidden="true" /> PIN
          </h2>
          <span class={`stabilo-badge ${vault.hasPin ? 'stabilo-bg-mint' : 'stabilo-bg-yellow'}`}>
            {vault.hasPin ? 'Aktif' : 'Mati'}
          </span>
        </div>

        <form onSubmit={handleSavePin}>
          {vault.hasPin && !getActiveSessionPin() && (
            <PinPadField
              label="PIN Lama"
              value={currentPin}
              onChange={setCurrentPin}
            />
          )}

          <PinPadField
            label={vault.hasPin ? 'PIN Baru' : 'Buat PIN'}
            value={newPin}
            onChange={setNewPin}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBlockEnd: '0.85rem' }}>
            <input
              id="lock-boot-check"
              type="checkbox"
              checked={lockOnBoot}
              onChange={(e) => void handleToggleBootLock(e.currentTarget.checked)}
              style={{ inlineSize: '1.15rem', blockSize: '1.15rem', accentColor: 'var(--ink)' }}
            />
            <label for="lock-boot-check" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              Kunci saat dibuka
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="submit" class="sketch-btn sketch-btn--mint" disabled={pinBusy || newPin.length < 4}>
              <Check size={16} aria-hidden="true" /> Simpan
            </button>
            {vault.hasPin && (
              <button type="button" class="sketch-btn sketch-btn--coral" onClick={() => void handleDisablePin()} disabled={pinBusy}>
                Matikan
              </button>
            )}
          </div>
        </form>
      </section>

      {/* 3. Google Sheets Direct Sync */}
      <section class="sketch-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBlockEnd: '0.7rem' }}>
          <h2 style={{ fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Cloud size={18} aria-hidden="true" /> Google Sheets
          </h2>
          {syncCfg.lastSyncedAt && (
            <span class="stabilo-badge stabilo-bg-sky">
              {new Date(syncCfg.lastSyncedAt).toLocaleDateString('id-ID')}
            </span>
          )}
        </div>

        <div class="field-group">
          <label for={clientIdInputId} class="field-label">
            Client ID
          </label>
          <input
            id={clientIdInputId}
            type="text"
            autoCorrect="off"
            autoCapitalize="none"
            spellcheck={false}
            value={clientId}
            onInput={(e) => setClientId(e.currentTarget.value)}
            placeholder="123456-xxxx.apps.googleusercontent.com"
            class="sketch-input"
          />
        </div>

        <div class="field-group">
          <label for={sheetIdInputId} class="field-label">
            Spreadsheet ID
          </label>
          <input
            id={sheetIdInputId}
            type="text"
            autoCorrect="off"
            autoCapitalize="none"
            spellcheck={false}
            value={spreadsheetId}
            onInput={(e) => setSpreadsheetId(e.currentTarget.value)}
            placeholder="Otomatis jika kosong"
            class="sketch-input"
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            class="sketch-btn sketch-btn--sky"
            disabled={syncBusy}
            onClick={() => void handleGoogleSync()}
          >
            <RefreshCw size={16} aria-hidden="true" />
            <span>{syncBusy ? '…' : 'Sinkronkan'}</span>
          </button>

          {syncCfg.spreadsheetUrl && (
            <a
              href={syncCfg.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              class="sketch-btn sketch-btn--yellow"
              style={{ textDecoration: 'none' }}
            >
              <span>Buka</span>
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          )}
        </div>
      </section>

      {/* 4. Offline Local Export / Import */}
      <section class="sketch-card">
        <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '0.7rem' }}>
          Cadangan
        </h2>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="button" class="sketch-btn sketch-btn--yellow" onClick={handleDownloadCsv}>
            <Download size={16} aria-hidden="true" /> CSV
          </button>

          <button type="button" class="sketch-btn sketch-btn--mint" onClick={() => void exportJsonBackupFile()}>
            <Download size={16} aria-hidden="true" /> Simpan JSON
          </button>

          <label for={importFileId} class="sketch-btn sketch-btn--lavender">
            <Upload size={16} aria-hidden="true" /> Muat JSON
          </label>
          <input
            id={importFileId}
            type="file"
            accept="application/json,.json"
            class="visually-hidden"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              void handleImportJson(file);
              e.currentTarget.value = '';
            }}
          />
        </div>
      </section>
    </div>
  );
}
