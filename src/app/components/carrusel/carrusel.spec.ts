import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Carrusel } from './carrusel';

describe('Carrusel', () => {
  let component: Carrusel;
  let fixture: ComponentFixture<Carrusel>;

  beforeEach(async () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true, media: '', onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) });
    await TestBed.configureTestingModule({
      imports: [Carrusel],
    }).compileComponents();

    fixture = TestBed.createComponent(Carrusel);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
