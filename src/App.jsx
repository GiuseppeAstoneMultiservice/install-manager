
import React, { useEffect, useState } from 'react';
import {
  ClipboardList, Users, Building2, Wallet,
  BarChart3, Settings, Plus, Search,
  ArrowLeft, MapPin, LogOut, LoaderCircle,
  FileText, CalendarClock, X, ChevronDown,
  ChevronRight, Pencil, Trash2
} from 'lucide-react';
import { supabase } from './supabase';

function formatMoney(value) {
  return Number(value || 0).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR'
  });
}

function getCreationYearMonth(date) {
  if (!date) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(new Date(date));

  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;

  return `${year}-${month}`;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [page, setPage] = useState('home');

  const [installations, setInstallations] = useState([]);
  const [clients, setClients] = useState([]);
  const [providers, setProviders] = useState([]);
  const [contracts, setContracts] = useState([]);

  const [contractTariffs, setContractTariffs] = useState([]);
  const [contractCompensations, setContractCompensations] = useState([]);
  const [contractOfferTariffId, setContractOfferTariffId] = useState('');

  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Modulo contratti
  const [showContractForm, setShowContractForm] = useState(false);
  const [editingContractId, setEditingContractId] = useState(null);
  const [contractFirstName, setContractFirstName] = useState('');
  const [contractLastName, setContractLastName] = useState('');
  const [contractProvider, setContractProvider] = useState('');
  const [contractType, setContractType] = useState('');
  const [contractStartDate, setContractStartDate] = useState('');
  const [contractDuration, setContractDuration] = useState('');
  const [openProvider, setOpenProvider] = useState(null);
  const [openFinanceProvider, setOpenFinanceProvider] = useState(null);

  // Filtri della schermata Incassi
  const [financeYear, setFinanceYear] = useState(() => {
    return Number(
      new Intl.DateTimeFormat('en', {
        timeZone: 'Europe/Rome',
        year: 'numeric'
      }).format(new Date())
    );
  });

  const [selectedFinanceMonth, setSelectedFinanceMonth] = useState(() => {
    return Number(
      new Intl.DateTimeFormat('en', {
        timeZone: 'Europe/Rome',
        month: 'numeric'
      }).format(new Date())
    );
  });

  const isAdmin = profile?.role === 'admin';
  const isEditing = editingContractId !== null;

  const selectedContractProvider = providers.find(
    p => p.id === contractProvider
  );

  const selectedProviderName = (
    selectedContractProvider?.name || ''
  ).trim().toUpperCase();

  const requiresOfferChoice = ['SKY', 'EOLO'].includes(
    selectedProviderName
  );

  const selectedProviderContractTariffs = contractTariffs.filter(
    t => t.provider_id === contractProvider
  );

  const automaticContractTariff = requiresOfferChoice
    ? null
    : selectedProviderContractTariffs[0] || null;

  const selectedOfferTariff = contractTariffs.find(
    t => t.id === contractOfferTariffId &&
      t.provider_id === contractProvider
  );

  const chosenContractTariff = requiresOfferChoice
    ? selectedOfferTariff
    : automaticContractTariff;

  const menu = [
    { id: 'installations', title: 'Installazioni', icon: ClipboardList, color: '#2563eb' },
    { id: 'clients', title: 'Clienti', icon: Users, color: '#0891b2' },
    { id: 'providers', title: 'Provider', icon: Building2, color: '#7c3aed' },
    { id: 'contracts', title: 'Contratti', icon: FileText, color: '#0d9488' },
    ...(isAdmin ? [
      { id: 'finances', title: 'Incassi', icon: Wallet, color: '#059669' },
      { id: 'statistics', title: 'Statistiche', icon: BarChart3, color: '#d97706' }
    ] : []),
    { id: 'settings', title: 'Impostazioni', icon: Settings, color: '#64748b' }
  ];

  const current = menu.find(item => item.id === page);

  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) setLoginError(error.message);

      setUser(data.session?.user ?? null);
      setLoading(false);
    }

    checkSession();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) {
          setUser(session?.user ?? null);
          setProfile(null);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setInstallations([]);
      setClients([]);
      setProviders([]);
      setContracts([]);
      setContractTariffs([]);
      setContractCompensations([]);
      return;
    }

    loadData();
  }, [user]);

  async function loadData() {
    setError('');

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', user.id)
      .single();

    if (profileError) {
      setError('Impossibile leggere il profilo: ' + profileError.message);
      return;
    }

    setProfile(profileData);

    const [installationResult, clientResult, providerResult] =
      await Promise.all([
        supabase
          .from('installations')
          .select('id, installation_date, address, status, notes, clients(name), providers(name)')
          .order('created_at', { ascending: false }),
        supabase.from('clients').select('id, name').order('name'),
        supabase.from('providers').select('id, name').eq('active', true).order('name')
      ]);

    if (installationResult.error) {
      setError('Errore installazioni: ' + installationResult.error.message);
      return;
    }

    if (clientResult.error) {
      setError('Errore clienti: ' + clientResult.error.message);
      return;
    }

    if (providerResult.error) {
      setError('Errore provider: ' + providerResult.error.message);
      return;
    }

    setInstallations(installationResult.data || []);
    setClients(clientResult.data || []);
    setProviders(providerResult.data || []);

    const contractResult = profileData.role === 'admin'
      ? await supabase
          .from('contracts')
          .select('id, provider_id, first_name, last_name, contract_type, start_date, duration_months, expiration_date, created_at')
          .order('created_at', { ascending: false })
      : await supabase
          .from('contracts_public')
          .select('id, provider_id, first_name, last_name, contract_type, start_date, duration_months, expiration_date, created_at')
          .order('created_at', { ascending: false });

    if (contractResult.error) {
      setError('Errore contratti: ' + contractResult.error.message);
      return;
    }

    setContracts(contractResult.data || []);

    if (profileData.role === 'admin') {
      const [tariffResult, compensationResult] = await Promise.all([
        supabase
          .from('provider_tariffs')
          .select('id, provider_id, category, name, amount, active')
          .eq('category', 'contract')
          .eq('active', true),
        supabase
          .from('contract_compensations')
          .select('id, contract_id, amount, tariff_id, created_at')
      ]);

      if (tariffResult.error) {
        setError('Errore tariffe contratti: ' + tariffResult.error.message);
        return;
      }

      if (compensationResult.error) {
        setError('Errore compensi contratti: ' + compensationResult.error.message);
        return;
      }

      setContractTariffs(tariffResult.data || []);
      setContractCompensations(compensationResult.data || []);
    } else {
      setContractTariffs([]);
      setContractCompensations([]);
    }
  }

  async function login(e) {
    e.preventDefault();
    setLoginError('');
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    if (error) setLoginError(error.message);

    setLoading(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setPage('home');
  }

  async function addClient() {
    const name = prompt('Nome del cliente:');
    if (!name?.trim()) return;

    const { error } = await supabase
      .from('clients')
      .insert({ name: name.trim() });

    if (error) {
      alert('Errore: ' + error.message);
      return;
    }

    await loadData();
    alert('Cliente inserito!');
  }

  async function addProvider() {
    const name = prompt('Nome del provider:');
    if (!name?.trim()) return;

    const { error } = await supabase
      .from('providers')
      .insert({ name: name.trim() });

    if (error) {
      alert('Errore: ' + error.message);
      return;
    }

    await loadData();
    alert('Provider inserito!');
  }

  async function addInstallation() {
    if (clients.length === 0) {
      alert('Prima inserisci almeno un cliente nella sezione Clienti.');
      return;
    }

    if (providers.length === 0) {
      alert('Prima inserisci almeno un provider nella sezione Provider.');
      return;
    }

    const clientName = prompt(
      'Nome cliente:\n' + clients.map(c => c.name).join('\n')
    );
    if (!clientName) return;

    const client = clients.find(
      c => c.name.toLowerCase() === clientName.trim().toLowerCase()
    );

    if (!client) {
      alert('Cliente non trovato. Inseriscilo prima nella sezione Clienti.');
      return;
    }

    const providerName = prompt(
      'Nome provider:\n' + providers.map(p => p.name).join('\n')
    );
    if (!providerName) return;

    const provider = providers.find(
      p => p.name.toLowerCase() === providerName.trim().toLowerCase()
    );

    if (!provider) {
      alert('Provider non trovato.');
      return;
    }

    const address = prompt('Indirizzo installazione:') || '';
    const date = prompt('Data installazione (AAAA-MM-GG), lascia vuoto se da programmare:') || '';
    const notes = prompt('Note (facoltative):') || '';

    setSaving(true);

    const { error } = await supabase
      .from('installations')
      .insert({
        client_id: client.id,
        provider_id: provider.id,
        address,
        installation_date: date || null,
        status: date ? 'scheduled' : 'pending',
        notes,
        created_by: user.id
      });

    setSaving(false);

    if (error) {
      alert('Errore nel salvataggio: ' + error.message);
      return;
    }

    await loadData();
    alert('Installazione salvata correttamente!');
  }

  function resetContractForm() {
    setContractFirstName('');
    setContractLastName('');
    setContractProvider('');
    setContractType('');
    setContractStartDate('');
    setContractDuration('');
    setContractOfferTariffId('');
    setEditingContractId(null);
    setShowContractForm(false);
  }

  function addMonthsToDate(dateString, months) {
    if (!dateString || months === null) return null;

    const [year, month, day] = dateString.split('-').map(Number);
    const targetMonthIndex = month - 1 + months;
    const targetYear = year + Math.floor(targetMonthIndex / 12);
    const targetMonth = targetMonthIndex % 12;

    const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
    const targetDay = Math.min(day, lastDay);

    return [
      targetYear,
      String(targetMonth + 1).padStart(2, '0'),
      String(targetDay).padStart(2, '0')
    ].join('-');
  }

  const calculatedExpiration = contractStartDate && contractDuration &&
    contractDuration !== 'none'
      ? addMonthsToDate(contractStartDate, Number(contractDuration))
      : null;

  function startEditContract(contract) {
    if (!isAdmin) return;

    setEditingContractId(contract.id);
    setContractFirstName(contract.first_name || '');
    setContractLastName(contract.last_name || '');
    setContractProvider(contract.provider_id || '');
    setContractType(contract.contract_type || '');
    setContractStartDate(contract.start_date || '');
    setContractDuration(
      contract.duration_months === null
        ? 'none'
        : String(contract.duration_months ?? '')
    );
    setContractOfferTariffId('');
    setShowContractForm(true);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function addContract(e) {
    e.preventDefault();

    if (!isAdmin) return;

    if (
      !contractFirstName.trim() ||
      !contractLastName.trim() ||
      !contractProvider ||
      !contractType ||
      !contractStartDate ||
      contractDuration === ''
    ) {
      alert('Compila tutti i campi obbligatori.');
      return;
    }

    if (!isEditing && requiresOfferChoice && !selectedOfferTariff) {
      alert('Seleziona l’offerta commerciale per questo provider.');
      return;
    }

    const duration = contractDuration === 'none'
      ? null
      : Number(contractDuration);

    const expirationDate = duration === null
      ? null
      : addMonthsToDate(contractStartDate, duration);

    setSaving(true);

    let result;

    if (isEditing) {
      result = await supabase
        .from('contracts')
        .update({
          first_name: contractFirstName.trim(),
          last_name: contractLastName.trim(),
          contract_type: contractType,
          start_date: contractStartDate,
          duration_months: duration,
          expiration_date: expirationDate
        })
        .eq('id', editingContractId);
    } else {
      result = await supabase
        .from('contracts')
        .insert({
          provider_id: contractProvider,
          first_name: contractFirstName.trim(),
          last_name: contractLastName.trim(),
          contract_type: contractType,
          start_date: contractStartDate,
          duration_months: duration,
          expiration_date: expirationDate,
          contract_tariff_id: chosenContractTariff?.id || null
        });
    }

    setSaving(false);

    if (result.error) {
      alert('Errore nel salvataggio: ' + result.error.message);
      return;
    }

    resetContractForm();
    await loadData();

    alert(
      isEditing
        ? 'Contratto modificato correttamente!'
        : 'Contratto inserito correttamente!'
    );
  }

  async function deleteContract(contract) {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      `Vuoi davvero eliminare il contratto di ${contract.first_name} ${contract.last_name}?\n\nL'operazione eliminerà anche il compenso associato e non potrà essere annullata.`
    );

    if (!confirmed) return;

    setSaving(true);

    const { error } = await supabase
      .from('contracts')
      .delete()
      .eq('id', contract.id);

    setSaving(false);

    if (error) {
      alert('Errore durante l’eliminazione: ' + error.message);
      return;
    }

    if (editingContractId === contract.id) {
      resetContractForm();
    }

    await loadData();
    alert('Contratto eliminato correttamente.');
  }

  function getContractStatus(date) {
    if (!date) {
      return { label: 'Attivo · Senza scadenza', color: '#059669' };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiration = new Date(date + 'T00:00:00');
    const days = Math.ceil(
      (expiration.getTime() - today.getTime()) / 86400000
    );

    if (days < 0) {
      return { label: 'Scaduto', color: '#dc2626' };
    }

    if (days <= 30) {
      return {
        label: days === 0 ? 'Scade oggi' : `In scadenza · ${days} giorni`,
        color: '#d97706'
      };
    }

    return { label: 'Attivo', color: '#059669' };
  }

  function formatDate(date) {
    if (!date) return 'Senza scadenza';
    return new Date(date + 'T00:00:00').toLocaleDateString('it-IT');
  }

  function renderContractCard(contract) {
    const status = getContractStatus(contract.expiration_date);

    const compensation = isAdmin
      ? contractCompensations.find(
          item => item.contract_id === contract.id
        )
      : null;

    return (
      <div className="installation-card" key={contract.id}>
        <strong>
          {contract.first_name} {contract.last_name}
        </strong>

        <p><FileText size={16} /> Tipo: {contract.contract_type}</p>
        <p><CalendarClock size={16} /> Decorrenza: {formatDate(contract.start_date)}</p>
        <p><CalendarClock size={16} /> Scadenza: {formatDate(contract.expiration_date)}</p>

        {isAdmin && (
          <p>
            <Wallet size={16} /> Compenso:{' '}
            {compensation
              ? formatMoney(compensation.amount)
              : 'Non configurato'}
          </p>
        )}

        <span style={{
          display: 'inline-block',
          marginTop: 8,
          padding: '6px 10px',
          borderRadius: 20,
          background: `${status.color}18`,
          color: status.color,
          fontWeight: 700,
          fontSize: 13
        }}>
          {status.label}
        </span>

        {isAdmin && (
          <div style={{
            display: 'flex',
            gap: 10,
            marginTop: 16,
            flexWrap: 'wrap'
          }}>
            <button
              type="button"
              onClick={() => startEditContract(contract)}
              style={actionButtonStyle}
            >
              <Pencil size={16} /> Modifica
            </button>

            <button
              type="button"
              onClick={() => deleteContract(contract)}
              disabled={saving}
              style={{
                ...actionButtonStyle,
                color: '#dc2626',
                borderColor: '#fecaca'
              }}
            >
              <Trash2 size={16} /> Elimina
            </button>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div style={centerStyle}>
        <LoaderCircle size={35} />
        <p>Caricamento Install Manager...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={loginStyle}>
        <form onSubmit={login} style={loginCardStyle}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🔧</div>
          <h1 style={{ margin: 0 }}>INSTALL MANAGER</h1>
          <p style={{ color: '#64748b' }}>Giuseppe Astone Multiservice</p>

          <label style={labelStyle}>Email</label>
          <input
            style={inputStyle}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="La tua email"
            required
          />

          <label style={labelStyle}>Password</label>
          <input
            style={inputStyle}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="La tua password"
            required
          />

          {loginError && <p style={{ color: '#dc2626' }}>{loginError}</p>}

          <button type="submit" style={primaryButtonStyle}>
            Accedi
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="brand">INSTALL MANAGER</div>
          <div className="subtitle">Giuseppe Astone Multiservice</div>
        </div>
        <button onClick={logout} title="Esci" style={logoutStyle}>
          <LogOut size={20} />
        </button>
      </header>

      <main className="main">
        {page === 'home' ? (
          <>
            <section className="welcome">
              <div className="eyebrow">GESTIONALE AZIENDALE</div>
              <h1>Ciao {profile?.full_name || 'Benvenuto'}!</h1>
              <p>Benvenuto in Install Manager.</p>
            </section>

            <div className="section-title">Menu principale</div>
            <div className="menu-grid">
              {menu.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    className="menu-card"
                    key={item.id}
                    onClick={() => setPage(item.id)}
                  >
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

            {error && (
              <div style={{ color: '#b91c1c', marginBottom: 16 }}>
                {error}
              </div>
            )}

            {page === 'installations' && (
              <>
                <div className="toolbar">
                  <div className="search-box">
                    <Search size={18} />
                    <input
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Cerca installazione..."
                    />
                  </div>
                  <button className="add-button" onClick={addInstallation} disabled={saving}>
                    <Plus size={19} /> {saving ? 'Salvataggio...' : 'Nuova'}
                  </button>
                </div>

                {installations.filter(x =>
                  `${x.clients?.name || ''} ${x.address || ''} ${x.providers?.name || ''}`
                    .toLowerCase().includes(search.toLowerCase())
                ).length === 0 ? (
                  <div className="empty">
                    <ClipboardList size={42} />
                    <h3>Nessuna installazione</h3>
                    <p>Premi “Nuova” per inserire la prima installazione.</p>
                  </div>
                ) : (
                  installations.filter(x =>
                    `${x.clients?.name || ''} ${x.address || ''} ${x.providers?.name || ''}`
                      .toLowerCase().includes(search.toLowerCase())
                  ).map(x => (
                    <div className="installation-card" key={x.id}>
                      <strong>{x.clients?.name || 'Cliente'}</strong>
                      <p><MapPin size={15} /> {x.address || 'Indirizzo non inserito'}</p>
                      <p><Building2 size={15} /> {x.providers?.name || 'Provider non inserito'}</p>
                      <span className="status">
                        {({
                          pending: 'Da programmare',
                          scheduled: 'Programmato',
                          completed: 'Completato',
                          cancelled: 'Annullato'
                        })[x.status] || x.status}
                      </span>
                    </div>
                  ))
                )}
              </>
            )}

            {page === 'clients' && (
              <>
                <button className="add-button" onClick={addClient}>
                  <Plus size={19} /> Nuovo cliente
                </button>
                {clients.map(c => (
                  <div className="installation-card" key={c.id}>
                    <strong>{c.name}</strong>
                  </div>
                ))}
                {clients.length === 0 && <p>Nessun cliente inserito.</p>}
              </>
            )}

            {page === 'providers' && (
              <>
                <button className="add-button" onClick={addProvider}>
                  <Plus size={19} /> Nuovo provider
                </button>
                {providers.map(p => (
                  <div className="installation-card" key={p.id}>
                    <strong>{p.name}</strong>
                  </div>
                ))}
                {providers.length === 0 && <p>Nessun provider inserito.</p>}
              </>
            )}

            {page === 'contracts' && (
              <>
                {isAdmin && !showContractForm && (
                  <button
                    className="add-button"
                    onClick={() => setShowContractForm(true)}
                  >
                    <Plus size={19} /> Nuovo contratto
                  </button>
                )}

                {isAdmin && showContractForm && (
                  <form onSubmit={addContract} className="installation-card" style={{ marginTop: 16 }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 16
                    }}>
                      <h3 style={{ margin: 0 }}>
                        {isEditing ? 'Modifica contratto' : 'Nuovo contratto'}
                      </h3>
                      <button type="button" onClick={resetContractForm} style={closeButtonStyle}>
                        <X size={21} />
                      </button>
                    </div>

                    {isEditing ? (
                      <div style={{
                        padding: 14,
                        borderRadius: 10,
                        background: '#f1f5f9',
                        marginBottom: 14
                      }}>
                        <strong>Provider:</strong> {selectedContractProvider?.name || 'Non assegnato'}
                        <p style={{ marginBottom: 0, fontSize: 13, color: '#64748b' }}>
                          Il provider e il compenso storico non possono essere modificati.
                        </p>
                      </div>
                    ) : (
                      <>
                        <label style={labelStyle}>Provider *</label>
                        <select
                          style={inputStyle}
                          value={contractProvider}
                          onChange={e => {
                            setContractProvider(e.target.value);
                            setContractOfferTariffId('');
                          }}
                          required
                        >
                          <option value="">Seleziona il provider</option>
                          {providers.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>

                        {contractProvider && requiresOfferChoice && (
                          <>
                            <label style={labelStyle}>Offerta commerciale *</label>
                            <select
                              style={inputStyle}
                              value={contractOfferTariffId}
                              onChange={e => setContractOfferTariffId(e.target.value)}
                              required
                            >
                              <option value="">Seleziona l'offerta</option>
                              {selectedProviderContractTariffs.map(t => (
                                <option key={t.id} value={t.id}>
                                  {t.name} — {formatMoney(t.amount)}
                                </option>
                              ))}
                            </select>

                            {selectedProviderContractTariffs.length === 0 && (
                              <p style={{ color: '#b91c1c' }}>
                                Non risultano offerte configurate per questo provider.
                              </p>
                            )}
                          </>
                        )}

                        {contractProvider && (
                          <div style={{
                            marginTop: 14,
                            padding: 14,
                            borderRadius: 10,
                            background: '#f1f5f9',
                            color: '#1e293b'
                          }}>
                            <strong>Compenso previsto:</strong>{' '}
                            {requiresOfferChoice
                              ? selectedOfferTariff
                                ? formatMoney(selectedOfferTariff.amount)
                                : 'Seleziona l’offerta commerciale'
                              : chosenContractTariff
                                ? formatMoney(chosenContractTariff.amount)
                                : 'Non configurato per questo provider'}
                          </div>
                        )}
                      </>
                    )}

                    <label style={labelStyle}>Nome *</label>
                    <input
                      style={inputStyle}
                      type="text"
                      value={contractFirstName}
                      onChange={e => setContractFirstName(e.target.value)}
                      placeholder="Nome intestatario"
                      required
                    />

                    <label style={labelStyle}>Cognome *</label>
                    <input
                      style={inputStyle}
                      type="text"
                      value={contractLastName}
                      onChange={e => setContractLastName(e.target.value)}
                      placeholder="Cognome intestatario"
                      required
                    />

                    <label style={labelStyle}>Tipo di contratto *</label>
                    <select
                      style={inputStyle}
                      value={contractType}
                      onChange={e => setContractType(e.target.value)}
                      required
                    >
                      <option value="">Seleziona il tipo</option>
                      <option value="FTTC">FTTC</option>
                      <option value="FTTH">FTTH</option>
                      <option value="FWA">FWA</option>
                    </select>

                    <label style={labelStyle}>Data di decorrenza *</label>
                    <input
                      style={inputStyle}
                      type="date"
                      value={contractStartDate}
                      onChange={e => setContractStartDate(e.target.value)}
                      required
                    />

                    <label style={labelStyle}>Durata contrattuale *</label>
                    <select
                      style={inputStyle}
                      value={contractDuration}
                      onChange={e => setContractDuration(e.target.value)}
                      required
                    >
                      <option value="">Seleziona la durata</option>
                      <option value="12">12 mesi</option>
                      <option value="24">24 mesi</option>
                      <option value="36">36 mesi</option>
                      <option value="48">48 mesi</option>
                      <option value="60">60 mesi</option>
                      <option value="none">Senza scadenza</option>
                    </select>

                    <label style={labelStyle}>Data di scadenza</label>
                    <div style={{
                      ...inputStyle,
                      background: '#f1f5f9',
                      color: '#334155',
                      minHeight: 46,
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {contractDuration === 'none'
                        ? 'Senza scadenza'
                        : calculatedExpiration
                          ? formatDate(calculatedExpiration)
                          : 'Seleziona decorrenza e durata'}
                    </div>

                    <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                      <button
                        type="button"
                        className="back-button"
                        onClick={resetContractForm}
                        style={{ flex: 1, justifyContent: 'center' }}
                      >
                        Annulla
                      </button>
                      <button
                        type="submit"
                        className="add-button"
                        disabled={saving || (!isEditing && requiresOfferChoice && !selectedOfferTariff)}
                        style={{ flex: 1, justifyContent: 'center' }}
                      >
                        {saving
                          ? 'Salvataggio...'
                          : isEditing
                            ? 'Salva modifiche'
                            : 'Salva contratto'}
                      </button>
                    </div>
                  </form>
                )}

                {contracts.length === 0 ? (
                  <div className="empty">
                    <FileText size={42} />
                    <h3>Nessun contratto inserito</h3>
                    {isAdmin
                      ? <p>Premi “Nuovo contratto” per iniziare.</p>
                      : <p>Non ci sono contratti da visualizzare.</p>
                    }
                  </div>
                ) : (
                  <div style={{ marginTop: 16 }}>
                    {[
                      ...providers.map(provider => ({
                        id: provider.id,
                        name: provider.name,
                        items: contracts.filter(c => c.provider_id === provider.id)
                      })),
                      {
                        id: 'unassigned',
                        name: 'Provider non assegnato',
                        items: contracts.filter(c => !c.provider_id)
                      }
                    ].filter(group => group.items.length > 0).map(group => {
                      const isOpen = openProvider === group.id;

                      return (
                        <section key={group.id} style={{ marginBottom: 14 }}>
                          <button
                            type="button"
                            onClick={() => setOpenProvider(isOpen ? null : group.id)}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: 16,
                              border: '1px solid #cbd5e1',
                              borderRadius: 12,
                              background: isOpen ? '#e0f2fe' : 'white',
                              cursor: 'pointer',
                              textAlign: 'left',
                              fontSize: 16,
                              fontWeight: 700,
                              color: '#1e293b'
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <Building2 size={21} />
                              {group.name}
                              <span style={{
                                background: '#e2e8f0',
                                borderRadius: 20,
                                padding: '3px 9px',
                                fontSize: 12
                              }}>
                                {group.items.length}
                              </span>
                            </span>
                            {isOpen ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                          </button>

                          {isOpen && (
                            <div style={{ paddingTop: 8 }}>
                              {group.items.map(renderContractCard)}
                            </div>
                          )}
                        </section>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {page === 'finances' && isAdmin && (() => {
              const months = [
                'Gennaio', 'Febbraio', 'Marzo', 'Aprile',
                'Maggio', 'Giugno', 'Luglio', 'Agosto',
                'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
              ];

              const monthlyData = months.map((month, index) => {
                const monthNumber = index + 1;
                const monthKey = `${financeYear}-${String(monthNumber).padStart(2, '0')}`;

                const monthContracts = contracts.filter(contract =>
                  getCreationYearMonth(contract.created_at) === monthKey
                );

                const monthCompensations = contractCompensations.filter(item =>
                  monthContracts.some(contract => contract.id === item.contract_id)
                );

                const total = monthCompensations.reduce(
                  (sum, item) => sum + Number(item.amount || 0),
                  0
                );

                return {
                  month,
                  monthNumber,
                  monthKey,
                  contracts: monthContracts,
                  compensations: monthCompensations,
                  total,
                  count: monthContracts.length
                };
              });

              const selectedMonthData = monthlyData.find(
                item => item.monthNumber === selectedFinanceMonth
              );

              const selectedContracts = selectedMonthData?.contracts || [];

              const providerGroups = [
                ...providers.map(provider => ({
                  id: provider.id,
                  name: provider.name,
                  items: selectedContracts.filter(
                    contract => contract.provider_id === provider.id
                  )
                })),
                {
                  id: 'unassigned',
                  name: 'Provider non assegnato',
                  items: selectedContracts.filter(contract => !contract.provider_id)
                }
              ].filter(group => group.items.length > 0);

              const selectedMonthCompensations =
                selectedMonthData?.compensations || [];

              const selectedMonthTotal = selectedMonthData?.total || 0;

              const selectedMonthCompensated = selectedContracts.filter(contract =>
                selectedMonthCompensations.some(
                  item => item.contract_id === contract.id
                )
              ).length;

              return (
                <div>
                  {/* Selettore anno */}
                  <section style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 18,
                    padding: 15,
                    border: '1px solid #cbd5e1',
                    borderRadius: 12,
                    background: 'white'
                  }}>
                    <button
                      type="button"
                      onClick={() => {
                        setFinanceYear(year => year - 1);
                        setOpenFinanceProvider(null);
                      }}
                      style={yearButtonStyle}
                    >
                      <ArrowLeft size={18} />
                    </button>

                    <div style={{ textAlign: 'center' }}>
                      <div style={{
                        fontSize: 12,
                        color: '#64748b',
                        fontWeight: 700
                      }}>
                        RIEPILOGO INCASSI
                      </div>
                      <strong style={{
                        display: 'block',
                        fontSize: 25,
                        color: '#0f172a',
                        marginTop: 3
                      }}>
                        {financeYear}
                      </strong>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFinanceYear(year => year + 1);
                        setOpenFinanceProvider(null);
                      }}
                      style={yearButtonStyle}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </section>

                  {/* Riepilogo dei 12 mesi */}
                  <h3 style={{ marginBottom: 12 }}>
                    Riepilogo mensile
                  </h3>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                    gap: 10,
                    marginBottom: 22
                  }}>
                    {monthlyData.map(item => {
                      const isSelected =
                        selectedFinanceMonth === item.monthNumber;

                      return (
                        <button
                          type="button"
                          key={item.monthNumber}
                          onClick={() => {
                            setSelectedFinanceMonth(item.monthNumber);
                            setOpenFinanceProvider(null);
                          }}
                          style={{
                            textAlign: 'left',
                            padding: 14,
                            borderRadius: 12,
                            border: isSelected
                              ? '2px solid #059669'
                              : '1px solid #cbd5e1',
                            background: isSelected ? '#ecfdf5' : 'white',
                            cursor: 'pointer',
                            color: '#1e293b'
                          }}
                        >
                          <strong style={{
                            display: 'block',
                            fontSize: 14,
                            marginBottom: 9
                          }}>
                            {item.month}
                          </strong>

                          <strong style={{
                            display: 'block',
                            fontSize: 17,
                            color: '#059669'
                          }}>
                            {formatMoney(item.total)}
                          </strong>

                          <span style={{
                            display: 'block',
                            marginTop: 6,
                            fontSize: 12,
                            color: '#64748b'
                          }}>
                            {item.count} {item.count === 1 ? 'contratto' : 'contratti'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Dettaglio mese selezionato */}
                  <section style={{
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    borderRadius: 14,
                    padding: 20,
                    marginBottom: 20
                  }}>
                    <div style={{
                      color: '#047857',
                      fontWeight: 700,
                      fontSize: 13
                    }}>
                      INCASSI DI {selectedMonthData?.month.toUpperCase()} {financeYear}
                    </div>

                    <div style={{
                      fontSize: 30,
                      fontWeight: 800,
                      color: '#065f46',
                      marginTop: 8
                    }}>
                      {formatMoney(selectedMonthTotal)}
                    </div>

                    <div style={{
                      display: 'flex',
                      gap: 20,
                      flexWrap: 'wrap',
                      marginTop: 14,
                      color: '#334155',
                      fontSize: 14
                    }}>
                      <span>
                        <strong>{selectedContracts.length}</strong> contratti inseriti
                      </span>
                      <span>
                        <strong>{selectedMonthCompensated}</strong> con compenso
                      </span>
                    </div>
                  </section>

                  <h3 style={{ marginBottom: 14 }}>
                    Dettaglio per provider
                  </h3>

                  {selectedContracts.length === 0 ? (
                    <div className="empty">
                      <Wallet size={42} />
                      <h3>Nessun contratto in questo mese</h3>
                      <p>
                        Non risultano contratti inseriti a {selectedMonthData?.month}
                        {' '}{financeYear}.
                      </p>
                    </div>
                  ) : providerGroups.map(group => {
                    const groupTotal = group.items.reduce((total, contract) => {
                      const compensation = selectedMonthCompensations.find(
                        item => item.contract_id === contract.id
                      );

                      return total + Number(compensation?.amount || 0);
                    }, 0);

                    const groupCompensated = group.items.filter(contract =>
                      selectedMonthCompensations.some(
                        item => item.contract_id === contract.id
                      )
                    ).length;

                    const isOpen = openFinanceProvider === group.id;

                    return (
                      <section key={group.id} style={{ marginBottom: 14 }}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFinanceProvider(isOpen ? null : group.id)
                          }
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 16,
                            border: '1px solid #cbd5e1',
                            borderRadius: 12,
                            background: isOpen ? '#ecfdf5' : 'white',
                            cursor: 'pointer',
                            textAlign: 'left',
                            color: '#1e293b'
                          }}
                        >
                          <span>
                            <strong style={{ fontSize: 16 }}>
                              {group.name}
                            </strong>
                            <span style={{
                              display: 'block',
                              fontSize: 12,
                              color: '#64748b',
                              marginTop: 5
                            }}>
                              {group.items.length} contratti · {groupCompensated} con compenso
                            </span>
                          </span>

                          <span style={{ textAlign: 'right' }}>
                            <strong style={{
                              display: 'block',
                              fontSize: 17,
                              color: '#059669'
                            }}>
                              {formatMoney(groupTotal)}
                            </strong>
                            {isOpen
                              ? <ChevronDown size={20} />
                              : <ChevronRight size={20} />
                            }
                          </span>
                        </button>

                        {isOpen && (
                          <div style={{ paddingTop: 8 }}>
                            {group.items.map(contract => {
                              const compensation = selectedMonthCompensations.find(
                                item => item.contract_id === contract.id
                              );

                              return (
                                <div
                                  key={contract.id}
                                  className="installation-card"
                                >
                                  <strong>
                                    {contract.first_name} {contract.last_name}
                                  </strong>
                                  <p>
                                    <FileText size={15} />
                                    Tipo: {contract.contract_type}
                                  </p>
                                  <p>
                                    <CalendarClock size={15} />
                                    Inserito il: {contract.created_at
                                      ? new Date(contract.created_at).toLocaleDateString('it-IT', {
                                          timeZone: 'Europe/Rome'
                                        })
                                      : 'Data non disponibile'}
                                  </p>
                                  <p>
                                    <CalendarClock size={15} />
                                    Decorrenza: {formatDate(contract.start_date)}
                                  </p>
                                  <p>
                                    <Wallet size={15} />
                                    Compenso:{' '}
                                    <strong style={{ color: '#059669' }}>
                                      {compensation
                                        ? formatMoney(compensation.amount)
                                        : 'Non configurato'}
                                    </strong>
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              );
            })()}

            {page === 'statistics' && isAdmin && (
              <div className="notice">
                <BarChart3 size={35} />
                <h3>Statistiche</h3>
                <p>Le statistiche verranno sviluppate nel prossimo passaggio.</p>
              </div>
            )}

            {page === 'settings' && (
              <div className="installation-card">
                <strong>Account</strong>
                <p>{profile?.email || user.email}</p>
                <p>Ruolo: {isAdmin ? 'Amministratore' : 'Dipendente'}</p>
                <button className="add-button" onClick={logout}>
                  <LogOut size={18} /> Esci
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <footer>INSTALL MANAGER · Versione 1.0</footer>
    </div>
  );
}

const centerStyle = {
  minHeight: '100vh',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  fontFamily: 'Arial, sans-serif'
};

const loginStyle = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#f1f5f9',
  padding: 20,
  fontFamily: 'Arial, sans-serif'
};

const loginCardStyle = {
  background: 'white',
  padding: 32,
  borderRadius: 18,
  width: '100%',
  maxWidth: 390,
  boxSizing: 'border-box',
  boxShadow: '0 10px 35px rgba(0,0,0,0.08)'
};

const labelStyle = {
  display: 'block',
  marginTop: 18,
  marginBottom: 7,
  fontWeight: 600
};

const inputStyle = {
  width: '100%',
  padding: 13,
  border: '1px solid #cbd5e1',
  borderRadius: 9,
  boxSizing: 'border-box',
  fontSize: 16,
  background: 'white'
};

const primaryButtonStyle = {
  width: '100%',
  padding: 14,
  marginTop: 22,
  border: 0,
  borderRadius: 9,
  background: '#2563eb',
  color: 'white',
  fontWeight: 700,
  fontSize: 16,
  cursor: 'pointer'
};

const logoutStyle = {
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  padding: 8
};

const closeButtonStyle = {
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  padding: 5
};

const actionButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 7,
  padding: '9px 13px',
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  background: 'white',
  color: '#334155',
  fontWeight: 600,
  cursor: 'pointer'
};

const yearButtonStyle = {
  width: 42,
  height: 42,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid #cbd5e1',
  borderRadius: 9,
  background: 'white',
  color: '#334155',
  cursor: 'pointer'
};
