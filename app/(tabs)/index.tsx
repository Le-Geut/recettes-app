import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

const SERVEUR = "https://recettes-serveur-production.up.railway.app";

const FILTRES = [
  { key: "Tous", label: "Tous" },
  { key: "Leger", label: "Leger" },
  { key: "Consistant", label: "Consistant" },
  { key: "Rapide", label: "Rapide" },
  { key: "Petit-dej", label: "Petit-dej" },
  { key: "Etudiant", label: "Etudiant" },
];

const LEGUMES_SAISON = ["Asperges", "Petits pois", "Fraises", "Epinards", "Radis", "Brocoli"];

function afficherIng(ing) {
  if (typeof ing === "object" && ing !== null) return (ing.nom || "") + (ing.quantite ? " - " + ing.quantite : "");
  return String(ing);
}
function estSaison(ing) { return typeof ing === "object" && ing !== null && ing.saison === true; }

export default function HomeScreen() {
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const [filtre, setFiltre] = useState("Tous");
  const [loading, setLoading] = useState(false);
  const [recette, setRecette] = useState(null);
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Bonjour ! Dis-moi ce dont tu as envie et je te propose une recette sur mesure !" }
  ]);
  const [inputText, setInputText] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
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
  }, []);

  const sauvegarderRecette = async (r) => {
    const archivesRaw = await AsyncStorage.getItem("archives");
    const archives = archivesRaw ? JSON.parse(archivesRaw) : [];
    const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    archives.unshift({ date, planning: { dejeuners: [r], diners: [], petitsDejeuners: [], desserts: [] }, courses: null });
    await AsyncStorage.setItem("archives", JSON.stringify(archives));
  };

  const genererRecette = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${SERVEUR}/recette`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filtre, equipements, preferences, tempsCuisine }),
      });
      const data = await res.json();
      setRecette(data);
    } catch (e) { alert("Erreur de connexion au serveur"); }
    setLoading(false);
  };

  const validerRecette = async (r) => {
    await sauvegarderRecette(r);
    setRecette(null);
    router.push("/(tabs)/historique");
  };

  const envoyerMessage = async () => {
    if (!inputText.trim()) return;
    const newMessages = [...messages, { role: "user", text: inputText }];
    setMessages(newMessages);
    setInputText("");
    setLoadingChat(true);
    try {
      const res = await fetch(`${SERVEUR}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: inputText, historique: messages.map(m => ({ role: m.role, text: typeof m.text === "string" ? m.text.substring(0, 200) : "" })), equipements, preferences }),
      });
      const data = await res.json();
      setMessages([...newMessages, { role: "assistant", text: data.reponse, recette: data.recette }]);
    } catch (e) {
      setMessages([...newMessages, { role: "assistant", text: "Erreur de connexion, reessaie !" }]);
    }
    setLoadingChat(false);
  };

  const validerRecetteChat = async (r) => {
    await sauvegarderRecette(r);
    setShowChat(false);
    router.push("/(tabs)/historique");
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.date}>{today}</Text>
        <Text style={styles.title}>Qu est-ce qu on mange ?</Text>
        <Text style={styles.subtitle}>Suggestions pour Gautier et Anna</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.chatButton} onPress={() => setShowChat(true)}>
          <Text style={styles.actionIcon}></Text>
          <Text style={styles.chatButtonText}>💬 Discuter avec le chef IA</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.mainButton} onPress={genererRecette} disabled={loading}>
          <Text style={styles.actionIcon}></Text>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.mainButtonText}>✨ Suggère une recette</Text>}
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Je veux...</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtresScroll}>
        {FILTRES.map((f) => (
          <TouchableOpacity key={f.key} style={[styles.filter, filtre === f.key && styles.filterActive]} onPress={() => setFiltre(f.key)}>
            <Text style={[styles.filterText, filtre === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>De saison en ce moment</Text>
      <View style={styles.seasonBox}>
        {LEGUMES_SAISON.map((l) => (
          <Text key={l} style={styles.seasonItem}>{l}</Text>
        ))}
      </View>

      <Modal visible={!!recette} animationType="slide" onRequestClose={() => setRecette(null)}>
        <ScrollView style={styles.modal}>
          {recette && (
            <View style={styles.modalContent}>
              <Text style={styles.modalEmoji}>{recette.emoji}</Text>
              <Text style={styles.modalTitle}>{recette.nom}</Text>
              <View style={styles.modalMeta}>
                <Text style={styles.modalMetaText}>{recette.temps}</Text>
                <Text style={styles.modalMetaText}>{recette.difficulte}</Text>
              </View>
              {recette.ingredients && (<>
                <Text style={styles.modalSection}>Ingredients</Text>
                {recette.ingredients.map((ing, idx) => (
                  <View key={idx} style={styles.ingredientRow}>
                    <Text style={styles.modalItem}>- {afficherIng(ing)}</Text>
                    {estSaison(ing) && <Text style={styles.saisonBadge}>saison</Text>}
                  </View>
                ))}
              </>)}
              {recette.etapes && (<>
                <Text style={styles.modalSection}>Etapes</Text>
                {recette.etapes.map((e, idx) => <Text key={idx} style={styles.modalItem}>{idx+1}. {e}</Text>)}
              </>)}
              {recette.conseil && <View style={styles.conseilBox}><Text style={styles.conseilText}>Conseil : {recette.conseil}</Text></View>}
              <TouchableOpacity style={styles.validerButton} onPress={() => validerRecette(recette)}>
                <Text style={styles.validerButtonText}>Valider cette recette</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.closeButton} onPress={() => setRecette(null)}>
                <Text style={styles.closeButtonText}>Fermer</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </Modal>

      <Modal visible={showChat} animationType="slide" onRequestClose={() => setShowChat(false)}>
        <KeyboardAvoidingView style={styles.chatModal} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={styles.chatHeader}>
            <Text style={styles.chatHeaderTitle}>Chef IA</Text>
            <TouchableOpacity onPress={() => setShowChat(false)}>
              <Text style={styles.chatClose}>Fermer</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.chatMessages}>
            {messages.map((msg, idx) => (
              <View key={idx} style={[styles.bubbleWrapper, msg.role === "user" ? styles.bubbleWrapperUser : styles.bubbleWrapperAssistant]}>
                <View style={[styles.bubble, msg.role === "user" ? styles.bubbleUser : styles.bubbleAssistant]}>
                  <Text style={[styles.bubbleText, msg.role === "user" ? styles.bubbleTextUser : styles.bubbleTextAssistant]}>{msg.text}</Text>
                </View>
                {msg.recette && (
                  <TouchableOpacity style={styles.recetteInChat} onPress={() => { setShowChat(false); setRecette(msg.recette); }}>
                    <Text style={styles.recetteInChatEmoji}>{msg.recette.emoji}</Text>
                    <View style={styles.recetteInChatInfo}>
                      <Text style={styles.recetteInChatNom}>{msg.recette.nom}</Text>
                      <Text style={styles.recetteInChatMeta}>{msg.recette.temps} - {msg.recette.difficulte}</Text>
                      <Text style={styles.recetteInChatVoir}>Voir la recette complète</Text>
                    </View>
                    <TouchableOpacity style={styles.validerChatBtn} onPress={() => validerRecetteChat(msg.recette)}>
                      <Text style={styles.validerChatBtnText}>Valider</Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            {loadingChat && (
              <View style={styles.bubbleAssistant}>
                <ActivityIndicator color="#2D6A4F" />
              </View>
            )}
          </ScrollView>
          <View style={styles.chatInput}>
            <TextInput
              style={styles.input}
              value={inputText}
              onChangeText={setInputText}
              placeholder="Ex: j ai du poulet et des courgettes..."
              placeholderTextColor="#95A5A6"
              multiline
            />
            <TouchableOpacity style={styles.sendButton} onPress={envoyerMessage}>
              <Text style={styles.sendButtonText}>Envoyer</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAFAF7" },
  header: { padding: 28, paddingTop: 60, backgroundColor: "#2D6A4F" },
  date: { color: "#95D5B2", fontSize: 13, marginBottom: 6, textTransform: "capitalize" },
  title: { color: "#FFFFFF", fontSize: 28, fontWeight: "700", marginBottom: 6 },
  subtitle: { color: "#B7E4C7", fontSize: 14 },
  actions: { padding: 16, gap: 10 },
  chatButton: { backgroundColor: "#1B4332", padding: 16, borderRadius: 16, flexDirection: "row", alignItems: "center", gap: 10 },
  chatButtonText: { color: "#95D5B2", fontSize: 15, fontWeight: "600" },
  mainButton: { backgroundColor: "#40916C", padding: 18, borderRadius: 16, flexDirection: "row", alignItems: "center", gap: 10 },
  mainButtonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
  
  sectionTitle: { fontSize: 16, fontWeight: "600", color: "#1B4332", marginLeft: 20, marginBottom: 12 },
  filtresScroll: { paddingLeft: 16, marginBottom: 24 },
  filter: { backgroundColor: "#D8F3DC", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, marginRight: 8 },
  filterActive: { backgroundColor: "#2D6A4F" },
  filterText: { color: "#1B4332", fontSize: 14, fontWeight: "500" },
  filterTextActive: { color: "#FFFFFF" },
  seasonBox: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 20, gap: 10, marginBottom: 30 },
  seasonItem: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#D8F3DC", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, fontSize: 14, color: "#2D6A4F", overflow: "hidden" },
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
  validerButton: { backgroundColor: "#2D6A4F", margin: 16, padding: 16, borderRadius: 16, alignItems: "center", marginTop: 24 },
  validerButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  closeButton: { backgroundColor: "#95A5A6", marginHorizontal: 16, padding: 14, borderRadius: 16, alignItems: "center", marginBottom: 40 },
  closeButtonText: { color: "#FFFFFF", fontSize: 15 },
  chatModal: { flex: 1, backgroundColor: "#FAFAF7" },
  chatHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 20, paddingTop: 60, backgroundColor: "#2D6A4F" },
  chatHeaderTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
  chatClose: { color: "#95D5B2", fontSize: 16 },
  chatMessages: { flex: 1, padding: 16 },
  bubbleWrapper: { marginBottom: 12 },
  bubbleWrapperUser: { alignItems: "flex-end" },
  bubbleWrapperAssistant: { alignItems: "flex-start" },
  bubble: { maxWidth: "80%", padding: 12, borderRadius: 16 },
  bubbleUser: { backgroundColor: "#2D6A4F", borderBottomRightRadius: 4 },
  bubbleAssistant: { backgroundColor: "#FFFFFF", borderBottomLeftRadius: 4, elevation: 1 },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { color: "#FFFFFF" },
  bubbleTextAssistant: { color: "#2D3748" },
  recetteInChat: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, backgroundColor: "#F8FDF9", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#D8F3DC" },
  recetteInChatEmoji: { fontSize: 28 },
  recetteInChatInfo: { flex: 1 },
  recetteInChatNom: { fontSize: 14, fontWeight: "700", color: "#1B4332" },
  recetteInChatMeta: { fontSize: 12, color: "#95A5A6", marginTop: 2 },
  recetteInChatVoir: { fontSize: 12, color: "#40916C", fontWeight: "600", marginTop: 4 },
  validerChatBtn: { backgroundColor: "#2D6A4F", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  validerChatBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  chatInput: { flexDirection: "row", padding: 12, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#D8F3DC", gap: 10 },
  input: { flex: 1, backgroundColor: "#F8FDF9", borderRadius: 12, padding: 12, fontSize: 15, color: "#2D3748", maxHeight: 100 },
  sendButton: { backgroundColor: "#40916C", paddingHorizontal: 16, borderRadius: 12, justifyContent: "center" },
  sendButtonText: { color: "#FFFFFF", fontWeight: "600" },
});





