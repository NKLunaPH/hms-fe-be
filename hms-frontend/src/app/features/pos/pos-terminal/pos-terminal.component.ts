import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { UserRole } from '../../../core/constants/roles.const';
import { PaymentMethod } from '../../../core/constants/status.const';
import { Folio } from '../../../core/models/folio.model';
import { MenuCategory, MenuItem, PosOrder } from '../../../core/models/pos.model';
import { PosService } from '../../../core/services/pos.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { HasRoleDirective } from '../../../shared/directives/has-role.directive';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';
import { ChargeToRoomModalComponent } from '../charge-to-room-modal/charge-to-room-modal.component';

interface CartLine {
  item: MenuItem;
  quantity: number;
}

@Component({
  selector: 'app-pos-terminal',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    ChargeToRoomModalComponent,
    CurrencyPhpPipe,
    HasRoleDirective,
  ],
  templateUrl: './pos-terminal.component.html',
  styleUrl: './pos-terminal.component.scss',
})
export class PosTerminalComponent implements OnInit {
  private readonly posService = inject(PosService);

  readonly UserRole = UserRole;
  readonly PaymentMethod = PaymentMethod;
  readonly menuItems = this.posService.menuItems;
  readonly orders = this.posService.orders;

  readonly outlet = signal<PosOrder['outlet']>('Aurelia Café');
  readonly tableNumber = signal('T-01');
  readonly selectedCategory = signal<string>('All');
  readonly searchQuery = signal('');
  readonly cart = signal<CartLine[]>([]);
  readonly paymentMethod = signal<PaymentMethod>(PaymentMethod.Cash);
  readonly showChargeToRoom = signal(false);
  readonly feedback = signal<string | null>(null);

  readonly outlets: PosOrder['outlet'][] = ['Aurelia Café', 'Skyline Lounge', 'Room Service'];
  readonly categories: ('All' | MenuCategory)[] = [
    'All',
    'Coffee & Pastry',
    'Breakfast',
    'Mains',
    'Beverages',
    'Desserts',
    'Minibar',
  ];
  readonly paymentMethods = [PaymentMethod.Cash, PaymentMethod.Card, PaymentMethod.EWallet];

  readonly filteredMenu = computed(() => {
    const cat = this.selectedCategory();
    const q = this.searchQuery().trim().toLowerCase();
    return this.menuItems().filter((m) => {
      if (!m.isAvailable) return false;
      if (cat !== 'All' && m.category !== cat) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.sku.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly subtotal = computed(() =>
    this.cart().reduce((sum, line) => sum + line.item.price * line.quantity, 0),
  );
  readonly serviceCharge = computed(() =>
    Math.round(this.subtotal() * environment.serviceChargeRate * 100) / 100,
  );
  readonly tax = computed(() =>
    Math.round(this.subtotal() * environment.taxRate * 100) / 100,
  );
  readonly grandTotal = computed(
    () => Math.round((this.subtotal() + this.serviceCharge() + this.tax()) * 100) / 100,
  );

  ngOnInit(): void {
    this.posService.getMenuItems().subscribe();
    this.posService.getOrders().subscribe();
  }

  addToCart(item: MenuItem): void {
    this.cart.update((lines) => {
      const existing = lines.find((l) => l.item.id === item.id);
      if (existing) {
        return lines.map((l) =>
          l.item.id === item.id ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [...lines, { item, quantity: 1 }];
    });
  }

  adjustQty(itemId: string, delta: number): void {
    this.cart.update((lines) =>
      lines
        .map((l) => (l.item.id === itemId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  }

  clearCart(): void {
    this.cart.set([]);
  }

  settleDirect(): void {
    if (this.cart().length === 0) return;
    this.posService
      .createOrder({
        outlet: this.outlet(),
        tableNumber: this.outlet() === 'Room Service' ? undefined : this.tableNumber(),
        items: this.cart().map((l) => ({ menuItemId: l.item.id, quantity: l.quantity })),
        settlementType: 'DirectPay',
        paymentMethod: this.paymentMethod(),
      })
      .subscribe((order) => {
        this.clearCart();
        this.feedback.set(`Order ${order.orderNumber} paid via ${order.paymentMethod}.`);
      });
  }

  onChargeToRoom(folio: Folio): void {
    this.showChargeToRoom.set(false);
    if (this.cart().length === 0) return;

    this.posService
      .createOrder({
        outlet: this.outlet(),
        tableNumber: this.outlet() === 'Room Service' ? undefined : this.tableNumber(),
        items: this.cart().map((l) => ({ menuItemId: l.item.id, quantity: l.quantity })),
        settlementType: 'ChargeToRoom',
        folioId: folio.id,
      })
      .subscribe((order) => {
        this.clearCart();
        this.feedback.set(
          `Order ${order.orderNumber} posted to Room ${folio.roomNumber} (${folio.guestName}).`,
        );
      });
  }
}
