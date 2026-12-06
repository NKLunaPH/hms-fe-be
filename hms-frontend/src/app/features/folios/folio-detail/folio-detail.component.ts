import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FolioStatus } from '../../../core/constants/status.const';
import { ChargeCategory, Folio, FolioCharge } from '../../../core/models/folio.model';
import { FolioService } from '../../../core/services/folio.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';
import { PaymentModalComponent } from '../payment-modal/payment-modal.component';

@Component({
  selector: 'app-folio-detail',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    ConfirmDialogComponent,
    PaymentModalComponent,
    CurrencyPhpPipe,
  ],
  templateUrl: './folio-detail.component.html',
  styleUrl: './folio-detail.component.scss',
})
export class FolioDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly folioService = inject(FolioService);

  readonly FolioStatus = FolioStatus;
  readonly folios = this.folioService.folios;
  readonly activeFolio = signal<Folio | null>(null);
  readonly showPaymentModal = signal(false);
  readonly chargeToVoid = signal<FolioCharge | null>(null);
  readonly feedback = signal<string | null>(null);

  readonly categories: ChargeCategory[] = [
    'Spa',
    'Laundry',
    'Minibar',
    'Transport',
    'POS',
    'Room',
    'Adjustment',
  ];

  readonly chargeForm = this.fb.nonNullable.group({
    category: ['Spa' as ChargeCategory, [Validators.required]],
    description: ['', [Validators.required]],
    quantity: [1, [Validators.required, Validators.min(1)]],
    unitPrice: [500, [Validators.required, Validators.min(1)]],
    applyTaxes: [true],
  });

  ngOnInit(): void {
    this.folioService.getFolios().subscribe((list) => {
      const routeId = this.route.snapshot.paramMap.get('id');
      if (routeId) {
        this.loadFolio(routeId);
      } else if (list.length > 0) {
        this.activeFolio.set(list[0]);
      }
    });

    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.loadFolio(id);
      }
    });
  }

  loadFolio(id: string): void {
    this.folioService.getFolioById(id).subscribe((folio) => {
      this.activeFolio.set(folio);
    });
  }

  selectFolio(folio: Folio): void {
    this.router.navigate(['/folios', folio.id]);
  }

  addCharge(): void {
    const folio = this.activeFolio();
    if (!folio || this.chargeForm.invalid) return;
    const val = this.chargeForm.getRawValue();

    this.folioService
      .addCharge(folio.id, {
        category: val.category,
        description: val.description,
        quantity: Number(val.quantity),
        unitPrice: Number(val.unitPrice),
        applyTaxes: val.applyTaxes,
      })
      .subscribe((updated) => {
        this.activeFolio.set(updated);
        this.feedback.set(`Posted charge "${val.description}" to ${updated.folioNumber}.`);
        this.chargeForm.patchValue({ description: '', quantity: 1, unitPrice: 500 });
      });
  }

  confirmVoidCharge(): void {
    const folio = this.activeFolio();
    const charge = this.chargeToVoid();
    if (!folio || !charge) return;

    this.chargeToVoid.set(null);
    this.folioService.voidCharge(folio.id, charge.id, 'Voided via Front Office').subscribe((updated) => {
      this.activeFolio.set(updated);
      this.feedback.set(`Voided charge "${charge.description}".`);
    });
  }

  onPaymentRecorded(updated: Folio): void {
    this.activeFolio.set(updated);
    this.showPaymentModal.set(false);
    this.feedback.set(`Payment recorded on ${updated.folioNumber}.`);
  }
}
