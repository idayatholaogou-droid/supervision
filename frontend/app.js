const API = 'http://localhost:3000/api';
const RAFRAICHISSEMENT_MS = 15000;

const el = {
  instance: document.getElementById('instance'),
  maj: document.getElementById('maj'),
  erreur: document.getElementById('erreur'),
  cartes: document.getElementById('cartes'),
  metrique: document.getElementById('metrique'),
  graphique: document.getElementById('graphique'),
  statut: document.getElementById('statut'),
  alertes: document.getElementById('alertes'),
};

async function appeler(chemin) {
  const reponse = await fetch(`${API}${chemin}`);
  if (!reponse.ok) throw new Error(`Erreur ${reponse.status} sur ${chemin}`);
  return reponse.json();
}

function formater(valeur) {
  return Number(valeur).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

function formaterDate(iso) {
  return iso ? new Date(iso).toLocaleString('fr-FR') : '—';
}

function niveau(m) {
  const valeur = Number(m.valeur);
  const depasse = (seuil) =>
    seuil !== null &&
    seuil !== undefined &&
    (m.sens === 'HAUT' ? valeur >= Number(seuil) : valeur <= Number(seuil));
  if (depasse(m.seuil_critique)) return 'critique';
  if (depasse(m.seuil_avertissement)) return 'avertissement';
  return 'normal';
}

function creer(balise, classe, texte) {
  const noeud = document.createElement(balise);
  if (classe) noeud.className = classe;
  if (texte !== undefined) noeud.textContent = texte;
  return noeud;
}

async function chargerInstances() {
  const instances = await appeler('/instances');
  const choix = el.instance.value;
  el.instance.replaceChildren();
  for (const i of instances) {
    const option = creer('option', '', `${i.nom} (${i.hote}:${i.port})`);
    option.value = i.id;
    el.instance.appendChild(option);
  }
  if (choix) el.instance.value = choix;
  return instances.length > 0;
}

async function chargerMesures() {
  const mesures = await appeler(`/mesures/dernieres?instanceId=${el.instance.value}`);
  el.cartes.replaceChildren();

  if (mesures.length === 0) {
    el.cartes.appendChild(creer('p', 'vide', 'Aucune mesure pour le moment.'));
    return;
  }

  for (const m of mesures) {
    const carte = creer('div', `carte ${niveau(m)}`);
    carte.appendChild(creer('div', 'libelle', m.libelle));

    const valeur = creer('div', 'valeur', formater(m.valeur));
    if (m.unite) valeur.appendChild(creer('span', 'unite', ` ${m.unite}`));
    carte.appendChild(valeur);

    const seuils = [];
    if (m.seuil_avertissement !== null) seuils.push(`avert. ${formater(m.seuil_avertissement)}`);
    if (m.seuil_critique !== null) seuils.push(`crit. ${formater(m.seuil_critique)}`);
    if (seuils.length > 0) carte.appendChild(creer('div', 'seuils', `Seuils : ${seuils.join(' / ')}`));

    el.cartes.appendChild(carte);
  }

  remplirListeMetriques(mesures);
}

function remplirListeMetriques(mesures) {
  if (el.metrique.options.length > 0) return;
  for (const m of mesures) {
    const option = creer('option', '', m.libelle);
    option.value = m.code;
    option.dataset.unite = m.unite ?? '';
    el.metrique.appendChild(option);
  }
}

async function chargerGraphique() {
  if (!el.metrique.value) return;
  const points = await appeler(
    `/mesures/historique?instanceId=${el.instance.value}` +
      `&metrique=${encodeURIComponent(el.metrique.value)}&limite=60`,
  );
  points.reverse(); 
  dessiner(garderFenetreRecente(points));
  
}
function garderFenetreRecente(points, minutes = 30) {
  if (points.length === 0) return points;
  const fin = new Date(points[points.length - 1].releve_le).getTime();
  return points.filter(
    (p) => fin - new Date(p.releve_le).getTime() <= minutes * 60 * 1000,
  );
}

function dessiner(points) {
  if (points.length < 2) {
    el.graphique.textContent = 'Pas assez de mesures pour tracer une courbe.';
    return;
  }

  const L = 640, H = 220;
  const marge = { gauche: 55, droite: 10, haut: 10, bas: 25 };
  const valeurs = points.map((p) => Number(p.valeur));
  const temps = points.map((p) => new Date(p.releve_le).getTime());

  let min = Math.min(...valeurs);
  let max = Math.max(...valeurs);
  if (min === max) { min -= 1; max += 1; }
  const x = (t) =>
    marge.gauche + ((t - temps[0]) / (temps[temps.length - 1] - temps[0])) * (L - marge.gauche - marge.droite);
  const y = (v) =>
    marge.haut + (1 - (v - min) / (max - min)) * (H - marge.haut - marge.bas);

  const ligne = points
    .map((_, i) => `${x(temps[i]).toFixed(1)},${y(valeurs[i]).toFixed(1)}`)
    .join(' ');

  const heure = (t) => new Date(t).toLocaleTimeString('fr-FR');

  el.graphique.innerHTML = `
    <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Évolution de la métrique">
      <line class="axe" x1="${marge.gauche}" y1="${marge.haut}" x2="${marge.gauche}" y2="${H - marge.bas}" />
      <line class="axe" x1="${marge.gauche}" y1="${H - marge.bas}" x2="${L - marge.droite}" y2="${H - marge.bas}" />
      <polyline class="courbe" points="${ligne}" />
      <text x="${marge.gauche - 6}" y="${marge.haut + 10}" text-anchor="end">${formater(max)}</text>
      <text x="${marge.gauche - 6}" y="${H - marge.bas}" text-anchor="end">${formater(min)}</text>
      <text x="${marge.gauche}" y="${H - 6}" text-anchor="start">${heure(temps[0])}</text>
      <text x="${L - marge.droite}" y="${H - 6}" text-anchor="end">${heure(temps[temps.length - 1])}</text>
    </svg>`;
}

async function chargerAlertes() {
  const filtre = el.statut.value ? `statut=${el.statut.value}&` : '';
  const alertes = await appeler(`/alertes?${filtre}limite=50`);
  el.alertes.replaceChildren();

  if (alertes.length === 0) {
    const ligne = creer('tr');
    const cellule = creer('td', 'vide', 'Aucune alerte.');
    cellule.colSpan = 5;
    ligne.appendChild(cellule);
    el.alertes.appendChild(ligne);
    return;
  }

  for (const a of alertes) {
    const ligne = creer('tr');

    const celluleGravite = creer('td');
    celluleGravite.appendChild(creer('span', `badge ${a.gravite}`, a.gravite));
    ligne.appendChild(celluleGravite);

    ligne.appendChild(creer('td', '', a.message ?? ''));
    ligne.appendChild(creer('td', '', a.statut));
    ligne.appendChild(creer('td', '', formaterDate(a.declenchee_le)));
    ligne.appendChild(creer('td', '', formaterDate(a.resolue_le)));
    el.alertes.appendChild(ligne);
  }
}

async function toutActualiser() {
  try {
    el.erreur.hidden = true;
    const aDesInstances = await chargerInstances();
    if (!aDesInstances) {
      el.cartes.replaceChildren(creer('p', 'vide', 'Aucune instance enregistrée.'));
      return;
    }
    await Promise.all([chargerMesures(), chargerAlertes()]);
    await chargerGraphique();
    el.maj.textContent = `Mis à jour à ${new Date().toLocaleTimeString('fr-FR')}`;
  } catch (erreur) {
    el.erreur.textContent =
      `Impossible de joindre le serveur (${erreur.message}). Vérifiez que le backend tourne sur ${API}.`;
    el.erreur.hidden = false;
  }
}

el.instance.addEventListener('change', toutActualiser);
el.metrique.addEventListener('change', () => chargerGraphique().catch(console.error));
el.statut.addEventListener('change', () => chargerAlertes().catch(console.error));

toutActualiser();
setInterval(toutActualiser, RAFRAICHISSEMENT_MS);

const formInstance = document.getElementById('form-instance');
const champJeton = document.getElementById('jeton');
const boutonSupprimer = document.getElementById('supprimer');
const message = document.getElementById('message-instance');

function afficherMessage(texte, estErreur) {
  message.textContent = texte;
  message.className = estErreur ? 'message erreur-message' : 'message succes';
  message.hidden = false;
}

async function envoyerAdmin(methode, chemin, corps) {
  const entetes = { 'x-admin-token': champJeton.value.trim() };
  if (corps) entetes['Content-Type'] = 'application/json';

  const reponse = await fetch(`${API}${chemin}`, {
    method: methode,
    headers: entetes,
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const detail = Array.isArray(donnees.message)
      ? donnees.message.join(', ')
      : donnees.message;
    throw new Error(detail || `Erreur ${reponse.status}`);
  }
  return donnees;
}

formInstance.addEventListener('submit', async (evenement) => {
  evenement.preventDefault();
  if (!champJeton.value.trim()) {
    afficherMessage('Saisissez d\u2019abord le jeton administrateur.', true);
    return;
  }

  const bouton = formInstance.querySelector('button[type="submit"]');
  bouton.disabled = true;
  afficherMessage('Test de connexion en cours…', false);

  try {
    const corps = Object.fromEntries(new FormData(formInstance));
    const instance = await envoyerAdmin('POST', '/instances', corps);
    afficherMessage(
      `Projet « ${instance.nom} » enregistré. Les premières mesures arrivent dans moins de 30 secondes.`,
      false,
    );
    formInstance.reset();
    await chargerInstances();
    el.instance.value = instance.id; 
    await toutActualiser();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    bouton.disabled = false;
  }
});

boutonSupprimer.addEventListener('click', async () => {
  const id = el.instance.value;
  if (!id) return;
  const nom = el.instance.selectedOptions[0].textContent;
  if (!window.confirm(`Supprimer « ${nom} » avec tout son historique (mesures et alertes) ?`)) return;
  if (!champJeton.value.trim()) {
    afficherMessage('Saisissez d\u2019abord le jeton administrateur.', true);
    return;
  }

  try {
    await envoyerAdmin('DELETE', `/instances/${encodeURIComponent(id)}`);
    afficherMessage('Instance supprimée.', false);
    el.instance.value = ''; 
    await toutActualiser();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
});