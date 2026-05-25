import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import React, { useMemo, useState } from "react";
import {
  Alert,
  ActivityIndicator,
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
import { useData, type Intervention } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

const JOURS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const TYPES_SERVICE = ["Nettoyage général", "Désinfection médicale", "Nettoyage de bureaux", "Nettoyage industriel", "Entretien espaces verts", "Autre"];
const HEURES = ["06:00","07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00","20:00"];
const DUREES = [1, 2, 3, 4, 5, 6, 7, 8];

const statusConfig: Record<string, { label: string; variant: "success" | "warning" | "primary" | "muted"; color: string }> = {
  planifiee:  { label: "Planifiée",  variant: "primary",  color: "#1565C0" },
  en_cours:   { label: "En cours",   variant: "warning",  color: "#E65100" },
  terminee:   { label: "Terminée",   variant: "success",  color: "#2E7D32" },
  annulee:    { label: "Annulée",    variant: "muted",    color: "#6B7280" },
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

function isSameDay(a: string, b: string) { return a === b; }

function toYMD(d: Date): string { return d.toISOString().split("T")[0]; }

function fmtCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

function openInMaps(lat: number, lng: number, label: string) {
  const encoded = encodeURIComponent(label);
  const url = Platform.OS === "ios"
    ? `maps:?q=${encoded}&ll=${lat},${lng}`
    : `geo:${lat},${lng}?q=${lat},${lng}(${encoded})`;
  Linking.canOpenURL(url).then((can) => {
    if (can) {
      Linking.openURL(url);
    } else {
      Linking.openURL(`https://www.google.com/maps?q=${lat},${lng}`);
    }
  });
}

export default function PlanningScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { clients, employes, interventions, addIntervention, updateIntervention, deleteIntervention } = useData();

  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<string>(toYMD(today));
  const [viewMonth, setViewMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [showModal, setShowModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"tous" | Intervention["status"]>("tous");

  // Form state
  const [titre, setTitre] = useState("");
  const [clientId, setClientId] = useState("");
  const [typeService, setTypeService] = useState("");
  const [heure, setHeure] = useState("08:00");
  const [duree, setDuree] = useState(2);
  const [employeIds, setEmployeIds] = useState<string[]>([]);
  const [adresse, setAdresse] = useState("");
  const [notes, setNotes] = useState("");

  // GPS state
  const [isLocating, setIsLocating] = useState(false);
  const [gpsLat, setGpsLat] = useState<number | null>(null);
  const [gpsLng, setGpsLng] = useState<number | null>(null);

  // Calendar grid
  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push(dateStr);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewMonth]);

  const interventionsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    interventions.forEach((i) => { map[i.date] = (map[i.date] ?? 0) + 1; });
    return map;
  }, [interventions]);

  const dayInterventions = useMemo(() => {
    let list = interventions.filter((i) => isSameDay(i.date, selectedDate));
    if (filterStatus !== "tous") list = list.filter((i) => i.status === filterStatus);
    return list.sort((a, b) => a.heure.localeCompare(b.heure));
  }, [interventions, selectedDate, filterStatus]);

  const upcomingCount = interventions.filter((i) => i.date >= toYMD(today) && i.status === "planifiee").length;
  const todayCount = interventions.filter((i) => i.date === toYMD(today)).length;
  const enCoursCount = interventions.filter((i) => i.status === "en_cours").length;
  const withGpsCount = interventions.filter((i) => i.latitude !== undefined).length;

  function prevMonth() { setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1)); }
  function nextMonth() { setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1)); }
  function toggleEmploye(id: string) {
    setEmployeIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  }

  async function captureGPS() {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission refusée", "Activez la localisation dans les réglages de votre appareil pour utiliser cette fonctionnalité.");
        setIsLocating(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = loc.coords;
      setGpsLat(latitude);
      setGpsLng(longitude);

      // Reverse geocode to fill address if empty
      if (!adresse.trim()) {
        try {
          const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
          if (geo.length > 0) {
            const g = geo[0];
            const parts = [g.street, g.district, g.city, g.country].filter(Boolean);
            if (parts.length > 0) setAdresse(parts.join(", "));
          }
        } catch {
          // Reverse geocode failed silently
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Erreur GPS", "Impossible d'obtenir votre position. Vérifiez que le GPS est activé.");
    } finally {
      setIsLocating(false);
    }
  }

  function clearGPS() {
    setGpsLat(null);
    setGpsLng(null);
  }

  function handleAdd() {
    if (!titre.trim() || !clientId || !typeService || !heure || !adresse.trim()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addIntervention({
      titre: titre.trim(),
      clientId,
      typeService,
      date: selectedDate,
      heure,
      duree,
      employeIds,
      adresse: adresse.trim(),
      notes: notes.trim(),
      status: "planifiee",
      latitude: gpsLat ?? undefined,
      longitude: gpsLng ?? undefined,
    });
    resetForm();
    setShowModal(false);
  }

  function resetForm() {
    setTitre(""); setClientId(""); setTypeService(""); setHeure("08:00");
    setDuree(2); setEmployeIds([]); setAdresse(""); setNotes("");
    setGpsLat(null); setGpsLng(null);
  }

  function nextStatus(current: Intervention["status"]): Intervention["status"] {
    const order: Intervention["status"][] = ["planifiee", "en_cours", "terminee"];
    const idx = order.indexOf(current);
    return order[Math.min(idx + 1, order.length - 1)];
  }

  const getEmployeNames = (ids: string[]) =>
    ids.map((id) => {
      const e = employes.find((emp) => emp.id === id);
      return e ? `${e.prenom[0]}. ${e.nom}` : "";
    }).filter(Boolean).join(", ");

  const getClientName = (id: string) => clients.find((c) => c.id === id)?.nom ?? "Client inconnu";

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
        <Text style={[styles.screenTitle, { color: colors.foreground }]}>Planning</Text>

        {/* Quick stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.primary }]}>
            <Text style={styles.statBoxVal}>{todayCount}</Text>
            <Text style={styles.statBoxLabel}>Aujourd'hui</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.warning }]}>
            <Text style={styles.statBoxVal}>{enCoursCount}</Text>
            <Text style={styles.statBoxLabel}>En cours</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.success }]}>
            <Text style={styles.statBoxVal}>{upcomingCount}</Text>
            <Text style={styles.statBoxLabel}>À venir</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: "#FF6F00" }]}>
            <Feather name="map-pin" size={16} color="#fff" />
            <Text style={styles.statBoxVal}>{withGpsCount}</Text>
            <Text style={styles.statBoxLabel}>GPS</Text>
          </View>
        </View>

        {/* Calendar */}
        <View style={[styles.calendarCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.calendarHeader}>
            <Pressable onPress={prevMonth} style={[styles.navBtn, { backgroundColor: colors.muted }]}>
              <Feather name="chevron-left" size={18} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.monthTitle, { color: colors.foreground }]}>
              {MOIS[viewMonth.getMonth()]} {viewMonth.getFullYear()}
            </Text>
            <Pressable onPress={nextMonth} style={[styles.navBtn, { backgroundColor: colors.muted }]}>
              <Feather name="chevron-right" size={18} color={colors.foreground} />
            </Pressable>
          </View>

          <View style={styles.calendarRow}>
            {JOURS.map((j) => (
              <View key={j} style={styles.calendarCell}>
                <Text style={[styles.dayHeader, { color: colors.mutedForeground }]}>{j}</Text>
              </View>
            ))}
          </View>

          {Array.from({ length: calendarDays.length / 7 }).map((_, weekIdx) => (
            <View key={weekIdx} style={styles.calendarRow}>
              {calendarDays.slice(weekIdx * 7, weekIdx * 7 + 7).map((dateStr, dayIdx) => {
                if (!dateStr) return <View key={dayIdx} style={styles.calendarCell} />;
                const isToday = dateStr === toYMD(today);
                const isSelected = dateStr === selectedDate;
                const hasGps = interventions.filter((i) => i.date === dateStr && i.latitude !== undefined).length > 0;
                const hasDot = !!interventionsByDate[dateStr];
                const dayNum = new Date(dateStr + "T00:00:00").getDate();
                return (
                  <Pressable key={dateStr} onPress={() => setSelectedDate(dateStr)} style={styles.calendarCell}>
                    <View style={[
                      styles.dayCircle,
                      isSelected && { backgroundColor: colors.primary },
                      isToday && !isSelected && { borderWidth: 2, borderColor: colors.primary },
                    ]}>
                      <Text style={[styles.dayNum, { color: isSelected ? "#fff" : isToday ? colors.primary : colors.foreground }]}>
                        {dayNum}
                      </Text>
                    </View>
                    {hasDot && (
                      <View style={styles.dotRow}>
                        <View style={[styles.dot, { backgroundColor: isSelected ? "#fff" : colors.primary }]} />
                        {hasGps && <View style={[styles.dot, { backgroundColor: isSelected ? "rgba(255,255,255,0.7)" : "#FF6F00" }]} />}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {/* Selected day header */}
        <View style={styles.selectedDayHeader}>
          <View>
            <Text style={[styles.selectedDayTitle, { color: colors.foreground }]}>{formatDate(selectedDate)}</Text>
            <Text style={[styles.selectedDayCount, { color: colors.mutedForeground }]}>
              {interventions.filter((i) => i.date === selectedDate).length} intervention(s)
            </Text>
          </View>
          <Pressable
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowModal(true); }}
            style={[styles.addDayBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="plus" size={16} color="#fff" />
            <Text style={styles.addDayBtnText}>Planifier</Text>
          </Pressable>
        </View>

        {/* Status filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.filters}>
            {(["tous", "planifiee", "en_cours", "terminee", "annulee"] as const).map((f) => {
              const labels = { tous: "Tous", planifiee: "Planifiées", en_cours: "En cours", terminee: "Terminées", annulee: "Annulées" };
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

        {/* Interventions list */}
        {dayInterventions.length === 0 ? (
          <EmptyState icon="calendar" title="Aucune intervention" subtitle="Aucune intervention prévue pour ce jour" />
        ) : (
          <View style={styles.list}>
            {dayInterventions.map((inv) => {
              const st = statusConfig[inv.status] ?? statusConfig.planifiee;
              const hasGps = inv.latitude !== undefined && inv.longitude !== undefined;
              return (
                <View key={inv.id} style={[styles.invCard, { backgroundColor: colors.card, borderColor: colors.border, borderLeftColor: st.color, borderLeftWidth: 4 }]}>
                  <View style={styles.invTop}>
                    <View style={styles.invHeader}>
                      <Text style={[styles.invTitre, { color: colors.foreground }]} numberOfLines={1}>{inv.titre}</Text>
                      <Badge label={st.label} variant={st.variant} />
                    </View>
                    <Pressable
                      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); deleteIntervention(inv.id); }}
                      style={[styles.iconBtn, { backgroundColor: colors.destructive + "18" }]}
                    >
                      <Feather name="trash-2" size={13} color={colors.destructive} />
                    </Pressable>
                  </View>

                  <View style={styles.invMeta}>
                    <View style={styles.invMetaItem}>
                      <Feather name="users" size={12} color={colors.accent} />
                      <Text style={[styles.invMetaText, { color: colors.accent }]}>{getClientName(inv.clientId)}</Text>
                    </View>
                    <View style={styles.invMetaItem}>
                      <Feather name="clock" size={12} color={colors.mutedForeground} />
                      <Text style={[styles.invMetaText, { color: colors.mutedForeground }]}>{inv.heure} · {inv.duree}h</Text>
                    </View>
                    <View style={styles.invMetaItem}>
                      <Feather name="map-pin" size={12} color={hasGps ? "#FF6F00" : colors.mutedForeground} />
                      <Text style={[styles.invMetaText, { color: colors.mutedForeground }]} numberOfLines={1}>{inv.adresse}</Text>
                    </View>
                  </View>

                  {/* GPS badge + Maps button */}
                  {hasGps && (
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        openInMaps(inv.latitude!, inv.longitude!, inv.titre);
                      }}
                      style={[styles.gpsRow, { backgroundColor: "#FF6F00" + "15", borderColor: "#FF6F00" + "30" }]}
                    >
                      <Feather name="navigation" size={13} color="#FF6F00" />
                      <Text style={[styles.gpsCoordsText, { color: "#FF6F00" }]}>
                        {fmtCoords(inv.latitude!, inv.longitude!)}
                      </Text>
                      <View style={styles.gpsSpacer} />
                      <View style={styles.mapsBtn}>
                        <Feather name="map" size={12} color="#FF6F00" />
                        <Text style={[styles.mapsBtnText, { color: "#FF6F00" }]}>Ouvrir Maps</Text>
                      </View>
                    </Pressable>
                  )}

                  {inv.employeIds.length > 0 && (
                    <View style={styles.invTeam}>
                      <Feather name="user" size={12} color={colors.primary} />
                      <Text style={[styles.invTeamText, { color: colors.primary }]}>{getEmployeNames(inv.employeIds)}</Text>
                    </View>
                  )}

                  {inv.notes ? (
                    <Text style={[styles.invNotes, { color: colors.mutedForeground, backgroundColor: colors.muted }]} numberOfLines={2}>
                      {inv.notes}
                    </Text>
                  ) : null}

                  {/* Quick status actions */}
                  {inv.status !== "terminee" && inv.status !== "annulee" && (
                    <View style={styles.invActions}>
                      <Pressable
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); updateIntervention(inv.id, { status: nextStatus(inv.status) }); }}
                        style={[styles.actionBtn, { backgroundColor: colors.success + "15", flex: 1 }]}
                      >
                        <Feather name="arrow-right-circle" size={14} color={colors.success} />
                        <Text style={[styles.actionBtnText, { color: colors.success }]}>
                          {inv.status === "planifiee" ? "Démarrer" : "Terminer"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); updateIntervention(inv.id, { status: "annulee" }); }}
                        style={[styles.actionBtn, { backgroundColor: colors.destructive + "15", flex: 1 }]}
                      >
                        <Feather name="x-circle" size={14} color={colors.destructive} />
                        <Text style={[styles.actionBtnText, { color: colors.destructive }]}>Annuler</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ── Add Intervention Modal ── */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => { setShowModal(false); resetForm(); }}>
        <Pressable style={styles.modalOverlay} onPress={() => { setShowModal(false); resetForm(); }} />
        <View style={[styles.modalSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          <View style={styles.modalTitleRow}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Nouvelle intervention</Text>
            <View style={[styles.dateBadge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.dateBadgeText, { color: colors.primary }]}>{formatDate(selectedDate)}</Text>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.modalForm}>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Titre de l'intervention"
                placeholderTextColor={colors.mutedForeground}
                value={titre}
                onChangeText={setTitre}
              />

              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Client</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {clients.filter((c) => c.status === "actif").map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => setClientId(c.id)}
                      style={[styles.chip, { backgroundColor: clientId === c.id ? colors.primary : colors.muted, borderColor: clientId === c.id ? colors.primary : colors.border }]}
                    >
                      <Text style={{ color: clientId === c.id ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium" }} numberOfLines={1}>{c.nom}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Type de service</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {TYPES_SERVICE.map((t) => (
                    <Pressable
                      key={t}
                      onPress={() => setTypeService(t)}
                      style={[styles.chip, { backgroundColor: typeService === t ? colors.primary : colors.muted, borderColor: typeService === t ? colors.primary : colors.border }]}
                    >
                      <Text style={{ color: typeService === t ? "#fff" : colors.foreground, fontSize: 12, fontFamily: "Inter_500Medium" }}>{t}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Heure</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {HEURES.map((h) => (
                    <Pressable key={h} onPress={() => setHeure(h)} style={[styles.smallChip, { backgroundColor: heure === h ? colors.primary : colors.muted }]}>
                      <Text style={{ color: heure === h ? "#fff" : colors.foreground, fontSize: 11, fontFamily: "Inter_500Medium" }}>{h}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Durée (heures)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {DUREES.map((d) => (
                    <Pressable key={d} onPress={() => setDuree(d)} style={[styles.smallChip, { backgroundColor: duree === d ? colors.primary : colors.muted }]}>
                      <Text style={{ color: duree === d ? "#fff" : colors.foreground, fontSize: 11, fontFamily: "Inter_500Medium" }}>{d}h</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>
                Équipe ({employeIds.length} sélectionné{employeIds.length > 1 ? "s" : ""})
              </Text>
              <View style={styles.empGrid}>
                {employes.filter((e) => e.status === "actif").map((e) => {
                  const selected = employeIds.includes(e.id);
                  return (
                    <Pressable
                      key={e.id}
                      onPress={() => toggleEmploye(e.id)}
                      style={[styles.empChip, { backgroundColor: selected ? colors.primary + "18" : colors.muted, borderColor: selected ? colors.primary : colors.border }]}
                    >
                      <View style={[styles.empAvatar, { backgroundColor: selected ? colors.primary : colors.mutedForeground }]}>
                        <Text style={styles.empAvatarText}>{e.prenom[0]}{e.nom[0]}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.empChipName, { color: selected ? colors.primary : colors.foreground }]}>{e.prenom} {e.nom}</Text>
                        <Text style={[styles.empChipPoste, { color: colors.mutedForeground }]}>{e.poste}</Text>
                      </View>
                      {selected && <Feather name="check-circle" size={14} color={colors.primary} />}
                    </Pressable>
                  );
                })}
              </View>

              {/* Address + GPS */}
              <Text style={[styles.modalLabel, { color: colors.mutedForeground }]}>Lieu d'intervention</Text>
              <View style={styles.addressRow}>
                <TextInput
                  style={[styles.modalInput, { flex: 1, backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                  placeholder="Adresse du chantier"
                  placeholderTextColor={colors.mutedForeground}
                  value={adresse}
                  onChangeText={setAdresse}
                />
                <Pressable
                  onPress={captureGPS}
                  disabled={isLocating}
                  style={[styles.gpsBtn, {
                    backgroundColor: gpsLat !== null ? "#FF6F00" : colors.primary,
                    opacity: isLocating ? 0.7 : 1,
                  }]}
                >
                  {isLocating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Feather name={gpsLat !== null ? "navigation" : "crosshair"} size={18} color="#fff" />
                  )}
                </Pressable>
              </View>

              {/* GPS captured indicator */}
              {gpsLat !== null && gpsLng !== null && (
                <View style={[styles.gpsCapturedBox, { backgroundColor: "#FF6F00" + "12", borderColor: "#FF6F00" + "30" }]}>
                  <Feather name="map-pin" size={14} color="#FF6F00" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.gpsCapturedTitle, { color: "#FF6F00" }]}>Position GPS capturée</Text>
                    <Text style={[styles.gpsCapturedCoords, { color: colors.mutedForeground }]}>{fmtCoords(gpsLat, gpsLng)}</Text>
                  </View>
                  <Pressable onPress={clearGPS}>
                    <Feather name="x" size={16} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              )}

              <TextInput
                style={[styles.modalInput, styles.notesInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                placeholder="Notes / instructions spéciales"
                placeholderTextColor={colors.mutedForeground}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={3}
              />

              <Pressable
                onPress={handleAdd}
                disabled={!titre || !clientId || !typeService || !adresse}
                style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: (!titre || !clientId || !typeService || !adresse) ? 0.5 : 1 }]}
              >
                <Feather name="calendar" size={16} color="#fff" />
                <Text style={styles.modalBtnText}>Planifier l'intervention</Text>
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
  statBox: { flex: 1, borderRadius: 14, padding: 10, alignItems: "center", gap: 2 },
  statBoxVal: { color: "#fff", fontSize: 20, fontFamily: "Inter_700Bold" },
  statBoxLabel: { color: "rgba(255,255,255,0.8)", fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  calendarCard: { borderRadius: 18, padding: 16, borderWidth: 1, gap: 10 },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  navBtn: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  monthTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  calendarRow: { flexDirection: "row" },
  calendarCell: { flex: 1, alignItems: "center", paddingVertical: 3, gap: 2 },
  dayHeader: { fontSize: 11, fontFamily: "Inter_500Medium" },
  dayCircle: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  dayNum: { fontSize: 13, fontFamily: "Inter_400Regular" },
  dotRow: { flexDirection: "row", gap: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  selectedDayHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  selectedDayTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  selectedDayCount: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  addDayBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  addDayBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  filters: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  filterBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  list: { gap: 12 },
  invCard: { borderRadius: 14, padding: 14, borderWidth: 1, gap: 10 },
  invTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  invHeader: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  invTitre: { fontSize: 15, fontFamily: "Inter_600SemiBold", flex: 1 },
  iconBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  invMeta: { gap: 5 },
  invMetaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  invMetaText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
  // GPS display on card
  gpsRow: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, padding: 10, borderWidth: 1 },
  gpsCoordsText: { fontSize: 12, fontFamily: "Inter_500Medium", flex: 1 },
  gpsSpacer: { flex: 1 },
  mapsBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  mapsBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  invTeam: { flexDirection: "row", alignItems: "center", gap: 6 },
  invTeamText: { fontSize: 12, fontFamily: "Inter_500Medium", flex: 1 },
  invNotes: { fontSize: 12, fontFamily: "Inter_400Regular", borderRadius: 8, padding: 8, lineHeight: 16 },
  invActions: { flexDirection: "row", gap: 8 },
  actionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderRadius: 10 },
  actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: "92%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  modalTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  dateBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  dateBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  modalForm: { gap: 12, paddingBottom: 8 },
  modalLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  modalInput: { height: 48, borderRadius: 12, paddingHorizontal: 16, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  notesInput: { height: 72, paddingTop: 12, textAlignVertical: "top" },
  chipRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  smallChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 16 },
  empGrid: { gap: 8 },
  empChip: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, borderWidth: 1 },
  empAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  empAvatarText: { color: "#fff", fontSize: 11, fontFamily: "Inter_700Bold" },
  empChipName: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  empChipPoste: { fontSize: 11, fontFamily: "Inter_400Regular" },
  // Address + GPS
  addressRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  gpsBtn: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  gpsCapturedBox: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, padding: 12, borderWidth: 1 },
  gpsCapturedTitle: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  gpsCapturedCoords: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  modalBtn: { height: 52, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  modalBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
