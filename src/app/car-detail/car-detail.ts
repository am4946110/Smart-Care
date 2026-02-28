import { Component, OnInit, ChangeDetectorRef, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

// ✅ Renamed from CarDetail → CarDetailData to avoid conflict with component class name
export interface CarDetailData {
  id:              number;
  make:            string;
  model:           string;
  year:            number;
  color:           string;
  price:           number;
  mileage:         number;
  fuel_type:       string;
  transmission:    string;
  image:           string;
  description:     string;
  cylinders:       number;
  displacement:    number;
  drive:           string;
  vehicle_class:   string;
  city_mpg:        number;
  highway_mpg:     number;
  combination_mpg: number;
}

interface NinjaCar {
  make: string; model: string; year: number;
  fuel_type: string; transmission: string;
  city_mpg: number; highway_mpg: number; combination_mpg: number;
  cylinders: number; displacement: number;
  drive: string; class: string;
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

const MAKES = [
  'toyota', 'bmw', 'tesla', 'ford', 'audi',
  'honda', 'chevrolet', 'hyundai', 'porsche', 'mercedes-benz'
];

@Component({
  selector: 'app-car-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './car-detail.html',
  styleUrl: './car-detail.css',
})
export class CarDetail implements OnInit {

  // ✅ Now uses CarDetailData — no longer conflicts with class name
  car:         CarDetailData | null = null;
  isLoading    = false;
  errorMessage = '';
  imgError     = false;

  private nhtsaUrl  = 'https://vpic.nhtsa.dot.gov/api/vehicles/getmodelsformake';
  private ninjasUrl = 'https://api.api-ninjas.com/v1/cars';
  private ninjasKey = 'YOUR_API_NINJAS_KEY';

  constructor(
    private route:  ActivatedRoute,
    private http:   HttpClient,
    private cdr:    ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      const id = Number(this.route.snapshot.paramMap.get('id'));
      this.fetchCarDetail(id);
    }
  }

  fetchCarDetail(targetId: number): void {
    this.isLoading    = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    const headers = new HttpHeaders({ 'X-Api-Key': this.ninjasKey });

    const nhtsaRequests = MAKES.map(make =>
      this.http.get<NHTSAResponse>(`${this.nhtsaUrl}/${make}?format=json`).pipe(
        catchError(() => of({ Results: [] as NHTSAModel[] }))
      )
    );

    forkJoin(nhtsaRequests).subscribe({
      next: (nhtsaResponses) => {

        const makesWithModels: { make: string; model: string }[] = [];
        nhtsaResponses.forEach((res, i) => {
          res.Results.slice(0, 2).forEach(m => {
            makesWithModels.push({ make: MAKES[i], model: m.Model_Name });
          });
        });

        const target = makesWithModels[targetId - 1];

        if (!target) {
          this.errorMessage = 'Car not found.';
          this.isLoading    = false;
          this.cdr.detectChanges();
          return;
        }

        this.http.get<NinjaCar[]>(
          `${this.ninjasUrl}?make=${target.make}&model=${encodeURIComponent(target.model)}&limit=1`,
          { headers }
        ).pipe(catchError(() => of([] as NinjaCar[]))).subscribe({
          next: (results) => {
            const specs     = results[0];
            const makeUpper = target.make.toUpperCase();
            const year      = specs?.year ?? 2022;

            // ✅ this.car is CarDetailData — no longer clashes with CarDetail class
            this.car = {
              id:              targetId,
              make:            this.capitalizeMake(target.make),
              model:           target.model,
              year,
              color:           MAKE_COLORS[makeUpper] ?? 'Jet Black',
              price:           this.estimatePrice(specs),
              mileage:         Math.floor(Math.random() * 50000) + 3000,
              fuel_type:       this.mapFuelType(specs?.fuel_type      ?? 'gas'),
              transmission:    this.mapTransmission(specs?.transmission ?? 'a'),
              image:           this.buildImageUrl(target.make, target.model, year),
              description:     this.buildDescription(specs, target.make, target.model),
              cylinders:       specs?.cylinders       ?? 4,
              displacement:    specs?.displacement     ?? 2.0,
              drive:           this.mapDrive(specs?.drive ?? 'fwd'),
              vehicle_class:   specs?.class           ?? 'Sedan',
              city_mpg:        specs?.city_mpg        ?? 0,
              highway_mpg:     specs?.highway_mpg     ?? 0,
              combination_mpg: specs?.combination_mpg ?? 0,
            };

            this.isLoading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.errorMessage = 'Failed to load car details.';
            this.isLoading    = false;
            this.cdr.detectChanges();
          }
        });
      },
      error: () => {
        this.errorMessage = 'Failed to load car list.';
        this.isLoading    = false;
        this.cdr.detectChanges();
      }
    });
  }

  private buildImageUrl(make: string, model: string, year: number): string {
    const params = new URLSearchParams({
      customer: 'img', make,
      modelFamily: model.split(' ')[0].toLowerCase(),
      modelYear: String(year), zoomType: 'fullscreen',
    });
    return `https://cdn.imagin.studio/getimage?${params.toString()}`;
  }

  private estimatePrice(specs: NinjaCar | undefined): number {
    if (!specs) return 35000;
    const classMap: Record<string, number> = {
      'minicompact car': 18000, 'subcompact car': 22000,
      'compact car':     26000, 'midsize car':    34000,
      'large car':       42000, 'small suv':      32000,
      'standard suv':    48000, 'pickup truck':   40000,
      'special purpose': 55000,
    };
    const base  = classMap[specs.class?.toLowerCase() ?? ''] ?? 30000;
    const bonus = (specs.displacement ?? 2) * 3000
                + (specs.cylinders    ?? 4) * 800
                + (specs.fuel_type === 'electricity' ? 20000 : 0);
    return Math.round(base + bonus);
  }

  private mapFuelType(raw: string): string {
    return ({ gas: 'Petrol', diesel: 'Diesel', electricity: 'Electric', hybrid: 'Hybrid' }
    )[raw?.toLowerCase()] ?? 'Petrol';
  }

  private mapTransmission(raw: string): string {
    if (!raw) return 'Automatic';
    const r = raw.toLowerCase();
    return (r === 'a' || r.includes('auto')) ? 'Automatic' : 'Manual';
  }

  private mapDrive(raw: string): string {
    return ({ awd: 'All-Wheel Drive', rwd: 'Rear-Wheel Drive',
              fwd: 'Front-Wheel Drive', '4wd': 'Four-Wheel Drive' }
    )[raw?.toLowerCase()] ?? raw?.toUpperCase();
  }

  private buildDescription(specs: NinjaCar | undefined, make: string, model: string): string {
    if (!specs) return `A well-engineered ${this.capitalizeMake(make)} ${model} built for comfort and performance.`;
    const drive = this.mapDrive(specs.drive ?? '');
    const fuel  = this.mapFuelType(specs.fuel_type);
    return `A ${specs.cylinders}-cylinder ${fuel.toLowerCase()} ${specs.class?.toLowerCase() ?? 'vehicle'} with ${drive}, delivering ${specs.highway_mpg} mpg on the highway.`;
  }

  private capitalizeMake(make: string): string {
    return make.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
  }

  onImgError(): void             { this.imgError = true; }
  formatPrice(p: number): string { return '$' + p.toLocaleString(); }
  formatMileage(m: number): string { return m.toLocaleString() + ' km'; }
}
