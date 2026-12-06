import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Page<T> { items: T[]; total: number; page: number; pageSize: number; filters?: unknown }

// ========== Client HTTP unique : préfixe /api/v1, cookies httpOnly, paramètres nettoyés ==========
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1';

  private params(q?: Record<string, unknown>) {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(q ?? {})) if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    return p;
  }
  get<T>(path: string, q?: Record<string, unknown>) { return this.http.get<T>(this.base + path, { params: this.params(q) }); }
  post<T>(path: string, body: unknown = {}, headers?: Record<string, string>) { return this.http.post<T>(this.base + path, body, { headers }); }
  put<T>(path: string, body: unknown = {}) { return this.http.put<T>(this.base + path, body); }
  patch<T>(path: string, body: unknown = {}) { return this.http.patch<T>(this.base + path, body); }
  upload<T>(path: string, form: FormData) { return this.http.post<T>(this.base + path, form); }
  csv(path: string) { return this.http.get(this.base + path, { responseType: 'blob' }); }
}

// ========== Erreur API normalisée (format {statusCode, code, message, details}) ==========
export function errorMessage(e: unknown): string {
  const body = (e as { error?: { message?: string | string[]; code?: string } })?.error;
  if (body?.message) return Array.isArray(body.message) ? body.message.join(' · ') : body.message;
  const status = (e as { status?: number })?.status;
  if (status === 0) return 'Serveur injoignable. Vérifiez votre connexion.';
  if (status === 403) return 'Action non autorisée.';
  if (status === 404) return 'Élément introuvable.';
  return 'Une erreur est survenue.';
}

export function newKey(): string { return crypto.randomUUID(); }
