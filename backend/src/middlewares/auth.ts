import { type Request, type Response, type NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'chave_secreta_portfolio_onibus_2026';

// Descreve os dados que guardamos dentro do Token no momento do login
export interface TokenPayload {
  userId: string;
  role: 'CLIENT' | 'COMPANY_OWNER' | 'CHECKIN_AGENT' | 'MASTER';
  companyId: string | null;
}

// Estende o tipo padrão Request do Express para podermos anexar "req.user"
export interface AuthRequest extends Request {
  user?: TokenPayload;
  params: Record<string, string>;
}

// 1. MIDDLEWARE DE AUTENTICAÇÃO: verifica se o token existe e é verdadeiro
export function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  // O padrão da web é enviar o cabeçalho no formato: "Bearer eyJhbGci..."
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticação não fornecido.' });
  }

  // Separa a palavra "Bearer" do código do token em si
  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Token de autenticação não fornecido.' });
  }

  try {
    // Valida a assinatura matemática do token usando nossa chave secreta
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;

    // Anexa os dados do usuário na requisição para as próximas funções usarem
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido ou expirado.' });
  }
}

// 2. MIDDLEWARE DE AUTORIZAÇÃO POR PAPEL (RBAC): verifica o perfil do usuário
export function authorizeRole(
  ...allowedRoles: Array<'CLIENT' | 'COMPANY_OWNER' | 'CHECKIN_AGENT' | 'MASTER'>
) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuário não autenticado.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Acesso negado. O perfil ${req.user.role} não tem permissão para esta ação.`,
      });
    }

    return next();
  };
}

// 3. ISOLAMENTO MULTI-TENANT: impede que um dono altere dados de outra viação
export function verifyCompanyOwnership(req: AuthRequest, res: Response, next: NextFunction) {
  const { companyId } = req.params;

  // O Programador Master tem visão global
  if (req.user?.role === 'MASTER') {
    return next();
  }

  // Compara o ID da empresa gravado no token seguro com o ID passado na URL
  if (req.user?.companyId !== companyId) {
    return res.status(403).json({
      error: 'Acesso negado. Você não pode acessar ou alterar dados de outra empresa.',
    });
  }

  return next();
}