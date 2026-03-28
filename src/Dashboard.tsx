import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { getAccounts, batchInsert, type Account, type BatchPayload } from './api'

interface ParsedRow {
  email: string
  password: string
  valid: boolean
}

interface Toast {
  id: number
  type: 'success' | 'error' | 'info'
  message: string
}

let toastCounter = 0

export default function Dashboard() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loadingAccounts, setLoadingAccounts] = useState(true)
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([])
  const [fileName, setFileName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [activeTab, setActiveTab] = useState<'upload' | 'accounts'>('upload')
  const [searchQuery, setSearchQuery] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const addToast = useCallback((type: Toast['type'], message: string) => {
    const id = toastCounter++
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }, [])

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true)
    try {
      const data = await getAccounts()
      setAccounts(data.cuentas)
    } catch {
      addToast('error', 'Error al cargar las cuentas')
    } finally {
      setLoadingAccounts(false)
    }
  }, [addToast])

  useEffect(() => {
    void loadAccounts()
  }, [loadAccounts])

  function parseTxt(text: string): ParsedRow[] {
    return text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        const idx = line.indexOf(':')
        if (idx < 1) return { email: line, password: '', valid: false }
        const email = line.slice(0, idx).trim()
        const password = line.slice(idx + 1).trim()
        const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        return { email, password, valid: emailValid && password.length > 0 }
      })
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = ev => {
      const text = ev.target?.result as string
      setParsedRows(parseTxt(text))
    }
    reader.readAsText(file)
  }

  async function handleUpload() {
    const valid = parsedRows.filter(r => r.valid)
    if (valid.length === 0) {
      addToast('error', 'No hay filas válidas para cargar')
      return
    }
    setUploading(true)
    try {
      const payload: BatchPayload[] = valid.map(r => ({ email: r.email, password: r.password }))
      const result = await batchInsert(payload)
      addToast('success', result.mensaje)
      setParsedRows([])
      setFileName('')
      if (fileRef.current) fileRef.current.value = ''
      await loadAccounts()
      setActiveTab('accounts')
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Error al insertar')
    } finally {
      setUploading(false)
    }
  }

  const validCount = parsedRows.filter(r => r.valid).length
  const invalidCount = parsedRows.length - validCount

  const filteredAccounts = accounts.filter(
    a =>
      a.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.password.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div style={s.page}>
      {/* Sidebar glow */}
      <div style={s.bgGlow} />

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        style={s.header}
      >
        <div style={s.headerLeft}>
          <div style={s.logo}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
            </svg>
          </div>
          <span style={s.headerTitle}>Account Manager</span>
        </div>
        <div style={s.headerStats}>
          <div style={s.statChip}>
            <span style={{ color: '#10b981' }}>●</span>
            <span>{accounts.length} cuentas activas</span>
          </div>
        </div>
      </motion.header>

      <div style={s.body}>
        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          style={s.tabs}
        >
          {(['upload', 'accounts'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                ...s.tab,
                ...(activeTab === tab ? s.tabActive : {}),
              }}
            >
              {tab === 'upload' ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"/>
                  </svg>
                  Cargar Archivo
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3 3h18v2H3V3zm0 4h18v2H3V7zm0 4h18v2H3v-2zm0 4h12v2H3v-2z"/>
                  </svg>
                  Cuentas en BD
                  {accounts.length > 0 && (
                    <span style={s.badge}>{accounts.length}</span>
                  )}
                </>
              )}
            </button>
          ))}
        </motion.div>

        <AnimatePresence mode="wait">
          {activeTab === 'upload' ? (
            <motion.div
              key="upload"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.3 }}
              style={s.panel}
            >
              {/* Drop zone */}
              <div style={s.sectionTitle}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM12 18l-4-4h2.5v-3h3v3H16l-4 4z"/>
                </svg>
                Importar archivo TXT
              </div>
              <p style={s.sectionDesc}>
                Formato esperado: <code style={s.code}>email:password</code> — una cuenta por línea
              </p>

              <div
                style={s.dropZone}
                onClick={() => fileRef.current?.click()}
                onDragOver={e => { e.preventDefault(); (e.currentTarget as HTMLElement).style.borderColor = '#6c63ff' }}
                onDragLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.1)' }}
                onDrop={e => {
                  e.preventDefault();
                  (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.1)'
                  const file = e.dataTransfer.files[0]
                  if (file) {
                    setFileName(file.name)
                    const reader = new FileReader()
                    reader.onload = ev => setParsedRows(parseTxt(ev.target?.result as string))
                    reader.readAsText(file)
                  }
                }}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
                <div style={s.dropIcon}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/>
                  </svg>
                </div>
                {fileName ? (
                  <div>
                    <div style={{ fontWeight: '600', color: '#e8e8f0', fontSize: '14px' }}>{fileName}</div>
                    <div style={{ color: '#6b6b80', fontSize: '13px', marginTop: '4px' }}>{parsedRows.length} líneas detectadas</div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontWeight: '600', color: '#9999b0', fontSize: '14px' }}>Arrastra tu archivo o haz clic</div>
                    <div style={{ color: '#6b6b80', fontSize: '13px', marginTop: '4px' }}>Solo archivos .txt</div>
                  </div>
                )}
              </div>

              {/* Stats bar */}
              {parsedRows.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={s.statsBar}
                >
                  <div style={s.statItem}>
                    <span style={{ ...s.statDot, background: '#6b6b80' }} />
                    <span style={{ color: '#9999b0' }}>Total</span>
                    <strong>{parsedRows.length}</strong>
                  </div>
                  <div style={s.statItem}>
                    <span style={{ ...s.statDot, background: '#10b981' }} />
                    <span style={{ color: '#9999b0' }}>Válidas</span>
                    <strong style={{ color: '#10b981' }}>{validCount}</strong>
                  </div>
                  {invalidCount > 0 && (
                    <div style={s.statItem}>
                      <span style={{ ...s.statDot, background: '#ef4444' }} />
                      <span style={{ color: '#9999b0' }}>Inválidas</span>
                      <strong style={{ color: '#ef4444' }}>{invalidCount}</strong>
                    </div>
                  )}
                  <motion.button
                    onClick={() => { void handleUpload() }}
                    disabled={uploading || validCount === 0}
                    whileHover={{ scale: uploading ? 1 : 1.02 }}
                    whileTap={{ scale: uploading ? 1 : 0.98 }}
                    style={{
                      ...s.uploadBtn,
                      marginLeft: 'auto',
                      opacity: uploading || validCount === 0 ? 0.6 : 1,
                      cursor: uploading || validCount === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {uploading ? (
                      <><span style={s.spinner} /> Cargando...</>
                    ) : (
                      <><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"/></svg> Cargar {validCount} cuentas</>
                    )}
                  </motion.button>
                </motion.div>
              )}

              {/* Preview table */}
              {parsedRows.length > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.1 }}
                  style={s.tableWrap}
                >
                  <table style={s.table}>
                    <thead>
                      <tr>
                        <th style={{ ...s.th, width: '40px' }}>#</th>
                        <th style={s.th}>Email</th>
                        <th style={s.th}>Password</th>
                        <th style={{ ...s.th, width: '90px', textAlign: 'center' }}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.map((row, i) => (
                        <motion.tr
                          key={i}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.02, duration: 0.2 }}
                          style={s.tr}
                        >
                          <td style={{ ...s.td, color: '#6b6b80', fontSize: '12px' }}>{i + 1}</td>
                          <td style={s.td}>{row.email}</td>
                          <td style={{ ...s.td, fontFamily: 'monospace', color: '#9999b0' }}>{row.password}</td>
                          <td style={{ ...s.td, textAlign: 'center' }}>
                            {row.valid ? (
                              <span style={s.badgeSuccess}>✓ OK</span>
                            ) : (
                              <span style={s.badgeDanger}>✗ Inválida</span>
                            )}
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </motion.div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="accounts"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.3 }}
              style={s.panel}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div style={s.sectionTitle}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20 6H4V4h16v2zm-2 4H6V8h12v2zm2 4H4v-2h16v2zm-2 4H6v-2h12v2z"/>
                  </svg>
                  Cuentas almacenadas
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={s.searchWrap}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#6b6b80', flexShrink: 0 }}>
                      <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                    </svg>
                    <input
                      type="text"
                      placeholder="Buscar..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={s.searchInput}
                    />
                  </div>
                  <motion.button
                    onClick={() => { void loadAccounts() }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    style={s.refreshBtn}
                    title="Recargar"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
                    </svg>
                  </motion.button>
                </div>
              </div>

              {loadingAccounts ? (
                <div style={s.loadingWrap}>
                  <div style={s.loadingSpinner} />
                  <span style={{ color: '#6b6b80', fontSize: '14px' }}>Cargando cuentas...</span>
                </div>
              ) : accounts.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  style={s.empty}
                >
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#2a2a38' }}>
                    <path d="M20 6H4V4h16v2zm-2 4H6V8h12v2zm2 4H4v-2h16v2zm-2 4H6v-2h12v2z"/>
                  </svg>
                  <div style={{ color: '#6b6b80', fontSize: '14px' }}>No hay cuentas almacenadas</div>
                </motion.div>
              ) : (
                <div style={s.tableWrap}>
                  <table style={s.table}>
                    <thead>
                      <tr>
                        <th style={{ ...s.th, width: '60px' }}>ID</th>
                        <th style={s.th}>Email</th>
                        <th style={s.th}>Password</th>
                        <th style={{ ...s.th, width: '100px', textAlign: 'center' }}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAccounts.map((acc, i) => (
                        <motion.tr
                          key={acc.id}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.015, duration: 0.2 }}
                          style={s.tr}
                        >
                          <td style={{ ...s.td, color: '#6b6b80', fontSize: '12px', fontFamily: 'monospace' }}>#{acc.id}</td>
                          <td style={s.td}>{acc.email}</td>
                          <td style={{ ...s.td, fontFamily: 'monospace', color: '#9999b0', fontSize: '13px' }}>{acc.password}</td>
                          <td style={{ ...s.td, textAlign: 'center' }}>
                            {acc.status === 1 ? (
                              <span style={s.badgeSuccess}>Activa</span>
                            ) : (
                              <span style={s.badgeGray}>Usada</span>
                            )}
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredAccounts.length === 0 && (
                    <div style={{ padding: '32px', textAlign: 'center', color: '#6b6b80', fontSize: '14px' }}>
                      Sin resultados para "{searchQuery}"
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Toasts */}
      <div style={s.toastContainer}>
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              style={{
                ...s.toast,
                ...(t.type === 'success' ? s.toastSuccess : t.type === 'error' ? s.toastError : s.toastInfo),
              }}
            >
              {t.type === 'success' ? '✓' : t.type === 'error' ? '✗' : 'ℹ'}
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <style>{globalCSS}</style>
    </div>
  )
}

const globalCSS = `
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
input:focus { outline: none; }
button { font-family: 'Inter', system-ui, sans-serif; }
`

const s: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#0a0a0f',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
  },
  bgGlow: {
    position: 'fixed',
    width: '600px',
    height: '600px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(108,99,255,0.08) 0%, transparent 70%)',
    top: '-200px',
    right: '-200px',
    pointerEvents: 'none',
    zIndex: 0,
  },
  header: {
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    padding: '0 32px',
    height: '60px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: 'rgba(17,17,24,0.8)',
    backdropFilter: 'blur(12px)',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  logo: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    background: 'linear-gradient(135deg, rgba(108,99,255,0.4), rgba(167,139,250,0.3))',
    border: '1px solid rgba(108,99,255,0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a78bfa',
  },
  headerTitle: {
    fontSize: '15px',
    fontWeight: '600',
    color: '#e8e8f0',
    letterSpacing: '-0.3px',
  },
  headerStats: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  statChip: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    background: '#1a1a24',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '20px',
    padding: '4px 12px',
    fontSize: '12px',
    color: '#9999b0',
  },
  body: {
    flex: 1,
    padding: '32px',
    maxWidth: '1200px',
    width: '100%',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    position: 'relative',
    zIndex: 1,
  },
  tabs: {
    display: 'flex',
    gap: '4px',
    background: '#111118',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '4px',
    width: 'fit-content',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '500',
    color: '#6b6b80',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    transition: 'color 0.2s, background 0.2s',
  },
  tabActive: {
    background: '#1a1a24',
    color: '#e8e8f0',
    boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
  },
  badge: {
    background: 'rgba(108,99,255,0.2)',
    color: '#a78bfa',
    borderRadius: '10px',
    padding: '1px 7px',
    fontSize: '11px',
    fontWeight: '600',
  },
  panel: {
    background: '#111118',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '16px',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '15px',
    fontWeight: '600',
    color: '#e8e8f0',
  },
  sectionDesc: {
    fontSize: '13px',
    color: '#6b6b80',
    marginTop: '-8px',
  },
  code: {
    background: '#1a1a24',
    padding: '2px 6px',
    borderRadius: '4px',
    fontFamily: 'monospace',
    fontSize: '12px',
    color: '#a78bfa',
    border: '1px solid rgba(167,139,250,0.2)',
  },
  dropZone: {
    border: '2px dashed rgba(255,255,255,0.1)',
    borderRadius: '12px',
    padding: '32px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    cursor: 'pointer',
    transition: 'border-color 0.2s, background 0.2s',
    background: 'rgba(26,26,36,0.5)',
  },
  dropIcon: {
    width: '56px',
    height: '56px',
    borderRadius: '14px',
    background: 'rgba(108,99,255,0.1)',
    border: '1px solid rgba(108,99,255,0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#6c63ff',
  },
  statsBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    background: '#1a1a24',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '10px',
    padding: '12px 16px',
    flexWrap: 'wrap',
  },
  statItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '13px',
    color: '#e8e8f0',
  },
  statDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    display: 'inline-block',
  },
  uploadBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    background: 'linear-gradient(135deg, #6c63ff, #a78bfa)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  tableWrap: {
    overflow: 'auto',
    borderRadius: '10px',
    border: '1px solid rgba(255,255,255,0.06)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  th: {
    padding: '10px 14px',
    textAlign: 'left',
    fontSize: '11px',
    fontWeight: '600',
    color: '#6b6b80',
    textTransform: 'uppercase',
    letterSpacing: '0.6px',
    background: '#0f0f18',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    whiteSpace: 'nowrap',
  },
  tr: {
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  },
  td: {
    padding: '10px 14px',
    color: '#c8c8d8',
    fontSize: '13px',
    maxWidth: '280px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  badgeSuccess: {
    background: 'rgba(16,185,129,0.1)',
    color: '#10b981',
    border: '1px solid rgba(16,185,129,0.2)',
    borderRadius: '6px',
    padding: '2px 8px',
    fontSize: '11px',
    fontWeight: '600',
  },
  badgeDanger: {
    background: 'rgba(239,68,68,0.1)',
    color: '#ef4444',
    border: '1px solid rgba(239,68,68,0.2)',
    borderRadius: '6px',
    padding: '2px 8px',
    fontSize: '11px',
    fontWeight: '600',
  },
  badgeGray: {
    background: 'rgba(107,107,128,0.1)',
    color: '#6b6b80',
    border: '1px solid rgba(107,107,128,0.2)',
    borderRadius: '6px',
    padding: '2px 8px',
    fontSize: '11px',
    fontWeight: '600',
  },
  loadingWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    padding: '48px',
  },
  loadingSpinner: {
    width: '28px',
    height: '28px',
    border: '2px solid rgba(108,99,255,0.2)',
    borderTopColor: '#6c63ff',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    padding: '48px',
  },
  searchWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: '#1a1a24',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '8px',
    padding: '6px 10px',
  },
  searchInput: {
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: '#e8e8f0',
    fontSize: '13px',
    width: '160px',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  refreshBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    background: '#1a1a24',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '8px',
    color: '#9999b0',
    cursor: 'pointer',
  },
  spinner: {
    display: 'inline-block',
    width: '12px',
    height: '12px',
    border: '2px solid rgba(255,255,255,0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  toastContainer: {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    zIndex: 100,
    maxWidth: '360px',
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    borderRadius: '10px',
    fontSize: '13px',
    fontWeight: '500',
    boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
  },
  toastSuccess: {
    background: 'rgba(16,185,129,0.15)',
    border: '1px solid rgba(16,185,129,0.3)',
    color: '#6ee7b7',
  },
  toastError: {
    background: 'rgba(239,68,68,0.15)',
    border: '1px solid rgba(239,68,68,0.3)',
    color: '#fca5a5',
  },
  toastInfo: {
    background: 'rgba(108,99,255,0.15)',
    border: '1px solid rgba(108,99,255,0.3)',
    color: '#c4b5fd',
  },
}
