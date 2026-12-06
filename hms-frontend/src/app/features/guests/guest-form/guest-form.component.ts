import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IdDocumentType } from '../../../core/models/guest.model';
import { GuestService } from '../../../core/services/guest.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-guest-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PageHeaderComponent],
  templateUrl: './guest-form.component.html',
  styleUrl: './guest-form.component.scss',
})
export class GuestFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly guestService = inject(GuestService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly guestId = signal<string | null>(null);
  readonly saving = signal(false);

  readonly idTypes: IdDocumentType[] = ['Passport', 'DriversLicense', 'NationalID', 'CompanyID'];
  readonly vipTiers = ['Standard', 'Silver', 'Gold', 'Platinum'] as const;

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required]],
    lastName: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required]],
    nationality: ['Filipino', [Validators.required]],
    idType: ['Passport' as IdDocumentType, [Validators.required]],
    idNumber: ['', [Validators.required]],
    address: [''],
    vipTier: ['Standard' as 'Standard' | 'Silver' | 'Gold' | 'Platinum'],
    preferences: [''],
    notes: [''],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.guestId.set(id);
      this.guestService.getGuestById(id).subscribe((guest) => {
        this.form.patchValue({
          firstName: guest.firstName,
          lastName: guest.lastName,
          email: guest.email,
          phone: guest.phone,
          nationality: guest.nationality,
          idType: guest.idType,
          idNumber: guest.idNumber,
          address: guest.address ?? '',
          vipTier: guest.vipTier ?? 'Standard',
          preferences: guest.preferences ?? '',
          notes: guest.notes ?? '',
        });
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const payload = this.form.getRawValue();
    const id = this.guestId();

    const obs = id
      ? this.guestService.updateGuest(id, payload)
      : this.guestService.createGuest(payload);

    obs.subscribe({
      next: () => {
        this.saving.set(false);
        this.router.navigate(['/guests']);
      },
      error: () => this.saving.set(false),
    });
  }
}
