import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ModelsCar } from './models-car';

describe('ModelsCar', () => {
  let component: ModelsCar;
  let fixture: ComponentFixture<ModelsCar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModelsCar],
    }).compileComponents();

    fixture = TestBed.createComponent(ModelsCar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
