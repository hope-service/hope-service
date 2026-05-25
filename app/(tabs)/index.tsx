import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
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
import { StatCard } from "@/components/StatCard";
import { useAuth, canApprovePDG, canApproveManager } from "@/context/AuthContext";
import { useData, type CompanyProfile } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

function fmt(n: number) {
  return "$" + n.toLocaleString("en-US");
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { clients, contrats, employes, transactions, companyProfile, updateCompanyProfile, pendingRequests, approvePendingRequest, rejectPendingRequest } = useData();
  const isPDGApprover = canApprovePDG(user?.role);
  const isManagerApprover = canApproveManager(user?.role);
  const myPendingRequests = pendingRequests.filter((r) =>
    r.status === "pending" &&
    ((isPDGApprover && r.requiredApproverRole === "pdg") ||
     (isManagerApprover && r.requiredApproverRole === "manager"))
  );
  const router = useRouter();

  const [showSettings, setShowSettings] = useState(false);
  const [pNom, setPNom] = useState("");
  const [pSlogan, setPSlogan] = useState("");
  const [pTel, setPTel] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [pAdresse, setPAdresse] = useState("");
  const [pSiteWeb, setPSiteWeb] = useState("");

  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split("T")[0];
  const monthTx = transactions.filter((t) => t.date >= monthStart);
  const revenus = monthTx.filter((t) => t.type === "revenu").reduce((s, t) => s + t.montant, 0);
  const depenses = monthTx.filter((t) => t.type === "depense").reduce((s, t) => s + t.montant, 0);
  const solde = revenus - depenses;
  const clientsActifs = clients.filter((c) => c.status === "actif").length;
  const contratsActifs = contrats.filter((c) => c.status === "actif").length;
  const employesActifs = employes.filter((e) => e.status === "actif").length;

  const recentTx = transactions.slice(0, 5);
  const recentContrats = contrats.slice(0, 3);

  const contratStatusMap: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "muted" }> = {
    actif: { label: "Actif", variant: "success" },
    expire: { label: "Expiré", variant: "destructive" },
    en_attente: { label: "En attente", variant: "warning" },
    resilie: { label: "Résilié", variant: "muted" },
  };

  const greeting = () => {
    const h = today.getHours();
    if (h < 12) return "Bonjour";
    if (h < 18) return "Bonne après-midi";
    return "Bonsoir";
  };

  const monthName = today.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  function openSettings() {
    setPNom(companyProfile.nom);
    setPSlogan(companyProfile.slogan);
    setPTel(companyProfile.telephone);
    setPEmail(companyProfile.email);
    setPAdresse(companyProfile.adresse);
    setPSiteWeb(companyProfile.siteWeb);
    setShowSettings(true);
  }

  function saveSettings() {
    if (!pNom.trim()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateCompanyProfile({
      nom: pNom.trim(),
      slogan: pSlogan.trim(),
      telephone: pTel.trim(),
      email: pEmail.trim(),
      adresse: pAdresse.trim(),
      siteWeb: pSiteWeb.trim(),
    });
    setShowSettings(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + (Platform.OS === "web" ? 67 : 12),
            paddingBottom: insets.bottom + 120,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground }]}>{greeting()},</Text>
            <Text style={[styles.userName, { color: colors.foreground }]}>{user?.name}</Text>
            <Text style={[styles.date, { color: colors.mutedForeground }]}>
              {today.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); openSettings(); }}
              style={[styles.headerBtn, { backgroundColor: colors.primary + "15" }]}
            >
              <Feather name="settings" size={16} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                await logout();
                router.replace("/login");
              }}
              style={[styles.headerBtn, { backgroundColor: colors.muted }]}
            >
              <Feather name="log-out" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
        </View>

        {/* Pending approvals panel */}
        {myPendingRequests.length > 0 && (
          <View style={styles.approvalSection}>
            <View style={styles.approvalHeader}>
              <View style={[styles.approvalBadge, { backgroundColor: colors.warning + "22" }]}>
                <Feather name="clock" size={13} color={colors.warning} />
                <Text style={[styles.approvalBadgeText, { color: colors.warning }]}>
                  {myPendingRequests.length} en attente
                </Text>
              </View>
              <Text style={[styles.approvalTitle, { color: colors.foreground }]}>Approbations requises</Text>
            </View>
            {myPendingRequests.map((req) => (
              <View key={req.id} style={[styles.approvalCard, { backgroundColor: colors.card, borderColor: colors.warning + "50" }]}>
                <View style={[styles.approvalIcon, { backgroundColor: colors.warning + "18" }]}>
                  <Feather
                    name={req.type === "transaction" ? "dollar-sign" : req.type === "employe" ? "user" : req.type === "presence" ? "clipboard" : "tool"}
                    size={16}
                    color={colors.warning}
                  />
                </View>
                <View style={styles.approvalInfo}>
                  <Text style={[styles.approvalDesc, { color: colors.foreground }]} numberOfLines={2}>{req.description}</Text>
                  <Text style={[styles.approvalMeta, { color: colors.mutedForeground }]}>
                    Par {req.requestedBy.split(" ")[0]} · {req.createdAt}
                  </Text>
                </View>
                <View style={styles.approvalActions}>
                  <Pressable
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); approvePendingRequest(req.id); }}
                    style={[styles.approvalBtn, { backgroundColor: colors.success }]}
                  >
                    <Feather name="check" size={14} color="#fff" />
                  </Pressable>
                  <Pressable
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); rejectPendingRequest(req.id); }}
                    style={[styles.approvalBtn, { backgroundColor: colors.destructive }]}
                  >
                    <Feather name="x" size={14} color="#fff" />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Company banner */}
        <View style={[styles.companyBanner, { backgroundColor: colors.primary }]}>
          <View style={styles.companyBannerLeft}>
            <Text style={styles.companyName}>{companyProfile.nom}</Text>
            <Text style={styles.companySlogan}>{companyProfile.slogan}</Text>
            {companyProfile.telephone ? (
              <View style={styles.companyContact}>
                <Feather name="phone" size={11} color="rgba(255,255,255,0.7)" />
                <Text style={styles.companyContactText}>{companyProfile.telephone}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.companyBannerRight}>
            <View style={styles.companyIconCircle}>
              <Feather name="droplet" size={22} color="#fff" />
            </View>
          </View>
        </View>

        {/* Solde du mois */}
        <View style={[styles.balanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.balanceLabel, { color: colors.mutedForeground }]}>Solde du mois ({monthName})</Text>
          <Text style={[styles.balanceValue, { color: solde >= 0 ? colors.success : colors.destructive }]}>{fmt(solde)}</Text>
          <View style={[styles.balanceDividerH, { backgroundColor: colors.border }]} />
          <View style={styles.balanceRow}>
            <View style={styles.balanceItem}>
              <Feather name="arrow-up-circle" size={14} color={colors.success} />
              <Text style={[styles.balanceItemText, { color: colors.success }]}>{fmt(revenus)}</Text>
              <Text style={[styles.balanceItemLabel, { color: colors.mutedForeground }]}>Revenus</Text>
            </View>
            <View style={[styles.balanceDividerV, { backgroundColor: colors.border }]} />
            <View style={styles.balanceItem}>
              <Feather name="arrow-down-circle" size={14} color={colors.destructive} />
              <Text style={[styles.balanceItemText, { color: colors.destructive }]}>{fmt(depenses)}</Text>
              <Text style={[styles.balanceItemLabel, { color: colors.mutedForeground }]}>Dépenses</Text>
            </View>
          </View>
        </View>

        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          <StatCard label="Clients actifs" value={String(clientsActifs)} icon="users" color={colors.accent} />
          <StatCard label="Contrats actifs" value={String(contratsActifs)} icon="file-text" color={colors.success} />
        </View>
        <View style={styles.kpiGrid}>
          <StatCard label="Personnel actif" value={String(employesActifs)} icon="user-check" color={colors.warning} />
          <StatCard label="Total clients" value={String(clients.length)} icon="briefcase" color={colors.primary} />
        </View>

        {/* Contrats récents */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Contrats récents</Text>
            <Pressable onPress={() => router.push("/(tabs)/clients")}>
              <Text style={[styles.sectionLink, { color: colors.primary }]}>Voir tout</Text>
            </Pressable>
          </View>
          {recentContrats.map((c) => {
            const client = clients.find((cl) => cl.id === c.clientId);
            const st = contratStatusMap[c.status] ?? { label: c.status, variant: "muted" as const };
            return (
              <View key={c.id} style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.listCardLeft}>
                  <View style={[styles.listIcon, { backgroundColor: colors.secondary }]}>
                    <Feather name="file-text" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.listCardInfo}>
                    <Text style={[styles.listCardTitle, { color: colors.foreground }]} numberOfLines={1}>{c.titre}</Text>
                    <Text style={[styles.listCardSub, { color: colors.mutedForeground }]} numberOfLines={1}>{client?.nom ?? "Client inconnu"}</Text>
                  </View>
                </View>
                <View style={styles.listCardRight}>
                  <Badge label={st.label} variant={st.variant} />
                  <Text style={[styles.listCardAmount, { color: colors.foreground }]}>{fmt(c.montant)}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Transactions récentes */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Transactions récentes</Text>
            <Pressable onPress={() => router.push("/(tabs)/finance")}>
              <Text style={[styles.sectionLink, { color: colors.primary }]}>Voir tout</Text>
            </Pressable>
          </View>
          {recentTx.map((t) => (
            <View key={t.id} style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.listCardLeft}>
                <View style={[styles.listIcon, { backgroundColor: (t.type === "revenu" ? colors.success : colors.destructive) + "18" }]}>
                  <Feather name={t.type === "revenu" ? "arrow-up" : "arrow-down"} size={16} color={t.type === "revenu" ? colors.success : colors.destructive} />
                </View>
                <View style={styles.listCardInfo}>
                  <Text style={[styles.listCardTitle, { color: colors.foreground }]} numberOfLines={1}>{t.description}</Text>
                  <Text style={[styles.listCardSub, { color: colors.mutedForeground }]}>{t.categorie} · {t.date}</Text>
                </View>
              </View>
              <Text style={[styles.txAmount, { color: t.type === "revenu" ? colors.success : colors.destructive }]}>
                {t.type === "revenu" ? "+" : "-"}{fmt(t.montant)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* ── Settings Modal ── */}
      <Modal visible={showSettings} transparent animationType="slide" onRequestClose={() => setShowSettings(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowSettings(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <View style={styles.modalTitleRow}>
            <Feather name="settings" size={18} color={colors.primary} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Profil Entreprise</Text>
          </View>
          <Text style={[styles.modalSubtitle, { color: colors.mutedForeground }]}>
            Ces informations apparaissent dans vos factures WhatsApp
          </Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.modalForm}>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Nom de l'entreprise *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  value={pNom}
                  onChangeText={setPNom}
                  placeholder="HOPE SERVICE"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Slogan / Activité</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  value={pSlogan}
                  onChangeText={setPSlogan}
                  placeholder="Nettoyage Professionnel & Désinfection"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={styles.row2}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Téléphone</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                    value={pTel}
                    onChangeText={setPTel}
                    placeholder="+243 82 155 9996"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="phone-pad"
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Email</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                    value={pEmail}
                    onChangeText={setPEmail}
                    placeholder="contact@..."
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Adresse</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  value={pAdresse}
                  onChangeText={setPAdresse}
                  placeholder="Abidjan, Côte d'Ivoire"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Site web (optionnel)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  value={pSiteWeb}
                  onChangeText={setPSiteWeb}
                  placeholder="www.hopeservice.com"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  keyboardType="url"
                />
              </View>

              {/* Preview */}
              <View style={[styles.previewBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Text style={[styles.previewLabel, { color: colors.mutedForeground }]}>Aperçu dans le message WhatsApp</Text>
                <View style={[styles.previewContent, { backgroundColor: "#075E54" + "18", borderColor: "#075E54" + "30" }]}>
                  <Text style={[styles.previewText, { color: colors.foreground }]}>
                    {"🏢 *" + (pNom || "HOPE SERVICE") + "*\n"}
                    {"_" + (pSlogan || "Nettoyage Professionnel & Désinfection") + "_\n"}
                    {pTel ? "📞 " + pTel + "\n" : ""}
                    {pEmail ? "✉️ " + pEmail + "\n" : ""}
                    {pAdresse ? "📍 " + pAdresse : ""}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={saveSettings}
                disabled={!pNom.trim()}
                style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: !pNom.trim() ? 0.5 : 1 }]}
              >
                <Feather name="save" size={16} color="#fff" />
                <Text style={styles.saveBtnText}>Enregistrer</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 20 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  greeting: { fontSize: 13, fontFamily: "Inter_400Regular" },
  userName: { fontSize: 22, fontFamily: "Inter_700Bold", marginTop: 2 },
  date: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 3, textTransform: "capitalize" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  headerBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  // Company banner
  companyBanner: { borderRadius: 18, padding: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  companyBannerLeft: { flex: 1, gap: 4 },
  companyName: { color: "#fff", fontSize: 18, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  companySlogan: { color: "rgba(255,255,255,0.8)", fontSize: 12, fontFamily: "Inter_400Regular" },
  companyContact: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  companyContactText: { color: "rgba(255,255,255,0.7)", fontSize: 11, fontFamily: "Inter_400Regular" },
  companyBannerRight: { marginLeft: 16 },
  companyIconCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  // Balance card
  balanceCard: { borderRadius: 18, padding: 18, borderWidth: 1, gap: 10 },
  balanceLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "capitalize" },
  balanceValue: { fontSize: 28, fontFamily: "Inter_700Bold" },
  balanceDividerH: { height: 1 },
  balanceDividerV: { width: 1, height: 36 },
  balanceRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  balanceItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap" },
  balanceItemText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  balanceItemLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  kpiGrid: { flexDirection: "row", gap: 12 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  sectionLink: { fontSize: 13, fontFamily: "Inter_500Medium" },
  listCard: { borderRadius: 14, padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  listCardLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  listIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  listCardInfo: { flex: 1, gap: 2 },
  listCardTitle: { fontSize: 14, fontFamily: "Inter_500Medium" },
  listCardSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  listCardRight: { alignItems: "flex-end", gap: 4 },
  listCardAmount: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  txAmount: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  // Approval panel
  approvalSection: { gap: 10 },
  approvalHeader: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  approvalBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  approvalBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  approvalTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  approvalCard: { borderRadius: 14, padding: 14, borderWidth: 1.5, flexDirection: "row", alignItems: "center", gap: 12 },
  approvalIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  approvalInfo: { flex: 1, gap: 3 },
  approvalDesc: { fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  approvalMeta: { fontSize: 11, fontFamily: "Inter_400Regular" },
  approvalActions: { flexDirection: "column", gap: 6 },
  approvalBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: "90%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalTitleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalSubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginBottom: 16 },
  modalForm: { gap: 14, paddingBottom: 8 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  input: { height: 48, borderRadius: 12, paddingHorizontal: 16, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  row2: { flexDirection: "row", gap: 10 },
  previewBox: { borderRadius: 12, padding: 14, borderWidth: 1, gap: 8 },
  previewLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  previewContent: { borderRadius: 10, padding: 12, borderWidth: 1 },
  previewText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  saveBtn: { height: 52, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
