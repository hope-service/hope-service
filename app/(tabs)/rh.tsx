import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  Alert,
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
import { useData, type Employe } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

const POSTES = ["Agent de nettoyage", "Technicien désinfection", "Chef d'équipe", "Responsable qualité", "Administratif", "Chauffeur"];
const DEDUCTION_ABSENCE = 5;

const statusConfig: Record<string, { label: string; variant: "success" | "warning" | "muted" }> = {
  actif: { label: "Actif", variant: "success" },
  conge: { label: "En congé", variant: "warning" },
  inactif: { label: "Inactif", variant: "muted" },
};

const presenceConfig = {
  present: { label: "Présent",  color: "#2E7D32", bg: "#2E7D32" + "18", icon: "check-circle" as const },
  retard:  { label: "Retard",   color: "#E65100", bg: "#E65100" + "18", icon: "clock"        as const },
  absent:  { label: "Absent",   color: "#E53935", bg: "#E53935" + "18", icon: "x-circle"     as const },
};

function fmtSalaire(n: number) { return "$" + n.toLocaleString("en-US"); }
function getInitials(nom: string, prenom: string) { return (prenom[0] ?? "") + (nom[0] ?? ""); }
function toYMD(d: Date) { return d.toISOString().split("T")[0]; }
function fmtDateFR(s: string) {
  const d = new Date(s + "T00:00:00");
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
function firstDayOfMonth(s: string) { return s.slice(0, 7) + "-01"; }

const AVATAR_COLORS = ["#1565C0", "#00ACC1", "#2E7D32", "#E65100", "#6A1B9A", "#AD1457"];

export default function RHScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { employes, addEmploye, updateEmploye, deleteEmploye, presences, markPresence, addPendingRequest } = useData();
  const { user } = useAuth();
  const isDRHM = needsHRApproval(user?.role);

  // Tabs
  const [activeTab, setActiveTab] = useState<"personnel" | "presence">("personnel");

  // Personnel tab state
  const [filterStatus, setFilterStatus] = useState<"tous" | Employe["status"]>("tous");
  const [showModal, setShowModal] = useState(false);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [poste, setPoste] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [salaire, setSalaire] = useState("");
  const [dateEmbauche, setDateEmbauche] = useState("");

  // Presence tab state
  const today = toYMD(new Date());
  const [presenceDate, setPresenceDate] = useState(today);

  // Stats
  const actifs = employes.filter((e) => e.status === "actif").length;
  const enConge = employes.filter((e) => e.status === "conge").length;
  const inactifs = employes.filter((e) => e.status === "inactif").length;
  const totalSalaires = employes.filter((e) => e.status === "actif").reduce((s, e) => s + e.salaire, 0);
  const filtered = filterStatus === "tous" ? employes : employes.filter((e) => e.status === filterStatus);

  // Presence for selected day
  const dayPresences = useMemo(
    () => presences.filter((p) => p.date === presenceDate),
    [presences, presenceDate]
  );

  // Month absence stats
  const monthPrefix = presenceDate.slice(0, 7);
  const monthAbsences = useMemo(
    () => presences.filter((p) => p.date.startsWith(monthPrefix) && p.status === "absent"),
    [presences, monthPrefix]
  );
  const totalDeductionsMois = monthAbsences.reduce((s, p) => s + p.deduction, 0);

  function getPresenceForEmploye(employeId: string) {
    return dayPresences.find((p) => p.employeId === employeId);
  }

  function handleMarkPresent(emp: Employe) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const data = { employeId: emp.id, date: presenceDate, status: "present" as const, deduction: 0 };
    if (isDRHM) {
      addPendingRequest({
        type: "presence", action: "add",
        description: `Présence — ${emp.prenom} ${emp.nom} → Présent (${presenceDate})`,
        data, requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
      });
    } else {
      markPresence(data);
    }
  }

  function handleMarkRetard(emp: Employe) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const data = { employeId: emp.id, date: presenceDate, status: "retard" as const, deduction: 0 };
    if (isDRHM) {
      addPendingRequest({
        type: "presence", action: "add",
        description: `Présence — ${emp.prenom} ${emp.nom} → Retard (${presenceDate})`,
        data, requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
      });
    } else {
      markPresence(data);
    }
  }

  function handleMarkAbsent(emp: Employe) {
    Alert.alert(
      "⚠️ Absence — Déduction salariale",
      `${emp.prenom} ${emp.nom} sera marqué(e) ABSENT(E).\n\n$${DEDUCTION_ABSENCE} seront déduits de son salaire mensuel de ${fmtSalaire(emp.salaire)}.\n\nConfirmer l'absence ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Confirmer l'absence",
          style: "destructive",
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            const data = { employeId: emp.id, date: presenceDate, status: "absent" as const, deduction: DEDUCTION_ABSENCE };
            if (isDRHM) {
              addPendingRequest({
                type: "presence", action: "add",
                description: `Présence — ${emp.prenom} ${emp.nom} → Absent −$${DEDUCTION_ABSENCE} (${presenceDate})`,
                data, requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
              });
            } else {
              markPresence(data);
            }
          },
        },
      ]
    );
  }

  function shiftDate(delta: number) {
    const d = new Date(presenceDate + "T00:00:00");
    d.setDate(d.getDate() + delta);
    setPresenceDate(toYMD(d));
  }

  function handleAdd() {
    const sal = parseFloat(salaire.replace(/\s/g, "").replace(",", "."));
    if (!nom.trim() || !prenom.trim() || !poste || !telephone.trim() || isNaN(sal)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const empData = {
      nom: nom.trim(), prenom: prenom.trim(), poste,
      telephone: telephone.trim(), email: email.trim(),
      salaire: sal,
      dateEmbauche: dateEmbauche || new Date().toISOString().split("T")[0],
      status: "actif" as const,
    };
    if (isDRHM) {
      addPendingRequest({
        type: "employe", action: "add",
        description: `Nouvel employé — ${prenom.trim()} ${nom.trim()} (${poste})`,
        data: empData, requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
      });
    } else {
      addEmploye(empData);
    }
    setNom(""); setPrenom(""); setPoste(""); setTelephone(""); setEmail(""); setSalaire(""); setDateEmbauche("");
    setShowModal(false);
  }

  const activeEmployes = employes.filter((e) => e.status === "actif");
  const presentCount = dayPresences.filter((p) => p.status === "present").length;
  const retardCount  = dayPresences.filter((p) => p.status === "retard").length;
  const absentCount  = dayPresences.filter((p) => p.status === "absent").length;
  const nonMarqueCount = activeEmployes.length - dayPresences.length;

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
        <Text style={[styles.screenTitle, { color: colors.foreground }]}>Personnel</Text>

        {/* DRHM approval banner */}
        {isDRHM && (
          <View style={[styles.roleBanner, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "40" }]}>
            <Feather name="alert-circle" size={14} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.roleBannerTitle, { color: colors.warning }]}>Mode DRHM — Approbation Manager requise</Text>
              <Text style={[styles.roleBannerSub, { color: colors.mutedForeground }]}>Vos actions RH (ajout employé, présences) seront soumises au Manager pour validation.</Text>
            </View>
          </View>
        )}

        {/* Tab toggle */}
        <View style={[styles.tabRow, { backgroundColor: colors.muted }]}>
          {([
            { key: "personnel", label: "Employés", icon: "users" },
            { key: "presence",  label: "Présences", icon: "clipboard" },
          ] as const).map((t) => (
            <Pressable
              key={t.key}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActiveTab(t.key); }}
              style={[styles.tab, activeTab === t.key && { backgroundColor: colors.card, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }]}
            >
              <Feather name={t.icon} size={14} color={activeTab === t.key ? colors.primary : colors.mutedForeground} />
              <Text style={[styles.tabText, { color: activeTab === t.key ? colors.primary : colors.mutedForeground }]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* ═══════════════ PERSONNEL TAB ═══════════════ */}
        {activeTab === "personnel" && (
          <>
            <View style={[styles.salairesCard, { backgroundColor: colors.primary }]}>
              <Text style={styles.salairesLabel}>Masse salariale mensuelle</Text>
              <Text style={styles.salairesValue}>{fmtSalaire(totalSalaires)}</Text>
              <Text style={styles.salairesNote}>{actifs} employé(s) actif(s)</Text>
            </View>

            <View style={styles.statsRow}>
              {[
                { label: "Total",    value: employes.length, color: colors.primary },
                { label: "Actifs",   value: actifs,          color: colors.success },
                { label: "Congé",    value: enConge,         color: colors.warning },
                { label: "Inactifs", value: inactifs,        color: colors.mutedForeground },
              ].map((s) => (
                <View key={s.label} style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
                  <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
                </View>
              ))}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.filters}>
                {(["tous", "actif", "conge", "inactif"] as const).map((f) => {
                  const labels = { tous: "Tous", actif: "Actifs", conge: "En congé", inactif: "Inactifs" };
                  return (
                    <Pressable
                      key={f}
                      onPress={() => setFilterStatus(f)}
                      style={[styles.filterBtn, { backgroundColor: filterStatus === f ? colors.primary : colors.muted }]}
                    >
                      <Text style={[styles.filterText, { color: filterStatus === f ? "#fff" : colors.mutedForeground }]}>{labels[f]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {filtered.length === 0 ? (
              <EmptyState icon="users" title="Aucun employé" subtitle="Ajoutez votre premier employé" />
            ) : (
              <View style={styles.list}>
                {filtered.map((e, idx) => {
                  const st = statusConfig[e.status] ?? { label: e.status, variant: "muted" as const };
                  const avatarColor = AVATAR_COLORS[idx % AVATAR_COLORS.length];

                  // Deductions this month
                  const empAbsences = presences.filter((p) => p.employeId === e.id && p.date.startsWith(monthPrefix) && p.status === "absent");
                  const totalDed = empAbsences.reduce((s, p) => s + p.deduction, 0);

                  return (
                    <View key={e.id} style={[styles.empCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                        <Text style={styles.avatarText}>{getInitials(e.nom, e.prenom)}</Text>
                      </View>
                      <View style={styles.empInfo}>
                        <Text style={[styles.empName, { color: colors.foreground }]}>{e.prenom} {e.nom}</Text>
                        <Text style={[styles.empPoste, { color: colors.mutedForeground }]}>{e.poste}</Text>
                        <Text style={[styles.empTel, { color: colors.accent }]}>{e.telephone}</Text>
                        {totalDed > 0 && (
                          <View style={styles.dedRow}>
                            <Feather name="alert-circle" size={10} color="#E53935" />
                            <Text style={styles.dedText}>Déductions mois: ${totalDed}</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.empRight}>
                        <Badge label={st.label} variant={st.variant} />
                        <Text style={[styles.empSalaire, { color: colors.primary }]}>{fmtSalaire(e.salaire)}</Text>
                        <View style={styles.empActions}>
                          {e.status === "actif" ? (
                            <Pressable
                              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); updateEmploye(e.id, { status: "conge" }); }}
                              style={[styles.actionBtn, { backgroundColor: colors.warning + "18" }]}
                            >
                              <Feather name="coffee" size={13} color={colors.warning} />
                            </Pressable>
                          ) : (
                            <Pressable
                              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); updateEmploye(e.id, { status: "actif" }); }}
                              style={[styles.actionBtn, { backgroundColor: colors.success + "18" }]}
                            >
                              <Feather name="check" size={13} color={colors.success} />
                            </Pressable>
                          )}
                          <Pressable
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              if (isDRHM) {
                                addPendingRequest({
                                  type: "employe", action: "delete",
                                  description: `Suppression employé — ${e.prenom} ${e.nom}`,
                                  data: { id: e.id }, requestedBy: user!.name, requestedByRole: "drhm", requiredApproverRole: "manager",
                                });
                              } else {
                                deleteEmploye(e.id);
                              }
                            }}
                            style={[styles.actionBtn, { backgroundColor: (isDRHM ? colors.warning : colors.destructive) + "18" }]}
                          >
                            <Feather name={isDRHM ? "send" : "trash-2"} size={13} color={isDRHM ? colors.warning : colors.destructive} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}

        {/* ═══════════════ PRÉSENCE TAB ═══════════════ */}
        {activeTab === "presence" && (
          <>
            {/* Date navigation */}
            <View style={[styles.dateNavCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Pressable onPress={() => shiftDate(-1)} style={[styles.navBtn, { backgroundColor: colors.muted }]}>
                <Feather name="chevron-left" size={20} color={colors.foreground} />
              </Pressable>
              <View style={{ alignItems: "center", flex: 1 }}>
                <Text style={[styles.dateNavLabel, { color: colors.foreground }]} numberOfLines={1}>
                  {fmtDateFR(presenceDate)}
                </Text>
                {presenceDate === today && (
                  <View style={[styles.todayBadge, { backgroundColor: colors.primary + "18" }]}>
                    <Text style={[styles.todayBadgeText, { color: colors.primary }]}>Aujourd'hui</Text>
                  </View>
                )}
              </View>
              <Pressable onPress={() => shiftDate(1)} style={[styles.navBtn, { backgroundColor: colors.muted }]}>
                <Feather name="chevron-right" size={20} color={colors.foreground} />
              </Pressable>
            </View>

            {/* Day stats */}
            <View style={styles.presStatsRow}>
              {[
                { label: "Présents",  value: presentCount,  color: "#2E7D32" },
                { label: "Retards",   value: retardCount,   color: "#E65100" },
                { label: "Absents",   value: absentCount,   color: "#E53935" },
                { label: "Non marqué",value: nonMarqueCount,color: colors.mutedForeground },
              ].map((s) => (
                <View key={s.label} style={[styles.presStatBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.presStatVal, { color: s.color }]}>{s.value}</Text>
                  <Text style={[styles.presStatLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
                </View>
              ))}
            </View>

            {/* Month deductions banner */}
            {totalDeductionsMois > 0 && (
              <View style={[styles.deductionBanner, { backgroundColor: "#E53935" + "12", borderColor: "#E53935" + "30" }]}>
                <Feather name="alert-triangle" size={16} color="#E53935" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.deductionBannerTitle}>Déductions du mois en cours</Text>
                  <Text style={styles.deductionBannerSub}>{monthAbsences.length} absence(s) · ${totalDeductionsMois} à déduire des salaires</Text>
                </View>
              </View>
            )}

            {/* Employee presence list */}
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
              Agents actifs ({activeEmployes.length})
            </Text>

            {activeEmployes.length === 0 ? (
              <EmptyState icon="users" title="Aucun agent actif" subtitle="Ajoutez des employés dans l'onglet Employés" />
            ) : (
              <View style={styles.list}>
                {activeEmployes.map((emp, idx) => {
                  const pres = getPresenceForEmploye(emp.id);
                  const avatarColor = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                  const cfg = pres ? presenceConfig[pres.status] : null;

                  return (
                    <View key={emp.id} style={[styles.presCard, { backgroundColor: colors.card, borderColor: cfg ? cfg.color + "50" : colors.border, borderLeftWidth: 4, borderLeftColor: cfg ? cfg.color : colors.border }]}>
                      <View style={styles.presCardTop}>
                        <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                          <Text style={styles.avatarText}>{getInitials(emp.nom, emp.prenom)}</Text>
                        </View>
                        <View style={styles.presEmpInfo}>
                          <Text style={[styles.empName, { color: colors.foreground }]}>{emp.prenom} {emp.nom}</Text>
                          <Text style={[styles.empPoste, { color: colors.mutedForeground }]}>{emp.poste}</Text>
                        </View>
                        {cfg && (
                          <View style={[styles.presBadge, { backgroundColor: cfg.bg }]}>
                            <Feather name={cfg.icon} size={12} color={cfg.color} />
                            <Text style={[styles.presBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                          </View>
                        )}
                      </View>

                      {/* Action buttons */}
                      <View style={styles.presActions}>
                        <Pressable
                          onPress={() => handleMarkPresent(emp)}
                          style={[
                            styles.presBtn,
                            { backgroundColor: pres?.status === "present" ? "#2E7D32" : "#2E7D32" + "18",
                              borderColor: "#2E7D32" + "40" },
                          ]}
                        >
                          <Feather name="check-circle" size={14} color={pres?.status === "present" ? "#fff" : "#2E7D32"} />
                          <Text style={[styles.presBtnText, { color: pres?.status === "present" ? "#fff" : "#2E7D32" }]}>Présent</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleMarkRetard(emp)}
                          style={[
                            styles.presBtn,
                            { backgroundColor: pres?.status === "retard" ? "#E65100" : "#E65100" + "18",
                              borderColor: "#E65100" + "40" },
                          ]}
                        >
                          <Feather name="clock" size={14} color={pres?.status === "retard" ? "#fff" : "#E65100"} />
                          <Text style={[styles.presBtnText, { color: pres?.status === "retard" ? "#fff" : "#E65100" }]}>Retard</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleMarkAbsent(emp)}
                          style={[
                            styles.presBtn,
                            { backgroundColor: pres?.status === "absent" ? "#E53935" : "#E53935" + "18",
                              borderColor: "#E53935" + "40" },
                          ]}
                        >
                          <Feather name="x-circle" size={14} color={pres?.status === "absent" ? "#fff" : "#E53935"} />
                          <Text style={[styles.presBtnText, { color: pres?.status === "absent" ? "#fff" : "#E53935" }]}>Absent</Text>
                        </Pressable>
                      </View>

                      {/* Absence deduction warning */}
                      {pres?.status === "absent" && (
                        <View style={[styles.deductionRow, { backgroundColor: "#E53935" + "10" }]}>
                          <Feather name="dollar-sign" size={12} color="#E53935" />
                          <Text style={styles.deductionRowText}>
                            Déduction de ${pres.deduction} appliquée au salaire de {emp.prenom}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}

            {/* Monthly absences summary */}
            {monthAbsences.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
                  Absences du mois ({monthAbsences.length})
                </Text>
                <View style={styles.list}>
                  {monthAbsences.map((p) => {
                    const emp = employes.find((e) => e.id === p.employeId);
                    if (!emp) return null;
                    return (
                      <View key={p.id} style={[styles.absenceRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Feather name="alert-circle" size={14} color="#E53935" />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.absenceEmp, { color: colors.foreground }]}>{emp.prenom} {emp.nom}</Text>
                          <Text style={[styles.absenceDate, { color: colors.mutedForeground }]}>{fmtDateFR(p.date)}</Text>
                        </View>
                        <View style={[styles.absenceDeduction, { backgroundColor: "#E53935" + "15" }]}>
                          <Text style={styles.absenceDeductionText}>-${p.deduction}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* FAB — only on Personnel tab */}
      {activeTab === "personnel" && (
        <Pressable
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowModal(true); }}
          style={[styles.fab, { backgroundColor: isDRHM ? colors.warning : colors.primary, bottom: insets.bottom + (Platform.OS === "web" ? 34 : 100) }]}
        >
          <Feather name={isDRHM ? "send" : "plus"} size={24} color="#fff" />
        </Pressable>
      )}

      {/* Add Employee Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowModal(false)} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouvel employé</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalForm}>
              <View style={styles.row2}>
                <TextInput
                  style={[styles.modalInput, styles.halfInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  placeholder="Prénom"
                  placeholderTextColor={colors.mutedForeground}
                  value={prenom}
                  onChangeText={setPrenom}
                />
                <TextInput
                  style={[styles.modalInput, styles.halfInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  placeholder="Nom"
                  placeholderTextColor={colors.mutedForeground}
                  value={nom}
                  onChangeText={setNom}
                />
              </View>
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Poste</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.catRow}>
                  {POSTES.map((p) => (
                    <Pressable
                      key={p}
                      onPress={() => setPoste(p)}
                      style={[styles.catChip, { backgroundColor: poste === p ? colors.primary : colors.muted, borderColor: poste === p ? colors.primary : colors.border }]}
                    >
                      <Text style={{ color: poste === p ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium" }}>{p}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Téléphone"
                placeholderTextColor={colors.mutedForeground}
                value={telephone}
                onChangeText={setTelephone}
                keyboardType="phone-pad"
              />
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Email"
                placeholderTextColor={colors.mutedForeground}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Salaire ($)"
                placeholderTextColor={colors.mutedForeground}
                value={salaire}
                onChangeText={setSalaire}
                keyboardType="numeric"
              />
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Date d'embauche (AAAA-MM-JJ)"
                placeholderTextColor={colors.mutedForeground}
                value={dateEmbauche}
                onChangeText={setDateEmbauche}
              />
              <Pressable
                onPress={handleAdd}
                disabled={!nom || !prenom || !poste || !telephone || !salaire}
                style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: (!nom || !prenom || !poste || !telephone || !salaire) ? 0.5 : 1 }]}
              >
                <Text style={styles.modalBtnText}>Enregistrer</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 16 },
  screenTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  roleBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 14, padding: 14, borderWidth: 1 },
  roleBannerTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  roleBannerSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 3, lineHeight: 16 },
  tabRow: { flexDirection: "row", borderRadius: 14, padding: 4, gap: 4 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10 },
  tabText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  // Personnel
  salairesCard: { borderRadius: 18, padding: 20, gap: 4 },
  salairesLabel: { color: "rgba(255,255,255,0.75)", fontSize: 12, fontFamily: "Inter_500Medium" },
  salairesValue: { color: "#fff", fontSize: 26, fontFamily: "Inter_700Bold" },
  salairesNote: { color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular" },
  statsRow: { flexDirection: "row", gap: 8 },
  statBox: { flex: 1, borderRadius: 12, padding: 10, alignItems: "center", borderWidth: 1, gap: 2 },
  statValue: { fontSize: 18, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  filters: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  filterBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  list: { gap: 10 },
  empCard: { borderRadius: 14, padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  avatarText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  empInfo: { flex: 1, gap: 2 },
  empName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  empPoste: { fontSize: 11, fontFamily: "Inter_400Regular" },
  empTel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  dedRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  dedText: { fontSize: 10, color: "#E53935", fontFamily: "Inter_600SemiBold" },
  empRight: { alignItems: "flex-end", gap: 5 },
  empSalaire: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  empActions: { flexDirection: "row", gap: 5 },
  actionBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  // Presence tab
  sectionLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  dateNavCard: { flexDirection: "row", alignItems: "center", borderRadius: 16, padding: 14, borderWidth: 1, gap: 10 },
  navBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  dateNavLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", textAlign: "center", textTransform: "capitalize" },
  todayBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginTop: 4 },
  todayBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  presStatsRow: { flexDirection: "row", gap: 6 },
  presStatBox: { flex: 1, borderRadius: 12, padding: 10, alignItems: "center", borderWidth: 1, gap: 2 },
  presStatVal: { fontSize: 18, fontFamily: "Inter_700Bold" },
  presStatLabel: { fontSize: 9, fontFamily: "Inter_400Regular", textAlign: "center" },
  deductionBanner: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 14, borderWidth: 1 },
  deductionBannerTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#E53935" },
  deductionBannerSub: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#E53935", marginTop: 2 },
  presCard: { borderRadius: 14, padding: 14, borderWidth: 1, gap: 12 },
  presCardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  presEmpInfo: { flex: 1, gap: 2 },
  presBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  presBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  presActions: { flexDirection: "row", gap: 8 },
  presBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 9, borderRadius: 10, borderWidth: 1 },
  presBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  deductionRow: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, padding: 8 },
  deductionRowText: { fontSize: 12, fontFamily: "Inter_500Medium", color: "#E53935", flex: 1 },
  absenceRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, padding: 12, borderWidth: 1 },
  absenceEmp: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  absenceDate: { fontSize: 11, fontFamily: "Inter_400Regular", textTransform: "capitalize" },
  absenceDeduction: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  absenceDeductionText: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#E53935" },
  // Modal
  fab: { position: "absolute", right: 24, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", elevation: 4 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", marginBottom: 4 },
  modalForm: { gap: 12, paddingBottom: 8 },
  modalLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  modalInput: { height: 48, borderRadius: 12, paddingHorizontal: 16, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  row2: { flexDirection: "row", gap: 10 },
  halfInput: { flex: 1 },
  catRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  catChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  modalBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  modalBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
