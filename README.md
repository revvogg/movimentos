# MOVIMENTOS 2026 · Revvo — app da dinâmica de desafios (Firebase + Google Drive)

App web (celular e computador) da festa de final de ano: a pessoa desliza os cards de dinâmicas, tira a foto, **marca quem aparece nela** e todos pontuam. Ranking geral ao vivo (com RJ e SP), mural de fotos no app e no HUB, dinâmicas de home office, telão e Área do RH.

- **Firebase (plano gratuito)**: login, cadastro das pessoas, envios e ranking.
- **Google Drive**: as fotos ficam na pasta do G&G, separadas em subpastas (Home office, Rio de Janeiro 08-12, Sao Paulo 10-12, Teste).
- **GitHub Pages**: hospeda o app em https://revvogg.github.io/movimentos/

| Arquivo | Para que serve |
|---|---|
| `index.html` + `app.js` + `styles.css` | App do participante e Área do RH |
| `telao.html` | Telão: fotos, ranking top 10, Desafio Relâmpago e QR code |
| `mural.html` | Mural público de fotos para colocar no HUB (iframe) |
| `api.js` | Conexão com o Firebase e com o Drive (ou modo demonstração) |
| `config.js` | **Único arquivo a editar**: dados do Firebase e endereço do envio de fotos |
| `firebase/firestore.rules` | Regras de segurança: cole no Firebase |
| `apps-script/Codigo.gs` | Script que salva as fotos na pasta do Drive |
| `colaboradores_template.csv` | Modelo da lista de colaboradores (opcional) |
| `vendor/` | Bibliotecas do Firebase e do QR code (sem depender de CDN) |
| `assets/` | Logos originais e arte do banner |

Com o `config.js` vazio, o app abre em **modo demonstração** (dados fictícios só no navegador).

## Como funciona (versão 3)
- **Primeira tela**: manifesto MOVIMENTOS + como funciona + e-mail @revvo.com.br + "estou de acordo com as fotos" → **Entrar**. Sem senha e sem código.
- **Dinâmicas em cards que passam com o dedo** (deslizar para o lado), separadas em **Home office** e **Na festa**. Cada card tem **Tirar foto** e **Galeria**.
- **Pontos (não aparecem nos cards)**: home office **0,5** · festa **1,0** (01–05, 07, 08, 09, 12) ou **1,5** (06, 10, 11, 13, 14, 15) · Relâmpago **1,5**. Para mudar, edite `FESTA`/`HOME`/`REL_PTS` no início do `api.js`.
- **Coletivo**: quem envia marca os colegas da foto (máx. 15). Cada pessoa pontua 1 vez por dinâmica.
- **Ranking geral único** (home office + festa RJ + festa SP), com a marcação **RJ** ou **SP** pela festa em que a pessoa pontuou e filtro Geral/RJ/SP. Top 10 em destaque. Desempate: quem chegou primeiro à pontuação.
- **Festa**: as dinâmicas da festa só valem no horário de cada cidade (Rio 08/12 18h30–22h30 · SP 10/12 18h30–22h30, abrem 30 min antes e fecham 15 min depois), conferido pelo servidor.
- **Mural**: no app (aba Mural, com filtros e foto em tela cheia) e **mural público para o HUB** (`mural.html`).

## Mural no HUB (iframe)
Cole no HUB, no bloco de incorporar/iframe (o código pronto também aparece na Área do RH):
```html
<iframe src="https://revvogg.github.io/movimentos/mural.html" style="width:100%;height:720px;border:0;border-radius:16px" loading="lazy" title="Mural MOVIMENTOS 2026"></iframe>
```
- Atualiza sozinho, ao vivo. Não pede e-mail. Mostra só fotos válidas (o que o G&G retirar sai do mural).
- Opções no endereço: `mural.html?topo=0` (sem o cabeçalho com logos) · `mural.html?filtro=home` / `rj` / `sp` (abre já filtrado).
- Se o HUB for SharePoint e bloquear o iframe, um administrador libera o domínio `revvogg.github.io` em **Configurações do site → Segurança do campo HTML**.
- As fotos ficam visíveis para quem acessa o mural. Por isso o aceite da primeira tela cita o mural do HUB.

---

## Passo a passo (uma vez só, ~20 minutos)

Use a mesma conta Google que tem acesso de edição à pasta do Drive das fotos.

### 1. Criar o projeto no Firebase
1. Acesse **console.firebase.google.com** → **Criar um projeto** → nome `movimentos-2026` → pode desativar o Google Analytics → **Criar projeto**.
2. Menu **Criação → Authentication → Vamos começar** → aba **Método de login** → **Anônimo** → **Ativar** → **Salvar**.
3. Menu **Criação → Firestore Database → Criar banco de dados** → local **southamerica-east1 (São Paulo)** → **Iniciar no modo de produção** → **Criar**.
4. No Firestore, aba **Regras**: apague tudo, cole o conteúdo de `firebase/firestore.rules` e clique em **Publicar**.
5. Engrenagem ⚙️ → **Configurações do projeto** → em "Seus apps" clique no ícone **</>** (Web) → apelido `movimentos` → **Registrar app**. Aparece um bloco `firebaseConfig`. Copie `apiKey`, `authDomain`, `projectId` e `appId` para o `config.js`.

### 2. Preencher o `config.js`
```js
FIREBASE: {
  apiKey: "AIza...",
  authDomain: "movimentos-2026.firebaseapp.com",
  projectId: "movimentos-2026",
  appId: "1:123...:web:abc..."
},
DRIVE_UPLOAD_URL: "",   // preenche no passo 3
```
Essas chaves do Firebase são públicas por natureza (vão no navegador); quem protege os dados são as regras do passo 1.4.

### 3. Ligar o envio de fotos para o Drive
1. Acesse **script.google.com** → **Novo projeto**. Dê o nome `MOVIMENTOS fotos`.
2. Apague o conteúdo e cole o arquivo `apps-script/Codigo.gs`.
3. No topo do script, preencha `FIREBASE_API_KEY` e `FIREBASE_PROJECT_ID` (os mesmos do `config.js`). O `PASTA_ID` já está com a pasta do Drive informada.
4. Selecione a função **testarPasta** e clique em **Executar**. Autorize o acesso (Drive e serviços externos). O registro deve mostrar "Pasta encontrada".
5. **Implantar → Nova implantação** → engrenagem → **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
   → **Implantar** → copie a **URL do app da Web** (termina em `/exec`) para `DRIVE_UPLOAD_URL` no `config.js`.

Se mudar o script depois: **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão**. A URL continua a mesma.

**Sobre as fotos:** cada foto é salva com o compartilhamento "qualquer pessoa com o link pode ver", para aparecer no app e no telão. O link é um código longo que só o app conhece. Se a conta Google for corporativa e bloquear esse compartilhamento, as fotos ficam salvas no Drive, mas não aparecem no mural.

### 4. Publicar no GitHub
No repositório **revvogg/movimentos**, envie os arquivos novos (substituindo os antigos):
- raiz: `index.html`, `mural.html`, `app.js`, `api.js`, `styles.css`, `telao.html`, `config.js` (preenchido), `README.md`, `colaboradores_template.csv`
- pasta `vendor` (pelo link `.../upload/main/vendor`): `firebase-app-compat.js`, `firebase-auth-compat.js`, `firebase-firestore-compat.js`, `qrcode-generator.js`

Os arquivos antigos do Supabase (`vendor/supabase-2.45.4.js`, `vendor/591.supabase.js`, pasta `supabase`) não são mais usados e podem ser apagados.

### 5. Tornar você "RH" e configurar
1. Abra o app e entre com o seu e-mail @revvo.com.br.
2. Juliana (`juliana.rezende`) e Marta (`marta.furtado`) já entram como RH automaticamente. Para incluir outra pessoa: Firebase → **Firestore Database → Dados → pessoas →** documento da pessoa → **admin = true**, e o e-mail dela em `RH_EMAILS` no `config.js`.
3. Recarregue o app. Aparece **Área do RH** no rodapé. Ao abrir, o app cria a configuração (datas, horários e regras).
4. Na Área do RH:
   - **Modo teste**: ligado, os envios valem a qualquer hora num ranking de teste. **Desligue antes de 08/12.**
   - **Home office**: liga e desliga as dinâmicas de home office.
   - **Importar CSV** (opcional): lista com `nome,email,area,rh`, para todos aparecerem com o nome certo na hora de marcar colegas. Quem marcar `rh = sim` também vê esta área.

## No dia do evento
- **Telão**: abra `.../telao.html` no computador do telão depois de entrar no app nesse mesmo navegador. Para um evento específico: `telao.html?evento=rj` ou `?evento=sp`.
- **Desafio Relâmpago**: Área do RH → edite o texto → **LIGAR**. Aparece na hora no app e no telão. **DESLIGAR** para encerrar.
- **Moderação**: Área do RH → **RETIRAR** tira a foto do mural (app, HUB e telão) e os pontos de todos marcados nela.
- **Resultado**: Área do RH → **EXPORTAR CSV** (uma linha por pessoa marcada, com e-mail, área e link da foto no Drive).

## Limites do plano gratuito (Spark)
- 50 mil leituras e 20 mil gravações por dia. Para ~80 pessoas o app usa uma fração disso: cada dado é lido uma vez por celular e depois só chegam as novidades.
- Entrada anônima: o Firebase limita cerca de 100 novos acessos por hora vindos do mesmo endereço de internet. Como todos na festa saem pelo mesmo Wi-Fi, peça para as pessoas **entrarem no app antes**, pelas dinâmicas de home office (quem já entrou não conta de novo).
- Horários ou endereços mudaram? Firestore → `config/geral` → `eventos`.

**Risco aceito:** sem código de verificação, quem souber o e-mail de um colega consegue entrar como ele. Cada entrada fica registrada na coleção `sessoes`, e o RH pode invalidar fotos suspeitas.
