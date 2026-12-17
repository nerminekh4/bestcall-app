// ==========================================================
// CONFIGURATION — BestCall Gestion interne
// ==========================================================

// Config Firebase (récupérée dans Paramètres du projet > Vos applications)
const firebaseConfig = {
  apiKey: "AIzaSyATNoOTMshQOocGFl1KKQCVDBcjU-4oFBk",
  authDomain: "nomme-le-gestion-bestcall-v3.firebaseapp.com",
  projectId: "nomme-le-gestion-bestcall-v3",
  storageBucket: "nomme-le-gestion-bestcall-v3.firebasestorage.app",
  messagingSenderId: "152288691223",
  appId: "1:152288691223:web:bc906751600b194fa1c852"
};

// Config EmailJS
const emailjsConfig = {
  publicKey: "b_dDHF4g3EqvHUNLz",
  serviceId: "service_alf664i",
templateId: "template_cv8ybth"
};

// Page Candidatures (admin / direction) : adresse de l'Application Web du script Apps Script
// du Google Sheet des candidatures (Déployer → Gérer les déploiements → URL de l'application Web).
// Le script vérifie lui-même que la personne connectée est admin ou direction.
const candidaturesConfig = {
  webAppUrl: "https://script.google.com/macros/s/AKfycbxJ1HOeO08c2lLE7T_tex8eqaaumLeYznUMr-AIyv9m19VEu17dCKjLrCHLiBr4Q2g/exec"
};
