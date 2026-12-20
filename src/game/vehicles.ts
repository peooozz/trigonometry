export type VehicleType = 'car' | 'truck';

export interface VehicleSpec {
  id: VehicleType;
  name: string;
  massKg: number;
  weightKN: number;
  speedMS: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelRadius: number;
  maxSlopeDeg: number;
  bodyColor: string;
}

export const VEHICLES: Record<VehicleType, VehicleSpec> = {
  car: {
    id: 'car',
    name: 'Compact Car',
    massKg: 1450,
    weightKN: 14.2,
    speedMS: 6.4,
    lengthM: 2.7,
    widthM: 1.55,
    heightM: 1.05,
    wheelRadius: 0.28,
    maxSlopeDeg: 28,
    bodyColor: '#3B7DD8',
  },
  truck: {
    id: 'truck',
    name: 'Cargo Truck',
    massKg: 3900,
    weightKN: 38.3,
    speedMS: 5.0,
    lengthM: 4.1,
    widthM: 1.75,
    heightM: 1.85,
    wheelRadius: 0.36,
    maxSlopeDeg: 20,
    bodyColor: '#D99B26',
  },
};

export const VEHICLE_ORDER: VehicleType[] = ['car', 'truck'];
