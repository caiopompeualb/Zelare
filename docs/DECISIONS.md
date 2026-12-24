# Decisões

| # | Decisão | Motivo | Consequência |
|---|---|---|---|
| 1 | Monólito modular | Equipe pequena e domínio em descoberta | Separar serviços depois exige trabalho |
| 2 | Permissão no banco, com RLS | Um erro em uma tela não expõe outra instituição | Toda operação passa por transação com usuário |
| 3 | Dados clínicos em tabela separada da identificação | O dono precisa saber quem mora na casa, não o que a pessoa tem | Mais uma junção |
| 4 | Registro não editável, com correção rastreável | Valor histórico e responsabilização | O banco guarda versões |
| 5 | Relato por regras fixas, não IA generativa | Não inventa, roda sem enviar dados e pode ser testado | Entende menos frases |
| 6 | Sem limites clínicos padrão | Seria recomendação não validada | Sem limite definido, nada é classificado |
| 7 | Medicamento por cuidador desligado por padrão | Norma pouco clara | Instituição precisa liberar item a item |
| 8 | Sem reconhecimento de voz do navegador | Pode enviar o áudio a terceiros | Usa o teclado do celular até contratar serviço avaliado |
| 9 | Banco embutido no desenvolvimento | Rodar sem instalar nada | Não vale para produção |
| 10 | TypeScript 5.9 | A versão 7 é nova e tem risco de compatibilidade com o Next.js | Revisar a cada trimestre |
| 11 | App móvel não criado ainda | Uma casca vazia pareceria pronta | A API vem primeiro |
| 12 | Sem ajuste de dose em receita existente | Alterar apagaria o que valia antes | Encerra-se uma e cadastra-se outra |
| 13 | Visual unificado a partir de uma proposta externa | Marca, menu lateral e entrada guiada mais acolhedores | Regras, permissões e testes continuam os mesmos |
| 14 | Primeiros passos concluídos pelo que existe no banco | Não pedir que a pessoa marque o que já fez | O passo some quando tudo está pronto |
| 15 | Porta 3100 no desenvolvimento | Evitar conflito com outros projetos na 3000 | Endereço local mudou |
| 16 | Quatro áreas no menu em vez de onze itens | Quem cuida precisa saber o que fazer agora e registrar rápido | Páginas menos usadas ficam a dois toques |
| 17 | Atividade em um toque; remédio com conferência; medida pede o valor | Menos toques onde o risco é baixo | Toque por engano pode ser desfeito e fica no histórico |
| 18 | Quem acompanha uma só pessoa entra direto nela | Evitar uma lista com um item | Acompanhar outra pessoa fica em Minha conta |

## Em aberto
- Profissional que assina a validação clínica.
- Instituição para o piloto.
- Cuidador pode registrar medicamento? Em que condições?
- Fornecedores de hospedagem, e-mail, transcrição e pagamento.
- Zelare como prontuário oficial ou complemento.
