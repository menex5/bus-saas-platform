import { useState, useEffect, useRef } from 'react';
import './ClientMenu.css';

export type ClientPage =
  | 'home'
  | 'profile'
  | 'my-trips'
  | 'privacy'
  | 'help'
  | 'terms';

interface ClientMenuProps {
  currentPage: ClientPage;
  onSelectPage: (page: ClientPage) => void;
}

export function ClientMenu({ currentPage, onSelectPage }: ClientMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Fecha o menu se o usuário clicar fora da caixa
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavigate = (page: ClientPage) => {
    setIsOpen(false);
    onSelectPage(page);
  };

  return (
    <div className="client-menu-wrapper" ref={menuRef}>
      <button
        type="button"
        className={`hamburger-btn ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Abrir menu de configurações"
        title="Menu e Configurações"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      {isOpen && (
        <div className="client-dropdown">
          <button
            type="button"
            className={`dropdown-item ${currentPage === 'home' ? 'active' : ''}`}
            onClick={() => handleNavigate('home')}
          >
            Buscar Viagens
          </button>

          <div className="dropdown-divider" />

          <button
            type="button"
            className={`dropdown-item ${currentPage === 'profile' ? 'active' : ''}`}
            onClick={() => handleNavigate('profile')}
          >
            Perfil
          </button>

          <button
            type="button"
            className={`dropdown-item ${currentPage === 'my-trips' ? 'active' : ''}`}
            onClick={() => handleNavigate('my-trips')}
          >
            Minhas Viagens
          </button>

          <div className="dropdown-divider" />

          <button
            type="button"
            className={`dropdown-item ${currentPage === 'privacy' ? 'active' : ''}`}
            onClick={() => handleNavigate('privacy')}
          >
            Política de Privacidade
          </button>

          <button
            type="button"
            className={`dropdown-item ${currentPage === 'help' ? 'active' : ''}`}
            onClick={() => handleNavigate('help')}
          >
            Ajuda
          </button>

          <button
            type="button"
            className={`dropdown-item ${currentPage === 'terms' ? 'active' : ''}`}
            onClick={() => handleNavigate('terms')}
          >
            Termos de Uso
          </button>
        </div>
      )}
    </div>
  );
}