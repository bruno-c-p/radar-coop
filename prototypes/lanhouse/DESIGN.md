# Lan house (protótipo da landing)

Feito com as skills `awwwards` (juliobsz/skills) e `anatomy` (wheresryan22/anatomy).

Idea:        Uma lan house de bairro: diga quantos vocês são, ligue essas máquinas e veja quais jogos novos cabem a galera.
Metaphor:    A lan house brasileira: fileiras de estações, monitores de tubo, o quadro de força do caixa.
Signature:   Fig 1 (anatomy): oito estações isométricas; cada chave do quadro liga uma, e a lista se separa em "cabe todo mundo", "não dizem" e "não cabem".
Emotion:     O clique de ligar o PC.
Motion verb: Liga como tubo: imagem nasce de um traço claro que abre na vertical.
Screenshot:  A fileira com quatro telas acesas e o "4" gigante ao lado.

Paleta: chão #e4dfd3 (bege de gabinete), tinta #161514, apagado #5b564d, linha 14% tinta, LED #d81f2a só no que está ligado.
Tipo: Archivo variável, 62% de largura nos números e títulos, 125% no nome do rodapé.
Parado: a figura dá uma volta sozinha (4, 2, 6, 3, 8, 5) até a pessoa mexer; depois só a escolha manda. A lista nunca segue a volta.

Dados de jogadores: tirados à mão do texto de cada descrição (11 de 20). Para produção, isso viraria um campo do games.json preenchido pelo pipeline.
Build: `node prototypes/lanhouse/build.mjs` gera index.html e fileira.svg.
