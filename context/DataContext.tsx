import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

export interface LigneFacture {
  description: string;
  quantite: number;
  prixUnitaire: number;
}

export interface Facture {
  id: string;
  numero: string;
  clientId: string;
  date: string;
  echeance: string;
  lignes: LigneFacture[];
  notes: string;
  status: "brouillon" | "envoyee" | "payee";
  total: number;
}

export interface Intervention {
  id: string;
  clientId: string;
  titre: string;
  typeService: string;
  date: string;
  heure: string;
  duree: number;
  employeIds: string[];
  adresse: string;
  notes: string;
  status: "planifiee" | "en_cours" | "terminee" | "annulee";
  latitude?: number;
  longitude?: number;
}

export interface Client {
  id: string;
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  status: "actif" | "inactif";
  createdAt: string;
}

export interface Contrat {
  id: string;
  clientId: string;
  titre: string;
  typeService: string;
  dateDebut: string;
  dateFin: string;
  montant: number;
  frequence: string;
  status: "actif" | "expire" | "en_attente" | "resilie";
}

export interface Employe {
  id: string;
  nom: string;
  prenom: string;
  poste: string;
  telephone: string;
  email: string;
  dateEmbauche: string;
  salaire: number;
  status: "actif" | "conge" | "inactif";
}

export interface Presence {
  id: string;
  employeId: string;
  date: string;
  status: "present" | "absent" | "retard";
  note?: string;
  deduction: number;
}

export interface PendingRequest {
  id: string;
  type: "transaction" | "employe" | "materiel" | "presence";
  action: "add" | "update" | "delete";
  description: string;
  data: unknown;
  requestedBy: string;
  requestedByRole: "dg" | "drhm";
  requiredApproverRole: "pdg" | "manager";
  createdAt: string;
  status: "pending" | "approved" | "rejected";
}

export interface Materiel {
  id: string;
  nom: string;
  categorie: string;
  quantite: number;
  status: "disponible" | "en_maintenance" | "hors_service";
  dateMaintenance?: string;
}

export interface Transaction {
  id: string;
  type: "revenu" | "depense";
  montant: number;
  categorie: string;
  description: string;
  date: string;
}

export interface CompanyProfile {
  nom: string;
  slogan: string;
  telephone: string;
  email: string;
  adresse: string;
  siteWeb: string;
}

const DEFAULT_COMPANY: CompanyProfile = {
  nom: "HOPE SERVICE",
  slogan: "Nettoyage Professionnel & Désinfection",
  telephone: "+243 82 155 9996",
  email: "contact@hopeservice.com",
  adresse: "Kinshasa, République Démocratique du Congo",
  siteWeb: "",
};

interface DataContextType {
  clients: Client[];
  contrats: Contrat[];
  employes: Employe[];
  materiels: Materiel[];
  transactions: Transaction[];
  interventions: Intervention[];
  factures: Facture[];
  presences: Presence[];
  pendingRequests: PendingRequest[];
  companyProfile: CompanyProfile;
  updateCompanyProfile: (p: Partial<CompanyProfile>) => void;
  markPresence: (p: Omit<Presence, "id">) => void;
  addPendingRequest: (r: Omit<PendingRequest, "id" | "createdAt" | "status">) => void;
  approvePendingRequest: (id: string) => void;
  rejectPendingRequest: (id: string) => void;
  addClient: (c: Omit<Client, "id" | "createdAt">) => void;
  updateClient: (id: string, c: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  addContrat: (c: Omit<Contrat, "id">) => void;
  updateContrat: (id: string, c: Partial<Contrat>) => void;
  deleteContrat: (id: string) => void;
  addEmploye: (e: Omit<Employe, "id">) => void;
  updateEmploye: (id: string, e: Partial<Employe>) => void;
  deleteEmploye: (id: string) => void;
  addMateriel: (m: Omit<Materiel, "id">) => void;
  updateMateriel: (id: string, m: Partial<Materiel>) => void;
  deleteMateriel: (id: string) => void;
  addTransaction: (t: Omit<Transaction, "id">) => void;
  deleteTransaction: (id: string) => void;
  addIntervention: (i: Omit<Intervention, "id">) => void;
  updateIntervention: (id: string, i: Partial<Intervention>) => void;
  deleteIntervention: (id: string) => void;
  addFacture: (f: Omit<Facture, "id" | "numero">) => void;
  updateFacture: (id: string, f: Partial<Facture>) => void;
  deleteFacture: (id: string) => void;
}

const DataContext = createContext<DataContextType>({} as DataContextType);

function genId() {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

const SEED_CLIENTS: Client[] = [
  { id: "c1", nom: "Hôtel Ivoire Palace", telephone: "+225 07 00 11 22", email: "contact@ivoirepalace.ci", adresse: "Plateau, Abidjan", status: "actif", createdAt: "2024-01-10" },
  { id: "c2", nom: "Clinique Saint-Louis", telephone: "+225 05 44 55 66", email: "admin@saintlouis.ci", adresse: "Cocody, Abidjan", status: "actif", createdAt: "2024-02-15" },
  { id: "c3", nom: "Résidence Les Palmiers", telephone: "+225 07 77 88 99", email: "gestionnaire@palmiers.ci", adresse: "Marcory, Abidjan", status: "actif", createdAt: "2024-03-01" },
  { id: "c4", nom: "Bureau BNI Towers", telephone: "+225 01 23 45 67", email: "facility@bni.ci", adresse: "Plateau, Abidjan", status: "inactif", createdAt: "2024-04-20" },
];

const SEED_CONTRATS: Contrat[] = [
  { id: "ct1", clientId: "c1", titre: "Nettoyage quotidien hôtel", typeService: "Nettoyage général", dateDebut: "2024-01-15", dateFin: "2024-12-31", montant: 850000, frequence: "Quotidien", status: "actif" },
  { id: "ct2", clientId: "c2", titre: "Désinfection clinique", typeService: "Désinfection médicale", dateDebut: "2024-02-01", dateFin: "2025-01-31", montant: 1200000, frequence: "Hebdomadaire", status: "actif" },
  { id: "ct3", clientId: "c3", titre: "Entretien résidence", typeService: "Nettoyage général", dateDebut: "2024-03-01", dateFin: "2024-08-31", montant: 450000, frequence: "Bimensuel", status: "expire" },
  { id: "ct4", clientId: "c4", titre: "Nettoyage bureaux", typeService: "Nettoyage de bureaux", dateDebut: "2024-05-01", dateFin: "2024-04-30", montant: 320000, frequence: "Mensuel", status: "en_attente" },
];

const SEED_EMPLOYES: Employe[] = [
  { id: "e1", nom: "Kouassi", prenom: "Jean-Baptiste", poste: "Chef d'équipe", telephone: "+225 07 11 22 33", email: "jbkouassi@hope.ci", dateEmbauche: "2022-03-15", salaire: 250000, status: "actif" },
  { id: "e2", nom: "Diabaté", prenom: "Aminata", poste: "Technicienne désinfection", telephone: "+225 05 44 55 11", email: "adiabate@hope.ci", dateEmbauche: "2023-01-10", salaire: 180000, status: "actif" },
  { id: "e3", nom: "Touré", prenom: "Mamadou", poste: "Agent de nettoyage", telephone: "+225 07 66 77 88", email: "mtoure@hope.ci", dateEmbauche: "2023-06-01", salaire: 150000, status: "actif" },
  { id: "e4", nom: "N'Goran", prenom: "Cécile", poste: "Responsable qualité", telephone: "+225 01 22 33 44", email: "cngoran@hope.ci", dateEmbauche: "2022-09-20", salaire: 300000, status: "conge" },
];

const SEED_MATERIELS: Materiel[] = [
  { id: "m1", nom: "Monobrosse professionnelle", categorie: "Machines", quantite: 3, status: "disponible" },
  { id: "m2", nom: "Aspirateur industriel", categorie: "Machines", quantite: 5, status: "disponible" },
  { id: "m3", nom: "Nébuliseur désinfection", categorie: "Machines", quantite: 2, status: "en_maintenance", dateMaintenance: "2024-06-10" },
  { id: "m4", nom: "Produit désinfectant (L)", categorie: "Consommables", quantite: 120, status: "disponible" },
  { id: "m5", nom: "Chariot de nettoyage", categorie: "Équipements", quantite: 8, status: "disponible" },
  { id: "m6", nom: "EPI complet (kit)", categorie: "Sécurité", quantite: 15, status: "disponible" },
  { id: "m7", nom: "Laveuse haute pression", categorie: "Machines", quantite: 1, status: "hors_service" },
];

const SEED_TRANSACTIONS: Transaction[] = [
  { id: "t1", type: "revenu", montant: 850000, categorie: "Contrat", description: "Facture Hôtel Ivoire Palace - Juin", date: "2024-06-01" },
  { id: "t2", type: "revenu", montant: 1200000, categorie: "Contrat", description: "Facture Clinique Saint-Louis - Juin", date: "2024-06-01" },
  { id: "t3", type: "depense", montant: 430000, categorie: "Salaires", description: "Salaires équipe - Juin", date: "2024-06-05" },
  { id: "t4", type: "depense", montant: 85000, categorie: "Consommables", description: "Achat produits désinfectants", date: "2024-06-08" },
  { id: "t5", type: "revenu", montant: 450000, categorie: "Contrat", description: "Facture Résidence Les Palmiers", date: "2024-06-10" },
  { id: "t6", type: "depense", montant: 65000, categorie: "Transport", description: "Carburant véhicules - Juin", date: "2024-06-12" },
  { id: "t7", type: "depense", montant: 120000, categorie: "Maintenance", description: "Réparation nébuliseur", date: "2024-06-15" },
  { id: "t8", type: "revenu", montant: 320000, categorie: "Contrat", description: "Facture BNI Towers", date: "2024-06-18" },
];

const SEED_FACTURES: Facture[] = [
  {
    id: "fac1",
    numero: "2024-001",
    clientId: "c1",
    date: "2024-06-01",
    echeance: "2024-06-30",
    lignes: [
      { description: "Nettoyage quotidien chambres", quantite: 30, prixUnitaire: 28 },
      { description: "Entretien couloirs & parties communes", quantite: 30, prixUnitaire: 5 },
    ],
    notes: "Paiement sous 30 jours. Virement ou espèces.",
    status: "payee",
    total: 990,
  },
  {
    id: "fac2",
    numero: "2024-002",
    clientId: "c2",
    date: "2024-06-01",
    echeance: "2024-06-15",
    lignes: [
      { description: "Désinfection médicale hebdomadaire", quantite: 4, prixUnitaire: 300 },
    ],
    notes: "Protocole ISO 14644.",
    status: "envoyee",
    total: 1200,
  },
];

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

const SEED_INTERVENTIONS: Intervention[] = [
  { id: "i1", clientId: "c1", titre: "Nettoyage chambres - Hôtel Ivoire", typeService: "Nettoyage général", date: todayPlus(0), heure: "07:00", duree: 4, employeIds: ["e1", "e3"], adresse: "Plateau, Abidjan", notes: "Priorité chambres VIP étage 3 et 4", status: "planifiee" },
  { id: "i2", clientId: "c2", titre: "Désinfection bloc opératoire", typeService: "Désinfection médicale", date: todayPlus(0), heure: "14:00", duree: 3, employeIds: ["e2"], adresse: "Cocody, Abidjan", notes: "Utiliser protocole ISO. Matériel : nébuliseur + EPI complet", status: "en_cours" },
  { id: "i3", clientId: "c3", titre: "Entretien parties communes", typeService: "Nettoyage général", date: todayPlus(1), heure: "08:30", duree: 2, employeIds: ["e3"], adresse: "Marcory, Abidjan", notes: "", status: "planifiee" },
  { id: "i4", clientId: "c1", titre: "Nettoyage salles conférences", typeService: "Nettoyage de bureaux", date: todayPlus(2), heure: "06:00", duree: 3, employeIds: ["e1", "e2"], adresse: "Plateau, Abidjan", notes: "Avant conférence internationale", status: "planifiee" },
  { id: "i5", clientId: "c2", titre: "Désinfection salles consultation", typeService: "Désinfection médicale", date: todayPlus(3), heure: "07:00", duree: 2, employeIds: ["e2"], adresse: "Cocody, Abidjan", notes: "", status: "planifiee" },
  { id: "i6", clientId: "c4", titre: "Nettoyage open space BNI", typeService: "Nettoyage de bureaux", date: todayPlus(-1), heure: "18:00", duree: 3, employeIds: ["e1", "e3"], adresse: "Plateau, Abidjan", notes: "Après fermeture bureaux", status: "terminee" },
];

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [employes, setEmployes] = useState<Employe[]>([]);
  const [materiels, setMateriels] = useState<Materiel[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [factures, setFactures] = useState<Facture[]>([]);
  const [presences, setPresences] = useState<Presence[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(DEFAULT_COMPANY);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    const load = async <T,>(key: string, seed: T[]): Promise<T[]> => {
      const stored = await AsyncStorage.getItem(key);
      if (stored) return JSON.parse(stored);
      await AsyncStorage.setItem(key, JSON.stringify(seed));
      return seed;
    };
    setClients(await load("@hope_clients", SEED_CLIENTS));
    setContrats(await load("@hope_contrats", SEED_CONTRATS));
    setEmployes(await load("@hope_employes", SEED_EMPLOYES));
    setMateriels(await load("@hope_materiels", SEED_MATERIELS));
    setTransactions(await load("@hope_transactions", SEED_TRANSACTIONS));
    setInterventions(await load("@hope_interventions", SEED_INTERVENTIONS));
    setFactures(await load("@hope_factures", SEED_FACTURES));
    setPresences(await load("@hope_presences", []));
    setPendingRequests(await load("@hope_pending", []));
    const raw = await AsyncStorage.getItem("@hope_company");
    if (raw) setCompanyProfile(JSON.parse(raw));
  }

  function persist<T>(key: string, setter: React.Dispatch<React.SetStateAction<T[]>>, data: T[]) {
    setter(data);
    AsyncStorage.setItem(key, JSON.stringify(data));
  }

  const addClient = (c: Omit<Client, "id" | "createdAt">) => {
    const updated = [...clients, { ...c, id: genId(), createdAt: new Date().toISOString().split("T")[0] }];
    persist("@hope_clients", setClients, updated);
  };
  const updateClient = (id: string, c: Partial<Client>) => {
    const updated = clients.map((x) => (x.id === id ? { ...x, ...c } : x));
    persist("@hope_clients", setClients, updated);
  };
  const deleteClient = (id: string) => {
    const updated = clients.filter((x) => x.id !== id);
    persist("@hope_clients", setClients, updated);
  };

  const addContrat = (c: Omit<Contrat, "id">) => {
    const updated = [...contrats, { ...c, id: genId() }];
    persist("@hope_contrats", setContrats, updated);
  };
  const updateContrat = (id: string, c: Partial<Contrat>) => {
    const updated = contrats.map((x) => (x.id === id ? { ...x, ...c } : x));
    persist("@hope_contrats", setContrats, updated);
  };
  const deleteContrat = (id: string) => {
    const updated = contrats.filter((x) => x.id !== id);
    persist("@hope_contrats", setContrats, updated);
  };

  const addEmploye = (e: Omit<Employe, "id">) => {
    const updated = [...employes, { ...e, id: genId() }];
    persist("@hope_employes", setEmployes, updated);
  };
  const updateEmploye = (id: string, e: Partial<Employe>) => {
    const updated = employes.map((x) => (x.id === id ? { ...x, ...e } : x));
    persist("@hope_employes", setEmployes, updated);
  };
  const deleteEmploye = (id: string) => {
    const updated = employes.filter((x) => x.id !== id);
    persist("@hope_employes", setEmployes, updated);
  };

  const addMateriel = (m: Omit<Materiel, "id">) => {
    const updated = [...materiels, { ...m, id: genId() }];
    persist("@hope_materiels", setMateriels, updated);
  };
  const updateMateriel = (id: string, m: Partial<Materiel>) => {
    const updated = materiels.map((x) => (x.id === id ? { ...x, ...m } : x));
    persist("@hope_materiels", setMateriels, updated);
  };
  const deleteMateriel = (id: string) => {
    const updated = materiels.filter((x) => x.id !== id);
    persist("@hope_materiels", setMateriels, updated);
  };

  const addTransaction = (t: Omit<Transaction, "id">) => {
    const updated = [{ ...t, id: genId() }, ...transactions];
    persist("@hope_transactions", setTransactions, updated);
  };
  const deleteTransaction = (id: string) => {
    const updated = transactions.filter((x) => x.id !== id);
    persist("@hope_transactions", setTransactions, updated);
  };

  const addIntervention = (i: Omit<Intervention, "id">) => {
    const updated = [...interventions, { ...i, id: genId() }].sort((a, b) =>
      (a.date + a.heure).localeCompare(b.date + b.heure)
    );
    persist("@hope_interventions", setInterventions, updated);
  };
  const updateIntervention = (id: string, i: Partial<Intervention>) => {
    const updated = interventions.map((x) => (x.id === id ? { ...x, ...i } : x));
    persist("@hope_interventions", setInterventions, updated);
  };
  const deleteIntervention = (id: string) => {
    const updated = interventions.filter((x) => x.id !== id);
    persist("@hope_interventions", setInterventions, updated);
  };

  const addPendingRequest = (r: Omit<PendingRequest, "id" | "createdAt" | "status">) => {
    const req: PendingRequest = {
      ...r,
      id: genId(),
      createdAt: new Date().toISOString().split("T")[0],
      status: "pending",
    };
    const updated = [req, ...pendingRequests];
    persist("@hope_pending", setPendingRequests, updated);
  };

  const approvePendingRequest = (id: string) => {
    const req = pendingRequests.find((r) => r.id === id);
    if (!req) return;
    if (req.type === "transaction" && req.action === "add") {
      const d = req.data as Omit<Transaction, "id">;
      const updated = [{ ...d, id: genId() }, ...transactions];
      persist("@hope_transactions", setTransactions, updated);
    } else if (req.type === "employe" && req.action === "add") {
      const d = req.data as Omit<Employe, "id">;
      const updated = [...employes, { ...d, id: genId() }];
      persist("@hope_employes", setEmployes, updated);
    } else if (req.type === "employe" && req.action === "update") {
      const d = req.data as { id: string; updates: Partial<Employe> };
      const updated = employes.map((x) => (x.id === d.id ? { ...x, ...d.updates } : x));
      persist("@hope_employes", setEmployes, updated);
    } else if (req.type === "employe" && req.action === "delete") {
      const d = req.data as { id: string };
      const updated = employes.filter((x) => x.id !== d.id);
      persist("@hope_employes", setEmployes, updated);
    } else if (req.type === "materiel" && req.action === "add") {
      const d = req.data as Omit<Materiel, "id">;
      const updated = [...materiels, { ...d, id: genId() }];
      persist("@hope_materiels", setMateriels, updated);
    } else if (req.type === "materiel" && req.action === "update") {
      const d = req.data as { id: string; updates: Partial<Materiel> };
      const updated = materiels.map((x) => (x.id === d.id ? { ...x, ...d.updates } : x));
      persist("@hope_materiels", setMateriels, updated);
    } else if (req.type === "materiel" && req.action === "delete") {
      const d = req.data as { id: string };
      const updated = materiels.filter((x) => x.id !== d.id);
      persist("@hope_materiels", setMateriels, updated);
    } else if (req.type === "presence" && req.action === "add") {
      const d = req.data as Omit<Presence, "id">;
      const existing = presences.findIndex((x) => x.employeId === d.employeId && x.date === d.date);
      const updated = existing >= 0
        ? presences.map((x, i) => (i === existing ? { ...x, ...d } : x))
        : [...presences, { ...d, id: genId() }];
      persist("@hope_presences", setPresences, updated);
    }
    const updated = pendingRequests.map((r) => (r.id === id ? { ...r, status: "approved" as const } : r));
    persist("@hope_pending", setPendingRequests, updated);
  };

  const rejectPendingRequest = (id: string) => {
    const updated = pendingRequests.map((r) => (r.id === id ? { ...r, status: "rejected" as const } : r));
    persist("@hope_pending", setPendingRequests, updated);
  };

  const markPresence = (p: Omit<Presence, "id">) => {
    // Replace existing record for same employee+date, or add new
    const existing = presences.findIndex((x) => x.employeId === p.employeId && x.date === p.date);
    let updated: Presence[];
    if (existing >= 0) {
      updated = presences.map((x, i) => i === existing ? { ...x, ...p } : x);
    } else {
      updated = [...presences, { ...p, id: genId() }];
    }
    persist("@hope_presences", setPresences, updated);
  };

  const updateCompanyProfile = (p: Partial<CompanyProfile>) => {
    const updated = { ...companyProfile, ...p };
    setCompanyProfile(updated);
    AsyncStorage.setItem("@hope_company", JSON.stringify(updated));
  };

  const addFacture = (f: Omit<Facture, "id" | "numero">) => {
    const year = new Date().getFullYear();
    const seq = String(factures.length + 1).padStart(3, "0");
    const nouveau: Facture = { ...f, id: genId(), numero: `${year}-${seq}` };
    persist("@hope_factures", setFactures, [...factures, nouveau]);
  };
  const updateFacture = (id: string, f: Partial<Facture>) => {
    const updated = factures.map((x) => (x.id === id ? { ...x, ...f } : x));
    persist("@hope_factures", setFactures, updated);
  };
  const deleteFacture = (id: string) => {
    const updated = factures.filter((x) => x.id !== id);
    persist("@hope_factures", setFactures, updated);
  };

  return (
    <DataContext.Provider value={{
      clients, contrats, employes, materiels, transactions, interventions, factures, presences, pendingRequests,
      addClient, updateClient, deleteClient,
      addContrat, updateContrat, deleteContrat,
      addEmploye, updateEmploye, deleteEmploye,
      addMateriel, updateMateriel, deleteMateriel,
      addTransaction, deleteTransaction,
      addIntervention, updateIntervention, deleteIntervention,
      addFacture, updateFacture, deleteFacture,
      markPresence, addPendingRequest, approvePendingRequest, rejectPendingRequest,
      companyProfile, updateCompanyProfile,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  return useContext(DataContext);
}
