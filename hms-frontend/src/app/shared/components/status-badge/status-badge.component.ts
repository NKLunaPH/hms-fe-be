import { Component, computed, input } from '@angular/core';
import { AnyStatus } from '../../../core/constants/status.const';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  templateUrl: './status-badge.component.html',
  styleUrl: './status-badge.component.scss',
})
export class StatusBadgeComponent {
  readonly status = input.required<AnyStatus>();

  readonly variant = computed(() => {
    const val = String(this.status()).toLowerCase();
    if (
      ['available', 'inspected', 'settled', 'paid', 'resolved', 'completed', 'confirmed'].includes(
        val,
      )
    ) {
      return 'success';
    }
    if (['occupied', 'checkedin', 'inprogress', 'cleaning', 'preparing'].includes(val)) {
      return 'info';
    }
    if (['pending', 'dirty', 'open', 'normal', 'high', 'chargedtoroom'].includes(val)) {
      return 'warning';
    }
    if (['outofservice', 'cancelled', 'noshow', 'voided', 'urgent'].includes(val)) {
      return 'danger';
    }
    return 'neutral';
  });

  readonly label = computed(() => {
    return String(this.status())
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim();
  });
}
