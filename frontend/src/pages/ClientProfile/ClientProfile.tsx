import { useState, useEffect, type FormEvent } from 'react';
import { API_URL } from '../../services/api';
import { formatCPF, formatPhone, formatCEP } from '../../utils/validators';
import './ClientProfile.css';

interface ClientProfileProps {
  token: string;
  onBack: () => void;
  onProfileUpdated: (newName: string) => void;
  onSessionExpired?: () => void;
}

export function ClientProfile({
  token,
  onBack,
  onProfileUpdated,
  onSessionExpired,
}: ClientProfileProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [cpf, setCpf] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await fetch(`${API_URL}/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 401) {
          onSessionExpired?.();
          return;
        }

        const data = await res.json();
        if (res.ok) {
          setName(data.name || '');
          setCpf(data.cpf ? formatCPF(data.cpf) : 'Não informado');
          setEmail(data.email || '');
          setPhone(data.phone ? formatPhone(data.phone) : '');
          setZipCode(data.zipCode ? formatCEP(data.zipCode) : '');
          setStreet(data.street || '');
          setNumber(data.number || '');
          setNeighborhood(data.neighborhood || '');
          setCity(data.city || '');
          setState(data.state || '');
        }
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [token]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    setSaving(true);

    try {
      const res = await fetch(`${API_URL}/users/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          phone,
          zipCode,
          street,
          number,
          neighborhood,
          city,
          state,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao atualizar perfil');
      }

      onProfileUpdated(data.name);
      setFeedback('Dados atualizados com sucesso!');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Carregando dados do perfil...</p>;

  return (
    <div>
      <div className="page-header-bar">
        <div>
          <h2>Meu Perfil</h2>
          <p className="subtitle">Visualize e mantenha seus dados cadastrais atualizados</p>
        </div>
        <button type="button" className="btn-back-vitrine" onClick={onBack}>
          Voltar para Viagens
        </button>
      </div>

      <div className="card">
        <form onSubmit={handleSave}>
          <h3 className="profile-section-title">Dados Pessoais</h3>
          <div className="profile-grid">
            <div className="profile-span-2">
              <label>Nome Completo</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div>
              <label>CPF</label>
              <input value={cpf} disabled className="readonly-input" />
              <span className="profile-hint">Documento vinculado à conta (somente leitura)</span>
            </div>

            <div>
              <label>E-mail de Acesso</label>
              <input value={email} disabled className="readonly-input" />
              <span className="profile-hint">Identificador principal de login</span>
            </div>

            <div className="profile-span-2">
              <label>Telefone / WhatsApp</label>
              <input
                placeholder="(00) 00000-0000"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                required
              />
            </div>
          </div>

          <h3 className="profile-section-title">Endereço Cadastrado</h3>
          <div className="profile-grid">
            <div>
              <label>CEP</label>
              <input
                placeholder="00000-000"
                value={zipCode}
                onChange={(e) => setZipCode(formatCEP(e.target.value))}
                required
              />
            </div>

            <div>
              <label>Estado (UF)</label>
              <input
                maxLength={2}
                value={state}
                onChange={(e) => setState(e.target.value.toUpperCase())}
                required
              />
            </div>

            <div className="profile-span-2">
              <label>Cidade</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} required />
            </div>

            <div className="profile-span-2">
              <label>Rua / Avenida</label>
              <input value={street} onChange={(e) => setStreet(e.target.value)} required />
            </div>

            <div>
              <label>Número</label>
              <input value={number} onChange={(e) => setNumber(e.target.value)} required />
            </div>

            <div>
              <label>Bairro</label>
              <input
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                required
              />
            </div>
          </div>

          {feedback && <p className="profile-success">{feedback}</p>}
          {error && <p className="error">{error}</p>}

          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Salvando alterações...' : 'Salvar Alterações'}
          </button>
        </form>
      </div>
    </div>
  );
}