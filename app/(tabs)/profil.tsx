import { StyleSheet, View, Text, ScrollView, Switch, TouchableOpacity } from "react-native";
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function ProfilScreen() {
  const [equipements, setEquipements] = useState({
    four: true, induction: true, microOndes: false, airFryer: false, blender: false, autocuiseur: false,
  });
  const [preferences, setPreferences] = useState({
    vegetarien: false, sansGluten: false, sansProduitLaitier: false, sansPorc: false,
  });
  const [tempsCuisine, setTempsCuisine] = useState("45");
  const [sauvegarde, setSauvegarde] = useState(false);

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

  const toggle = (obj, setObj, key) => setObj({ ...obj, [key]: !obj[key] });

  const sauvegarder = async () => {
    await AsyncStorage.setItem("profil", JSON.stringify({ equipements, preferences, tempsCuisine }));
    setSauvegarde(true);
    setTimeout(() => setSauvegarde(false), 2000);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Notre profil</Text>
        <Text style={styles.subtitle}>Gautier et Anna</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Temps max en cuisine</Text>
        <View style={styles.timeButtons}>
          {(["30", "45", "60"] as const).map((t) => (
            <TouchableOpacity key={t} style={[styles.timeButton, tempsCuisine === t && styles.timeButtonActive]} onPress={() => setTempsCuisine(t)}>
              <Text style={[styles.timeButtonText, tempsCuisine === t && styles.timeButtonTextActive]}>{t} min</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nos equipements</Text>
        {[
          { key: "four", label: "Four classique" },
          { key: "induction", label: "Plaque induction/gaz" },
          { key: "microOndes", label: "Micro-ondes" },
          { key: "airFryer", label: "Air fryer" },
          { key: "blender", label: "Blender / mixeur" },
          { key: "autocuiseur", label: "Autocuiseur" },
        ].map((item) => (
          <View key={item.key} style={styles.row}>
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Switch
              value={equipements[item.key as keyof typeof equipements]}
              onValueChange={() => toggle(equipements, setEquipements, item.key)}
              trackColor={{ false: "#E0E0E0", true: "#95D5B2" }}
              thumbColor={equipements[item.key as keyof typeof equipements] ? "#2D6A4F" : "#BDBDBD"}
            />
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences alimentaires</Text>
        {[
          { key: "vegetarien", label: "Vegetarien" },
          { key: "sansGluten", label: "Sans gluten" },
          { key: "sansProduitLaitier", label: "Sans produit laitier" },
          { key: "sansPorc", label: "Sans porc" },
        ].map((item) => (
          <View key={item.key} style={styles.row}>
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Switch
              value={preferences[item.key as keyof typeof preferences]}
              onValueChange={() => toggle(preferences, setPreferences, item.key)}
              trackColor={{ false: "#E0E0E0", true: "#95D5B2" }}
              thumbColor={preferences[item.key as keyof typeof preferences] ? "#2D6A4F" : "#BDBDBD"}
            />
          </View>
        ))}
      </View>

      <TouchableOpacity style={[styles.saveButton, sauvegarde && styles.saveButtonSuccess]} onPress={sauvegarder}>
        <Text style={styles.saveButtonText}>{sauvegarde ? "Sauvegarde !" : "Sauvegarder"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAFAF7" },
  header: { padding: 28, paddingTop: 60, backgroundColor: "#2D6A4F" },
  title: { color: "#FFFFFF", fontSize: 26, fontWeight: "700" },
  subtitle: { color: "#B7E4C7", fontSize: 14, marginTop: 4 },
  section: { backgroundColor: "#FFFFFF", margin: 16, borderRadius: 16, padding: 16, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: "#1B4332", marginBottom: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  rowLabel: { fontSize: 15, color: "#2D3748" },
  timeButtons: { flexDirection: "row", gap: 10 },
  timeButton: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: "#D8F3DC", alignItems: "center" },
  timeButtonActive: { backgroundColor: "#2D6A4F", borderColor: "#2D6A4F" },
  timeButtonText: { fontSize: 15, color: "#2D6A4F", fontWeight: "500" },
  timeButtonTextActive: { color: "#FFFFFF" },
  saveButton: { backgroundColor: "#40916C", margin: 16, padding: 16, borderRadius: 16, alignItems: "center", marginBottom: 40 },
  saveButtonSuccess: { backgroundColor: "#2D6A4F" },
  saveButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
