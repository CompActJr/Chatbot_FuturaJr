# Chatbot Futura People — ambiente local

Este projeto sobe n8n, PostgreSQL e o executor externo do n8n com Docker Compose. Cada pessoa pode executar a própria instalação no computador. Essas instalações são independentes: o banco, os workflows, as credenciais e o histórico de execução não se sincronizam sozinhos.

## O que você precisa

- Docker Desktop com containers Linux no Windows/macOS, ou Docker Engine e Docker Compose no Linux.
- Git para acompanhar atualizações do repositório. Se ainda não estiver instalado, use o [instalador oficial do Git](https://git-scm.com/downloads). Também é possível baixar o ZIP, mas Git é necessário para participar do fluxo de colaboração descrito abaixo.
- PowerShell 5.1 no Windows ou PowerShell 7 (`pwsh`) no macOS/Linux para gerar os segredos locais.
- Acesso ao repositório GitHub deste projeto.

## 1. Instale o Docker

### Windows

1. Confira os requisitos atuais na [documentação de instalação do Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/). O backend recomendado para a maioria dos computadores é WSL 2; virtualização precisa estar habilitada.
2. Se o WSL 2 ainda não estiver instalado, abra o PowerShell como administrador e execute:

   ```powershell
   wsl --install
   wsl --update
   ```

   Reinicie o Windows se for solicitado.
3. Baixe e instale o Docker Desktop pelo [site oficial do Docker](https://docs.docker.com/desktop/setup/install/windows-install/). Selecione o backend WSL 2 quando o instalador oferecer essa opção.
4. Abra o Docker Desktop pelo menu Iniciar e aguarde até o Engine estar pronto. Use o modo **Linux containers**.

### macOS

Instale a versão adequada ao processador do computador seguindo o [guia oficial do Docker Desktop para Mac](https://docs.docker.com/desktop/setup/install/mac-install/) e abra o Docker Desktop.

### Linux

Instale o [Docker Engine](https://docs.docker.com/engine/install/) e o [plugin Docker Compose](https://docs.docker.com/compose/install/), seguindo as instruções da distribuição usada.

## 2. Baixe o projeto

Com Git instalado, abra um terminal e substitua a URL abaixo pelo endereço deste repositório:

```powershell
git clone https://github.com/ORG/REPOSITORIO.git
Set-Location .\REPOSITORIO
```

No Windows, também é possível baixar o ZIP pela página do repositório no GitHub, extraí-lo e abrir o PowerShell na pasta extraída. Para receber atualizações e participar da sincronização de workflows, será necessário instalar Git e clonar o repositório. O repositório ainda precisa ser publicado e o endereço `ORG/REPOSITORIO` acima deve ser substituído pelo endereço real antes de esta instrução ser repassada.

## 3. Confira o Docker

No terminal aberto na pasta do projeto, execute:

```powershell
docker info
docker compose version
```

`docker info` precisa mostrar as seções **Client** e **Server**. Se a seção Server indicar erro de conexão, abra o Docker Desktop e aguarde o Engine iniciar antes de continuar.

## 4. Prepare sua instalação local

No Windows PowerShell 5.1:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-env.ps1
docker compose config -q
docker compose up -d
docker compose ps
```

No macOS/Linux com PowerShell 7:

```powershell
pwsh -NoProfile -File ./scripts/setup-env.ps1
docker compose config -q
docker compose up -d
docker compose ps
```

O script cria `.env` a partir de `.env.example` e gera segredos novos para essa instalação. Ele não substitui um `.env` que já exista. Cada integrante deve gerar o próprio arquivo; não copie o `.env` de outra pessoa e não o envie ao GitHub. O `.gitignore` exclui esse arquivo do versionamento.

Execute o script apenas na primeira preparação. Se `.env` já existir, mantenha-o e rode apenas os comandos `docker compose` seguintes.

Quando os três containers estiverem ativos e o serviço `postgres` aparecer como `healthy`, confira a prontidão do n8n:

```powershell
Invoke-RestMethod -Uri 'http://localhost:5678/healthz/readiness'
```

A resposta esperada é `status: ok`. Depois, abra [http://localhost:5678](http://localhost:5678) no navegador e crie a conta proprietária local. Não há usuário nem senha padrão.

O n8n pode oferecer uma chave gratuita opcional para recursos extras da edição Community. Isso é separado da conta de acesso e não é necessário para iniciar a instalação.

## O que está rodando

- **n8n:** interface em `http://localhost:5678`, publicada apenas no próprio computador.
- **PostgreSQL:** banco `n8n`, acessível pela rede privada do Compose. A porta do banco não é publicada no computador.
- **Task runner:** executor externo, na mesma versão do n8n; não publica portas no computador.
- **Persistência:** os volumes `futura-people_postgres_data` e `futura-people_n8n_data` mantêm os dados ao parar ou recriar containers.

O banco `n8n` é exclusivo do n8n. Quando o backend da aplicação for adicionado, ele deverá usar um banco e uma função PostgreSQL próprios.

## Como a equipe sincroniza os workflows

### O que acontece nesta configuração

Cada computador tem seu próprio n8n e seu próprio banco. O GitHub não sincroniza automaticamente o conteúdo desses bancos. Um workflow criado no computador de uma pessoa não aparece no n8n das outras até ser exportado e compartilhado.

A edição Community não inclui a integração de versionamento Git do n8n nem os recursos de compartilhamento de workflows e credenciais entre usuários descritos na documentação de edições. [Compare as edições do n8n](https://docs.n8n.io/deploy/host-n8n/community-edition-features/)

### Processo gratuito usando GitHub

O diretório [`n8n/workflows`](./n8n/workflows/README.md) é o local combinado para guardar os arquivos JSON dos workflows aprovados:

1. Uma pessoa baixa o workflow como JSON pelo menu **Workflow → Export JSON** no editor do n8n. Consulte também a [documentação de exportação e importação](https://docs.n8n.io/build/manage-workflows/export-and-import/).
2. Ela coloca ou atualiza o JSON correspondente em `n8n/workflows/`, sem incluir tokens, senhas ou outros segredos.
3. Ela envia a alteração em uma branch e abre um pull request. A equipe revisa e aprova o arquivo no GitHub.
4. Depois da aprovação, cada integrante atualiza o clone com `git pull` e importa o JSON pelo menu **Workflow → Import JSON** na própria instalação.
5. Cada integrante configura suas credenciais dentro do próprio n8n. As credenciais e os dados de execução não são transportados junto com o workflow.

Esse fluxo sincroniza **definições versionadas de workflows**, com revisão da equipe; ele não sincroniza em tempo real as instalações. Evitem editar o mesmo workflow em paralelo, confiram o resultado da importação e mantenham workflows de teste sem publicação/ativação até validar as credenciais e os efeitos externos.

O README público do projeto Doutora Luciana descreve uma abordagem semelhante: guardar exportações dos workflows no repositório e importá-las localmente como cópias inativas e sem credenciais. Foi consultado apenas como referência de processo; nenhum arquivo daquele projeto é usado aqui.

### Se precisarem de um n8n compartilhado

Para vários integrantes usarem a mesma instância, será necessário hospedar uma instância central com URL estável e HTTPS e decidir como controlar usuários e credenciais. O Compose deste repositório é local e não deve ser exposto diretamente à internet. Serviços externos, como WhatsApp, também não conseguem chamar um webhook publicado apenas em `localhost`. O versionamento Git integrado e o compartilhamento de workflows/credenciais do n8n têm requisitos de edição/licença próprios, detalhados na [documentação oficial](https://docs.n8n.io/deploy/host-n8n/community-edition-features/).

## Comandos para o dia a dia

```powershell
docker compose ps
docker compose logs -f n8n task-runners
docker compose stop
docker compose start
docker compose down
```

`docker compose down` remove containers e rede, preservando os volumes. **Não use `docker compose down -v`** para uma parada comum: `-v` apaga os dados locais do n8n e do PostgreSQL.

Se a porta 5678 já estiver ocupada, altere `N8N_PORT` no `.env` local, por exemplo para `5679`, e execute `docker compose up -d` novamente. O acesso será por `http://localhost:5679`.

## Problemas comuns

- **O Docker não conecta ao Engine:** abra o Docker Desktop, aguarde a inicialização e repita `docker info`.
- **A porta 5678 está ocupada:** use outra porta em `N8N_PORT` no `.env` local.
- **Rede antiga não encontrada após atualizar o Compose:** execute `docker compose down` sem `-v` e depois `docker compose up -d`. Isso recria containers e rede, mantendo os volumes.
- **Duas cópias no mesmo computador:** o nome padrão do projeto é `futura-people`. Para manter cópias independentes no mesmo computador, defina um `COMPOSE_PROJECT_NAME` diferente em cada `.env` e também escolha portas `N8N_PORT` diferentes.
