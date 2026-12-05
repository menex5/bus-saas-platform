import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import { formatCNPJ, isValidCNPJ, isValidEmail } from '../../utils/validators';
import './MasterView.css';

interface MasterViewProps {
  token: string;
}

export function MasterView({ token }: MasterViewProps) {
  const [overview, setOverview] = useState<any | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Estados do formulário de nova viação
  const [companyName, setCompanyName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [commissionPercent, setCommissionPercent] = useState('10');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [creating, setCreating] = useState(false);

  // Estados para edição inline da taxa de comissão
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [editingPercent, setEditingPercent] = useState('');

  const loadOverview = () => {
    fetch(`${API_URL}/master/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then(setOverview);
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleCreateCompany = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');

    if (!isValidCNPJ(cnpj)) {
      setError('CNPJ inválido. Confira os dígitos informados.');
      return;
    }

    if (!isValidEmail(ownerEmail)) {
      setError('Informe um e-mail válido para o responsável.');
      return;
    }

    if (ownerPassword.length < 8) {
      setError('A senha inicial do responsável deve ter no mínimo 8 caracteres.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch(`${API_URL}/master/companies`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          companyName,
          cnpj,
          commissionPercent: Number(commissionPercent),
          ownerName,
          ownerEmail,
          ownerPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao cadastrar viação');
      }

      setCompanyName('');
      setCnpj('');
      setCommissionPercent('10');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPassword('');
      setShowCreateForm(false);
      setFeedback(
        `Viação "${data.company.name}" cadastrada! O responsável já pode entrar com ${data.owner.email}.`
      );
      loadOverview();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const startEditingCommission = (company: any) => {
    setEditingCompanyId(company.id);
    setEditingPercent(String(Math.round(company.commissionRate * 100)));
    setFeedback('');
    setError('');
  };

  const saveCommission = async (companyId: string) => {
    setError('');
    const num = Number(editingPercent);
    if (isNaN(num) || num < 0 || num > 100) {
      setError('Informe uma porcentagem válida entre 0 e 100.');
      return;
    }

    const res = await fetch(`${API_URL}/master/companies/${companyId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ commissionRate: num / 100 }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Erro ao atualizar comissão.');
      return;
    }

    setEditingCompanyId(null);
    setFeedback('Taxa de comissão atualizada com sucesso!');
    loadOverview();
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    await fetch(`${API_URL}/master/companies/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadOverview();
  };

  if (!overview) return <p>Carregando visão global SaaS...</p>;

  return (
    <div>
      <h2>Painel Master SaaS — Visão Global</h2>

      <div className="metrics-grid">
        <div className="card metric">
          <span>Empresas Parceiras</span>
          <strong>{overview.totalCompanies}</strong>
        </div>
        <div className="card metric">
          <span>GMV Total (Volume Vendido)</span>
          <strong>R$ {overview.totalGmv.toFixed(2)}</strong>
        </div>
        <div className="card metric highlight">
          <span>Receita de Comissões</span>
          <strong>R$ {overview.totalPlatformRevenue.toFixed(2)}</strong>
        </div>
      </div>

      {feedback && <p className="master-success">{feedback}</p>}
      {error && <p className="error">{error}</p>}

      {showCreateForm && (
        <div className="card master-form-card">
          <h3>Cadastrar Nova Viação Parceira</h3>
          <form onSubmit={handleCreateCompany} className="master-form-grid">
            <div className="master-form-subtitle">1. Dados da Empresa</div>

            <div>
              <label>Nome Fantasia / Razão Social</label>
              <input
                placeholder="Ex: Expresso Catarinense"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
            </div>

            <div>
              <label>CNPJ</label>
              <input
                placeholder="00.000.000/0000-00"
                value={cnpj}
                onChange={(e) => setCnpj(formatCNPJ(e.target.value))}
                required
              />
            </div>

            <div>
              <label>Comissão da Plataforma (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(e.target.value)}
                required
              />
            </div>

            <div className="master-form-subtitle">2. Acesso do Dono da Empresa</div>

            <div>
              <label>Nome do Responsável</label>
              <input
                placeholder="Ex: Carlos Eduardo"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
              />
            </div>

            <div>
              <label>E-mail de Login</label>
              <input
                type="email"
                placeholder="contato@expressocatarinense.com"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label>Senha Inicial (mín. 8 caracteres)</label>
              <input
                type="password"
                placeholder="••••••••"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                required
              />
            </div>

            <div className="master-form-full">
              <button type="submit" className="btn-primary" disabled={creating}>
                {creating ? 'Cadastrando viação...' : 'Criar Viação e Conta do Responsável'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="master-section-header">
          <h3>Gestão de Viações (Tenants)</h3>
          <button
            type="button"
            className="btn-new-company"
            onClick={() => {
              setShowCreateForm((prev) => !prev);
              setError('');
              setFeedback('');
            }}
          >
            {showCreateForm ? 'Fechar Formulário' : '+ Nova Viação'}
          </button>
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>Empresa</th>
              <th>CNPJ</th>
              <th>Comissão</th>
              <th>Faturamento</th>
              <th>Status</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {overview.companies.map((c: any) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.cnpj}</td>
                <td>
                  {editingCompanyId === c.id ? (
                    <div className="commission-edit-box">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        className="commission-input"
                        value={editingPercent}
                        onChange={(e) => setEditingPercent(e.target.value)}
                      />
                      <span>%</span>
                      <button
                        type="button"
                        className="btn-mini save"
                        onClick={() => saveCommission(c.id)}
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={() => setEditingCompanyId(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="commission-edit-box">
                      <span>{(c.commissionRate * 100).toFixed(0)}%</span>
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={() => startEditingCommission(c)}
                      >
                        Editar
                      </button>
                    </div>
                  )}
                </td>
                <td>R$ {c.grossRevenue.toFixed(2)}</td>
                <td>
                  <span className={`status ${c.status.toLowerCase()}`}>{c.status}</span>
                </td>
                <td>
                  <button
                    className="btn-outline"
                    onClick={() => toggleStatus(c.id, c.status)}
                  >
                    {c.status === 'ACTIVE' ? 'Bloquear' : 'Ativar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}