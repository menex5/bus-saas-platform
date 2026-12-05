import { useState, useEffect } from 'react';
import './CitySelector.css';

interface IBGEState {
  id: number;
  sigla: string;
  nome: string;
}

interface IBGECity {
  id: number;
  nome: string;
}

interface CitySelectorProps {
  label: string;
  value: string;
  onChange: (formattedLocation: string) => void;
  required?: boolean;
}

export function CitySelector({ label, value, onChange, required = false }: CitySelectorProps) {
  const [states, setStates] = useState<IBGEState[]>([]);
  const [cities, setCities] = useState<IBGECity[]>([]);
  const [selectedUf, setSelectedUf] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [loadingCities, setLoadingCities] = useState(false);

  // 1. Carrega a lista de estados do Brasil assim que o componente aparece na tela
  useEffect(() => {
    fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome')
      .then((res) => res.json())
      .then((data: IBGEState[]) => setStates(data))
      .catch(() => console.error('Erro ao carregar estados do IBGE'));
  }, []);

  // 2. Se o componente pai limpar o valor (ex: botão "Limpar Filtros"), reseta os selects
  useEffect(() => {
    if (!value) {
      setSelectedUf('');
      setSelectedCity('');
      setCities([]);
    }
  }, [value]);

  // 3. Sempre que o usuário escolhe um Estado (UF), busca as cidades daquele estado
  const handleUfChange = async (uf: string) => {
    setSelectedUf(uf);
    setSelectedCity('');
    onChange(''); // Ainda não escolheu a cidade, então o valor final fica vazio

    if (!uf) {
      setCities([]);
      return;
    }

    setLoadingCities(true);
    try {
      const res = await fetch(
        `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`
      );
      const data: IBGECity[] = await res.json();
      setCities(data);
    } catch {
      console.error('Erro ao carregar municípios do IBGE');
    } finally {
      setLoadingCities(false);
    }
  };

  // 4. Quando escolhe a cidade, devolve o texto padronizado: "Nome da Cidade - UF"
  const handleCityChange = (cityName: string) => {
    setSelectedCity(cityName);
    if (cityName && selectedUf) {
      onChange(`${cityName} - ${selectedUf}`);
    } else {
      onChange('');
    }
  };

  return (
    <div className="city-selector-group">
      <label className="city-selector-label">{label}</label>
      <div className="city-selector-inputs">
        <select
          value={selectedUf}
          onChange={(e) => handleUfChange(e.target.value)}
          required={required}
          aria-label={`Estado de ${label}`}
        >
          <option value="">UF</option>
          {states.map((st) => (
            <option key={st.id} value={st.sigla}>
              {st.sigla}
            </option>
          ))}
        </select>

        <select
          value={selectedCity}
          onChange={(e) => handleCityChange(e.target.value)}
          disabled={!selectedUf || loadingCities}
          required={required}
          aria-label={`Cidade de ${label}`}
        >
          <option value="">
            {!selectedUf
              ? 'Selecione o estado'
              : loadingCities
                ? 'Carregando cidades...'
                : 'Selecione a cidade'}
          </option>
          {cities.map((city) => (
            <option key={city.id} value={city.nome}>
              {city.nome}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}