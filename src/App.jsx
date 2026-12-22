1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
21
22
23
24
25
26
27
28
29
30
31
32
33
34
35
36
37
38
39
40
41
42
43
44
45
46
47
48
49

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

  const [trashContracts, setTrashContracts] = useState([]);
const [trashClients, setTrashClients] = useState([]);
