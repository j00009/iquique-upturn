import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResumenPermiso } from './resumen-permiso';

describe('ResumenPermiso', () => {
  let component: ResumenPermiso;
  let fixture: ComponentFixture<ResumenPermiso>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResumenPermiso],
    }).compileComponents();

    fixture = TestBed.createComponent(ResumenPermiso);
    fixture.componentRef.setInput('antecedentes', {
      vehiculo: { patente: 'ABCD12', marca: 'Toyota', modelo: 'Yaris', anio: 2020, tipo: 'auto', propietarioRut: '12345678-5' },
      propietario: null,
      permiso: { id: '1', patente: 'ABCD12', municipalidad: 'Iquique', anio: 2026, monto: 1, vigencia: '2026-03-31', estado: 'impago' },
    });
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
