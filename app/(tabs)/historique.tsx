import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const CATEGORIES = [
  { key: "dejeuners", label: "Dejeuners" },
  { key: "diners", label: "Diners" },
  { key: "petitsDejeuners", label: "Petits-dejeuners" },
  { key: "desserts", label: "Desserts" },
];

function afficherIng(ing) {
  if (typeof ing === "object" && ing !== null) return (ing.nom || "") + (ing.quantite ? " - " + ing.quantite : "");
  return String(ing);
}
function estSaison(ing) { return typeof ing === "object" && ing !== null && ing.saison === true; }

export default function HistoriqueScreen() {
  const [archives, setArchives] = useState([]);
  const [courses, setCourses] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [recetteDetail, setRecetteDetail] = useState(null);
  const [showCourses, setShowCourses] = useState(false);
  const [archiveOuverte, setArchiveOuverte] = useState(0);

  useFocusEffect(useCallback(() => { charger(); }, []));

  const charger = async () => {
    setLoading(true);
    try {
      const a = await AsyncStorage.getItem("archives");
      const c = await AsyncStorage.getItem("courses_sauvegardees");
      if (a) setArchives(JSON.parse(a));
      if (c) setCourses(JSON.parse(c));
    } catch (e) {}
    setLoading(false);
  };

  const supprimerArchive = (index) => {
    Alert.alert("Supprimer", "Supprimer ce planning de l historique ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Supprimer", style: "destructive", onPress: async () => {
        const newArchives = archives.filter((_, i) => i !== index);
        setArchives(newArchives);
        await AsyncStorage.setItem("archives", JSON.stringify(newArchives));
      }},
    ]);
  };

  const voirDetail = async (recette) => {
    if (recette.etapes && recette.etapes.length > 0) { setRecetteDetail(recette); return; }
    setLoadingDetail(true);
    try {
      const res = await fetch("https://recettes-serveur-production.up.railway.app/recette-detail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom: recette.nom, equipements: { four: true, induction: true }, preferences: {} }),
      });
      const data = await res.json();
      setRecetteDetail({ ...recette, ...data });
    } catch (e) { alert("Erreur chargement"); }
    setLoadingDetail(false);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#2D6A4F" /></View>;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Historique</Text>
        <Text style={styles.subtitle}>{archives.length} planning{archives.length > 1 ? "s" : ""} archive{archives.length > 1 ? "s" : ""}</Text>
      </View>

      {archives.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}></Text>
          <Text style={styles.emptyText}>Aucun historique</Text>
          <Text style={styles.emptySubtext}>Valide un planning pour le retrouver ici !</Text>
        </View>
      ) : (
        archives.map((archive, archiveIdx) => (
          <View key={archiveIdx} style={styles.archiveSection}>
            <View style={styles.archiveHeader}>
              <View>
                <Text style={styles.archiveDate}>{archive.date}</Text>
                <Text style={styles.archiveCount}>{Object.values(archive.planning).flat().length} plats</Text>
              </View>
              <View style={styles.archiveActions}>
                {archive.courses && (
                  <TouchableOpacity style={styles.coursesBtn} onPress={() => { setCourses(archive.courses); setShowCourses(true); }}>
                    <Text style={styles.coursesBtnText}>Courses</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.supprimerArchiveBtn} onPress={() => supprimerArchive(archiveIdx)}>
                  <Text style={styles.supprimerArchiveBtnText}>x</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity style={styles.toggleBtn} onPress={() => setArchiveOuverte(archiveOuverte === archiveIdx ? -1 : archiveIdx)}>
              <Text style={styles.toggleBtnText}>{archiveOuverte === archiveIdx ? "Masquer les plats" : "Voir les plats"}</Text>
            </TouchableOpacity>

            {archiveOuverte === archiveIdx && CATEGORIES.filter(cat => archive.planning[cat.key]?.length > 0).map(cat => (
              <View key={cat.key}>
                <Text style={styles.catTitre}>{cat.label}</Text>
                {archive.planning[cat.key].map((r, i) => (
                  <TouchableOpacity key={i} style={styles.recetteCard} onPress={() => voirDetail(r)}>
                    <Text style={styles.recetteEmoji}>{r.emoji}</Text>
                    <View style={styles.recetteInfo}>
                      <Text style={styles.recetteNom}>{r.nom}</Text>
                      <Text style={styles.recetteMeta}>{r.temps} - {r.difficulte}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
          </View>
        ))
      )}

      <Modal visible={loadingDetail} transparent>
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color="#2D6A4F" size="large" />
        </View>
      </Modal>

      <Modal visible={!!recetteDetail} animationType="slide" onRequestClose={() => setRecetteDetail(null)}>
        <ScrollView style={styles.modal}>
          {recetteDetail && (
            <View style={styles.modalContent}>
              <Text style={styles.modalEmoji}>{recetteDetail.emoji}</Text>
              <Text style={styles.modalTitle}>{recetteDetail.nom}</Text>
              <View style={styles.modalMeta}>
                <Text style={styles.modalMetaText}>{recetteDetail.temps}</Text>
                <Text style={styles.modalMetaText}>{recetteDetail.difficulte}</Text>
              </View>
              {recetteDetail.ingredients && (<>
                <Text style={styles.modalSection}>Ingredients</Text>
                {recetteDetail.ingredients.map((ing, i) => (
                  <View key={i} style={styles.ingredientRow}>
                    <Text style={styles.modalItem}>- {afficherIng(ing)}</Text>
                    {estSaison(ing) && <Text style={styles.saisonBadge}>saison</Text>}
                  </View>
                ))}
              </>)}
              {recetteDetail.etapes && (<>
                <Text style={styles.modalSection}>Etapes</Text>
                {recetteDetail.etapes.map((e, i) => <Text key={i} style={styles.modalItem}>{i+1}. {e}</Text>)}
              </>)}
              {recetteDetail.conseil && <View style={styles.conseilBox}><Text style={styles.conseilText}>Conseil : {recetteDetail.conseil}</Text></View>}
              <TouchableOpacity style={styles.closeButton} onPress={() => setRecetteDetail(null)}>
                <Text style={styles.closeButtonText}>Fermer</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </Modal>

      <Modal visible={showCourses} animationType="slide" onRequestClose={() => setShowCourses(false)}>
        <ScrollView style={styles.modal}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Liste de courses</Text>
            {courses?.rayons?.map((rayon, idx) => (
              <View key={idx} style={styles.rayon}>
                <Text style={styles.rayonTitre}>{rayon.nom}</Text>
                {rayon.articles?.map((article, i) => (
                  <View key={i} style={styles.articleRow}>
                    <Text style={styles.articleNom}>{article.nom}</Text>
                    <Text style={styles.articleQte}>{article.quantite}</Text>
                  </View>
                ))}
              </View>
            ))}
            <TouchableOpacity style={styles.closeButton} onPress={() => setShowCourses(false)}>
              <Text style={styles.closeButtonText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAFAF7" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { padding: 28, paddingTop: 60, backgroundColor: "#2D6A4F" },
  title: { color: "#FFFFFF", fontSize: 26, fontWeight: "700" },
  subtitle: { color: "#B7E4C7", fontSize: 14, marginTop: 4 },
  empty: { alignItems: "center", marginTop: 80, paddingHorizontal: 40 },
  emptyEmoji: { fontSize: 60, marginBottom: 16 },
  emptyText: { fontSize: 18, fontWeight: "600", color: "#2D6A4F", marginBottom: 8, textAlign: "center" },
  emptySubtext: { fontSize: 14, color: "#95A5A6", textAlign: "center", lineHeight: 22 },
  archiveSection: { backgroundColor: "#FFFFFF", margin: 16, marginBottom: 8, borderRadius: 16, padding: 16, elevation: 2 },
  archiveHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  archiveDate: { fontSize: 15, fontWeight: "700", color: "#1B4332" },
  archiveCount: { fontSize: 12, color: "#95A5A6", marginTop: 2 },
  archiveActions: { flexDirection: "row", gap: 8, alignItems: "center" },
  coursesBtn: { backgroundColor: "#D8F3DC", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  coursesBtnText: { color: "#2D6A4F", fontSize: 13, fontWeight: "600" },
  supprimerArchiveBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#FED7D7", alignItems: "center", justifyContent: "center" },
  supprimerArchiveBtnText: { color: "#E53E3E", fontWeight: "700", fontSize: 14 },
  toggleBtn: { backgroundColor: "#F8FDF9", padding: 10, borderRadius: 10, alignItems: "center", borderWidth: 1, borderColor: "#D8F3DC" },
  toggleBtnText: { color: "#2D6A4F", fontSize: 13, fontWeight: "600" },
  catTitre: { fontSize: 14, fontWeight: "700", color: "#2D6A4F", marginTop: 14, marginBottom: 6 },
  recetteCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, backgroundColor: "#F8FDF9", borderRadius: 12, borderWidth: 1, borderColor: "#D8F3DC", marginBottom: 6 },
  recetteEmoji: { fontSize: 24 },
  recetteInfo: { flex: 1 },
  recetteNom: { fontSize: 14, fontWeight: "600", color: "#2D3748" },
  recetteMeta: { fontSize: 12, color: "#95A5A6", marginTop: 2 },
  loadingOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", justifyContent: "center", alignItems: "center" },
  modal: { flex: 1, backgroundColor: "#FAFAF7" },
  modalContent: { padding: 24, paddingTop: 60 },
  modalEmoji: { fontSize: 60, textAlign: "center", marginBottom: 12 },
  modalTitle: { fontSize: 26, fontWeight: "700", color: "#1B4332", textAlign: "center", marginBottom: 12 },
  modalMeta: { flexDirection: "row", justifyContent: "center", gap: 16, marginBottom: 24 },
  modalMetaText: { backgroundColor: "#D8F3DC", color: "#2D6A4F", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, fontSize: 14, fontWeight: "500" },
  modalSection: { fontSize: 18, fontWeight: "700", color: "#2D6A4F", marginTop: 20, marginBottom: 10 },
  modalItem: { fontSize: 15, color: "#2D3748", lineHeight: 22 },
  ingredientRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  saisonBadge: { backgroundColor: "#D8F3DC", color: "#2D6A4F", fontSize: 10, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
  conseilBox: { backgroundColor: "#D8F3DC", borderRadius: 12, padding: 16, marginTop: 20 },
  conseilText: { color: "#1B4332", fontSize: 14, fontStyle: "italic", lineHeight: 22 },
  closeButton: { backgroundColor: "#40916C", padding: 16, borderRadius: 16, alignItems: "center", marginTop: 20, marginBottom: 40 },
  closeButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  rayon: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 16, marginBottom: 12, elevation: 1 },
  rayonTitre: { fontSize: 16, fontWeight: "700", color: "#2D6A4F", marginBottom: 10 },
  articleRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F5F5F5" },
  articleNom: { fontSize: 14, color: "#2D3748" },
  articleQte: { fontSize: 14, color: "#95A5A6", fontWeight: "500" },
});


