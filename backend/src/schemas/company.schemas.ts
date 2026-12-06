import { z } from 'zod';

export const createBusSchema = z.object({
  plate: z
    .string({ error: 'A placa do veículo é obrigatória.' })
    .trim()
    .min(7, 'Informe uma placa válida (ex: ABC-1D23).')
    .max(10, 'Placa muito longa.')
    .transform((val) => val.toUpperCase()),
  model: z
    .string({ error: 'O modelo do ônibus é obrigatório.' })
    .trim()
    .min(2, 'Informe o modelo do ônibus.'),
  seatType: z.enum(['Convencional', 'Executivo', 'Semi-Leito', 'Leito Cama'], {
    error: 'Categoria inválida. Use Convencional, Executivo, Semi-Leito ou Leito Cama.',
  }),
  totalSeats: z.coerce
    .number({ error: 'O total de assentos deve ser numérico.' })
    .int('O total de assentos deve ser inteiro.')
    .min(10, 'O ônibus deve ter no mínimo 10 assentos.')
    .max(64, 'O ônibus pode ter no máximo 64 assentos.'),
});

export const createRouteSchema = z
  .object({
    origin: z
      .string({ error: 'A cidade de origem é obrigatória.' })
      .trim()
      .min(3, 'Selecione a cidade de origem.'),
    destination: z
      .string({ error: 'A cidade de destino é obrigatória.' })
      .trim()
      .min(3, 'Selecione a cidade de destino.'),
    distanceKm: z.coerce
      .number({ error: 'A distância deve ser um número.' })
      .positive('A distância em km deve ser maior que zero.'),
  })
  .refine((data) => data.origin !== data.destination, {
    message: 'A cidade de origem e de destino não podem ser iguais.',
    path: ['destination'],
  });

export const createTripSchema = z.object({
  routeId: z.string().trim().min(1, 'Selecione uma rota.'),
  busId: z.string().trim().min(1, 'Selecione um ônibus.'),
  departureTime: z.string().trim().min(1, 'Informe a data e hora de saída.'),
  arrivalTime: z.string().trim().min(1, 'Informe a previsão de chegada.'),
  price: z.coerce
    .number({ error: 'O preço deve ser um valor numérico.' })
    .positive('O valor da passagem deve ser maior que zero.'),
});

export const createOperatorSchema = z.object({
  name: z
    .string({ error: 'O nome do operador é obrigatório.' })
    .trim()
    .min(3, 'O nome do operador deve ter no mínimo 3 caracteres.'),
  email: z
    .string({ error: 'O e-mail é obrigatório.' })
    .trim()
    .email('Formato de e-mail inválido.')
    .transform((val) => val.toLowerCase()),
  password: z
    .string({ error: 'A senha é obrigatória.' })
    .min(8, 'A senha do operador deve ter no mínimo 8 caracteres.'),
});