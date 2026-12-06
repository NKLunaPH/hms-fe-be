import { Routes } from '@angular/router';
import { GuestFormComponent } from './guest-form/guest-form.component';
import { GuestListComponent } from './guest-list/guest-list.component';

export const GUESTS_ROUTES: Routes = [
  { path: '', component: GuestListComponent },
  { path: 'new', component: GuestFormComponent },
  { path: ':id/edit', component: GuestFormComponent },
];
