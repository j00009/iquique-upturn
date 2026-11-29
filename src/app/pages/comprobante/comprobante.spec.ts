import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Comprobante } from './comprobante';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

describe('Comprobante', () => {
  let component: Comprobante;
  let fixture: ComponentFixture<Comprobante>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Comprobante],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(Comprobante);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
