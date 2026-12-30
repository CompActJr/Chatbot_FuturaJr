# Backend — Chatbot Futura People

Serviço Fastify em TypeScript para a integração com a WhatsApp Cloud API. A base atual verifica e recebe webhooks da Meta e oferece uma rota interna protegida para envio de texto. A resposta automática com IA e o banco de dados ainda serão implementados nas tasks próprias.

## Requisitos

- Node.js 20.12+ para desenvolvimento sem Docker.
- Docker Desktop com Docker Compose para executar o container local.
- Acesso ao app e à conta WhatsApp na Meta para validar mensagens reais.

## Configuração local

Na raiz do repositório, crie o arquivo de ambiente local:

```powershell
Copy-Item backend/.env.example backend/.env
```

Preencha os valores privados de `backend/.env`. Nunca envie esse arquivo para o GitHub. O arquivo está ignorado pelo Git e pelo Docker.

### Executar com Docker Compose

Na raiz do repositório:

```powershell
docker compose up --build
```

O backend fica disponível em `http://localhost:4000`. Confira `http://localhost:4000/health`. Para encerrar, pressione `Ctrl+C`; para iniciar em segundo plano, use `docker compose up --build -d` e para parar use `docker compose down`.

O Compose sobe somente o backend. PostgreSQL será adicionado quando a equipe concluir a proposta de dados e a task do banco.

### Executar diretamente com Node.js

Dentro da pasta `backend`:

```powershell
npm ci
npm run dev
```

Para compilar e iniciar a versão compilada:

```powershell
npm run build
npm start
```

## Configurar o webhook no desenvolvimento

1. Inicie o backend com Docker Compose ou `npm run dev` e confirme `/health`.
2. Em outro terminal, execute `ngrok http 4000`.
3. No app da Meta, configure a Callback URL como `<URL-HTTPS-DO-NGROK>/webhooks/whatsapp` e use o mesmo valor configurado em `META_VERIFY_TOKEN`.
4. Verifique e salve o webhook e assine o campo `messages` da conta WhatsApp.
5. Envie uma mensagem ao número configurado e acompanhe os logs do backend.

O ngrok é um túnel temporário de desenvolvimento. Não é hospedagem de homologação ou produção. Se a URL mudar, atualize a Callback URL na Meta.

## Endpoints

| Método e caminho | Uso |
| --- | --- |
| `GET /health` | Confirma que o processo está ativo. |
| `GET /webhooks/whatsapp` | Responde ao desafio de verificação da Meta. |
| `POST /webhooks/whatsapp` | Recebe mensagens e status; valida `x-hub-signature-256` com `META_APP_SECRET`. |
| `POST /api/messages` | Solicita envio de texto pela Cloud API; exige `Authorization: Bearer <INTERNAL_API_TOKEN>`. |

Exemplo para envio manual no PowerShell:

```powershell
$headers = @{ Authorization = "Bearer SEU_INTERNAL_API_TOKEN" }
$body = @{ to = "5511999999999"; text = "Teste local do backend Futura People" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://localhost:4000/api/messages' -Headers $headers -ContentType 'application/json' -Body $body
```

O destinatário precisa estar autorizado no ambiente Meta de teste. A resposta `accepted: true` confirma que a API aceitou a solicitação, não que a mensagem foi entregue. O status de entrega chega depois pelo webhook. Esta rota envia texto livre; fora da janela de atendimento, a Meta pode exigir um modelo aprovado.

## Organização

- `src/config.ts`: leitura e validação das configurações de ambiente.
- `src/modules/interceptor/`: verificação e recebimento de eventos do webhook.
- `src/modules/chat/`: rotas internas relacionadas a mensagens.
- `src/modules/integration/`: comunicação com a WhatsApp Cloud API e validação da assinatura.
- `test/`: testes automatizados da integração inicial.

## Verificações

```powershell
npm run typecheck
npm test
npm run build
```

## Limites atuais

- Ainda não há IA, persistência, painel de atendimento ou encaminhamento humano.
- O webhook registra IDs e tipos de eventos, sem guardar o texto nem os telefones dos contatos.
- O envio é manual pela rota interna; ainda não há resposta automática a mensagens recebidas.
- O número de saída é o `META_PHONE_NUMBER_ID` configurado no ambiente. A separação dos dois números da Futura ainda precisa ser implementada.
- Webhooks podem ser reenviados e chegar fora de ordem. Sem banco, esta versão ainda não deduplica eventos nem mantém histórico.
- Para homologação e produção, a equipe ainda precisa definir hospedagem, domínio HTTPS, gestão de segredos e monitoramento. Não usar ngrok como hospedagem definitiva.