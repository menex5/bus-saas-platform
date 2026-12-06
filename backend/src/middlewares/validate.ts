import type { Request, Response, NextFunction } from 'express';
import type { ZodTypeAny } from 'zod';

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));

      return res.status(400).json({
        error: issues[0]?.message || 'Dados inválidos na requisição.',
        details: issues,
      });
    }

    // Substitui req.body pelos dados já limpos (trim, coerce, lowercase, etc.)
    req.body = parsed.data;
    return next();
  };
}