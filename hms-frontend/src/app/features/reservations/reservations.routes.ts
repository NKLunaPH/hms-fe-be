import { Routes } from '@angular/router';
import { ReservationCreateComponent } from './reservation-create/reservation-create.component';
import { ReservationDetailComponent } from './reservation-detail/reservation-detail.component';
import { ReservationListComponent } from './reservation-list/reservation-list.component';

export const RESERVATIONS_ROUTES: Routes = [
  { path: '', component: ReservationListComponent },
  { path: 'create', component: ReservationCreateComponent },
  { path: ':id', component: ReservationDetailComponent },
];
