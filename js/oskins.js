'use strict';

// Skins de personagem: roupas do líder, uniformes dos sobreviventes e trajes alternativos dos heróis de campo.
// Só visual. Compradas com 🏷️ Tampinhas e equipadas na janela 🎨 Visual (a compra das roupas ainda está na Loja até a fase 3). Ficam no save (S.meta.osk).
// Os protótipos aprovados vieram da página "Guarda-Roupa do Abrigo".
const OSkins = (() => {
  const GOLD = [230, 190, 60];
  const PRICE = { comum: 30, rara: 60, epica: 100, lendaria: 180 };
  const RAR = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
  const JOBS = ['forrageiro', 'coletor', 'armeiro', 'guarda', 'medico', 'cientista'];
  const ji = j => Math.max(0, JOBS.indexOf(j));

  // ---------- líder: look (cores e acessórios simples) · body/head/front: detalhes desenhados · noHair: esconde o cabelo ----------
  const LIDER = [
    { id: 'cangaceiro', nome: 'Cangaceiro', tema: 'Sertão nordestino', rar: 'lendaria', look: { shirt: [130, 86, 44], pants: [92, 70, 48], belt: [60, 40, 20] },
      body(R, dy) { for (let i = 0; i < 6; i++) { R([170, 130, 50], -3 + i, -11 + dy + i, 1, 1); R([170, 130, 50], 2 - i, -11 + dy + i, 1, 1); } },
      head(R, dy, o, hx) { R([110, 70, 30], hx - 3, -17 + dy, 11, 1); R([110, 70, 30], hx - 2, -18 + dy, 9, 1); R([130, 86, 40], hx - 1, -20 + dy, 7, 2); R(GOLD, hx + 2, -19 + dy, 1, 1); R(GOLD, hx + 1, -18 + dy, 3, 1); },   // chapéu assentado na cabeça (2.06.058: antes ficava 1px acima)
      desc: 'Chapéu de couro em meia-lua com estrela, gibão de couro e cartucheiras cruzadas no peito.' },
    { id: 'bombeiro', nome: 'Bombeiro', tema: 'Profissões', rar: 'rara', look: { shirt: [200, 170, 100], pants: [190, 160, 92], boots: [30, 30, 30] },
      body(R, dy) { R([235, 235, 140], -3, -8 + dy, 6, 1); R([235, 235, 140], -2, -3, 1, 1); R([235, 235, 140], 1, -3, 1, 1); },
      head(R, dy, o, hx) { R([200, 30, 30], hx - 1, -19 + dy, 7, 3); R([200, 30, 30], hx - 2, -17 + dy, 9, 1); R(GOLD, hx + 2, -19 + dy, 1, 1); },
      desc: 'Capacete vermelho de aba longa com brasão, jaqueta e calça de proteção com faixas refletivas.' },
    { id: 'astronauta', nome: 'Astronauta', tema: 'Corrida espacial', rar: 'lendaria', noHair: true, look: { shirt: [228, 228, 232], pants: [220, 220, 226], pack: [210, 210, 216], boots: [120, 120, 130], glove: [200, 200, 206] },
      body(R, dy) { R([40, 90, 200], -2, -10 + dy, 1, 1); R([200, 40, 40], 1, -9 + dy, 1, 1); },
      head(R, dy, o, hx) { R([235, 235, 240], hx - 1, -19 + dy, 7, 8); R([200, 150, 40], hx + 1, -17 + dy, 5, 4); R([255, 230, 140], hx + 2, -17 + dy, 1, 1); R([180, 180, 186], hx - 1, -12 + dy, 7, 1); },
      desc: 'Traje branco de missão com bandeirinha e mochila de oxigênio, capacete com o visor dourado.' },
    { id: 'samurai', nome: 'Samurai', tema: 'Japão feudal', rar: 'lendaria', noHair: true, look: { shirt: [150, 24, 24], pants: [28, 26, 30], belt: [200, 160, 60], sleeve: [28, 26, 30], glove: [28, 26, 30] },
      body(R, dy) {
        for (let y = -11; y <= -7; y++) R(y % 2 ? [150, 24, 24] : [70, 14, 14], -3, y + dy, 6, 1);
        for (const [x, y] of [[-2, -10], [0, -10], [2, -10], [-1, -8], [1, -8]]) R([200, 160, 60], x, y + dy, 1, 1);
        R([150, 24, 24], -5, -11 + dy, 2, 5); R([70, 14, 14], -5, -9 + dy, 2, 1); R([200, 160, 60], -5, -11 + dy, 2, 1);
        R([150, 24, 24], -3, -5, 2, 2); R([150, 24, 24], 1, -5, 2, 2); R([70, 14, 14], -1, -5, 2, 1);
        R([28, 26, 30], -7, -6 + dy, 5, 1); R([200, 160, 60], -3, -6 + dy, 1, 1); R([28, 26, 30], 3, -7 + dy, 2, 1);
      },
      head(R, dy, o, hx) {
        R([28, 26, 30], hx - 1, -18 + dy, 7, 2); R([60, 56, 62], hx, -18 + dy, 5, 1);
        R([150, 24, 24], hx - 2, -16 + dy, 2, 4); R([70, 14, 14], hx - 2, -14 + dy, 2, 1); R([150, 24, 24], hx - 3, -13 + dy, 2, 1);
        R([200, 160, 60], hx + 1, -19 + dy, 3, 1); R([200, 160, 60], hx, -20 + dy, 1, 1); R([200, 160, 60], hx + 4, -20 + dy, 1, 1); R([200, 160, 60], hx - 1, -21 + dy, 1, 1); R([200, 160, 60], hx + 5, -21 + dy, 1, 1);
        R([150, 24, 24], hx + 1, -13 + dy, 5, 2); R([28, 26, 30], hx + 2, -13 + dy, 3, 1); R([230, 230, 230], hx + 5, -12 + dy, 1, 1);
      },
      desc: 'Kabuto com a meia-lua dourada e o protetor de nuca, meia-máscara vermelha, peitoral amarrado com cordão dourado, ombreira grande, saia de placas e a katana na cintura.' },
    { id: 'ninja', nome: 'Ninja', tema: 'Sombras', rar: 'epica', noHair: true, look: { shirt: [26, 26, 30], pants: [26, 26, 30], belt: [170, 20, 20], boots: [16, 16, 18] },
      head(R, dy, o, hx) { R([26, 26, 30], hx - 1, -17 + dy, 7, 7); R(o.skin, hx + 2, -14 + dy, 3, 1); R([20, 20, 20], hx + 3, -14 + dy, 1, 1); R([170, 20, 20], hx - 1, -16 + dy, 7, 1); R([170, 20, 20], hx - 3, -16 + dy, 2, 1); R([170, 20, 20], hx - 4, -15 + dy, 1, 1); },
      desc: 'Todo de preto, só os olhos à mostra, com faixa vermelha na cabeça (as pontas soltas) e na cintura.' },
    { id: 'peste', nome: 'Médico da Peste', tema: 'Peste negra', rar: 'lendaria', noHair: true, look: { shirt: [24, 24, 26], pants: [24, 24, 26], glove: [60, 50, 40], boots: [16, 16, 18] },
      body(R) { R([24, 24, 26], -3, -5, 6, 3); },
      head(R, dy, o, hx) { R([20, 20, 22], hx - 3, -17 + dy, 10, 1); R([20, 20, 22], hx - 1, -20 + dy, 7, 3); R([200, 180, 140], hx, -16 + dy, 5, 5); R([200, 180, 140], hx + 5, -14 + dy, 2, 2); R([200, 180, 140], hx + 7, -13 + dy, 1, 1); R([150, 220, 230], hx + 3, -15 + dy, 1, 1); },
      desc: 'Sobretudo preto até os joelhos, chapéu de abas e a máscara de bico com lentes de vidro.' },
    { id: 'cavaleiro', nome: 'Cavaleiro', tema: 'Idade Média', rar: 'lendaria', noHair: true, look: { shirt: [170, 175, 185], pants: [150, 155, 165], cape: [40, 70, 160], boots: [120, 124, 134], glove: [150, 155, 165] },
      body(R, dy) { R([210, 214, 222], -3, -11 + dy, 6, 1); R([40, 70, 160], -1, -10 + dy, 2, 3); R(GOLD, -1, -9 + dy, 2, 1); },
      head(R, dy, o, hx) { R([170, 175, 185], hx - 1, -18 + dy, 7, 7); R([210, 214, 222], hx - 1, -18 + dy, 7, 1); R([30, 30, 30], hx + 1, -15 + dy, 5, 1); R([200, 30, 30], hx + 1, -21 + dy, 2, 3); },
      desc: 'Armadura de aço, elmo fechado com fenda e pluma vermelha, capa azul e brasão no peito.' },
    { id: 'escafandro', nome: 'Escafandrista', tema: 'Fundo do mar', rar: 'epica', noHair: true, look: { shirt: [150, 140, 110], pants: [150, 140, 110], boots: [70, 70, 70], glove: [120, 110, 90] },
      head(R, dy, o, hx) { R([190, 150, 60], hx - 2, -19 + dy, 9, 8); R([230, 190, 90], hx - 2, -19 + dy, 9, 1); R([20, 30, 40], hx + 2, -17 + dy, 4, 4); R([100, 170, 200], hx + 3, -16 + dy, 1, 1); for (const [a, b] of [[hx - 1, -12], [hx + 5, -12], [hx - 2, -15]]) R([120, 90, 30], a, b + dy, 1, 1); },
      desc: 'Escafandro de latão com escotilha de vidro e parafusos, macacão de lona e botas pesadas.' },
    { id: 'hazmat', nome: 'Contenção Biológica', tema: 'Laboratório', rar: 'rara', noHair: true, look: { shirt: [230, 200, 40], pants: [230, 200, 40], boots: [30, 30, 30], glove: [30, 30, 30] },
      body(R, dy) { R([30, 30, 30], -3, -6 + dy, 6, 1); R([200, 30, 30], 1, -10 + dy, 1, 1); },
      head(R, dy, o, hx) { R([230, 200, 40], hx - 1, -18 + dy, 7, 7); R([60, 80, 90], hx + 1, -16 + dy, 4, 3); R([140, 190, 210], hx + 2, -16 + dy, 1, 1); R([40, 40, 40], hx + 4, -12 + dy, 2, 2); },
      desc: 'Traje de proteção amarelo fechado, visor escuro, filtro de ar, luvas e botas pretas.' },
    { id: 'policial', nome: 'Policial', tema: 'Delegacia', rar: 'rara', look: { shirt: [34, 48, 88], pants: [28, 34, 60], belt: [16, 16, 18], boots: [16, 16, 18] },
      body(R, dy) { R(GOLD, -2, -10 + dy, 1, 1); R([240, 240, 240], 1, -10 + dy, 2, 1); R([16, 16, 18], 2, -11 + dy, 1, 2); R([30, 30, 30], -4, -7 + dy, 1, 2); R(GOLD, -1, -6 + dy, 1, 1); },
      head(R, dy, o, hx) { R([24, 32, 62], hx - 1, -19 + dy, 6, 2); R([24, 32, 62], hx, -20 + dy, 5, 1); R([10, 10, 12], hx + 3, -17 + dy, 3, 1); R(GOLD, hx + 1, -19 + dy, 1, 1); R([30, 30, 30], hx + 2, -14 + dy, 3, 1); R([20, 20, 20], hx + 3, -14 + dy, 1, 1); },
      desc: 'Farda azul-marinho com distintivo dourado, rádio no ombro, cinto preto com coldre, quepe com brasão e óculos escuros.' },

    // ---------- evento de Halloween (season: só na 🎃 Barraca de Doces, durante o evento) ----------
    { id: 'hw_dracula', season: 'halloween', nome: 'Conde Drácula', tema: 'Halloween · vampiro', rar: 'lendaria', look: { shirt: [24, 22, 28], pants: [20, 18, 24], hair: [16, 14, 18], cape: [130, 16, 28], belt: [16, 14, 18], boots: [12, 12, 14], eye: [200, 30, 40] },
      body(R, dy) { R([236, 232, 224], -1, -11 + dy, 2, 4); R([130, 16, 28], -3, -11 + dy, 1, 2); R([130, 16, 28], 2, -11 + dy, 1, 2); R(GOLD, 0, -8 + dy, 1, 1); },
      head(R, dy, o, hx) { R([16, 14, 18], hx, -17 + dy, 5, 2); R([16, 14, 18], hx + 2, -15 + dy, 1, 1); R([130, 16, 28], hx - 1, -13 + dy, 1, 3); R([250, 250, 250], hx + 3, -12 + dy, 1, 1); R([200, 30, 40], hx + 3, -14 + dy, 1, 1); },
      desc: 'Fraque preto, camisa branca, gola alta vermelha, medalhão dourado, capa de forro vermelho, cabelo com bico de viúva, olhos vermelhos e uma presa à mostra.' },
    { id: 'hw_mumia', season: 'halloween', nome: 'Múmia', tema: 'Halloween · Egito amaldiçoado', rar: 'epica', noHair: true, look: { shirt: [214, 204, 176], pants: [200, 190, 160], sleeve: [214, 204, 176], glove: [214, 204, 176], boots: [150, 140, 110], belt: [170, 160, 130] },
      body(R, dy) { for (let y = -11; y <= -7; y += 2) R([170, 160, 130], -3, y + dy, 6, 1); R([170, 160, 130], -2, -4, 1, 1); R([170, 160, 130], 1, -3, 1, 1); R([214, 204, 176], 3, -8 + dy, 2, 1); },
      head(R, dy, o, hx) { R([214, 204, 176], hx, -17 + dy, 5, 6); for (let y = -17; y <= -12; y += 2) R([170, 160, 130], hx, y + dy, 5, 1); R([20, 16, 12], hx + 2, -14 + dy, 3, 1); R([255, 220, 80], hx + 3, -14 + dy, 1, 1); R([214, 204, 176], hx - 2, -15 + dy, 2, 1); },
      desc: 'Enrolado em faixas de linho da cabeça aos pés, com uma ponta solta balançando e um olho amarelo brilhando pela fresta.' },
    { id: 'hw_bruxo', season: 'halloween', nome: 'Bruxo da Meia-Noite', tema: 'Halloween · bruxaria', rar: 'lendaria', look: { shirt: [70, 34, 100], pants: [50, 24, 70], belt: [200, 160, 60], sleeve: [70, 34, 100] },
      body(R, dy) { R([70, 34, 100], -3, -5, 6, 3); R([120, 220, 80], -1, -9 + dy, 2, 2); R([200, 255, 160], -1, -9 + dy, 1, 1); },
      head(R, dy, o, hx) { const H = [46, 20, 66]; R(H, hx - 3, -17 + dy, 11, 1); R(H, hx - 1, -19 + dy, 7, 2); R(H, hx, -21 + dy, 5, 2); R(H, hx + 1, -23 + dy, 3, 2); R(H, hx + 2, -25 + dy, 2, 1); R(H, hx + 3, -26 + dy, 2, 1); R([200, 160, 60], hx - 1, -18 + dy, 7, 1); R([240, 210, 90], hx + 2, -18 + dy, 1, 1); },
      desc: 'Chapéu pontudo com a ponta dobrada e fivela dourada, túnica roxa até os pés e um frasco de poção verde no peito.' },
    { id: 'hw_lobisomem', season: 'halloween', nome: 'Lobisomem', tema: 'Halloween · lua cheia', rar: 'lendaria', noHair: true, look: { shirt: [70, 60, 90], pants: [60, 70, 100], glove: [110, 80, 50], sleeve: [110, 80, 50], boots: [90, 64, 40] },
      body(R, dy) { R([110, 80, 50], -1, -11 + dy, 2, 3); R([110, 80, 50], -3, -7 + dy, 1, 1); R([110, 80, 50], 2, -9 + dy, 1, 1); R([110, 80, 50], 2, -5, 1, 1); },
      head(R, dy, o, hx) { const F = [110, 80, 50], D = [80, 56, 34]; R(F, hx - 1, -17 + dy, 6, 6); R(F, hx - 1, -19 + dy, 2, 2); R(F, hx + 3, -19 + dy, 2, 2); R(D, hx, -18 + dy, 1, 1); R(D, hx + 4, -18 + dy, 1, 1);
        R(F, hx + 5, -14 + dy, 2, 2); R([30, 20, 16], hx + 6, -14 + dy, 1, 1); R([240, 240, 240], hx + 5, -12 + dy, 1, 1); R([255, 200, 40], hx + 3, -15 + dy, 1, 1); R(D, hx - 2, -16 + dy, 1, 4); },
      desc: 'Cabeça de lobo com orelhas, focinho, presas e olhos amarelos; braços peludos e camisa rasgada no meio da transformação.' },
    { id: 'hw_espantalho', season: 'halloween', nome: 'Espantalho', tema: 'Halloween · milharal', rar: 'rara', noHair: true, look: { shirt: [150, 60, 50], pants: [80, 90, 120], belt: [140, 110, 60], glove: [220, 190, 110] },
      body(R, dy) { for (const [x, y] of [[-3, -10], [-1, -8], [1, -10], [2, -7], [-2, -6]]) R([110, 40, 36], x, y + dy, 1, 1); R([200, 160, 80], -2, -9 + dy, 2, 2); R([230, 200, 110], -2, -1, 1, 1); R([230, 200, 110], 2, -1, 1, 1); },
      head(R, dy, o, hx) { const S0 = [200, 170, 120]; R(S0, hx, -16 + dy, 5, 5); R([40, 30, 20], hx + 1, -14 + dy, 1, 1); R([40, 30, 20], hx + 3, -14 + dy, 1, 1);
        for (let x = hx + 1; x <= hx + 4; x++) R(x % 2 ? [40, 30, 20] : [120, 80, 40], x, -12 + dy, 1, 1);
        R([200, 170, 90], hx - 3, -17 + dy, 11, 1); R([200, 170, 90], hx, -19 + dy, 5, 2); R([150, 60, 50], hx, -18 + dy, 5, 1); R([230, 200, 110], hx - 1, -11 + dy, 1, 1); R([230, 200, 110], hx + 5, -11 + dy, 1, 1); },
      desc: 'Rosto de saco de juta costurado, chapéu de palha com fita, camisa xadrez remendada e palha saindo da gola e das botas.' },
    { id: 'hw_ceifador', season: 'halloween', nome: 'Ceifador', tema: 'Halloween · a morte em pessoa', rar: 'lendaria', noHair: true, look: { shirt: [20, 18, 22], pants: [20, 18, 22], boots: [20, 18, 22], glove: [220, 220, 210], sleeve: [28, 26, 30], belt: [20, 18, 22] },
      body(R) { R([20, 18, 22], -3, -5, 6, 4); },
      head(R, dy, o, hx) { R([20, 18, 22], hx - 1, -18 + dy, 7, 8); R([230, 228, 216], hx + 1, -15 + dy, 4, 4); R([16, 14, 18], hx + 2, -14 + dy, 1, 1); R([16, 14, 18], hx + 4, -14 + dy, 1, 1); R([16, 14, 18], hx + 3, -12 + dy, 1, 1); },
      front(R, dy, o) { if (o.pose === 'aim') return; R([90, 70, 50], 5, -20 + dy, 1, 20); R([200, 204, 212], 1, -21 + dy, 5, 1); R([200, 204, 212], 0, -20 + dy, 2, 1); R([235, 238, 244], 2, -21 + dy, 2, 1); },
      desc: 'Manto preto com capuz até o chão, rosto de caveira e a foice ao lado (mirando, ela fica nas costas).' },
    { id: 'hw_abobora', season: 'halloween', nome: 'Cabeça de Abóbora', tema: "Halloween · jack-o'-lantern", rar: 'epica', noHair: true, look: { shirt: [40, 60, 40], pants: [30, 30, 36], belt: [20, 20, 20] },
      body(R, dy) { R([60, 100, 50], -1, -11 + dy, 2, 1); R([60, 100, 50], 1, -11 + dy, 1, 1); },
      head(R, dy, o, hx) { const O = [230, 120, 30], OD = [180, 80, 20], g = [255, 220, 90]; R(O, hx - 1, -18 + dy, 7, 7); R(OD, hx + 1, -18 + dy, 1, 7); R(OD, hx + 4, -18 + dy, 1, 7); R([60, 100, 50], hx + 2, -20 + dy, 2, 2);
        R(g, hx + 2, -16 + dy, 1, 1); R(g, hx + 4, -16 + dy, 1, 1); R(g, hx + 1, -14 + dy, 5, 1); R(OD, hx + 2, -14 + dy, 1, 1); R(OD, hx + 4, -14 + dy, 1, 1); },
      desc: 'Uma abóbora entalhada no lugar da cabeça, com o rosto aceso por dentro, cabinho verde e terno verde-escuro com folhas na gola.' },
    { id: 'hw_frankenstein', season: 'halloween', nome: 'Criatura de Frankenstein', tema: 'Halloween · terror clássico', rar: 'epica', noHair: true, look: { skin: [130, 170, 110], shirt: [40, 40, 46], pants: [50, 50, 56], boots: [20, 20, 20], sleeve: [40, 40, 46], belt: [30, 30, 34] },
      body(R, dy) { R([130, 170, 110], -1, -11 + dy, 2, 1); R([90, 90, 98], -3, -11 + dy, 1, 5); R([90, 90, 98], 2, -11 + dy, 1, 5); },
      head(R, dy, o, hx) { R([20, 20, 24], hx, -18 + dy, 5, 2); R([20, 20, 24], hx, -16 + dy, 1, 1); R([110, 110, 120], hx - 1, -12 + dy, 1, 2); R([110, 110, 120], hx + 5, -12 + dy, 1, 2); R([60, 80, 50], hx + 1, -15 + dy, 3, 1); R([40, 50, 36], hx + 2, -15 + dy, 1, 1); },
      desc: 'Pele verde, cabelo reto de corte quadrado, cicatriz costurada na testa, parafusos no pescoço e paletó apertado.' },

    // ---------- evento de Natal (season: só na 🎄 Oficina do Noel, durante o evento) ----------
    // prêmio de todas as conquistas do Natal (reward: não fica à venda, não sai em caixa nem no prêmio final)
    { id: 'xm_guardiao', season: 'natal', reward: true, nome: 'Guardião do Natal', tema: 'Natal · todas as conquistas', rar: 'lendaria', look: { shirt: [30, 92, 54], pants: [40, 40, 50], sleeve: [30, 92, 54], belt: [140, 30, 36], boots: [24, 24, 28], glove: [240, 240, 240] },
      body(R, dy) { R([244, 244, 244], -3, -11 + dy, 6, 1); R([244, 244, 244], -1, -10 + dy, 1, 5); R(GOLD, 1, -10 + dy, 1, 1); R(GOLD, 1, -8 + dy, 1, 1); R([244, 244, 244], -3, -5, 6, 1); },
      head(R, dy, o, hx) { const V = [180, 30, 40], W = [244, 244, 244]; R(V, hx, -20 + dy, 5, 3); R(W, hx - 1, -18 + dy, 7, 1); R(W, hx - 1, -17 + dy, 1, 3); R(W, hx + 5, -17 + dy, 1, 3); R(GOLD, hx + 2, -21 + dy, 1, 1); R(GOLD, hx + 1, -20 + dy, 3, 1); },
      front(R, dy, o) { if (o.pose === 'aim') return; R([60, 60, 66], -5, -9 + dy, 1, 2); R([255, 214, 90], -6, -7 + dy, 3, 3); R([255, 250, 220], -5, -6 + dy, 1, 1); },
      desc: 'Casaco verde com pele branca e botões dourados, gorro vermelho com uma estrela e uma lanterna acesa. Só para quem fez todas as conquistas do Natal.' },
    { id: 'xm_noel', season: 'natal', nome: 'Papai Noel', tema: 'Natal · o bom velhinho', rar: 'lendaria', look: { shirt: [200, 30, 36], pants: [200, 30, 36], sleeve: [200, 30, 36], belt: [20, 20, 20], boots: [20, 20, 20], glove: [240, 240, 240] },
      body(R, dy) { R([244, 244, 244], -1, -11 + dy, 2, 5); R(GOLD, -1, -6 + dy, 2, 1); },
      head(R, dy, o, hx) { const W = [246, 246, 246], V = [200, 30, 36]; R(W, hx, -13 + dy, 5, 3); R(W, hx + 1, -10 + dy, 3, 1); R(W, hx - 1, -15 + dy, 1, 3); R([250, 250, 250], hx + 2, -12 + dy, 3, 1);
        R(V, hx, -19 + dy, 5, 2); R(V, hx + 2, -20 + dy, 3, 1); R(V, hx + 4, -21 + dy, 2, 1); R(W, hx - 1, -17 + dy, 7, 1); R(W, hx + 5, -22 + dy, 2, 2); },
      desc: 'Roupa vermelha com pele branca, cinto preto de fivela dourada, barba branca farta e gorro com pompom.' },
    { id: 'xm_elfo', season: 'natal', nome: 'Elfo da Oficina', tema: 'Natal · oficina do Noel', rar: 'rara', look: { shirt: [40, 140, 60], pants: [200, 40, 40], sleeve: [40, 140, 60], belt: [30, 30, 30], boots: [40, 140, 60] },
      body(R, dy) { for (let x = -3; x < 3; x++) R([200, 40, 40], x, -11 + dy + (x % 2 ? 1 : 0), 1, 1); R(GOLD, 0, -9 + dy, 1, 1); },
      head(R, dy, o, hx) { const G = [40, 140, 60]; R(o.skin, hx - 1, -15 + dy, 1, 2); R(o.skin, hx - 2, -16 + dy, 1, 1);
        R([200, 40, 40], hx, -17 + dy, 5, 1); R(G, hx, -19 + dy, 5, 2); R(G, hx, -21 + dy, 3, 2); R(G, hx - 2, -22 + dy, 3, 1); R(GOLD, hx - 3, -22 + dy, 1, 2); },
      desc: 'Roupa verde com gola de pontas vermelha e um guizo, orelhas pontudas e gorro de ponta caída com um sininho dourado.' },
    { id: 'xm_boneco', season: 'natal', nome: 'Boneco de Neve', tema: 'Natal · quintal com neve', rar: 'epica', noHair: true, look: { skin: [240, 244, 250], shirt: [240, 244, 250], pants: [232, 236, 244], sleeve: [110, 74, 40], glove: [110, 74, 40], boots: [232, 236, 244], belt: [240, 244, 250], scarf: [200, 40, 40] },
      body(R, dy) { R([24, 24, 28], 0, -9 + dy, 1, 1); R([24, 24, 28], 0, -7 + dy, 1, 1); R([210, 216, 228], -3, -11 + dy, 1, 6); },
      head(R, dy, o, hx) { const K = [24, 24, 28]; R(K, hx - 1, -17 + dy, 7, 1); R(K, hx, -21 + dy, 5, 4); R([200, 40, 40], hx, -18 + dy, 5, 1);
        R([240, 130, 30], hx + 5, -13 + dy, 2, 1); R(K, hx + 2, -12 + dy, 1, 1); R(K, hx + 4, -12 + dy, 1, 1); },
      desc: 'Corpo de neve com botões de carvão, braços de graveto, cachecol vermelho, cartola e nariz de cenoura.' },
    { id: 'xm_fantrena', season: 'natal', nome: 'Rena', tema: 'Natal · puxando o trenó', rar: 'epica', noHair: true, look: { shirt: [130, 90, 56], pants: [110, 76, 46], sleeve: [130, 90, 56], glove: [70, 50, 30], boots: [60, 40, 24], belt: [200, 40, 40] },
      body(R, dy) { R([210, 180, 140], -1, -10 + dy, 3, 4); R([200, 40, 40], -3, -11 + dy, 6, 1); R(GOLD, -2, -10 + dy, 1, 1); R(GOLD, 1, -10 + dy, 1, 1); },
      head(R, dy, o, hx) { const F = [130, 90, 56], A = [200, 170, 120]; R(F, hx - 1, -18 + dy, 6, 2); R(F, hx - 1, -16 + dy, 1, 4); R(F, hx - 2, -17 + dy, 1, 1);
        R(A, hx, -20 + dy, 1, 2); R(A, hx - 1, -22 + dy, 1, 2); R(A, hx + 1, -22 + dy, 1, 1); R(A, hx + 3, -20 + dy, 1, 2); R(A, hx + 4, -22 + dy, 1, 2); R(A, hx + 2, -22 + dy, 1, 1);
        R(Math.floor(Date.now() / 450) % 2 ? [255, 50, 50] : [150, 20, 20], hx + 5, -13 + dy, 1, 1); },
      desc: 'Fantasia de rena com capuz de pelo, chifres, peitoral de sininhos dourados e um nariz vermelho que pisca.' },
    { id: 'xm_sueter', season: 'natal', nome: 'Suéter Feio', tema: 'Natal · amigo secreto', rar: 'comum', look: { shirt: [180, 30, 40], pants: [60, 60, 80], sleeve: [40, 120, 60] },
      body(R, dy) { const W = [240, 240, 240], G = [40, 120, 60]; for (let x = -3; x < 3; x++) R(W, x, -11 + dy + (x % 2 ? 1 : 0), 1, 1);
        R(G, -1, -9 + dy, 2, 1); R(G, -2, -8 + dy, 4, 1); R([110, 70, 40], 0, -7 + dy, 1, 1); R(W, -3, -9 + dy, 1, 1); R(W, 2, -7 + dy, 1, 1); R([255, 210, 80], 0, -10 + dy, 1, 1); },
      desc: 'O clássico suéter de Natal cafona: vermelho de mangas verdes, faixa de zigue-zague, uma árvore torta e flocos de neve.' },
    { id: 'xm_soldadinho', season: 'natal', nome: 'Soldadinho de Chumbo', tema: 'Natal · brinquedo antigo', rar: 'rara', look: { shirt: [200, 30, 40], pants: [30, 40, 90], sleeve: [200, 30, 40], belt: [240, 240, 240], boots: [20, 20, 20] },
      body(R, dy) { for (let i = 0; i < 5; i++) { R([240, 240, 240], -3 + i, -11 + dy + i, 1, 1); R([240, 240, 240], 2 - i, -11 + dy + i, 1, 1); } R(GOLD, -1, -7 + dy, 1, 1); R(GOLD, 0, -10 + dy, 1, 1); },
      head(R, dy, o, hx) { const K = [20, 20, 28]; R(K, hx, -22 + dy, 5, 5); R(GOLD, hx, -18 + dy, 5, 1); R(GOLD, hx + 2, -21 + dy, 1, 1); R([220, 30, 40], hx + 2, -24 + dy, 1, 2); R([240, 240, 240], hx + 2, -25 + dy, 1, 1);
        R(GOLD, hx + 4, -13 + dy, 1, 2); R([240, 110, 110], hx + 3, -13 + dy, 1, 1); },
      desc: 'Farda vermelha com cintos brancos cruzados e botões dourados, calça azul, chapéu alto preto com penacho e bochechas pintadas.' },
    { id: 'xm_anjo', season: 'natal', nome: 'Anjo do Presépio', tema: 'Natal · presépio', rar: 'lendaria', look: { shirt: [244, 240, 230], pants: [244, 240, 230], sleeve: [244, 240, 230], belt: [230, 190, 60], boots: [220, 200, 150] },
      body(R, dy) { R([244, 240, 230], -3, -5, 6, 4); R([230, 190, 60], -3, -2, 6, 1); const Wg = [250, 250, 255];
        R(Wg, -6, -12 + dy, 3, 5); R(Wg, -7, -11 + dy, 1, 3); R([210, 214, 230], -6, -8 + dy, 2, 1); },
      head(R, dy, o, hx) { const H = [255, 220, 100]; R(H, hx, -21 + dy, 5, 1); R(H, hx, -19 + dy, 5, 1); R(H, hx - 1, -20 + dy, 1, 1); R(H, hx + 5, -20 + dy, 1, 1); },
      desc: 'Túnica branca até os pés com faixa dourada, asinhas de penas nas costas e uma auréola dourada sobre a cabeça.' },
    { id: 'xm_krampus', season: 'natal', nome: 'Krampus', tema: 'Natal · folclore alpino', rar: 'lendaria', noHair: true, look: { shirt: [50, 36, 30], pants: [40, 30, 26], sleeve: [60, 44, 36], glove: [30, 24, 20], boots: [24, 20, 18], belt: [110, 110, 118], eye: [255, 200, 40] },
      body(R, dy) { const C = [150, 150, 160]; for (let i = 0; i < 5; i++) R(i % 2 ? C : [100, 100, 110], -3 + i, -10 + dy + i, 1, 1); R([36, 26, 22], -2, -11 + dy, 1, 1); R([36, 26, 22], 1, -8 + dy, 1, 1); },
      head(R, dy, o, hx) { const F = [46, 32, 28], H = [220, 210, 180]; R(F, hx - 1, -17 + dy, 6, 6); R(H, hx - 1, -19 + dy, 1, 2); R(H, hx - 2, -21 + dy, 1, 2); R(H, hx - 3, -22 + dy, 1, 1); R(H, hx + 4, -19 + dy, 1, 2); R(H, hx + 5, -21 + dy, 1, 2); R(H, hx + 6, -22 + dy, 1, 1);
        R([255, 200, 40], hx + 3, -15 + dy, 1, 1); R([200, 40, 50], hx + 4, -12 + dy, 1, 3); R([240, 240, 230], hx + 3, -12 + dy, 1, 1); },
      desc: 'Pelagem escura, chifres curvos, olhos amarelos, língua comprida e correntes pelo corpo: o lado sombrio do Natal.' },
  ];

  // ---------- sobreviventes: job(função) → cores e acessórios; head: chapéu do uniforme ----------
  const plaid = (a, b) => (R, dy) => { for (let y = -11; y < -6; y++) for (let x = -3; x < 3; x++) if ((x + y) % 2 === 0) R((y % 2 ? a : b), x, y + dy, 1, 1); };
  const SOBREV = [
    { id: 'escoteiros', nome: 'Escoteiros', tema: 'Acampamento', rar: 'comum', job: j => ({ shirt: [176, 156, 104], pants: [96, 84, 60], scarf: [[200, 40, 40], [40, 90, 180], [230, 180, 40], [40, 140, 70], [240, 240, 240], [140, 60, 160]][ji(j)], cross: j === 'medico', helmet: j === 'guarda' ? [90, 96, 60] : null }),
      head: (R, dy, o, hx) => { if (o.helmet) return; R([150, 120, 70], hx - 2, -17 + dy, 9, 1); R([150, 120, 70], hx, -19 + dy, 5, 2); },
      desc: 'Camisa cáqui com lenço no pescoço, de uma cor para cada função, e chapéu de escoteiro.' },
    { id: 'obras', nome: 'Canteiro de Obras', tema: 'Construção', rar: 'comum', job: j => ({ shirt: [90, 110, 140], pants: [60, 74, 110], vest: [240, 120, 30], hardhat: j === 'medico' ? [240, 240, 240] : j === 'guarda' ? [60, 120, 200] : [240, 200, 40], cross: j === 'medico' }),
      desc: 'Colete laranja refletivo, calça jeans e capacete de obra (azul para o guarda, branco para o médico).' },
    { id: 'junina', nome: 'Festa Junina', tema: 'Arraiá do abrigo', rar: 'rara', job: j => ({ shirt: [200, 60, 50], pants: [70, 80, 120], body: plaid([[200, 60, 50], [60, 120, 190], [230, 180, 40], [60, 150, 80], [200, 60, 150], [240, 140, 40]][ji(j)], [245, 235, 210]), cross: j === 'medico' }),
      head: (R, dy, o, hx) => { R([220, 190, 110], hx - 2, -17 + dy, 9, 1); R([220, 190, 110], hx, -19 + dy, 5, 2); R([200, 60, 50], hx, -18 + dy, 5, 1); },
      desc: 'Camisas xadrez de várias cores e chapéu de palha com fita.' },
    { id: 'plantao', nome: 'Plantão', tema: 'Hospital', rar: 'comum', job: j => ({ shirt: [[90, 170, 150], [80, 140, 200], [140, 100, 180], [90, 170, 150], [80, 140, 200], [236, 240, 240]][ji(j)], pants: [[90, 170, 150], [80, 140, 200], [140, 100, 180], [90, 170, 150], [80, 140, 200], [60, 80, 100]][ji(j)], mask: [200, 230, 230], cross: j === 'medico' }),
      head: (R, dy, o, hx) => R([200, 230, 230], hx - 1, -18 + dy, 6, 2),
      desc: 'Pijamas cirúrgicos coloridos, touca e máscara (o cientista de jaleco branco).' },
    { id: 'pelotao', nome: 'Pelotão', tema: 'Militar', rar: 'rara', job: j => ({ shirt: [86, 98, 58], pants: [70, 80, 50], helmet: j === 'guarda' || j === 'armeiro' ? [70, 78, 50] : null, beret: j === 'guarda' || j === 'armeiro' ? null : [110, 30, 30], cross: j === 'medico',
        body: (R, dy) => { for (const [x, y] of [[-3, -10], [0, -9], [2, -8], [-2, -7], [1, -11]]) R([56, 66, 38], x, y + dy, 1, 1); } }),
      desc: 'Uniforme camuflado, boina vermelha e capacete para quem fica na linha de frente.' },
    { id: 'selecao', nome: 'Seleção do Abrigo', tema: 'Futebol', rar: 'rara', job: j => ({ shirt: [250, 210, 40], pants: [40, 70, 170], boots: [240, 240, 240], cross: j === 'medico',
        body: (R, dy) => { R([40, 140, 70], -1, -11 + dy, 2, 1); R([40, 140, 70], -3, -11 + dy, 1, 1); R([40, 140, 70], 2, -11 + dy, 1, 1); } }),
      desc: 'Camisa amarela de gola verde, calção azul e meião branco, como num domingo de jogo.' },
    { id: 'inverno', nome: 'Inverno', tema: 'Frio', rar: 'comum', job: j => ({ shirt: [[160, 50, 50], [60, 90, 150], [90, 90, 96], [80, 96, 60], [236, 236, 236], [120, 80, 140]][ji(j)], pants: [60, 56, 64], scarf: [[240, 240, 240], [230, 180, 40], [200, 40, 40], [240, 240, 240], [200, 40, 40], [230, 180, 40]][ji(j)], cross: j === 'medico' }),
      head: (R, dy, o, hx) => { R(o.scarf, hx - 1, -18 + dy, 6, 2); R([240, 240, 240], hx + 1, -19 + dy, 2, 1); },
      desc: 'Casacos grossos, cachecóis e gorros de lã com pompom.' },
    // evento de Halloween: cada função com uma fantasia (o médico mantém a cruz)
    { id: 'hw_fantasia', season: 'halloween', nome: 'Festa à Fantasia', tema: 'Halloween · uniforme do grupo', rar: 'rara',
      job: j => ({
        forrageiro: { costume: 'fantasma', shirt: [236, 236, 240], pants: [236, 236, 240], noHair: true },
        coletor: { costume: 'abobora', shirt: [230, 120, 30], pants: [40, 40, 46], noHair: true },
        armeiro: { costume: 'esqueleto', shirt: [24, 24, 28], pants: [24, 24, 28],
          body: (R, dy) => { for (let y = -10; y <= -7; y++) R([230, 228, 216], -2, y + dy, 4, 1); R([24, 24, 28], 0, -10 + dy, 1, 4); R([230, 228, 216], -1, -2, 1, 1); R([230, 228, 216], 1, -3, 1, 1); } },
        guarda: { costume: 'vampiro', shirt: [24, 22, 28], pants: [20, 18, 24], body: (R, dy) => { R([130, 16, 28], -4, -11 + dy, 1, 7); R([130, 16, 28], -3, -11 + dy, 1, 1); } },
        medico: { costume: 'mumia', shirt: [214, 204, 176], pants: [200, 190, 160], noHair: true, cross: true },
        cientista: { costume: 'bruxa', shirt: [70, 34, 100], pants: [50, 24, 70] },
      }[j] || { costume: 'fantasma', shirt: [236, 236, 240], pants: [236, 236, 240], noHair: true }),
      head: (R, dy, o, hx) => {
        if (o.costume === 'fantasma') { R([236, 236, 240], hx - 1, -18 + dy, 7, 8); R([20, 20, 24], hx + 2, -15 + dy, 1, 2); R([20, 20, 24], hx + 4, -15 + dy, 1, 2); }
        if (o.costume === 'abobora') { R([230, 120, 30], hx - 1, -18 + dy, 7, 7); R([255, 220, 90], hx + 2, -16 + dy, 1, 1); R([255, 220, 90], hx + 4, -16 + dy, 1, 1); R([255, 220, 90], hx + 1, -14 + dy, 5, 1); R([60, 100, 50], hx + 2, -20 + dy, 2, 2); }
        if (o.costume === 'mumia') { R([214, 204, 176], hx, -17 + dy, 5, 6); R([170, 160, 130], hx, -16 + dy, 5, 1); R([170, 160, 130], hx, -13 + dy, 5, 1); R([20, 16, 12], hx + 3, -14 + dy, 1, 1); }
        if (o.costume === 'bruxa') { const H = [46, 20, 66]; R(H, hx - 2, -17 + dy, 9, 1); R(H, hx, -19 + dy, 5, 2); R(H, hx + 1, -21 + dy, 3, 2); R(H, hx + 2, -22 + dy, 2, 1); }
        if (o.costume === 'vampiro') { R([130, 16, 28], hx - 1, -13 + dy, 1, 3); R([250, 250, 250], hx + 3, -12 + dy, 1, 1); }
      },
      desc: 'Cada função de uma fantasia: fantasma de lençol (forrageiro), abóbora (coletor), esqueleto (armeiro), vampiro de capa (guarda), múmia com a cruz de médico (médico) e bruxa (cientista).' },
    // evento de Natal: suéter natalino de uma cor para cada função e gorrinho de Papai Noel (o médico mantém a cruz)
    { id: 'xm_ceia', season: 'natal', nome: 'Ceia de Natal', tema: 'Natal · uniforme do grupo', rar: 'rara',
      job: j => ({ shirt: [[180, 30, 40], [40, 120, 60], [30, 60, 130], [180, 30, 40], [236, 236, 236], [40, 120, 60]][ji(j)], pants: [60, 56, 64], cross: j === 'medico',
        body: (R, dy) => { const W = j === 'medico' ? [200, 40, 40] : [240, 240, 240]; for (let x = -3; x < 3; x++) R(W, x, -10 + dy + (x % 2 ? 1 : 0), 1, 1); } }),
      head: (R, dy, o, hx) => { const V = [200, 30, 36], W = [246, 246, 246]; R(V, hx, -19 + dy, 5, 2); R(V, hx + 2, -20 + dy, 3, 1); R(V, hx + 4, -21 + dy, 2, 1); R(W, hx - 1, -17 + dy, 7, 1); R(W, hx + 5, -22 + dy, 2, 2); },
      desc: 'Todo o grupo de suéter natalino com faixa de zigue-zague, cada função de uma cor (o médico de branco, com a cruz), e gorrinho de Papai Noel.' },
  ];

  // ---------- heróis: k (herói) · alt (o que muda) · body/head/front ----------
  const HEROIS = [
    { id: 'h_profeta', k: 'profeta', nome: 'Profeta do Deserto', rar: 'epica', alt: { shirt: [196, 168, 116], pants: [150, 120, 80], scarf: [120, 60, 30] },
      front: (R, dy) => { R([110, 80, 40], 4, -20 + dy, 1, 20); R([170, 210, 255], 4, -21 + dy, 1, 1); },
      desc: 'Manto de areia e um cajado com um raio preso na ponta. Mantém o cabelo e a barba brancos.' },
    { id: 'h_x9', k: 'x9', nome: 'Protótipo Dourado', rar: 'epica', alt: { shirt: [200, 160, 50], pants: [140, 110, 40], helmet: [220, 180, 60] },
      body: (R, dy) => { R([255, 90, 90], -1, -9 + dy, 2, 1); },
      desc: 'Placas douradas de edição de colecionador e o núcleo vermelho no peito. Mantém os óculos e o capacete.' },
    { id: 'h_bilu', k: 'bilu', nome: 'Gala do Circo', rar: 'epica', alt: { shirt: [40, 40, 120], cap: null, scarf: [240, 200, 60] },
      head: (R, dy, o, hx) => { R([20, 20, 20], hx, -22 + dy, 5, 5); R([20, 20, 20], hx - 1, -17 + dy, 7, 1); R([190, 40, 40], hx, -18 + dy, 5, 1); },
      desc: 'Fraque azul de apresentação e cartola com fita vermelha. Mantém o bigode e a gravata amarela.' },
    { id: 'h_imune', k: 'imune', nome: 'Jaleco da Pesquisa', rar: 'epica', alt: { shirt: [236, 240, 240], pants: [60, 80, 100] },
      body: (R, dy) => { R([40, 140, 120], -2, -10 + dy, 1, 2); },
      desc: 'Jaleco branco com um tubo de amostra no bolso: ela ajudando na Cura. Mantém o curativo e o cabelo.' },
    { id: 'h_waldir', k: 'waldir', nome: 'Volta ao Espaço', rar: 'epica', alt: { shirt: [200, 205, 215], pants: [200, 205, 215] },
      head: (R, dy, o, hx) => { R([200, 205, 215], hx + 2, -20 + dy, 1, 3); R([120, 255, 140], hx + 2, -21 + dy, 1, 1); },
      desc: 'Macacão prateado que "os de lá" deram de presente e uma antena com luz verde. Mantém os óculos e o bigode.' },
    { id: 'h_ze', k: 'ze', nome: 'Turnê de Metal', rar: 'epica', alt: { shirt: [20, 20, 22], pants: [30, 30, 34], bandana: [120, 40, 160] },
      body: (R, dy) => { R([200, 200, 200], -4, -12 + dy, 1, 1); R([200, 200, 200], 3, -12 + dy, 1, 1); R([230, 230, 230], -1, -9 + dy, 2, 2); },
      desc: 'Jaqueta de couro de turnê com tachas e caveira, bandana roxa. Mantém o cabelo comprido e a barba.' },
  ];
  const CATS = { lider: LIDER, sobrev: SOBREV, herois: HEROIS };
  const byId = {};
  for (const [cat, list] of Object.entries(CATS)) for (const d of list) { d.cat = cat; byId[d.id] = d; }

  // ---------- estado ----------
  const M = () => (typeof S !== 'undefined' && S && S.meta) ? (S.meta.osk || (S.meta.osk = { own: [], lider: null, sobrev: null, herois: {} })) : { own: [], lider: null, sobrev: null, herois: {} };
  const caps = () => (typeof S !== 'undefined' && S && S.meta && S.meta.champ) ? S.meta.champ.caps || 0 : 0;
  const owned = id => M().own.includes(id);
  function equipped(cat, k) {
    const m = M(), id = cat === 'herois' ? (m.herois || {})[k] : m[cat];
    return id && byId[id] && owned(id) ? byId[id] : null;
  }
  // roupas de evento (season): só à venda durante o evento, pela moeda dele; fora do evento, só aparecem para quem já tem
  const visible = d => !d.season || owned(d.id);
  function buy(id) {
    const d = byId[id];
    if (!d || owned(id)) return false;
    if (d.reward) return false;   // prêmio (Guardião do Natal): não se compra
    if (d.season) {
      if (typeof Season === 'undefined' || Season.current() !== d.season || !Season.spend(PRICE[d.rar])) return false;
    } else {
      if (caps() < PRICE[d.rar]) return false;
      S.meta.champ.caps -= PRICE[d.rar];
    }
    M().own.push(id);
    equip(id, true);
    addLog(`${d.season ? SEASONS[d.season].coin.icon : '🏷️'} Roupa comprada e vestida: ${d.nome}.`, 'good');
    return true;
  }
  // equipa (ou tira, se já estiver em uso; force: sempre veste)
  function equip(id, force) {
    const d = byId[id], m = M();
    if (!d || !owned(id)) return;
    if (d.cat === 'herois') { m.herois = m.herois || {}; m.herois[d.k] = !force && m.herois[d.k] === id ? null : id; }
    else m[d.cat] = !force && m[d.cat] === id ? null : id;
    if (d.cat === 'sobrev' && typeof Scene !== 'undefined' && Scene.restyle) Scene.restyle();
  }
  function unequip(cat, k) { const m = M(); if (cat === 'herois') { if (m.herois) m.herois[k] = null; } else m[cat] = null; if (cat === 'sobrev' && typeof Scene !== 'undefined' && Scene.restyle) Scene.restyle(); }

  // ---------- aplicar no visual ----------
  const dress = (base, d) => ({ ...base, ...d.look, body: d.body, head: d.head, front: d.front, noHair: !!d.noHair });
  // líder: roupa comprada equipada (ou null: vale a skin de roupa do perfil)
  function leaderLook(base, id) { const d = id ? byId[id] : equipped('lider'); return d ? dress(base, d) : null; }
  // sobreviventes: chamado pela cena ao vestir alguém; devolve true se o uniforme foi aplicado
  const SURV_KEYS = ['scarf', 'vest', 'hardhat', 'beret', 'mask', 'body', 'head', 'boots', 'belt', 'helmet', 'cross', 'apron', 'glasses', 'costume', 'noHair'];
  function applySurvivor(p, job, id) {
    const d = id ? byId[id] : equipped('sobrev');
    if (!d) return false;
    const j = JOBS.includes(job) ? job : JOBS[(p.id || 0) % JOBS.length];   // ociosos e feridos usam o uniforme de alguma função
    for (const k of SURV_KEYS) p[k] = undefined;
    Object.assign(p, d.job(j));
    if (d.head) p.head = d.head;
    return true;
  }
  // heróis: traje alternativo por cima do visual original
  function heroLook(k, base, id) { const d = id ? byId[id] : equipped('herois', k); return d ? { ...base, ...d.alt, body: d.body, head: d.head, front: d.front } : base; }

  // ---------- vitrines (loja e janela Visual) ----------
  const PEOPLE = [{ skin: [224, 176, 140], hair: [40, 30, 20] }, { skin: [110, 72, 50], hair: [20, 20, 20], afro: true }, { skin: [234, 192, 160], hair: [190, 150, 80], bun: true }, { skin: [200, 150, 110], hair: [120, 75, 35], beard: [120, 75, 35] }];
  const PREV_JOBS = ['forrageiro', 'guarda', 'medico', 'cientista'];
  // canvases de prévia de uma skin: data-osk="id|i" (i: qual boneco)
  function previewHtml(d, size = 52) {
    if (d.cat === 'sobrev') return `<div class="osk-prev four">${PREV_JOBS.map((j, i) => `<canvas width="${size}" height="${size}" data-osk="${d.id}|${i}"></canvas>`).join('')}</div>`;
    if (d.cat === 'herois') return `<div class="osk-prev two"><canvas width="${size}" height="${size}" data-osk="${d.id}|orig"></canvas><canvas width="${size}" height="${size}" data-osk="${d.id}|alt"></canvas></div>`;
    return `<div class="osk-prev one"><canvas width="${size}" height="${size}" data-osk="${d.id}|0"></canvas></div>`;
  }
  function paintPreviews(root) {
    if (!root || typeof Scene === 'undefined') return;
    root.querySelectorAll('canvas[data-osk]').forEach(c => {
      const [id, i] = c.dataset.osk.split('|'), d = byId[id];
      if (!d) return;
      let look;
      if (d.cat === 'lider') look = dress(Profile.look(null, 'padrao'), d);
      else if (d.cat === 'sobrev') { const p = { ...PEOPLE[+i], id: +i, shirt: [90, 90, 90], pants: [60, 60, 70] }; applySurvivor(p, PREV_JOBS[+i], id); look = p; }
      else { const base = CHAMPS[d.k].look; look = i === 'orig' ? base : heroLook(d.k, base, id); }
      Scene.portrait(c, look);
    });
  }

  return { CATS, byId, PRICE, RAR, owned, visible, equipped, buy, equip, unequip, caps, leaderLook, applySurvivor, heroLook, previewHtml, paintPreviews };
})();
