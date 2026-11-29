import axios, { AxiosError, AxiosRequestConfig } from 'axios'
import type { Envelope, ValidationErrorEnvelope } from './types'

export const TOKEN_KEY = 'stratapm.token'
export const UNAUTHORIZED_EVENT = 'stratapm:unauthorized'

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>
  guard?: ValidationErrorEnvelope['guard']
  code?: string

  constructor(status: number, message: string, errors: Record<string, string[]> = {}, guard?: ValidationErrorEnvelope['guard'], code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.guard = guard
    this.code = code
  }

  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0]
  }
}

const client = axios.create({
  baseURL: '/api/v1',
  headers: { Accept: 'application/json' },
  timeout: 20000,
})

client.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ValidationErrorEnvelope>) => {
    const status = error.response?.status ?? 0
    const payload = error.response?.data
    const isLogin = error.config?.url?.includes('/auth/login')
    const message =
      payload?.message ||
      (status === 0 ? 'Tidak dapat menghubungi server API. Pastikan backend berjalan di port 8000.' : 'Terjadi kesalahan pada server.')

    if (status === 401 && !isLogin) {
      clearToken()
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
    }

    return Promise.reject(new ApiError(status, message, payload?.errors ?? {}, payload?.guard, payload?.code))
  },
)

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await client.request<Envelope<T>>(config)
  return response.data.data
}

async function requestFull<T>(config: AxiosRequestConfig): Promise<Envelope<T>> {
  const response = await client.request<Envelope<T>>(config)
  return response.data
}

export const api = {
  get: <T>(url: string, params?: Record<string, unknown>) => request<T>({ method: 'GET', url, params }),
  getFull: <T>(url: string, params?: Record<string, unknown>) => requestFull<T>({ method: 'GET', url, params }),
  post: <T>(url: string, body?: unknown) => request<T>({ method: 'POST', url, data: body }),
  put: <T>(url: string, body?: unknown) => request<T>({ method: 'PUT', url, data: body }),
  patch: <T>(url: string, body?: unknown) => request<T>({ method: 'PATCH', url, data: body }),
  delete: <T>(url: string) => request<T>({ method: 'DELETE', url }),
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Terjadi kesalahan yang tidak terduga.'
}

/** Downloads the portfolio CSV through the authenticated client, then triggers the browser save. */
export async function downloadPortfolioCsv(): Promise<string> {
  const response = await client.get('/dashboard/executive', {
    params: { export: 'csv' },
    responseType: 'blob',
  })

  const filename = `stratapm-portfolio-${new Date().toISOString().slice(0, 10)}.csv`
  const url = URL.createObjectURL(response.data as Blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)

  return filename
}

export default client
