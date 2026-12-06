import { Component, OnChanges, inject, input, output, signal } from '@angular/core';
import { FolioStatus } from '../../../core/constants/status.const';
import { Folio } from '../../../core/models/folio.model';
import { FolioService } from '../../../core/services/folio.service';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-charge-to-room-modal',
  standalone: true,
  imports: [CurrencyPhpPipe],
  templateUrl: './charge-to-room-modal.component.html',
  styleUrl: './charge-to-room-modal.component.scss',
})
export class ChargeToRoomModalComponent implements OnChanges {
  private readonly folioService = inject(FolioService);

  readonly open = input<boolean>(false);
  readonly orderTotal = input<number>(0);

  readonly closed = output<void>();
  readonly folioSelected = output<Folio>();

  readonly openFolios = signal<Folio[]>([]);
  readonly selectedFolioId = signal<string>('');

  ngOnChanges(): void {
    if (this.open()) {
      this.folioService.getFolios(FolioStatus.Open).subscribe((list) => {
        this.openFolios.set(list);
        if (list.length > 0) {
          this.selectedFolioId.set(list[0].id);
        }
      });
    }
  }

  confirm(): void {
    const selected = this.openFolios().find((f) => f.id === this.selectedFolioId());
    if (selected) {
      this.folioSelected.emit(selected);
    }
  }
}
