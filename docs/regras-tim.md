# Como a TIM remunera a revenda (canal Revendas, regional TNE)

Resumo de trabalho dos regulamentos recebidos em 16/12/2026:
- **RO_2025_54 Revendas Serviços TNE** (vigência 01/03/2025): móvel, canvass, estornos, tabelas.
- **RO Multiserviços 03/2025**: Ultra Fibra, convergência, TIM Fixo VOIP, TIM Live (WTTX).

> Os dois são de 2025. O extrato de jul/2026 já traz rubricas e valores que não estão neles
> (Canvass Extra Acelerador, Canvass Convenção, Canvass Extra Upgrade 2; Portabilidade, Meu TIM e DACC com unitários diferentes; acelerador com fator 0,73, acima do teto de 0,65 da tabela de 2025).
> **Pedir o RO vigente** antes de montar a conferência linha a linha.

## As peças do pagamento

| Peça | Como calcula | Depende de |
|---|---|---|
| Comissão básica | valor de referência do plano × multiplicador do segmento (− deflatores) × Qualidade Total do produto | segmento do GE, plano, QT |
| Upgrade | delta entre o valor de referência do plano novo e o antigo | tabela de hierarquia |
| Black Multi (família) | referência do plano de destino − deflatores dos planos de origem (mínimo R$ 50) | composição da família |
| Acelerador de atingimento | volume × referência × fator da faixa de atingimento × QT | ≥80% da meta de faturamento **e** ≥80% do gross de cada produto |
| Canvass PDV A+/A | % do aluguel + condomínio (CADTIM, foto do dia 20) conforme atingimento do Pós Total | ECA, APP TIM Vendas ≥85%, QT Pós Total >50%; teto A = R$ 35 mil |
| Canvass PDV B / C | fator por faixa de faturamento do Pós Total × faturamento de gross e migração × QT | teto B = R$ 20 mil, C = R$ 6 mil; −20% se APP TIM Vendas <85% |
| Canvass Portabilidade | unitário por acesso portado (até M+10) | ≥80% da meta Pós Total e % de portabilidade acima da média de M−2/M−1; estorna em 5 meses se o acesso cair em não qualidade |
| Canvass Meu TIM | unitário por faixa de uso do app em até 3 dias | mínimo 10% dos acessos |
| Canvass DACC | unitário por acesso com débito automático no mesmo mês | — |
| Ativou Ganhou Pré | multiplicador sobre recargas em 3 dias | meta de pré bruto |
| Ultra Fibra | referência do plano instalado × multiplicador; +10% se vendida com móvel Pós no mesmo PDV/CPF (convergência) | instalação, não venda |

## Qualidade Total (QT) — o maior ralo
- QT do mês M vem da **safra M−6**, medida por até 120 dias: inadimplência (1ª/2ª fatura >30 dias), recompra, pós-pré-pós, fraude, churn em 3 meses, downgrade, suspensão.
- No extrato aparece como uma linha "– Qualidade" para cada rubrica paga: o desconto é (1 − QT).
- Grupo novo: 85% fixo por 6 meses (upgrade: 80% por 8 meses).
- QT do Pós Total ≤50% derruba o Canvass PDV.
- Azzurra, jul/2026 (safra jan/2026): Controle ≈ 76%, Pós ≈ 75%, Fibra ≈ 67%. Cada ponto de QT ≈ R$ 196/mês nesse volume.

## Deflatores do multiplicador
- Inadimplência 120 dias + downgrade pré acima de 28% (TNE): −15% no Pós-Pago.
- Sem DATASYS em todas as lojas ou sem DRE preenchido no sistema da TIM: −0,05 a −0,10 no fator (Blue −0,05; Silver −0,08; Platinum/Black −0,10).
- O relatório de caixa recebido (RelMovimentoCaixa) parece sair do DATASYS — confirmar.

## Estornos
- Documentação: enviar, corrigir e liberar em **15 dias**; o estorno cai no espelho no corte de **120 dias** (por isso o extrato de jul/2026 estorna vendas de mar/2026).
- Downgrade Pós ou Controle em 60 dias: estorna a diferença de referência.
- Fibra: fraude em 365 dias (100%), churn voluntário em 120 dias (100% até 90 dias, 80% de 91 a 120), inadimplência das 3 primeiras faturas (corte de 150 dias).
- O estorno leva junto a comissão, o acelerador, os canvass e o upgrade daquele acesso.

## Prazos
- Espelho no TIMForma Plus até o dia 30 do mês seguinte à venda.
- Contestação: 20 dias corridos após a publicação.
- QT divulgada nos primeiros dias úteis do mês, junto com a carta meta.

## O que o extrato permite conferir (e o que não)
- Dá para derivar: QT aplicada por produto, multiplicador da básica (pago ÷ referência), fator do acelerador, safra dos estornos.
- Colunas de meta, atingimento, classificação e % de qualidade **vêm zeradas** no CSV: para conferir faixas de acelerador e canvass PDV é preciso a carta meta do mês e o faturamento do Pós Total.
