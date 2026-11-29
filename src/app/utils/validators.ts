import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { normalizarPatente, normalizarRut, validarCorreo, validarPatente, validarRut } from '../../../shared/validators';

export { normalizarRut, normalizarPatente };
export const rutValido = validarRut;

export const rutValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = String(control.value ?? '').trim();
  return !valor || rutValido(valor) ? null : { rutInvalido: true };
};

export const patenteValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = String(control.value ?? '').trim();
  return !valor || validarPatente(valor) ? null : { patenteInvalida: true };
};

export const correoValidator: ValidatorFn = (control) => !control.value || validarCorreo(String(control.value)) ? null : { email: true };

export function montoClpValidators(maximo = 100_000_000): ValidatorFn[] {
  return [Validators.required, Validators.pattern(/^\d+$/), Validators.min(1), Validators.max(maximo)];
}
