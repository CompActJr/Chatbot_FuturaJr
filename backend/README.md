# Backend inicial — Chatbot Futura People

Este serviço Fastify é a base inicial para conectar o projeto à WhatsApp Cloud API. Ele disponibiliza a verificação e o recebimento do webhook da Meta, além de uma rota interna protegida para enviar uma mensagem de texto. Ainda não implementa IA, banco de dados ou atendimento humano.

## Requisitos

- Node.js 20.12 ou superior (necessário para carregar `.env` pela linha de comando).
- Acesso ao app e à conta do WhatsApp na Meta.
- Um número conectado à Meta, um token de acesso e o ID do número para validar o envio real.
- Um endereço HTTPS público para a Meta alcançar o webhook. Em desenvolvimento local, pode ser usado um túnel temporário como ngrok; isso não é hospedagem de homologação ou produção.

## Rodar localmente com ngrok

1. Instale Node.js 20.12+ e ngrok. Abra uma conta ngrok e configure o token de autenticação do ngrok na sua máquina.
2. Nesta pasta, copie `.env.example` para `.env` e preencha os valores privados. Use um valor aleatório em `META_VERIFY_TOKEN` e outro em `INTERNAL_API_TOKEN`; copie `META_APP_SECRET` do app Meta. Preencha `META_ACCESS_TOKEN` e `META_PHONE_NUMBER_ID` da conta e do número que serão usados. Confirme a versão da Graph API habilitada no app antes de alterar `META_API_VERSION`.
3. Instale as dependências uma vez com `npm install`.
4. Em um terminal, inicie o backend com `npm run dev`. O servidor deve escutar na porta `4000`; confirme abrindo `http://localhost:4000/health` e verificando `{"status":"ok"}`.
5. Em outro terminal, execute `ngrok http 4000`. Copie a URL HTTPS exibida pelo ngrok.
6. No app da Meta, abra a configuração do WhatsApp e dos webhooks. Defina a Callback URL como `<URL-HTTPS-DO-NGROK>/webhooks/whatsapp` e informe o mesmo valor definido em `META_VERIFY_TOKEN`. Verifique e salve; depois assine o campo `messages` da conta do WhatsApp.
7. Envie uma mensagem ao número conectado e veja os eventos nos logs do terminal do backend. Para testar o envio pelo endpoint interno, use o exemplo abaixo.

Não coloque tokens no código, no Git ou em mensagens. O arquivo `.env` é ignorado pelo Git.

### Envio manual local

No PowerShell, substitua o destinatário e o token interno pelos valores do seu `.env`:

```powershell
$headers = @{ Authorization = "Bearer SEU_INTERNAL_API_TOKEN" }
$body = @{ to = "5511999999999"; text = "Teste local do backend Futura People" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://localhost:4000/api/messages' -Headers $headers -ContentType 'application/json' -Body $body
```

O destinatário precisa estar autorizado no ambiente Meta de teste ou ser elegível para receber mensagens do número conectado. Mensagens livres podem depender da janela de atendimento de 24 horas; fora dela, a Meta exige um modelo aprovado.

### Limites do uso local

- O backend só fica ativo enquanto o computador, o terminal do backend e o ngrok estiverem ligados.
- A URL HTTPS do ngrok pode mudar ao reiniciar o túnel. Se mudar, atualize a Callback URL na Meta e faça a verificação novamente.
- Não use esta configuração para homologação ou produção. Ngrok é apenas uma ponte temporária para desenvolvimento local.

## Endpoints

| Método e caminho | Uso |
| --- | --- |
| `GET /health` | Confirma que o processo está ativo. |
| `GET /webhooks/whatsapp` | Responde ao desafio de verificação enviado pela Meta. |
| `POST /webhooks/whatsapp` | Recebe mensagens e atualizações de status; exige e valida a assinatura da Meta usando `META_APP_SECRET`. |
| `POST /api/messages` | Pede à Cloud API o envio de texto. Exige `Authorization: Bearer <INTERNAL_API_TOKEN>`. |

## Organização do código

- `src/config.js`: leitura e validação das configurações do ambiente.
- `src/modules/interceptor/`: verificação do webhook e recebimento de eventos da Meta.
- `src/modules/chat/`: operações de conversa expostas pelo backend; por enquanto, envio interno de texto.
- `src/modules/integration/`: comunicação com a WhatsApp Cloud API e validação da assinatura dos webhooks.
- `test/`: testes automatizados das rotas e das funções de integração.

Essa divisão mantém separadas as rotas, as regras de integração e a configuração. A base ainda não tem persistência; banco, histórico de conversas, IA e atendimento humano entram quando os requisitos dessas entregas forem definidos.

Exemplo de envio para um destinatário autorizado:

```json
{
  "to": "5511999999999",
  "text": "Mensagem de teste do backend da Futura People."
}
```

O campo `to` usa o número em formato internacional, com código do país; pode ser informado com ou sem `+`. Para mensagens fora da janela de atendimento, a Meta pode exigir um modelo aprovado; esta rota inicial envia apenas texto livre. Uma resposta `accepted: true` significa que a API aceitou a solicitação, não que a mensagem já foi entregue. A confirmação de entrega chega depois como evento de status no webhook.

`INTERNAL_API_TOKEN` é uma credencial de servidor para servidor. Não coloque esse valor em navegador, aplicativo cliente ou código-fonte público; em ambientes compartilhados, restrinja a rota na infraestrutura e injete o segredo pelo mecanismo de segredos da hospedagem.

## Configurar o webhook na Meta

Use o endereço público HTTPS seguido de `/webhooks/whatsapp` como Callback URL e informe o mesmo `META_VERIFY_TOKEN` configurado no backend. Depois, assine o campo `messages` da conta de WhatsApp. O backend precisa estar acessível durante a verificação.

## Limites desta base

- O backend registra no log IDs e tipos de eventos, sem persistir conversas nem telefones dos contatos.
- O webhook recebe a mensagem, mas não chama IA nem responde automaticamente.
- O envio é acionado pela rota interna, não por um fluxo conversacional.
- O remetente de saída é o único `META_PHONE_NUMBER_ID` configurado. O recebimento ainda não separa os eventos dos dois números previstos para a Futura.
- Webhooks do WhatsApp podem chegar a 3 MB; o backend aceita até 5 MiB. A Meta pode reenviar eventos por até sete dias, e os eventos podem chegar fora de ordem. Sem banco, esta base ainda não deduplica nem mantém histórico; a próxima implementação deverá usar os IDs externos para evitar processamento duplicado e tratar a ordem pelos timestamps.
- O número de teste fornecido pela Meta e um número da CompAct são ativos diferentes. O envio real depende de número/conta/credenciais disponíveis e de um destinatário autorizado. Se o número de teste da Meta mantiver restrição para o Brasil, a validação precisa usar o número da CompAct configurado na conta Meta.
- Para homologação e produção, a equipe ainda precisa escolher hospedagem, domínio HTTPS, operação contínua, gestão de segredos e monitoramento. Não usar ngrok como hospedagem definitiva.
