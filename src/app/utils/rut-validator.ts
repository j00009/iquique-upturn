import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { validarRut } from '../../../shared/validators';

export { normalizarRut, rutValidator } from './validators';
export { validarRut };

export const rutBusquedaValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = String(control.value ?? '').trim();
  // Las búsquedas numéricas también pueden ser fragmentos del ID de cliente.
  if (!valor) return null;
  if (/^\d+$/.test(valor)) {
    return valor.length >= 8 ? (validarRut(valor) ? null : { rutInvalido: true }) : null;
  }
  if (!/[.\-]/.test(valor)) return null;
  return validarRut(valor) ? null : { rutInvalido: true };
};
