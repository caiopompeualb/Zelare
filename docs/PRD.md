# Requisitos do produto

A lista completa, com situação, código e teste de cada item, está em [TRACEABILITY](TRACEABILITY.md).

## Jornadas principais
1. **Cuidadora no plantão:** abre a lista, vê o que passou do horário, anota e conclui a atividade em um passo, registra intercorrência, entrega o plantão.
2. **Quem assume:** lê o resumo, confirma o recebimento.
3. **Enfermagem:** assume a pendência aberta pela intercorrência, registra a providência, encerra.
4. **Filha:** recebe o convite, cria a conta, lê o resumo do dia. Não vê o que a equipe não compartilhou.
5. **Médica:** abre o paciente autorizado, vê medidas, medicamentos e histórico, escreve evolução, define limites individuais.
6. **Dono da instituição:** cria unidades, convida e desliga profissionais, acompanha ocupação. Não abre prontuário.
7. **Família em casa:** cria o caderno do zero, monta a rotina, convida cuidadora e médico.

## Rotas
| Rota | Quem usa |
|---|---|
| `/`, `/privacidade`, `/termos` | Público |
| `/entrar`, `/cadastro`, `/convite/[token]` | Acesso |
| `/app` | Lista de pacientes, com o que falta em cada um |
| `/app/p/[id]` e `caderno`, `medicamentos`, `indicadores`, `plantao`, `pendencias`, `evolucao`, `perfil`, `relatorio`, `equipe` | Equipe, conforme permissão |
| `/app/p/[id]/resumo` | Família |
| `/app/instituicao/[org]` | Gestão e liderança assistencial |
| `/app/admin` | Administração da plataforma |
| `/api/p/[id]/export` | Exportação completa em JSON |

## Regras que não mudam sem decisão registrada
- Relato só vira registro depois de conferência humana.
- Limites de sinais são definidos por profissional para cada paciente. Não há valor padrão.
- O Zelare guarda receitas e não prescreve.
- Medicamento só é registrado por cuidador se alguém habilitado liberar.
