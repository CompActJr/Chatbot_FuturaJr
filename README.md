# Chatbot Futura People — n8n local

Este repositório instala o n8n em uma máquina local usando Docker Compose. O n8n, o PostgreSQL e o executor externo são executados em containers; não é necessário instalar n8n, Node.js ou PostgreSQL diretamente no computador. Na primeira inicialização, o Docker baixa as imagens configuradas no projeto.

Cada integrante executa sua própria instância. O GitHub compartilha os arquivos versionados dos workflows, mas não sincroniza bancos de dados, credenciais, execuções ou alterações feitas diretamente no editor.

## Requisitos

- Windows compatível com Docker Desktop e WSL 2, macOS compatível com Docker Desktop, ou uma distribuição Linux compatível com Docker Engine.
- Git para clonar o projeto e acompanhar atualizações.
- PowerShell 5.1 no Windows. No macOS/Linux, PowerShell 7 (`pwsh`) para executar o gerador de segredos incluído.
- Conexão à internet durante a primeira inicialização para baixar as imagens Docker.
- Espaço em disco para as imagens e dados do n8n/PostgreSQL.

Consulte os requisitos completos e atualizados do [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/) e do [Docker Desktop para Mac](https://docs.docker.com/desktop/setup/install/mac-install/). Para Linux, confira as instruções da sua distribuição para [Docker Engine](https://docs.docker.com/engine/install/) e [Docker Compose](https://docs.docker.com/compose/install/).

O Docker Desktop pode ter requisitos de licença para uso comercial em organizações maiores. Consulte os [termos do Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/#docker-desktop-terms) e valide com a organização antes da instalação.

## 1. Instale os programas necessários

### Windows

1. Confira os requisitos do Windows e habilite virtualização no BIOS/UEFI, se necessário.
2. Se o WSL 2 ainda não estiver instalado, abra o PowerShell como administrador e execute:

   ```powershell
   wsl --install
   wsl --update
   ```

   Reinicie o computador quando o Windows solicitar. Consulte a [documentação do WSL](https://learn.microsoft.com/windows/wsl/install) se algum comando falhar.
3. Baixe e instale o [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Use o backend WSL 2 e containers Linux.
4. Abra o Docker Desktop e aguarde até ele indicar que o Engine está em execução.
5. Instale o [Git para Windows](https://git-scm.com/download/win), caso ainda não esteja instalado. O PowerShell 5.1 já acompanha versões compatíveis do Windows.

### macOS

1. Instale o [Docker Desktop para Mac](https://docs.docker.com/desktop/setup/install/mac-install/) adequado ao processador Apple silicon ou Intel. Abra o aplicativo e aceite os termos para iniciar o Engine.
2. Instale o [Git](https://git-scm.com/download/mac), se ainda não estiver disponível.
3. Instale o [PowerShell 7 para macOS](https://learn.microsoft.com/powershell/scripting/install/install-powershell-on-macos) e abra `pwsh` no Terminal.

### Linux

1. Siga a instalação oficial do [Docker Engine para sua distribuição](https://docs.docker.com/engine/install/).
2. Instale o [plugin Docker Compose](https://docs.docker.com/compose/install/linux/).
3. Siga as etapas pós-instalação da sua distribuição para iniciar o serviço Docker e executar comandos sem `sudo`, se essa for a configuração adotada.
4. Instale Git pelo gerenciador de pacotes da distribuição, se necessário.
5. Instale o [PowerShell 7 para sua distribuição](https://learn.microsoft.com/powershell/scripting/install/install-powershell) e use o terminal `pwsh`.

## 2. Baixe o projeto

Enquanto a infraestrutura estiver nesta branch, clone-a assim:

```powershell
git clone --branch feat/infra-n8n-local --single-branch https://github.com/CompActJr/Chatbot_FuturaJr.git
Set-Location .\Chatbot_FuturaJr
```

Depois que a branch for integrada à `main`, basta clonar o repositório normalmente:

```powershell
git clone https://github.com/CompActJr/Chatbot_FuturaJr.git
Set-Location .\Chatbot_FuturaJr
```

Os mesmos comandos funcionam em PowerShell no Windows, macOS e Linux. Se você baixar um ZIP pelo GitHub, extraia-o e abra um terminal na pasta `Chatbot_FuturaJr`; Git será necessário para receber atualizações e participar da revisão dos workflows.

## 3. Confirme o Docker e o Git

No terminal aberto na raiz do projeto, execute:

```powershell
git --version
docker version
docker compose version
```

`docker version` precisa mostrar as informações do Client e do Server. Se mostrar erro de conexão com o servidor, inicie o Docker Desktop ou o serviço Docker da distribuição Linux e tente novamente.

## 4. Gere a configuração e os segredos locais

Execute este passo somente na primeira instalação desta cópia do projeto.

No Windows PowerShell 5.1:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-env.ps1
```

No macOS/Linux com PowerShell 7:

```powershell
pwsh -NoProfile -File ./scripts/setup-env.ps1
```

O script cria `.env` a partir de `.env.example` e gera valores aleatórios para a senha do banco, a chave de criptografia do n8n e a autenticação do task runner. Ele não substitui um `.env` existente. Cada integrante deve manter o próprio `.env`; não copie o arquivo de outra pessoa, não o envie ao GitHub e não compartilhe a chave de criptografia. O `.gitignore` exclui `.env` do versionamento.

Se `.env` já existir, preserve-o e não execute novamente o gerador. A chave de criptografia deve continuar igual para que o n8n consiga ler as credenciais já salvas.

## 5. Baixe as imagens e inicie o n8n

Na raiz do projeto, execute:

```powershell
docker compose pull
docker compose config -q
docker compose up -d
docker compose ps
```

`docker compose pull` baixa as imagens de n8n, PostgreSQL e task runner configuradas pelo projeto. O n8n não é instalado como programa no Windows/macOS/Linux: ele é iniciado dentro do container Docker. As versões das imagens são fixadas no arquivo `.env.example`; atualizações são feitas deliberadamente pelo projeto.

A primeira inicialização pode levar alguns minutos. Aguarde até `postgres` aparecer como `healthy` e os serviços `n8n` e `task-runners` aparecerem como `running`.

## 6. Verifique e abra o n8n

No Windows PowerShell:

```powershell
Invoke-RestMethod -Uri 'http://localhost:5678/healthz/readiness'
```

No macOS/Linux:

```powershell
curl --fail --silent http://localhost:5678/healthz/readiness
```

A resposta esperada contém `status: ok`. Em seguida, abra [http://localhost:5678](http://localhost:5678) no navegador e crie a conta proprietária desta instalação. Não existe usuário nem senha padrão. Essa conta é local ao n8n instalado no computador; ela não é a conta do GitHub nem uma conta central da equipe.

O n8n pode oferecer um cadastro gratuito opcional para habilitar recursos extras da edição Community. Isso não é necessário para iniciar a instalação e é separado da conta proprietária do n8n.

## O que é instalado

- **n8n:** editor local em `http://localhost:5678`, publicado apenas em `localhost` neste computador.
- **PostgreSQL:** banco `n8n` acessível somente pela rede privada do Compose. A porta do banco não é publicada no computador.
- **Task runner externo:** executor na mesma versão do n8n, usado pelo nó Code. Ele não publica portas no computador. Consulte a [documentação oficial dos task runners](https://docs.n8n.io/deploy/host-n8n/configure-n8n/set-up-task-runners/) para detalhes da arquitetura.
- **Volumes Docker:** guardam os dados do n8n e do PostgreSQL entre reinicializações e recriações comuns dos containers.

O banco `n8n` é exclusivo desta ferramenta. Se um backend da aplicação for adicionado, deverá usar banco e usuário próprios.

## Comandos para usar no dia a dia

Execute os comandos na raiz do projeto.

Ver serviços e estado:

```powershell
docker compose ps
```

Acompanhar os logs:

```powershell
docker compose logs -f n8n task-runners
docker compose logs -f postgres
```

Reiniciar os serviços:

```powershell
docker compose restart
```

Parar e retomar sem apagar dados:

```powershell
docker compose stop
docker compose start
```

Parar e remover containers e rede, preservando os dados:

```powershell
docker compose down
```

Para iniciar novamente depois de `down`:

```powershell
docker compose up -d
```

**Não use `docker compose down -v` como reinicialização comum.** A opção `-v` apaga os volumes com os workflows, credenciais, histórico e dados do banco. Use-a apenas quando quiser realmente apagar a instalação e começar do zero.

## Alterar a porta local

A porta padrão é `5678`. Se ela já estiver ocupada, abra `.env` e altere `N8N_PORT`, por exemplo:

```dotenv
N8N_PORT=5679
```

Depois execute `docker compose up -d` novamente e abra `http://localhost:5679`. A porta interna do n8n continua sendo `5678`; `N8N_PORT` altera somente a porta publicada no computador.

Se executar duas cópias do projeto no mesmo computador, cada cópia precisa de um `COMPOSE_PROJECT_NAME` e um `N8N_PORT` diferentes no respectivo `.env`. Isso mantém os containers, redes, volumes e portas separados.

## Atualizar o projeto

Para receber atualizações já integradas à branch que você clonou:

```powershell
git pull
docker compose pull
docker compose up -d
```

O projeto usa versões explícitas de imagem. `docker compose pull` baixa a versão configurada nos arquivos atuais; para trocar a versão, a alteração precisa ser aprovada no repositório. Atualize com cuidado e mantenha o `.env` e os volumes locais.

## Como os workflows são compartilhados

Cada instalação tem seu próprio banco. Um workflow criado em um computador não aparece automaticamente nos outros. A edição Community não inclui a integração de versionamento Git nem os recursos de compartilhamento de workflows e credenciais entre usuários descritos na [comparação oficial de edições do n8n](https://docs.n8n.io/deploy/host-n8n/community-edition-features/).

O diretório [`n8n/workflows`](./n8n/workflows/README.md) guarda os arquivos JSON aprovados pela equipe. O processo combinado é:

1. Criar e testar o workflow em uma instalação local do n8n.
2. Exportar o workflow como JSON pelo menu **Workflow → Export JSON**.
3. Salvar ou atualizar o JSON em `n8n/workflows/` e revisar o diff para retirar tokens, senhas e dados de teste.
4. Enviar a alteração em uma branch para revisão da equipe.
5. Após aprovação, os integrantes atualizam o clone com `git pull` e importam o arquivo usando **Workflow → Import JSON**.
6. Cada pessoa configura suas próprias credenciais no seu n8n. O JSON não compartilha credenciais nem histórico de execução.

Evitem editar o mesmo workflow em paralelo. Depois da importação, revisem os nós e mantenham o workflow desativado até validar credenciais, testes e efeitos externos. Consulte a [documentação oficial de exportação e importação](https://docs.n8n.io/build/manage-workflows/export-and-import/).

O repositório da Doutora Luciana foi consultado somente como referência de processo. Nenhum arquivo ou workflow daquele projeto é usado aqui.

## Limites desta instalação

Esta configuração é local e não é uma instância compartilhada. O acesso `localhost` funciona apenas no próprio computador. Não exponha diretamente esta configuração à internet. Webhooks em `localhost` também não são acessíveis por serviços externos, como WhatsApp.

Se a equipe precisar usar uma mesma instância ou receber chamadas externas, será necessário planejar uma instalação central com domínio, HTTPS, acesso controlado, backups e operação contínua. As instruções de hospedagem e segurança do [n8n com Docker](https://docs.n8n.io/deploy/host-n8n/install-options/install-using-docker-compose/) explicam os requisitos de self-hosting.

## Problemas comuns

- **Docker não conecta ao Engine:** abra o Docker Desktop e espere o status de execução; no Linux, confirme se o serviço Docker está iniciado.
- **`docker compose` não é reconhecido:** atualize o Docker Desktop ou instale o plugin Docker Compose seguindo a documentação oficial da distribuição Linux.
- **A porta 5678 está ocupada:** altere `N8N_PORT` no `.env` e use a nova porta no navegador.
- **PostgreSQL não fica `healthy`:** veja os detalhes com `docker compose logs postgres`.
- **n8n reinicia ou a tela não abre:** verifique `docker compose ps` e consulte `docker compose logs n8n task-runners`.
- **Uma atualização deixa de encontrar a rede antiga:** execute `docker compose down` sem `-v` e depois `docker compose up -d`. Os volumes são preservados.
- **O gerador informa que `.env` já existe:** isso é esperado para uma instalação já preparada. Mantenha o arquivo e inicie com `docker compose up -d`.