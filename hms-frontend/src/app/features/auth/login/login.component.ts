import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ROLE_META, UserRole } from '../../../core/constants/roles.const';
import { AuthService } from '../../../core/services/auth.service';

interface QuickRoleAccount {
  username: string;
  label: string;
  role: UserRole;
  description: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    username: ['admin', [Validators.required]],
    password: ['password123', [Validators.required]],
  });

  readonly demoAccounts: QuickRoleAccount[] = [
    {
      username: 'admin',
      label: ROLE_META[UserRole.Admin].label,
      role: UserRole.Admin,
      description: 'Full access',
    },
    {
      username: 'frontdesk',
      label: ROLE_META[UserRole.FrontDesk].label,
      role: UserRole.FrontDesk,
      description: 'Bookings & Check-in',
    },
    {
      username: 'housekeeping',
      label: ROLE_META[UserRole.Housekeeping].label,
      role: UserRole.Housekeeping,
      description: 'Cleaning & Repairs',
    },
    {
      username: 'cashier',
      label: ROLE_META[UserRole.POS_Cashier].label,
      role: UserRole.POS_Cashier,
      description: 'Café & Room Charge',
    },
    {
      username: 'accountant',
      label: ROLE_META[UserRole.Accountant].label,
      role: UserRole.Accountant,
      description: 'Folios & Reports',
    },
  ];

  submit(): void {
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.errorMsg.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        this.router.navigateByUrl(returnUrl || this.auth.getDefaultRouteForRole());
      },
      error: (err: { message?: string }) => {
        this.loading.set(false);
        this.errorMsg.set(err?.message || 'Unable to sign in.');
      },
    });
  }

  quickSignIn(username: string): void {
    this.form.patchValue({ username, password: 'password123' });
    this.submit();
  }
}
