# Política de Segurança

Por Allan Miranda (Mirandadeveloper), Magé, RJ, Brasil.

## Relatar vulnerabilidade
Não abra issue pública com segredo, token, senha ou dado pessoal. Use o
relato privado de vulnerabilidade do GitHub (aba Security > Report a
vulnerability) quando disponível, ou contate o mantenedor pelo perfil
Mirandadevelopment sem incluir o segredo no texto. Descreva impacto,
passos de reprodução em ambiente próprio/autorizado e versão afetada.

## Escopo e uso autorizado
Este projeto é defensivo. Use só em sistemas próprios ou com autorização
escrita do responsável, escopo fechado e janela combinada. Não use para
acessar, testar ou coletar dados de terceiros sem autorização.

## Práticas do repositório
- Segredos fora do Git: `.env` ignorado, só `.env.example` vazio/placeholder.
- Dependabot semanal (Actions e ecossistema do projeto, quando houver).
- CI de segurança: varredura de segredos (gitleaks), revisão de
  dependências em PR e CodeQL nas linguagens suportadas.
- Permissões mínimas nos workflows; actions fixadas por versão major.
- Sem promessa de falha zero: segurança em camadas, revisão e atualização
  contínuas.
