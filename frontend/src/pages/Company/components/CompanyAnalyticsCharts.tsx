import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import './CompanyAnalyticsCharts.css';

interface CompanyAnalyticsChartsProps {
  routes: any[];
  trips: any[];
  commissionRate: number;
}

function formatBRL(value: any) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function CompanyAnalyticsCharts({
  routes,
  trips,
  commissionRate,
}: CompanyAnalyticsChartsProps) {
  // Gráfico 1: Receita Bruta x Lucro Líquido por Rota
  const revenueByRoute = useMemo(() => {
    return routes
      .map((route) => {
        const gross = (route.trips || []).reduce(
          (acc: number, trip: any) => acc + (trip.tickets?.length || 0) * Number(trip.price || 0),
          0
        );
        const net = gross * (1 - commissionRate);
        const shortLabel = `${route.origin.split(' - ')[0]} → ${route.destination.split(' - ')[0]}`;

        return {
          route: shortLabel,
          fullRoute: `${route.origin} → ${route.destination}`,
          faturamentoBruto: Number(gross.toFixed(2)),
          lucroLiquido: Number(net.toFixed(2)),
        };
      })
      .sort((a, b) => b.faturamentoBruto - a.faturamentoBruto)
      .slice(0, 6);
  }, [routes, commissionRate]);

  // Gráfico 2: Taxa de Ocupação (%) por Viagem
  const occupancyByTrip = useMemo(() => {
    return trips.slice(0, 8).map((trip) => {
      const sold = trip.tickets?.length || 0;
      const capacity = trip.bus?.totalSeats || 1;
      const rate = Number(((sold / capacity) * 100).toFixed(1));
      const dateTag = new Date(trip.departureTime).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      });
      const originShort = trip.routeName.split('→')[0]?.trim().split(' - ')[0] || '';
      const destShort = trip.routeName.split('→')[1]?.trim().split(' - ')[0] || '';

      return {
        label: `${originShort}→${destShort} (${dateTag})`,
        ocupacao: rate,
        detalhe: `${sold}/${capacity} assentos`,
      };
    });
  }, [trips]);

  if (routes.length === 0 && trips.length === 0) {
    return null;
  }

  return (
    <div className="analytics-grid">
      {/* Gráfico 1: Desempenho Financeiro por Rota */}
      <div className="card analytics-card">
        <div className="analytics-card-header">
          <h4>Receita por Rota (Bruto vs. Líquido)</h4>
          <span className="muted">Top rotas por faturamento</span>
        </div>

        {revenueByRoute.length === 0 ? (
          <p className="muted">Cadastre rotas e venda passagens para visualizar o gráfico.</p>
        ) : (
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={revenueByRoute} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="route" stroke="#94a3b8" fontSize={12} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  tickFormatter={(v) => `R$${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                  }}
                  formatter={(value: any, name: any) => [
                    formatBRL(value),
                    name === 'faturamentoBruto' ? 'Faturamento Bruto' : 'Lucro Líquido',
                  ]}
                />
                <Legend
                  formatter={(value) =>
                    value === 'faturamentoBruto' ? 'Faturamento Bruto' : 'Lucro Líquido'
                  }
                />
                <Bar dataKey="faturamentoBruto" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="lucroLiquido" fill="#22c55e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Gráfico 2: Taxa de Ocupação das Viagens */}
      <div className="card analytics-card">
        <div className="analytics-card-header">
          <h4>Taxa de Ocupação por Viagem (%)</h4>
          <span className="muted">Lotação da frota escalada</span>
        </div>

        {occupancyByTrip.length === 0 ? (
          <p className="muted">Nenhuma viagem agendada para calcular ocupação.</p>
        ) : (
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={occupancyByTrip} margin={{ top: 10, right: 12, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                  }}
                  formatter={(value: any, _name: any, props: any) => [
                    `${value}% (${props?.payload?.detalhe || ''})`,
                    'Ocupação',
                  ]}
                />
                <Bar dataKey="ocupacao" name="Ocupação (%)" fill="#a855f7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}