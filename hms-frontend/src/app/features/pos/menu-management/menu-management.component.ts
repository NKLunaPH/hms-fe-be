import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MenuCategory, MenuItem } from '../../../core/models/pos.model';
import { PosService } from '../../../core/services/pos.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-menu-management',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    CurrencyPhpPipe,
  ],
  templateUrl: './menu-management.component.html',
  styleUrl: './menu-management.component.scss',
})
export class MenuManagementComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly posService = inject(PosService);

  readonly menuItems = this.posService.menuItems;
  readonly editingId = signal<string | null>(null);
  readonly feedback = signal<string | null>(null);

  readonly categories: MenuCategory[] = [
    'Coffee & Pastry',
    'Breakfast',
    'Mains',
    'Beverages',
    'Desserts',
    'Minibar',
  ];

  readonly form = this.fb.nonNullable.group({
    sku: ['', [Validators.required]],
    name: ['', [Validators.required]],
    category: ['Mains' as MenuCategory, [Validators.required]],
    price: [250, [Validators.required, Validators.min(1)]],
    prepTimeMinutes: [10, [Validators.required, Validators.min(1)]],
    description: [''],
    isAvailable: [true],
  });

  ngOnInit(): void {
    this.posService.getMenuItems().subscribe();
  }

  save(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const payload = {
      ...raw,
      price: Number(raw.price),
      prepTimeMinutes: Number(raw.prepTimeMinutes),
    };

    const id = this.editingId();
    if (id) {
      this.posService.updateMenuItem(id, payload).subscribe(() => {
        this.feedback.set(`Updated ${payload.name}.`);
        this.reset();
      });
    } else {
      this.posService.createMenuItem(payload).subscribe(() => {
        this.feedback.set(`Added ${payload.name} to POS menu.`);
        this.reset();
      });
    }
  }

  edit(item: MenuItem): void {
    this.editingId.set(item.id);
    this.form.patchValue({
      sku: item.sku,
      name: item.name,
      category: item.category,
      price: item.price,
      prepTimeMinutes: item.prepTimeMinutes,
      description: item.description ?? '',
      isAvailable: item.isAvailable,
    });
  }

  toggleAvailability(item: MenuItem): void {
    this.posService
      .updateMenuItem(item.id, {
        sku: item.sku,
        name: item.name,
        category: item.category,
        price: item.price,
        prepTimeMinutes: item.prepTimeMinutes,
        description: item.description,
        isAvailable: !item.isAvailable,
      })
      .subscribe();
  }

  remove(item: MenuItem): void {
    this.posService.deleteMenuItem(item.id).subscribe(() => {
      this.feedback.set(`Removed ${item.name}.`);
    });
  }

  reset(): void {
    this.editingId.set(null);
    this.form.reset({
      sku: '',
      name: '',
      category: 'Mains',
      price: 250,
      prepTimeMinutes: 10,
      description: '',
      isAvailable: true,
    });
  }
}
