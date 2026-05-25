import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { useData, type Client, type CompanyProfile, type Facture, type LigneFacture } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

type TabView = "clients" | "contrats" | "factures";

const TYPES_SERVICE = ["Nettoyage général", "Désinfection médicale", "Nettoyage de bureaux", "Nettoyage industriel", "Entretien espaces verts", "Autre"];
const FREQUENCES = ["Quotidien", "Hebdomadaire", "Bimensuel", "Mensuel", "Ponctuel"];

const contratStatusConfig: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "muted" }> = {
  actif: { label: "Actif", variant: "success" },
  expire: { label: "Expiré", variant: "destructive" },
  en_attente: { label: "En attente", variant: "warning" },
  resilie: { label: "Résilié", variant: "muted" },
};

const factureStatusConfig: Record<string, { label: string; variant: "success" | "warning" | "primary" | "muted" }> = {
  brouillon: { label: "Brouillon", variant: "muted" },
  envoyee: { label: "Envoyée", variant: "warning" },
  payee: { label: "Payée", variant: "success" },
};

function fmt(n: number) {
  return "$" + n.toLocaleString("en-US");
}

function cleanPhone(tel: string): string {
  return tel.replace(/\D/g, "");
}

function buildWhatsAppMessage(facture: Facture, clientNom: string, company: CompanyProfile): string {
  const dateStr = new Date(facture.date + "T00:00:00").toLocaleDateString("fr-FR");
  const echeanceStr = new Date(facture.echeance + "T00:00:00").toLocaleDateString("fr-FR");

  const lignesText = facture.lignes
    .map((l) => `• ${l.description} (x${l.quantite}) — $${(l.quantite * l.prixUnitaire).toLocaleString("en-US")}`)
    .join("\n");

  const companyBlock =
    `🏢 *${company.nom}*\n` +
    `_${company.slogan}_\n` +
    (company.telephone ? `📞 ${company.telephone}\n` : "") +
    (company.email ? `✉️ ${company.email}\n` : "") +
    (company.adresse ? `📍 ${company.adresse}\n` : "") +
    (company.siteWeb ? `🌐 ${company.siteWeb}\n` : "");

  return (
    `🧾 *FACTURE N° ${facture.numero}*\n` +
    `📅 Date: ${dateStr}  |  ⏰ Échéance: ${echeanceStr}\n\n` +
    companyBlock +
    `\n👤 Client: *${clientNom}*\n\n` +
    `─────────────────\n` +
    `*PRESTATIONS:*\n` +
    `${lignesText}\n` +
    `─────────────────\n` +
    `💰 *TOTAL: ${fmt(facture.total)}*\n` +
    `─────────────────\n` +
    (facture.notes ? `📝 ${facture.notes}\n\n` : "\n") +
    `Merci pour votre confiance. ✨\n` +
    `_${company.nom}_`
  );
}

export default function ClientsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { clients, contrats, factures, companyProfile, addClient, deleteClient, addContrat, deleteContrat, addFacture, updateFacture, deleteFacture } = useData();
  const [tabView, setTabView] = useState<TabView>("clients");
  const [showClientModal, setShowClientModal] = useState(false);
  const [showContratModal, setShowContratModal] = useState(false);
  const [showFactureModal, setShowFactureModal] = useState(false);

  // Client form
  const [cNom, setCNom] = useState("");
  const [cTel, setCTel] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cAdresse, setCAdresse] = useState("");

  // Contrat form
  const [ctClientId, setCtClientId] = useState("");
  const [ctTitre, setCtTitre] = useState("");
  const [ctType, setCtType] = useState("");
  const [ctDebut, setCtDebut] = useState("");
  const [ctFin, setCtFin] = useState("");
  const [ctMontant, setCtMontant] = useState("");
  const [ctFrequence, setCtFrequence] = useState("");

  // Facture form
  const [fClientId, setFClientId] = useState("");
  const [fEcheance, setFEcheance] = useState("");
  const [fNotes, setFNotes] = useState("");
  const [fLignes, setFLignes] = useState<LigneFacture[]>([
    { description: "", quantite: 1, prixUnitaire: 0 },
  ]);

  const clientsActifs = clients.filter((c) => c.status === "actif").length;
  const contratsActifs = contrats.filter((c) => c.status === "actif").length;
  const facturesEnvoyees = factures.filter((f) => f.status !== "payee").length;

  function handleAddClient() {
    if (!cNom.trim() || !cTel.trim()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addClient({ nom: cNom.trim(), telephone: cTel.trim(), email: cEmail.trim(), adresse: cAdresse.trim(), status: "actif" });
    setCNom(""); setCTel(""); setCEmail(""); setCAdresse("");
    setShowClientModal(false);
  }

  function handleAddContrat() {
    const m = parseFloat(ctMontant.replace(/\s/g, "").replace(",", "."));
    if (!ctClientId || !ctTitre.trim() || !ctType || !ctDebut || !ctFin || isNaN(m) || !ctFrequence) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addContrat({ clientId: ctClientId, titre: ctTitre.trim(), typeService: ctType, dateDebut: ctDebut, dateFin: ctFin, montant: m, frequence: ctFrequence, status: "en_attente" });
    setCtClientId(""); setCtTitre(""); setCtType(""); setCtDebut(""); setCtFin(""); setCtMontant(""); setCtFrequence("");
    setShowContratModal(false);
  }

  function handleAddFacture() {
    const validLignes = fLignes.filter((l) => l.description.trim() && l.prixUnitaire > 0);
    if (!fClientId || validLignes.length === 0) return;
    const total = validLignes.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0);
    const today = new Date().toISOString().split("T")[0];
    const echeance = fEcheance || (() => {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      return d.toISOString().split("T")[0];
    })();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addFacture({ clientId: fClientId, date: today, echeance, lignes: validLignes, notes: fNotes.trim(), status: "brouillon", total });
    setFClientId(""); setFEcheance(""); setFNotes("");
    setFLignes([{ description: "", quantite: 1, prixUnitaire: 0 }]);
    setShowFactureModal(false);
  }

  function addLigne() {
    setFLignes([...fLignes, { description: "", quantite: 1, prixUnitaire: 0 }]);
  }

  function updateLigne(idx: number, field: keyof LigneFacture, value: string | number) {
    setFLignes(fLignes.map((l, i) => (i === idx ? { ...l, [field]: value } : l)));
  }

  function removeLigne(idx: number) {
    if (fLignes.length === 1) return;
    setFLignes(fLignes.filter((_, i) => i !== idx));
  }

  async function sendWhatsApp(facture: Facture) {
    const client = clients.find((c) => c.id === facture.clientId);
    if (!client) return;
    const phone = cleanPhone(client.telephone);
    if (!phone) {
      Alert.alert("Numéro manquant", "Ce client n'a pas de numéro de téléphone valide.");
      return;
    }
    const message = buildWhatsAppMessage(facture, client.nom, companyProfile);
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await Linking.openURL(url);
      updateFacture(facture.id, { status: "envoyee" });
    } else {
      Alert.alert("WhatsApp non disponible", "WhatsApp n'est pas installé sur cet appareil.");
    }
  }

  const getClientName = (id: string) => clients.find((c) => c.id === id)?.nom ?? "Client inconnu";
  const getClientPhone = (id: string) => clients.find((c) => c.id === id)?.telephone ?? "";

  const factureTotal = fLignes.reduce((s, l) => {
    const q = typeof l.quantite === "number" ? l.quantite : 0;
    const p = typeof l.prixUnitaire === "number" ? l.prixUnitaire : 0;
    return s + q * p;
  }, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16), paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: colors.foreground }]}>Clients & Contrats</Text>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="users" size={18} color={colors.accent} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>{clients.length}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Clients</Text>
            <Text style={[styles.statSub, { color: colors.success }]}>{clientsActifs} actifs</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="file-text" size={18} color={colors.primary} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>{contrats.length}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Contrats</Text>
            <Text style={[styles.statSub, { color: colors.success }]}>{contratsActifs} actifs</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="send" size={18} color="#25D366" />
            <Text style={[styles.statValue, { color: colors.foreground }]}>{factures.length}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Factures</Text>
            <Text style={[styles.statSub, { color: colors.warning }]}>{facturesEnvoyees} en attente</Text>
          </View>
        </View>

        {/* Tab toggle */}
        <View style={[styles.tabToggle, { backgroundColor: colors.muted }]}>
          {(["clients", "contrats", "factures"] as TabView[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTabView(t)}
              style={[styles.tabBtn, { backgroundColor: tabView === t ? colors.card : "transparent", flex: 1 }]}
            >
              <Feather
                name={t === "clients" ? "users" : t === "contrats" ? "file-text" : "send"}
                size={13}
                color={tabView === t ? colors.primary : colors.mutedForeground}
              />
              <Text style={[styles.tabBtnText, { color: tabView === t ? colors.primary : colors.mutedForeground }]}>
                {t === "clients" ? "Clients" : t === "contrats" ? "Contrats" : "Factures"}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ── CLIENTS ── */}
        {tabView === "clients" && (
          <>
            {clients.length === 0 ? (
              <EmptyState icon="users" title="Aucun client" subtitle="Ajoutez votre premier client" />
            ) : (
              <View style={styles.list}>
                {clients.map((c) => (
                  <View key={c.id} style={[styles.clientCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={[styles.clientAvatar, { backgroundColor: colors.secondary }]}>
                      <Feather name="briefcase" size={18} color={colors.primary} />
                    </View>
                    <View style={styles.clientInfo}>
                      <Text style={[styles.clientName, { color: colors.foreground }]} numberOfLines={1}>{c.nom}</Text>
                      <Text style={[styles.clientMeta, { color: colors.accent }]}>{c.telephone}</Text>
                      {c.adresse ? <Text style={[styles.clientMeta, { color: colors.mutedForeground }]} numberOfLines={1}>{c.adresse}</Text> : null}
                    </View>
                    <View style={styles.clientRight}>
                      <Badge label={c.status === "actif" ? "Actif" : "Inactif"} variant={c.status === "actif" ? "success" : "muted"} />
                      <Text style={[styles.contractCount, { color: colors.mutedForeground }]}>
                        {contrats.filter((ct) => ct.clientId === c.id).length} contrat(s)
                      </Text>
                      <Pressable
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); deleteClient(c.id); }}
                        style={[styles.iconBtn, { backgroundColor: colors.destructive + "18" }]}
                      >
                        <Feather name="trash-2" size={13} color={colors.destructive} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {/* ── CONTRATS ── */}
        {tabView === "contrats" && (
          <>
            {contrats.length === 0 ? (
              <EmptyState icon="file-text" title="Aucun contrat" subtitle="Ajoutez votre premier contrat" />
            ) : (
              <View style={styles.list}>
                {contrats.map((ct) => {
                  const st = contratStatusConfig[ct.status] ?? { label: ct.status, variant: "muted" as const };
                  return (
                    <View key={ct.id} style={[styles.contratCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <View style={styles.contratTop}>
                        <View style={styles.contratHeader}>
                          <Text style={[styles.contratTitre, { color: colors.foreground }]} numberOfLines={1}>{ct.titre}</Text>
                          <Badge label={st.label} variant={st.variant} />
                        </View>
                        <Pressable
                          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); deleteContrat(ct.id); }}
                          style={[styles.iconBtn, { backgroundColor: colors.destructive + "18" }]}
                        >
                          <Feather name="trash-2" size={13} color={colors.destructive} />
                        </Pressable>
                      </View>
                      <Text style={[styles.contratClient, { color: colors.accent }]}>{getClientName(ct.clientId)}</Text>
                      <Text style={[styles.contratMeta, { color: colors.mutedForeground }]}>{ct.typeService} · {ct.frequence}</Text>
                      <View style={styles.contratFooter}>
                        <Text style={[styles.contratDates, { color: colors.mutedForeground }]}>{ct.dateDebut} → {ct.dateFin}</Text>
                        <Text style={[styles.contratMontant, { color: colors.primary }]}>{fmt(ct.montant)}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}

        {/* ── FACTURES ── */}
        {tabView === "factures" && (
          <>
            {factures.length === 0 ? (
              <EmptyState icon="send" title="Aucune facture" subtitle="Créez et envoyez votre première facture sur WhatsApp" />
            ) : (
              <View style={styles.list}>
                {factures.map((f) => {
                  const st = factureStatusConfig[f.status] ?? { label: f.status, variant: "muted" as const };
                  const client = clients.find((c) => c.id === f.clientId);
                  return (
                    <View key={f.id} style={[styles.factureCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <View style={styles.factureTop}>
                        <View style={styles.factureHeaderRow}>
                          <View style={[styles.factureNumBadge, { backgroundColor: colors.secondary }]}>
                            <Text style={[styles.factureNum, { color: colors.primary }]}>N° {f.numero}</Text>
                          </View>
                          <Badge label={st.label} variant={st.variant} />
                        </View>
                        <Pressable
                          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); deleteFacture(f.id); }}
                          style={[styles.iconBtn, { backgroundColor: colors.destructive + "18" }]}
                        >
                          <Feather name="trash-2" size={13} color={colors.destructive} />
                        </Pressable>
                      </View>

                      <Text style={[styles.factureClient, { color: colors.foreground }]}>{getClientName(f.clientId)}</Text>
                      {client?.telephone ? (
                        <Text style={[styles.facturePhone, { color: colors.mutedForeground }]}>
                          <Feather name="phone" size={11} /> {client.telephone}
                        </Text>
                      ) : null}

                      <View style={styles.factureLignes}>
                        {f.lignes.map((l, i) => (
                          <View key={i} style={styles.factureLigne}>
                            <Text style={[styles.factureLigneDesc, { color: colors.foreground }]} numberOfLines={1}>{l.description}</Text>
                            <Text style={[styles.factureLigneAmt, { color: colors.mutedForeground }]}>
                              x{l.quantite} × ${l.prixUnitaire.toLocaleString("en-US")}
                            </Text>
                          </View>
                        ))}
                      </View>

                      <View style={[styles.factureTotalRow, { borderTopColor: colors.border }]}>
                        <View>
                          <Text style={[styles.factureDate, { color: colors.mutedForeground }]}>
                            Émise: {f.date}  ·  Échéance: {f.echeance}
                          </Text>
                          {f.notes ? <Text style={[styles.factureNotes, { color: colors.mutedForeground }]} numberOfLines={1}>{f.notes}</Text> : null}
                        </View>
                        <Text style={[styles.factureTotal, { color: colors.primary }]}>{fmt(f.total)}</Text>
                      </View>

                      {/* Actions */}
                      <View style={styles.factureActions}>
                        {f.status !== "payee" && (
                          <Pressable
                            onPress={() => sendWhatsApp(f)}
                            style={[styles.waBtn, { backgroundColor: "#25D366" }]}
                          >
                            <Feather name="send" size={15} color="#fff" />
                            <Text style={styles.waBtnText}>
                              {f.status === "envoyee" ? "Renvoyer WhatsApp" : "Envoyer WhatsApp"}
                            </Text>
                          </Pressable>
                        )}
                        {f.status === "envoyee" && (
                          <Pressable
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); updateFacture(f.id, { status: "payee" }); }}
                            style={[styles.payBtn, { backgroundColor: colors.success + "18", borderColor: colors.success }]}
                          >
                            <Feather name="check-circle" size={15} color={colors.success} />
                            <Text style={[styles.payBtnText, { color: colors.success }]}>Marquer payée</Text>
                          </Pressable>
                        )}
                        {f.status === "payee" && (
                          <View style={[styles.paidRow, { backgroundColor: colors.success + "12" }]}>
                            <Feather name="check-circle" size={14} color={colors.success} />
                            <Text style={[styles.paidText, { color: colors.success }]}>Facture payée</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          if (tabView === "clients") setShowClientModal(true);
          else if (tabView === "contrats") setShowContratModal(true);
          else setShowFactureModal(true);
        }}
        style={[styles.fab, { backgroundColor: tabView === "factures" ? "#25D366" : colors.primary, bottom: insets.bottom + (Platform.OS === "web" ? 34 : 100) }]}
      >
        <Feather name={tabView === "factures" ? "send" : "plus"} size={24} color="#fff" />
      </Pressable>

      {/* ── Add Client Modal ── */}
      <Modal visible={showClientModal} transparent animationType="slide" onRequestClose={() => setShowClientModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowClientModal(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouveau client</Text>
          <View style={styles.modalForm}>
            <TextInput style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Nom / Raison sociale" placeholderTextColor={colors.mutedForeground} value={cNom} onChangeText={setCNom} />
            <TextInput style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Téléphone (ex: +225 07 00 11 22)" placeholderTextColor={colors.mutedForeground} value={cTel} onChangeText={setCTel} keyboardType="phone-pad" />
            <TextInput style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Email" placeholderTextColor={colors.mutedForeground} value={cEmail} onChangeText={setCEmail} keyboardType="email-address" autoCapitalize="none" />
            <TextInput style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Adresse" placeholderTextColor={colors.mutedForeground} value={cAdresse} onChangeText={setCAdresse} />
            <Pressable onPress={handleAddClient} disabled={!cNom || !cTel} style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: (!cNom || !cTel) ? 0.5 : 1 }]}>
              <Text style={styles.modalBtnText}>Enregistrer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── Add Contrat Modal ── */}
      <Modal visible={showContratModal} transparent animationType="slide" onRequestClose={() => setShowContratModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowContratModal(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24, maxHeight: "90%" }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouveau contrat</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalForm}>
              <TextInput style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Titre du contrat" placeholderTextColor={colors.mutedForeground} value={ctTitre} onChangeText={setCtTitre} />
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Client</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.chipRow}>{clients.map((c) => (<Pressable key={c.id} onPress={() => setCtClientId(c.id)} style={[styles.chip, { backgroundColor: ctClientId === c.id ? colors.primary : colors.muted, borderColor: ctClientId === c.id ? colors.primary : colors.border }]}><Text style={{ color: ctClientId === c.id ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium" }}>{c.nom}</Text></Pressable>))}</View></ScrollView>
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Type de service</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.chipRow}>{TYPES_SERVICE.map((t) => (<Pressable key={t} onPress={() => setCtType(t)} style={[styles.chip, { backgroundColor: ctType === t ? colors.primary : colors.muted, borderColor: ctType === t ? colors.primary : colors.border }]}><Text style={{ color: ctType === t ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium" }}>{t}</Text></Pressable>))}</View></ScrollView>
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Fréquence</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.chipRow}>{FREQUENCES.map((f) => (<Pressable key={f} onPress={() => setCtFrequence(f)} style={[styles.chip, { backgroundColor: ctFrequence === f ? colors.primary : colors.muted, borderColor: ctFrequence === f ? colors.primary : colors.border }]}><Text style={{ color: ctFrequence === f ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium" }}>{f}</Text></Pressable>))}</View></ScrollView>
              <TextInput style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Montant mensuel ($)" placeholderTextColor={colors.mutedForeground} value={ctMontant} onChangeText={setCtMontant} keyboardType="numeric" />
              <View style={styles.row2}>
                <TextInput style={[styles.modalInput, { flex: 1, backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Début (AAAA-MM-JJ)" placeholderTextColor={colors.mutedForeground} value={ctDebut} onChangeText={setCtDebut} />
                <TextInput style={[styles.modalInput, { flex: 1, backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]} placeholder="Fin (AAAA-MM-JJ)" placeholderTextColor={colors.mutedForeground} value={ctFin} onChangeText={setCtFin} />
              </View>
              <Pressable onPress={handleAddContrat} disabled={!ctClientId || !ctTitre || !ctType || !ctMontant || !ctDebut || !ctFin || !ctFrequence} style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: (!ctClientId || !ctTitre || !ctType || !ctMontant || !ctDebut || !ctFin || !ctFrequence) ? 0.5 : 1 }]}>
                <Text style={styles.modalBtnText}>Enregistrer</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ── Create Facture Modal ── */}
      <Modal visible={showFactureModal} transparent animationType="slide" onRequestClose={() => setShowFactureModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowFactureModal(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24, maxHeight: "92%" }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <View style={styles.factureModalHeader}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouvelle facture</Text>
            <View style={[styles.waBadge, { backgroundColor: "#25D366" + "18" }]}>
              <Feather name="message-circle" size={13} color="#25D366" />
              <Text style={[styles.waBadgeText, { color: "#25D366" }]}>WhatsApp</Text>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.modalForm}>
              {/* Client */}
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Client destinataire</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {clients.map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => setFClientId(c.id)}
                      style={[styles.clientChip, {
                        backgroundColor: fClientId === c.id ? "#25D366" + "18" : colors.muted,
                        borderColor: fClientId === c.id ? "#25D366" : colors.border,
                      }]}
                    >
                      <Text style={{ color: fClientId === c.id ? "#25D366" : colors.foreground, fontSize: 12, fontFamily: "Inter_600SemiBold" }} numberOfLines={1}>
                        {c.nom}
                      </Text>
                      {c.telephone ? (
                        <Text style={{ color: colors.mutedForeground, fontSize: 10, fontFamily: "Inter_400Regular" }}>{c.telephone}</Text>
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              {/* Echéance */}
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Échéance (AAAA-MM-JJ) — optionnel"
                placeholderTextColor={colors.mutedForeground}
                value={fEcheance}
                onChangeText={setFEcheance}
              />

              {/* Lignes de prestation */}
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Prestations</Text>
              {fLignes.map((ligne, idx) => (
                <View key={idx} style={[styles.ligneBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                  <View style={styles.ligneTopRow}>
                    <TextInput
                      style={[styles.ligneDescInput, { color: colors.foreground }]}
                      placeholder="Description de la prestation"
                      placeholderTextColor={colors.mutedForeground}
                      value={ligne.description}
                      onChangeText={(v) => updateLigne(idx, "description", v)}
                    />
                    {fLignes.length > 1 && (
                      <Pressable onPress={() => removeLigne(idx)}>
                        <Feather name="x" size={16} color={colors.destructive} />
                      </Pressable>
                    )}
                  </View>
                  <View style={styles.ligneBottomRow}>
                    <View style={styles.ligneField}>
                      <Text style={[styles.ligneFieldLabel, { color: colors.mutedForeground }]}>Qté</Text>
                      <TextInput
                        style={[styles.ligneNumInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
                        value={String(ligne.quantite)}
                        onChangeText={(v) => updateLigne(idx, "quantite", parseInt(v, 10) || 1)}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={styles.ligneField}>
                      <Text style={[styles.ligneFieldLabel, { color: colors.mutedForeground }]}>Prix unit. ($)</Text>
                      <TextInput
                        style={[styles.ligneNumInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
                        value={ligne.prixUnitaire > 0 ? String(ligne.prixUnitaire) : ""}
                        onChangeText={(v) => updateLigne(idx, "prixUnitaire", parseFloat(v) || 0)}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={colors.mutedForeground}
                      />
                    </View>
                    <View style={styles.ligneField}>
                      <Text style={[styles.ligneFieldLabel, { color: colors.mutedForeground }]}>Sous-total</Text>
                      <Text style={[styles.ligneSubtotal, { color: colors.primary }]}>
                        ${(ligne.quantite * ligne.prixUnitaire).toLocaleString("en-US")}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}

              <Pressable onPress={addLigne} style={[styles.addLigneBtn, { borderColor: colors.border }]}>
                <Feather name="plus" size={14} color={colors.primary} />
                <Text style={[styles.addLigneBtnText, { color: colors.primary }]}>Ajouter une prestation</Text>
              </Pressable>

              {/* Total */}
              <View style={[styles.totalBox, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}>
                <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>TOTAL FACTURE</Text>
                <Text style={[styles.totalValue, { color: colors.primary }]}>${factureTotal.toLocaleString("en-US")}</Text>
              </View>

              {/* Notes */}
              <TextInput
                style={[styles.modalInput, styles.notesInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Notes / conditions de paiement (optionnel)"
                placeholderTextColor={colors.mutedForeground}
                value={fNotes}
                onChangeText={setFNotes}
                multiline
                numberOfLines={2}
              />

              <Pressable
                onPress={handleAddFacture}
                disabled={!fClientId || fLignes.every((l) => !l.description || l.prixUnitaire === 0)}
                style={[styles.modalBtn, {
                  backgroundColor: "#25D366",
                  opacity: (!fClientId || fLignes.every((l) => !l.description || l.prixUnitaire === 0)) ? 0.5 : 1,
                  flexDirection: "row",
                  gap: 8,
                }]}
              >
                <Feather name="save" size={16} color="#fff" />
                <Text style={styles.modalBtnText}>Créer la facture</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 18 },
  screenTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  statsRow: { flexDirection: "row", gap: 8 },
  statCard: { flex: 1, borderRadius: 14, padding: 12, borderWidth: 1, gap: 4, alignItems: "center" },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  statSub: { fontSize: 10, fontFamily: "Inter_500Medium" },
  tabToggle: { flexDirection: "row", borderRadius: 14, padding: 4, gap: 2 },
  tabBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 10, borderRadius: 10 },
  tabBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  list: { gap: 10 },
  clientCard: { borderRadius: 14, padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  clientAvatar: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  clientInfo: { flex: 1, gap: 2 },
  clientName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  clientMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  clientRight: { alignItems: "flex-end", gap: 5 },
  contractCount: { fontSize: 11, fontFamily: "Inter_400Regular" },
  iconBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  contratCard: { borderRadius: 14, padding: 14, borderWidth: 1, gap: 6 },
  contratTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  contratHeader: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  contratTitre: { fontSize: 14, fontFamily: "Inter_600SemiBold", flex: 1 },
  contratClient: { fontSize: 13, fontFamily: "Inter_500Medium" },
  contratMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  contratFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  contratDates: { fontSize: 11, fontFamily: "Inter_400Regular" },
  contratMontant: { fontSize: 14, fontFamily: "Inter_700Bold" },
  // Facture card
  factureCard: { borderRadius: 14, padding: 16, borderWidth: 1, gap: 10 },
  factureTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  factureHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  factureNumBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  factureNum: { fontSize: 12, fontFamily: "Inter_700Bold" },
  factureClient: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  facturePhone: { fontSize: 12, fontFamily: "Inter_400Regular" },
  factureLignes: { gap: 4 },
  factureLigne: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  factureLigneDesc: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  factureLigneAmt: { fontSize: 12, fontFamily: "Inter_500Medium" },
  factureTotalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderTopWidth: 1, paddingTop: 8 },
  factureDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
  factureNotes: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  factureTotal: { fontSize: 18, fontFamily: "Inter_700Bold" },
  factureActions: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  waBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  waBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  payBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  payBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  paidRow: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderRadius: 10 },
  paidText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  // FAB
  fab: { position: "absolute", right: 24, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", elevation: 4 },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  factureModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  waBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  waBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  modalForm: { gap: 12, paddingBottom: 8 },
  modalLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  modalInput: { height: 48, borderRadius: 12, paddingHorizontal: 16, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  notesInput: { height: 64, paddingTop: 12, textAlignVertical: "top" },
  chipRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  clientChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1.5, gap: 2, minWidth: 120 },
  row2: { flexDirection: "row", gap: 10 },
  // Invoice line items
  ligneBox: { borderRadius: 12, padding: 12, borderWidth: 1, gap: 10 },
  ligneTopRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  ligneDescInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", padding: 0 },
  ligneBottomRow: { flexDirection: "row", gap: 10 },
  ligneField: { flex: 1, gap: 4 },
  ligneFieldLabel: { fontSize: 10, fontFamily: "Inter_500Medium" },
  ligneNumInput: { height: 36, borderRadius: 8, paddingHorizontal: 10, fontSize: 14, fontFamily: "Inter_500Medium", borderWidth: 1, textAlign: "center" },
  ligneSubtotal: { fontSize: 14, fontFamily: "Inter_700Bold", height: 36, lineHeight: 36 },
  addLigneBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderStyle: "dashed" },
  addLigneBtnText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  totalBox: { borderRadius: 12, padding: 14, borderWidth: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  totalValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
  modalBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  modalBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
