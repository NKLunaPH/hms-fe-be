import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export interface NormalizedApiError {
  status: number;
  code: string;
  message: string;
  details?: unknown;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let message = 'An unexpected error occurred. Please try again.';
      let code = 'UNKNOWN_ERROR';

      if (error.status === 0) {
        code = 'NETWORK_ERROR';
        message = 'Unable to reach the PMS server. Check your connection.';
      } else if (error.status === 400) {
        code = 'BAD_REQUEST';
        message = error.error?.message || 'Invalid request data provided.';
      } else if (error.status === 401) {
        code = 'UNAUTHORIZED';
        message = error.error?.message || 'Session expired. Please sign in again.';
        if (!req.url.includes('/auth/login')) {
          auth.logout(false);
          router.navigate(['/auth/login']);
        }
      } else if (error.status === 403) {
        code = 'FORBIDDEN';
        message = error.error?.message || 'You do not have permission for this action.';
      } else if (error.status === 404) {
        code = 'NOT_FOUND';
        message = error.error?.message || 'Requested record was not found.';
      } else if (error.status >= 500) {
        code = 'SERVER_ERROR';
        message = error.error?.message || 'Internal server error. Contact IT support.';
      }

      const normalized: NormalizedApiError = {
        status: error.status,
        code,
        message,
        details: error.error,
      };

      return throwError(() => normalized);
    }),
  );
};
