import { StyleSheet, View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Modal } from "react-native";
import { useState, useEffect } from "react";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SERVEUR = "https://recettes-serveur-production.up.railway.app";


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

function RecetteCard({ recette, onSupprimer, onChoisirAlternative, onVoir, loading, dejaFait }) {
  if (loading) return (
    <View style={[styles.recetteCard, { justifyContent: "center", minHeight: 60 }]}>
      <ActivityIndicator color="#2D6A4F" />
      <Text style={{ color: "#95A5A6", fontSize: 12, textAlign: "center", marginTop: 6 }}>Chargement...</Text>
    </View>
  );
  return (
    <TouchableOpacity style={styles.recetteCard} onPress={onVoir} onLongPress={onChoisirAlternative} delayLongPress={500}>
      <Text style={styles.recetteEmoji}>{recette.emoji}</Text>
      <View style={styles.recetteInfo}>
        <Text style={styles.recetteNom}>{recette.nom}</Text>
        <Text style={styles.recetteMeta}>{recette.temps} - {recette.difficulte}</Text>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 3 }}>
          <Text style={styles.recetteHint}>Appui long pour changer</Text>
          {dejaFait && <Text style={styles.dejaFaitBadge}>Deja fait</Text>}
        </View>
      </View>
      <TouchableOpacity style={styles.supprimerBtn} onPress={onSupprimer}>
        <Text style={styles.supprimerBtnText}>x</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

export default function PlanningScreen() {
  const [quantites, setQuantites] = useState({ dejeuners: 0, diners: 0, petitsDejeuners: 0, desserts: 0 });
  const [recettes, setRecettes] = useState(null);
  const [courses, setCourses] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingAlt, setLoadingAlt] = useState(null);
  const [showCourses, setShowCourses] = useState(false);
  const [recetteDetail, setRecetteDetail] = useState(null);
  const [modalAlternatives, setModalAlternatives] = useState(null);
  const [valide, setValide] = useState(false);
  const [dejaMange, setDejaMange] = useState([]);
  const [equipements, setEquipements] = useState({ four: true, induction: true, microOndes: false, airFryer: false, blender: false, autocuiseur: false });
  const [preferences, setPreferences] = useState({ vegetarien: false, sansGluten: false, sansProduitLaitier: false, sansPorc: false });
  const [tempsCuisine, setTempsCuisine] = useState("45");

  useEffect(() => {
    AsyncStorage.getItem("profil").then(p => {
      if (p) {
        const data = JSON.parse(p);
        if (data.equipements) setEquipements(data.equipements);
        if (data.preferences) setPreferences(data.preferences);
        if (data.tempsCuisine) setTempsCuisine(data.tempsCuisine);
      }
    });
    AsyncStorage.getItem("archives").then(a => {
      if (a) {
        const archives = JSON.parse(a);
        const tousLesPlats = archives.flatMap(ar => Object.values(ar.planning).flat().map(r => r.nom.toLowerCase()));
        setDejaMange(tousLesPlats);
      }
    });
  }, []);

  const modifier = (key, delta) => setQuantites(q => ({ ...q, [key]: Math.max(0, q[key] + delta) }));
  const total = Object.values(quantites).reduce((a, b) => a + b, 0);

  const generer = async () => {
    if (total === 0) { alert("Choisis au moins un repas !"); return; }
    setLoading(true);
    setValide(false);
    try {
      const res = await fetch(`${SERVEUR}/planning-libre`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantites, equipements, preferences }),
      });
      setRecettes(await res.json());
    } catch (e) { alert("Erreur de connexion"); }
    setLoading(false);
  };

  const supprimer = (categorie, index) => {
    setRecettes(r => ({ ...r, [categorie]: r[categorie].filter((_, i) => i !== index) }));
  };

  const choisirAlternative = async (categorie, index) => {
    const nomActuel = recettes[categorie][index].nom;
    setLoadingAlt(`${categorie}-${index}`);
    try {
      const res = await fetch(`${SERVEUR}/alternatives`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categorie, nomActuel, equipements, preferences }),
      });
      const data = await res.json();
      setModalAlternatives({ alternatives: data.alternatives, categorie, index });
    } catch (e) { alert("Erreur"); }
    setLoadingAlt(null);
  };

  const choisir = (alternative) => {
    const { categorie, index } = modalAlternatives;
    setRecettes(r => {
      const newCat = [...r[categorie]];
      newCat[index] = alternative;
      return { ...r, [categorie]: newCat };
    });
    setModalAlternatives(null);
  };

  const voirDetail = async (recette, categorie, index) => {
    if (recette.etapes && recette.etapes.length > 0) { setRecetteDetail(recette); return; }
    setLoadingAlt(`detail-${categorie}-${index}`);
    try {
      const res = await fetch(`${SERVEUR}/recette-detail`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom: recette.nom, equipements, preferences }),
      });
      const data = await res.json();
      const recetteComplete = { ...recette, ...data };
      setRecettes(r => {
        const newCat = [...r[categorie]];
        newCat[index] = recetteComplete;
        return { ...r, [categorie]: newCat };
      });
      setRecetteDetail(recetteComplete);
    } catch (e) { alert("Erreur chargement recette"); }
    setLoadingAlt(null);
  };

  const valider = async () => {
    setLoadingCourses(true);
    try {
      const tousLesRepas = Object.values(recettes).flat().map(r => r.nom).join(", ");
      const res = await fetch(`${SERVEUR}/courses-libre`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repas: tousLesRepas }),
      });
      const coursesData = await res.json();
      setCourses(coursesData);
      const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      const archivesRaw = await AsyncStorage.getItem("archives");
      const archives = archivesRaw ? JSON.parse(archivesRaw) : [];
      archives.unshift({ date, planning: recettes, courses: coursesData });
      await AsyncStorage.setItem("archives", JSON.stringify(archives));
      await AsyncStorage.setItem("courses_sauvegardees", JSON.stringify(coursesData));
      const tousLesPlats = archives.flatMap(ar => Object.values(ar.planning).flat().map(r => r.nom.toLowerCase()));
      setDejaMange(tousLesPlats);
      setRecettes(null);
      setQuantites({ dejeuners: 0, diners: 0, petitsDejeuners: 0, desserts: 0 });
      setValide(false);
      router.push("/(tabs)/historique");
    } catch (e) { alert("Erreur"); }
    setLoadingCourses(false);
  };

  const totalRecettes = recettes ? Object.values(recettes).flat().length : 0;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mon planning</Text>
        <Text style={styles.subtitle}>Combien de repas veux-tu preparer ?</Text>
      </View>

      <View style={styles.section}>
        {CATEGORIES.map(cat => (
          <View key={cat.key} style={styles.categoryRow}>
            <Text style={styles.categoryLabel}>{cat.label}</Text>
            <View style={styles.counter}>
              <TouchableOpacity style={styles.counterBtn} onPress={() => modifier(cat.key, -1)}>
                <Text style={styles.counterBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.counterValue}>{quantites[cat.key]}</Text>
              <TouchableOpacity style={styles.counterBtn} onPress={() => modifier(cat.key, 1)}>
                <Text style={styles.counterBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
        <TouchableOpacity style={styles.mainButton} onPress={generer} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.mainButtonText}>Generer {total} recette{total > 1 ? "s" : ""}</Text>}
        </TouchableOpacity>
      </View>

      {recettes && (
        <View style={styles.section}>
          {valide && <View style={styles.valideBadge}><Text style={styles.valideText}>Planning valide et sauvegarde !</Text></View>}
          {CATEGORIES.filter(cat => recettes[cat.key]?.length > 0).map(cat => (
            <View key={cat.key}>
              <Text style={styles.catTitre}>{cat.label}</Text>
              {recettes[cat.key].map((r, i) => (
                <RecetteCard
                  key={i}
                  recette={r}
                  loading={loadingAlt === `${cat.key}-${i}` || loadingAlt === `detail-${cat.key}-${i}`}
                  onSupprimer={() => supprimer(cat.key, i)}
                  onChoisirAlternative={() => choisirAlternative(cat.key, i)}
                  onVoir={() => voirDetail(r, cat.key, i)}
                  dejaFait={dejaMange.includes(r.nom.toLowerCase())}
                />
              ))}
            </View>
          ))}
          <TouchableOpacity style={styles.validerButton} onPress={valider} disabled={loadingCourses}>
            {loadingCourses ? <ActivityIndicator color="#fff" /> : <Text style={styles.mainButtonText}>Valider et generer les courses ({totalRecettes} plats)</Text>}
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={!!modalAlternatives} animationType="slide" transparent onRequestClose={() => setModalAlternatives(null)}>
        <View style={styles.altOverlay}>
          <View style={styles.altModal}>
            <Text style={styles.altTitre}>Choisir une alternative</Text>
            <Text style={styles.altSousTitre}>Appuie sur celle que tu veux</Text>
            {modalAlternatives?.alternatives?.map((alt, i) => (
              <TouchableOpacity key={i} style={styles.altCard} onPress={() => choisir(alt)}>
                <Text style={styles.altEmoji}>{alt.emoji}</Text>
                <View style={styles.altInfo}>
                  <Text style={styles.altNom}>{alt.nom}</Text>
                  <Text style={styles.altMeta}>{alt.temps} • {alt.difficulte}</Text>
                </View>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.altAnnuler} onPress={() => setModalAlternatives(null)}>
              <Text style={styles.altAnnulerText}>Annuler</Text>
            </TouchableOpacity>
          </View>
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
  header: { padding: 28, paddingTop: 60, backgroundColor: "#2D6A4F" },
  title: { color: "#FFFFFF", fontSize: 26, fontWeight: "700" },
  subtitle: { color: "#B7E4C7", fontSize: 14, marginTop: 4 },
  section: { backgroundColor: "#FFFFFF", margin: 16, borderRadius: 16, padding: 16, elevation: 2 },
  categoryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  categoryLabel: { fontSize: 16, color: "#2D3748", fontWeight: "500" },
  counter: { flexDirection: "row", alignItems: "center", gap: 16 },
  counterBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#D8F3DC", alignItems: "center", justifyContent: "center" },
  counterBtnText: { fontSize: 20, color: "#2D6A4F", fontWeight: "700" },
  counterValue: { fontSize: 18, fontWeight: "700", color: "#1B4332", minWidth: 24, textAlign: "center" },
  mainButton: { backgroundColor: "#40916C", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 16 },
  validerButton: { backgroundColor: "#1B4332", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 12 },
  mainButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  valideBadge: { backgroundColor: "#D8F3DC", borderRadius: 10, padding: 10, marginBottom: 12, alignItems: "center" },
  valideText: { color: "#2D6A4F", fontWeight: "600", fontSize: 14 },
  catTitre: { fontSize: 16, fontWeight: "700", color: "#2D6A4F", marginTop: 16, marginBottom: 8 },
  recetteCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: "#F8FDF9", borderRadius: 12, borderWidth: 1, borderColor: "#D8F3DC", marginBottom: 8 },
  recetteEmoji: { fontSize: 28 },
  recetteInfo: { flex: 1 },
  recetteNom: { fontSize: 14, fontWeight: "600", color: "#2D3748" },
  recetteMeta: { fontSize: 12, color: "#95A5A6", marginTop: 2 },
  recetteHint: { fontSize: 11, color: "#B7E4C7" },
  dejaFaitBadge: { backgroundColor: "#FEF3C7", color: "#D97706", fontSize: 10, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: "hidden" },
  supprimerBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#FED7D7", alignItems: "center", justifyContent: "center" },
  supprimerBtnText: { color: "#E53E3E", fontWeight: "700", fontSize: 16 },
  altOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  altModal: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  altTitre: { fontSize: 20, fontWeight: "700", color: "#1B4332", marginBottom: 4 },
  altSousTitre: { fontSize: 13, color: "#95A5A6", marginBottom: 20 },
  altCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, backgroundColor: "#F8FDF9", borderRadius: 12, borderWidth: 1, borderColor: "#D8F3DC", marginBottom: 10 },
  altEmoji: { fontSize: 32 },
  altInfo: { flex: 1 },
  altNom: { fontSize: 15, fontWeight: "600", color: "#2D3748" },
  altMeta: { fontSize: 12, color: "#95A5A6", marginTop: 2 },
  altAnnuler: { marginTop: 8, padding: 14, alignItems: "center" },
  altAnnulerText: { color: "#95A5A6", fontSize: 15 },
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




