import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  FlatList,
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
import { EmptyState } from "@/components/EmptyState";
import { useAuth, needsFinanceApproval } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

type FilterType = "tous" | "revenu" | "depense";

const CATEGORIES_REVENUS = ["Contrat", "Prestation ponctuelle", "Acompte", "Autre"];
const CATEGORIES_DEPENSES = ["Salaires", "Consommables", "Transport", "Maintenance", "Loyer", "Charges", "Autre"];

function fmt(n: number) {
  return "$" + n.toLocaleString("en-US");
}

export default function FinanceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { transactions, addTransaction, deleteTransaction, addPendingRequest } = useData();
  const { user } = useAuth();
  const isDG = needsFinanceApproval(user?.role);
  const isPDG = user?.role === "pdg";

  const [filter, setFilter] = useState<FilterType>("tous");
  const [showModal, setShowModal] = useState(false);
  const [type, setType] = useState<"revenu" | "depense">("revenu");
  const [montant, setMontant] = useState("");
  const [categorie, setCategorie] = useState("");
  const [description, setDescription] = useState("");

  const filtered = filter === "tous" ? transactions : transactions.filter((t) => t.type === filter);
  const revenus = transactions.filter((t) => t.type === "revenu").reduce((s, t) => s + t.montant, 0);
  const depenses = transactions.filter((t) => t.type === "depense").reduce((s, t) => s + t.montant, 0);
  const solde = revenus - depenses;

  function handleAdd() {
    const m = parseFloat(montant.replace(/\s/g, "").replace(",", "."));
    if (!m || !categorie || !description.trim()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const txData = {
      type,
      montant: m,
      categorie,
      description: description.trim(),
      date: new Date().toISOString().split("T")[0],
    };
    if (isDG) {
      addPendingRequest({
        type: "transaction",
        action: "add",
        description: `${type === "revenu" ? "Revenu" : "Dépense"} — ${description.trim()} (${fmt(m)})`,
        data: txData,
        requestedBy: user!.name,
        requestedByRole: "dg",
        requiredApproverRole: "pdg",
      });
    } else {
      addTransaction(txData);
    }
    setMontant(""); setCategorie(""); setDescription("");
    setShowModal(false);
  }

  const categories = type === "revenu" ? CATEGORIES_REVENUS : CATEGORIES_DEPENSES;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16),
            paddingBottom: insets.bottom + 120,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: colors.foreground }]}>Finance</Text>

        {/* DG approval banner */}
        {isDG && (
          <View style={[styles.roleBanner, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "40" }]}>
            <Feather name="alert-circle" size={14} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.roleBannerTitle, { color: colors.warning }]}>Mode DG — Approbation PDG requise</Text>
              <Text style={[styles.roleBannerSub, { color: colors.mutedForeground }]}>Vos entrées/sorties financières seront soumises au PDG pour validation avant enregistrement.</Text>
            </View>
          </View>
        )}

        {/* Solde card */}
        <View style={[styles.soldeCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.soldeLabel}>Solde total</Text>
          <Text style={styles.soldeValue}>{fmt(solde)}</Text>
          <View style={styles.soldeRow}>
            <View style={styles.soldeItem}>
              <Feather name="trending-up" size={13} color="rgba(255,255,255,0.8)" />
              <Text style={styles.soldeItemLabel}>Revenus</Text>
              <Text style={styles.soldeItemValue}>{fmt(revenus)}</Text>
            </View>
            <View style={[styles.soldeDivider, { backgroundColor: "rgba(255,255,255,0.3)" }]} />
            <View style={styles.soldeItem}>
              <Feather name="trending-down" size={13} color="rgba(255,255,255,0.8)" />
              <Text style={styles.soldeItemLabel}>Dépenses</Text>
              <Text style={styles.soldeItemValue}>{fmt(depenses)}</Text>
            </View>
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filters}>
          {(["tous", "revenu", "depense"] as FilterType[]).map((f) => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              style={[
                styles.filterBtn,
                {
                  backgroundColor: filter === f ? colors.primary : colors.muted,
                  borderColor: filter === f ? colors.primary : "transparent",
                },
              ]}
            >
              <Text style={[styles.filterText, { color: filter === f ? "#fff" : colors.mutedForeground }]}>
                {f === "tous" ? "Tous" : f === "revenu" ? "Revenus" : "Dépenses"}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* List */}
        {filtered.length === 0 ? (
          <EmptyState icon="dollar-sign" title="Aucune transaction" subtitle="Ajoutez votre première transaction" />
        ) : (
          <View style={styles.list}>
            {filtered.map((t) => (
              <View
                key={t.id}
                style={[styles.txCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[
                  styles.txIcon,
                  { backgroundColor: (t.type === "revenu" ? colors.success : colors.destructive) + "18" }
                ]}>
                  <Feather
                    name={t.type === "revenu" ? "arrow-up" : "arrow-down"}
                    size={16}
                    color={t.type === "revenu" ? colors.success : colors.destructive}
                  />
                </View>
                <View style={styles.txInfo}>
                  <Text style={[styles.txDesc, { color: colors.foreground }]} numberOfLines={1}>
                    {t.description}
                  </Text>
                  <Text style={[styles.txMeta, { color: colors.mutedForeground }]}>
                    {t.categorie} · {t.date}
                  </Text>
                </View>
                <View style={styles.txRight}>
                  <Text style={[styles.txAmount, { color: t.type === "revenu" ? colors.success : colors.destructive }]}>
                    {t.type === "revenu" ? "+" : "-"}{fmt(t.montant)}
                  </Text>
                  {isPDG && (
                    <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); deleteTransaction(t.id); }}>
                      <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowModal(true); }}
        style={[styles.fab, { backgroundColor: isDG ? colors.warning : colors.primary, bottom: insets.bottom + (Platform.OS === "web" ? 34 : 100) }]}
      >
        <Feather name={isDG ? "send" : "plus"} size={24} color="#fff" />
      </Pressable>

      {/* Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowModal(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouvelle transaction</Text>

          {/* Type toggle */}
          <View style={[styles.typeToggle, { backgroundColor: colors.muted }]}>
            {(["revenu", "depense"] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() => { setType(t); setCategorie(""); }}
                style={[
                  styles.typeBtn,
                  {
                    backgroundColor: type === t ? (t === "revenu" ? colors.success : colors.destructive) : "transparent",
                    flex: 1,
                  }
                ]}
              >
                <Text style={{ color: type === t ? "#fff" : colors.mutedForeground, fontFamily: "Inter_600SemiBold", fontSize: 14 }}>
                  {t === "revenu" ? "Revenu" : "Dépense"}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.modalForm}>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
              placeholder="Montant ($)"
              placeholderTextColor={colors.mutedForeground}
              value={montant}
              onChangeText={setMontant}
              keyboardType="numeric"
            />

            <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Catégorie</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
              <View style={styles.catRow}>
                {categories.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setCategorie(c)}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: categorie === c ? colors.primary : colors.muted,
                        borderColor: categorie === c ? colors.primary : colors.border,
                      }
                    ]}
                  >
                    <Text style={{ color: categorie === c ? "#fff" : colors.foreground, fontSize: 13, fontFamily: "Inter_500Medium" }}>
                      {c}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
              placeholder="Description"
              placeholderTextColor={colors.mutedForeground}
              value={description}
              onChangeText={setDescription}
            />

            <Pressable
              onPress={handleAdd}
              disabled={!montant || !categorie || !description}
              style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: (!montant || !categorie || !description) ? 0.5 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Enregistrer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 18 },
  screenTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  soldeCard: { borderRadius: 20, padding: 22, gap: 10 },
  soldeLabel: { color: "rgba(255,255,255,0.75)", fontSize: 12, fontFamily: "Inter_500Medium" },
  soldeValue: { color: "#fff", fontSize: 28, fontFamily: "Inter_700Bold" },
  soldeRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  soldeItem: { flex: 1, gap: 3 },
  soldeItemLabel: { color: "rgba(255,255,255,0.7)", fontSize: 11, fontFamily: "Inter_400Regular" },
  soldeItemValue: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  soldeDivider: { width: 1, height: 32 },
  filters: { flexDirection: "row", gap: 8 },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  list: { gap: 10 },
  txCard: { borderRadius: 14, padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  txIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  txInfo: { flex: 1, gap: 2 },
  txDesc: { fontSize: 14, fontFamily: "Inter_500Medium" },
  txMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  txRight: { alignItems: "flex-end", gap: 6 },
  txAmount: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  fab: { position: "absolute", right: 24, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", elevation: 4 },
  roleBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 14, padding: 14, borderWidth: 1 },
  roleBannerTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  roleBannerSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 3, lineHeight: 16 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  typeToggle: { flexDirection: "row", borderRadius: 12, padding: 4, gap: 4 },
  typeBtn: { paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  modalForm: { gap: 12 },
  modalLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  modalInput: { height: 48, borderRadius: 12, paddingHorizontal: 16, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  catScroll: { marginBottom: 4 },
  catRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  modalBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  modalBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
