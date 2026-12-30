# Chatbot Futura People

Projeto de chatbot para a Futura People. O direcionamento atual usa um backend próprio para integrar o WhatsApp à IA.

## Backend

A base inicial do backend está em [`backend/`](backend/README.md). Ela usa Node.js e Fastify e inclui a verificação e o recebimento de webhooks da Meta, uma rota interna para envio de mensagens e instruções para desenvolvimento local.

O número de telefone, as credenciais da Meta e o endereço HTTPS público do webhook são necessários para validar a integração real. Um túnel ngrok pode ajudar nos testes locais, mas não deve ser usado como hospedagem de homologação ou produção.

## Estado atual

- O backend inicial é uma base de integração; ainda não inclui banco de dados, IA, painel de atendimento ou regras de encaminhamento humano.
- Não compartilhe tokens, códigos de verificação ou arquivos `.env` no GitHub.
