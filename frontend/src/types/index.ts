export type Role = 'CLIENT' | 'COMPANY_OWNER' | 'MASTER';

export interface CompanyInfo {
  id: string;
  name: string;
  cnpj: string;
  status: string;
  commissionRate: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  company?: CompanyInfo;
}

export interface Trip {
  id: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
  route: {
    origin: string;
    destination: string;
    company: {
      name: string;
    };
  };
  bus: {
    model: string;
    seatType: string;
    totalSeats: number;
  };
  tickets: Array<{ seatNumber: number }>;
}
export type Role = 'CLIENT' | 'COMPANY_OWNER' | 'MASTER';

export interface CompanyInfo {
  id: string;
  name: string;
  cnpj: string;
  status: string;
  commissionRate: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'CLIENT' | 'COMPANY_OWNER' | 'CHECKIN_AGENT' | 'MASTER';
  company?: {
    id: string;
    name: string;
    cnpj: string;
    status: string;
    commissionRate: number;
  } | null;
}

export interface Trip {
  id: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
  route: {
    origin: string;
    destination: string;
    company: {
      name: string;
    };
  };
  bus: {
    model: string;
    seatType: string;
    totalSeats: number;
  };
  tickets: Array<{ seatNumber: number }>;
}

export interface PurchasedTicket {
  id: string;
  seatNumber: number;
  qrCode: string;
  trip: {
    id: string;
    departureTime: string;
    arrivalTime: string;
    price: number;
    route: {
      origin: string;
      destination: string;
      distanceKm: number;
      company: {
        name: string;
      };
    };
    bus: {
      plate: string;
      model: string;
      seatType: string;
    };
  };
}