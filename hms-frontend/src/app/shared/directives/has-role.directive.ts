import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
} from '@angular/core';
import { UserRole } from '../../core/constants/roles.const';
import { AuthService } from '../../core/services/auth.service';

@Directive({
  selector: '[appHasRole]',
  standalone: true,
})
export class HasRoleDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  readonly appHasRole = input.required<UserRole | UserRole[]>();
  private hasView = false;

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      const allowedInput = this.appHasRole();
      const allowed = Array.isArray(allowedInput) ? allowedInput : [allowedInput];
      const matches = !!user && allowed.includes(user.role);

      if (matches && !this.hasView) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.hasView = true;
      } else if (!matches && this.hasView) {
        this.viewContainer.clear();
        this.hasView = false;
      }
    });
  }
}
