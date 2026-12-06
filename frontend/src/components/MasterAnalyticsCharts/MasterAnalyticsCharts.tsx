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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import './MasterAnalyticsCharts.css';

interface MasterAnalyticsChartsProps {
  companies: any[];
}

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: '#22c55e',
  PENDING: '#f59e0b',
  BLOCKED: '#ef4444',
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Ativas',
  PENDING: 'Pendentes',
  BLOCKED: 'Bloqueadas',
};

function formatBRL(value: any) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function MasterAnalyticsCharts({ companies }: MasterAnalyticsChartsProps) {
  // Gráfico 1: Volume Transacionado (GMV) e Comissão SaaS por Viação
  const revenueByCompany = useMemo(() => {
    return companies
      .map((comp) => {
        // Suporta tanto métricas já agregadas quanto cálculo direto a partir de routes/trips
        let gross = Number(comp.grossRevenue ?? 0);
        if (!gross && Array.isArray(comp.routes)) {
          gross = comp.routes.reduce((rAcc: number, route: any) => {
            const tripSum = (route.trips || []).reduce(
              (tAcc: number, trip: any) =>
                tAcc + (trip.tickets?.length || 0) * Number(trip.price || 0),
              0
            );
            return rAcc + tripSum;
          }, 0);
        }

        const fee = Number(
          (comp.platformFee ?? gross * Number(comp.commissionRate ?? 0.1)).toFixed(2)
        );

        return {
          name: comp.name.length > 16 ? `${comp.name.slice(0, 16)}…` : comp.name,
          volumeVendas: Number(gross.toFixed(2)),
          comissaoSaaS: fee,
        };
      })
      .sort((a, b) => b.volumeVendas - a.volumeVendas)
      .slice(0, 6);
  }, [companies]);

  // Gráfico 2: Distribuição de Status das Viações
  const statusDistribution = useMemo(() => {
    const counts: Record<string, number> = { ACTIVE: 0, PENDING: 0, BLOCKED: 0 };
    companies.forEach((c) => {
      const key = c.status || 'PENDING';
      counts[key] = (counts[key] || 0) + 1;
    });

    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([status, value]) => ({
        status,
        name: STATUS_LABELS[status] || status,
        value,
      }));
  }, [companies]);

  if (!companies || companies.length === 0) {
    return null;
  }

  return (
    <div className="master-analytics-grid">
      <div className="card master-analytics-card">
        <h4>Volume de Vendas (GMV) vs. Comissão SaaS por Viação</h4>
        <div className="master-chart-box">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={revenueByCompany} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => `R$${v}`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                }}
                formatter={(value: any, name: any) => [
                  formatBRL(value),
                  name === 'volumeVendas' ? 'Volume Vendido (GMV)' : 'Receita SaaS (Comissão)',
                ]}
              />
              <Legend
                formatter={(value) =>
                  value === 'volumeVendas' ? 'Volume Vendido (GMV)' : 'Receita SaaS (Comissão)'
                }
              />
              <Bar dataKey="volumeVendas" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="comissaoSaaS" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card master-analytics-card">
        <h4>Status das Viações Cadastradas ({companies.length})</h4>
        <div className="master-chart-box">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={statusDistribution}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={84}
                paddingAngle={4}
              >
                {statusDistribution.map((entry) => (
                  <Cell
                    key={entry.status}
                    fill={STATUS_COLORS[entry.status] || '#64748b'}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                }}
                formatter={(value: any, name: any) => [`${value} viação(ões)`, name]}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}