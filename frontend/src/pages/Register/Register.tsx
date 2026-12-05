import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import type { User } from '../../types';
import {
  formatCPF,
  formatPhone,
  formatCEP,
  isValidCPF,
  isValidEmail,
} from '../../utils/validators';
import './Register.css';

interface RegisterProps {
  onRegisterSuccess: (user: User, token: string) => void;
  onGoToLogin: () => void;
  onCancel: () => void;
}

export function Register({ onRegisterSuccess, onGoToLogin, onCancel }: RegisterProps) {
  // Dados Pessoais
  const [name, setName] = useState('');
  const [cpf, setCpf] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Localização
  const [zipCode, setZipCode] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  // Estados de interface
  const [loadingCep, setLoadingCep] = useState(false);
  const [cepError, setCepError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Efeito automático: quando o CEP tiver 8 dígitos, consulta a API ViaCEP
  useEffect(() => {
    const cleanCep = zipCode.replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      setCepError('');
      return;
    }

    const fetchAddressByCep = async () => {
      setLoadingCep(true);
      setCepError('');
      try {
        const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await res.json();

        if (data.erro) {
          setCepError('CEP não encontrado. Preencha o endereço manualmente.');
          return;
        }

        setStreet(data.logradouro || '');
        setNeighborhood(data.bairro || '');
        setCity(data.localidade || '');
        setState(data.uf || '');
      } catch {
        setCepError('Não foi possível consultar o CEP agora.');
      } finally {
        setLoadingCep(false);
      }
    };

    fetchAddressByCep();
  }, [zipCode]);

  const cpfDigits = cpf.replace(/\D/g, '');
  const cpfIsValid = cpfDigits.length === 11 && isValidCPF(cpf);
  const emailIsValid = email.length > 0 && isValidEmail(email);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!cpfIsValid) {
      setError('Informe um CPF válido antes de continuar.');
      return;
    }

    if (!emailIsValid) {
      setError('Informe um e-mail válido antes de continuar.');
      return;
    }

    if (password.length < 8) {
      setError('A senha precisa ter no mínimo 8 caracteres.');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          cpf,
          phone,
          email,
          password,
          zipCode,
          street,
          number,
          neighborhood,
          city,
          state,
        }),
      });

      const rawText = await res.text();
      const data = JSON.parse(rawText);

      if (!res.ok) {
        throw new Error(data.error || 'Erro ao criar conta');
      }

      // Conta salva no banco! Loga o usuário automaticamente
      onRegisterSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="register-container">
      <div className="card register-card">
        <h1>Criar Conta de Passageiro</h1>
        <p className="subtitle">
          Preencha seus dados pessoais e endereço para comprar passagens na plataforma
        </p>

        <form onSubmit={handleSubmit}>
          <h3 className="section-title">1. Dados Pessoais</h3>
          <div className="register-grid">
            <div className="col-span-2">
              <label>Nome Completo</label>
              <input
                placeholder="Ex: Diego Fernandes da Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label>CPF</label>
              <input
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(formatCPF(e.target.value))}
                required
              />
              {cpfDigits.length === 11 && (
                <span className={cpfIsValid ? 'field-valid' : 'field-invalid'}>
                  {cpfIsValid ? 'CPF válido' : 'CPF inválido'}
                </span>
              )}
            </div>

            <div>
              <label>Telefone / WhatsApp</label>
              <input
                placeholder="(00) 00000-0000"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                required
              />
            </div>

            <div>
              <label>E-mail</label>
              <input
                type="email"
                placeholder="seuemail@dominio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              {email.length > 3 && (
                <span className={emailIsValid ? 'field-valid' : 'field-invalid'}>
                  {emailIsValid ? 'Formato de e-mail válido' : 'Digite um e-mail válido'}
                </span>
              )}
            </div>

            <div>
              <label>Senha de Acesso</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <small className="field-hint">
                A senha deve conter no mínimo 8 caracteres ({password.length}/8).
              </small>
            </div>
          </div>

          <h3 className="section-title">2. Localização</h3>
          <div className="register-grid">
            <div>
              <label>CEP</label>
              <input
                placeholder="00000-000"
                value={zipCode}
                onChange={(e) => setZipCode(formatCEP(e.target.value))}
                required
              />
              {loadingCep && <small className="field-hint">Buscando endereço pelo CEP...</small>}
              {cepError && <span className="field-invalid">{cepError}</span>}
            </div>

            <div>
              <label>Estado (UF)</label>
              <input
                placeholder="Ex: SC"
                maxLength={2}
                value={state}
                onChange={(e) => setState(e.target.value.toUpperCase())}
                required
              />
            </div>

            <div className="col-span-2">
              <label>Cidade</label>
              <input
                placeholder="Ex: Lages"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </div>

            <div className="col-span-2">
              <label>Rua / Avenida</label>
              <input
                placeholder="Preenchido automaticamente pelo CEP"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                required
              />
            </div>

            <div>
              <label>Número da Casa</label>
              <input
                placeholder="Ex: 120"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                required
              />
            </div>

            <div>
              <label>Bairro</label>
              <input
                placeholder="Ex: Centro"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                required
              />
            </div>
          </div>

          {error && <p className="error">{error}</p>}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Salvando cadastro...' : 'Finalizar Cadastro'}
          </button>
        </form>

        <div className="register-footer">
          <button type="button" className="btn-secondary" onClick={onGoToLogin}>
            Já tenho conta — Fazer Login
          </button>
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Voltar para a vitrine
          </button>
        </div>
      </div>
    </div>
  );
}