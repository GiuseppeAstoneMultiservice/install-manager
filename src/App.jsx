import React, { useState } from 'react';
import {
  ClipboardList, Users, Building2, Wallet,
  BarChart3, Settings, Plus, Search, Menu,
  ArrowLeft, CalendarDays, MapPin, Phone
} from 'lucide-react';

export default function App() {
  const [page, setPage] = useState('home');
  const [installations, setInstallations] = useState([]);
  const [search, setSearch] = useState('');

  const menu = [
    { id: 'installations', title: 'Installazioni', icon: ClipboardList, color: '#2563eb' },
    { id: 'clients', title: 'Clienti', icon: Users, color: '#0891b2' },
    { id: 'providers', title: 'Provider', icon: Building2, color: '#7c3aed' },
    { id: 'finances', title: 'Incassi', icon: Wallet, color: '#059669' },
    { id: 'statistics', title: 'Statistiche', icon: BarChart3, color: '#d97706' },
    { id: 'settings', title: 'Impostazioni', icon: Settings, color: '#64748b' }
  ];

  const current = menu.find(item => item.id === page);

  function addInstallation() {
    const client = prompt('Nome cliente:');
    if (!client) return;
    const address = prompt('Indirizzo installazione:') || '';
    const provider = prompt('Provider:') || '';
    setInstallations(old => [
      ...old,
      { id: Date.now(), client, address, provider, status: 'Da programmare' }
    ]);
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="brand">INSTALL MANAGER</div>
          <div className="subtitle">Giuseppe Astone Multiservice</div>
        </div>
        <div className="avatar">GA</div>
      </header>

      <main className="main">
        {page === 'home' ? (
          <>
            <section className="welcome">
              <div className="eyebrow">GESTIONALE AZIENDALE</div>
              <h1>Ciao Giuseppe!</h1>
              <p>Benvenuto in Install Manager.</p>
            </section>

            <div className="section-title">Menu principale</div>
            <div className="menu-grid">
              {menu.map(item => {
                const Icon = item.icon;
                return (
                  <button className="menu-card" key={item.id}
                    onClick={() => setPage(item.id)}>
                    <span className="menu-icon" style={{ background: item.color }}>
                      <Icon size={27} color="white" />
                    </span>
                    <span className="menu-label">{item.title}</span>
                    <span className="menu-arrow">›</span>
                  </button>
                );
              })}
            </div>

            <section className="summary">
              <div className="summary-label">RIEPILOGO</div>
              <div className="summary-number">{installations.length}</div>
              <div className="summary-text">Installazioni inserite</div>
            </section>
          </>
        ) : (
          <>
            <button className="back-button" onClick={() => setPage('home')}>
              <ArrowLeft size={18} /> Torna al menu
            </button>
            <h1>{current?.title || page}</h1>

            {page === 'installations' ? (
              <>
                <div className="toolbar">
                  <div className="search-box">
                    <Search size={18} />
                    <input value={search} onChange={e => setSearch(e.target.value)}
                      placeholder="Cerca installazione..." />
                  </div>
                  <button className="add-button" onClick={addInstallation}>
                    <Plus size={19} /> Nuova
                  </button>
                </div>

                {installations.filter(x =>
                  `${x.client} ${x.address} ${x.provider}`.toLowerCase()
                    .includes(search.toLowerCase())
                ).length === 0 ? (
                  <div className="empty">
                    <ClipboardList size={42} />
                    <h3>Nessuna installazione</h3>
                    <p>Premi “Nuova” per inserire la prima installazione.</p>
                  </div>
                ) : installations.filter(x =>
                  `${x.client} ${x.address} ${x.provider}`.toLowerCase()
                    .includes(search.toLowerCase())
                ).map(x => (
                  <div className="installation-card" key={x.id}>
                    <strong>{x.client}</strong>
                    <p><MapPin size={15} /> {x.address || 'Indirizzo non inserito'}</p>
                    <p><Building2 size={15} /> {x.provider || 'Provider non inserito'}</p>
                    <span className="status">{x.status}</span>
                  </div>
                ))}
              </>
            ) : page === 'finances' || page === 'statistics' ? (
              <div className="notice">
                <Wallet size={35} />
                <h3>Area riservata</h3>
                <p>Questa sezione sarà collegata ai dati economici e sarà visibile solo all'amministratore.</p>
              </div>
            ) : (
              <div className="empty">
                <Settings size={40} />
                <h3>Sezione in preparazione</h3>
                <p>Qui inseriremo le funzioni dedicate a {current?.title.toLowerCase()}.</p>
              </div>
            )}
          </>
        )}
      </main>

      <footer>INSTALL MANAGER · Versione 1.0</footer>
    </div>
  );
}
