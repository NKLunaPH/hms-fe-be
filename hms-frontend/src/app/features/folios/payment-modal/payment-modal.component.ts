import { Component, OnChanges, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PaymentMethod } from '../../../core/constants/status.const';
import { FolioService } from '../../../core/services/folio.service';
import { Folio } from '../../../core/models/folio.model';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-payment-modal',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPhpPipe],
  templateUrl: './payment-modal.component.html',
  styleUrl: './payment-modal.component.scss',
})
export class PaymentModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly folioService = inject(FolioService);

  readonly open = input<boolean>(false);
  readonly folioId = input.required<string>();
  readonly balanceDue = input<number>(0);

  readonly closed = output<void>();
  readonly paymentRecorded = output<Folio>();

  readonly methods = Object.values(PaymentMethod);
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    method: [PaymentMethod.Cash, [Validators.required]],
    amount: [0, [Validators.required, Validators.min(1)]],
    referenceNumber: [''],
    notes: [''],
  });

  ngOnChanges(): void {
    if (this.open()) {
      this.form.patchValue({
        amount: this.balanceDue() > 0 ? this.balanceDue() : 0,
        referenceNumber: '',
        notes: '',
      });
      this.errorMsg.set(null);
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    const val = this.form.getRawValue();

    this.folioService
      .recordPayment(this.folioId(), {
        method: val.method,
        amount: Number(val.amount),
        referenceNumber: val.referenceNumber || undefined,
        notes: val.notes || undefined,
      })
      .subscribe({
        next: (updated) => {
          this.submitting.set(false);
          this.paymentRecorded.emit(updated);
        },
        error: (err: { message?: string }) => {
          this.submitting.set(false);
          this.errorMsg.set(err?.message || 'Payment failed.');
        },
      });
  }
}
