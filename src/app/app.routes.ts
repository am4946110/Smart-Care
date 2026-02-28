import { Routes } from '@angular/router';
import { ModelsCar } from './models-car/models-car';
import { Cartype } from './cartype/cartype';
import { CarDetail } from './car-detail/car-detail';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'models-car',
    pathMatch: 'full'
  },
  {
    path: 'models-car',
    component: ModelsCar
  },
  {
    path: 'cartype',
    component: Cartype
  },
  {
    path: 'car/:id',           // ✅ detail route with car id param
    component: CarDetail
  },
  {
    path: '**',
    redirectTo: 'models-car'
  }
];
