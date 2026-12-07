import { useState } from 'react';
import type { User } from './types';
import { Login } from './pages/Login/login';
import { Register } from './pages/Register/Register';
import { ClientView } from './pages/Client/ClientView';
import { ClientProfile } from './pages/ClientProfile/ClientProfile';
import { MyTrips } from './pages/MyTrips/MyTrips';
import { PrivacyPolicy } from './pages/PrivacyPolicy/PrivacyPolicy';
import { Help } from './pages/Help/Help';
import { TermsOfUse } from './pages/TermsOfUse/TermsOfUse';
import { CompanyView } from './pages/Company/CompanyView';
import { MasterView } from './pages/Master/MasterView';
import { ClientMenu, type ClientPage } from './components/ClientMenu/ClientMenu';
import './App.css';
import { CheckInView } from './pages/CheckIn/CheckInView';



const STORAGE_USER_KEY = '@BusSaaS:user';
const STORAGE_TOKEN_KEY = '@BusSaaS:token';

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem(STORAGE_USER_KEY);
    if (!savedUser) return null;
    try {
      return JSON.parse(savedUser);
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_TOKEN_KEY);
  });

  const [authScreen, setAuthScreen] = useState<'none' | 'login' | 'register'>('none');
  const [clientPage, setClientPage] = useState<ClientPage>('home');

  const handleAuthSuccess = (loggedUser: User, authToken: string) => {
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(loggedUser));
    localStorage.setItem(STORAGE_TOKEN_KEY, authToken);

    setUser(loggedUser);
    setToken(authToken);
    setAuthScreen('none');
    setClientPage('home');
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_TOKEN_KEY);

    setUser(null);
    setToken(null);
    setAuthScreen('none');
    setClientPage('home');
  };

  const handleProfileUpdated = (newName: string) => {
    if (!user) return;
    const updatedUser = { ...user, name: newName };
    setUser(updatedUser);
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updatedUser));
  };

  // Controla a navegação pelo botão de 3 traços (☰)
  const handleSelectClientPage = (page: ClientPage) => {
    // Perfil e Minhas Viagens exigem usuário logado
    if ((page === 'profile' || page === 'my-trips') && !user) {
      setAuthScreen('login');
      return;
    }
    setClientPage(page);
  };

  if (!user && authScreen === 'login') {
    return (
      <Login
        onLoginSuccess={handleAuthSuccess}
        onGoToRegister={() => setAuthScreen('register')}
        onCancel={() => setAuthScreen('none')}
      />
    );
  }

  if (!user && authScreen === 'register') {
    return (
      <Register
        onRegisterSuccess={handleAuthSuccess}
        onGoToLogin={() => setAuthScreen('login')}
        onCancel={() => setAuthScreen('none')}
      />
    );
  }

  const isClientOrVisitor = !user || user.role === 'CLIENT';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div
          style={{ cursor: isClientOrVisitor ? 'pointer' : 'default' }}
          onClick={() => isClientOrVisitor && setClientPage('home')}
        >
          <strong>BusSaaS</strong>
          <span className="badge">{user ? user.role : 'VISITANTE'}</span>
        </div>

        <div className="topbar-right">
          {user ? (
            <>
              <span>{user.name}</span>
              <button className="btn-outline" onClick={handleLogout}>
                Sair
              </button>
            </>
          ) : (
            <button className="btn-outline" onClick={() => setAuthScreen('login')}>
              Entrar / Cadastrar
            </button>
          )}

          {/* Botão de configurações (3 traços) visível na área do Cliente / Visitante */}
          {isClientOrVisitor && (
            <ClientMenu
              currentPage={clientPage}
              onSelectPage={handleSelectClientPage}
            />
          )}
        </div>
      </header>

      <main className="content">
        {/* ==================== TELAS DO CLIENTE / VISITANTE ==================== */}
        {isClientOrVisitor && (
          <>
            {clientPage === 'home' && (
              <ClientView
                token={token}
                onRequireAuth={() => setAuthScreen('login')}
                onOpenMyTrips={() => setClientPage('my-trips')}
                onSessionExpired={handleLogout}
              />
            )}

            {clientPage === 'profile' && token && (
              <ClientProfile
                token={token}
                onBack={() => setClientPage('home')}
                onProfileUpdated={handleProfileUpdated}
                onSessionExpired={handleLogout}
              />
            )}

            {clientPage === 'my-trips' && token && (
              <MyTrips
                token={token}
                onBack={() => setClientPage('home')}
                onSessionExpired={handleLogout}
              />
            )}

            {clientPage === 'privacy' && (
              <PrivacyPolicy onBack={() => setClientPage('home')} />
            )}

            {clientPage === 'help' && (
              <Help onBack={() => setClientPage('home')} />
            )}

            {clientPage === 'terms' && (
              <TermsOfUse onBack={() => setClientPage('home')} />
            )}
          </>
        )}

        {/* ==================== TELAS GERENCIAIS ==================== */}
        {user?.role === 'COMPANY_OWNER' && token && (
          <CompanyView
            user={user}
            token={token}
            onSessionExpired={handleLogout}
          />
        )}
        {user?.role === 'CHECKIN_AGENT' && token && (
          <CheckInView
            user={user}
            token={token}
            onSessionExpired={handleLogout}
          />
        )}
        {user?.role === 'MASTER' && token && (
          <MasterView token={token} />
        )}
      </main>
    </div>
  );
}