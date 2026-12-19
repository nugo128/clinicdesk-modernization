import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ClinicApi } from '../../core/clinic-api';
import { ApiError, ClientInput } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Toasts } from '../../shared/toast';
import { ClientsState } from './clients-state';

const PHONE = /^[0-9 +().-]{6,40}$/;

function notInFuture(c: AbstractControl<string>): ValidationErrors | null {
  if (!c.value) return null;
  return c.value > new Date().toISOString().slice(0, 10) ? { future: true } : null;
}

type Field = 'fullName' | 'phone' | 'email' | 'dateOfBirth';

const LABELS: Record<Field, string> = { fullName: 'Full name', phone: 'Phone', email: 'Email', dateOfBirth: 'Date of birth' };

@Component({
  selector: 'app-client-form',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './client-form.html',
  styleUrl: './client-form.css',
})
export class ClientForm {
  private readonly api = inject(ClinicApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  private readonly state = inject(ClientsState);

  /** Route parameter (/clients/:id); undefined on /clients/new. */
  readonly id = input<string>();
  protected readonly isNew = computed(() => !this.id());
  protected readonly saving = signal(false);
  protected readonly loading = signal(false);
  protected readonly submitted = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly labels = LABELS;

  protected readonly form = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PHONE)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.email, Validators.maxLength(160)] }),
    dateOfBirth: new FormControl('', { nonNullable: true, validators: [notInFuture] }),
  });

  constructor() {
    // onCleanup cancels the previous request when the id changes, so a slow answer for client A
    // can never fill the form after the user has already opened client B.
    effect((onCleanup) => {
      const id = this.id();
      this.submitted.set(false);
      this.serverError.set(null);
      this.form.reset();
      if (!id) return;
      this.loading.set(true);
      const sub = this.api.client(Number(id)).subscribe({
        next: (c) => {
          this.form.setValue({ fullName: c.fullName, phone: c.phone, email: c.email ?? '', dateOfBirth: c.dateOfBirth ?? '' });
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.serverError.set('This client could not be loaded.');
        },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  protected invalid(field: Field): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || this.submitted());
  }

  protected message(field: Field): string {
    const e = this.form.controls[field].errors ?? {};
    if (e['server']) return e['server'];
    if (e['required']) return `${LABELS[field]} is required.`;
    if (e['maxlength']) return `${LABELS[field]} is too long.`;
    if (e['pattern']) return 'Use at least 6 digits; spaces, + - ( ) and dots are fine.';
    if (e['email']) return 'Enter a valid email address.';
    if (e['future']) return 'Date of birth cannot be in the future.';
    return 'Check this field.';
  }

  protected readonly errorFields = signal<Field[]>([]);

  protected save() {
    this.submitted.set(true);
    this.serverError.set(null);
    this.form.markAllAsTouched();
    this.errorFields.set((Object.keys(this.form.controls) as Field[]).filter((f) => this.form.controls[f].invalid));
    if (this.form.invalid) return;

    const v = this.form.getRawValue();
    const input: ClientInput = { fullName: v.fullName.trim(), phone: v.phone.trim(), email: v.email.trim() || null, dateOfBirth: v.dateOfBirth || null };
    const id = this.id();
    this.saving.set(true);
    (id ? this.api.updateClient(Number(id), input) : this.api.createClient(input)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.state.changed();
        this.toasts.show('Client saved.');
        if (!id) void this.router.navigate(['/clients', saved.id]);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        for (const [field, msgs] of Object.entries(e.fieldErrors)) {
          if (field in this.form.controls) this.form.controls[field as Field].setErrors({ server: msgs[0] });
        }
        this.errorFields.set((Object.keys(this.form.controls) as Field[]).filter((f) => this.form.controls[f].invalid));
        this.serverError.set(e.detail ?? e.title);
      },
    });
  }
}
