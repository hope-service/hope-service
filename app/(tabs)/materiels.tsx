import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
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
import { EmptyState } from "@/components/EmptyState";
import { useAuth, needsHRApproval } from "@/context/AuthContext";
import { useData, type Materiel } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

const CATEGORIES = ["Machines", "Équipements", "Consommables", "Sécurité", "Autre"];

type StatusFilter = "tous" | "disponible" | "en_maintenance" | "hors_service";

const statusConfig: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "muted" }> = {
  disponible: { label: "Disponible", variant: "success" },
  en_maintenance: { label: "Maintenance", variant: "warning" },
  hors_service: { label: "Hors service", variant: "destructive" },
};

export default function MaterielsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { materiels, addMateriel, updateMateriel, deleteMateriel, addPendingRequest } = useData();
  const { user } = useAuth();
  const isDRHM = needsHRApproval(user?.role);

  const [filterStatus, setFilterStatus] = useState<StatusFilter>("tous");
  const [showModal, setShowModal] = useState(false);
  const [nom, setNom] = useState("");
  const [categorie, setCategorie] = useState("");
  const [quantite, setQuantite] = useState("");
  const [status, setStatus] = useState<Materiel["status"]>("disponible");

  const filtered =
    filterStatus === "tous" ? materiels : materiels.filter((m) => m.status === filterStatus);
  const total = materiels.length;
  const disponibles = materiels.filter((m) => m.status === "disponible").length;
  const maintenance = materiels.filter((m) => m.status === "en_maintenance").length;
  const horsService = materiels.filter((m) => m.status === "hors_service").length;

  function handleAdd() {
    const q = parseInt(quantite, 10);
    if (!nom.trim() || !categorie || isNaN(q)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const data = { nom: nom.trim(), categorie, quantite: q, status };
    if (isDRHM) {
      addPendingRequest({
        type: "materiel", action: "add",
        description: `Nouveau matériel — ${nom.trim()} (${categorie}, qté: ${q})`,
        data,
        requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
      });
    } else {
      addMateriel(data);
    }
    setNom(""); setCategorie(""); setQuantite(""); setStatus("disponible");
    setShowModal(false);
  }

  function handleStatusChange(m: Materiel, newStatus: Materiel["status"]) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isDRHM) {
      addPendingRequest({
        type: "materiel", action: "update",
        description: `Changement de statut — ${m.nom} → ${newStatus === "disponible" ? "Disponible" : "En maintenance"}`,
        data: { id: m.id, updates: { status: newStatus } },
        requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
      });
    } else {
      updateMateriel(m.id, { status: newStatus });
    }
  }

  function handleDelete(m: Materiel) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isDRHM) {
      addPendingRequest({
        type: "materiel", action: "delete",
        description: `Suppression — ${m.nom}`,
        data: { id: m.id },
        requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
      });
    } else {
      deleteMateriel(m.id);
    }
  }

  const catIconMap: Record<string, keyof typeof Feather.glyphMap> = {
    Machines: "settings",
    Équipements: "package",
    Consommables: "droplet",
    Sécurité: "shield",
    Autre: "box",
  };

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
        <Text style={[styles.screenTitle, { color: colors.foreground }]}>Matériels</Text>

        {/* DRHM approval banner */}
        {isDRHM && (
          <View style={[styles.roleBanner, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "40" }]}>
            <Feather name="alert-circle" size={14} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.roleBannerTitle, { color: colors.warning }]}>Mode DRHM — Approbation Manager requise</Text>
              <Text style={[styles.roleBannerSub, { color: colors.mutedForeground }]}>Vos actions sur les matériels seront soumises au Manager pour validation.</Text>
            </View>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsRow}>
          {[
            { label: "Total", value: total, color: colors.primary },
            { label: "Disponibles", value: disponibles, color: colors.success },
            { label: "Maintenance", value: maintenance, color: colors.warning },
            { label: "Hors service", value: horsService, color: colors.destructive },
          ].map((s) => (
            <View key={s.label} style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.filters}>
            {(["tous", "disponible", "en_maintenance", "hors_service"] as StatusFilter[]).map((f) => {
              const labels: Record<StatusFilter, string> = {
                tous: "Tous",
                disponible: "Disponibles",
                en_maintenance: "Maintenance",
                hors_service: "Hors service",
              };
              return (
                <Pressable
                  key={f}
                  onPress={() => setFilterStatus(f)}
                  style={[styles.filterBtn, { backgroundColor: filterStatus === f ? colors.primary : colors.muted }]}
                >
                  <Text style={[styles.filterText, { color: filterStatus === f ? "#fff" : colors.mutedForeground }]}>
                    {labels[f]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* List */}
        {filtered.length === 0 ? (
          <EmptyState icon="tool" title="Aucun matériel" subtitle="Ajoutez votre premier équipement" />
        ) : (
          <View style={styles.list}>
            {filtered.map((m) => {
              const st = statusConfig[m.status] ?? { label: m.status, variant: "muted" as const };
              const catIcon = catIconMap[m.categorie] ?? "box";
              return (
                <View key={m.id} style={[styles.mCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[styles.mIcon, { backgroundColor: colors.secondary }]}>
                    <Feather name={catIcon} size={18} color={colors.primary} />
                  </View>
                  <View style={styles.mInfo}>
                    <Text style={[styles.mName, { color: colors.foreground }]} numberOfLines={1}>{m.nom}</Text>
                    <Text style={[styles.mMeta, { color: colors.mutedForeground }]}>{m.categorie}</Text>
                    {m.dateMaintenance ? (
                      <Text style={[styles.mMeta, { color: colors.warning }]}>Maint: {m.dateMaintenance}</Text>
                    ) : null}
                  </View>
                  <View style={styles.mRight}>
                    <View style={[styles.qtyBadge, { backgroundColor: colors.secondary }]}>
                      <Text style={[styles.qtyText, { color: colors.primary }]}>{m.quantite}</Text>
                    </View>
                    <Badge label={st.label} variant={st.variant} />
                  </View>
                  <View style={styles.mActions}>
                    {m.status !== "disponible" ? (
                      <Pressable
                        onPress={() => handleStatusChange(m, "disponible")}
                        style={[styles.actionBtn, { backgroundColor: (isDRHM ? colors.warning : colors.success) + "18" }]}
                      >
                        <Feather name={isDRHM ? "send" : "check"} size={14} color={isDRHM ? colors.warning : colors.success} />
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => handleStatusChange(m, "en_maintenance")}
                        style={[styles.actionBtn, { backgroundColor: colors.warning + "18" }]}
                      >
                        <Feather name={isDRHM ? "send" : "tool"} size={14} color={colors.warning} />
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => handleDelete(m)}
                      style={[styles.actionBtn, { backgroundColor: (isDRHM ? colors.warning : colors.destructive) + "18" }]}
                    >
                      <Feather name={isDRHM ? "send" : "trash-2"} size={14} color={isDRHM ? colors.warning : colors.destructive} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowModal(true); }}
        style={[styles.fab, { backgroundColor: isDRHM ? colors.warning : colors.primary, bottom: insets.bottom + (Platform.OS === "web" ? 34 : 100) }]}
      >
        <Feather name={isDRHM ? "send" : "plus"} size={24} color="#fff" />
      </Pressable>

      {/* Add Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowModal(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouveau matériel</Text>
          <View style={styles.modalForm}>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
              placeholder="Nom du matériel"
              placeholderTextColor={colors.mutedForeground}
              value={nom}
              onChangeText={setNom}
            />
            <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Catégorie</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.catRow}>
                {CATEGORIES.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setCategorie(c)}
                    style={[styles.catChip, { backgroundColor: categorie === c ? colors.primary : colors.muted, borderColor: categorie === c ? colors.primary : colors.border }]}
                  >
                    <Text style={{ color: categorie === c ? "#fff" : colors.foreground, fontSize: 13, fontFamily: "Inter_500Medium" }}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
              placeholder="Quantité"
              placeholderTextColor={colors.mutedForeground}
              value={quantite}
              onChangeText={setQuantite}
              keyboardType="number-pad"
            />
            <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Statut</Text>
            <View style={styles.statusRow}>
              {(["disponible", "en_maintenance", "hors_service"] as const).map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setStatus(s)}
                  style={[styles.statusChip, { backgroundColor: status === s ? colors.primary : colors.muted, flex: 1 }]}
                >
                  <Text style={{ color: status === s ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium", textAlign: "center" }}>
                    {statusConfig[s]?.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              onPress={handleAdd}
              disabled={!nom || !categorie || !quantite}
              style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: (!nom || !categorie || !quantite) ? 0.5 : 1 }]}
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
  roleBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 14, padding: 14, borderWidth: 1 },
  roleBannerTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  roleBannerSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 3, lineHeight: 16 },
  statsRow: { flexDirection: "row", gap: 8 },
  statBox: { flex: 1, borderRadius: 12, padding: 12, alignItems: "center", borderWidth: 1, gap: 2 },
  statValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  filters: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  filterBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  list: { gap: 10 },
  mCard: { borderRadius: 14, padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  mIcon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  mInfo: { flex: 1, gap: 2 },
  mName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  mMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  mRight: { alignItems: "flex-end", gap: 5 },
  qtyBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  qtyText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  mActions: { flexDirection: "row", gap: 6 },
  actionBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  fab: { position: "absolute", right: 24, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", elevation: 4 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 14 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalForm: { gap: 12 },
  modalLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  modalInput: { height: 48, borderRadius: 12, paddingHorizontal: 16, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  catRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  statusRow: { flexDirection: "row", gap: 8 },
  statusChip: { paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  modalBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  modalBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
