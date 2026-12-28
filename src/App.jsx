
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
 .select('id, name')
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
         { name: 'Guasto OK', amount: 60 }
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
 .select('id, name, deleted_at')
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
       :root { color-scheme: light; }
       * { box-sizing: border-box; }
       body { margin: 0; background: #f5f5f6; color: #242424; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
       .app { min-height: 100vh; background: #f5f5f6; color: #242424; }
       .header { min-height: 82px; padding: 12px clamp(16px, 4vw, 56px); display:flex; align-items:center; justify-content:space-between; gap:18px; background:#e10308; color:#fff; box-shadow:0 4px 18px rgba(120,0,0,.16); }
       .brand-lockup { display:flex; align-items:center; gap:18px; min-width:0; }
       .company-logo { display:block; width: clamp(130px, 17vw, 205px); height:auto; max-height:68px; object-fit:contain; }
       .brand-copy { border-left:1px solid rgba(255,255,255,.42); padding-left:17px; }
       .brand { color:#fff !important; font-size:clamp(17px,2vw,22px); font-weight:900; letter-spacing:.08em; }
       .subtitle { color:rgba(255,255,255,.88) !important; font-size:11px; font-weight:700; letter-spacing:.13em; margin-top:4px; }
       .main { width:min(1200px, calc(100% - 32px)); margin:0 auto; padding:30px 0 42px; }
       .welcome { background:linear-gradient(135deg,#fff 0%,#fff 72%,#fff4f4 100%); border:1px solid #f0d7d8; border-left:5px solid #e10308; border-radius:20px; padding:25px 28px; margin-bottom:26px; box-shadow:0 8px 26px rgba(30,20,20,.045); }
       .welcome h1 { color:#252525; margin:7px 0; font-size:clamp(26px,4vw,36px); }
       .welcome p,.eyebrow { color:#777; }
       .section-title { color:#292929; font-size:18px; font-weight:800; margin:22px 0 14px; }
       .menu-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:15px; }
       .menu-card { display:flex; align-items:center; gap:14px; width:100%; min-height:88px; padding:17px; text-align:left; border:1px solid #e8e8e8; border-radius:17px; background:#fff; color:#292929; box-shadow:0 5px 18px rgba(20,20,20,.045); cursor:pointer; transition:transform .16s ease, box-shadow .16s ease, border-color .16s ease; }
       .menu-card:hover { transform:translateY(-2px); border-color:#efb5b7; box-shadow:0 9px 22px rgba(140,0,0,.09); }
       .menu-icon { flex:0 0 48px; width:48px; height:48px; display:grid; place-items:center; border-radius:14px; background:#e10308 !important; }
       .menu-label { flex:1; font-weight:750; font-size:15px; }
       .menu-arrow { color:#e10308; font-size:22px; font-weight:800; }
       .summary { margin-top:22px; padding:22px 24px; border-radius:18px; background:#fff; border:1px solid #eee; box-shadow:0 5px 18px rgba(20,20,20,.04); }
       .summary-label { color:#e10308; font-size:12px; font-weight:900; letter-spacing:.12em; }
       .summary-number { color:#222; font-size:34px; font-weight:900; margin-top:6px; }
       .summary-text { color:#777; }
       .back-button,.add-button,button[type="submit"] { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:0; border-radius:11px; padding:11px 16px; background:#e10308; color:#fff; font-weight:750; cursor:pointer; box-shadow:0 4px 10px rgba(225,3,8,.13); }
       .back-button { background:#fff; color:#b90006; border:1px solid #f0c7c8; box-shadow:none; margin-bottom:16px; }
       .add-button:hover,button[type="submit"]:hover { background:#bd0006 !important; }
       button:disabled { opacity:.58; cursor:not-allowed; }
       .installation-card,.empty { background:#fff !important; border:1px solid #e9e9e9 !important; border-radius:17px !important; padding:19px !important; margin:14px 0; box-shadow:0 5px 18px rgba(20,20,20,.045); color:#292929; }
       .installation-card strong { color:#292929; }
       .installation-card p { color:#666; }
       .toolbar { display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin:16px 0; }
       .search-box { flex:1; min-width:220px; display:flex; align-items:center; gap:9px; background:#fff; border:1px solid #e2e2e2; border-radius:12px; padding:0 13px; }
       .search-box input { flex:1; min-width:0; border:0; outline:0; padding:13px 0; background:transparent; color:#222; }
       input,select,textarea { accent-color:#e10308; }
       input:focus,select:focus,textarea:focus { outline:2px solid rgba(225,3,8,.18); border-color:#e10308 !important; }
       .status { display:inline-flex; padding:6px 10px; border-radius:999px; background:#fff0f0; color:#b90006; font-size:12px; font-weight:800; }
       .empty { text-align:center; color:#777; padding:35px 20px !important; }
       footer { color:#888; text-align:center; padding:20px 12px; font-size:12px; }
       @media(max-width:600px) {
         .header { min-height:70px; padding:10px 14px; }
         .company-logo { width:104px; }
         .brand-copy { padding-left:10px; }
         .brand { font-size:14px; }
         .subtitle { font-size:9px; }
         .main { width:calc(100% - 24px); padding-top:20px; }
         .menu-grid { grid-template-columns:1fr; }
         .menu-card { min-height:76px; }
       }

       /* Modern visual refresh: mantiene invariati componenti e logica applicativa. */
       body { background:#f7f7f8; color:#202124; }
       .app { background:#f7f7f8; }
       .header {
         position:sticky; top:0; z-index:20; min-height:86px;
         padding:12px clamp(16px,4vw,56px); background:rgba(255,255,255,.96);
         color:#242424; border-bottom:1px solid #ececec;
         box-shadow:0 5px 24px rgba(20,20,20,.055); backdrop-filter:blur(14px);
       }
       .brand-lockup { gap:20px; min-width:0; }
       /* Il logo PNG contiene il marchio bianco su trasparenza: serve uno sfondo rosso. */
       .company-logo {
         display:block; flex:0 0 auto; width:clamp(150px,17vw,205px);
         height:64px; max-height:64px; padding:5px 8px;
         object-fit:contain; background:#e10308; border-radius:10px;
       }
       .brand-copy { border-left:1px solid #e8e8e8; padding-left:17px; }
       .brand { color:#e10308 !important; letter-spacing:.075em; }
       .subtitle { color:#777 !important; letter-spacing:.15em; }
       .header button {
         width:44px; height:44px; display:grid; place-items:center;
         border-radius:13px; background:#fff4f4 !important; color:#e10308;
         border:1px solid #f5d6d7; transition:all .18s ease;
       }
       .header button:hover { background:#e10308 !important; color:#fff; transform:translateY(-1px); }
       .main { width:min(1220px,calc(100% - 40px)); padding:34px 0 52px; }
       .welcome {
         position:relative; overflow:hidden; padding:30px clamp(22px,4vw,36px);
         border:1px solid #f0dddd; border-left:5px solid #e10308; border-radius:22px;
         background:linear-gradient(115deg,#fff 0%,#fff 70%,#fff5f5 100%);
         box-shadow:0 10px 30px rgba(30,20,20,.045);
       }
       .welcome h1 { font-size:clamp(28px,4vw,38px); letter-spacing:-.04em; font-weight:850; }
       .welcome p { margin-bottom:0; font-size:15px; }
       .eyebrow,.summary-label { letter-spacing:.14em; font-size:11px; font-weight:850; }
       .section-title { margin:28px 0 16px; font-size:18px; letter-spacing:-.01em; }
       .menu-grid { grid-template-columns:repeat(auto-fit,minmax(225px,1fr)); gap:16px; }
       .menu-card {
         min-height:96px; padding:19px; border:1px solid #ededed; border-radius:19px;
         box-shadow:0 7px 22px rgba(20,20,20,.045); background:#fff;
       }
       .menu-card:hover { transform:translateY(-3px); border-color:#efbfc0; box-shadow:0 13px 28px rgba(120,0,0,.085); }
       .menu-icon { width:52px; height:52px; flex-basis:52px; border-radius:16px; box-shadow:0 5px 12px rgba(225,3,8,.16); }
       .menu-label { font-size:15px; letter-spacing:-.01em; }
       .menu-arrow { font-size:25px; font-weight:500; }
       .summary { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin-top:24px; padding:22px 25px; border-radius:19px; }
       .summary-number { font-size:36px; letter-spacing:-.04em; }
       .back-button { min-height:42px; border-radius:12px; padding:10px 15px; transition:all .18s ease; }
       .back-button:hover { background:#fff4f4; border-color:#e10308; }
       .add-button,button[type="submit"] { min-height:43px; border-radius:12px; padding:11px 17px; transition:transform .16s ease,background .16s ease,box-shadow .16s ease; }
       .add-button:hover,button[type="submit"]:hover { transform:translateY(-1px); box-shadow:0 7px 16px rgba(225,3,8,.2); }
       .installation-card,.empty {
         border-radius:18px !important; padding:21px !important;
         box-shadow:0 7px 22px rgba(20,20,20,.045); margin:14px 0;
       }
       .installation-card strong { letter-spacing:-.01em; }
       .installation-card p { line-height:1.55; }
       .toolbar { gap:13px; margin:18px 0; }
       .search-box { min-height:47px; border-radius:13px; box-shadow:0 3px 12px rgba(20,20,20,.025); }
       .search-box:focus-within { border-color:#e10308; box-shadow:0 0 0 3px rgba(225,3,8,.08); }
       .search-box input { font-size:14px; }
       .status { padding:7px 11px; letter-spacing:.01em; }
       .empty { padding:42px 22px !important; }
       input,select,textarea { border-radius:11px !important; }
       input:focus,select:focus,textarea:focus { outline:3px solid rgba(225,3,8,.10); }
       footer { padding:24px 12px; color:#9a9a9a; letter-spacing:.04em; }
       @media(max-width:700px) {
         .header { min-height:72px; padding:9px 13px; }
         .brand-lockup { gap:11px; }
         .company-logo { width:112px; height:44px; max-height:44px; padding:4px 6px; }
         .brand-copy { padding-left:10px; }
         .brand { font-size:13px; }
         .subtitle { font-size:8px; }
         .main { width:calc(100% - 24px); padding:20px 0 34px; }
         .welcome { padding:22px 19px; border-radius:18px; }
         .menu-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
         .menu-card { min-height:90px; padding:13px 11px; gap:10px; border-radius:15px; }
         .menu-icon { width:42px; height:42px; flex-basis:42px; border-radius:13px; }
         .menu-icon svg { width:22px; height:22px; }
         .menu-label { font-size:13px; }
         .menu-arrow { font-size:20px; }
         .summary { padding:18px; }
       }
       @media(max-width:390px) {
         .menu-grid { grid-template-columns:1fr; }
         .menu-card { min-height:76px; }
       }

       /* REDESIGN COMPLETO UI — solo presentazione, nessuna modifica alla logica. */
       :root { --brand-red:#e10308; --brand-red-dark:#b90006; --page-bg:#f4f5f7; --card-border:#e7e8eb; --ink:#20242b; --muted:#707782; }
       html, body, #root { min-height:100%; }
       body { background:var(--page-bg) !important; color:var(--ink) !important; }
       .app { background:linear-gradient(180deg,#fff 0,#f4f5f7 230px) !important; min-height:100vh; }
       .header { min-height:92px !important; padding:14px clamp(18px,5vw,72px) !important; display:flex !important; background:#fff !important; border-bottom:1px solid #e9eaed !important; box-shadow:0 6px 24px rgba(25,30,40,.07) !important; }
       .brand-lockup { gap:22px !important; }
       .company-logo { width:210px !important; height:66px !important; max-height:66px !important; padding:5px 9px !important; border-radius:12px !important; background:var(--brand-red) !important; box-shadow:0 5px 14px rgba(225,3,8,.18) !important; }
       .brand-copy { border-left:0 !important; padding-left:0 !important; }
       .brand { color:var(--brand-red) !important; font-size:clamp(18px,2vw,24px) !important; font-weight:900 !important; letter-spacing:.075em !important; }
       .subtitle { color:#7c828c !important; font-size:10px !important; font-weight:800 !important; letter-spacing:.18em !important; }
       .header button { width:46px !important; height:46px !important; display:grid !important; place-items:center !important; background:#fff1f1 !important; color:var(--brand-red) !important; border:1px solid #f4d0d1 !important; border-radius:14px !important; }
       .main { width:min(1280px,calc(100% - 48px)) !important; padding:38px 0 58px !important; }
       .welcome { padding:34px clamp(24px,4vw,44px) !important; margin-bottom:34px !important; border:1px solid #f0d7d8 !important; border-left:6px solid var(--brand-red) !important; border-radius:24px !important; background:linear-gradient(115deg,#fff 0%,#fff 62%,#fff0f0 100%) !important; box-shadow:0 12px 34px rgba(30,35,45,.065) !important; }
       .welcome h1 { margin:9px 0 7px !important; color:#20242b !important; font-size:clamp(30px,4vw,42px) !important; line-height:1.12 !important; font-weight:900 !important; letter-spacing:-.045em !important; }
       .welcome p { color:#68707b !important; font-size:16px !important; }
       .eyebrow { color:var(--brand-red) !important; font-size:11px !important; font-weight:900 !important; letter-spacing:.17em !important; }
       .section-title { margin:32px 0 18px !important; color:#242932 !important; font-size:20px !important; font-weight:900 !important; letter-spacing:-.025em !important; }
       .menu-grid { grid-template-columns:repeat(auto-fit,minmax(245px,1fr)) !important; gap:18px !important; }
       .menu-card { min-height:112px !important; padding:22px !important; display:flex !important; align-items:center !important; gap:17px !important; background:#fff !important; color:#252a32 !important; border:1px solid var(--card-border) !important; border-radius:21px !important; box-shadow:0 8px 24px rgba(30,35,45,.055) !important; transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease !important; }
       .menu-card:hover { transform:translateY(-4px) !important; border-color:#efbfc0 !important; box-shadow:0 16px 34px rgba(80,20,25,.10) !important; }
       .menu-icon { flex:0 0 58px !important; width:58px !important; height:58px !important; display:grid !important; place-items:center !important; border-radius:18px !important; background:var(--brand-red) !important; box-shadow:0 7px 16px rgba(225,3,8,.20) !important; }
       .menu-icon svg { width:27px !important; height:27px !important; }
       .menu-label { color:#252a32 !important; font-size:16px !important; font-weight:850 !important; line-height:1.25 !important; }
       .menu-arrow { margin-left:auto !important; color:var(--brand-red) !important; font-size:25px !important; font-weight:500 !important; }
       .summary { margin-top:30px !important; padding:24px 28px !important; display:flex !important; align-items:center !important; justify-content:space-between !important; gap:14px !important; background:#fff !important; border:1px solid var(--card-border) !important; border-radius:21px !important; box-shadow:0 8px 24px rgba(30,35,45,.05) !important; }
       .summary-label { color:var(--brand-red) !important; font-size:11px !important; font-weight:900 !important; letter-spacing:.16em !important; }
       .summary-number { color:#20242b !important; font-size:38px !important; font-weight:950 !important; }
       .summary-text { color:#727985 !important; font-size:14px !important; }
       .main > h1 { margin:20px 0 22px !important; color:#20242b !important; font-size:30px !important; font-weight:900 !important; letter-spacing:-.035em !important; }
       .back-button { min-height:44px !important; padding:11px 16px !important; background:#fff !important; color:var(--brand-red) !important; border:1px solid #f0cacc !important; border-radius:13px !important; font-weight:800 !important; box-shadow:none !important; }
       .add-button, .main button[type=submit] { min-height:45px !important; padding:12px 18px !important; background:var(--brand-red) !important; color:#fff !important; border:0 !important; border-radius:13px !important; font-weight:850 !important; box-shadow:0 5px 14px rgba(225,3,8,.16) !important; }
       .installation-card, .empty, .notice { background:#fff !important; color:#252a32 !important; border:1px solid var(--card-border) !important; border-radius:19px !important; padding:22px !important; box-shadow:0 7px 22px rgba(30,35,45,.045) !important; }
       .installation-card strong { color:#252a32 !important; font-weight:850 !important; }
       .installation-card p { color:#68707b !important; }
       .toolbar { gap:14px !important; margin:20px 0 !important; }
       .search-box { min-height:49px !important; background:#fff !important; border:1px solid #e2e4e8 !important; border-radius:14px !important; box-shadow:0 4px 14px rgba(30,35,45,.035) !important; }
       .search-box input { color:#252a32 !important; font-size:14px !important; }
       input:not([type=checkbox]):not([type=radio]), select, textarea { min-height:43px; border:1px solid #dfe2e7 !important; border-radius:12px !important; background:#fff !important; color:#252a32 !important; padding:11px 13px !important; }
       input:focus,select:focus,textarea:focus { outline:3px solid rgba(225,3,8,.10) !important; border-color:var(--brand-red) !important; }
       @keyframes installManagerRefreshSpin { to { transform: rotate(360deg); } }
       .refresh-button.is-refreshing svg { animation: installManagerRefreshSpin .8s linear infinite; }
       .status { padding:7px 12px !important; border-radius:999px !important; background:#fff0f0 !important; color:var(--brand-red-dark) !important; font-weight:850 !important; }
       footer { color:#9399a2 !important; padding:28px 12px !important; font-size:11px !important; letter-spacing:.08em !important; }
       @media(max-width:700px) {
         .header { min-height:72px !important; padding:9px 12px !important; }
         .brand-lockup { gap:10px !important; }
         .company-logo { width:112px !important; height:44px !important; max-height:44px !important; padding:4px 6px !important; }
         .brand { font-size:13px !important; }
         .subtitle { font-size:8px !important; letter-spacing:.10em !important; }
         .main { width:calc(100% - 24px) !important; padding:22px 0 36px !important; }
         .welcome { padding:23px 19px !important; border-radius:18px !important; }
         .menu-grid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:11px !important; }
         .menu-card { min-height:98px !important; padding:13px 10px !important; gap:9px !important; border-radius:16px !important; }
         .menu-icon { flex-basis:42px !important; width:42px !important; height:42px !important; border-radius:13px !important; }
         .menu-icon svg { width:21px !important; height:21px !important; }
         .menu-label { font-size:12px !important; }
         .menu-arrow { font-size:19px !important; }
         .summary { padding:18px !important; }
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
                       <option key={tariff.id} value={tariff.id}>{tariff.name}</option>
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
   <button className="add-button" onClick={addClient}>
     <Plus size={19} /> Nuovo cliente
   </button>

   {clients.map(c => (
     <div className="installation-card" key={c.id}>
       <strong>{c.name}</strong>

       {isAdmin && (
         <button
           type="button"
           onClick={() => deleteClient(c)}
           className="add-button"
           style={{ marginTop: 10, background: '#b90006' }}
         >
           <Trash2 size={16} /> Sposta nel Cestino
         </button>
       )}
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
