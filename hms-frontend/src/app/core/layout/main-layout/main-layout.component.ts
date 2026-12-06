import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { ROLE_META, UserRole } from '../../constants/roles.const';
import { AuthService } from '../../services/auth.service';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles: UserRole[];
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  private readonly auth = inject(AuthService);

  readonly user = this.auth.currentUser;
  readonly hotelName = environment.hotelName;
  readonly sidebarOpen = signal(false);
  readonly todayLabel = new Date().toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  private readonly navGroups: NavGroup[] = [
    {
      heading: 'Operations',
      items: [
        {
          label: 'Dashboard',
          route: '/dashboard',
          icon: 'grid',
          roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Accountant],
        },
        {
          label: 'Reservations',
          route: '/reservations',
          icon: 'calendar',
          roles: [UserRole.Admin, UserRole.FrontDesk],
        },
        {
          label: 'Room Rack',
          route: '/rooms/rack',
          icon: 'door',
          roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Housekeeping],
        },
        {
          label: 'Guests',
          route: '/guests',
          icon: 'users',
          roles: [UserRole.Admin, UserRole.FrontDesk],
        },
      ],
    },
    {
      heading: 'Departments',
      items: [
        {
          label: 'Housekeeping',
          route: '/housekeeping/board',
          icon: 'sparkles',
          roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Housekeeping],
        },
        {
          label: 'Maintenance',
          route: '/housekeeping/maintenance',
          icon: 'wrench',
          roles: [UserRole.Admin, UserRole.Housekeeping],
        },
        {
          label: 'POS Terminal',
          route: '/pos/terminal',
          icon: 'utensils',
          roles: [UserRole.Admin, UserRole.POS_Cashier, UserRole.FrontDesk],
        },
        {
          label: 'Menu Setup',
          route: '/pos/menu',
          icon: 'book',
          roles: [UserRole.Admin, UserRole.POS_Cashier],
        },
      ],
    },
    {
      heading: 'Finance & Admin',
      items: [
        {
          label: 'Guest Folios',
          route: '/folios',
          icon: 'receipt',
          roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Accountant],
        },
        {
          label: 'Occupancy Report',
          route: '/reports/occupancy',
          icon: 'chart',
          roles: [UserRole.Admin, UserRole.Accountant],
        },
        {
          label: 'Revenue Report',
          route: '/reports/revenue',
          icon: 'coins',
          roles: [UserRole.Admin, UserRole.Accountant],
        },
        {
          label: 'Room Setup',
          route: '/rooms/setup',
          icon: 'sliders',
          roles: [UserRole.Admin],
        },
      ],
    },
  ];

  readonly visibleNavGroups = computed(() => {
    const role = this.auth.currentRole();
    if (!role) return [];
    return this.navGroups
      .map((group) => ({
        heading: group.heading,
        items: group.items.filter((item) => item.roles.includes(role)),
      }))
      .filter((group) => group.items.length > 0);
  });

  readonly roleLabel = computed(() => {
    const role = this.auth.currentRole();
    return role ? ROLE_META[role].label : '';
  });

  toggleSidebar(): void {
    this.sidebarOpen.update((v) => !v);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  logout(): void {
    this.auth.logout();
  }

  resetDemo(): void {
    this.auth.resetDemoData().subscribe(() => {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    });
  }
}
