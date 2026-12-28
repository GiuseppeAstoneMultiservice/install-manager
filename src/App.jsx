
import React, { useEffect, useState } from 'react';
import {
 ClipboardList, Users, Building2, Wallet,
 BarChart3, Settings, Plus, Search,
 ArrowLeft, MapPin, LogOut, LoaderCircle,
 FileText, CalendarClock, X, ChevronDown,
 ChevronRight, Pencil, Trash2, UserPlus, KeyRound, RefreshCw
} from 'lucide-react';
import { supabase } from './supabase';

function formatMoney(value) {
 return Number(value || 0).toLocaleString('it-IT', {
   style: 'currency',
   currency: 'EUR'
 });
}

function getInstallationExtraTotal(installation) {
 const details = String(installation?.extra_details || '');
 const readAmount = (label) => {
   const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
   const match = details.match(new RegExp(`${escapedLabel}:\\s*€?\\s*([0-9]+(?:[.,][0-9]{1,2})?)`, 'i'));
   return match ? Number(match[1].replace(',', '.')) || 0 : 0;
 };
 return readAmount('Costi aggiuntivi') + readAmount('Preventivo variabile');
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
 const [refreshing, setRefreshing] = useState(false);
 const [email, setEmail] = useState('');
 const [password, setPassword] = useState('');
 const [loginError, setLoginError] = useState('');
 const [employees, setEmployees] = useState([]);
 const [employeeBusy, setEmployeeBusy] = useState(false);
 const [page, setPage] = useState('home');

 const [installations, setInstallations] = useState([]);
 const [installationTariffs, setInstallationTariffs] = useState([]);
 const [installationCompensations, setInstallationCompensations] = useState([]);
 const [showInstallationForm, setShowInstallationForm] = useState(false);
 const [editingInstallationId, setEditingInstallationId] = useState(null);
 const [installationCustomerName, setInstallationCustomerName] = useState('');
 const [installationOrderCode, setInstallationOrderCode] = useState('');
 const [installationProviderId, setInstallationProviderId] = useState('');
 const [installationTariffId, setInstallationTariffId] = useState('');
 const [installationDate, setInstallationDate] = useState('');
 const [installationStatus, setInstallationStatus] = useState('pending');
 const [installationPlacement, setInstallationPlacement] = useState('');
 const [installationExtraAmount, setInstallationExtraAmount] = useState('');
 const [installationVariableQuote, setInstallationVariableQuote] = useState('');
 const [installationNotes, setInstallationNotes] = useState('');
 const [clients, setClients] = useState([]);
 const [showClientForm, setShowClientForm] = useState(false);
 const [editingClientId, setEditingClientId] = useState(null);
 const [clientName, setClientName] = useState('');
 const [clientPhone, setClientPhone] = useState('');
 const [clientEmail, setClientEmail] = useState('');
 const [providers, setProviders] = useState([]);
 const [contracts, setContracts] = useState([]);

 const [trashContracts, setTrashContracts] = useState([]);
const [trashClients, setTrashClients] = useState([]);
const [trashInstallations, setTrashInstallations] = useState([]);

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

 const filteredInstallations = installations
   .filter(item =>
     `${item.customer_name || item.clients?.name || ''} ${item.order_code || ''} ${item.providers?.name || ''} ${item.installation_type || ''}`
       .toLowerCase().includes(search.toLowerCase().trim())
   )
   .sort((a, b) => {
     const dateA = new Date(a.created_at || a.installation_date || 0).getTime();
     const dateB = new Date(b.created_at || b.installation_date || 0).getTime();
     return dateB - dateA;
   });

 const installationMonthGroups = Object.values(filteredInstallations.reduce((acc, item) => {
   const dateValue = item.installation_date || item.created_at;
   const monthKey = dateValue ? getCreationYearMonth(dateValue) : 'no-date';
   if (!acc[monthKey]) {
     const monthDate = monthKey === 'no-date' ? null : new Date(`${monthKey}-15T12:00:00`);
     acc[monthKey] = {
       key: monthKey,
       label: monthDate
         ? new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }).format(monthDate)
         : 'Data non specificata',
       items: []
     };
   }
   acc[monthKey].items.push(item);
   return acc;
 }, {})).sort((a, b) => b.key.localeCompare(a.key));

 const totalInstallationCompensations = isAdmin
   ? filteredInstallations.reduce((sum, item) => {
       const compensation = installationCompensations.find(row => row.installation_id === item.id);
       return sum + Number(compensation?.amount || 0);
     }, 0)
   : 0;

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
{ id: 'installations', title: 'Interventi eseguiti', icon: ClipboardList, color: '#e10308' },
 { id: 'clients', title: 'Clienti', icon: Users, color: '#c90007' },
 { id: 'providers', title: 'Provider', icon: Building2, color: '#a80008' },
 { id: 'contracts', title: 'Contratti', icon: FileText, color: '#d11a20' },
 ...(isAdmin ? [
   { id: 'finances', title: 'Incassi', icon: Wallet, color: '#e10308' },
   { id: 'statistics', title: 'Statistiche', icon: BarChart3, color: '#b90006' },
   { id: 'trash', title: 'Cestino', icon: Trash2, color: '#777777' }
 ] : []),
 { id: 'settings', title: 'Impostazioni', icon: Settings, color: '#777777' }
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
     setInstallationCompensations([]);
     setClients([]);
     setProviders([]);
     setContracts([]);
     setContractTariffs([]);
     setContractCompensations([]);
     setEmployees([]);
     return;
   }

   loadData();
 }, [user]);

   async function loadData() {
     setError('');
 
     const { data: profileData, error: profileError } = await supabase
       .from('profiles')
       .select('id, email, full_name, role, username')
       .eq('id', user.id)
       .single();
 
     if (profileError) {
       setError('Impossibile leggere il profilo: ' + profileError.message);
       return;
     }
 
     setProfile(profileData);

     // L'elenco dipendenti viene caricato esclusivamente per l'amministratore.
     if (profileData.role === 'admin') {
       const { data: employeeData, error: employeeError } = await supabase
         .from('profiles')
         .select('id, username, full_name, role')
         .eq('role', 'employee')
         .order('full_name');

       if (employeeError) {
         setError('Errore caricamento dipendenti: ' + employeeError.message);
         return;
       }

       setEmployees(employeeData || []);
     } else {
       setEmployees([]);
     }
 
     const [installationResult, clientResult, providerResult] =
       await Promise.all([
         supabase
.from('installations')
.select('id, provider_id, order_code, customer_name, antenna_placement, extra_details, installation_type, installation_tariff_id, installation_date, created_at, address, status, notes, clients(name), providers(name)')
.is('deleted_at', null)
.order('created_at', { ascending: false }),
        supabase
 .from('clients')
 .select('id, name, phone, email')
 .is('deleted_at', null)
 .order('name'),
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

   if (profileData.role === 'admin') {
     const { data: installationCompensationData, error: installationCompensationError } = await supabase
       .from('installation_compensations')
       .select('id, installation_id, tariff_id, amount');

     if (installationCompensationError) {
       setError('Errore caricamento compensi interventi: ' + installationCompensationError.message);
       return;
     }

     setInstallationCompensations(installationCompensationData || []);
   } else {
     setInstallationCompensations([]);
   }

   const installationTariffQuery = profileData.role === 'admin'
     ? supabase
         .from('provider_tariffs')
         .select('id, provider_id, name, amount, active')
         .eq('category', 'installation')
         .eq('active', true)
         .order('name')
     : supabase
.from('installation_tariff_options')
.select('id, provider_id, name')
.order('name');

   let { data: installationTariffData, error: installationTariffError } =
     await installationTariffQuery;

   if (installationTariffError) {
     setError('Errore tariffe installazioni: ' + installationTariffError.message);
     return;
   }

   // Crea automaticamente le tre tipologie di guasto EOLO mancanti.
   // L'operazione è eseguita solo dall'amministratore e non modifica tariffe esistenti.
   if (profileData.role === 'admin') {
     const eoloProvider = (providerResult.data || []).find(
       provider => (provider.name || '').trim().toUpperCase() === 'EOLO'
     );

     if (eoloProvider) {
       const eoloFaultTariffs = [
         { name: 'Guasto KO', amount: 0 },
         { name: 'Guasto NBD KO', amount: 60 },
         { name: 'Guasto OK', amount: 60 },
         { name: 'RICONOSCIMENTO KO', amount: 35 }
       ];
       const existingEoloNames = new Set(
         (installationTariffData || [])
           .filter(tariff => tariff.provider_id === eoloProvider.id)
           .map(tariff => (tariff.name || '').trim().toLowerCase())
       );
       const missingEoloTariffs = eoloFaultTariffs
         .filter(tariff => !existingEoloNames.has(tariff.name.toLowerCase()))
         .map(tariff => ({
           provider_id: eoloProvider.id,
           category: 'installation',
           name: tariff.name,
           amount: tariff.amount,
           active: true
         }));

       if (missingEoloTariffs.length > 0) {
         const { error: seedEoloError } = await supabase
           .from('provider_tariffs')
           .insert(missingEoloTariffs);

         if (seedEoloError) {
           setError('Impossibile aggiungere le tariffe guasto EOLO: ' + seedEoloError.message);
           return;
         }

         const { data: refreshedEoloTariffs, error: refreshEoloError } = await supabase
           .from('provider_tariffs')
           .select('id, provider_id, name, amount, active')
           .eq('category', 'installation')
           .eq('active', true)
           .order('name');

         if (refreshEoloError) {
           setError('Errore aggiornamento tariffe EOLO: ' + refreshEoloError.message);
           return;
         }

         installationTariffData = refreshedEoloTariffs || [];
       }
     }
   }

   setInstallationTariffs(installationTariffData || []);
const contractResult = profileData.role === 'admin'
 ? await supabase
     .from('contracts')
     .select('id, provider_id, first_name, last_name, contract_type, start_date, duration_months, expiration_date, created_at')
     .is('deleted_at', null)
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
     const trashContractResult = await supabase
 .from('contracts')
 .select('id, provider_id, first_name, last_name, contract_type, start_date, duration_months, expiration_date, created_at, deleted_at')
 .not('deleted_at', 'is', null);

if (trashContractResult.error) {
 setError('Errore caricamento contratti nel Cestino: ' + trashContractResult.error.message);
 return;
}

setTrashContracts(trashContractResult.data || []);
     const trashClientResult = await supabase
 .from('clients')
 .select('id, name, phone, email, deleted_at')
 .not('deleted_at', 'is', null);

if (trashClientResult.error) {
 setError('Errore caricamento clienti nel Cestino: ' + trashClientResult.error.message);
 return;
}

setTrashClients(trashClientResult.data || []);
     const trashInstallationResult = await supabase
 .from('installations')
 .select('id, order_code, customer_name, antenna_placement, extra_details, installation_type, installation_tariff_id, installation_date, address, status, notes, deleted_at, clients(name), providers(name)')
 .not('deleted_at', 'is', null);

if (trashInstallationResult.error) {
 setError('Errore caricamento installazioni nel Cestino: ' + trashInstallationResult.error.message);
 return;
}

setTrashInstallations(trashInstallationResult.data || []);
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

   const loginValue = email.trim().toLowerCase();
   const loginEmail = loginValue.includes('@')
     ? loginValue
     : `${loginValue}@employees.installmanager.invalid`;

   const { error } = await supabase.auth.signInWithPassword({
     email: loginEmail,
     password
   });

   if (error) setLoginError(error.message);

   setLoading(false);
 }

 async function manageEmployee(action, employee = null) {
   if (!isAdmin || employeeBusy) return;

   // Recupera la sessione attuale e passa esplicitamente il token alla Edge Function.
   async function invokeEmployee(body) {
     const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

     if (sessionError) {
       return { data: null, error: { message: sessionError.message } };
     }

     const session = sessionData?.session;
     if (!session?.access_token || session.user?.id !== user?.id) {
       return {
         data: null,
         error: { message: 'Sessione amministratore non valida. Esci e accedi nuovamente.' }
       };
     }

     return await supabase.functions.invoke('manage-employee', {
       body,
       headers: {
         Authorization: `Bearer ${session.access_token}`
       }
     });
   }

   if (action === 'create_employee') {
     const username = prompt('Username del dipendente (almeno 3 caratteri):');
     if (!username?.trim()) return;
     const full_name = prompt('Nome e cognome del dipendente:');
     if (!full_name?.trim()) return;
     const password = prompt('Password iniziale (almeno 8 caratteri):');
     if (!password) return;

     setEmployeeBusy(true);
     let result;
     try {
       result = await invokeEmployee({
         action: 'create_employee',
         username: username.trim(),
         full_name: full_name.trim(),
         password
       });
     } catch (requestError) {
       result = { data: null, error: requestError };
     } finally {
       setEmployeeBusy(false);
     }

     const { data, error } = result;
     if (error || data?.error) {
       alert('Errore: ' + (data?.error || error?.message || 'Richiesta non riuscita'));
       return;
     }

     alert(`Dipendente creato!\\nUsername: ${data.username}\\nComunica al dipendente la password iniziale.`);
     await loadData();
     return;
   }

   if (action === 'reset_password' && employee) {
     const password = prompt(`Nuova password per ${employee.full_name || employee.username} (almeno 8 caratteri):`);
     if (!password) return;

     setEmployeeBusy(true);
     let result;
     try {
       result = await invokeEmployee({
         action: 'reset_password',
         user_id: employee.id,
         password
       });
     } catch (requestError) {
       result = { data: null, error: requestError };
     } finally {
       setEmployeeBusy(false);
     }

     const { data, error } = result;
     if (error || data?.error) {
       alert('Errore: ' + (data?.error || error?.message || 'Richiesta non riuscita'));
       return;
     }

     alert('Password reimpostata. Comunica la nuova password al dipendente.');
   }
 }

 async function refreshData() {
   if (!user || refreshing) return;
   setRefreshing(true);
   try {
     await loadData();
   } catch (refreshError) {
     setError('Errore durante l’aggiornamento: ' + (refreshError?.message || 'riprova.'));
   } finally {
     setRefreshing(false);
   }
 }

 async function logout() {
   await supabase.auth.signOut();
   setPage('home');
 }

 function openNewClientForm() {
   setEditingClientId(null);
   setClientName('');
   setClientPhone('');
   setClientEmail('');
   setShowClientForm(true);
   setError('');
 }

 function openEditClientForm(client) {
   setEditingClientId(client.id);
   setClientName(client.name || '');
   setClientPhone(client.phone || '');
   setClientEmail(client.email || '');
   setShowClientForm(true);
   setError('');
 }

 async function saveClient(event) {
   event.preventDefault();
   if (!clientName.trim()) {
     setError('Inserisci il nome del cliente.');
     return;
   }

   setSaving(true);
   setError('');
   const payload = {
     name: clientName.trim(),
     phone: clientPhone.trim() || null,
     email: clientEmail.trim() || null
   };

   const result = editingClientId
     ? await supabase.from('clients').update(payload).eq('id', editingClientId)
     : await supabase.from('clients').insert(payload);

   setSaving(false);
   if (result.error) {
     setError('Errore durante il salvataggio del cliente: ' + result.error.message);
     return;
   }

   setShowClientForm(false);
   setEditingClientId(null);
   setClientName('');
   setClientPhone('');
   setClientEmail('');
   await loadData();
 }

 async function restoreClient(client) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `Vuoi ripristinare il cliente ${client.name}?`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('clients')
     .update({ deleted_at: null })
     .eq('id', client.id);
   setSaving(false);

   if (error) {
     alert('Errore durante il ripristino: ' + error.message);
     return;
   }

   await loadData();
   alert('Cliente ripristinato!');
 }

 async function deleteClient(client) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `Vuoi spostare il cliente ${client.name} nel Cestino?`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('clients')
     .update({ deleted_at: new Date().toISOString() })
     .eq('id', client.id);
   setSaving(false);

   if (error) {
     alert('Errore durante lo spostamento nel Cestino: ' + error.message);
     return;
   }

   await loadData();
   alert('Cliente spostato nel Cestino.');
 }

 async function permanentlyDeleteClient(client) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `ATTENZIONE: vuoi eliminare definitivamente il cliente ${client.name}? Questa operazione non può essere annullata.`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('clients')
     .delete()
     .eq('id', client.id);
   setSaving(false);

   if (error) {
     alert(
       'Impossibile eliminare definitivamente il cliente. Potrebbero esserci installazioni collegate. Dettaglio: ' +
       error.message
     );
     return;
   }

   await loadData();
   alert('Cliente eliminato definitivamente.');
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

 function resetInstallationForm() {
   setEditingInstallationId(null);
   setInstallationCustomerName('');
   setInstallationOrderCode('');
   setInstallationProviderId('');
   setInstallationTariffId('');
   setInstallationDate('');
   setInstallationStatus('pending');
   setInstallationPlacement('');
   setInstallationExtraAmount('');
   setInstallationVariableQuote('');
   setInstallationNotes('');
   setShowInstallationForm(false);
 }

 function addInstallation() {
   if (providers.length === 0) {
     setError('Non ci sono provider attivi. Aggiungi prima un provider.');
     return;
   }
   resetInstallationForm();
   setShowInstallationForm(true);
   setError('');
 }

 function startEditInstallation(installation) {
   setEditingInstallationId(installation.id);
   setInstallationCustomerName(installation.customer_name || installation.clients?.name || '');
   setInstallationOrderCode(installation.order_code || '');
   setInstallationProviderId(installation.provider_id || '');
   setInstallationTariffId(installation.installation_tariff_id || '');
   setInstallationDate(installation.installation_date || '');
   setInstallationStatus(installation.status || 'pending');
   setInstallationPlacement(installation.antenna_placement || '');
   const details = installation.extra_details || '';
   const extraMatch = details.match(/Costi aggiuntivi: €?([0-9]+(?:[.,][0-9]{1,2})?)/i);
   const quoteMatch = details.match(/Preventivo variabile: €?([0-9]+(?:[.,][0-9]{1,2})?)/i);
   setInstallationExtraAmount(extraMatch ? extraMatch[1].replace(',', '.') : '');
   setInstallationVariableQuote(quoteMatch ? quoteMatch[1].replace(',', '.') : '');
   setInstallationNotes(installation.notes || details.replace(/Costi aggiuntivi:.*?(?:;|$)/i, '').replace(/Preventivo variabile:.*?(?:;|$)/i, '').trim());
   setShowInstallationForm(true);
   setError('');
 }

 async function saveInstallation(e) {
   e.preventDefault();
   if (!installationCustomerName.trim()) {
     setError('Inserisci il nome del cliente.');
     return;
   }
   if (!installationOrderCode.trim()) {
     setError('Il codice ordine è obbligatorio.');
     return;
   }
   if (!installationProviderId) {
     setError('Seleziona il provider.');
     return;
   }

   const chosenTariff = installationTariffs.find(t => t.id === installationTariffId);
   if (!chosenTariff) {
     setError('Seleziona il tipo di intervento.');
     return;
   }

   const extraParts = [];
   if (installationExtraAmount !== '') {
     extraParts.push(`Costi aggiuntivi: €${Number(installationExtraAmount || 0).toFixed(2)}`);
   }
   if (installationVariableQuote !== '') {
     extraParts.push(`Preventivo variabile: €${Number(installationVariableQuote || 0).toFixed(2)}`);
   }
   if (installationNotes.trim()) extraParts.push(installationNotes.trim());

   const payload = {
     client_id: null,
     customer_name: installationCustomerName.trim(),
     order_code: installationOrderCode.trim(),
     provider_id: installationProviderId,
     installation_type: chosenTariff.name,
     installation_tariff_id: chosenTariff.id,
     antenna_placement: installationPlacement || null,
     extra_details: extraParts.join(' | ') || null,
     installation_date: installationDate || null,
     status: installationStatus,
     notes: installationNotes.trim() || null,
     created_by: user.id
   };

   setSaving(true);
   setError('');

   let result;
   if (editingInstallationId) {
     result = await supabase
       .from('installations')
       .update(payload)
       .eq('id', editingInstallationId);
   } else {
     result = await supabase
       .from('installations')
       .insert(payload).select('id');
   }

   if (result.error) {
     setSaving(false);
     setError('Errore nel salvataggio: ' + result.error.message);
     return;
   }

   // Il compenso effettivo viene scritto solo dall'amministratore.
   // L'utente dipendente non legge né modifica la tabella dei compensi.
   if (isAdmin) {
     const installationId = editingInstallationId || result.data?.[0]?.id;
     if (installationId) {
       const { error: compensationError } = await supabase
         .from('installation_compensations')
         .upsert({
           installation_id: installationId,
           tariff_id: chosenTariff.id,
           amount: Number(chosenTariff.amount || 0)
         }, { onConflict: 'installation_id' });

       if (compensationError) {
         setSaving(false);
         setError('Installazione salvata, ma non è stato possibile aggiornare il compenso: ' + compensationError.message);
         await loadData();
         return;
       }
     }
   }

   setSaving(false);
   resetInstallationForm();
   await loadData();
 }

 async function restoreInstallation(installation) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `Vuoi ripristinare l'installazione ${installation.order_code || ''} - ${installation.customer_name || installation.clients?.name || 'cliente non specificato'}?`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('installations')
     .update({ deleted_at: null })
     .eq('id', installation.id);
   setSaving(false);

   if (error) {
     alert('Errore durante il ripristino: ' + error.message);
     return;
   }

   await loadData();
   alert('Installazione ripristinata!');
 }

 async function deleteInstallation(installation) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `Vuoi spostare nel Cestino l'installazione ${installation.order_code || ''} - ${installation.customer_name || installation.clients?.name || 'cliente non specificato'}?`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('installations')
     .update({ deleted_at: new Date().toISOString() })
     .eq('id', installation.id);
   setSaving(false);

   if (error) {
     alert('Errore durante lo spostamento nel Cestino: ' + error.message);
     return;
   }

   await loadData();
   alert('Installazione spostata nel Cestino.');
 }

 async function permanentlyDeleteInstallation(installation) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `ATTENZIONE: vuoi eliminare definitivamente l'installazione ${installation.order_code || ''} - ${installation.customer_name || installation.clients?.name || 'cliente non specificato'}? Questa operazione non può essere annullata.`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('installations')
     .delete()
     .eq('id', installation.id);
   setSaving(false);

   if (error) {
     alert("Errore durante l'eliminazione definitiva: " + error.message);
     return;
   }

   await loadData();
   alert('Installazione eliminata definitivamente.');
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
     alert("Seleziona l'offerta commerciale per questo provider.");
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
   `Vuoi spostare nel Cestino il contratto di ${contract.first_name} ${contract.last_name}?\n\nIl compenso storico verrà conservato e non sarà più conteggiato negli incassi attivi. Potrai ripristinare il contratto dal Cestino.`
 );

 if (!confirmed) return;

 setSaving(true);

 const { error } = await supabase
   .from('contracts')
   .update({ deleted_at: new Date().toISOString() })
   .eq('id', contract.id);

 setSaving(false);

 if (error) {
   alert('Errore durante lo spostamento nel Cestino: ' + error.message);
   return;
 }

 if (editingContractId === contract.id) {
   resetContractForm();
 }

 await loadData();
 alert('Contratto spostato nel Cestino. Il compenso storico è stato conservato.');
}
async function restoreContract(contract) {
 if (!isAdmin) return;

 const confirmed = window.confirm(
   `Vuoi ripristinare il contratto di ${contract.first_name} ${contract.last_name}?`
 );

 if (!confirmed) return;

 setSaving(true);

 const { error } = await supabase
   .from('contracts')
   .update({ deleted_at: null })
   .eq('id', contract.id);

 setSaving(false);

 if (error) {
   alert('Errore durante il ripristino: ' + error.message);
   return;
 }

 await loadData();
 alert('Contratto ripristinato. Il compenso storico è nuovamente attivo.');
}
 async function permanentlyDeleteContract(contract) {
   if (!isAdmin) return;

   const confirmed = window.confirm(
     `ATTENZIONE: vuoi eliminare definitivamente il contratto di ${contract.first_name} ${contract.last_name} e il relativo compenso storico? Questa operazione non può essere annullata.`
   );
   if (!confirmed) return;

   setSaving(true);
   const { error } = await supabase
     .from('contracts')
     .delete()
     .eq('id', contract.id);
   setSaving(false);

   if (error) {
     alert("Errore durante l'eliminazione definitiva del contratto: " + error.message);
     return;
   }

   await loadData();
   alert('Contratto e relativo compenso eliminati definitivamente.');
 }

 function getContractStatus(date) {
   if (!date) {
     return { label: 'Attivo · Senza scadenza', color: '#e10308' };
   }

   const today = new Date();
   today.setHours(0, 0, 0, 0);

   const expiration = new Date(date + 'T00:00:00');
   const days = Math.ceil(
     (expiration.getTime() - today.getTime()) / 86400000
   );

   if (days < 0) {
     return { label: 'Scaduto', color: '#b90006' };
   }

   if (days <= 30) {
     return {
       label: days === 0 ? 'Scade oggi' : `In scadenza · ${days} giorni`,
       color: '#b90006'
     };
   }

   return { label: 'Attivo', color: '#e10308' };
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
               color: '#b90006',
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
         <img
           src="/logo-azienda.png"
           alt="Giuseppe Astone Multiservice"
           style={{
             display: 'block',
             width: '100%',
             maxWidth: 220,
             height: 82,
             objectFit: 'contain',
             background: '#e10308',
             borderRadius: 12,
             padding: 8,
             margin: '0 auto 18px'
           }}
         />
         <h1 style={{ margin: 0 }}>INSTALL MANAGER</h1>
         <p style={{ color: '#777777' }}>Giuseppe Astone Multiservice</p>

         <label style={labelStyle}>Email oppure username</label>
         <input
           style={inputStyle}
           type="text"
           autoComplete="username"
           value={email}
           onChange={e => setEmail(e.target.value)}
           placeholder="Email amministratore o username dipendente"
           required
         />

         <label style={labelStyle}>Password</label>
         <input
           style={inputStyle}
           type="password"
           autoComplete="current-password"
           value={password}
           onChange={e => setPassword(e.target.value)}
           placeholder="La tua password"
           required
         />

         {loginError && <p style={{ color: '#b90006' }}>{loginError}</p>}

         <button type="submit" style={primaryButtonStyle}>
           Accedi
         </button>
       </form>
     </div>
   );
 }

 return (
   <div className="app">
     <style>{`
:root {
  color-scheme: light;
  --brand-red: #e10308;
  --brand-red-dark: #b90006;
  --brand-soft: #fff1f1;
  --page-bg: #f5f6f8;
  --surface: #ffffff;
  --ink: #20242b;
  --muted: #737b87;
  --line: #e7e9ee;
  --shadow-sm: 0 5px 16px rgba(25, 32, 45, .045);
  --shadow-md: 0 12px 30px rgba(25, 32, 45, .07);
}
* { box-sizing: border-box; }
html, body, #root { min-height: 100%; }
body {
  margin: 0;
  background: var(--page-bg);
  color: var(--ink);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}
button, input, select, textarea { font: inherit; }
button { -webkit-tap-highlight-color: transparent; }
.app {
  min-height: 100vh;
  color: var(--ink);
  background: linear-gradient(180deg, #fff 0, #f7f8fa 260px, var(--page-bg) 100%);
}
.header {
  position: sticky;
  top: 0;
  z-index: 30;
  min-height: 88px;
  padding: 12px clamp(16px, 4vw, 64px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  background: rgba(255,255,255,.94);
  border-bottom: 1px solid rgba(226,229,235,.9);
  box-shadow: 0 6px 24px rgba(25,30,40,.055);
  backdrop-filter: blur(16px);
}
.brand-lockup { display:flex; align-items:center; gap:18px; min-width:0; }
.company-logo {
  display:block;
  flex:0 0 auto;
  width:clamp(142px,16vw,205px);
  height:62px;
  max-height:62px;
  padding:5px 9px;
  object-fit:contain;
  background:var(--brand-red);
  border-radius:13px;
  box-shadow:0 5px 14px rgba(225,3,8,.16);
}
.brand-copy { min-width:0; padding-left:18px; border-left:1px solid var(--line); }
.brand { color:var(--brand-red); font-size:clamp(17px,2vw,23px); font-weight:900; letter-spacing:.075em; white-space:nowrap; }
.subtitle { margin-top:5px; color:#858c96; font-size:10px; font-weight:800; letter-spacing:.16em; }
.header > div:last-child { display:flex; align-items:center; gap:9px !important; }
.header button {
  width:44px !important;
  height:44px !important;
  display:grid !important;
  place-items:center !important;
  padding:0 !important;
  border:1px solid #f1d5d6 !important;
  border-radius:14px !important;
  background:var(--brand-soft) !important;
  color:var(--brand-red) !important;
  box-shadow:none !important;
  transition:transform .18s ease, background .18s ease, color .18s ease, box-shadow .18s ease;
}
.header button:hover:not(:disabled) {
  transform:translateY(-2px);
  background:var(--brand-red) !important;
  color:#fff !important;
  box-shadow:0 7px 16px rgba(225,3,8,.18) !important;
}
.header button:focus-visible, button:focus-visible { outline:3px solid rgba(225,3,8,.22); outline-offset:2px; }
.main { width:min(1280px,calc(100% - 48px)); margin:0 auto; padding:36px 0 56px; }
.welcome {
  position:relative;
  overflow:hidden;
  margin-bottom:32px;
  padding:34px clamp(22px,4vw,42px);
  border:1px solid #f0dada;
  border-left:6px solid var(--brand-red);
  border-radius:24px;
  background:linear-gradient(115deg,#fff 0%,#fff 65%,#fff0f0 100%);
  box-shadow:var(--shadow-md);
}
.welcome::after {
  content:"";
  position:absolute;
  width:190px;
  height:190px;
  right:-75px;
  top:-100px;
  border-radius:50%;
  background:rgba(225,3,8,.045);
  pointer-events:none;
}
.welcome h1 { position:relative; margin:9px 0 7px; color:var(--ink); font-size:clamp(29px,4vw,42px); line-height:1.12; font-weight:900; letter-spacing:-.045em; }
.welcome p { position:relative; margin:0; color:var(--muted); font-size:15px; line-height:1.6; }
.eyebrow { color:var(--brand-red); font-size:11px; font-weight:900; letter-spacing:.17em; }
.section-title { margin:30px 0 17px; color:#272c35; font-size:19px; font-weight:900; letter-spacing:-.025em; }
.menu-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(235px,1fr)); gap:17px; }
.menu-card {
  width:100%;
  min-height:106px;
  display:flex;
  align-items:center;
  gap:16px;
  padding:20px;
  text-align:left;
  color:var(--ink);
  background:var(--surface);
  border:1px solid var(--line);
  border-radius:20px;
  box-shadow:var(--shadow-sm);
  cursor:pointer;
  transition:transform .18s ease, border-color .18s ease, box-shadow .18s ease;
}
.menu-card:hover { transform:translateY(-3px); border-color:#efbfc0; box-shadow:0 14px 30px rgba(65,25,30,.09); }
.menu-icon {
  flex:0 0 54px;
  width:54px;
  height:54px;
  display:grid;
  place-items:center;
  border-radius:17px;
  background:var(--brand-red) !important;
  box-shadow:0 7px 15px rgba(225,3,8,.17);
}
.menu-icon svg { width:25px; height:25px; }
.menu-label { flex:1; color:#292e37; font-size:15px; font-weight:850; line-height:1.3; }
.menu-arrow { margin-left:auto; color:var(--brand-red); font-size:24px; font-weight:500; }
.summary {
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  margin-top:26px;
  padding:23px 27px;
  background:#fff;
  border:1px solid var(--line);
  border-radius:20px;
  box-shadow:var(--shadow-sm);
}
.summary-label { color:var(--brand-red); font-size:11px; font-weight:900; letter-spacing:.16em; }
.summary-number { margin-top:5px; color:var(--ink); font-size:38px; font-weight:950; letter-spacing:-.045em; }
.summary-text { color:var(--muted); font-size:14px; }
.back-button, .add-button, button[type="submit"] {
  min-height:44px;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  padding:11px 17px;
  border:0;
  border-radius:13px;
  background:var(--brand-red);
  color:#fff;
  font-weight:800;
  cursor:pointer;
  box-shadow:0 5px 13px rgba(225,3,8,.15);
  transition:transform .16s ease, background .16s ease, box-shadow .16s ease;
}
.back-button { margin-bottom:16px; background:#fff; color:var(--brand-red); border:1px solid #efc9ca; box-shadow:none; }
.back-button:hover { background:var(--brand-soft); border-color:var(--brand-red); }
.add-button:hover, button[type="submit"]:hover { transform:translateY(-1px); background:var(--brand-red-dark) !important; box-shadow:0 8px 17px rgba(225,3,8,.2); }
button:disabled { opacity:.58; cursor:not-allowed; transform:none !important; }
.installation-card, .empty, .notice {
  margin:14px 0;
  padding:21px !important;
  color:#292e37;
  background:#fff !important;
  border:1px solid var(--line) !important;
  border-radius:19px !important;
  box-shadow:var(--shadow-sm) !important;
}
.installation-card strong { color:#252a32; font-weight:850; }
.installation-card p { color:#68717d; line-height:1.55; }
.toolbar { display:flex; align-items:center; flex-wrap:wrap; gap:13px; margin:19px 0; }
.search-box {
  flex:1;
  min-width:220px;
  min-height:48px;
  display:flex;
  align-items:center;
  gap:9px;
  padding:0 13px;
  background:#fff;
  border:1px solid #e1e4e9;
  border-radius:14px;
  box-shadow:0 4px 13px rgba(30,35,45,.03);
}
.search-box:focus-within { border-color:var(--brand-red); box-shadow:0 0 0 3px rgba(225,3,8,.075); }
.search-box input { flex:1; min-width:0; padding:12px 0; border:0 !important; outline:0 !important; background:transparent !important; box-shadow:none !important; }
input, select, textarea { accent-color:var(--brand-red); }
input:not([type="checkbox"]):not([type="radio"]), select, textarea {
  min-height:42px;
  padding:10px 12px;
  color:#252a32;
  background:#fff;
  border:1px solid #dfe3e9;
  border-radius:11px;
}
input:focus, select:focus, textarea:focus { outline:3px solid rgba(225,3,8,.10); border-color:var(--brand-red) !important; }
.status { display:inline-flex; align-items:center; padding:7px 11px; border-radius:999px; background:#fff0f0; color:var(--brand-red-dark); font-size:12px; font-weight:850; }
.empty { padding:40px 22px !important; text-align:center; color:var(--muted); }
footer { padding:27px 12px; color:#969da7; text-align:center; font-size:11px; letter-spacing:.08em; }
@keyframes installManagerRefreshSpin { to { transform:rotate(360deg); } }
.refresh-button.is-refreshing svg { animation:installManagerRefreshSpin .8s linear infinite; }
@media (max-width:760px) {
  .header { min-height:72px; padding:9px 13px; }
  .brand-lockup { gap:10px; }
  .company-logo { width:112px; height:44px; max-height:44px; padding:4px 6px; border-radius:10px; }
  .brand-copy { padding-left:10px; }
  .brand { font-size:13px; letter-spacing:.04em; }
  .subtitle { margin-top:3px; font-size:8px; letter-spacing:.10em; }
  .header button { width:40px !important; height:40px !important; border-radius:12px !important; }
  .main { width:calc(100% - 24px); padding:22px 0 36px; }
  .welcome { margin-bottom:23px; padding:23px 19px; border-radius:19px; }
  .welcome h1 { font-size:29px; }
  .menu-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; }
  .menu-card { min-height:94px; padding:13px 10px; gap:9px; border-radius:16px; }
  .menu-icon { flex-basis:42px; width:42px; height:42px; border-radius:13px; }
  .menu-icon svg { width:21px; height:21px; }
  .menu-label { font-size:12px; }
  .menu-arrow { font-size:19px; }
  .summary { padding:18px; }
  .installation-card, .empty, .notice { padding:17px !important; border-radius:16px !important; }
  .toolbar { align-items:stretch; }
  .search-box { min-width:100%; }
}
@media (max-width:390px) {
  .menu-grid { grid-template-columns:1fr; }
  .menu-card { min-height:76px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior:auto !important; transition:none !important; animation-duration:.01ms !important; animation-iteration-count:1 !important; }
}

/* INSTALL MANAGER — RESTYLING V2: regole ad alta priorità per rendere
   il nuovo layout evidente anche in presenza degli stili inline esistenti. */
:root {
  --brand-red: #e10308;
  --brand-red-dark: #b90006;
  --brand-soft: #fff0f0;
  --page-bg: #f3f4f7;
  --surface: #ffffff;
  --ink: #20242b;
  --muted: #737b87;
  --line: #e5e7eb;
}
html, body, #root { min-height:100%; }
body { background:#f3f4f7 !important; color:#20242b !important; }
.app { min-height:100vh !important; background:linear-gradient(180deg,#fff 0,#f7f7f9 210px,#f3f4f7 100%) !important; }
.header {
  min-height:88px !important; padding:12px clamp(18px,4vw,64px) !important;
  background:rgba(255,255,255,.97) !important; border-bottom:1px solid #e8e9ed !important;
  box-shadow:0 8px 28px rgba(24,28,38,.08) !important; backdrop-filter:blur(16px) !important;
}
.brand-lockup { gap:16px !important; }
.company-logo { width:clamp(145px,17vw,205px) !important; height:62px !important; padding:5px 9px !important; border-radius:14px !important; box-shadow:0 6px 16px rgba(225,3,8,.18) !important; }
.brand-copy { padding-left:17px !important; border-left:1px solid #e5e7eb !important; }
.brand { color:#e10308 !important; font-size:clamp(17px,2vw,23px) !important; font-weight:900 !important; letter-spacing:.075em !important; }
.subtitle { color:#8a9099 !important; font-size:10px !important; font-weight:800 !important; letter-spacing:.16em !important; }
.header > div:last-child { gap:9px !important; }
.header button {
  width:44px !important; height:44px !important; padding:0 !important; display:grid !important; place-items:center !important;
  border:1px solid #f1cfd0 !important; border-radius:14px !important; background:#fff0f0 !important;
  color:#e10308 !important; box-shadow:none !important; transition:all .18s ease !important;
}
.header button:hover:not(:disabled) { transform:translateY(-2px) !important; background:#e10308 !important; color:#fff !important; box-shadow:0 7px 17px rgba(225,3,8,.2) !important; }
.main { width:min(1320px,calc(100% - 48px)) !important; margin:0 auto !important; padding:34px 0 58px !important; }
.welcome {
  margin:0 0 30px !important; padding:36px clamp(24px,4vw,44px) !important;
  border:1px solid #f0d7d8 !important; border-left:6px solid #e10308 !important; border-radius:24px !important;
  background:linear-gradient(115deg,#fff 0%,#fff 68%,#fff0f0 100%) !important;
  box-shadow:0 14px 36px rgba(30,34,45,.075) !important;
}
.welcome h1 { margin:9px 0 8px !important; color:#20242b !important; font-size:clamp(30px,4vw,43px) !important; font-weight:900 !important; letter-spacing:-.045em !important; }
.welcome p { color:#737b87 !important; font-size:15px !important; }
.eyebrow,.summary-label { color:#e10308 !important; font-weight:900 !important; letter-spacing:.16em !important; }
.section-title { margin:30px 0 17px !important; color:#252a32 !important; font-size:20px !important; font-weight:900 !important; }
.menu-grid { grid-template-columns:repeat(auto-fit,minmax(235px,1fr)) !important; gap:17px !important; }
.menu-card {
  min-height:112px !important; padding:21px !important; gap:16px !important; border:1px solid #e5e7eb !important;
  border-radius:21px !important; background:#fff !important; color:#20242b !important;
  box-shadow:0 6px 19px rgba(24,28,38,.055) !important; transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease !important;
}
.menu-card:hover { transform:translateY(-4px) !important; border-color:#efbfc0 !important; box-shadow:0 15px 32px rgba(30,34,45,.10) !important; }
.menu-icon { flex:0 0 56px !important; width:56px !important; height:56px !important; border-radius:17px !important; background:#e10308 !important; box-shadow:0 7px 16px rgba(225,3,8,.2) !important; }
.menu-label { color:#252a32 !important; font-size:15px !important; font-weight:850 !important; }
.menu-arrow { color:#e10308 !important; }
.summary { margin-top:28px !important; padding:24px 28px !important; border:1px solid #e5e7eb !important; border-radius:21px !important; background:#fff !important; box-shadow:0 6px 19px rgba(24,28,38,.05) !important; }
.summary-number { color:#20242b !important; font-size:40px !important; font-weight:950 !important; }
.summary-text { color:#737b87 !important; }
.main > h1 { margin:12px 0 22px !important; color:#20242b !important; font-size:clamp(26px,3vw,34px) !important; font-weight:900 !important; letter-spacing:-.035em !important; }
.back-button { min-height:43px !important; padding:10px 16px !important; border:1px solid #efc9ca !important; border-radius:13px !important; background:#fff !important; color:#c90007 !important; font-weight:800 !important; box-shadow:none !important; }
.add-button,button[type="submit"] { min-height:45px !important; padding:11px 17px !important; border:0 !important; border-radius:13px !important; background:#e10308 !important; color:#fff !important; font-weight:850 !important; box-shadow:0 6px 15px rgba(225,3,8,.17) !important; }
.toolbar { gap:13px !important; margin:20px 0 !important; }
.search-box { min-height:49px !important; border:1px solid #e1e4e9 !important; border-radius:14px !important; background:#fff !important; box-shadow:0 4px 13px rgba(30,35,45,.035) !important; }
.installation-card,.empty,.notice {
  margin:14px 0 !important; padding:21px !important; border:1px solid #e5e7eb !important;
  border-radius:19px !important; background:#fff !important; color:#292e37 !important;
  box-shadow:0 6px 19px rgba(24,28,38,.05) !important;
}
.installation-card strong { color:#252a32 !important; font-weight:850 !important; }
.installation-card p { color:#68717d !important; line-height:1.55 !important; }
input:not([type="checkbox"]):not([type="radio"]),select,textarea {
  min-height:43px !important; padding:10px 12px !important; border:1px solid #dfe3e9 !important;
  border-radius:11px !important; background:#fff !important; color:#252a32 !important;
}
input:focus,select:focus,textarea:focus { outline:3px solid rgba(225,3,8,.10) !important; border-color:#e10308 !important; }
button:disabled { opacity:.58 !important; cursor:not-allowed !important; }
@media(max-width:760px) {
  .header { min-height:70px !important; padding:9px 13px !important; }
  .brand-lockup { gap:9px !important; }
  .company-logo { width:110px !important; height:43px !important; max-height:43px !important; padding:4px 6px !important; }
  .brand-copy { padding-left:9px !important; }
  .brand { font-size:12px !important; letter-spacing:.035em !important; }
  .subtitle { font-size:7px !important; letter-spacing:.08em !important; }
  .header button { width:39px !important; height:39px !important; border-radius:12px !important; }
  .main { width:calc(100% - 24px) !important; padding:22px 0 36px !important; }
  .welcome { margin-bottom:22px !important; padding:23px 19px !important; border-radius:19px !important; }
  .welcome h1 { font-size:29px !important; }
  .menu-grid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:11px !important; }
  .menu-card { min-height:94px !important; padding:13px 10px !important; gap:9px !important; border-radius:16px !important; }
  .menu-icon { flex-basis:42px !important; width:42px !important; height:42px !important; border-radius:13px !important; }
  .menu-label { font-size:12px !important; }
  .menu-arrow { font-size:19px !important; }
  .toolbar { align-items:stretch !important; }
  .search-box { min-width:100% !important; }
}
@media(max-width:390px) { .menu-grid { grid-template-columns:1fr !important; } .menu-card { min-height:76px !important; } }

     `}</style>
     <header className="header">
       <div className="brand-lockup">
         <img src="/logo-azienda.png" alt="Giuseppe Astone Multiservice" className="company-logo" />
         <div className="brand-copy">
           <div className="brand">INSTALL MANAGER</div>
           <div className="subtitle">GESTIONALE AZIENDALE</div>
         </div>
       </div>
       <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
         <button
           onClick={refreshData}
           title={refreshing ? 'Aggiornamento in corso…' : 'Aggiorna dati'}
           aria-label="Aggiorna dati"
           disabled={refreshing}
           className={refreshing ? 'refresh-button is-refreshing' : 'refresh-button'}
           style={{ ...logoutStyle, opacity: refreshing ? 0.55 : 1, cursor: refreshing ? 'wait' : 'pointer' }}
         >
           <RefreshCw size={20} />
         </button>
         <button onClick={logout} title="Esci" aria-label="Esci" style={logoutStyle}>
           <LogOut size={20} />
         </button>
       </div>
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
                   <span className="menu-arrow">{'>'}</span>
                 </button>
               );
             })}
           </div>

           <section className="summary">
             <div className="summary-label">RIEPILOGO</div>
             <div className="summary-number">{installations.length}</div>
             <div className="summary-text">Interventi registrati</div>
           </section>
         </>
       ) : (
         <>
           <button className="back-button" onClick={() => setPage('home')}>
             <ArrowLeft size={18} /> Torna al menu
           </button>

           <h1>{current?.title || page}</h1>

           {error && (
             <div style={{ color: '#b90006', marginBottom: 16 }}>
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
                     placeholder="Cerca per cliente, codice ordine o provider..."
                   />
                 </div>
                 <button className="add-button" onClick={addInstallation} disabled={saving}>
                   <Plus size={19} /> Nuovo intervento
                 </button>
               </div>

               {showInstallationForm && (
                 <form onSubmit={saveInstallation} className="installation-card" style={{ marginBottom: 18 }}>
                   <h3 style={{ marginTop: 0 }}>{editingInstallationId ? 'Modifica intervento' : 'Nuovo intervento'}</h3>
                   <p style={{ color: '#777777', marginTop: -6 }}>Inserisci i dati seguendo i passaggi. Il codice ordine è obbligatorio.</p>

                   <label style={labelStyle}>Nome cliente</label>
                   <input style={inputStyle} value={installationCustomerName} onChange={e => setInstallationCustomerName(e.target.value)} placeholder="Nome e cognome cliente" required />

                   <label style={labelStyle}>Codice ordine *</label>
                   <input style={inputStyle} value={installationOrderCode} onChange={e => setInstallationOrderCode(e.target.value)} placeholder="Codice ordine" required />

                   <label style={labelStyle}>Provider</label>
                   <select style={inputStyle} value={installationProviderId} onChange={e => { setInstallationProviderId(e.target.value); setInstallationTariffId(''); setInstallationPlacement(''); }} required>
                     <option value="">Seleziona provider</option>
                     {providers.map(provider => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
                   </select>

                   <label style={labelStyle}>Tipo di intervento</label>
                   <select style={inputStyle} value={installationTariffId} onChange={e => {
                     const tariff = installationTariffs.find(t => t.id === e.target.value);
                     setInstallationTariffId(e.target.value);
                     if (tariff?.name?.toLowerCase().includes('tetto')) setInstallationPlacement('Tetto');
                     else if (tariff?.name?.toLowerCase().includes('balcone')) setInstallationPlacement('Balcone');
                     else setInstallationPlacement('');
                   }} required>
                     <option value="">Seleziona tipo di intervento</option>
                     {installationTariffs.filter(t => t.provider_id === installationProviderId).map(tariff => (
                       <option key={tariff.id} value={tariff.id}>{(tariff.name || "").toUpperCase()}</option>
                     ))}
                   </select>

                   {installationProviderId && installationTariffs.filter(t => t.provider_id === installationProviderId).length === 0 && (
                     <p style={{ color: '#b45309' }}>Non risultano tariffe di installazione attive per questo provider.</p>
                   )}

                   <label style={labelStyle}>Posizionamento antenna</label>
                   <select style={inputStyle} value={installationPlacement} onChange={e => setInstallationPlacement(e.target.value)}>
                     <option value="">Non specificato / non applicabile</option>
                     <option value="Balcone">Balcone</option>
                     <option value="Tetto">Tetto</option>
                   </select>

                   <label style={labelStyle}>Data intervento</label>
                   <input style={inputStyle} type="date" value={installationDate} onChange={e => setInstallationDate(e.target.value)} />

                   <label style={labelStyle}>Stato</label>
                   <select style={inputStyle} value={installationStatus} onChange={e => setInstallationStatus(e.target.value)}>
                     <option value="pending">Da programmare</option>
                     <option value="scheduled">Programmato</option>
                     <option value="completed">Completato</option>
                     <option value="cancelled">Annullato</option>
                   </select>

                   <label style={labelStyle}>Costi aggiuntivi (€)</label>
                   <input style={inputStyle} type="number" min="0" step="0.01" value={installationExtraAmount} onChange={e => setInstallationExtraAmount(e.target.value)} placeholder="0,00" />

                   <label style={labelStyle}>Preventivo variabile (€)</label>
                   <input style={inputStyle} type="number" min="0" step="0.01" value={installationVariableQuote} onChange={e => setInstallationVariableQuote(e.target.value)} placeholder="0,00" />

                   <label style={labelStyle}>Note / dettagli lavori</label>
                   <textarea style={{ ...inputStyle, minHeight: 90, resize: 'vertical' }} value={installationNotes} onChange={e => setInstallationNotes(e.target.value)} placeholder="Descrivi eventuali lavorazioni particolari..." />

                   {isAdmin && installationTariffs.find(t => t.id === installationTariffId) && (
                     <p style={{ color: '#5f5f5f', fontWeight: 700 }}>
                       Compenso base previsto: {formatMoney(installationTariffs.find(t => t.id === installationTariffId).amount)}
                     </p>
                   )}

                   <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                     <button type="submit" className="add-button" disabled={saving}>
                       {saving ? 'Salvataggio...' : editingInstallationId ? 'Salva modifiche' : 'Salva intervento'}
                     </button>
                     <button type="button" onClick={resetInstallationForm} disabled={saving} style={actionButtonStyle}>Annulla</button>
                   </div>
                 </form>
               )}

               {filteredInstallations.length === 0 ? (
                 <div className="empty">
                   <ClipboardList size={42} />
                   <h3>Nessun intervento</h3>
                   <p>Non ci sono interventi che corrispondono alla ricerca.</p>
                 </div>
               ) : (
                 <>
                   {isAdmin && (
                     <div className="installation-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                       <div>
                         <span style={{ display: 'block', color: '#777', fontSize: 12, fontWeight: 800 }}>TOTALE COMPENSI VISUALIZZATI</span>
                         <strong style={{ display: 'block', color: '#e10308', fontSize: 23, marginTop: 4 }}>{formatMoney(totalInstallationCompensations)}</strong>
                       </div>
                       <span style={{ color: '#777', fontSize: 13 }}>{filteredInstallations.length} interventi</span>
                     </div>
                   )}

                   {installationMonthGroups.map(month => {
                     const monthTotal = isAdmin
                       ? month.items.reduce((sum, item) => {
                           const compensation = installationCompensations.find(row => row.installation_id === item.id);
                           return sum + Number(compensation?.amount || 0);
                         }, 0)
                       : 0;

                     const monthProviderGroups = [
                       ...providers.map(provider => ({
                         id: provider.id,
                         name: provider.name,
                         items: month.items.filter(item => item.provider_id === provider.id)
                       })),
                       {
                         id: 'unassigned',
                         name: 'Provider non assegnato',
                         items: month.items.filter(item => !item.provider_id)
                       }
                     ].filter(group => group.items.length > 0);

                     return (
                       <section key={month.key} className="installation-card" style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 16, background: '#fff0f0', borderBottom: '1px solid #f3d0d1' }}>
                           <div>
                             <strong style={{ color: '#292929', textTransform: 'capitalize', fontSize: 17 }}>{month.label}</strong>
                             <span style={{ display: 'block', color: '#777', fontSize: 12, marginTop: 4 }}>{month.items.length} {month.items.length === 1 ? 'intervento' : 'interventi'}</span>
                           </div>
                           {isAdmin && <strong style={{ color: '#e10308', whiteSpace: 'nowrap', fontSize: 16 }}>{formatMoney(monthTotal)}</strong>}
                         </div>

                         <div style={{ padding: '0 12px 12px', background: '#fafafa' }}>
                           {monthProviderGroups.map(group => {
                             const groupTotal = isAdmin
                               ? group.items.reduce((sum, item) => {
                                   const compensation = installationCompensations.find(row => row.installation_id === item.id);
                                   return sum + Number(compensation?.amount || 0);
                                 }, 0)
                               : 0;
                             const providerKey = `${month.key}:${group.id}`;
                             const isOpen = openProvider === providerKey;

                             return (
                               <section key={providerKey} style={{ marginTop: 12, border: '1px solid #e8e8e8', borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
                                 <button
                                   type="button"
                                   onClick={() => setOpenProvider(isOpen ? null : providerKey)}
                                   style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 14, border: 0, background: isOpen ? '#fff7f7' : '#fff', cursor: 'pointer', textAlign: 'left' }}
                                 >
                                   <span style={{ minWidth: 0 }}>
                                     <strong style={{ display: 'block', color: '#242424', fontSize: 15 }}>{group.name}</strong>
                                     <span style={{ display: 'block', color: '#777', fontSize: 12, marginTop: 4 }}>{group.items.length} {group.items.length === 1 ? 'intervento' : 'interventi'}</span>
                                   </span>
                                   <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                                     {isAdmin && <strong style={{ color: '#e10308', fontSize: 15 }}>{formatMoney(groupTotal)}</strong>}
                                     {isOpen ? <ChevronDown size={19} /> : <ChevronRight size={19} />}
                                   </span>
                                 </button>

                                 {isOpen && (
                                   <div style={{ padding: '0 10px 10px', background: '#fafafa' }}>
                                     {isAdmin && (() => {
                                       const groupExtraTotal = group.items.reduce(
                                         (sum, item) => sum + getInstallationExtraTotal(item),
                                         0
                                       );
                                       const groupGrandTotal = groupTotal + groupExtraTotal;
                                       const summaryItems = [
                                         { label: 'TOTALI', value: groupGrandTotal },
                                         { label: 'INTERVENTI', value: groupTotal },
                                         { label: 'COSTI EXTRA', value: groupExtraTotal }
                                       ];
                                       return (
                                         <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 9, paddingTop: 10 }}>
                                           {summaryItems.map(summary => (
                                             <div key={summary.label} style={{ background: '#fff', border: '1px solid #eadede', borderRadius: 10, padding: '12px 13px' }}>
                                               <span style={{ display: 'block', color: '#777', fontSize: 11, fontWeight: 800, letterSpacing: '.04em' }}>{summary.label}</span>
                                               <strong style={{ display: 'block', color: '#e10308', fontSize: 19, marginTop: 5 }}>{formatMoney(summary.value)}</strong>
                                             </div>
                                           ))}
                                         </div>
                                       );
                                     })()}
                                     {group.items.map(item => {
                                       const compensation = isAdmin
                                         ? installationCompensations.find(row => row.installation_id === item.id)
                                         : null;

                                       return (
                                         <div key={item.id} className="installation-card" style={{ margin: '10px 0 0', boxShadow: 'none' }}>
                                           <strong>{item.customer_name || item.clients?.name || 'Cliente'}</strong>
                                           <p><FileText size={15} /> Ordine: {item.order_code || 'Non inserito'}</p>
                                           <p><Building2 size={15} /> {item.providers?.name || 'Provider non inserito'}</p>
                                           <p><ClipboardList size={15} /> {item.installation_type || 'Tipo non specificato'}</p>
                                           {item.antenna_placement && <p><MapPin size={15} /> Antenna: {item.antenna_placement}</p>}
                                           {item.installation_date && <p><CalendarClock size={15} /> Data: {formatDate(item.installation_date)}</p>}
                                           {isAdmin && (
                                             <p style={{ color: '#e10308', fontWeight: 800 }}>
                                               <Wallet size={15} /> Compenso: {compensation ? formatMoney(compensation.amount) : 'Non configurato'}
                                             </p>
                                           )}
                                           <span className="status">{({ pending: 'Da programmare', scheduled: 'Programmato', completed: 'Completato', cancelled: 'Annullato' })[item.status] || item.status}</span>
                                           {item.extra_details && <p style={{ marginTop: 10, color: '#5f5f5f' }}>{item.extra_details}</p>}
                                           <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                                             <button type="button" onClick={() => startEditInstallation(item)} disabled={saving} className="add-button"><Pencil size={16} /> Modifica</button>
                                             {isAdmin && <button type="button" onClick={() => deleteInstallation(item)} disabled={saving} className="add-button" style={{ background: '#b90006' }}><Trash2 size={16} /> Sposta nel Cestino</button>}
                                           </div>
                                         </div>
                                       );
                                     })}
                                   </div>
                                 )}
                               </section>
                             );
                           })}
                         </div>
                       </section>
                     );
                   })}
                 </>
               )}
             </>
           )}
{page === 'clients' && (
 <>
   <div className="toolbar" style={{ justifyContent: 'flex-end' }}>
     <button className="add-button" onClick={openNewClientForm}>
       <Plus size={19} /> Nuovo cliente
     </button>
   </div>

   {showClientForm && (
     <form onSubmit={saveClient} className="installation-card" style={{ marginBottom: 18 }}>
       <h3 style={{ marginTop: 0 }}>{editingClientId ? 'Modifica cliente' : 'Nuovo cliente'}</h3>

       <label style={labelStyle}>Nome e cognome / Ragione sociale *</label>
       <input
         style={inputStyle}
         value={clientName}
         onChange={e => setClientName(e.target.value)}
         placeholder="Nome cliente"
         required
       />

       <label style={labelStyle}>Numero di telefono</label>
       <input
         style={inputStyle}
         type="tel"
         autoComplete="tel"
         value={clientPhone}
         onChange={e => setClientPhone(e.target.value)}
         placeholder="Es. 333 1234567"
       />

       <label style={labelStyle}>Email</label>
       <input
         style={inputStyle}
         type="email"
         autoComplete="email"
         value={clientEmail}
         onChange={e => setClientEmail(e.target.value)}
         placeholder="nome@esempio.it"
       />

       <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
         <button type="submit" className="add-button" disabled={saving}>
           {saving ? 'Salvataggio...' : editingClientId ? 'Salva modifiche' : 'Salva cliente'}
         </button>
         <button type="button" className="back-button" onClick={() => setShowClientForm(false)} disabled={saving}>
           Annulla
         </button>
       </div>
     </form>
   )}

   {clients.map(c => (
     <div className="installation-card" key={c.id}>
       <strong>{c.name}</strong>
       {c.phone && (
         <p style={{ margin: '10px 0 0' }}>
           <a href={`tel:${c.phone}`} style={{ color: 'inherit', textDecoration: 'none' }}>Telefono: {c.phone}</a>
         </p>
       )}
       {c.email && (
         <p style={{ margin: '6px 0 0' }}>
           <a href={`mailto:${c.email}`} style={{ color: 'inherit', textDecoration: 'none' }}>Email: {c.email}</a>
         </p>
       )}
       <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
         <button
           type="button"
           onClick={() => openEditClientForm(c)}
           className="back-button"
         >
           <Pencil size={16} /> Modifica
         </button>
         {isAdmin && (
           <button
             type="button"
             onClick={() => deleteClient(c)}
             className="add-button"
             style={{ background: '#b90006' }}
           >
             <Trash2 size={16} /> Sposta nel Cestino
           </button>
         )}
       </div>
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
                       background: '#f5f5f6',
                       marginBottom: 14
                     }}>
                       <strong>Provider:</strong> {selectedContractProvider?.name || 'Non assegnato'}
                       <p style={{ marginBottom: 0, fontSize: 13, color: '#777777' }}>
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
                                 {t.name} - {formatMoney(t.amount)}
                               </option>
                             ))}
                           </select>

                           {selectedProviderContractTariffs.length === 0 && (
                             <p style={{ color: '#b90006' }}>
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
                           background: '#f5f5f6',
                           color: '#1e293b'
                         }}>
                           <strong>Compenso previsto:</strong>{' '}
                           {requiresOfferChoice
                             ? selectedOfferTariff
                               ? formatMoney(selectedOfferTariff.amount)
                               : "Seleziona l'offerta commerciale"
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
                     background: '#f5f5f6',
                     color: '#3f3f3f',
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
                     ? <p>Premi "Nuovo contratto" per iniziare.</p>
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
                             border: '1px solid #dedede',
                             borderRadius: 12,
                             background: isOpen ? '#fff0f0' : 'white',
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
                               background: '#e7e7e7',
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
           {page === 'trash' && isAdmin && (
 <div style={{ marginTop: 16 }}>
   <h2>Cestino</h2>

   <div className="installation-card">
 <h3>Contratti ({trashContracts.length})</h3>

 {trashContracts.length === 0 ? (
   <p>Nessun contratto nel Cestino.</p>
 ) : (
   trashContracts.map(contract => (
     <div key={contract.id} style={{
       padding: 12,
       borderBottom: '1px solid #e7e7e7'
     }}>
       <strong>
         {contract.first_name} {contract.last_name}
       </strong>

       <p>{contract.contract_type}</p>

       <button
         type="button"
         onClick={() => restoreContract(contract)}
         className="add-button"
       >
         Ripristina
       </button>

       <button
         type="button"
         onClick={() => permanentlyDeleteContract(contract)}
         disabled={saving}
         className="add-button"
         style={{ marginTop: 8, background: '#b90006' }}
       >
         Elimina definitivamente
       </button>
     </div>
   ))
 )}
</div>

   <div className="installation-card">
 <h3>Clienti ({trashClients.length})</h3>

 {trashClients.length === 0 ? (
   <p>Nessun cliente nel Cestino.</p>
 ) : (
   trashClients.map(client => (
     <div key={client.id} style={{
       padding: 12,
       borderBottom: '1px solid #e7e7e7'
     }}>
       <strong>{client.name}</strong>
       {client.phone && <p>Telefono: {client.phone}</p>}
       {client.email && <p>Email: {client.email}</p>}

       <br />

       <button
         type="button"
         onClick={() => restoreClient(client)}
         className="add-button"
       >
         Ripristina
       </button>

       <button
         type="button"
         onClick={() => permanentlyDeleteClient(client)}
         disabled={saving}
         className="add-button"
         style={{ marginTop: 8, background: '#b90006' }}
       >
         Elimina definitivamente
       </button>
     </div>
   ))
 )}
</div>

  <div className="installation-card">
 <h3>Interventi ({trashInstallations.length})</h3>

 {trashInstallations.length === 0 ? (
   <p>Nessun intervento nel Cestino.</p>
 ) : (
   trashInstallations.map(installation => (
     <div key={installation.id} style={{
       padding: 12,
       borderBottom: '1px solid #e7e7e7'
     }}>
       <strong>{installation.order_code || 'Ordine senza codice'} · {installation.customer_name || installation.clients?.name || 'Cliente non specificato'}</strong>

       <p>
         Cliente: {installation.clients?.name || 'Non specificato'}
       </p>

       <p>
         Data: {installation.installation_date || 'Non specificata'}
       </p>

       <button
         type="button"
         onClick={() => restoreInstallation(installation)}
         className="add-button"
       >
         Ripristina
       </button>

       <button
         type="button"
         onClick={() => permanentlyDeleteInstallation(installation)}
         disabled={saving}
         className="add-button"
         style={{ marginTop: 8, background: '#b90006' }}
       >
         Elimina definitivamente
       </button>
     </div>
   ))
 )}
</div>

   <div className="installation-card">
     <h3>Guasti</h3>
     <p>Sezione disponibile quando realizzeremo il modulo Guasti.</p>
   </div>
 </div>
)}

           
{page === 'finances' && isAdmin && (() => {
 const months = [
   'Gennaio', 'Febbraio', 'Marzo', 'Aprile',
   'Maggio', 'Giugno', 'Luglio', 'Agosto',
   'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
 ];

 const currentDate = new Date();
 const currentYear = Number(
   new Intl.DateTimeFormat('en', {
     timeZone: 'Europe/Rome',
     year: 'numeric'
   }).format(currentDate)
 );
 const currentMonth = Number(
   new Intl.DateTimeFormat('en', {
     timeZone: 'Europe/Rome',
     month: 'numeric'
   }).format(currentDate)
 );

 const monthlyData = months.map((month, index) => {
   const monthNumber = index + 1;
   const monthKey = `${financeYear}-${String(monthNumber).padStart(2, '0')}`;

   const monthContracts = contracts.filter(contract =>
     getCreationYearMonth(contract.created_at) === monthKey
   );

   const monthCompensations = contractCompensations.filter(item =>
     monthContracts.some(contract => contract.id === item.contract_id)
   );

   const monthInstallations = installations.filter(installation =>
     getCreationYearMonth(installation.installation_date || installation.created_at) === monthKey
   );

   const monthInstallationCompensations = installationCompensations.filter(item =>
     monthInstallations.some(installation => installation.id === item.installation_id)
   );

   const contractTotal = monthCompensations.reduce(
     (sum, item) => sum + Number(item.amount || 0),
     0
   );

   const installationTotal = monthInstallationCompensations.reduce(
     (sum, item) => sum + Number(item.amount || 0),
     0
   );

   return {
     month,
     monthNumber,
     contracts: monthContracts,
     compensations: monthCompensations,
     installations: monthInstallations,
     installationCompensations: monthInstallationCompensations,
     contractTotal,
     installationTotal,
     total: contractTotal + installationTotal,
     count: monthContracts.length,
     installationCount: monthInstallations.length
   };
 });

 const selectedMonthData = monthlyData.find(
   item => item.monthNumber === selectedFinanceMonth
 );

 const selectedContracts = selectedMonthData?.contracts || [];
 const selectedMonthCompensations = selectedMonthData?.compensations || [];
 const selectedMonthInstallations = selectedMonthData?.installations || [];
 const selectedMonthInstallationCompensations = selectedMonthData?.installationCompensations || [];
 const selectedContractTotal = selectedMonthData?.contractTotal || 0;
 const selectedInstallationTotal = selectedMonthData?.installationTotal || 0;
 const selectedMonthTotal = selectedContractTotal + selectedInstallationTotal;

 const selectedMonthCompensated = selectedContracts.filter(contract =>
   selectedMonthCompensations.some(
     item => item.contract_id === contract.id
   )
 ).length;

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

 const isCurrentMonth =
   financeYear === currentYear &&
   selectedFinanceMonth === currentMonth;

 return (
   <div style={{ paddingBottom: 25 }}>

     {/* INTESTAZIONE E ANNO */}
     <section style={{
       display: 'flex',
       justifyContent: 'space-between',
       alignItems: 'center',
       marginBottom: 20,
       gap: 12
     }}>
       <div>
         <div style={{
           color: '#777777',
           fontSize: 12,
           fontWeight: 800,
           letterSpacing: 1
         }}>
           DASHBOARD FINANZIARIA
         </div>
         <div style={{
           fontSize: 24,
           fontWeight: 800,
           color: '#242424',
           marginTop: 4
         }}>
           I tuoi compensi
         </div>
       </div>

       <div style={{
         display: 'flex',
         alignItems: 'center',
         gap: 8,
         background: 'white',
         border: '1px solid #e7e7e7',
         padding: 5,
         borderRadius: 12
       }}>
         <button
           type="button"
           onClick={() => {
             setFinanceYear(year => year - 1);
             setOpenFinanceProvider(null);
           }}
           style={yearButtonStyle}
         >
           <ArrowLeft size={17} />
         </button>

         <strong style={{
           minWidth: 48,
           textAlign: 'center',
           fontSize: 17,
           color: '#242424'
         }}>
           {financeYear}
         </strong>

         <button
           type="button"
           onClick={() => {
             setFinanceYear(year => year + 1);
             setOpenFinanceProvider(null);
           }}
           style={yearButtonStyle}
         >
           <ChevronRight size={17} />
         </button>
       </div>
     </section>

     {/* CARD PRINCIPALE */}
     <section style={{
       position: 'relative',
       overflow: 'hidden',
       padding: 25,
       borderRadius: 22,
       background: 'linear-gradient(135deg, #b90006 0%, #d00008 55%, #e10308 100%)',
       color: 'white',
       marginBottom: 20,
       boxShadow: '0 12px 30px rgba(5, 150, 105, 0.18)'
     }}>
       <div style={{
         position: 'absolute',
         width: 190,
         height: 190,
         borderRadius: '50%',
         background: 'rgba(255,255,255,0.07)',
         right: -65,
         top: -75
       }} />

       <div style={{
         position: 'relative',
         zIndex: 1
       }}>
         <div style={{
           display: 'flex',
           alignItems: 'center',
           gap: 8,
           fontSize: 13,
           fontWeight: 700,
           color: '#ffe5e5'
         }}>
           <Wallet size={18} />
           {isCurrentMonth ? 'INCASSI DEL MESE CORRENTE' : 'RIEPILOGO DEL MESE'}
         </div>

         <div style={{
           fontSize: 15,
           color: '#ffe5e5',
           marginTop: 12
         }}>
           {selectedMonthData?.month} {financeYear}
         </div>

         <div style={{
           fontSize: 'clamp(32px, 7vw, 46px)',
           fontWeight: 900,
           letterSpacing: -1.5,
           marginTop: 5,
           lineHeight: 1.2
         }}>
           {formatMoney(selectedMonthTotal)}
         </div>

         <div style={{
           display: 'grid',
           gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
           gap: 12,
           marginTop: 24,
           paddingTop: 17,
           borderTop: '1px solid rgba(255,255,255,0.2)'
         }}>
           <div>
             <div style={{ fontSize: 19, fontWeight: 800, overflowWrap: 'anywhere' }}>
               {formatMoney(selectedContractTotal)}
             </div>
             <div style={{ fontSize: 11, color: '#ffe5e5', marginTop: 4 }}>
               Compensi contratti
             </div>
           </div>

           <div>
             <div style={{ fontSize: 19, fontWeight: 800, overflowWrap: 'anywhere' }}>
               {formatMoney(selectedInstallationTotal)}
             </div>
             <div style={{ fontSize: 11, color: '#ffe5e5', marginTop: 4 }}>
               Compensi interventi
             </div>
           </div>

           <div>
             <div style={{ fontSize: 19, fontWeight: 800, overflowWrap: 'anywhere' }}>
               {formatMoney(selectedMonthTotal)}
             </div>
             <div style={{ fontSize: 11, color: '#ffe5e5', marginTop: 4 }}>
               Compensi totali
             </div>
           </div>
         </div>
       </div>
     </section>

     {/* SELETTORE MESI */}
     <section style={{ marginBottom: 24 }}>
       <div style={{
         display: 'flex',
         justifyContent: 'space-between',
         alignItems: 'center',
         marginBottom: 12
       }}>
         <h3 style={{
           margin: 0,
           fontSize: 17,
           color: '#242424'
         }}>
           Andamento mensile
         </h3>
         <span style={{
           fontSize: 12,
           color: '#777777'
         }}>
           Seleziona un mese
         </span>
       </div>

       <div style={{
         display: 'grid',
         gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
         gap: 9
       }}>
         {monthlyData.map(item => {
           const isSelected =
             selectedFinanceMonth === item.monthNumber;

           const isActualMonth =
             financeYear === currentYear &&
             item.monthNumber === currentMonth;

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
                 padding: '13px 11px',
                 borderRadius: 13,
                 border: isSelected
                   ? '2px solid #e10308'
                   : '1px solid #e7e7e7',
                 background: isSelected ? '#fff0f0' : 'white',
                 cursor: 'pointer',
                 minWidth: 0,
                 boxShadow: isSelected
                   ? '0 3px 12px rgba(5,150,105,0.10)'
                   : 'none'
               }}
             >
               <div style={{
                 display: 'flex',
                 justifyContent: 'space-between',
                 alignItems: 'center',
                 gap: 3
               }}>
                 <strong style={{
                   fontSize: 13,
                   color: isSelected ? '#d00008' : '#3f3f3f'
                 }}>
                   {item.month.slice(0, 3)}
                 </strong>

                 {isActualMonth && (
                   <span style={{
                     width: 7,
                     height: 7,
                     borderRadius: 10,
                     background: '#e10308',
                     flexShrink: 0
                   }} />
                 )}
               </div>

               <div style={{
                 fontSize: 14,
                 fontWeight: 800,
                 color: item.total > 0 ? '#e10308' : '#777777',
                 marginTop: 9,
                 overflowWrap: 'anywhere'
               }}>
                 {formatMoney(item.total)}
               </div>

               <div style={{
                 fontSize: 11,
                 color: '#94a3b8',
                 marginTop: 5
               }}>
                 {item.count} contratti · {item.installationCount} interventi
               </div>
             </button>
           );
         })}
       </div>
     </section>

     {/* DETTAGLIO PROVIDER */}
     <section>
       <div style={{
         display: 'flex',
         justifyContent: 'space-between',
         alignItems: 'center',
         marginBottom: 13
       }}>
         <h3 style={{
           margin: 0,
           fontSize: 18,
           color: '#242424'
         }}>
           Compensi contratti per provider
         </h3>
         <span style={{
           fontSize: 12,
           color: '#777777'
         }}>
           {providerGroups.length} provider
         </span>
       </div>

       {selectedContracts.length === 0 ? (
         <div style={{
           textAlign: 'center',
           padding: '35px 20px',
           borderRadius: 18,
           background: 'white',
           border: '1px solid #e7e7e7'
         }}>
           <div style={{
             width: 55,
             height: 55,
             borderRadius: 17,
             background: '#fff0f0',
             color: '#e10308',
             display: 'flex',
             alignItems: 'center',
             justifyContent: 'center',
             margin: '0 auto 13px'
           }}>
             <Wallet size={27} />
           </div>
           <strong style={{ color: '#3f3f3f' }}>
             Nessun contratto questo mese
           </strong>
           <p style={{
             color: '#94a3b8',
             fontSize: 13,
             marginBottom: 0
           }}>
             Qui compariranno i compensi dei contratti inseriti.
           </p>
         </div>
       ) : (
         providerGroups.map(group => {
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

           const isOpen = openFinanceProvider === `contracts:${group.id}`;

           return (
             <section key={group.id} style={{
               background: 'white',
               border: isOpen
                 ? '1px solid #a7f3d0'
                 : '1px solid #e7e7e7',
               borderRadius: 16,
               marginBottom: 11,
               overflow: 'hidden',
               boxShadow: '0 3px 12px rgba(15,23,42,0.035)'
             }}>
               <button
                 type="button"
                 onClick={() =>
                   setOpenFinanceProvider(isOpen ? null : `contracts:${group.id}`)
                 }
                 style={{
                   width: '100%',
                   display: 'flex',
                   alignItems: 'center',
                   justifyContent: 'space-between',
                   gap: 12,
                   padding: 17,
                   border: 0,
                   background: isOpen ? '#fff0f0' : 'white',
                   cursor: 'pointer',
                   textAlign: 'left'
                 }}
               >
                 <span style={{
                   display: 'flex',
                   alignItems: 'center',
                   gap: 12,
                   minWidth: 0
                 }}>
                   <span style={{
                     width: 43,
                     height: 43,
                     flexShrink: 0,
                     borderRadius: 13,
                     background: '#fff0f0',
                     color: '#e10308',
                     display: 'flex',
                     alignItems: 'center',
                     justifyContent: 'center'
                   }}>
                     <Building2 size={21} />
                   </span>

                   <span style={{ minWidth: 0 }}>
                     <strong style={{
                       display: 'block',
                       fontSize: 15,
                       color: '#1e293b'
                     }}>
                       {group.name}
                     </strong>
                     <span style={{
                       display: 'block',
                       fontSize: 12,
                       color: '#94a3b8',
                       marginTop: 4
                     }}>
                       {group.items.length} contratti · {groupCompensated} con compenso
                     </span>
                   </span>
                 </span>

                 <span style={{
                   textAlign: 'right',
                   flexShrink: 0
                 }}>
                   <strong style={{
                     display: 'block',
                     fontSize: 16,
                     color: '#e10308'
                   }}>
                     {formatMoney(groupTotal)}
                   </strong>
                   <span style={{
                     display: 'flex',
                     justifyContent: 'flex-end',
                     color: '#94a3b8',
                     marginTop: 5
                   }}>
                     {isOpen
                       ? <ChevronDown size={18} />
                       : <ChevronRight size={18} />
                     }
                   </span>
                 </span>
               </button>

               {isOpen && (
                 <div style={{
                   padding: '0 13px 13px',
                   background: '#f8fafc'
                 }}>
                   {group.items.map(contract => {
                     const compensation = selectedMonthCompensations.find(
                       item => item.contract_id === contract.id
                     );

                     return (
                       <div
                         key={contract.id}
                         style={{
                           padding: 14,
                           marginTop: 9,
                           borderRadius: 12,
                           background: 'white',
                           border: '1px solid #e7e7e7'
                         }}
                       >
                         <strong style={{
                           display: 'block',
                           fontSize: 15,
                           color: '#1e293b'
                         }}>
                           {contract.first_name} {contract.last_name}
                         </strong>

                         <div style={{
                           display: 'flex',
                           flexWrap: 'wrap',
                           gap: 12,
                           marginTop: 9,
                           color: '#777777',
                           fontSize: 12
                         }}>
                           <span>
                             <FileText size={13} style={{
                               verticalAlign: 'middle',
                               marginRight: 4
                             }} />
                             {contract.contract_type}
                           </span>
                           <span>
                             <CalendarClock size={13} style={{
                               verticalAlign: 'middle',
                               marginRight: 4
                             }} />
                             {contract.created_at
                               ? new Date(contract.created_at).toLocaleDateString('it-IT', {
                                   timeZone: 'Europe/Rome'
                                 })
                               : 'Data non disponibile'}
                           </span>
                         </div>

                         <div style={{
                           display: 'flex',
                           justifyContent: 'space-between',
                           alignItems: 'center',
                           gap: 10,
                           marginTop: 13,
                           paddingTop: 11,
                           borderTop: '1px solid #f5f5f6'
                         }}>
                           <span style={{
                             color: '#777777',
                             fontSize: 13
                           }}>
                             Compenso
                           </span>
                           <strong style={{
                             color: compensation ? '#e10308' : '#b90006',
                             fontSize: 16
                           }}>
                             {compensation
                               ? formatMoney(compensation.amount)
                               : 'Non configurato'}
                           </strong>
                         </div>
                       </div>
                     );
                   })}
                 </div>
               )}
             </section>
           );
         })
       )}
     </section>

     {/* DETTAGLIO COMPENSI INTERVENTI */}
     <section style={{ marginTop: 28 }}>
       <div style={{
         display: 'flex',
         justifyContent: 'space-between',
         alignItems: 'center',
         marginBottom: 13
       }}>
         <h3 style={{ margin: 0, fontSize: 18, color: '#242424' }}>
           Compensi interventi per provider
         </h3>
         <span style={{ fontSize: 12, color: '#777777' }}>
           {selectedMonthInstallations.length} interventi
         </span>
       </div>

       {selectedMonthInstallations.length === 0 ? (
         <div style={{
           textAlign: 'center',
           padding: '30px 20px',
           borderRadius: 18,
           background: 'white',
           border: '1px solid #e7e7e7'
         }}>
           <div style={{
             width: 55,
             height: 55,
             borderRadius: 17,
             background: '#fff0f0',
             color: '#e10308',
             display: 'flex',
             alignItems: 'center',
             justifyContent: 'center',
             margin: '0 auto 13px'
           }}>
             <ClipboardList size={27} />
           </div>
           <strong style={{ color: '#3f3f3f' }}>Nessun intervento questo mese</strong>
           <p style={{ color: '#94a3b8', fontSize: 13, marginBottom: 0 }}>
             Qui compariranno i compensi degli interventi eseguiti.
           </p>
         </div>
       ) : (
         [
           ...providers.map(provider => ({
             id: provider.id,
             name: provider.name,
             items: selectedMonthInstallations.filter(item => item.provider_id === provider.id)
           })),
           {
             id: 'unassigned',
             name: 'Provider non assegnato',
             items: selectedMonthInstallations.filter(item => !item.provider_id)
           }
         ].filter(group => group.items.length > 0).map(group => {
           const groupTotal = group.items.reduce((total, installation) => {
             const compensation = selectedMonthInstallationCompensations.find(
               item => item.installation_id === installation.id
             );
             return total + Number(compensation?.amount || 0);
           }, 0);

           const groupCompensated = group.items.filter(installation =>
             selectedMonthInstallationCompensations.some(
               item => item.installation_id === installation.id
             )
           ).length;

           const groupKey = `installations:${group.id}`;
           const isOpen = openFinanceProvider === groupKey;

           return (
             <section key={groupKey} style={{
               background: 'white',
               border: isOpen ? '1px solid #f3b4b6' : '1px solid #e7e7e7',
               borderRadius: 16,
               marginBottom: 11,
               overflow: 'hidden',
               boxShadow: '0 3px 12px rgba(15,23,42,0.035)'
             }}>
               <button
                 type="button"
                 onClick={() => setOpenFinanceProvider(isOpen ? null : groupKey)}
                 style={{
                   width: '100%',
                   display: 'flex',
                   alignItems: 'center',
                   justifyContent: 'space-between',
                   gap: 12,
                   padding: 17,
                   border: 0,
                   background: isOpen ? '#fff0f0' : 'white',
                   cursor: 'pointer',
                   textAlign: 'left'
                 }}
               >
                 <span style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                   <span style={{
                     width: 43,
                     height: 43,
                     flexShrink: 0,
                     borderRadius: 13,
                     background: '#fff0f0',
                     color: '#e10308',
                     display: 'flex',
                     alignItems: 'center',
                     justifyContent: 'center'
                   }}>
                     <Building2 size={21} />
                   </span>
                   <span style={{ minWidth: 0 }}>
                     <strong style={{ display: 'block', fontSize: 15, color: '#1e293b' }}>
                       {group.name}
                     </strong>
                     <span style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                       {group.items.length} {group.items.length === 1 ? 'intervento' : 'interventi'} · {groupCompensated} con compenso
                     </span>
                   </span>
                 </span>
                 <span style={{ textAlign: 'right', flexShrink: 0 }}>
                   <strong style={{ display: 'block', fontSize: 16, color: '#e10308' }}>
                     {formatMoney(groupTotal)}
                   </strong>
                   <span style={{ display: 'flex', justifyContent: 'flex-end', color: '#94a3b8', marginTop: 5 }}>
                     {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                   </span>
                 </span>
               </button>

               {isOpen && (
                 <div style={{ padding: '0 13px 13px', background: '#f8fafc' }}>
                   {group.items
                     .slice()
                     .sort((a, b) => new Date(b.installation_date || b.created_at || 0) - new Date(a.installation_date || a.created_at || 0))
                     .map(installation => {
                       const compensation = selectedMonthInstallationCompensations.find(
                         item => item.installation_id === installation.id
                       );

                       return (
                         <div key={installation.id} style={{
                           padding: 14,
                           marginTop: 9,
                           borderRadius: 12,
                           background: 'white',
                           border: '1px solid #e7e7e7'
                         }}>
                           <strong style={{ display: 'block', fontSize: 15, color: '#1e293b' }}>
                             {installation.customer_name || installation.clients?.name || 'Cliente'}
                           </strong>
                           <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 9, color: '#777777', fontSize: 12 }}>
                             <span>
                               <FileText size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                               Ordine: {installation.order_code || 'Non inserito'}
                             </span>
                             <span>
                               <ClipboardList size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                               {installation.installation_type || 'Tipo non specificato'}
                             </span>
                             <span>
                               <CalendarClock size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                               {installation.installation_date
                                 ? new Date(`${installation.installation_date}T12:00:00`).toLocaleDateString('it-IT')
                                 : 'Data non disponibile'}
                             </span>
                           </div>
                           <div style={{
                             display: 'flex',
                             justifyContent: 'space-between',
                             alignItems: 'center',
                             gap: 10,
                             marginTop: 13,
                             paddingTop: 11,
                             borderTop: '1px solid #f5f5f6'
                           }}>
                             <span style={{ color: '#777777', fontSize: 13 }}>Compenso</span>
                             <strong style={{ color: compensation ? '#e10308' : '#b90006', fontSize: 16 }}>
                               {compensation ? formatMoney(compensation.amount) : 'Non configurato'}
                             </strong>
                           </div>
                         </div>
                       );
                     })}
                 </div>
               )}
             </section>
           );
         })
       )}
     </section>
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
             <>
               <div className="installation-card">
                 <strong>Account</strong>
                 <p>{isAdmin ? (profile?.email || user.email) : (profile?.username || 'Dipendente')}</p>
                 <p>Ruolo: {isAdmin ? 'Amministratore' : 'Dipendente'}</p>
                 <button className="add-button" onClick={logout}>
                   <LogOut size={18} /> Esci
                 </button>
               </div>

               {isAdmin && (
                 <section style={{ marginTop: 22 }}>
                   <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                     <div>
                       <h2 style={{ margin: 0 }}>Gestione dipendenti</h2>
                       <p style={{ color: '#777', margin: '5px 0 0' }}>Crea gli accessi e reimposta le password.</p>
                     </div>
                     <button className="add-button" disabled={employeeBusy} onClick={() => manageEmployee('create_employee')}>
                       <UserPlus size={18} /> Nuovo dipendente
                     </button>
                   </div>
                   {employees.length === 0 ? (
                     <div className="notice">Nessun dipendente registrato.</div>
                   ) : (
                     <div style={{ display: 'grid', gap: 10 }}>
                       {employees.map(employee => (
                         <div className="installation-card" key={employee.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                           <div>
                             <strong>{employee.full_name || 'Nome non disponibile'}</strong>
                             <p style={{ margin: '5px 0 0', color: '#777' }}>Username: {employee.username || 'Non impostato'}</p>
                           </div>
                           <button className="add-button" disabled={employeeBusy} onClick={() => manageEmployee('reset_password', employee)}>
                             <KeyRound size={16} /> Reimposta password
                           </button>
                         </div>
                       ))}
                     </div>
                   )}
                 </section>
               )}
             </>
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
 background: '#f5f5f6',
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
 border: '1px solid #dedede',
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
 background: '#e10308',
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
 border: '1px solid #dedede',
 borderRadius: 8,
 background: 'white',
 color: '#3f3f3f',
 fontWeight: 600,
 cursor: 'pointer'
};

const yearButtonStyle = {
 width: 42,
 height: 42,
 display: 'flex',
 alignItems: 'center',
 justifyContent: 'center',
 border: '1px solid #dedede',
 borderRadius: 9,
 background: 'white',
 color: '#3f3f3f',
 cursor: 'pointer'
};
