import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { UserRole } from '../constants/roles.const';
import { AuthResponse, LoginCredentials, User } from '../models/user.model';
import { ApiService } from './api.service';

const TOKEN_KEY = 'aurelia_pms_token';
const USER_KEY = 'aurelia_pms_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly _currentUser = signal<User | null>(this.readStoredUser());
  private readonly _token = signal<string | null>(this.readStoredToken());

  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => !!this._currentUser() && !!this._token());
  readonly currentRole = computed(() => this._currentUser()?.role ?? null);

  login(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('/auth/login', credentials).pipe(
      tap((res) => {
        this._token.set(res.accessToken);
        this._currentUser.set(res.user);
        if (isPlatformBrowser(this.platformId)) {
          localStorage.setItem(TOKEN_KEY, res.accessToken);
          localStorage.setItem(USER_KEY, JSON.stringify(res.user));
        }
      }),
    );
  }

  logout(redirect = true): void {
    this._token.set(null);
    this._currentUser.set(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    if (redirect) {
      this.router.navigate(['/auth/login']);
    }
  }

  resetDemoData(): Observable<{ reset: boolean }> {
    return this.api.post<{ reset: boolean }>('/auth/reset-demo', {});
  }

  getToken(): string | null {
    return this._token();
  }

  hasRole(role: UserRole): boolean {
    return this._currentUser()?.role === role;
  }

  hasAnyRole(roles: readonly UserRole[]): boolean {
    const current = this._currentUser()?.role;
    return !!current && roles.includes(current);
  }

  getDefaultRouteForRole(): string {
    const role = this._currentUser()?.role;
    switch (role) {
      case UserRole.Housekeeping:
        return '/housekeeping';
      case UserRole.POS_Cashier:
        return '/pos';
      case UserRole.Accountant:
        return '/reports';
      case UserRole.Admin:
      case UserRole.FrontDesk:
      default:
        return '/dashboard';
    }
  }

  private readStoredToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private readStoredUser(): User | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }
}
