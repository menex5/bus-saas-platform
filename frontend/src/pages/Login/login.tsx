import { useState, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import type { User } from '../../types';
import './Login.css';

interface LoginProps {
  onLoginSuccess: (user: User, token: string) => void;
  onGoToRegister: () => void;
  onCancel: () => void;
}

export function Login({ onLoginSuccess, onGoToRegister, onCancel }: LoginProps) {
  // Estados iniciam vazios para simular um ambiente real de produção
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const rawText = await res.text();
      const data = JSON.parse(rawText);

      if (!res.ok) throw new Error(data.error || 'Erro ao fazer login');

      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="login-container">
      <div className="card login-card">
        <h1>BusSaaS Platform</h1>
        <p className="subtitle">Entre com suas credenciais para acessar a plataforma</p>

        <form onSubmit={handleSubmit}>
          <label>E-mail</label>
          <input
            type="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Senha</label>
          <input
            type="password"
            placeholder="Digite sua senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn-primary">
            Entrar no Sistema
          </button>
        </form>

        <button
          type="button"
          className="btn-primary btn-register"
          onClick={onGoToRegister}
        >
          Criar Conta
        </button>

        <button type="button" className="btn-back" onClick={onCancel}>
          Voltar para a vitrine de viagens
        </button>
      </div>
    </div>
  );
}