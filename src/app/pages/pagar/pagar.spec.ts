import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pagar } from './pagar';
import { provideRouter } from '@angular/router';

describe('Pagar', () => {
  let component: Pagar;
  let fixture: ComponentFixture<Pagar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Pagar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Pagar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
