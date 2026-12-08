import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthStore } from './auth';
import { SiteStore } from './site';

// ========== Le cookie CSRF est relu à CHAQUE requête : sa valeur change à chaque rafraîchissement ==========
function csrf(): string {
  const m = document.cookie.split('; ').find((c) => c.startsWith('averi_csrf='));
  return m ? decodeURIComponent(m.slice('averi_csrf='.length)) : '';
}
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
let refreshing: Promise<boolean> | null = null;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const auth = inject(AuthStore);
  const router = inject(Router);
  const site = inject(SiteStore);
  // ========== Lectures métier : filtre par établissement ; écritures : jeton CSRF ==========
  const headers = (r: typeof req): Record<string, string> => {
    if (!SAFE.has(r.method)) return { 'X-CSRF-Token': csrf() };
    return site.id() && !r.url.includes('/auth/') ? { 'X-Establishment-Id': site.id() } : {};
  };
  const build = (r: typeof req) => r.clone({ withCredentials: true, setHeaders: headers(r) });
  const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  return next(build(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      // ========== Site supprimé depuis sa sélection : retour à « tous les sites » ==========
      if (err.status === 404 && err.error?.code === 'SITE_NOT_FOUND') { site.select(''); return next(build(req)); }
      if (err.status !== 401 || isAuthCall) return throwError(() => err);
      // ========== Session expirée : un seul rafraîchissement partagé, puis rejeu de la requête ==========
      refreshing ??= auth.refresh().finally(() => (refreshing = null));
      return from(refreshing).pipe(
        switchMap((ok) => {
          if (ok) return next(build(req));
          auth.clear();
          void router.navigate(['/login']);
          return throwError(() => err);
        }),
      );
    }),
  );
};
