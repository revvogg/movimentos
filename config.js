// =====================================================================
// MOVIMENTOS 2026 · configuração (único arquivo a editar no GitHub)
// Com FIREBASE.apiKey vazio, o app abre em MODO DEMONSTRAÇÃO
// (dados fictícios, só neste navegador).
// =====================================================================
window.MOVIMENTOS_CONFIG = {
  // 1) Firebase: Configurações do projeto → Seus apps → app da Web → "firebaseConfig"
  FIREBASE: {
    apiKey: "AIzaSyAmpoFFKlUFGYN3CrS31D-R7KjUAJqO7EA",
    authDomain: "movimentos-2026.firebaseapp.com",
    projectId: "movimentos-2026",
    appId: "1:289317729002:web:2ab70bca6e7764d3d15d93"
  },

  // 2) Endereço do Apps Script que salva as fotos na pasta do Google Drive
  //    (termina em /exec). Veja o README, passo 3.
  DRIVE_UPLOAD_URL: "https://script.google.com/macros/s/AKfycbyztg3ihJ3AKDKJ3_csPkXs8Rq3oae-PoJbkb_4IoUq112IolxFuow1S4npD3WttMYlPw/exec",

  // 3) Quem vê a "Área do RH" (e-mails completos). No Firebase, essas pessoas
  //    também precisam estar com admin = true na coleção "pessoas" (README, passo 5).
  RH_EMAILS: [
    "juliana.rezende@revvo.com.br",
    "marta.furtado@revvo.com.br"
  ],

  DOMINIO_EMAIL: "revvo.com.br",   // só entra quem tem e-mail deste domínio
  ATUALIZAR_A_CADA_SEG: 15,        // a tela se redesenha a cada X segundos (os dados chegam ao vivo)
  APP_URL: ""                      // endereço público do app (QR code do telão). Vazio = detecta sozinho.
};
