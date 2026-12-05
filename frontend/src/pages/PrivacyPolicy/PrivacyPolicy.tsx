import './PrivacyPolicy.css';

interface PrivacyPolicyProps {
  onBack: () => void;
}

export function PrivacyPolicy({ onBack }: PrivacyPolicyProps) {
  return (
    <div>
      <div className="legal-header">
        <div>
          <h2>Política de Privacidade</h2>
          <p className="subtitle">Transparência e proteção de dados pessoais (LGPD)</p>
        </div>
        <button type="button" className="btn-back-vitrine" onClick={onBack}>
          Voltar para Viagens
        </button>
      </div>

      <div className="card legal-card">
        <h3>1. Coleta de Informações Pessoais</h3>
        <p>
          Para emitir bilhetes rodoviários em conformidade com as normas de transporte terrestre,
          a plataforma <strong>BusSaaS</strong> coleta nome completo, CPF, telefone de contato,
          e-mail e endereço residencial no momento do cadastro.
        </p>

        <h3>2. Finalidade do Uso dos Dados</h3>
        <ul>
          <li>Identificação nominal obrigatória do passageiro no manifesto de embarque.</li>
          <li>Emissão do código único de passagem e histórico de viagens adquiridas.</li>
          <li>Comunicação sobre horários, alterações operacionais ou suporte ao cliente.</li>
        </ul>

        <h3>3. Compartilhamento com Viações Parceiras</h3>
        <p>
          Os dados necessários para o embarque (nome, CPF e número da poltrona) são compartilhados
          exclusivamente com a empresa operadora responsável pela viagem adquirida, respeitando o
          isolamento multi-tenant da plataforma.
        </p>

        <h3>4. Segurança e Armazenamento</h3>
        <p>
          Todas as senhas são armazenadas utilizando criptografia irreversível (hash Bcrypt) e as
          sessões são protegidas por tokens assinados digitalmente (JWT). Nunca comercializamos
          dados pessoais com terceiros.
        </p>
      </div>
    </div>
  );
}