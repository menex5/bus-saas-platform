import './TermsOfUse.css';

interface TermsOfUseProps {
  onBack: () => void;
}

export function TermsOfUse({ onBack }: TermsOfUseProps) {
  return (
    <div>
      <div className="terms-header">
        <div>
          <h2>Termos de Uso</h2>
          <p className="subtitle">Regras gerais de utilização da plataforma BusSaaS</p>
        </div>
        <button type="button" className="btn-back-vitrine" onClick={onBack}>
          Voltar para Viagens
        </button>
      </div>

      <div className="card terms-card">
        <h3>1. Objeto da Plataforma</h3>
        <p>
          A plataforma <strong>BusSaaS</strong> atua como intermediadora tecnológica entre
          passageiros e empresas de transporte rodoviário devidamente cadastradas, permitindo a
          consulta de horários, escolha de assentos e emissão eletrônica de bilhetes.
        </p>

        <h3>2. Cadastro e Veracidade das Informações</h3>
        <p>
          O usuário compromete-se a fornecer dados pessoais verdadeiros, incluindo CPF válido e
          endereço atualizado. O cadastro é pessoal e intransferível, sendo o titular responsável
          pela guarda de sua senha de acesso.
        </p>

        <h3>3. Reserva de Poltronas e Prazo de Compra</h3>
        <p>
          A seleção de assento no mapa só é garantida após a confirmação da compra. As vendas são
          encerradas automaticamente no horário previsto para a partida do veículo.
        </p>

        <h3>4. Responsabilidade pelo Transporte</h3>
        <p>
          A execução da viagem, manutenção da frota e cumprimento dos itinerários são de
          responsabilidade exclusiva da viação operadora identificada no bilhete de embarque.
        </p>
      </div>
    </div>
  );
}