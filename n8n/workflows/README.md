# Workflows versionados

Este diretório é a referência compartilhada pelo GitHub para os arquivos JSON dos workflows aprovados. As instâncias locais não leem este diretório automaticamente.

## Contribuir

1. Edite e teste o workflow na sua instalação local do n8n.
2. No editor, use **Workflow → Export JSON** e salve ou atualize um arquivo `.json` neste diretório.
3. Revise o diff para remover dados de teste, tokens, senhas e qualquer outro segredo. Não exporte credenciais.
4. Abra um pull request para revisão da equipe. Evite que duas pessoas editem o mesmo workflow simultaneamente.
5. Depois que a alteração for aprovada e integrada, os outros integrantes atualizam o clone e importam o JSON pelo menu **Workflow → Import JSON** do n8n.

Após importar, cada pessoa deve revisar nós e credenciais e manter o workflow sem publicação/ativação até confirmar os testes e os efeitos externos.

Esse procedimento compartilha a definição do workflow e seu histórico de revisão no GitHub. Não sincroniza automaticamente bancos, credenciais, execuções ou alterações feitas no editor. Para instruções e o fluxo de inicialização local, consulte o [README principal](../../README.md).
