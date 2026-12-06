import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GuestService } from '../../../core/services/guest.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-guest-list',
  standalone: true,
  imports: [FormsModule, RouterLink, PageHeaderComponent, StatusBadgeComponent],
  templateUrl: './guest-list.component.html',
  styleUrl: './guest-list.component.scss',
})
export class GuestListComponent implements OnInit {
  private readonly guestService = inject(GuestService);

  readonly guests = this.guestService.guests;
  readonly searchQuery = signal('');

  ngOnInit(): void {
    this.loadGuests();
  }

  loadGuests(): void {
    this.guestService.getGuests(this.searchQuery()).subscribe();
  }
}
