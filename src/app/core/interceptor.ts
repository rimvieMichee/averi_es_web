import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthStore } from './auth';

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
  const build = (r: typeof req) => r.clone({ withCredentials: true, setHeaders: SAFE.has(r.method) ? {} : { 'X-CSRF-Token': csrf() } });
  const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  return next(build(req)).pipe(
    catchError((err: HttpErrorResponse) => {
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
