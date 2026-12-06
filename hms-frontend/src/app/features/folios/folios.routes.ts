import { Routes } from '@angular/router';
import { FolioDetailComponent } from './folio-detail/folio-detail.component';
import { InvoicePrintComponent } from './invoice-print/invoice-print.component';

export const FOLIOS_ROUTES: Routes = [
  { path: '', component: FolioDetailComponent },
  { path: ':id', component: FolioDetailComponent },
  { path: ':id/print', component: InvoicePrintComponent },
];
