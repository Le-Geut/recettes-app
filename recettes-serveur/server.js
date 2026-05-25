require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();
app.use(cors());
app.use(express.json());

const anthropic = new Anthropic.default({ apiKey: process.env.ANTHROPIC_API_KEY });

app.post('/recette', async (req, res) => {
  const { filtre, equipements, preferences, tempsCuisine } = req.body;

  const moisActuel = new Date().toLocaleString('fr-FR', { month: 'long' });

  const legumesParMois = {
    janvier: 'poireau, endive, chou, panais, céleri',
    février: 'poireau, endive, chou, mâche, topinambour',
    mars: 'poireau, épinard, radis, asperge',
    avril: 'asperge, épinard, petits pois, radis',
    mai: 'asperge, petits pois, fève, fraise',
    juin: 'courgette, tomate, haricot vert, fraise',
    juillet: 'tomate, courgette, aubergine, poivron, melon',
    août: 'tomate, poivron, aubergine, maïs, pêche',
    septembre: 'potiron, champignon, raisin, pomme',
    octobre: 'potiron, champignon, betterave, pomme',
    novembre: 'poireau, chou, panais, pomme de terre',
    décembre: 'poireau, endive, chou, céleri, clémentine',
  };

  const leguresDeSaison = legumesParMois[moisActuel] || 'légumes de saison';

  const equipementsDispos = Object.entries(equipements)
    .filter(([_, v]) => v)
    .map(([k]) => k)
    .join(', ');

  const restrictionsAlim = Object.entries(preferences)
    .filter(([_, v]) => v)
    .map(([k]) => k)
    .join(', ') || 'aucune';

  const prompt = `Tu es un chef cuisinier français qui crée des recettes simples, équilibrées et savoureuses.

Génère UNE recette ${filtre === 'Petit-déj' ? 'de petit-déjeuner' : filtre === 'Léger' ? 'légère' : filtre === 'Consistant' ? 'consistante' : filtre === 'Rapide' ? 'rapide' : ''} pour 2 personnes avec ces contraintes :

- Légumes/fruits de saison disponibles ce mois-ci (${moisActuel}) : ${leguresDeSaison}
- Équipements disponibles : ${equipementsDispos}
- Restrictions alimentaires : ${restrictionsAlim}
- Temps de cuisine maximum : ${tempsCuisine} minutes

Réponds UNIQUEMENT en JSON avec ce format exact :
{
  "nom": "Nom de la recette",
  "emoji": "un emoji qui représente le plat",
  "temps": "X min",
  "difficulte": "Facile / Moyen",
  "ingredients": ["ingrédient 1", "ingrédient 2"],
  "etapes": ["étape 1", "étape 2"],
  "conseil": "un conseil du chef en une phrase"
}`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;
    const json = JSON.parse(text.replace(/```json|```/g, '').trim());
    res.json(json);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la génération de la recette' });
  }
});

app.listen(process.env.PORT, () => {
  console.log(`Serveur lancé sur le port ${process.env.PORT}`);
});