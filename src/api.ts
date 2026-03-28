const BASE = 'https://apiaccounts-production.up.railway.app'

export interface Account {
  id: number
  email: string
  password: string
  status: number
}

export interface AccountsResponse {
  total: number
  cuentas: Account[]
}

export interface BatchPayload {
  email: string
  password: string
}

export async function checkAuth(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/auth/me`, { credentials: 'include' })
    return res.ok
  } catch {
    return false
  }
}

export async function login(code: string): Promise<void> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ code }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error((data as { mensaje?: string }).mensaje ?? 'Código incorrecto')
  }
}

export async function getAccounts(): Promise<AccountsResponse> {
  const res = await fetch(`${BASE}/accounts`, {
    credentials: 'include',
  })
  if (!res.ok) throw new Error('No autorizado')
  return res.json() as Promise<AccountsResponse>
}

export async function batchInsert(accounts: BatchPayload[]): Promise<{
  mensaje: string
  insertadas: Account[]
}> {
  const res = await fetch(`${BASE}/accounts/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(accounts),
  })
  const data = await res.json()
  if (!res.ok) throw new Error((data as { mensaje?: string }).mensaje ?? 'Error al insertar')
  return data as { mensaje: string; insertadas: Account[] }
}
