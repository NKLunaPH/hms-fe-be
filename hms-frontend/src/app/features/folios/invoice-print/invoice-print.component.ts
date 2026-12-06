import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { Folio } from '../../../core/models/folio.model';
import { FolioService } from '../../../core/services/folio.service';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-invoice-print',
  standalone: true,
  imports: [RouterLink, CurrencyPhpPipe],
  templateUrl: './invoice-print.component.html',
  styleUrl: './invoice-print.component.scss',
})
export class InvoicePrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly folioService = inject(FolioService);

  readonly folio = signal<Folio | null>(null);
  readonly hotel = environment;
  readonly issuedDate = new Date().toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.folioService.getFolioById(id).subscribe((f) => this.folio.set(f));
    }
  }

  printStatement(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
