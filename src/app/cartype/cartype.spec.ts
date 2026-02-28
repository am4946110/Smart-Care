import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Cartype } from './cartype';

describe('Cartype', () => {
  let component: Cartype;
  let fixture: ComponentFixture<Cartype>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Cartype],
    }).compileComponents();

    fixture = TestBed.createComponent(Cartype);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
