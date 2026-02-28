import { Component, OnInit, ChangeDetectorRef, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { RouterModule } from '@angular/router';

export interface Car {
  id:           number;
  make:         string;
  model:        string;
  year:         number;
  color:        string;
  price:        number;
  mileage:      number;
  fuel_type:    string;
  transmission: string;
  image:        string;
  description:  string;
}

interface NinjaCar {
  make:         string;
  model:        string;
  year:         number;
  fuel_type:    string;
  transmission: string;
  city_mpg:     number;
  highway_mpg:  number;
  cylinders:    number;
  displacement: number;
  drive:        string;
  class:        string;
}

interface NHTSAModel    { Make_ID: number; Make_Name: string; Model_ID: number; Model_Name: string; }
interface NHTSAResponse { Results: NHTSAModel[]; }

const MAKE_COLORS: Record<string, string> = {
  'TOYOTA': 'Pearl White',    'BMW': 'Alpine White',
  'TESLA': 'Midnight Silver', 'MERCEDES-BENZ': 'Obsidian Black',
  'AUDI': 'Glacier White',    'FORD': 'Race Red',
  'HONDA': 'Sonic Grey',      'CHEVROLET': 'Rapid Blue',
  'HYUNDAI': 'Phantom Black', 'PORSCHE': 'Guards Red',
};

@Component({
  selector: 'app-models-car',
  standalone: true,
  imports: [CommonModule, RouterModule],  // ✅ RouterModule added
  templateUrl: './models-car.html',
  styleUrl: './models-car.css',
})
export class ModelsCar implements OnInit {

  cars: Car[]  = [];
  isLoading    = false;
  errorMessage = '';
  imgErrors    = new Set<number>();

  private nhtsaUrl  = 'https://vpic.nhtsa.dot.gov/api/vehicles/getmodelsformake';
  private ninjasUrl = 'https://api.api-ninjas.com/v1/cars';
  private ninjasKey = 'YOUR_API_NINJAS_KEY';

  private makes = ['toyota', 'bmw', 'tesla', 'ford', 'audi', 'honda', 'chevrolet', 'hyundai', 'porsche', 'mercedes-benz'];

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchCars();
    }
  }

  fetchCars(): void {
    this.isLoading    = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    const headers = new HttpHeaders({ 'X-Api-Key': this.ninjasKey });

    const nhtsaRequests = this.makes.map(make =>
      this.http.get<NHTSAResponse>(`${this.nhtsaUrl}/${make}?format=json`).pipe(
        catchError(() => of({ Results: [] as NHTSAModel[] }))
      )
    );

    forkJoin(nhtsaRequests).subscribe({
      next: (nhtsaResponses) => {

        const makesWithModels: { make: string; model: string }[] = [];
        nhtsaResponses.forEach((res, i) => {
          res.Results.slice(0, 2).forEach(m => {
            makesWithModels.push({ make: this.makes[i], model: m.Model_Name });
          });
        });

        const ninjasRequests = makesWithModels.map(({ make, model }) =>
          this.http.get<NinjaCar[]>(
            `${this.ninjasUrl}?make=${make}&model=${encodeURIComponent(model)}&limit=1`,
            { headers }
          ).pipe(catchError(() => of([] as NinjaCar[])))
        );

        forkJoin(ninjasRequests).subscribe({
          next: (ninjasResponses) => {
            const cars: Car[] = [];

            makesWithModels.forEach(({ make, model }, index) => {
              const specs     = ninjasResponses[index]?.[0];
              const makeUpper = make.toUpperCase();
              const year      = specs?.year ?? (2020 + Math.floor(Math.random() * 4));

              const fuel_type    = this.mapFuelType(specs?.fuel_type ?? 'gas');
              const transmission = this.mapTransmission(specs?.transmission ?? 'a');
              const description  = this.buildDescription(specs, make, model);
              const price        = this.estimatePrice(specs);
              const image        = this.buildImageUrl(make, model, year);

              cars.push({
                id: index + 1,
                make: this.capitalizeMake(make),
                model,
                year,
                color:   MAKE_COLORS[makeUpper] ?? 'Jet Black',
                price,
                mileage: Math.floor(Math.random() * 50000) + 3000,
                fuel_type,
                transmission,
                image,
                description,
              });
            });

            this.cars      = cars;
            this.isLoading = false;
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.errorMessage = 'Failed to load car specs.';
            this.isLoading    = false;
            this.cdr.detectChanges();
            console.error('API Ninjas Error:', err);
          }
        });
      },
      error: (err) => {
        this.errorMessage = 'Failed to load car models.';
        this.isLoading    = false;
        this.cdr.detectChanges();
        console.error('NHTSA Error:', err);
      }
    });
  }

  private buildImageUrl(make: string, model: string, year: number): string {
    const modelFamily = model.split(' ')[0].toLowerCase();
    const params = new URLSearchParams({
      customer:    'img',
      make:        make,
      modelFamily: modelFamily,
      modelYear:   String(year),
      zoomType:    'fullscreen',
    });
    return `https://cdn.imagin.studio/getimage?${params.toString()}`;
  }

  private estimatePrice(specs: NinjaCar | undefined): number {
    if (!specs) return 30000 + Math.floor(Math.random() * 5000);

    const classMap: Record<string, number> = {
      'minicompact car':       18000,
      'subcompact car':        22000,
      'compact car':           26000,
      'midsize car':           34000,
      'large car':             42000,
      'small station wagon':   28000,
      'midsize station wagon': 36000,
      'small suv':             32000,
      'standard suv':          48000,
      'minivan':               36000,
      'pickup truck':          40000,
      'special purpose':       55000,
    };

    const basePrice        = classMap[specs.class?.toLowerCase() ?? ''] ?? 30000;
    const displacementBonus = (specs.displacement ?? 2) * 3000;
    const cylinderBonus    = (specs.cylinders ?? 4) * 800;
    const fuelBonus        = specs.fuel_type === 'electricity' ? 20000 : 0;

    return Math.round(basePrice + displacementBonus + cylinderBonus + fuelBonus + Math.floor(Math.random() * 3000));
  }

  private mapFuelType(raw: string): string {
    const map: Record<string, string> = {
      'gas': 'Petrol', 'diesel': 'Diesel',
      'electricity': 'Electric', 'hybrid': 'Hybrid',
    };
    return map[raw?.toLowerCase()] ?? 'Petrol';
  }

  private mapTransmission(raw: string): string {
    if (!raw) return 'Automatic';
    const r = raw.toLowerCase();
    if (r === 'a' || r.includes('auto'))   return 'Automatic';
    if (r === 'm' || r.includes('manual')) return 'Manual';
    return 'Automatic';
  }

  private buildDescription(specs: NinjaCar | undefined, make: string, model: string): string {
    if (!specs) return `A well-engineered ${this.capitalizeMake(make)} built for comfort and performance.`;

    const driveMap: Record<string, string> = {
      awd: 'all-wheel drive', rwd: 'rear-wheel drive',
      fwd: 'front-wheel drive', '4wd': 'four-wheel drive'
    };
    const drive = driveMap[specs.drive?.toLowerCase()] ?? '';
    const fuel  = this.mapFuelType(specs.fuel_type);
    const cyl   = specs.cylinders   ? `${specs.cylinders}-cylinder` : '';
    const mpg   = specs.highway_mpg ? `${specs.highway_mpg} mpg highway` : '';
    const cls   = specs.class?.toLowerCase() ?? 'vehicle';

    return [`A ${cyl} ${fuel.toLowerCase()} ${cls}`, drive && `with ${drive}`, mpg && `delivering ${mpg}.`]
      .filter(Boolean).join(' ');
  }

  private capitalizeMake(make: string): string {
    return make.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
  }

  onImgError(carId: number): void      { this.imgErrors.add(carId); }
  hasImgError(carId: number): boolean  { return this.imgErrors.has(carId); }
  formatPrice(price: number): string   { return '$' + price.toLocaleString(); }
  formatMileage(m: number): string     { return m.toLocaleString() + ' km'; }
}
