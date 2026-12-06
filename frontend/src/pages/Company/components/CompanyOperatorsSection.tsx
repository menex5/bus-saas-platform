import { useState, type FormEvent } from 'react';
import { API_URL } from '../../../services/api';

interface CompanyOperatorsSectionProps {
  companyId: string;
  token: string;
  operators: any[];
  onRefresh: () => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
  onSessionExpired?: () => void;
}

export function CompanyOperatorsSection({
  companyId,
  token,
  operators,
  onRefresh,
  onFeedback,
  onError,
  onSessionExpired,
}: CompanyOperatorsSectionProps) {
  const [opName, setOpName] = useState('');
  const [opEmail, setOpEmail] = useState('');
  const [opPassword, setOpPassword] = useState('');

  const handleCreateOperator = async (e: FormEvent) => {
    e.preventDefault();
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/operators`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: opName,
        email: opEmail,
        password: opPassword,
      }),
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      onError(result.error);
      return;
    }

    setOpName('');
    setOpEmail('');
    setOpPassword('');
    onFeedback(`Operador "${result.name}" criado! Ele já pode fazer login com ${result.email}.`);
    onRefresh();
  };

  const handleDeleteOperator = async (operatorId: string, operatorName: string) => {
    if (!window.confirm(`Remover o acesso de check-in de ${operatorName}?`)) return;
    onFeedback('');
    onError('');

    const res = await fetch(`${API_URL}/company/${companyId}/operators/${operatorId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401) {
      onSessionExpired?.();
      return;
    }

    const result = await res.json();
    if (!res.ok) {
      onError(result.error);
      return;
    }

    onFeedback(result.message);
    onRefresh();
  };

  return (
    <div className="operators-split">
      <div className="card">
        <h3>Novo Operador de Check-in</h3>
        <p className="muted">Crie um usuário exclusivo para validar passagens no embarque.</p>
        <form onSubmit={handleCreateOperator}>
          <label>Nome do Funcionário</label>
          <input
            placeholder="Ex: Marcos Fiscal"
            value={opName}
            onChange={(e) => setOpName(e.target.value)}
            required
          />

          <label>E-mail de Acesso</label>
          <input
            type="email"
            placeholder="embarque@suaviacao.com"
            value={opEmail}
            onChange={(e) => setOpEmail(e.target.value)}
            required
          />

          <label>Senha de Acesso (mín. 8 caracteres)</label>
          <input
            type="password"
            placeholder="••••••••"
            value={opPassword}
            onChange={(e) => setOpPassword(e.target.value)}
            required
          />

          <button type="submit" className="btn-primary">
            Criar Acesso de Check-in
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Operadores Ativos ({operators.length})</h3>
        {operators.length === 0 ? (
          <p className="muted">Nenhum operador de check-in cadastrado ainda.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {operators.map((op) => (
                <tr key={op.id}>
                  <td>{op.name}</td>
                  <td>{op.email}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-delete"
                      onClick={() => handleDeleteOperator(op.id, op.name)}
                    >
                      Remover
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}