import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'currencyPhp',
  standalone: true,
})
export class CurrencyPhpPipe implements PipeTransform {
  private readonly formatter = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  transform(value: number | null | undefined): string {
    const num = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
    return this.formatter.format(num);
  }
}
