import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  // 1. Erros controlados de regra de negócio
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
    });
  }

  // 2. Erros de validação do Zod
  if (err instanceof ZodError) {
    const issues = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));

    return res.status(400).json({
      error: issues[0]?.message || 'Dados inválidos.',
      details: issues,
    });
  }

  // 3. Erros conhecidos do Prisma (ex: violação de chave única P2002)
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const prismaErr = err as { code?: string };

    if (prismaErr.code === 'P2002') {
      return res.status(409).json({
        error: 'Registro duplicado. Já existe um cadastro com estes dados.',
      });
    }

    if (prismaErr.code === 'P2025') {
      return res.status(404).json({
        error: 'Registro não encontrado no banco de dados.',
      });
    }
  }

  // 4. Falha inesperada (não vaza stack trace ao cliente)
  console.error('[Erro Interno Não Tratado]:', err);
  return res.status(500).json({
    error: 'Erro interno inesperado no servidor.',
  });
}