import { useState } from 'react';
import './Help.css';

interface HelpProps {
  onBack: () => void;
}

const FAQ_ITEMS = [
  {
    question: 'Como faço para comprar uma passagem?',
    answer:
      'Na tela inicial, selecione a cidade de saída, o destino e o dia desejado e clique em Pesquisar. Escolha a viagem, selecione uma poltrona livre no mapa de assentos e confirme a compra com sua conta logada.',
  },
  {
    question: 'Onde encontro o código de embarque da minha passagem?',
    answer:
      'Abra o menu superior (três traços) e clique em Minhas Viagens. Cada bilhete exibe o código único de embarque, o número da poltrona, a placa do ônibus e os horários de saída e chegada.',
  },
  {
    question: 'O que preciso apresentar no momento do embarque?',
    answer:
      'Compareça ao terminal rodoviário com pelo menos 30 minutos de antecedência portando um documento oficial com foto (RG ou CNH) contendo o mesmo CPF cadastrado na conta e o código de embarque.',
  },
  {
    question: 'Por que uma viagem sumiu da lista de compra?',
    answer:
      'Por segurança operacional, a venda online é encerrada automaticamente assim que o horário programado de saída é atingido. Se você já comprou a passagem, ela continua disponível em Minhas Viagens.',
  },
];

export function Help({ onBack }: HelpProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleItem = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <div>
      <div className="help-header">
        <div>
          <h2>Central de Ajuda</h2>
          <p className="subtitle">Dúvidas frequentes sobre reservas, embarque e conta</p>
        </div>
        <button type="button" className="btn-back-vitrine" onClick={onBack}>
          Voltar para Viagens
        </button>
      </div>

      <div className="card">
        <h3>Perguntas Frequentes</h3>
        <div className="faq-list">
          {FAQ_ITEMS.map((item, idx) => (
            <div key={idx} className="faq-item">
              <button
                type="button"
                className="faq-question"
                onClick={() => toggleItem(idx)}
              >
                <span>{item.question}</span>
                <span>{openIndex === idx ? '−' : '+'}</span>
              </button>
              {openIndex === idx && <div className="faq-answer">{item.answer}</div>}
            </div>
          ))}
        </div>

        <div className="support-box">
          <strong>Precisa de atendimento adicional?</strong>
          <p>
            E-mail de suporte: <code>suporte@bussaas.com.br</code> • Atendimento todos os dias,
            das 06h às 23h.
          </p>
        </div>
      </div>
    </div>
  );
}