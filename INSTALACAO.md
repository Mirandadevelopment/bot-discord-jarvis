# 📦 Guia de Instalação

## 🎯 Pré-requisitos

1. **Node.js 20.0 ou superior**
2. **npm** (geralmente vem com Node.js)
3. **Token do Bot Discord**

---

## 🚀 Instalação Passo a Passo

### 1. Preparar o Projeto
Extraia o arquivo do bot em uma pasta de sua preferência e abra o terminal nela.

### 2. Instalar Dependências
Execute o comando:
```bash
npm install
```

### 3. Configurar o Arquivo .env
Copie o arquivo de exemplo:
```bash
cp .env.example .env
```
Abra o arquivo `.env` e insira seu **TOKEN**. Para proteger a senha MySQL da whitelist,
gere e configure `BOT_CONFIG_ENCRYPTION_KEY`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Guarde essa chave em local seguro e não a altere sem descriptografar/migrar as credenciais existentes.
Para ativar respostas generativas do assistente, configure `OPENAI_API_KEY` e opcionalmente
`OPENAI_MODEL` no `.env`. As mensagens do ticket/whitelist podem ser enviadas à OpenAI;
respostas novas aprendidas dos tickets ficam pendentes até um supervisor aprová-las com
`/ai-knowledge pending` e `/ai-knowledge approve`.

### 4. Convidar o Bot
Crie a URL de convite no Portal do Desenvolvedor com os escopos `bot` e `applications.commands` e a permissão `Administrator`.

### 5. Iniciar o Bot
Execute o comando:
```bash
npm start
```

---

## ⚙️ Configuração Inicial

### Permissões da equipe
Configure os cargos pelo comando `/staff-permission set`:
- `support`: atende, assume e fecha tickets; acessa somente os canais de ticket.
- `whitelist`: acessa os canais privados de whitelist.
- `supervisor`: pode atuar nas duas áreas, gerenciar a equipe e revisar/aprovar o aprendizado da IA.

Administradores continuam com acesso administrativo. Remova acessos com `/staff-permission remove` e confira a matriz com `/staff-permission list`.

### Whitelist
Use `/whitelist setup` para configurar canais, cargos e instruções. Quando a pessoa envia o ID no formato correto, o bot consulta o MySQL e aprova automaticamente se o registro existir e ainda não estiver aprovado; não é necessária aprovação manual da equipe.
Ao entrar, membros ainda não aprovados recebem uma mensagem privada cordial com o link do painel. Enquanto não concluírem a whitelist, o bot atualiza essa mensagem a cada hora: apaga a anterior antes de enviar uma nova. Se o Discord recusar a DM, o bot abre um único canal privado de whitelist no servidor, visível apenas para o membro, bot e equipe autorizada; esse canal já inicia o fluxo de validação. O bot não cria canais repetidamente. O lembrete para após a aprovação.

### Tickets
Use `/ticket setup` para configurar o sistema de suporte.

### FiveM
Use `/fivem setup` para monitorar seu servidor.

### Memória da IA
Configure `OPENAI_API_KEY` para respostas generativas. Ajuste as instruções mostradas aos clientes em `/whitelist setup`.
No encerramento de tickets, a IA pode propor uma resposta genérica baseada no que a equipe resolveu. Ela não entra em uso até um supervisor revisar em `/ai-knowledge pending` e aprovar com `/ai-knowledge approve`; também é possível inserir conteúdo oficial com `/ai-knowledge add`.
O assistente não possui ferramentas para executar comandos ou alterar configurações. A aprovação é automática, mas não é decidida por uma resposta da IA: o sistema valida o formato do ID, confirma o registro no MySQL e só então aprova. Mensagens usadas pela IA podem ser processadas pela OpenAI; a aplicação remove padrões comuns de segredos e identificadores, mas clientes ainda não devem enviar credenciais ou dados de pagamento.

---

## 🆘 Suporte
Entre em contato via Discord: **mirandadeveloper**
