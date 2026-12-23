# Segurança clínica

O Zelare registra e organiza. Ele não diagnostica, não prescreve, não interpreta e não aciona socorro.

| Perigo | Controle atual | Resta |
|---|---|---|
| Falta de registro lida como "tudo bem" | Texto explícito em rotina, indicadores, plantão e relatório | Testar compreensão com cuidadores |
| Paciente trocado | Nome e nascimento no topo, nome na confirmação da dose, bloqueio no banco | Foto e código no leito |
| Dose dupla | Índice único no banco | Doses dadas e não registradas continuam possíveis |
| Dose de receita suspensa | Banco recusa o registro | Aviso ativo a quem está com a tela aberta |
| Medicamento duplicado | Aviso quando o primeiro nome coincide | Não detecta nome comercial e genérico do mesmo princípio ativo |
| Interação ou alergia | Alergias em destaque. Não há checagem automática, e a tela diz isso | Base farmacêutica licenciada e validação |
| Relato mal interpretado | Só extrai termos conhecidos. Negação, dúvida, passado e futuro ficam de fora. Mostra o trecho de origem e exige conferência | Medir erro com relatos reais autorizados |
| Falsa sensação de monitoramento | Aviso em pendências e intercorrências, com 192 | Repetir em treinamento |
| Limite inadequado | Definido por profissional para cada paciente, sem padrão | Lembrete de revisão |
| Pendência ignorada | Mostra que ninguém assumiu | Notificação e escalonamento |

## Bloqueado até validação
Escalas geriátricas, alerta de piora, resumo por IA generativa e transcrição de áudio têm chave desligada, e o banco impede ligar enquanto houver motivo de bloqueio.

## Protocolo clínico futuro
Cada regra precisa de fonte, versão, data, quem se aplica, quem não se aplica, exceções, direito de uso e profissional que validou. O motor de regras fica separado de IA generativa.
